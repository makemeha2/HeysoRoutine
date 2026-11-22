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

/** 루틴별 항목 개수 (루틴 목록 화면용) */
export async function countItemsByRoutine(
  db: SQLiteDatabase,
): Promise<Map<number, number>> {
  const rows = await db.getAllAsync<{ routine_id: number; cnt: number }>(
    "SELECT routine_id, COUNT(*) AS cnt FROM routine_item GROUP BY routine_id",
  );
  return new Map(rows.map((r) => [r.routine_id, r.cnt]));
}

/** 알림 예약용: "알림 켜진 항목 × 그 루틴의 적용 요일" 한 줄씩 */
export type AlarmTarget = RoutineItem & { dayOfWeek: number; routineName: string };

export async function listAlarmTargets(db: SQLiteDatabase): Promise<AlarmTarget[]> {
  // JOIN 으로 한 번에: 항목 1개가 월~금 루틴에 있으면 5줄이 나온다
  const rows = await db.getAllAsync<
    RoutineItemRow & { day_of_week: number; routine_name: string }
  >(
    `SELECT i.*, d.day_of_week, r.name AS routine_name
       FROM routine_item i
       JOIN routine_day d ON d.routine_id = i.routine_id
       JOIN routine r     ON r.id = i.routine_id
      WHERE i.alarm_enabled = 1
      ORDER BY d.day_of_week, i.start_minute, i.id`,
  );
  return rows.map((row) => ({
    ...toRoutineItem(row),
    dayOfWeek: row.day_of_week,
    routineName: row.routine_name,
  }));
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

/**
 * 한 루틴의 항목을 모두 다른 루틴으로 복사 (루틴 복사용).
 * INSERT … SELECT 한 번으로 끝내고, 완료 기록(item_completion)은 복사하지 않는다.
 * 트랜잭션은 부르는 쪽(duplicateRoutine)이 연다.
 */
export async function copyItems(
  db: SQLiteDatabase,
  fromRoutineId: number,
  toRoutineId: number,
) {
  await db.runAsync(
    `INSERT INTO routine_item
       (routine_id, title, start_minute, duration_min, memo, color, alarm_enabled, pre_alarm_min)
     SELECT ?, title, start_minute, duration_min, memo, color, alarm_enabled, pre_alarm_min
       FROM routine_item
      WHERE routine_id = ?
      ORDER BY start_minute, id`,
    toRoutineId,
    fromRoutineId,
  );
}

export async function deleteItem(db: SQLiteDatabase, id: number) {
  // item_completion 은 CASCADE 로 함께 삭제
  await db.runAsync("DELETE FROM routine_item WHERE id = ?", id);
}
