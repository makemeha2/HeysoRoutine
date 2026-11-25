/** 정렬에 필요한 최소한의 모양 (Todo 타입과 호환) */
type Sortable = { id: number; done: boolean; createdAt: number; doneAt: number | null };

/**
 * 그룹 안 할 일 정렬:
 *  1) 아직 안 한 일 → 만든 순서대로 (먼저 적은 게 위)
 *  2) 끝낸 일 → 끝낸 순서대로 아래에 쌓인다
 * 시각이 같으면 id 로 순서를 고정한다 (화면이 깜빡이며 순서가 바뀌지 않도록).
 */
export function sortTodos<T extends Sortable>(todos: readonly T[]): T[] {
  return [...todos].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    const ka = a.done ? (a.doneAt ?? 0) : a.createdAt;
    const kb = b.done ? (b.doneAt ?? 0) : b.createdAt;
    return ka - kb || a.id - b.id;
  });
}
