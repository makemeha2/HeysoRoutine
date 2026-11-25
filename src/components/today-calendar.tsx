import type { TodayCalendarEvent } from "@/calendar/device-calendar";
import { radius, spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { minuteToLabel } from "@/utils/date";
import { SymbolView } from "expo-symbols";
import { Pressable, StyleSheet, View } from "react-native";
import { Card } from "./card";
import { ThemedText } from "./themed-text";

const CALENDAR_ICON = { ios: "calendar", android: "calendar_today", web: "calendar_today" } as const;

/** 끝 시각 표시: 하루 끝(1440)은 00:00 이 아니라 24:00 으로 */
const endLabel = (min: number) => (min >= 1440 ? "24:00" : minuteToLabel(min));

/**
 * 오늘 화면의 캘린더 일정 카드.
 * 루틴 항목과 같은 모양이지만 체크 대신 📅 아이콘. 누르면 캘린더 앱으로 연다.
 */
export function CalendarEventRow({
  event,
  current,
  onPress,
}: {
  event: TodayCalendarEvent;
  current: boolean;
  onPress: (event: TodayCalendarEvent) => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => onPress(event)}
      accessibilityRole="button"
      accessibilityHint="캘린더 앱에서 열기"
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
    >
      <Card
        style={[
          styles.card,
          current && { borderColor: colors.primary, borderWidth: 2 },
        ]}
      >
        <View style={[styles.colorBar, { backgroundColor: event.color ?? colors.textMuted }]} />
        <View style={styles.body}>
          <View style={styles.timeRow}>
            <ThemedText variant="caption" muted>
              {minuteToLabel(event.startMinute)} – {endLabel(event.endMinute)}
            </ThemedText>
            {current && (
              <View style={[styles.badge, { backgroundColor: colors.primary }]}>
                <ThemedText variant="caption" style={{ color: colors.onPrimary }}>
                  진행 중
                </ThemedText>
              </View>
            )}
          </View>
          <ThemedText variant="subtitle">{event.title}</ThemedText>
          {event.location ? (
            <ThemedText variant="caption" muted numberOfLines={1}>
              {event.location}
            </ThemedText>
          ) : null}
        </View>
        <View accessibilityLabel="캘린더 일정">
          <SymbolView name={CALENDAR_ICON} tintColor={colors.textMuted} size={22} />
        </View>
      </Card>
    </Pressable>
  );
}

/** 목록 위 "종일" 줄: 종일 일정을 작은 칩으로 모아 보여 준다 */
export function AllDayEvents({
  events,
  onPress,
}: {
  events: TodayCalendarEvent[];
  onPress: (event: TodayCalendarEvent) => void;
}) {
  const { colors } = useTheme();
  if (events.length === 0) return null;
  return (
    <View style={styles.allDay}>
      <ThemedText variant="caption" muted>
        종일
      </ThemedText>
      <View style={styles.chips}>
        {events.map((e) => (
          <Pressable
            key={e.id}
            onPress={() => onPress(e)}
            accessibilityRole="button"
            accessibilityHint="캘린더 앱에서 열기"
            style={({ pressed }) => [
              styles.chip,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <View style={[styles.dot, { backgroundColor: e.color ?? colors.textMuted }]} />
            <ThemedText variant="caption" numberOfLines={1} style={styles.chipText}>
              {e.title}
            </ThemedText>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // 루틴 카드(TodayItemRow)와 같은 치수
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
  },
  colorBar: { width: 4, alignSelf: "stretch", borderRadius: radius.sm },
  body: { flex: 1, gap: 2 },
  timeRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  badge: { paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.full },
  allDay: { gap: spacing.xs, marginBottom: spacing.md },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: "100%",
  },
  chipText: { flexShrink: 1 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
