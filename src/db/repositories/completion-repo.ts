import type { SQLiteDatabase } from "expo-sqlite";

/** 해당 날짜에 완료한 항목 id 집합 → 화면에서 set.has(item.id) 로 확인 */
export async function listCompletedItemIds(
  db: SQLiteDatabase,
  date: string,
): Promise<Set<number>> {
  const rows = await db.getAllAsync<{ item_id: number }>(
    "SELECT item_id FROM item_completion WHERE date = ?",
    date,
  );
  return new Set(rows.map((r) => r.item_id));
}

export async function setCompleted(
  db: SQLiteDatabase,
  itemId: number,
  date: string,
  done: boolean,
) {
  if (done) {
    // 이미 체크돼 있으면 무시 (PK: item_id + date)
    await db.runAsync(
      "INSERT OR IGNORE INTO item_completion (item_id, date, completed_at) VALUES (?, ?, ?)",
      itemId,
      date,
      Date.now(),
    );
  } else {
    await db.runAsync(
      "DELETE FROM item_completion WHERE item_id = ? AND date = ?",
      itemId,
      date,
    );
  }
}
