import {
  getCalendarPermission,
  loadDayEvents,
  openEventInCalendarApp,
  type TodayCalendarEvent,
} from "@/calendar/device-calendar";
import { CalendarEventSheet } from "@/components/calendar-event-sheet";
import { Card } from "@/components/card";
import { CheckCircle } from "@/components/check-circle";
import { Chip } from "@/components/chip";
import { EmptyState } from "@/components/empty-state";
import { GoalCard } from "@/components/goal-card";
import { NotificationBanner } from "@/components/notification-banner";
import { Screen } from "@/components/screen";
import { ThemedText } from "@/components/themed-text";
import { AllDayEvents, CalendarEventRow } from "@/components/today-calendar";
import {
  listCompletedItemIds,
  setCompleted,
} from "@/db/repositories/completion-repo";
import { listItems } from "@/db/repositories/item-repo";
import { getRoutineForDay } from "@/db/repositories/routine-repo";
import { getSetting, setSetting } from "@/db/repositories/setting-repo";
import type { Routine, RoutineItem } from "@/db/types";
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
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Alert,
  AppState,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";

/** 오늘 목록의 한 줄: 루틴 항목 또는 캘린더 일정 */
type TodayEntry =
  | { kind: "routine"; key: string; start: number; item: RoutineItem }
  | { kind: "calendar"; key: string; start: number; event: TodayCalendarEvent };

/** 캘린더 상태: off(연동 꺼짐) / ok / noPermission(켜져 있는데 권한 없음) */
type CalendarState = "off" | "ok" | "noPermission";

