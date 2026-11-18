import { AppButton } from "@/components/app-button";
import { Card } from "@/components/card";
import { Screen } from "@/components/screen";
import { ThemedText } from "@/components/themed-text";
import { listItems } from "@/db/repositories/item-repo";
import { getRoutine } from "@/db/repositories/routine-repo";
import type { Routine, RoutineItem } from "@/db/types";
import { ROUTINE_PALETTE } from "@/theme/colors";
import { radius, spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { formatDays, minuteToLabel } from "@/utils/date";
import { router, Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";

export default function RoutineDetailScreen() {
  // URL 의 [id] 부분. 파라미터는 항상 "문자열"로 들어온다
  const { id } = useLocalSearchParams<{ id: string }>();
  const routineId = Number(id);
  const db = useSQLiteContext();
  const { colors } = useTheme();

  const [routine, setRoutine] = useState<Routine | null>(null);
  const [items, setItems] = useState<RoutineItem[]>([]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        const found = await getRoutine(db, routineId);
        if (!active) return;
        if (!found) {
          // 편집 모달에서 루틴을 삭제하고 돌아온 경우 → 목록으로
          router.back();
          return;
        }
        setRoutine(found);
        setItems(await listItems(db, routineId));
      })();
      return () => {
        active = false;
      };
    }, [db, routineId]),
  );

  const openItemForm = (itemId?: number) =>
    router.push({
      pathname: "/item-form",
      params:
        itemId === undefined
          ? { routineId: String(routineId) }
          : { routineId: String(routineId), id: String(itemId) },
    });

  return (
    <Screen>
      {/* 화면 안에서 헤더 옵션을 정하는 방법: 데이터가 와야 제목을 알 수 있으므로 */}
      <Stack.Screen
        options={{
          title: routine?.name ?? "",
          headerRight: () => (
            <Pressable
              onPress={() =>
                router.push({
                  pathname: "/routine-form",
                  params: { id: String(routineId) },
                })
              }
              hitSlop={8}
            >
              <ThemedText style={{ color: colors.primary }}>편집</ThemedText>
            </Pressable>
          ),
        }}
      />

      {routine && (
        <ThemedText muted style={styles.days}>
          {formatDays(routine.days)}
        </ThemedText>
      )}

      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <ThemedText muted style={styles.empty}>
            아직 항목이 없어요. 아래 버튼으로 추가해 보세요.
          </ThemedText>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => openItemForm(item.id)}
            style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
          >
            <ItemRow item={item} />
          </Pressable>
        )}
      />

      <View style={styles.footer}>
        <AppButton title="항목 추가" onPress={() => openItemForm()} />
      </View>
    </Screen>
  );
}

/** 항목 한 줄: 왼쪽 색 막대 + 시간 + 제목 + 메모 + 알림 정보 */
function ItemRow({ item }: { item: RoutineItem }) {
  const end = item.startMinute + item.durationMin;
  const crossesMidnight = end >= 1440; // 요구사항 5장: 자정을 넘는 항목은 표시만
  const alarmText = !item.alarmEnabled
    ? "알림 끔"
    : item.preAlarmMin > 0
      ? `알림 · ${item.preAlarmMin}분 전`
      : "알림";

  return (
    <Card style={styles.itemCard}>
      <View
        style={[styles.colorBar, { backgroundColor: ROUTINE_PALETTE[item.color] }]}
      />
      <View style={styles.itemBody}>
        <ThemedText variant="caption" muted>
          {minuteToLabel(item.startMinute)} – {minuteToLabel(end)}
          {crossesMidnight ? " (다음날)" : ""} · {item.durationMin}분
        </ThemedText>
        <ThemedText variant="subtitle">{item.title}</ThemedText>
        {item.memo ? (
          <ThemedText variant="caption" muted numberOfLines={2}>
            {item.memo}
          </ThemedText>
        ) : null}
        <ThemedText variant="caption" muted>
          {alarmText}
        </ThemedText>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  days: { marginBottom: spacing.md },
  list: { gap: spacing.md, paddingBottom: spacing.lg },
  empty: { textAlign: "center", marginTop: spacing.xxl },
  footer: { paddingTop: spacing.md },
  itemCard: { flexDirection: "row", gap: spacing.md, padding: spacing.md },
  colorBar: { width: 4, borderRadius: radius.sm },
  itemBody: { flex: 1, gap: 2 },
});
