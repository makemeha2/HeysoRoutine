/**
 * 캘린더 앱으로 일정을 여는 Android 인텐트 값 (순수 함수, 단위 테스트 대상).
 *
 * 반복 일정은 회차마다 같은 일정 ID 를 쓰므로 ID 만 넘기면 캘린더 앱이 첫 회차를 연다.
 * 그래서 Android 표준 extra(CalendarContract.EXTRA_EVENT_BEGIN_TIME / END_TIME,
 * 키 이름 "beginTime" / "endTime")로 그 회차의 시작·끝 시각(ms)을 함께 넘긴다.
 */
export const VIEW_ACTION = "android.intent.action.VIEW";

export function calendarViewIntent(eventId: string, startMs: number, endMs: number) {
  return {
    data: `content://com.android.calendar/events/${eventId}`,
    extra: { beginTime: startMs, endTime: endMs },
  };
}
