/**
 * 디데이 목록이 화면 밖(목록 화면 안의 밀어서 고정·삭제)에서 바뀌었음을 알리는 아주 작은 알림판.
 * 탭 뱃지(useDdayBadge)는 탭 묶음이 다시 보일 때만 새로 읽으므로, 목록에서 바로 지우면 뱃지가 늦게 바뀐다.
 * 그래서 바뀐 쪽이 notify 하고, 뱃지는 subscribe 로 듣는다. (Spring 의 ApplicationEvent 와 비슷한 역할)
 */
type Listener = () => void;
const listeners = new Set<Listener>();

export function subscribeDdayChanged(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifyDdayChanged() {
  listeners.forEach((l) => l());
}
