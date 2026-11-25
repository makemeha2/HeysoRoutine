/** 정렬에 필요한 최소한의 모양 (Todo 타입과 호환) */
type Sortable = { id: number; createdAt: number };

/**
 * 그룹 안 할 일 정렬: 만든 순서대로 (먼저 적은 게 위).
 * 체크해도 자리가 바뀌지 않는다 — 체크할 때마다 줄이 움직이면 오히려 헷갈리기 때문.
 * 시각이 같으면 id 로 순서를 고정한다.
 */
export function sortTodos<T extends Sortable>(todos: readonly T[]): T[] {
  return [...todos].sort((a, b) => a.createdAt - b.createdAt || a.id - b.id);
}
