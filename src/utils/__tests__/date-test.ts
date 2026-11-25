import {
  formatDateLabel,
  formatDays,
  formatDiaryDate,
  formatEditedAt,
  formatShortDateTime,
  fromDateKey,
  isInProgress,
  labelToMinute,
  minuteToLabel,
  toDateKey,
  toWeeklyTime,
} from "../date";

describe("toDateKey / fromDateKey", () => {
  test("로컬 날짜를 YYYY-MM-DD 로 (한 자리 월·일은 0 채움)", () => {
    expect(toDateKey(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });

  test("fromDateKey 는 그날 로컬 0시이고, 다시 키로 바꾸면 같다", () => {
    const d = fromDateKey("2026-11-21");
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 10, 21, 0]);
    expect(toDateKey(d)).toBe("2026-11-21");
  });
});

describe("minuteToLabel", () => {
  test.each([
    [0, "00:00"],
    [450, "07:30"],
    [1439, "23:59"],
    [1440, "00:00"], // 다음날 0시
    [1500, "01:00"], // 다음날 01:00
    [-10, "23:50"], // 전날 23:50
  ])("%i분 → %s", (min, label) => {
    expect(minuteToLabel(min)).toBe(label);
  });
});

describe("labelToMinute", () => {
  test.each([
    ["07:30", 450],
    ["7:30", 450],
    [" 23:59 ", 1439],
  ])("%s → %i", (label, min) => {
    expect(labelToMinute(label)).toBe(min);
  });

  test.each(["24:00", "12:60", "7:5", "abc", ""])("잘못된 형식 %p → null", (label) => {
    expect(labelToMinute(label)).toBeNull();
  });
});

describe("formatDays", () => {
  test.each([
    [[], "요일 없음"],
    [[0, 1, 2, 3, 4, 5, 6], "매일"],
    [[1, 2, 3, 4, 5], "평일"],
    [[6, 0], "주말"],
    [[0, 3, 1], "월 수 일"], // 월요일부터, 일요일은 맨 뒤
    [[1, 1, 3], "월 수"], // 중복은 한 번만
  ])("%p → %s", (days, label) => {
    expect(formatDays(days)).toBe(label);
  });
});

test("formatDateLabel", () => {
  expect(formatDateLabel(new Date(2026, 10, 19))).toBe("11월 19일 목요일");
});

describe("오늘 기준으로 달라지는 표시", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 10, 25, 15, 0)); // 2026-11-25 15:00
  });
  afterEach(() => jest.useRealTimers());

  test("formatShortDateTime: 오늘이면 시각만, 다른 날이면 월/일까지", () => {
    expect(formatShortDateTime(new Date(2026, 10, 25, 9, 5).getTime())).toBe("09:05");
    expect(formatShortDateTime(new Date(2026, 10, 24, 23, 59).getTime())).toBe("11/24 23:59");
  });

  test("formatEditedAt 은 끝에 '수정' 을 붙인다", () => {
    expect(formatEditedAt(new Date(2026, 10, 25, 14, 30).getTime())).toBe("14:30 수정");
  });

  test("formatDiaryDate: 올해면 연도 생략, 다른 해면 연도 표시", () => {
    expect(formatDiaryDate("2026-11-21")).toBe("11월 21일 토요일");
    expect(formatDiaryDate("2025-11-21")).toBe("2025년 11월 21일 금요일");
  });
});

describe("toWeeklyTime (알림 예약 시각)", () => {
  test("요일은 +1 (expo-notifications 는 1=일요일)", () => {
    expect(toWeeklyTime(1, 450)).toEqual({ weekday: 2, hour: 7, minute: 30 });
  });

  test("음수 분이면 전날 시각으로 넘긴다 (00:05 시작의 15분 전)", () => {
    expect(toWeeklyTime(3, -10)).toEqual({ weekday: 3, hour: 23, minute: 50 }); // 수 → 화
  });

  test("일요일의 전날은 토요일", () => {
    expect(toWeeklyTime(0, -10)).toEqual({ weekday: 7, hour: 23, minute: 50 });
  });
});

describe("isInProgress", () => {
  test("시작 시각은 포함, 끝 시각은 제외", () => {
    expect(isInProgress(600, 30, 600)).toBe(true);
    expect(isInProgress(600, 30, 629)).toBe(true);
    expect(isInProgress(600, 30, 630)).toBe(false);
    expect(isInProgress(600, 30, 599)).toBe(false);
  });

  test("자정을 넘는 항목은 오늘 24:00 까지만 진행 중", () => {
    expect(isInProgress(1380, 120, 1439)).toBe(true); // 23:00 시작 2시간
    expect(isInProgress(1380, 120, 30)).toBe(false); // 다음날 00:30 은 오늘 기준 아님
  });
});
