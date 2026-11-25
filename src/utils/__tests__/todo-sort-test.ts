import { sortTodos } from "../todo-sort";

const todo = (id: number, done: boolean, createdAt: number, doneAt: number | null = null) => ({
  id,
  done,
  createdAt,
  doneAt,
});

describe("sortTodos", () => {
  test("안 한 일이 먼저(만든 순), 끝낸 일은 아래(끝낸 순)", () => {
    const sorted = sortTodos([
      todo(1, true, 100, 500),
      todo(2, false, 300),
      todo(3, true, 200, 400),
      todo(4, false, 50),
    ]);
    expect(sorted.map((t) => t.id)).toEqual([4, 2, 3, 1]);
  });

  test("시각이 같으면 id 순", () => {
    expect(sortTodos([todo(5, false, 10), todo(2, false, 10)]).map((t) => t.id)).toEqual([2, 5]);
  });

  test("원래 배열은 바꾸지 않는다", () => {
    const list = [todo(1, true, 1, 2), todo(2, false, 1)];
    sortTodos(list);
    expect(list.map((t) => t.id)).toEqual([1, 2]);
  });
});
