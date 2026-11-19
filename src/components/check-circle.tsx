import { radius } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { StyleSheet, View } from "react-native";
import { ThemedText } from "./themed-text";

/** 완료 표시용 동그라미. 누르는 동작은 부모(Pressable)가 맡고 이 컴포넌트는 "모양"만 담당 */
export function CheckCircle({ checked }: { checked: boolean }) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.circle,
        checked
          ? { backgroundColor: colors.primary, borderColor: colors.primary }
          : { borderColor: colors.textMuted },
      ]}
    >
      {checked && (
        <ThemedText style={[styles.mark, { color: colors.onPrimary }]}>✓</ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    width: 26,
    height: 26,
    borderRadius: radius.full,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  mark: { fontSize: 14, fontWeight: "700", lineHeight: 16 },
});
