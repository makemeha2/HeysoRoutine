import { Card } from "@/components/card";
import { TabIcon } from "@/components/tab-icon";
import { ThemedText } from "@/components/themed-text";
import { formatDdayDate, type DdayWithStatus } from "@/dday/dday-calc";
import { DDAY_ICONS } from "@/dday/dday-icons";
import type { LunarToSolarResult } from "@/dday/lunar";
import { ROUTINE_PALETTE } from "@/theme/colors";
import { radius, spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { Pressable, StyleSheet, View } from "react-native";

/** 카드 모서리. 강조 테두리(AnimatedListItem)도 같은 값을 써야 겹쳐 보인다 */
export const DDAY_CARD_RADIUS = radius.md;

type Props = {
  item: DdayWithStatus;
  solarView: LunarToSolarResult | undefined;
  onPress: () => void;
  onToggleSolarView: () => void;
};

/**
 * 디데이 카드 한 장 (모양만). 밀기·애니메이션은 모른다.
 * DD-9: 왼쪽은 아이콘·제목·작은 줄, 오른쪽은 위(D-day 또는 날짜 크게)와 아래(고정 표시 또는 양력보기) 두 칸.
 */
export function DdayCard({ item, solarView, onPress, onToggleSolarView }: Props) {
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
    // 누를 때 투명해지는 효과는 두지 않는다 (뒤에 있는 밀기 버튼이 비쳐 보이므로)
    <Pressable onPress={onPress} accessibilityRole="button">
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
              style={[styles.solarButton, { borderColor: colors.border }]}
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

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    borderRadius: DDAY_CARD_RADIUS,
  },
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
});
