import { rescheduleAll } from "@/notifications/scheduler";
import { Directory, File, Paths } from "expo-file-system";
import {
  backupDatabaseAsync,
  deserializeDatabaseAsync,
  type SQLiteDatabase,
} from "expo-sqlite";
import { LATEST_VERSION, migrateDb } from "./migrations";

/** 사용자에게 그대로 보여 줄 수 있는 오류 (message 가 안내 문구) */
export class BackupError extends Error {}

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
  await file.write(bytes);
  // SAF 는 같은 이름이 있으면 "이름 (1).db" 처럼 바꿔 만들 수 있으므로 실제 이름을 돌려준다
  return file.name || name;
}

/**
 * 불러오기 1단계: 백업 파일을 골라 읽는다.
 * @returns 파일 내용. 선택을 취소하면 null
 */
export async function pickBackupFile(): Promise<Uint8Array | null> {
  const picked = await File.pickFileAsync({ mimeTypes: "*/*" });
  if (picked.canceled) return null;
  return picked.result.bytes();
}

/**
 * 불러오기 2단계: 검사 → 지금 데이터 안전 사본 → 덮어쓰기 → 최신 구조로 올리기 → 알림 재예약.
 * 검사에서 실패하면 지금 DB 는 전혀 건드리지 않는다.
 */
export async function restoreBackup(db: SQLiteDatabase, bytes: Uint8Array): Promise<void> {
  if (!looksLikeSqlite(bytes)) {
    throw new BackupError("이 앱의 백업 파일이 아니에요.");
  }

  // ① 메모리에 따로 열어서 검사한다
  let source: SQLiteDatabase;
  try {
    source = await deserializeDatabaseAsync(toStandaloneHeader(bytes));
  } catch {
    throw new BackupError("백업 파일을 열 수 없어요. 파일이 손상되었을 수 있어요.");
  }

  try {
    const routineTable = await source.getFirstAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'routine'",
    );
    if (!routineTable) throw new BackupError("이 앱의 백업 파일이 아니에요.");

    const version = await source.getFirstAsync<{ user_version: number }>("PRAGMA user_version");
    if ((version?.user_version ?? 0) > LATEST_VERSION) {
      throw new BackupError("더 새 버전 앱에서 만든 백업이에요. 앱을 업데이트한 뒤 불러와 주세요.");
    }

    // ② 덮어쓰기 전에 지금 데이터를 앱 내부에 남겨 둔다
    const safety = new File(Paths.document, PRE_RESTORE_FILE);
    if (safety.exists) safety.delete();
    safety.create();
    await safety.write(toStandaloneHeader(await db.serializeAsync()));

    // ③ 실행 중인 DB 에 백업 내용을 그대로 복사 (user_version 도 함께 복사된다)
    await backupDatabaseAsync({ sourceDatabase: source, destDatabase: db });
  } finally {
    await source.closeAsync();
  }

  // ④ 옛 버전 백업이면 최신 구조로 올리고, 바뀐 루틴에 맞춰 알림을 다시 예약한다
  await migrateDb(db);
  await rescheduleAll(db);
}
