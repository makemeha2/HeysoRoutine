import type { SQLiteDatabase } from "expo-sqlite";

export const LATEST_VERSION = 5;

export async function migrateDb(db: SQLiteDatabase) {
  // 연결 설정은 트랜잭션 "밖"에서 실행해야 합니다 (공식 문서 권장)
  await db.execAsync("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");

  const row = await db.getFirstAsync<{ user_version: number }>(
    "PRAGMA user_version",
  );
  const current = row?.user_version ?? 0;
  if (current >= LATEST_VERSION) return; // 이미 최신

  await db.withTransactionAsync(async () => {
    if (current < 1) {
      await db.execAsync(`
        CREATE TABLE routine (
          id         INTEGER PRIMARY KEY AUTOINCREMENT,
          name       TEXT    NOT NULL,
          created_at INTEGER NOT NULL
        );

        CREATE TABLE routine_day (
          day_of_week INTEGER PRIMARY KEY CHECK (day_of_week BETWEEN 0 AND 6),
          routine_id  INTEGER NOT NULL REFERENCES routine(id) ON DELETE CASCADE
        );

        CREATE TABLE routine_item (
          id            INTEGER PRIMARY KEY AUTOINCREMENT,
          routine_id    INTEGER NOT NULL REFERENCES routine(id) ON DELETE CASCADE,
          title         TEXT    NOT NULL,
          start_minute  INTEGER NOT NULL CHECK (start_minute BETWEEN 0 AND 1439),
          duration_min  INTEGER NOT NULL DEFAULT 30,
          memo          TEXT    NOT NULL DEFAULT '',
          color         TEXT    NOT NULL DEFAULT 'sage',
          alarm_enabled INTEGER NOT NULL DEFAULT 1,
          pre_alarm_min INTEGER NOT NULL DEFAULT 0 CHECK (pre_alarm_min IN (0, 5, 15))
        );
        CREATE INDEX idx_item_routine ON routine_item(routine_id);

        CREATE TABLE item_completion (
          item_id      INTEGER NOT NULL REFERENCES routine_item(id) ON DELETE CASCADE,
          date         TEXT    NOT NULL,
          completed_at INTEGER NOT NULL,
          PRIMARY KEY (item_id, date)
        );

        CREATE TABLE diary_entry (
          id         INTEGER PRIMARY KEY AUTOINCREMENT,
          date       TEXT    NOT NULL,
          title      TEXT    NOT NULL,
          content    TEXT    NOT NULL DEFAULT '',
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );
        CREATE INDEX idx_diary_date ON diary_entry(date);
      `);
    }
    if (current < 2) {
      // 짧은계획: 지금 집중할 일 하나를 적어 두는 표
      await db.execAsync(`
        CREATE TABLE plan (
          id         INTEGER PRIMARY KEY AUTOINCREMENT,
          category   TEXT    NOT NULL DEFAULT '',
          title      TEXT    NOT NULL,
          method     TEXT    NOT NULL DEFAULT '',
          result     TEXT    NOT NULL DEFAULT '',
          status     TEXT    NOT NULL DEFAULT 'in_progress'
                     CHECK (status IN ('in_progress', 'done', 'follow_up')),
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );
        CREATE INDEX idx_plan_status_updated ON plan(status, updated_at);
      `);
    }
    if (current < 3) {
      // 앱 설정 (캘린더 연동 여부, 보기 방식 등). 값은 JSON 문자열
      await db.execAsync(`
        CREATE TABLE app_setting (
          key   TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );
      `);
    }
    if (current < 4) {
      // 짧은계획 → "지금 목표" 한 줄로 단순화. 진행중인 가장 최근 계획을 목표로 옮기고 표를 지운다
      await db.execAsync(`
        INSERT OR REPLACE INTO app_setting (key, value)
          SELECT 'today.goal', json_quote(title) FROM plan
          WHERE status = 'in_progress'
          ORDER BY updated_at DESC, id DESC LIMIT 1;
        DROP TABLE plan;

        CREATE TABLE todo_group (
          id         INTEGER PRIMARY KEY AUTOINCREMENT,
          name       TEXT    NOT NULL,
          created_at INTEGER NOT NULL
        );
        CREATE TABLE todo (
          id         INTEGER PRIMARY KEY AUTOINCREMENT,
          group_id   INTEGER NOT NULL REFERENCES todo_group(id) ON DELETE CASCADE,
          title      TEXT    NOT NULL,
          done       INTEGER NOT NULL DEFAULT 0,
          created_at INTEGER NOT NULL,
          done_at    INTEGER
        );
        CREATE INDEX idx_todo_group ON todo(group_id);
      `);
      await db.runAsync(
        "INSERT INTO todo_group (name, created_at) VALUES (?, ?)",
        "기본",
        Date.now(),
      );
    }
    if (current < 5) {
      // 디데이 (요구사항 6장). 다음 도래일은 저장하지 않고 볼 때마다 계산한다
      await db.execAsync(`
        CREATE TABLE dday (
          id             INTEGER PRIMARY KEY AUTOINCREMENT,
          title          TEXT    NOT NULL,
          calendar_type  TEXT    NOT NULL DEFAULT 'solar' CHECK (calendar_type IN ('solar', 'lunar')),
          date           TEXT    NOT NULL,
          repeat_type    TEXT    NOT NULL DEFAULT 'none' CHECK (repeat_type IN ('yearly', 'interval', 'none')),
          interval_days  INTEGER,
          count_from_one INTEGER NOT NULL DEFAULT 0,
          display_mode   TEXT    NOT NULL DEFAULT 'dday' CHECK (display_mode IN ('dday', 'date')),
          color          TEXT    NOT NULL DEFAULT 'sage',
          icon           TEXT    NOT NULL DEFAULT 'star',
          pinned         INTEGER NOT NULL DEFAULT 0,
          created_at     INTEGER NOT NULL,
          updated_at     INTEGER NOT NULL
        );
      `);
    }
    // 나중에 바꿀 때는 여기에 if (current < 6) { ... } 를 덧붙입니다
    await db.execAsync(`PRAGMA user_version = ${LATEST_VERSION}`);
  });
}
