import type { SQLiteDatabase } from "expo-sqlite";
import { copyItems } from "./item-repo";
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

/**
 * 루틴 목록. 루틴마다 요일을 따로 조회하면 루틴 N개에 쿼리가 N+1번 나간다(N+1 문제).
 * 그래서 요일 전체를 한 번에 읽어 JS 에서 묶는다 → 쿼리 2번으로 끝.
 */
export async function listRoutines(db: SQLiteDatabase): Promise<Routine[]> {
  const rows = await db.getAllAsync<RoutineRow>(
    "SELECT * FROM routine ORDER BY created_at",
  );
  const dayRows = await db.getAllAsync<{ day_of_week: number; routine_id: number }>(
    "SELECT day_of_week, routine_id FROM routine_day ORDER BY day_of_week",
  );

  const daysByRoutine = new Map<number, number[]>();
  for (const d of dayRows) {
    const list = daysByRoutine.get(d.routine_id) ?? [];
    list.push(d.day_of_week);
    daysByRoutine.set(d.routine_id, list);
  }
  return rows.map((row) => toRoutine(row, daysByRoutine.get(row.id) ?? []));
}

/** 요일별로 어떤 루틴이 배정돼 있는지 (편집 화면에서 "다른 루틴 요일" 안내용) */
export async function listDayOwners(
  db: SQLiteDatabase,
): Promise<Map<number, { routineId: number; name: string }>> {
  const rows = await db.getAllAsync<{ day_of_week: number; id: number; name: string }>(
    `SELECT d.day_of_week, r.id, r.name
       FROM routine_day d JOIN routine r ON r.id = d.routine_id`,
  );
  return new Map(
    rows.map((r) => [r.day_of_week, { routineId: r.id, name: r.name }]),
  );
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

/**
 * 기존 루틴을 복사해 새 루틴을 만든다. 이름·요일은 새로 받고, 항목은 원본 그대로 복사.
 * 루틴 생성 + 요일 + 항목 복사를 트랜잭션 하나로 묶어 중간에 실패하면 아무것도 남지 않게.
 */
export async function duplicateRoutine(
  db: SQLiteDatabase,
  sourceId: number,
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
    await copyItems(db, sourceId, newId);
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
