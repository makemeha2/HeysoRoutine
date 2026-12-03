import { useCallback, useEffect, useRef, useState } from "react";
import { HIGHLIGHT_MS } from "./list-item-animations";

/**
 * "방금 바뀐 항목"을 잠깐 강조하기 위한 상태.
 * highlight(id) 를 부르면 HIGHLIGHT_MS 동안 highlightedId 가 그 id 가 되었다가 null 로 돌아간다.
 * 어떤 항목인지(id)만 알고, 무엇을 어떻게 그릴지는 AnimatedListItem 이 정한다.
 */
export function useHighlight<Id>() {
  const [highlightedId, setHighlightedId] = useState<Id | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const highlight = useCallback((id: Id) => {
    if (timer.current) clearTimeout(timer.current);
    setHighlightedId(id);
    timer.current = setTimeout(() => setHighlightedId(null), HIGHLIGHT_MS);
  }, []);

  // 화면이 사라질 때 남은 타이머 정리
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return { highlightedId, highlight };
}
