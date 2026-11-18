import type { SQLiteDatabase } from "expo-sqlite";
import { toRoutine, type Routine, type RoutineRow } from "../types";

async function getDays(db: SQLiteDatabase, routineId: number) {
  const rows = await db.getAllAsync<{ day_of_week: number }>(
    "SELECT day_of_week FROM routine_day WHERE routine_id = ? ORDER BY day_of_week",
    routineId,
  );
  return rows.map((r) => r.day_of_week);
}

/** Row + 요일 목록을 합쳐 Routine 으로 (변환 자체는 types.ts 의 toRoutine) */
async function loadRoutine(
  db: SQLiteDatabase,
  row: RoutineRow,
): Promise<Routine> {
  return toRoutine(row, await getDays(db, row.id));
}

export async function listRoutines(db: SQLiteDatabase): Promise<Routine[]> {
  const rows = await db.getAllAsync<RoutineRow>(
    "SELECT * FROM routine ORDER BY created_at",
  );
  return Promise.all(rows.map((row) => loadRoutine(db, row)));
}

export async function getRoutine(
  db: SQLiteDatabase,
  id: number,
): Promise<Routine | null> {
  const row = await db.getFirstAsync<RoutineRow>(
    "SELECT * FROM routine WHERE id = ?",
    id,
  );
  return row ? loadRoutine(db, row) : null;
}

/** 오늘 화면용: 특정 요일(0=일)에 배정된 루틴 */
export async function getRoutineForDay(db: SQLiteDatabase, dayOfWeek: number) {
  const row = await db.getFirstAsync<RoutineRow>(
    `SELECT r.* FROM routine r
       JOIN routine_day d ON d.routine_id = r.id
      WHERE d.day_of_week = ?`,
    dayOfWeek,
  );
  return row ? loadRoutine(db, row) : null;
}

export async function createRoutine(
  db: SQLiteDatabase,
  name: string,
  days: number[],
) {
  let newId = 0;
  await db.withTransactionAsync(async () => {
    const result = await db.runAsync(
      "INSERT INTO routine (name, created_at) VALUES (?, ?)",
      name,
      Date.now(),
    );
    newId = result.lastInsertRowId;
    await setDays(db, newId, days);
  });
  return newId;
}

export async function updateRoutine(
  db: SQLiteDatabase,
  id: number,
  name: string,
  days: number[],
) {
  await db.withTransactionAsync(async () => {
    await db.runAsync("UPDATE routine SET name = ? WHERE id = ?", name, id);
    await setDays(db, id, days);
  });
}

export async function deleteRoutine(db: SQLiteDatabase, id: number) {
  // routine_day, routine_item, item_completion 은 CASCADE 로 함께 삭제
  await db.runAsync("DELETE FROM routine WHERE id = ?", id);
}

/** 요일 배정을 통째로 교체. 다른 루틴이 가진 요일이면 이쪽으로 옮겨옴 */
async function setDays(db: SQLiteDatabase, routineId: number, days: number[]) {
  await db.runAsync("DELETE FROM routine_day WHERE routine_id = ?", routineId);
  for (const day of days) {
    await db.runAsync(
      "INSERT OR REPLACE INTO routine_day (day_of_week, routine_id) VALUES (?, ?)",
      day,
      routineId,
    );
  }
}
