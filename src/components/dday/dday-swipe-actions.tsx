import { TabIcon } from "@/components/tab-icon";
import { radius, spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { Pressable, StyleSheet } from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  type SharedValue,
} from "react-native-reanimated";

/** 버튼 지름. 손가락으로 누르기 충분한 최소 크기 */
const BUTTON_SIZE = 44;

type Props = {
  /** 밀린 정도 0(닫힘) ~ 1(다 열림). ReanimatedSwipeable 이 넘겨준다 */
  progress: SharedValue<number>;
  /** null 이면 고정 버튼을 숨긴다 (음력) */
  pinned: boolean | null;
  onTogglePin: () => void;
  onDelete: () => void;
};

/**
 * 카드를 밀면 나타나는 아이콘 버튼 [고정/고정 해제] [삭제].
 * 밀린 만큼만 보이게 해서(투명 → 불투명), 닫혀 있을 때 카드 뒤로 비치지 않는다.
 * 매 프레임 계산은 UI 스레드(useAnimatedStyle)에서만 한다.
 */
export function DdaySwipeActions({ progress, pinned, onTogglePin, onDelete }: Props) {
  const { colors } = useTheme();

  const revealStyle = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      opacity: interpolate(p, [0, 0.6], [0, 1], Extrapolation.CLAMP),
      transform: [{ scale: interpolate(p, [0, 1], [0.9, 1], Extrapolation.CLAMP) }],
    };
  });

  return (
    <Animated.View style={[styles.row, revealStyle]}>
      {pinned !== null && (
        <Pressable
          onPress={onTogglePin}
          accessibilityRole="button"
          accessibilityLabel={pinned ? "고정 해제" : "고정"}
          style={[styles.button, { backgroundColor: colors.primary }]}
        >
          <TabIcon
            ios={pinned ? "pin.slash" : "pin.fill"}
            android={pinned ? "keep_off" : "push_pin"}
            color={colors.onPrimary}
            size={20}
          />
        </Pressable>
      )}
      <Pressable
        onPress={onDelete}
        accessibilityRole="button"
        accessibilityLabel="삭제"
        style={[styles.button, { backgroundColor: colors.danger }]}
      >
        <TabIcon ios="trash" android="delete" color={colors.onPrimary} size={20} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  button: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
});
