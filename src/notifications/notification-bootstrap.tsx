import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect } from "react";
import { ensureChannel, rescheduleAll } from "./scheduler";

/**
 * 앱이 "켜져 있을 때" 알림이 오면 어떻게 보여줄지.
 * 기본값은 "아무것도 안 보여줌" 이라서 직접 지정해야 한다. (컴포넌트 밖, 모듈이 로드될 때 1번)
 */
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * 화면은 그리지 않고(null) 앱 시작 시 알림 관련 준비만 하는 컴포넌트.
 * useSQLiteContext 가 필요해서 DatabaseProvider "안쪽"에 둔다.
 */
export function NotificationBootstrap() {
  const db = useSQLiteContext();

  // ① 앱 시작: 채널 → 권한 요청(N-6) → 전체 재예약
  useEffect(() => {
    (async () => {
      try {
        await ensureChannel(); // 권한 요청 "전에" 채널부터
        const current = await Notifications.getPermissionsAsync();
        // 아직 묻지 않았을 때만 묻는다. 거부했으면 오늘 화면 안내로 대신한다
        if (current.status !== "granted" && current.canAskAgain) {
          await Notifications.requestPermissionsAsync();
        }
      } catch (e) {
        console.warn("[알림] 초기화 실패", e);
      }
      // 실행할 때마다 다시 예약 → 앱을 재설치했거나 무언가 어긋났어도 스스로 복구된다
      await rescheduleAll(db);
    })();
  }, [db]);

  // ② 알림을 눌렀을 때 오늘 화면으로 (N-4)
  useEffect(() => {
    // 앱이 꺼져 있다가 알림으로 켜진 경우: 첫 화면이 이미 "오늘" 이므로 기록만 지운다
    // (지우지 않으면 나중에 다시 마운트될 때 같은 알림을 또 처리할 수 있다)
    Notifications.clearLastNotificationResponse();

    // 앱이 켜져 있거나 백그라운드에 있을 때 누른 경우
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      if (response.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER) {
        router.navigate("/"); // 모달·다른 탭에 있어도 오늘 탭으로
      }
    });
    return () => sub.remove();
  }, []);

  return null;
}
