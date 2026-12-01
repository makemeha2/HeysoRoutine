import type { Dday, DdayInput } from "@/db/types";
import {
  addDays,
  computeDday,
  daysBetween,
  formatLunarInput,
  hasDdayToday,
  isFeb29,
  MSG_FEB29,
  nextInterval,
  nextYearly,
  sortDdays,
  validateDdayInput,
  validateLunarDate,
} from "../dday-calc";

const TODAY = "2026-12-01";

let nextId = 1;
function make(over: Partial<Dday>): Dday {
  const id = nextId++;
  return {
    id,
    title: `항목${id}`,
    calendarType: "solar",
    date: TODAY,
    repeatType: "none",
    intervalDays: null,
    countFromOne: false,
    displayMode: "dday",
    color: "sage",
    icon: "star",
    pinned: false,
    createdAt: id,
    updatedAt: id,
    ...over,
  };
}

function input(over: Partial<DdayInput>): DdayInput {
  const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = make(over);
  return rest;
}

describe("날짜 기본 계산", () => {
  test("daysBetween: 월·연도를 넘어도 정확하다", () => {
    expect(daysBetween("2026-12-01", "2026-12-31")).toBe(30);
    expect(daysBetween("2026-12-31", "2027-01-01")).toBe(1);
    expect(daysBetween("2026-12-01", "2026-11-30")).toBe(-1);
    expect(daysBetween("2028-02-28", "2028-03-01")).toBe(2); // 윤년
  });

  test("addDays", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  test("isFeb29", () => {
    expect(isFeb29("2028-02-29")).toBe(true);
    expect(isFeb29("2028-02-28")).toBe(false);
  });
});

describe("nextYearly", () => {
  test("올해 날짜가 아직 안 왔으면 올해", () => {
    expect(nextYearly("2019-12-13", TODAY)).toBe("2026-12-13");
  });
  test("오늘이면 오늘", () => {
    expect(nextYearly("2019-12-01", TODAY)).toBe("2026-12-01");
  });
  test("올해 날짜가 지났으면 내년", () => {
    expect(nextYearly("2019-02-10", TODAY)).toBe("2027-02-10");
  });
  test("원래 날짜가 미래면 그 날짜 자체", () => {
    expect(nextYearly("2027-05-05", TODAY)).toBe("2027-05-05");
  });
});

describe("nextInterval", () => {
  test("1일로 세기 끔: 기준일 + k×N", () => {
    // 기준일 2026-11-01, 30일 경과. 100일째 = 2027-02-09
    expect(nextInterval("2026-11-01", 100, false, TODAY)).toEqual({
      date: "2027-02-09",
      dayCount: 100,
    });
  });
  test("1일로 세기 켬: 하루 앞당겨진다", () => {
    expect(nextInterval("2026-11-01", 100, true, TODAY)).toEqual({
      date: "2027-02-08",
      dayCount: 100,
    });
  });
  test("기준일 당일은 회차가 아니다 (첫 회차는 k=1)", () => {
    expect(nextInterval(TODAY, 5, false, TODAY).date).toBe("2026-12-06");
    expect(nextInterval(TODAY, 5, true, TODAY).date).toBe("2026-12-05");
  });
  test("회차 당일이면 오늘", () => {
    expect(nextInterval("2026-11-21", 10, false, TODAY)).toEqual({
      date: TODAY,
      dayCount: 10,
    });
  });
  test("회차가 지나면 다음 회차", () => {
    expect(nextInterval("2026-11-20", 10, false, TODAY)).toEqual({
      date: "2026-12-10",
      dayCount: 20,
    });
  });
});

describe("computeDday", () => {
  test("음력은 계산하지 않는다 (null)", () => {
    expect(
      computeDday(make({ calendarType: "lunar", date: "1955-12-13", repeatType: "yearly" }), TODAY),
    ).toBeNull();
  });

  test("반복 안 함: 미래 D-n, 오늘 D-day, 과거 D+n", () => {
    expect(computeDday(make({ date: "2026-12-31" }), TODAY)?.label).toBe("D-30");
    const today = computeDday(make({ date: TODAY }), TODAY);
    expect(today?.label).toBe("D-day");
    expect(today?.isToday).toBe(true);
    const past = computeDday(make({ date: "2026-11-01" }), TODAY);
    expect(past).toMatchObject({ kind: "past", label: "D+30", isToday: false });
  });

  test("반복 안 함 + 1일로 세기: 지난 날짜에 하루 더한다", () => {
    expect(computeDday(make({ date: "2026-11-01", countFromOne: true }), TODAY)?.label).toBe(
      "D+31",
    );
    // 미래 날짜에는 영향 없음
    expect(computeDday(make({ date: "2026-12-31", countFromOne: true }), TODAY)?.label).toBe(
      "D-30",
    );
  });

  test("매년: 다음 도래일까지 D-n 과 N주년", () => {
    const s = computeDday(make({ date: "2019-12-13", repeatType: "yearly" }), TODAY);
    expect(s).toMatchObject({ label: "D-12", targetDate: "2026-12-13", detail: "7주년" });
  });

  test("매년: 처음 오는 날은 주년 표시 없음", () => {
    expect(
      computeDday(make({ date: "2026-12-13", repeatType: "yearly" }), TODAY)?.detail,
    ).toBeNull();
  });

  test("N일마다: 다음 회차까지 D-n 과 N일", () => {
    const s = computeDday(
      make({ date: "2026-11-21", repeatType: "interval", intervalDays: 10 }),
      TODAY,
    );
    expect(s).toMatchObject({ label: "D-day", detail: "10일", isToday: true });
  });
});

describe("hasDdayToday (뱃지)", () => {
  test("오늘이 D-day 인 항목이 있으면 true", () => {
    expect(hasDdayToday([make({ date: "2019-12-01", repeatType: "yearly" })], TODAY)).toBe(true);
  });
  test("음력은 날짜가 같아도 대상이 아니다", () => {
    expect(hasDdayToday([make({ calendarType: "lunar", date: TODAY })], TODAY)).toBe(false);
  });
  test("N일마다 기준일 당일은 대상이 아니다", () => {
    expect(
      hasDdayToday([make({ date: TODAY, repeatType: "interval", intervalDays: 5 })], TODAY),
    ).toBe(false);
  });
  test("지난 항목만 있으면 false", () => {
    expect(hasDdayToday([make({ date: "2026-11-01" })], TODAY)).toBe(false);
  });
});

describe("sortDdays", () => {
  test("핀 → 다가옴(가까운 순) → 지남(최근 순) → 음력(월·일 순)", () => {
    const far = make({ title: "far", date: "2026-12-31" });
    const near = make({ title: "near", date: "2026-12-05" });
    const oldPast = make({ title: "oldPast", date: "2020-01-01" });
    const recentPast = make({ title: "recentPast", date: "2026-11-01" });
    const lunarLate = make({ title: "lunarLate", calendarType: "lunar", date: "1950-12-13" });
    const lunarEarly = make({ title: "lunarEarly", calendarType: "lunar", date: "1990-01-15" });
    const pinnedPast = make({ title: "pinnedPast", date: "2025-01-01", pinned: true });
    const pinnedFar = make({ title: "pinnedFar", date: "2027-06-01", pinned: true });

    const sorted = sortDdays(
      [lunarLate, oldPast, far, pinnedPast, near, lunarEarly, recentPast, pinnedFar],
      TODAY,
    ).map((x) => x.dday.title);

    expect(sorted).toEqual([
      "pinnedFar",
      "pinnedPast",
      "near",
      "far",
      "recentPast",
      "oldPast",
      "lunarEarly",
      "lunarLate",
    ]);
  });
});

describe("입력 검사", () => {
  test("formatLunarInput: 숫자만 남기고 - 를 넣는다", () => {
    expect(formatLunarInput("19551213")).toBe("1955-12-13");
    expect(formatLunarInput("1955")).toBe("1955");
    expect(formatLunarInput("19551")).toBe("1955-1");
    expect(formatLunarInput("1955-12-13999")).toBe("1955-12-13");
  });

  test("validateLunarDate", () => {
    expect(validateLunarDate("1955-12-13")).toBeNull();
    expect(validateLunarDate("1955-12-30")).toBeNull();
    expect(validateLunarDate("1955-12")).toMatch(/형식/);
    expect(validateLunarDate("1899-01-01")).toMatch(/연도/);
    expect(validateLunarDate("2101-01-01")).toMatch(/연도/);
    expect(validateLunarDate("1955-13-01")).toMatch(/월/);
    expect(validateLunarDate("1955-01-31")).toMatch(/일/);
    expect(validateLunarDate("1955-01-00")).toMatch(/일/);
  });

  test("제목이 비면 저장 불가", () => {
    expect(validateDdayInput(input({ title: "  " }), TODAY)).toMatch(/제목/);
  });

  test("양력 2월 29일 + 매년은 불가, 다른 반복은 가능", () => {
    expect(validateDdayInput(input({ date: "2028-02-29", repeatType: "yearly" }), TODAY)).toBe(
      MSG_FEB29,
    );
    expect(validateDdayInput(input({ date: "2028-02-29", repeatType: "none" }), TODAY)).toBeNull();
  });

  test("N일마다: N 은 5~9999", () => {
    const base = { date: "2026-11-01", repeatType: "interval" as const };
    expect(validateDdayInput(input({ ...base, intervalDays: 4 }), TODAY)).toMatch(/5~9999/);
    expect(validateDdayInput(input({ ...base, intervalDays: 10000 }), TODAY)).toMatch(/5~9999/);
    expect(validateDdayInput(input({ ...base, intervalDays: null }), TODAY)).toMatch(/5~9999/);
    expect(validateDdayInput(input({ ...base, intervalDays: 5 }), TODAY)).toBeNull();
  });

  test("N일마다: 기준일은 오늘까지만", () => {
    const base = { repeatType: "interval" as const, intervalDays: 100 };
    expect(validateDdayInput(input({ ...base, date: TODAY }), TODAY)).toBeNull();
    expect(validateDdayInput(input({ ...base, date: "2026-12-02" }), TODAY)).toMatch(/오늘이나/);
  });

  test("음력은 형식만 검사한다 (반복 값은 무시)", () => {
    expect(
      validateDdayInput(
        input({ calendarType: "lunar", date: "1955-12-13", repeatType: "yearly" }),
        TODAY,
      ),
    ).toBeNull();
  });
});
