import { Card } from "@/components/card";
import { CheckCircle } from "@/components/check-circle";
import { EmptyState } from "@/components/empty-state";
import { FocusPlanCard } from "@/components/focus-plan-card";
import { NotificationBanner } from "@/components/notification-banner";
import { Screen } from "@/components/screen";
import { ThemedText } from "@/components/themed-text";
import {
  listCompletedItemIds,
  setCompleted,
} from "@/db/repositories/completion-repo";
import { listItems } from "@/db/repositories/item-repo";
import { getFocusPlan } from "@/db/repositories/plan-repo";
import { getRoutineForDay } from "@/db/repositories/routine-repo";
import type { Plan, Routine, RoutineItem } from "@/db/types";
import { useNow } from "@/hooks/use-now";
import { ROUTINE_PALETTE } from "@/theme/colors";
import { radius, spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import {
  dateToMinute,
  formatDateLabel,
  isInProgress,
  minuteToLabel,
  toDateKey,
} from "@/utils/date";
import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState } from "react";
import { Alert, FlatList, Pressable, StyleSheet, View } from "react-native";

export default function TodayScreen() {
  const db = useSQLiteContext();

  // ── 시간 ─────────────────────────────────────────────────
  // now 는 매 분 바뀐다 → 화면이 다시 그려지며 "진행 중" 강조가 자동으로 옮겨간다
  const now = useNow();
  const dateKey = toDateKey(now); // "2026-11-19" : 완료 기록을 날짜별로 나누는 키 (T-3)
  const dayOfWeek = now.getDay(); // 0=일 ~ 6=토
  const nowMinute = dateToMinute(now);

  // ── 데이터 ───────────────────────────────────────────────
  const [routine, setRoutine] = useState<Routine | null>(null);
  const [items, setItems] = useState<RoutineItem[]>([]);
  const [doneIds, setDoneIds] = useState<Set<number>>(new Set());
  // 짧은계획 '지금 집중' 카드 (진행중인 것 중 가장 최근 1개)
  const [focusPlan, setFocusPlan] = useState<Plan | null>(null);
  const [loaded, setLoaded] = useState(false);

  // 화면이 보일 때마다 + "날짜가 바뀌었을 때" 다시 불러온다.
  // dateKey 가 의존성 배열에 있으므로, 앱을 켜 둔 채 자정이 지나면 새 요일의 루틴으로 바뀐다.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        const todayRoutine = await getRoutineForDay(db, dayOfWeek);
        const todayItems = todayRoutine ? await listItems(db, todayRoutine.id) : [];
        const done = await listCompletedItemIds(db, dateKey);
        const focus = await getFocusPlan(db);
        if (!active) return;
        setRoutine(todayRoutine);
        setItems(todayItems);
        setDoneIds(done);
        setFocusPlan(focus);
        setLoaded(true);
      })();
      return () => {
        active = false;
      };
    }, [db, dayOfWeek, dateKey]),
  );

  /**
   * 완료 체크 토글 — "낙관적 업데이트(optimistic update)"
   *  1) 화면을 먼저 바꾼다 (DB 를 기다리지 않아 즉각 반응)
   *  2) DB 에 저장한다
   *  3) 실패하면 화면을 원래대로 되돌린다
   */
  const toggleDone = async (itemId: number) => {
    const willBeDone = !doneIds.has(itemId);
    const flip = (prev: Set<number>) => {
      const next = new Set(prev);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      return next;
    };

    setDoneIds(flip); // 1)
    try {
      await setCompleted(db, itemId, dateKey, willBeDone); // 2)
    } catch (e) {
      setDoneIds(flip); // 3) 한 번 더 뒤집으면 원래대로
      Alert.alert("저장하지 못했어요", String(e));
    }
  };

  // 첫 로딩 중에는 아무것도 그리지 않는다 (빈 상태 안내가 깜빡 보이는 것 방지)
  if (!loaded) return <Screen>{null}</Screen>;

  // T-5: 오늘 요일에 배정된 루틴이 없음
  if (!routine) {
    return (
      <Screen>
        <TodayHeader dateLabel={formatDateLabel(now)} />
        <FocusPlanCard plan={focusPlan} />
        <NotificationBanner />
        <EmptyState
          message={"오늘 요일에 배정된 루틴이 없어요.\n루틴을 만들어 볼까요?"}
          actionLabel="루틴 만들기"
          onAction={() => router.push("/routine-form")}
        />
      </Screen>
    );
  }

  const doneCount = items.filter((it) => doneIds.has(it.id)).length;

  return (
    <Screen>
      <TodayHeader
        dateLabel={formatDateLabel(now)}
        routineName={routine.name}
        progress={items.length > 0 ? `${doneCount} / ${items.length} 완료` : undefined}
      />
      <FocusPlanCard plan={focusPlan} />
      <NotificationBanner />

      <FlatList
        data={items}
        keyExtractor={(it) => String(it.id)}
        contentContainerStyle={styles.list}
        // nowMinute·doneIds 는 data 가 아니라서, 바뀌었다고 FlatList 에 알려줘야 다시 그린다
        extraData={{ nowMinute, doneIds }}
        ListEmptyComponent={
          <EmptyState
            message={"이 루틴에 아직 항목이 없어요."}
            actionLabel="항목 추가"
            onAction={() =>
              router.push({
                pathname: "/item-form",
                params: { routineId: String(routine.id) },
              })
            }
          />
        }
        renderItem={({ item }) => (
          <TodayItemRow
            item={item}
            done={doneIds.has(item.id)}
            current={isInProgress(item.startMinute, item.durationMin, nowMinute)}
            onToggle={() => toggleDone(item.id)}
            onLongPress={() =>
              router.push({
                pathname: "/item-form",
                params: { routineId: String(item.routineId), id: String(item.id) },
              })
            }
          />
        )}
      />
    </Screen>
  );
}

