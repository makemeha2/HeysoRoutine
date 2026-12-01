import { AppButton } from "@/components/app-button";
import { Card } from "@/components/card";
import { EmptyState } from "@/components/empty-state";
import { Screen } from "@/components/screen";
import { ThemedText } from "@/components/themed-text";
import { listDdays } from "@/db/repositories/dday-repo";
import type { Dday } from "@/db/types";
import { formatDdayDate, sortDdays, type DdayWithStatus } from "@/dday/dday-calc";
import { DDAY_ICONS } from "@/dday/dday-icons";
import { useNow } from "@/hooks/use-now";
import { ROUTINE_PALETTE } from "@/theme/colors";
import { radius, spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { toDateKey } from "@/utils/date";
import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";

export default function DdayScreen() {
  const db = useSQLiteContext();
  const [ddays, setDdays] = useState<Dday[]>([]);
  const [loaded, setLoaded] = useState(false);
  const today = toDateKey(useNow());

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
      };
    }, [db]),
  );

  // 정렬과 D-day 계산은 저장하지 않고 "오늘" 기준으로 그때그때 한다 (요구사항 6.3)
  const items = useMemo(() => sortDdays(ddays, today), [ddays, today]);

  const openNew = () => router.push("/dday-form");

  if (loaded && ddays.length === 0) {
    return (
      <Screen>
        <EmptyState
          message={"아직 디데이가 없어요.\n기념일이나 기다리는 날을 추가해 볼까요?"}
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
        renderItem={({ item }) => <DdayCard item={item} />}
      />
      <View style={styles.footer}>
        <AppButton title="디데이 추가" onPress={openNew} />
      </View>
    </Screen>
  );
}

/** DD-9: 표시 방식에 따라 큰 글자와 작은 줄의 역할을 바꾼다. 음력은 제목과 날짜만 */
function DdayCard({ item }: { item: DdayWithStatus }) {
  const { colors } = useTheme();
  const { dday, status } = item;

  let big: string | null = null;
  let small: string;
  if (!status) {
    small = `음 ${formatDdayDate(dday.date)}`;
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
            {dday.pinned ? "📌 " : ""}
            {dday.title}
          </ThemedText>
          <ThemedText variant="caption" muted numberOfLines={1}>
            {small}
          </ThemedText>
        </View>
        {big ? (
          <ThemedText
            variant="title"
            style={status?.isToday ? { color: colors.primary } : undefined}
          >
            {big}
          </ThemedText>
        ) : null}
      </Card>
    </Pressable>
  );
}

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
  // 제목이 길면 이쪽이 줄어들고(…), 오른쪽 큰 글자는 항상 보이게
  texts: { flex: 1, gap: spacing.xs },
  footer: { paddingTop: spacing.md },
});
