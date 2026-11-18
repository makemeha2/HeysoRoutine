import { radius, spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { Pressable, StyleSheet } from "react-native";
import { ThemedText } from "./themed-text";

type Props = {
  label: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
};

/** 선택/해제 가능한 알약 모양 버튼 (요일, 소요 시간, 미리 알림 선택에 사용) */
export function Chip({ label, selected, onPress, disabled = false }: Props) {
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? colors.primary : colors.surface,
          borderColor: selected ? colors.primary : colors.border,
          opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
        },
      ]}
    >
      <ThemedText
        style={{ color: selected ? colors.onPrimary : colors.text }}
      >
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minWidth: 44,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: "center",
  },
});
