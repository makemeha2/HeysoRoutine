import type { SQLiteDatabase } from "expo-sqlite";
import {
  toRoutineItem,
  type RoutineItem,
  type RoutineItemInput,
  type RoutineItemRow,
} from "../types";

export async function listItems(
  db: SQLiteDatabase,
  routineId: number,
): Promise<RoutineItem[]> {
  const rows = await db.getAllAsync<RoutineItemRow>(
    // 시작 시각이 같으면 먼저 만든 항목이 앞 (R-5)
    "SELECT * FROM routine_item WHERE routine_id = ? ORDER BY start_minute, id",
    routineId,
  );
  return rows.map(toRoutineItem);
}

export async function getItem(
  db: SQLiteDatabase,
  id: number,
): Promise<RoutineItem | null> {
  const row = await db.getFirstAsync<RoutineItemRow>(
    "SELECT * FROM routine_item WHERE id = ?",
    id,
  );
  return row ? toRoutineItem(row) : null;
}

export async function createItem(
  db: SQLiteDatabase,
  input: RoutineItemInput,
): Promise<number> {
  const result = await db.runAsync(
    `INSERT INTO routine_item
       (routine_id, title, start_minute, duration_min, memo, color, alarm_enabled, pre_alarm_min)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    input.routineId,
    input.title,
    input.startMinute,
    input.durationMin,
    input.memo,
    input.color,
    input.alarmEnabled ? 1 : 0,
    input.preAlarmMin,
  );
  return result.lastInsertRowId;
}

export async function updateItem(
  db: SQLiteDatabase,
  id: number,
  input: RoutineItemInput,
) {
  await db.runAsync(
    `UPDATE routine_item
        SET routine_id = ?, title = ?, start_minute = ?, duration_min = ?,
            memo = ?, color = ?, alarm_enabled = ?, pre_alarm_min = ?
      WHERE id = ?`,
    input.routineId,
    input.title,
    input.startMinute,
    input.durationMin,
    input.memo,
    input.color,
    input.alarmEnabled ? 1 : 0,
    input.preAlarmMin,
    id,
  );
}

export async function deleteItem(db: SQLiteDatabase, id: number) {
  // item_completion 은 CASCADE 로 함께 삭제
  await db.runAsync("DELETE FROM routine_item WHERE id = ?", id);
}
