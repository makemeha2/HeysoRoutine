/**
 * 백업 파일을 다루는 "순수 함수" 모음.
 * 네이티브 모듈(expo-sqlite, expo-file-system)을 쓰지 않아서 단위 테스트로 바로 검사할 수 있다.
 */

const pad2 = (n: number) => String(n).padStart(2, "0");

export const NOT_APP_BACKUP = "이 앱의 백업 파일이 아니에요.";

/** heyso-backup-20261123-1430.db */
export function backupFileName(now = new Date()): string {
  const date = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}`;
  const time = `${pad2(now.getHours())}${pad2(now.getMinutes())}`;
  return `heyso-backup-${date}-${time}.db`;
}

/** SQLite 파일은 항상 "SQLite format 3\0" 16바이트로 시작한다 */
export function looksLikeSqlite(bytes: Uint8Array): boolean {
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
 * 주의: 넘겨받은 배열을 직접 고친다.
 */
export function toStandaloneHeader(bytes: Uint8Array): Uint8Array {
  if (bytes[18] === 2) bytes[18] = 1;
  if (bytes[19] === 2) bytes[19] = 1;
  return bytes;
}

const V1_TABLES = ["routine", "routine_day", "routine_item", "item_completion", "diary_entry"];

/** 버전별로 반드시 있어야 하는 테이블 */
export const REQUIRED_TABLES: Record<number, string[]> = {
  1: V1_TABLES,
  2: [...V1_TABLES, "plan"],
  3: [...V1_TABLES, "plan", "app_setting"],
  4: [...V1_TABLES, "app_setting", "todo_group", "todo"],
  5: [...V1_TABLES, "app_setting", "todo_group", "todo", "dday"],
};

/**
 * 백업 DB 의 모양을 검사한다.
 * @returns 문제가 있으면 사용자에게 보여 줄 문구, 괜찮으면 null
 */
export function checkBackupShape({
  version,
  tables,
  quickCheck,
  latestVersion,
}: {
  version: number;
  tables: Set<string>;
  quickCheck: string | undefined;
  latestVersion: number;
}): string | null {
  if (version > latestVersion) {
    return "더 새 버전 앱에서 만든 백업이에요. 앱을 업데이트한 뒤 불러와 주세요.";
  }
  const required = REQUIRED_TABLES[version];
  if (!required || !required.every((t) => tables.has(t))) return NOT_APP_BACKUP;
  if (quickCheck !== "ok") return "백업 파일이 손상되어 있어요.";
  return null;
}