/* ───────────── 화면 안에서만 쓰는 작은 컴포넌트들 ───────────── */

function TodayHeader({
  dateLabel,
  routineName,
  progress,
}: {
  dateLabel: string;
  routineName?: string;
  progress?: string;
}) {
  return (
    <View style={styles.header}>
      <ThemedText variant="title">{dateLabel}</ThemedText>
      {routineName && (
        <ThemedText muted>
          {routineName}
          {progress ? ` · ${progress}` : ""}
        </ThemedText>
      )}
    </View>
  );
}

function TodayItemRow({
  item,
  done,
  current,
  onToggle,
  onLongPress,
}: {
  item: RoutineItem;
  done: boolean;
  current: boolean;
  onToggle: () => void;
  onLongPress: () => void;
}) {
  const { colors } = useTheme();
  const end = item.startMinute + item.durationMin;

  return (
    <Pressable
      onPress={onToggle} // 카드 전체가 체크 버튼 → 누르기 쉬움
      onLongPress={onLongPress} // 길게 누르면 항목 편집
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
    >
      <Card
        style={[
          styles.card,
          // T-4: 진행 중인 항목은 테두리를 primary 색으로 두껍게
          current && { borderColor: colors.primary, borderWidth: 2 },
          done && styles.doneCard,
        ]}
      >
        <View
          style={[styles.colorBar, { backgroundColor: ROUTINE_PALETTE[item.color] }]}
        />
        <View style={styles.body}>
          <View style={styles.timeRow}>
            <ThemedText variant="caption" muted>
              {minuteToLabel(item.startMinute)} – {minuteToLabel(end)}
              {end >= 1440 ? " (다음날)" : ""}
            </ThemedText>
            {current && (
              <View style={[styles.badge, { backgroundColor: colors.primary }]}>
                <ThemedText variant="caption" style={{ color: colors.onPrimary }}>
                  진행 중
                </ThemedText>
              </View>
            )}
          </View>
          <ThemedText
            variant="subtitle"
            muted={done}
            style={done && styles.doneTitle}
          >
            {item.title}
          </ThemedText>
          {item.memo ? (
            <ThemedText variant="caption" muted numberOfLines={1}>
              {item.memo}
            </ThemedText>
          ) : null}
        </View>
        <CheckCircle checked={done} />
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.xs, marginBottom: spacing.lg },
  list: { gap: spacing.md, paddingBottom: spacing.lg, flexGrow: 1 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
  },
  doneCard: { opacity: 0.6 },
  colorBar: { width: 4, alignSelf: "stretch", borderRadius: radius.sm },
  body: { flex: 1, gap: 2 },
  timeRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 1,
    borderRadius: radius.full,
  },
  doneTitle: { textDecorationLine: "line-through" },
});
