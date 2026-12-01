import type { SQLiteDatabase } from "expo-sqlite";
import { toDday, type Dday, type DdayInput, type DdayRow } from "../types";

/** 모든 디데이. 정렬은 오늘 날짜에 따라 달라지므로 화면에서 sortDdays 로 한다 */
export async function listDdays(db: SQLiteDatabase): Promise<Dday[]> {
  const rows = await db.getAllAsync<DdayRow>("SELECT * FROM dday ORDER BY created_at, id");
  return rows.map(toDday);
}

export async function getDday(db: SQLiteDatabase, id: number): Promise<Dday | null> {
  const row = await db.getFirstAsync<DdayRow>("SELECT * FROM dday WHERE id = ?", id);
  return row ? toDday(row) : null;
}

/**
 * 음력이면 계산용 값(반복·N·1일로 세기·표시 방식·핀)을 기본값으로 정리해서 저장한다.
 * DD-5: 핀이 켜진 양력 항목을 음력으로 바꿔 저장하면 핀이 꺼진다.
 */
function toParams(input: DdayInput) {
  const lunar = input.calendarType === "lunar";
  const repeatType = lunar ? "none" : input.repeatType;
  return [
    input.title,
    input.calendarType,
    input.date,
    repeatType,
    repeatType === "interval" ? input.intervalDays : null,
    !lunar && input.countFromOne ? 1 : 0,
    lunar ? "dday" : input.displayMode,
    input.color,
    input.icon,
    !lunar && input.pinned ? 1 : 0,
  ] as const;
}

export async function createDday(db: SQLiteDatabase, input: DdayInput): Promise<number> {
  const now = Date.now();
  const result = await db.runAsync(
    `INSERT INTO dday (title, calendar_type, date, repeat_type, interval_days, count_from_one,
                       display_mode, color, icon, pinned, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ...toParams(input),
    now,
    now,
  );
  return result.lastInsertRowId;
}

export async function updateDday(db: SQLiteDatabase, id: number, input: DdayInput) {
  await db.runAsync(
    `UPDATE dday SET title = ?, calendar_type = ?, date = ?, repeat_type = ?, interval_days = ?,
                     count_from_one = ?, display_mode = ?, color = ?, icon = ?, pinned = ?,
                     updated_at = ?
     WHERE id = ?`,
    ...toParams(input),
    Date.now(),
    id,
  );
}

export async function deleteDday(db: SQLiteDatabase, id: number) {
  await db.runAsync("DELETE FROM dday WHERE id = ?", id);
}

/** 목록에서 밀어서 고정/해제. 음력은 고정할 수 없으므로 양력만 바뀐다 (DD-5) */
export async function setDdayPinned(db: SQLiteDatabase, id: number, pinned: boolean) {
  await db.runAsync(
    "UPDATE dday SET pinned = ?, updated_at = ? WHERE id = ? AND calendar_type = 'solar'",
    pinned ? 1 : 0,
    Date.now(),
    id,
  );
}
