import { AppButton } from "@/components/app-button";
import { Card } from "@/components/card";
import { EmptyState } from "@/components/empty-state";
import { Screen } from "@/components/screen";
import { ThemedText } from "@/components/themed-text";
import { countItemsByRoutine } from "@/db/repositories/item-repo";
import { listRoutines } from "@/db/repositories/routine-repo";
import type { Routine } from "@/db/types";
import { spacing } from "@/theme/tokens";
import { formatDays } from "@/utils/date";
import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";

export default function RoutineListScreen() {
  const db = useSQLiteContext();
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [itemCounts, setItemCounts] = useState<Map<number, number>>(new Map());
  const [loaded, setLoaded] = useState(false);

  // 화면이 "보일 때마다" 다시 불러온다.
  // (모달에서 저장하고 돌아왔을 때 목록이 갱신되어야 하므로 useEffect 가 아니라 useFocusEffect)
  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        const list = await listRoutines(db);
        const counts = await countItemsByRoutine(db);
        if (!active) return; // 로딩 중에 화면을 떠났으면 상태를 바꾸지 않음
        setRoutines(list);
        setItemCounts(counts);
        setLoaded(true);
      })();
      return () => {
        active = false;
      };
    }, [db]),
  );

  const openNewRoutine = () => router.push("/routine-form");

  if (loaded && routines.length === 0) {
    return (
      <Screen>
        <EmptyState
          message={"아직 루틴이 없어요.\n첫 루틴을 만들어 볼까요?"}
          actionLabel="새 루틴"
          onAction={openNewRoutine}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <FlatList
        data={routines}
        keyExtractor={(r) => String(r.id)}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <Pressable
            onPress={() =>
              router.push({
                pathname: "/routines/[id]",
                params: { id: String(item.id) },
              })
            }
            style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
          >
            <Card style={styles.card}>
              <ThemedText variant="subtitle">{item.name}</ThemedText>
              <ThemedText variant="caption" muted>
                {formatDays(item.days)} · 항목 {itemCounts.get(item.id) ?? 0}개
              </ThemedText>
            </Card>
          </Pressable>
        )}
      />
      <View style={styles.footer}>
        <AppButton title="새 루틴" onPress={openNewRoutine} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md, paddingBottom: spacing.lg },
  card: { gap: spacing.xs },
  footer: { paddingTop: spacing.md },
});
