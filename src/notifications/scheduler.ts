import { listAlarmTargets } from "@/db/repositories/item-repo";
import { minuteToLabel, toWeeklyTime } from "@/utils/date";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import type { SQLiteDatabase } from "expo-sqlite";

/** Android 알림 채널 ID. 채널은 "알림 종류"이며, 사용자가 설정에서 종류별로 끄고 켤 수 있다 */
export const ROUTINE_CHANNEL_ID = "routine";

/**
 * 알림 채널 만들기. Android 13+ 에서는 채널이 있어야 권한 요청 창이 뜨므로
 * 권한 요청보다 "먼저" 호출한다. 이미 있으면 설정만 갱신된다(여러 번 불러도 안전).
 */
export async function ensureChannel() {
  await Notifications.setNotificationChannelAsync(ROUTINE_CHANNEL_ID, {
    name: "루틴 알림",
    importance: AndroidImportance.HIGH, // HIGH: 화면 위에 잠깐 떠오름(헤드업)
  });
}

/**
 * 예약된 알림을 모두 지우고, DB 기준으로 전부 다시 예약한다. (N-3, N-5)
 *
 * 요구사항 3장 "알림 ID는 저장하지 않는다" 결정:
 * 어떤 알림을 고칠지 추적하는 대신 매번 "전부 취소 → 전부 예약".
 * 항목이 수십 개 수준이라 충분히 빠르고, DB 와 알림이 어긋날 일이 없다.
 */
async function rescheduleAllNow(db: SQLiteDatabase) {
  await Notifications.cancelAllScheduledNotificationsAsync();

  const targets = await listAlarmTargets(db);
  for (const t of targets) {
    const end = t.startMinute + t.durationMin;
    const timeRange = `${minuteToLabel(t.startMinute)} – ${minuteToLabel(end)}`;
    // 알림을 눌렀을 때 쓸 정보. 지금은 "오늘 화면으로" 만 쓰지만 나중을 위해 itemId 도 담아 둔다
    const data = { url: "/", itemId: t.id };

    // N-1: 시작 시각 정각
    await Notifications.scheduleNotificationAsync({
      content: { title: t.title, body: `${timeRange} · ${t.routineName}`, data },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        channelId: ROUTINE_CHANNEL_ID,
        ...toWeeklyTime(t.dayOfWeek, t.startMinute),
      },
    });

    // N-2: 미리 알림 (5분 / 15분 전)
    if (t.preAlarmMin > 0) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: `${t.preAlarmMin}분 후: ${t.title}`,
          body: `${timeRange} · ${t.routineName}`,
          data,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
          channelId: ROUTINE_CHANNEL_ID,
          ...toWeeklyTime(t.dayOfWeek, t.startMinute - t.preAlarmMin),
        },
      });
    }
  }

  if (__DEV__) {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    console.log(`[알림] 예약 완료: ${scheduled.length}개`);
  }
}

/**
 * 재예약을 "한 줄로 세워서" 실행한다.
 *
 * 저장을 빠르게 두 번 하면 [취소→예약 중] 과 [취소→예약 중] 이 섞여서
 * 같은 알림이 두 번 예약될 수 있다. 이전 작업의 Promise 뒤에 이어 붙이면
 * 앞 작업이 끝난 뒤에만 다음 작업이 시작된다. (Java 의 단일 스레드 큐와 비슷)
 */
let queue: Promise<void> = Promise.resolve();

export function rescheduleAll(db: SQLiteDatabase): Promise<void> {
  queue = queue
    .then(() => rescheduleAllNow(db))
    .catch((e) => {
      // 알림 예약이 실패해도 루틴 저장 자체는 성공했으므로 화면 흐름은 막지 않는다
      console.warn("[알림] 재예약 실패", e);
    });
  return queue;
}
