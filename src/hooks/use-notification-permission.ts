import * as Notifications from "expo-notifications";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";

export type NotificationPermission = {
  /** 알림 권한을 거부함 → 알림이 전혀 오지 않음 */
  denied: boolean;
  /** 정확한 시각 알림(SCHEDULE_EXACT_ALARM)을 앱에서 요청할 수 있는데 아직 꺼져 있음 */
  exactAlarmOff: boolean;
};

const INITIAL: NotificationPermission = { denied: false, exactAlarmOff: false };

/**
 * 알림 권한 상태. 화면에 들어올 때 + 앱으로 돌아올 때(설정 화면에서 바꾸고 올 수 있음) 다시 확인한다.
 */
export function useNotificationPermission() {
  const [state, setState] = useState<NotificationPermission>(INITIAL);

  const refresh = useCallback(async () => {
    try {
      const notif = await Notifications.getPermissionsAsync();
      const exact = await Notifications.getExactAlarmPermissionsAsync();
      setState({
        // "undetermined"(아직 안 물어봄)는 안내하지 않는다. 앱 시작 시 곧 물어보기 때문
        denied: notif.status === "denied",
        // canAskAgain 이 false 면 앱이 권한을 선언하지 않은 상태(예: Expo Go) → 안내해도 소용없음
        exactAlarmOff: !exact.granted && exact.canAskAgain,
      });
    } catch (e) {
      console.warn("[알림] 권한 확인 실패", e);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  return { ...state, refresh };
}
