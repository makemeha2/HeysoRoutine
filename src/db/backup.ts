import { rescheduleAll } from "@/notifications/scheduler";
import { Directory, File, Paths } from "expo-file-system";
import {
  backupDatabaseAsync,
  deserializeDatabaseAsync,
  type SQLiteDatabase,
} from "expo-sqlite";
import { LATEST_VERSION, migrateDb } from "./migrations";

/** 사용자에게 그대로 보여 줄 수 있는 오류 (message 가 안내 문구) */
export class BackupError extends Error {
  name = "BackupError";
}

/** Error 를 상속한 클래스는 변환 환경에 따라 instanceof 가 어긋날 수 있어 name 으로 확인한다 */
export const isBackupError = (e: unknown): e is BackupError =>
  e instanceof Error && e.name === "BackupError";

const BACKUP_MIME = "application/octet-stream";
/** 복원 직전 데이터를 남겨 두는 앱 내부 파일 */
export const PRE_RESTORE_FILE = "pre-restore.db";

const pad2 = (n: number) => String(n).padStart(2, "0");

/** heyso-backup-20261123-1430.db */
function backupFileName(now = new Date()): string {
  const date = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}`;
  const time = `${pad2(now.getHours())}${pad2(now.getMinutes())}`;
  return `heyso-backup-${date}-${time}.db`;
}

/** SQLite 파일은 항상 "SQLite format 3\0" 16바이트로 시작한다 */
function looksLikeSqlite(bytes: Uint8Array): boolean {
  const magic = "SQLite format 3\0";
  if (bytes.length < 100) return false;
  for (let i = 0; i < magic.length; i++) {
    if (bytes[i] !== magic.charCodeAt(i)) return false;
  }
  return true;
}

/**
 * 앱 DB 는 WAL 모드라서 파일 머리말(18·19번째 바이트)에 "WAL" 표시(2)가 들어 있다.
 * 이 표시가 있으면 메모리로 여는 deserialize 가 실패할 수 있고, PC 프로그램도 -wal 파일을 찾는다.
 * 백업 파일은 파일 하나로 완결되도록 일반 모드(1)로 바꿔 둔다. (데이터 내용은 그대로)
 */
function toStandaloneHeader(bytes: Uint8Array): Uint8Array {
  if (bytes[18] === 2) bytes[18] = 1;
  if (bytes[19] === 2) bytes[19] = 1;
  return bytes;
}

/** 폴더 선택 창. 사용자가 취소하면 예외가 나므로 null 로 바꾼다 */
async function pickDirectory(): Promise<Directory | null> {
  try {
    return await Directory.pickDirectoryAsync();
  } catch (e) {
    if (String(e).toLowerCase().includes("cancel")) return null;
    throw e;
  }
}

/**
 * 백업: 폴더를 골라 DB 를 통째로 저장한다.
 * @returns 저장한 파일 이름. 폴더 선택을 취소하면 null
 */
export async function exportBackup(db: SQLiteDatabase): Promise<string | null> {
  const dir = await pickDirectory();
  if (!dir) return null;

  const bytes = toStandaloneHeader(await db.serializeAsync());
  const name = backupFileName();
  const file = dir.createFile(name, BACKUP_MIME);
  try {
    await file.write(bytes);
  } catch (e) {
    // 빈 파일이 폴더에 남지 않도록 지운다
    try {
      file.delete();
    } catch {}
    throw e;
  }
  // 저장소에 따라 실제 파일 이름 대신 내부 ID 가 돌아올 수 있어서, 만든 이름을 그대로 알려 준다
  return name;
}

/**
 * 불러오기 1단계: 백업 파일을 골라 읽는다.
 * @returns 파일 내용. 선택을 취소하면 null
 */
export async function pickBackupFile(): Promise<Uint8Array | null> {
  const picked = await File.pickFileAsync();
  if (picked.canceled) return null;
  return picked.result.bytes();
}

/** 버전별로 반드시 있어야 하는 테이블 */
const REQUIRED_TABLES: Record<number, string[]> = {
  1: ["routine", "routine_day", "routine_item", "item_completion", "diary_entry"],
  2: ["routine", "routine_day", "routine_item", "item_completion", "diary_entry", "plan"],
  3: [
    "routine",
    "routine_day",
    "routine_item",
    "item_completion",
    "diary_entry",
    "plan",
    "app_setting",
  ],
};

/**
 * 덮어쓰기 단계에서 실패했을 때. 이때는 지금 데이터가 바뀌었을 수 있으므로
 * 앱 내부에 남겨 둔 복원 직전 사본을 안내한다.
 */
export class RestoreFailedError extends Error {
  name = "RestoreFailedError";
}

export const isRestoreFailedError = (e: unknown): e is RestoreFailedError =>
  e instanceof Error && e.name === "RestoreFailedError";

/** 메모리에 연 백업을 검사한다. 문제가 있으면 BackupError */
async function validateSource(source: SQLiteDatabase): Promise<void> {
  let version: number;
  let tables: Set<string>;
  let check: string | undefined;
  try {
    version = (await source.getFirstAsync<{ user_version: number }>("PRAGMA user_version"))
      ?.user_version ?? 0;
    const rows = await source.getAllAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table'",
    );
    tables = new Set(rows.map((r) => r.name));
    check = (await source.getFirstAsync<{ quick_check: string }>("PRAGMA quick_check"))
      ?.quick_check;
  } catch {
    throw new BackupError("백업 파일을 읽을 수 없어요. 파일이 손상되었을 수 있어요.");
  }

  if (version > LATEST_VERSION) {
    throw new BackupError("더 새 버전 앱에서 만든 백업이에요. 앱을 업데이트한 뒤 불러와 주세요.");
  }
  const required = REQUIRED_TABLES[version];
  if (!required || !required.every((t) => tables.has(t))) {
    throw new BackupError("이 앱의 백업 파일이 아니에요.");
  }
  if (check !== "ok") {
    throw new BackupError("백업 파일이 손상되어 있어요.");
  }
}

/**
 * 불러오기 2단계: 검사 → 최신 구조로 올리기(메모리 사본에서) → 지금 데이터 안전 사본 → 덮어쓰기 → 알림 재예약.
 *  - BackupError: 검사·준비 단계 실패. 지금 데이터는 전혀 바뀌지 않았다.
 *  - RestoreFailedError: 덮어쓰기 단계 실패. 지금 데이터가 바뀌었을 수 있다.
 */
export async function restoreBackup(db: SQLiteDatabase, bytes: Uint8Array): Promise<void> {
  if (!looksLikeSqlite(bytes)) {
    throw new BackupError("이 앱의 백업 파일이 아니에요.");
  }

  // ① 메모리에 따로 열어서 검사한다 (원본 배열은 건드리지 않도록 복사본 사용)
  let source: SQLiteDatabase;
  try {
    source = await deserializeDatabaseAsync(toStandaloneHeader(bytes.slice()));
  } catch {
    throw new BackupError("백업 파일을 열 수 없어요. 파일이 손상되었을 수 있어요.");
  }

  try {
    await validateSource(source);

    // ② 옛 버전 백업이면 "메모리 사본에서" 최신 구조로 올린다.
    //    실패해도 지금 DB 는 그대로라서 안전하다
    try {
      await migrateDb(source);
    } catch {
      throw new BackupError("백업 파일을 최신 구조로 바꾸지 못했어요.");
    }

    // ③ 덮어쓰기 전에 지금 데이터를 앱 내부에 남겨 둔다. 실패하면 여기서 멈춘다
    try {
      const safety = new File(Paths.document, PRE_RESTORE_FILE);
      if (safety.exists) safety.delete();
      safety.create();
      await safety.write(toStandaloneHeader(await db.serializeAsync()));
    } catch {
      throw new BackupError("지금 데이터를 따로 보관하지 못해서 불러오기를 멈췄어요.");
    }

    // ④ 실행 중인 DB 에 백업 내용을 그대로 복사 (user_version 도 함께 복사된다)
    try {
      await backupDatabaseAsync({ sourceDatabase: source, destDatabase: db });
    } catch (e) {
      throw new RestoreFailedError(String(e));
    }
  } finally {
    await source.closeAsync();
  }

  // ⑤ 바뀐 루틴에 맞춰 알림을 다시 예약한다 (실패해도 내부에서 경고만 남기고 넘어간다)
  await rescheduleAll(db);
}
