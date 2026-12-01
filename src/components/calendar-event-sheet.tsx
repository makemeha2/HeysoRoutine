import type { TodayCalendarEvent } from "@/calendar/device-calendar";
import { radius, spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { minuteToLabel } from "@/utils/date";
import { useState } from "react";
import {
  Alert,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { AppButton } from "./app-button";
import { ThemedText } from "./themed-text";

const GOOGLE_CALENDAR_PACKAGE = "com.google.android.calendar";

/** 플레이스토어 앱으로 열고, 안 되면 웹 페이지로 */
async function openGoogleCalendarStorePage() {
  try {
    await Linking.openURL(`market://details?id=${GOOGLE_CALENDAR_PACKAGE}`);
  } catch {
    try {
      await Linking.openURL(
        `https://play.google.com/store/apps/details?id=${GOOGLE_CALENDAR_PACKAGE}`,
      );
    } catch (e) {
      Alert.alert("열지 못했어요", String(e));
    }
  }
}

const endLabel = (min: number) => (min >= 1440 ? "24:00" : minuteToLabel(min));

/**
 * 캘린더 앱이 없어서 일정을 열 수 없을 때 보여 주는 앱 안 상세 창.
 * 일정 데이터는 폰의 계정 동기화로 들어오므로, 앱이 없어도 내용은 보여 줄 수 있다.
 */
export function CalendarEventSheet({
  event,
  onClose,
}: {
  event: TodayCalendarEvent | null;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  // 닫힐 때(event → null) 내용이 먼저 사라져 빈 상자가 흐려지지 않도록, 마지막 일정을 붙잡아 둔다
  const [shown, setShown] = useState<TodayCalendarEvent | null>(event);
  if (event && event !== shown) setShown(event);

  return (
    <Modal
      visible={event !== null}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityLabel="닫기"
      >
        <Pressable
          style={[styles.sheet, { backgroundColor: colors.surface }]}
          onPress={(e) => e.stopPropagation()}
        >
          {shown && (
            <>
              <View style={styles.titleRow}>
                <View
                  style={[
                    styles.dot,
                    { backgroundColor: shown.color ?? colors.textMuted },
                  ]}
                />
                <ThemedText variant="subtitle" style={styles.title}>
                  {shown.title}
                </ThemedText>
              </View>
              <ThemedText muted>
                {shown.allDay
                  ? "종일"
                  : `${minuteToLabel(shown.startMinute)} – ${endLabel(shown.endMinute)}`}
              </ThemedText>
              {shown.location ? (
                <ThemedText>📍 {shown.location}</ThemedText>
              ) : null}
              {shown.notes ? (
                <ScrollView style={styles.notes}>
                  <ThemedText muted>{shown.notes}</ThemedText>
                </ScrollView>
              ) : null}

              <View style={[styles.notice, { borderColor: colors.border }]}>
                <ThemedText variant="caption" muted>
                  일정을 열 수 있는 캘린더 앱이 없어요. 구글 캘린더를 설치하면
                  일정을 바로 열고 고칠 수 있어요.
                </ThemedText>
              </View>
              <AppButton
                title="구글 캘린더 설치"
                onPress={openGoogleCalendarStorePage}
              />
              <AppButton title="닫기" variant="ghost" onPress={onClose} />
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    padding: spacing.xl,
  },
  sheet: { borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  titleRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  title: { flex: 1 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  notes: { maxHeight: 160 },
  notice: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.md },
});
