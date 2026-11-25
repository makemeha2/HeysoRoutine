import {
  formatMonthLabel,
  makeMonthKey,
  monthParts,
  monthRange,
  shiftMonth,
  toMonthKey,
} from "../month";

test("toMonthKey: 로컬 날짜의 연-월 (한 자리 월은 0 채움)", () => {
  expect(toMonthKey(new Date(2026, 0, 31, 23, 59))).toBe("2026-01");
});

test("makeMonthKey", () => {
  expect(makeMonthKey(2026, 3)).toBe("2026-03");
});

describe("shiftMonth", () => {
  test.each([
    ["2026-11", 1, "2026-12"],
    ["2026-12", 1, "2027-01"], // 연도 넘김
    ["2026-01", -1, "2025-12"], // 거꾸로 연도 넘김
    ["2026-05", 0, "2026-05"],
    ["2026-05", 14, "2027-07"],
    ["2026-05", -17, "2024-12"],
  ])("%s 에서 %i → %s", (month, delta, expected) => {
    expect(shiftMonth(month, delta)).toBe(expected);
  });
});

describe("monthRange", () => {
  test("그 달 1일 이상, 다음 달 1일 미만", () => {
    expect(monthRange("2026-11")).toEqual({ start: "2026-11-01", end: "2026-12-01" });
  });

  test("12월은 다음 해 1월 1일까지", () => {
    expect(monthRange("2026-12")).toEqual({ start: "2026-12-01", end: "2027-01-01" });
  });

  test("말일 일기도 범위 안 (문자열 비교)", () => {
    const { start, end } = monthRange("2026-02");
    expect("2026-02-28" >= start && "2026-02-28" < end).toBe(true);
    expect("2026-03-01" < end).toBe(false);
  });
});

test("formatMonthLabel", () => {
  expect(formatMonthLabel("2026-01")).toBe("2026년 1월");
});

test("monthParts", () => {
  expect(monthParts("2026-09")).toEqual({ year: 2026, month: 9 });
});
