import { useRef, type ReactNode } from "react";
import Swipeable, {
  type SwipeableMethods,
} from "react-native-gesture-handler/ReanimatedSwipeable";
import { DdaySwipeActions } from "./dday-swipe-actions";

type Props = {
  children: ReactNode;
  /** null 이면 고정할 수 없는 항목 (음력) → 삭제 버튼만 */
  pinned: boolean | null;
  /** 이 카드가 열리기 시작할 때. 다른 카드를 닫는 데 쓴다 */
  onWillOpen: (methods: SwipeableMethods) => void;
  onTogglePin: (methods: SwipeableMethods) => void;
  onDelete: (methods: SwipeableMethods) => void;
};

/** 오른쪽에서 왼쪽으로 밀면 아이콘 버튼이 나오는 줄 (DD-14). 제스처는 gesture-handler 가 UI 스레드에서 처리 */
export function DdaySwipeRow({ children, pinned, onWillOpen, onTogglePin, onDelete }: Props) {
  const ref = useRef<SwipeableMethods>(null);
  // 이벤트가 일어났을 때만 ref 를 읽는다 (렌더 중에 읽지 않음)
  const handleWillOpen = () => {
    if (ref.current) onWillOpen(ref.current);
  };

  return (
    <Swipeable
      ref={ref}
      friction={2}
      rightThreshold={40}
      overshootRight={false}
      onSwipeableWillOpen={handleWillOpen}
      // 세 번째 인자는 이 줄을 열고 닫는 메서드 (close 등)
      renderRightActions={(progress, _translation, methods) => (
        <DdaySwipeActions
          progress={progress}
          pinned={pinned}
          onTogglePin={() => onTogglePin(methods)}
          onDelete={() => onDelete(methods)}
        />
      )}
    >
      {children}
    </Swipeable>
  );
}
