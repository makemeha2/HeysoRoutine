import { useNotificationPermission } from "@/hooks/use-notification-permission";
import { spacing } from "@/theme/tokens";
import * as Notifications from "expo-notifications";
import { Linking, StyleSheet } from "react-native";
import { AppButton } from "./app-button";
import { Card } from "./card";
import { ThemedText } from "./themed-text";

/**
 * 알림이 제대로 오지 않을 상황이면 안내를 보여준다. 문제가 없으면 아무것도 그리지 않는다. (N-6)
 */
export function NotificationBanner() {
  const { denied, exactAlarmOff, refresh } = useNotificationPermission();

  if (denied) {
    return (
      <Card style={styles.card}>
        <ThemedText variant="caption" muted>
          알림 권한이 꺼져 있어 루틴 알림을 받을 수 없어요.
        </ThemedText>
        {/* 한 번 거부하면 앱에서 다시 물어볼 수 없어서 시스템 설정으로 보낸다 */}
        <AppButton title="설정 열기" variant="ghost" onPress={() => Linking.openSettings()} />
      </Card>
    );
  }

  if (exactAlarmOff) {
    return (
      <Card style={styles.card}>
        <ThemedText variant="caption" muted>
          &quot;알람 및 리마인더&quot;를 허용하면 알림이 정확한 시각에 와요.
        </ThemedText>
        <AppButton
          title="허용하러 가기"
          variant="ghost"
          onPress={async () => {
            try {
              await Notifications.requestExactAlarmPermissionsAsync();
            } catch (e) {
              console.warn("[알림] 정확한 알람 권한 요청 실패", e);
            }
            refresh();
          }}
        />
      </Card>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm, marginBottom: spacing.lg },
});
