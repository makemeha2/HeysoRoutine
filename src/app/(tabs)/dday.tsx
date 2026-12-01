import { AppButton } from "@/components/app-button";
import { Card } from "@/components/card";
import { EmptyState } from "@/components/empty-state";
import { Screen } from "@/components/screen";
import { TabIcon } from "@/components/tab-icon";
import { ThemedText } from "@/components/themed-text";
import { deleteDday, listDdays, setDdayPinned } from "@/db/repositories/dday-repo";
import type { Dday } from "@/db/types";
import { formatDdayDate, sortDdays, type DdayWithStatus } from "@/dday/dday-calc";
import { notifyDdayChanged } from "@/dday/dday-events";
import { DDAY_ICONS } from "@/dday/dday-icons";
import { lunarToSolar, type LunarToSolarResult } from "@/dday/lunar";
import { useNow } from "@/hooks/use-now";
import { ROUTINE_PALETTE } from "@/theme/colors";
import { radius, spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { toDateKey } from "@/utils/date";
import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { Alert, FlatList, Pressable, StyleSheet, View } from "react-native";
import Swipeable, {
  type SwipeableMethods,
} from "react-native-gesture-handler/ReanimatedSwipeable";

export default function DdayScreen() {
  const db = useSQLiteContext();
  const [ddays, setDdays] = useState<Dday[]>([]);
  const [loaded, setLoaded] = useState(false);
  const now = useNow();
  const today = toDateKey(now);
  const year = now.getFullYear();

  // 음력 "양력보기" 결과. 화면에만 잠깐 두고 저장하지 않는다 (목록을 벗어나면 지움)
  const [solarViews, setSolarViews] = useState<Map<number, LunarToSolarResult>>(new Map());

  // 한 번에 하나의 카드만 열려 있도록, 지금 열린 카드를 기억한다
  const openRow = useRef<SwipeableMethods | null>(null);
  const closeOpenRow = () => {
    openRow.current?.close();
    openRow.current = null;
  };

  // 편집 모달에서 돌아오면 바뀌어 있어야 하므로 포커스될 때마다 불러온다
  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        const list = await listDdays(db);
        if (!active) return;
        setDdays(list);
        setLoaded(true);
      })();
      return () => {
        active = false;
        // 목록을 벗어나면(다른 탭, 편집 화면) 양력보기 결과는 지우고 열린 카드는 닫는다
        setSolarViews(new Map());
        closeOpenRow();
      };
    }, [db]),
  );

  // 정렬과 D-day 계산은 저장하지 않고 "오늘" 기준으로 그때그때 한다 (요구사항 6.3)
  const items = useMemo(() => sortDdays(ddays, today), [ddays, today]);

  const openNew = () => router.push("/dday-form");

  const togglePin = async (dday: Dday) => {
    closeOpenRow();
    const pinned = !dday.pinned;
    try {
      await setDdayPinned(db, dday.id, pinned);
      // 바로 다시 정렬되도록 화면의 목록도 고친다
      setDdays((prev) => prev.map((d) => (d.id === dday.id ? { ...d, pinned } : d)));
      notifyDdayChanged();
    } catch (e) {
      Alert.alert("고정하지 못했어요", String(e));
    }
  };

  const confirmDelete = (dday: Dday) => {
    Alert.alert("디데이 삭제", `'${dday.title}'을(를) 삭제할까요?`, [
      { text: "취소", style: "cancel", onPress: closeOpenRow },
      {
        text: "삭제",
        style: "destructive",
        onPress: async () => {
          openRow.current = null;
          try {
            await deleteDday(db, dday.id);
            setDdays((prev) => prev.filter((d) => d.id !== dday.id));
            notifyDdayChanged();
          } catch (e) {
            Alert.alert("삭제하지 못했어요", String(e));
          }
        },
      },
    ]);
  };

  const toggleSolarView = (dday: Dday) => {
    setSolarViews((prev) => {
      const next = new Map(prev);
      if (next.has(dday.id)) next.delete(dday.id);
      else next.set(dday.id, lunarToSolar(dday.date, year));
      return next;
    });
  };

  if (loaded && ddays.length === 0) {
    return (
      <Screen>
        <EmptyState
          message={
            "아직 디데이가 없어요.\n기념일이나 기다리는 날을 추가해 볼까요?\n\n카드를 왼쪽으로 밀면 고정·삭제할 수 있어요."
          }
          actionLabel="디데이 추가"
          onAction={openNew}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <FlatList
        data={items}
        keyExtractor={(x) => String(x.dday.id)}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={styles.itemGap} />}
        // 스크롤을 시작하면 열려 있던 카드는 닫는다
        onScrollBeginDrag={closeOpenRow}
        renderItem={({ item }) => (
          <SwipeRow
            item={item}
            onWillOpen={(methods) => {
              if (openRow.current !== methods) openRow.current?.close();
              openRow.current = methods;
            }}
            onTogglePin={() => togglePin(item.dday)}
            onDelete={() => confirmDelete(item.dday)}
          >
            <DdayCard
              item={item}
              solarView={solarViews.get(item.dday.id)}
              onToggleSolarView={() => toggleSolarView(item.dday)}
            />
          </SwipeRow>
        )}
      />
      <View style={styles.footer}>
        <AppButton title="디데이 추가" onPress={openNew} />
      </View>
    </Screen>
  );
}

type SwipeRowProps = {
  item: DdayWithStatus;
  children: ReactNode;
  onWillOpen: (methods: SwipeableMethods) => void;
  onTogglePin: () => void;
  onDelete: () => void;
};

