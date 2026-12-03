import { AnimatedListItem } from "@/animations/animated-list-item";
import { ITEM_EXIT_MS, ITEM_MOVE_MS } from "@/animations/list-item-animations";
import { useHighlight } from "@/animations/use-highlight";
import { AppButton } from "@/components/app-button";
import { DDAY_CARD_RADIUS, DdayCard } from "@/components/dday/dday-card";
import { DdaySwipeRow } from "@/components/dday/dday-swipe-row";
import { EmptyState } from "@/components/empty-state";
import { Screen } from "@/components/screen";
import { deleteDday, listDdays, setDdayPinned } from "@/db/repositories/dday-repo";
import type { Dday } from "@/db/types";
import { sortDdays } from "@/dday/dday-calc";
import { notifyDdayChanged } from "@/dday/dday-events";
import { lunarToSolar, type LunarToSolarResult } from "@/dday/lunar";
import { useNow } from "@/hooks/use-now";
import { spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { toDateKey } from "@/utils/date";
import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useMemo, useRef, useState } from "react";
import { Alert, ScrollView, StyleSheet, View, type ScrollViewInstance } from "react-native";
import type { SwipeableMethods } from "react-native-gesture-handler/ReanimatedSwipeable";

/**
 * 디데이 목록 화면. 데이터 불러오기·고정·삭제와 조각(카드, 밀기 줄, 애니메이션) 조립만 한다.
 *  - 계산: @/dday/dday-calc   - 카드 모양: DdayCard   - 밀기: DdaySwipeRow
 *  - 움직임: AnimatedListItem (@/animations)
 *
 * 디데이는 많아야 수십 개라 FlatList 대신 ScrollView + map 으로 그린다.
 * 가상화 목록은 줄을 재사용해서 삭제(사라짐) 애니메이션이 어긋날 수 있기 때문이다.
 */
export default function DdayScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const [ddays, setDdays] = useState<Dday[]>([]);
  const [loaded, setLoaded] = useState(false);
  const now = useNow();
  const today = toDateKey(now);
  const year = now.getFullYear();

  // 음력 "양력보기" 결과. 화면에만 잠깐 두고 저장하지 않는다 (목록을 벗어나면 지움)
  const [solarViews, setSolarViews] = useState<Map<number, LunarToSolarResult>>(new Map());
  // 고정/해제로 자리를 옮긴 카드를 잠깐 강조한다
  const { highlightedId, highlight } = useHighlight<number>();
  // 삭제 직후 잠깐 true: 남은 카드는 지워진 카드가 다 사라진 뒤에 올라오고,
  // 마지막 카드를 지웠을 때도 사라지는 모습을 다 보여 준 뒤 "비어 있음" 화면으로 바꾼다
  const [afterDelete, setAfterDelete] = useState(false);

  // 한 번에 하나의 카드만 열려 있도록, 지금 열린 카드를 기억한다
  const openRow = useRef<SwipeableMethods | null>(null);
  const closeOpenRow = () => {
    openRow.current?.close();
    openRow.current = null;
  };

  // ── 자동 스크롤: 고정으로 자리를 옮긴 카드가 화면 밖이면 따라간다 ──
  // 화면을 다시 그릴 필요가 없는 값이라 state 가 아니라 ref 에 둔다
  const scrollRef = useRef<ScrollViewInstance>(null);
  const scrollY = useRef(0);
  const viewportHeight = useRef(0);
  const scrollTargetId = useRef<number | null>(null);

  const revealIfHidden = (y: number, height: number) => {
    const top = scrollY.current;
    const bottom = top + viewportHeight.current;
    if (y >= top && y + height <= bottom) return; // 이미 보이면 그대로
    scrollRef.current?.scrollTo({ y: Math.max(0, y - spacing.lg), animated: true });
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

  const togglePin = async (dday: Dday, row: SwipeableMethods) => {
    row.close();
    openRow.current = null;
    const pinned = !dday.pinned;
    try {
      await setDdayPinned(db, dday.id, pinned);
      // 바로 다시 정렬된다. 카드는 ITEM_LAYOUT 으로 새 자리까지 미끄러지고, 잠깐 강조된다
      scrollTargetId.current = dday.id;
      // 자리가 그대로라 onLayout 이 오지 않으면 목표가 남아 나중에 엉뚱하게 스크롤하므로, 이동이 끝나면 지운다
      setTimeout(() => {
        if (scrollTargetId.current === dday.id) scrollTargetId.current = null;
      }, ITEM_MOVE_MS + 100);
      setDdays((prev) => prev.map((d) => (d.id === dday.id ? { ...d, pinned } : d)));
      highlight(dday.id);
      notifyDdayChanged();
    } catch (e) {
      Alert.alert("고정하지 못했어요", String(e));
    }
  };

  const confirmDelete = (dday: Dday, row: SwipeableMethods) => {
    Alert.alert("디데이 삭제", `'${dday.title}'을(를) 삭제할까요?`, [
      {
        text: "취소",
        style: "cancel",
        onPress: () => {
          row.close();
          openRow.current = null;
        },
      },
      {
        text: "삭제",
        style: "destructive",
        onPress: async () => {
          openRow.current = null;
          try {
            await deleteDday(db, dday.id);
            // 목록에서 빼면 ITEM_EXITING 으로 옅어지며 사라지고, 아래 카드들이 올라온다
            setAfterDelete(true);
            setDdays((prev) => prev.filter((d) => d.id !== dday.id));
            setTimeout(() => setAfterDelete(false), ITEM_EXIT_MS + ITEM_MOVE_MS);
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

  if (loaded && ddays.length === 0 && !afterDelete) {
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
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.list}
        scrollEventThrottle={16}
        onScroll={(e) => {
          scrollY.current = e.nativeEvent.contentOffset.y;
        }}
        onLayout={(e) => {
          viewportHeight.current = e.nativeEvent.layout.height;
        }}
        // 스크롤을 시작하면 열려 있던 카드는 닫는다
        onScrollBeginDrag={closeOpenRow}
      >
        {items.map((item) => (
          <AnimatedListItem
            key={item.dday.id}
            highlighted={highlightedId === item.dday.id}
            highlightColor={colors.primary}
            borderRadius={DDAY_CARD_RADIUS}
            waitForExit={afterDelete}
            onLayout={(e) => {
              // 고정으로 자리를 옮긴 카드의 새 위치가 정해지면, 화면 밖일 때만 그쪽으로 스크롤
              if (scrollTargetId.current !== item.dday.id) return;
              scrollTargetId.current = null;
              const { y, height } = e.nativeEvent.layout;
              revealIfHidden(y, height);
            }}
          >
            <DdaySwipeRow
              pinned={item.status ? item.dday.pinned : null}
              onWillOpen={(row) => {
                if (openRow.current !== row) openRow.current?.close();
                openRow.current = row;
              }}
              onTogglePin={(row) => togglePin(item.dday, row)}
              onDelete={(row) => confirmDelete(item.dday, row)}
            >
              <DdayCard
                item={item}
                solarView={solarViews.get(item.dday.id)}
                onPress={() =>
                  router.push({ pathname: "/dday-form", params: { id: String(item.dday.id) } })
                }
                onToggleSolarView={() => toggleSolarView(item.dday)}
              />
            </DdaySwipeRow>
          </AnimatedListItem>
        ))}
      </ScrollView>
      <View style={styles.footer}>
        <AppButton title="디데이 추가" onPress={openNew} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { paddingVertical: spacing.lg, gap: spacing.md },
  footer: { paddingTop: spacing.md },
});
