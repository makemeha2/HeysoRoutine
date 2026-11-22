import { AppButton } from "@/components/app-button";
import { Card } from "@/components/card";
import { EmptyState } from "@/components/empty-state";
import { PlanStatusBadge } from "@/components/plan-status-badge";
import { Screen } from "@/components/screen";
import { ThemedText } from "@/components/themed-text";
import { listPlans } from "@/db/repositories/plan-repo";
import type { Plan } from "@/db/types";
import { spacing } from "@/theme/tokens";
import { formatShortDateTime } from "@/utils/date";
import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";

export default function PlansScreen() {
  const db = useSQLiteContext();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loaded, setLoaded] = useState(false);

  // 편집 모달에서 돌아오면 목록이 바뀌어 있어야 하므로 "포커스될 때마다" 불러온다
  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        const list = await listPlans(db);
        if (!active) return;
        setPlans(list);
        setLoaded(true);
      })();
      return () => {
        active = false;
      };
    }, [db]),
  );

  const openNew = () => router.push("/plan-form");

  if (!loaded) return <Screen>{null}</Screen>;

  if (plans.length === 0) {
    return (
      <Screen>
        <EmptyState
          message={"아직 세운 짧은계획이 없어요.\n지금 집중할 일을 적어 볼까요?"}
          actionLabel="계획 세우기"
          onAction={openNew}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <FlatList
        data={plans}
        keyExtractor={(p) => String(p.id)}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <Pressable
            onPress={() =>
              router.push({ pathname: "/plan-form", params: { id: String(item.id) } })
            }
            style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
          >
            <Card style={styles.card}>
              <View style={styles.metaRow}>
                <ThemedText variant="caption" muted style={styles.category} numberOfLines={1}>
                  {item.category || "카테고리 없음"}
                </ThemedText>
                <PlanStatusBadge status={item.status} />
              </View>
              <ThemedText variant="subtitle" numberOfLines={1}>
                {item.title}
              </ThemedText>
              <ThemedText variant="caption" muted>
                {/* 한 번이라도 고쳤으면 갱신일시, 아니면 등록일시 */}
                {item.updatedAt > item.createdAt
                  ? `${formatShortDateTime(item.updatedAt)} 수정`
                  : `${formatShortDateTime(item.createdAt)} 등록`}
              </ThemedText>
            </Card>
          </Pressable>
        )}
      />
      <View style={styles.footer}>
        <AppButton title="계획 세우기" onPress={openNew} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md, paddingVertical: spacing.lg },
  card: { gap: spacing.xs },
  metaRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  category: { flex: 1 },
  footer: { paddingTop: spacing.md },
});
