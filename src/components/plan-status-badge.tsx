import { PLAN_STATUS_LABEL, type PlanStatus } from "@/db/types";
import { radius, spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { StyleSheet, View } from "react-native";
import { ThemedText } from "./themed-text";

/** 짧은계획 상태 배지: 진행중은 강조색, 완료는 흐리게, 후속작업은 테두리만 */
export function PlanStatusBadge({ status }: { status: PlanStatus }) {
  const { colors } = useTheme();

  const look = {
    in_progress: { bg: colors.primary, border: colors.primary, text: colors.onPrimary },
    done: { bg: colors.border, border: colors.border, text: colors.textMuted },
    follow_up: { bg: "transparent", border: colors.primary, text: colors.primary },
  }[status];

  return (
    <View style={[styles.badge, { backgroundColor: look.bg, borderColor: look.border }]}>
      <ThemedText variant="caption" style={{ color: look.text }}>
        {PLAN_STATUS_LABEL[status]}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
    borderWidth: 1,
  },
});
