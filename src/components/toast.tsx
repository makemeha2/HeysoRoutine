import { radius, spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { useEffect, useState } from "react";
import { AccessibilityInfo, StyleSheet, View } from "react-native";
import Animated, { Easing, FadeIn, FadeOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemedText } from "./themed-text";

/*
 * 화면 아래쪽에 잠깐 떴다가 스르륵 사라지는 짧은 안내 메시지 (Android·iOS 공통).
 *
 *  - 어디서든 showToast("저장했어요") 처럼 부른다. 컴포넌트 안이 아니어도 된다.
 *  - <ToastHost /> 는 루트 레이아웃에 한 번만 둔다. 모달이 닫힌 뒤에도 메시지가 남아 있게 하려고
 *    화면(모달)이 아니라 앱 맨 바깥에 그린다.
 *  - 새 메시지가 오면 이전 메시지를 바로 바꾼다 (줄 세우지 않음).
 *  - 메시지는 터치를 막지 않는다 (아래 화면을 그대로 누를 수 있음).
 */

export type ToastKind = "success" | "error";

type ToastMessage = { id: number; message: string; kind: ToastKind };

/** 보이는 시간. 오류는 읽을 시간이 더 필요하므로 조금 길게 */
const VISIBLE_MS: Record<ToastKind, number> = { success: 2000, error: 3000 };
const FADE_IN_MS = 200;
const FADE_OUT_MS = 300;
/** 탭 바(약 56) 위로 띄우기 위한 아래 여백 */
const BOTTOM_OFFSET = 72;

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const ENTERING = FadeIn.duration(FADE_IN_MS).easing(EASE_OUT);
const EXITING = FadeOut.duration(FADE_OUT_MS).easing(EASE_OUT);

// ToastHost 가 화면에 있을 때만 연결되는 "받는 쪽"
let listener: ((toast: ToastMessage) => void) | null = null;
let nextId = 1;

/** 짧은 안내 메시지를 띄운다 */
export function showToast(message: string, kind: ToastKind = "success") {
  listener?.({ id: nextId++, message, kind });
}

/** 메시지를 실제로 그리는 곳. 루트 레이아웃에 한 번만 둔다 */
export function ToastHost() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    listener = setToast;
    return () => {
      listener = null;
    };
  }, []);

  // 일정 시간이 지나면 내린다. 그 사이 새 메시지가 오면 타이머를 새로 건다
  useEffect(() => {
    if (!toast) return;
    AccessibilityInfo.announceForAccessibility(toast.message);
    const timer = setTimeout(() => setToast(null), FADE_IN_MS + VISIBLE_MS[toast.kind]);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <View pointerEvents="none" style={[styles.layer, { bottom: insets.bottom + BOTTOM_OFFSET }]}>
      {toast && (
        // key 가 바뀌면 새 메시지로 보고 다시 나타나는 움직임을 준다
        <Animated.View
          key={toast.id}
          entering={ENTERING}
          exiting={EXITING}
          accessibilityRole="alert"
          style={[
            styles.toast,
            { backgroundColor: toast.kind === "error" ? colors.danger : colors.text },
          ]}
        >
          <ThemedText style={[styles.message, { color: colors.background }]}>
            {toast.message}
          </ThemedText>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    position: "absolute",
    left: spacing.lg,
    right: spacing.lg,
    alignItems: "center",
  },
  toast: {
    maxWidth: 480,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    // 배경과 구분되도록 살짝 띄운다
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  message: { textAlign: "center", fontWeight: "500" },
});