/** 오른쪽에서 왼쪽으로 밀면 [고정/고정 해제] [삭제]. 음력은 고정할 수 없어 [삭제]만 */
function SwipeRow({ item, children, onWillOpen, onTogglePin, onDelete }: SwipeRowProps) {
  const { colors } = useTheme();
  const ref = useRef<SwipeableMethods>(null);
  const { dday, status } = item;
  const canPin = status !== null; // 음력(status 없음)은 고정 불가

  return (
    <Swipeable
      ref={ref}
      friction={2}
      rightThreshold={40}
      overshootRight={false}
      onSwipeableWillOpen={() => {
        if (ref.current) onWillOpen(ref.current);
      }}
      renderRightActions={() => (
        <View style={styles.actions}>
          {canPin && (
            <Pressable
              onPress={onTogglePin}
              accessibilityRole="button"
              style={[styles.action, { backgroundColor: colors.primary }]}
            >
              <ThemedText variant="caption" style={{ color: colors.onPrimary }}>
                {dday.pinned ? "고정 해제" : "고정"}
              </ThemedText>
            </Pressable>
          )}
          <Pressable
            onPress={onDelete}
            accessibilityRole="button"
            style={[styles.action, { backgroundColor: colors.danger }]}
          >
            <ThemedText variant="caption" style={{ color: colors.onPrimary }}>
              삭제
            </ThemedText>
          </Pressable>
        </View>
      )}
    >
      {children}
    </Swipeable>
  );
}

type DdayCardProps = {
  item: DdayWithStatus;
  solarView: LunarToSolarResult | undefined;
  onToggleSolarView: () => void;
};

/**
 * DD-9: 왼쪽은 아이콘·제목·작은 줄, 오른쪽은 위(D-day 또는 날짜 크게)와 아래(고정 표시 또는 양력보기) 두 칸.
 * 표시 방식에 따라 큰 글자와 작은 줄의 역할을 바꾼다. 음력은 제목과 날짜만.
 */
function DdayCard({ item, solarView, onToggleSolarView }: DdayCardProps) {
  const { colors } = useTheme();
  const { dday, status } = item;

  let big: string | null = null;
  let small: string;
  if (!status) {
    small = `음 ${formatDdayDate(dday.date)}`;
    if (solarView?.ok) small += ` · 올해 양 ${formatDdayDate(solarView.solarDate)}`;
  } else {
    const ddayText = status.detail ? `${status.label} · ${status.detail}` : status.label;
    const dateText = formatDdayDate(status.targetDate);
    if (dday.displayMode === "date") {
      big = dateText;
      small = ddayText;
    } else {
      big = status.label;
      small = status.detail ? `${dateText} · ${status.detail}` : dateText;
    }
  }

  return (
    <Pressable
      onPress={() => router.push({ pathname: "/dday-form", params: { id: String(dday.id) } })}
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
      accessibilityRole="button"
    >
      <Card style={[styles.card, status?.isToday && { borderColor: colors.primary }]}>
        <View style={[styles.icon, { backgroundColor: ROUTINE_PALETTE[dday.color] }]}>
          <ThemedText style={styles.emoji}>{DDAY_ICONS[dday.icon]}</ThemedText>
        </View>

        <View style={styles.texts}>
          <ThemedText variant="subtitle" numberOfLines={1}>
            {dday.title}
          </ThemedText>
          <ThemedText variant="caption" muted numberOfLines={1}>
            {small}
          </ThemedText>
          {solarView && !solarView.ok ? (
            <ThemedText variant="caption" style={{ color: colors.danger }}>
              {solarView.message}
            </ThemedText>
          ) : null}
        </View>

        <View style={styles.side}>
          {big ? (
            <ThemedText
              variant="title"
              style={status?.isToday ? { color: colors.primary } : undefined}
            >
              {big}
            </ThemedText>
          ) : null}

          {status === null ? (
            <Pressable
              onPress={onToggleSolarView}
              accessibilityRole="button"
              hitSlop={8}
              style={({ pressed }) => [
                styles.solarButton,
                { borderColor: colors.border, opacity: pressed ? 0.6 : 1 },
              ]}
            >
              <ThemedText variant="caption">{solarView ? "숨기기" : "양력보기"}</ThemedText>
            </Pressable>
          ) : dday.pinned ? (
            // 누르는 버튼이 아니라 "고정됨" 표시. 고정/해제는 밀어서 한다
            <View accessibilityLabel="고정됨">
              <TabIcon ios="pin.fill" android="push_pin" color={colors.primary} size={16} />
            </View>
          ) : null}
        </View>
      </Card>
    </Pressable>
  );
}

const ACTION_WIDTH = 76;

const styles = StyleSheet.create({
  list: { paddingVertical: spacing.lg },
  itemGap: { height: spacing.md },
  card: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  emoji: { fontSize: 20 },
  // 제목이 길면 이쪽이 줄어들고(…), 오른쪽은 항상 보이게
  texts: { flex: 1, gap: spacing.xs },
  // 오른쪽 두 칸: 위는 큰 글자, 아래는 고정 표시나 양력보기 버튼
  side: { alignItems: "flex-end", justifyContent: "space-between", gap: spacing.xs },
  solarButton: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  actions: { flexDirection: "row", marginLeft: spacing.sm, gap: spacing.xs },
  action: {
    width: ACTION_WIDTH,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
  },
  footer: { paddingTop: spacing.md },
});
