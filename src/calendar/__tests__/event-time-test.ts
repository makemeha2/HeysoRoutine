import type { SelectableCalendar } from "../device-calendar";
import { allDayCovers, defaultCalendarIds, minuteInDay } from "../event-time";

describe("minuteInDay (일정 시각을 그날 0시 기준 분으로)", () => {
  const dayStart = new Date(2026, 10, 25); // 11-25 0시 (로컬)

  test("그날 안의 시각", () => {
    expect(minuteInDay(new Date(2026, 10, 25, 9, 30), dayStart)).toBe(570);
  });

  test("어제 시작한 일정은 0 으로 자른다", () => {
    expect(minuteInDay(new Date(2026, 10, 24, 22, 0), dayStart)).toBe(0);
  });

  test("내일 끝나는 일정은 1440 으로 자른다", () => {
    expect(minuteInDay(new Date(2026, 10, 26, 2, 0), dayStart)).toBe(1440);
  });
});

describe("allDayCovers (종일 일정은 UTC 날짜로 판단)", () => {
  // Android 는 하루짜리 종일 일정을 "UTC 자정 ~ 다음 UTC 자정" 으로 저장한다
  const start = new Date("2026-11-25T00:00:00Z");
  const end = new Date("2026-11-26T00:00:00Z");

  test("그날에 해당", () => {
    expect(allDayCovers(start, end, "2026-11-25")).toBe(true);
  });

  test("한국 시간으로는 다음날 09시까지 걸쳐 보여도, 다음날에는 해당하지 않는다", () => {
    expect(allDayCovers(start, end, "2026-11-26")).toBe(false);
    expect(allDayCovers(start, end, "2026-11-24")).toBe(false);
  });

  test("여러 날 종일 일정은 가운데 날짜도 포함", () => {
    const multiEnd = new Date("2026-11-28T00:00:00Z");
    expect(allDayCovers(start, multiEnd, "2026-11-27")).toBe(true);
    expect(allDayCovers(start, multiEnd, "2026-11-28")).toBe(false);
  });
});

describe("defaultCalendarIds", () => {
  const cal = (id: string, isPrimary: boolean): SelectableCalendar => ({
    id,
    title: id,
    color: null,
    accountName: "me",
    isPrimary,
  });

  test("기본 캘린더가 있으면 그것만", () => {
    expect(defaultCalendarIds([cal("a", true), cal("b", false), cal("c", true)])).toEqual([
      "a",
      "c",
    ]);
  });

  test("기본 캘린더가 없으면 전부", () => {
    expect(defaultCalendarIds([cal("a", false), cal("b", false)])).toEqual(["a", "b"]);
  });
});
