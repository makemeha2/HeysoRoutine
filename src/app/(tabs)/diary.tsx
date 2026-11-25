import { AppButton } from "@/components/app-button";
import { Card } from "@/components/card";
import { EmptyState } from "@/components/empty-state";
import { MonthBar } from "@/components/month-picker";
import { Screen } from "@/components/screen";
import { ThemedText } from "@/components/themed-text";
import { listEntriesInRange } from "@/db/repositories/diary-repo";
import type { DiaryEntry } from "@/db/types";
import { spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { formatDiaryDate, formatEditedAt } from "@/utils/date";
import { monthRange, toMonthKey, type MonthKey } from "@/utils/month";
import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useMemo, useState } from "react";
import { Pressable, SectionList, StyleSheet, View } from "react-native";

/** SectionList 가 받는 한 묶음. `data` 라는 이름은 정해져 있고, 나머지(date)는 자유롭게 붙인다 */
type DiarySection = { date: string; data: DiaryEntry[] };

/**
 * 날짜순으로 정렬된 목록을 "같은 날짜끼리" 묶는다 (D-3).
 * DB 에서 이미 date DESC 로 정렬해 오므로, 앞에서부터 날짜가 바뀔 때마다 새 묶음을 만들면 된다.
 */
function groupByDate(entries: DiaryEntry[]): DiarySection[] {
  const sections: DiarySection[] = [];
  for (const entry of entries) {
    const last = sections.at(-1);
    if (last && last.date === entry.date) last.data.push(entry);
    else sections.push({ date: entry.date, data: [entry] });
  }
  return sections;
}

export default function DiaryScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const [entries, setEntries] = useState<DiaryEntry[]>([]);
  const [loaded, setLoaded] = useState(false);
  // 보고 있는 달. 처음에는 이번 달
  const [month, setMonth] = useState<MonthKey>(() => toMonthKey(new Date()));

  // 편집 모달에서 저장/삭제하고 돌아오면 목록이 바뀌어 있어야 하므로 "포커스될 때마다" 불러온다.
  // 달을 바꿔도 다시 불러온다 (month 가 의존성에 있으므로)
  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        const { start, end } = monthRange(month);
        const list = await listEntriesInRange(db, start, end);
        if (!active) return;
        setEntries(list);
        setLoaded(true);
      })();
      return () => {
        active = false;
      };
    }, [db, month]),
  );

  // entries 가 바뀔 때만 다시 묶는다 (매 렌더마다 계산하지 않도록)
  const sections = useMemo(() => groupByDate(entries), [entries]);

  const openNew = () => router.push("/diary-form");

  const monthBar = <MonthBar month={month} onChange={setMonth} />;

  if (loaded && entries.length === 0) {
    return (
      <Screen>
        {monthBar}
        <EmptyState
          message={"이 달에는 일기가 없어요.\n오늘 하루를 적어 볼까요?"}
          actionLabel="일기 쓰기"
          onAction={openNew}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      {monthBar}
      <SectionList
        sections={sections}
        keyExtractor={(e) => String(e.id)}
        contentContainerStyle={styles.list}
        // Android 는 기본값이 false. 스크롤해도 날짜 제목이 위에 붙어 있게
        stickySectionHeadersEnabled
        renderSectionHeader={({ section }) => (
          // 붙어 있는 제목 뒤로 카드가 비치지 않도록 배경색을 칠한다
          <View style={[styles.header, { backgroundColor: colors.background }]}>
            <ThemedText variant="caption" muted>
              {formatDiaryDate(section.date)}
            </ThemedText>
          </View>
        )}
        // 같은 묶음 안 카드 사이 간격
        ItemSeparatorComponent={() => <View style={styles.itemGap} />}
        renderItem={({ item }) => (
          <Pressable
            onPress={() =>
              router.push({ pathname: "/diary-form", params: { id: String(item.id) } })
            }
            style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
          >
            <Card style={styles.card}>
              <View style={styles.titleRow}>
                <ThemedText variant="subtitle" style={styles.title} numberOfLines={1}>
                  {item.title}
                </ThemedText>
                {/* 한 번이라도 고친 일기만 표시 (처음 저장할 땐 created_at 과 updated_at 이 같다) */}
                {item.updatedAt > item.createdAt ? (
                  <ThemedText variant="caption" muted>
                    {formatEditedAt(item.updatedAt)}
                  </ThemedText>
                ) : null}
              </View>
              {item.content ? (
                // 본문은 앞부분 두 줄만 미리보기 (넘치면 … 처리)
                <ThemedText muted numberOfLines={2}>
                  {item.content}
                </ThemedText>
              ) : null}
            </Card>
          </Pressable>
        )}
      />
      <View style={styles.footer}>
        <AppButton title="일기 쓰기" onPress={openNew} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: spacing.lg },
  header: { paddingTop: spacing.lg, paddingBottom: spacing.sm },
  itemGap: { height: spacing.md },
  card: { gap: spacing.xs },
  titleRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  // 제목이 길면 제목 쪽이 줄어들고(…), 수정 시각은 항상 보이게
  title: { flex: 1 },
  footer: { paddingTop: spacing.md },
});
