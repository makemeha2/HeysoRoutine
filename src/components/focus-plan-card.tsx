import type { Plan } from "@/db/types";
import { spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { AppButton } from "./app-button";
import { Card } from "./card";
import { PlanStatusBadge } from "./plan-status-badge";
import { ThemedText } from "./themed-text";

/**
 * 오늘 화면의 '지금 집중' 카드.
 * 진행중인 계획 중 가장 최근 1개만 보여 준다. 없으면 '짧은계획 세우기' 버튼만.
 */
export function FocusPlanCard({ plan }: { plan: Plan | null }) {
  const { colors } = useTheme();

  if (!plan) {
    return (
      <View style={styles.wrap}>
        <AppButton
          title="짧은계획 세우기"
          variant="ghost"
          onPress={() => router.push("/plan-form")}
          style={styles.smallButton}
        />
      </View>
    );
  }

  return (
    <Pressable
      onPress={() =>
        router.push({ pathname: "/plan-form", params: { id: String(plan.id) } })
      }
      accessibilityRole="button"
      style={({ pressed }) => [styles.wrap, { opacity: pressed ? 0.7 : 1 }]}
    >
      <Card style={[styles.card, { borderColor: colors.primary }]}>
        <View style={styles.metaRow}>
          <ThemedText variant="caption" muted style={styles.meta} numberOfLines={1}>
            {plan.category ? `지금 집중 · ${plan.category}` : "지금 집중"}
          </ThemedText>
          <PlanStatusBadge status={plan.status} />
        </View>
        <ThemedText variant="subtitle" numberOfLines={2}>
          {plan.title}
        </ThemedText>
        {plan.method ? (
          <ThemedText variant="caption" muted numberOfLines={2}>
            {plan.method}
          </ThemedText>
        ) : null}
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.lg },
  card: { gap: spacing.xs, borderWidth: 2, padding: spacing.md },
  metaRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  meta: { flex: 1 },
  // 진행중인 계획이 없을 땐 루틴 목록을 가리지 않게 작게
  smallButton: { alignSelf: "flex-start" },
});
