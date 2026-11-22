import type { SQLiteDatabase } from "expo-sqlite";
import { toPlan, type Plan, type PlanInput, type PlanRow } from "../types";

/** 최근에 고친(또는 등록한) 계획이 위 */
export async function listPlans(db: SQLiteDatabase): Promise<Plan[]> {
  const rows = await db.getAllAsync<PlanRow>(
    "SELECT * FROM plan ORDER BY updated_at DESC, id DESC",
  );
  return rows.map(toPlan);
}

export async function getPlan(db: SQLiteDatabase, id: number): Promise<Plan | null> {
  const row = await db.getFirstAsync<PlanRow>("SELECT * FROM plan WHERE id = ?", id);
  return row ? toPlan(row) : null;
}

/** 오늘 화면의 '지금 집중' 카드: 진행중인 것 중 가장 최근 1개 */
export async function getFocusPlan(db: SQLiteDatabase): Promise<Plan | null> {
  const row = await db.getFirstAsync<PlanRow>(
    `SELECT * FROM plan WHERE status = 'in_progress'
     ORDER BY updated_at DESC, id DESC LIMIT 1`,
  );
  return row ? toPlan(row) : null;
}

/** 입력 화면의 카테고리 칩: 최근에 쓴 순서, 빈 값 제외, 최대 8개 */
export async function listRecentCategories(db: SQLiteDatabase): Promise<string[]> {
  const rows = await db.getAllAsync<{ category: string }>(
    `SELECT category FROM plan WHERE category <> ''
     GROUP BY category ORDER BY MAX(updated_at) DESC LIMIT 8`,
  );
  return rows.map((r) => r.category);
}

export async function createPlan(db: SQLiteDatabase, input: PlanInput): Promise<number> {
  const now = Date.now();
  const result = await db.runAsync(
    `INSERT INTO plan (category, title, method, result, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    input.category,
    input.title,
    input.method,
    input.result,
    input.status,
    now,
    now,
  );
  return result.lastInsertRowId;
}

export async function updatePlan(db: SQLiteDatabase, id: number, input: PlanInput) {
  await db.runAsync(
    `UPDATE plan SET category = ?, title = ?, method = ?, result = ?, status = ?, updated_at = ?
     WHERE id = ?`,
    input.category,
    input.title,
    input.method,
    input.result,
    input.status,
    Date.now(),
    id,
  );
}

export async function deletePlan(db: SQLiteDatabase, id: number) {
  await db.runAsync("DELETE FROM plan WHERE id = ?", id);
}
