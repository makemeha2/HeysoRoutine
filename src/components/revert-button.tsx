import { spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { Pressable, StyleSheet } from "react-native";
import { ThemedText } from "./themed-text";

/** 편집 화면 헤더 오른쪽의 "되돌리기". 고친 내용이 없으면 흐리게, 누를 수 없게 */
export function RevertButton({ enabled, onPress }: { enabled: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!enabled}
      accessibilityRole="button"
      accessibilityLabel="고친 내용 되돌리기"
      accessibilityState={{ disabled: !enabled }}
      hitSlop={8}
      style={({ pressed }) => [styles.button, { opacity: !enabled ? 0.35 : pressed ? 0.6 : 1 }]}
    >
      <ThemedText style={[styles.label, { color: colors.primary }]}>되돌리기</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { paddingHorizontal: spacing.xs, paddingVertical: spacing.xs },
  label: { fontWeight: "600" },
});
