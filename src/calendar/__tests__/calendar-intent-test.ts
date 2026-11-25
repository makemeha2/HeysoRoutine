import { calendarViewIntent } from "../calendar-intent";

test("일정 ID 로 캘린더 URI 를 만들고, 회차 시작·끝 시각을 extra 로 넘긴다", () => {
  const start = new Date("2026-11-26T01:00:00Z").getTime();
  const end = new Date("2026-11-26T02:00:00Z").getTime();
  expect(calendarViewIntent("42", start, end)).toEqual({
    data: "content://com.android.calendar/events/42",
    extra: { beginTime: start, endTime: end },
  });
});