export default function TodayScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();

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
  // 캘린더 일정 (설정에서 연동을 켰을 때만)
  const [calendarState, setCalendarState] = useState<CalendarState>("off");
  const [events, setEvents] = useState<TodayCalendarEvent[]>([]);
  const [routineOnly, setRoutineOnly] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  // 캘린더 앱이 없어서 앱 안에서 보여 줄 일정 (null 이면 창 닫힘)
  const [sheetEvent, setSheetEvent] = useState<TodayCalendarEvent | null>(null);

  /** 일정을 누르면 캘린더 앱으로 열고, 열 수 없으면 앱 안 상세 창을 띄운다 */
  const openEvent = async (event: TodayCalendarEvent) => {
    const result = await openEventInCalendarApp(event.eventId);
    if (result === "noApp") setSheetEvent(event);
    else if (result === "notFound") {
      Alert.alert(
        "일정을 찾지 못했어요",
        "그사이 일정이 바뀌었을 수 있어요. 아래로 당겨서 새로고침해 주세요.",
      );
    }
  };
  // 불러오는 도중에 사용자가 보기 전환을 누르면, 늦게 도착한 옛 값으로 되돌리지 않도록 표시해 둔다
  const routineOnlyVersion = useRef(0);

  /**
   * 오늘 화면에 필요한 것을 모두 불러온다.
   * 불러온 값을 바로 넣지 않고 "반영 함수"를 돌려준다 → 그새 화면이 사라졌으면 호출하지 않으면 된다.
   * @param forceCalendar true 면 캘린더 캐시를 무시 (당겨서 새로고침)
   */
  const fetchAll = useCallback(
    async (forceCalendar: boolean) => {
      const version = routineOnlyVersion.current;
      const todayRoutine = await getRoutineForDay(db, dayOfWeek);
      const todayItems = todayRoutine ? await listItems(db, todayRoutine.id) : [];
      const done = await listCompletedItemIds(db, dateKey);
      const onlyRoutine = await getSetting(db, "today.routineOnly");

      // 캘린더는 실패해도 루틴 화면은 그대로 보여야 하므로 따로 감싼다
      let calState: CalendarState = "off";
      let dayEvents: TodayCalendarEvent[] = [];
      if (await getSetting(db, "calendar.enabled")) {
        try {
          if ((await getCalendarPermission()) !== "granted") {
            calState = "noPermission";
          } else {
            const ids = await getSetting(db, "calendar.ids");
            dayEvents = await loadDayEvents(dateKey, ids, forceCalendar);
            calState = "ok";
          }
        } catch (e) {
          console.warn("[캘린더] 일정 불러오기 실패", e);
          calState = "ok"; // 일정만 비운 채로 보여 준다
        }
      }

      return () => {
        setRoutine(todayRoutine);
        setItems(todayItems);
        setDoneIds(done);
        if (routineOnlyVersion.current === version) setRoutineOnly(onlyRoutine);
        setCalendarState(calState);
        setEvents(dayEvents);
        setLoaded(true);
      };
    },
    [db, dayOfWeek, dateKey],
  );

  // 화면이 보일 때마다 + "날짜가 바뀌었을 때" 다시 불러온다.
  // dateKey 가 의존성 배열에 있으므로, 앱을 켜 둔 채 자정이 지나면 새 요일의 루틴으로 바뀐다.
  // 캘린더는 캐시를 쓰므로 화면에 들어올 때마다 기기 캘린더를 다시 읽지는 않는다.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        const apply = await fetchAll(false);
        if (active) apply();
      })();
      return () => {
        active = false;
      };
    }, [fetchAll]),
  );

  // 다른 앱(구글 캘린더, 설정 앱)에 다녀오면 일정이나 권한이 바뀌었을 수 있다 → 다시 읽는다
  useEffect(() => {
    const sub = AppState.addEventListener("change", async (state) => {
      if (state !== "active") return;
      try {
        (await fetchAll(true))();
      } catch (e) {
        console.warn("[오늘] 다시 불러오기 실패", e);
      }
    });
    return () => sub.remove();
  }, [fetchAll]);

  /** 당겨서 새로고침: 캘린더 캐시를 무시하고 전부 다시 읽는다 */
  const onRefresh = async () => {
    setRefreshing(true);
    try {
      const apply = await fetchAll(true);
      apply();
    } catch (e) {
      Alert.alert("새로고침하지 못했어요", String(e));
    } finally {
      setRefreshing(false);
    }
  };

  /** 전체 / 루틴만 전환 (앱을 다시 켜도 유지) */
  const changeRoutineOnly = (next: boolean) => {
    routineOnlyVersion.current += 1;
    setRoutineOnly(next);
    setSetting(db, "today.routineOnly", next).catch((e) =>
      console.warn("[설정] 보기 방식 저장 실패", e),
    );
  };

  const showCalendar = calendarState !== "off" && !routineOnly;
  const allDayEvents = showCalendar ? events.filter((e) => e.allDay) : [];

  // 루틴 항목과 시간 있는 일정을 시작 시각 순으로 합친다 (같은 시각이면 루틴이 먼저)
  const entries = useMemo<TodayEntry[]>(() => {
    const list: TodayEntry[] = items.map((item) => ({
      kind: "routine",
      key: `r${item.id}`,
      start: item.startMinute,
      item,
    }));
    if (showCalendar) {
      for (const event of events) {
        if (event.allDay) continue;
        list.push({ kind: "calendar", key: `c${event.id}`, start: event.startMinute, event });
      }
    }
    return list.sort(
      (a, b) =>
        a.start - b.start || (a.kind === b.kind ? 0 : a.kind === "routine" ? -1 : 1),
    );
  }, [items, events, showCalendar]);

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

  // 연동이 켜져 있을 때만 전체 / 루틴만 전환 칩을 보여 준다
  const viewToggle =
    calendarState !== "off" ? (
      <View style={styles.viewToggle}>
        <Chip label="전체" selected={!routineOnly} onPress={() => changeRoutineOnly(false)} />
        <Chip label="루틴만" selected={routineOnly} onPress={() => changeRoutineOnly(true)} />
      </View>
    ) : null;

  // 연동은 켜져 있는데 권한이 사라진 경우: 일정은 빼고 안내 한 줄
  const calendarNotice =
    showCalendar && calendarState === "noPermission" ? (
      <Pressable onPress={() => router.push("/settings")} style={styles.notice}>
        <ThemedText variant="caption" style={{ color: colors.danger }}>
          캘린더 권한이 없어 일정을 불러오지 못했어요. 설정에서 허용해 주세요.
        </ThemedText>
      </Pressable>
    ) : null;

  const refreshControl = (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={onRefresh}
      colors={[colors.primary]}
      tintColor={colors.primary}
    />
  );

  // T-5: 오늘 요일에 배정된 루틴도 없고, 보여 줄 캘린더 일정도 없음
  if (!routine && (!showCalendar || events.length === 0)) {
    return (
      <Screen>
        <TodayHeader dateLabel={formatDateLabel(now)} right={viewToggle} />
        <GoalCard />
        <NotificationBanner />
        {calendarNotice}
        {/* 빈 화면에서도 당겨서 새로고침할 수 있게 ScrollView 로 감싼다 */}
        <ScrollView contentContainerStyle={styles.emptyScroll} refreshControl={refreshControl}>
          <EmptyState
            message={"오늘 요일에 배정된 루틴이 없어요.\n루틴을 만들어 볼까요?"}
            actionLabel="루틴 만들기"
            onAction={() => router.push("/routine-form")}
          />
        </ScrollView>
      </Screen>
    );
  }

  const doneCount = items.filter((it) => doneIds.has(it.id)).length;

  return (
    <Screen>
      <TodayHeader
        dateLabel={formatDateLabel(now)}
        routineName={routine?.name}
        // 완료 개수는 루틴 항목만 센다 (캘린더 일정은 체크하지 않으므로)
        progress={items.length > 0 ? `${doneCount} / ${items.length} 완료` : undefined}
        right={viewToggle}
      />
      <GoalCard />
      <NotificationBanner />
      {calendarNotice}

      <FlatList
        data={entries}
        keyExtractor={(e) => e.key}
        contentContainerStyle={styles.list}
        refreshControl={refreshControl}
        // nowMinute·doneIds 는 data 가 아니라서, 바뀌었다고 FlatList 에 알려줘야 다시 그린다
        extraData={{ nowMinute, doneIds }}
        ListHeaderComponent={<AllDayEvents events={allDayEvents} onPress={openEvent} />}
        ListEmptyComponent={
          routine ? (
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
          ) : undefined
        }
        renderItem={({ item: entry }) =>
          entry.kind === "calendar" ? (
            <CalendarEventRow
              event={entry.event}
              onPress={openEvent}
              current={isInProgress(
                entry.event.startMinute,
                entry.event.endMinute - entry.event.startMinute,
                nowMinute,
              )}
            />
          ) : (
            <TodayItemRow
              item={entry.item}
              done={doneIds.has(entry.item.id)}
              current={isInProgress(entry.item.startMinute, entry.item.durationMin, nowMinute)}
              onToggle={() => toggleDone(entry.item.id)}
              onLongPress={() =>
                router.push({
                  pathname: "/item-form",
                  params: { routineId: String(entry.item.routineId), id: String(entry.item.id) },
                })
              }
            />
          )
        }
      />
      <CalendarEventSheet event={sheetEvent} onClose={() => setSheetEvent(null)} />
    </Screen>
  );
}

/* ───────────── 화면 안에서만 쓰는 작은 컴포넌트들 ───────────── */

function TodayHeader({
  dateLabel,
  routineName,
  progress,
  right,
}: {
  dateLabel: string;
  routineName?: string;
  progress?: string;
  /** 오른쪽 요소 (전체/루틴만 전환 칩) */
  right?: ReactNode;
}) {
  return (
    <View style={styles.header}>
      <View style={styles.headerText}>
        <ThemedText variant="title">{dateLabel}</ThemedText>
        {routineName && (
          <ThemedText muted>
            {routineName}
            {progress ? ` · ${progress}` : ""}
          </ThemedText>
        )}
      </View>
      {right}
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
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  headerText: { flex: 1, gap: spacing.xs },
  viewToggle: { flexDirection: "row", gap: spacing.xs },
  notice: { marginBottom: spacing.md },
  emptyScroll: { flexGrow: 1 },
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
