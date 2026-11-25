import {
  backupFileName,
  checkBackupShape,
  looksLikeSqlite,
  NOT_APP_BACKUP,
  REQUIRED_TABLES,
  toStandaloneHeader,
} from "../backup-file";
import { LATEST_VERSION } from "../migrations";

/** SQLite 머리말을 가진 100바이트짜리 가짜 파일 */
function fakeSqlite(): Uint8Array {
  const bytes = new Uint8Array(100);
  const magic = "SQLite format 3\0";
  for (let i = 0; i < magic.length; i++) bytes[i] = magic.charCodeAt(i);
  return bytes;
}

test("backupFileName: 날짜·시각을 0 채워서 붙인다", () => {
  expect(backupFileName(new Date(2026, 10, 3, 9, 5))).toBe("heyso-backup-20261103-0905.db");
});

describe("looksLikeSqlite", () => {
  test("SQLite 머리말이면 true", () => {
    expect(looksLikeSqlite(fakeSqlite())).toBe(true);
  });

  test("100바이트보다 짧으면 false", () => {
    expect(looksLikeSqlite(fakeSqlite().slice(0, 50))).toBe(false);
  });

  test("머리말이 다르면 false (예: 사진 파일)", () => {
    const bytes = fakeSqlite();
    bytes[0] = 0xff;
    expect(looksLikeSqlite(bytes)).toBe(false);
  });
});

describe("toStandaloneHeader", () => {
  test("WAL 표시(2)를 일반 모드(1)로 바꾼다", () => {
    const bytes = fakeSqlite();
    bytes[18] = 2;
    bytes[19] = 2;
    const out = toStandaloneHeader(bytes);
    expect([out[18], out[19]]).toEqual([1, 1]);
    expect(out).toBe(bytes); // 같은 배열을 고친다
  });

  test("이미 일반 모드면 그대로", () => {
    const bytes = fakeSqlite();
    bytes[18] = 1;
    bytes[19] = 1;
    expect([...toStandaloneHeader(bytes).slice(18, 20)]).toEqual([1, 1]);
  });
});

describe("checkBackupShape", () => {
  const shape = (version: number, tables: string[], quickCheck = "ok") =>
    checkBackupShape({
      version,
      tables: new Set(tables),
      quickCheck,
      latestVersion: LATEST_VERSION,
    });

  test("DB 버전마다 필요한 테이블 목록이 있어야 한다 (마이그레이션을 추가하면 여기도 추가)", () => {
    for (let v = 1; v <= LATEST_VERSION; v++) {
      expect(REQUIRED_TABLES[v]).toBeDefined();
    }
  });

  test("버전별 필요한 테이블이 다 있으면 통과 (옛 버전 백업 포함)", () => {
    for (let v = 1; v <= LATEST_VERSION; v++) {
      expect(shape(v, REQUIRED_TABLES[v])).toBeNull();
    }
  });

  test("테이블이 더 있어도 괜찮다", () => {
    expect(shape(1, [...REQUIRED_TABLES[1], "sqlite_sequence"])).toBeNull();
  });

  test("더 새 버전 앱의 백업은 거부", () => {
    expect(shape(LATEST_VERSION + 1, REQUIRED_TABLES[LATEST_VERSION])).toMatch(/더 새 버전/);
  });

  test("버전 0(이 앱이 만들지 않은 DB)은 거부", () => {
    expect(shape(0, REQUIRED_TABLES[LATEST_VERSION])).toBe(NOT_APP_BACKUP);
  });

  test("필요한 테이블이 빠지면 거부", () => {
    const missing = REQUIRED_TABLES[1].filter((t) => t !== "diary_entry");
    expect(shape(1, missing)).toBe(NOT_APP_BACKUP);
  });

  test("무결성 검사가 ok 가 아니면 손상으로 거부", () => {
    expect(shape(1, REQUIRED_TABLES[1], "*** in database main ***")).toMatch(/손상/);
    // 검사 결과를 못 읽은 경우(undefined)도 손상으로 본다
    expect(
      checkBackupShape({
        version: 1,
        tables: new Set(REQUIRED_TABLES[1]),
        quickCheck: undefined,
        latestVersion: LATEST_VERSION,
      }),
    ).toMatch(/손상/);
  });
});
