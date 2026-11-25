import { sortTodos } from "@/utils/todo-sort";
import type { SQLiteDatabase } from "expo-sqlite";
import {
  toTodo,
  toTodoGroup,
  type Todo,
  type TodoGroup,
  type TodoGroupRow,
  type TodoRow,
} from "../types";

export type TodoGroupWithTodos = { group: TodoGroup; todos: Todo[] };

/** 모든 그룹(만든 순)과 각 그룹의 할 일(정렬된 상태) */
export async function listGroupsWithTodos(db: SQLiteDatabase): Promise<TodoGroupWithTodos[]> {
  const groups = await db.getAllAsync<TodoGroupRow>(
    "SELECT * FROM todo_group ORDER BY created_at, id",
  );
  const todos = (await db.getAllAsync<TodoRow>("SELECT * FROM todo")).map(toTodo);
  return groups.map((row) => ({
    group: toTodoGroup(row),
    todos: sortTodos(todos.filter((t) => t.groupId === row.id)),
  }));
}

export async function getGroup(db: SQLiteDatabase, id: number): Promise<TodoGroup | null> {
  const row = await db.getFirstAsync<TodoGroupRow>("SELECT * FROM todo_group WHERE id = ?", id);
  return row ? toTodoGroup(row) : null;
}

export async function createGroup(db: SQLiteDatabase, name: string): Promise<number> {
  const result = await db.runAsync(
    "INSERT INTO todo_group (name, created_at) VALUES (?, ?)",
    name,
    Date.now(),
  );
  return result.lastInsertRowId;
}

export async function renameGroup(db: SQLiteDatabase, id: number, name: string) {
  await db.runAsync("UPDATE todo_group SET name = ? WHERE id = ?", name, id);
}

/** 그룹을 지우면 그 안의 할 일도 함께 지워진다 (ON DELETE CASCADE) */
export async function deleteGroup(db: SQLiteDatabase, id: number) {
  await db.runAsync("DELETE FROM todo_group WHERE id = ?", id);
}

export async function addTodo(db: SQLiteDatabase, groupId: number, title: string): Promise<Todo> {
  const now = Date.now();
  const result = await db.runAsync(
    "INSERT INTO todo (group_id, title, done, created_at) VALUES (?, ?, 0, ?)",
    groupId,
    title,
    now,
  );
  return { id: result.lastInsertRowId, groupId, title, done: false, createdAt: now, doneAt: null };
}

/** 체크/해제. 끝낸 시각은 정렬에 쓴다 */
export async function setTodoDone(db: SQLiteDatabase, id: number, done: boolean, at: number) {
  await db.runAsync(
    "UPDATE todo SET done = ?, done_at = ? WHERE id = ?",
    done ? 1 : 0,
    done ? at : null,
    id,
  );
}

export async function deleteTodo(db: SQLiteDatabase, id: number) {
  await db.runAsync("DELETE FROM todo WHERE id = ?", id);
}

/** 그룹 안에서 끝낸 일만 모두 지운다 */
export async function clearDoneTodos(db: SQLiteDatabase, groupId: number) {
  await db.runAsync("DELETE FROM todo WHERE group_id = ? AND done = 1", groupId);
}
