import { sortTodos } from "../todo-sort";

const todo = (id: number, done: boolean, createdAt: number, doneAt: number | null = null) => ({
  id,
  done,
  createdAt,
  doneAt,
});

describe("sortTodos", () => {
  test("만든 순서대로, 체크 여부와 상관없이 자리가 그대로", () => {
    const sorted = sortTodos([
      todo(1, true, 100, 500),
      todo(2, false, 300),
      todo(3, true, 200, 400),
      todo(4, false, 50),
    ]);
    expect(sorted.map((t) => t.id)).toEqual([4, 1, 3, 2]);
  });

  test("체크해도 순서가 바뀌지 않는다", () => {
    const before = [todo(1, false, 10), todo(2, false, 20), todo(3, false, 30)];
    const after = before.map((t) => (t.id === 1 ? { ...t, done: true, doneAt: 99 } : t));
    expect(sortTodos(after).map((t) => t.id)).toEqual(sortTodos(before).map((t) => t.id));
  });

  test("시각이 같으면 id 순", () => {
    expect(sortTodos([todo(5, false, 10), todo(2, false, 10)]).map((t) => t.id)).toEqual([2, 5]);
  });

  test("원래 배열은 바꾸지 않는다", () => {
    const list = [todo(2, false, 2), todo(1, false, 1)];
    sortTodos(list);
    expect(list.map((t) => t.id)).toEqual([2, 1]);
  });
});
