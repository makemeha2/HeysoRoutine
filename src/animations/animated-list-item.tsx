import type { ReactNode } from "react";
import { StyleSheet, type LayoutChangeEvent } from "react-native";
import Animated from "react-native-reanimated";
import {
  CSS_EASE_OUT,
  HIGHLIGHT_FADE_MS,
  ITEM_EXITING,
  ITEM_LAYOUT,
  ITEM_LAYOUT_AFTER_EXIT,
} from "./list-item-animations";

type Props = {
  children: ReactNode;
  /** true 면 테두리 강조가 켜진다 (useHighlight 와 함께 사용) */
  highlighted?: boolean;
  /** 강조 테두리 색 */
  highlightColor: string;
  /** 강조 테두리 모서리 (안쪽 카드와 맞춘다) */
  borderRadius: number;
  /** true 면 다른 항목이 사라진 뒤에 자리를 옮긴다 (삭제 직후) */
  waitForExit?: boolean;
  onLayout?: (e: LayoutChangeEvent) => void;
};

/**
 * 목록 한 칸을 감싸서 움직임만 담당하는 컴포넌트.
 *  - 자리가 바뀌면 새 자리로 미끄러진다 (ITEM_LAYOUT)
 *  - 목록에서 빠지면 옅어지며 사라진다 (ITEM_EXITING)
 *  - highlighted 동안 테두리를 강조색으로 보여 준다 (CSS 트랜지션으로 켜고 끔)
 * 안에 무엇이 들어오는지는 모른다. 가상화되지 않은 목록(ScrollView + map)에서 쓴다.
 */
export function AnimatedListItem({
  children,
  highlighted = false,
  highlightColor,
  borderRadius,
  waitForExit = false,
  onLayout,
}: Props) {
  return (
    <Animated.View
      layout={waitForExit ? ITEM_LAYOUT_AFTER_EXIT : ITEM_LAYOUT}
      exiting={ITEM_EXITING}
      onLayout={onLayout}
    >
      {children}
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          styles.ring,
          {
            borderRadius,
            borderColor: highlightColor,
            opacity: highlighted ? 1 : 0,
            transitionProperty: "opacity",
            transitionDuration: HIGHLIGHT_FADE_MS,
            transitionTimingFunction: CSS_EASE_OUT,
          },
        ]}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  ring: { borderWidth: 2 },
});
