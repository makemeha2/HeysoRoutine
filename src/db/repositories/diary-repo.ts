import type { SQLiteDatabase } from "expo-sqlite";
import {
  toDiaryEntry,
  type DiaryEntry,
  type DiaryEntryInput,
  type DiaryEntryRow,
} from "../types";

/** 최신 날짜가 위, 같은 날이면 나중에 쓴 글이 위 (D-2) */
export async function listEntries(db: SQLiteDatabase): Promise<DiaryEntry[]> {
  const rows = await db.getAllAsync<DiaryEntryRow>(
    "SELECT * FROM diary_entry ORDER BY date DESC, created_at DESC",
  );
  return rows.map(toDiaryEntry);
}

/** 한 달치 일기 (정렬은 listEntries 와 같다). start 이상 end 미만, "YYYY-MM-DD" 문자열 비교 */
export async function listEntriesInRange(
  db: SQLiteDatabase,
  start: string,
  end: string,
): Promise<DiaryEntry[]> {
  const rows = await db.getAllAsync<DiaryEntryRow>(
    `SELECT * FROM diary_entry WHERE date >= ? AND date < ?
     ORDER BY date DESC, created_at DESC`,
    start,
    end,
  );
  return rows.map(toDiaryEntry);
}

export async function getEntry(
  db: SQLiteDatabase,
  id: number,
): Promise<DiaryEntry | null> {
  const row = await db.getFirstAsync<DiaryEntryRow>(
    "SELECT * FROM diary_entry WHERE id = ?",
    id,
  );
  return row ? toDiaryEntry(row) : null;
}

export async function createEntry(
  db: SQLiteDatabase,
  input: DiaryEntryInput,
): Promise<number> {
  const now = Date.now();
  const result = await db.runAsync(
    `INSERT INTO diary_entry (date, title, content, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?)`,
    input.date,
    input.title,
    input.content,
    now,
    now,
  );
  return result.lastInsertRowId;
}

export async function updateEntry(
  db: SQLiteDatabase,
  id: number,
  input: DiaryEntryInput,
) {
  await db.runAsync(
    "UPDATE diary_entry SET date = ?, title = ?, content = ?, updated_at = ? WHERE id = ?",
    input.date,
    input.title,
    input.content,
    Date.now(),
    id,
  );
}

export async function deleteEntry(db: SQLiteDatabase, id: number) {
  await db.runAsync("DELETE FROM diary_entry WHERE id = ?", id);
}
