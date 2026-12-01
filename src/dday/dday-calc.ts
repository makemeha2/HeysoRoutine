import type { Dday, DdayInput } from "@/db/types";

/*
 * 디데이 날짜 계산 (요구사항 6.3).
 * 모든 계산은 "YYYY-MM-DD" 날짜끼리만 한다. 시각을 섞으면 시간대 때문에 하루가 어긋날 수 있어서
 * 날짜를 UTC 자정 숫자로 바꿔 일수만 센다 (서머타임 영향도 없음).
 */

const DAY_MS = 86_400_000;
const pad2 = (n: number) => String(n).padStart(2, "0");

function parts(key: string): [number, number, number] {
  const [y, m, d] = key.split("-").map(Number);
  return [y, m, d];
}

function toUtcMs(key: string): number {
  const [y, m, d] = parts(key);
  return Date.UTC(y, m - 1, d);
}

function fromUtcMs(ms: number): string {
  const date = new Date(ms);
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

/** from → to 까지 며칠인지 (to 가 앞이면 음수) */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / DAY_MS);
}

export function addDays(key: string, days: number): string {
  return fromUtcMs(toUtcMs(key) + days * DAY_MS);
}

/** 양력 2월 29일인가 (DD-3: "매년" 불가) */
export function isFeb29(key: string): boolean {
  const [, m, d] = parts(key);
  return m === 2 && d === 29;
}

/**
 * 매년: 원래 날짜의 월·일이 돌아오는 날 중 "오늘(포함) 이후이면서 원래 날짜(포함) 이후"인 가장 빠른 날.
 * 2월 29일은 입력 단계에서 막으므로 여기서는 고려하지 않는다.
 */
export function nextYearly(date: string, today: string): string {
  const from = date > today ? date : today; // "YYYY-MM-DD" 는 문자열 비교로 날짜 비교가 된다
  const [, m, d] = parts(date);
  let year = parts(from)[0];
  let candidate = `${year}-${pad2(m)}-${pad2(d)}`;
  if (candidate < from) {
    year += 1;
    candidate = `${year}-${pad2(m)}-${pad2(d)}`;
  }
  return candidate;
}

/**
 * N일마다: k회차 날짜 = 기준일 + k×N일 (1일로 세기 켬이면 하루 앞), k ≥ 1.
 * 오늘(포함) 이후 가장 빠른 회차를 돌려준다. 기준일 당일은 회차가 아니다 (DD-8).
 */
export function nextInterval(
  base: string,
  n: number,
  countFromOne: boolean,
  today: string,
): { date: string; dayCount: number } {
  const offset = countFromOne ? -1 : 0;
  const elapsed = daysBetween(base, today);
  // k×N + offset ≥ elapsed 를 만족하는 가장 작은 k (최소 1)
  const k = Math.max(1, Math.ceil((elapsed - offset) / n));
  return { date: addDays(base, k * n + offset), dayCount: k * n };
}

export type DdayStatus = {
  /** upcoming: D-day 또는 D-n / past: 반복 안 함의 지난 날짜 (D+n) */
  kind: "upcoming" | "past";
  /** upcoming 이면 남은 일수(0 = 오늘), past 면 지난 일수 */
  days: number;
  /** 크게 보여줄 날짜: 매년·N일마다는 다음 도래일, 반복 안 함은 원래 날짜 */
  targetDate: string;
  /** "D-12" / "D-day" / "D+287" */
  label: string;
  /** "8주년" / "300일" 처럼 덧붙이는 말. 없으면 null */
  detail: string | null;
  /** 오늘이 D-day 인가 (뱃지 대상, DD-11) */
  isToday: boolean;
};

function upcoming(days: number, targetDate: string, detail: string | null): DdayStatus {
  return {
    kind: "upcoming",
    days,
    targetDate,
    label: days === 0 ? "D-day" : `D-${days}`,
    detail,
    isToday: days === 0,
  };
}

/**
 * 오늘 기준 디데이 상태. 음력은 계산하지 않으므로 null (DD-7).
 * 이 검사가 맨 앞에 있어야 음력 날짜를 양력으로 착각해 계산하는 일이 없다.
 */
export function computeDday(
  dday: Pick<Dday, "calendarType" | "date" | "repeatType" | "intervalDays" | "countFromOne">,
  today: string,
): DdayStatus | null {
  if (dday.calendarType === "lunar") return null;

  switch (dday.repeatType) {
    case "yearly": {
      const next = nextYearly(dday.date, today);
      const years = parts(next)[0] - parts(dday.date)[0];
      return upcoming(daysBetween(today, next), next, years > 0 ? `${years}주년` : null);
    }
    case "interval": {
      const n = dday.intervalDays ?? 0;
      if (n < 1) return null; // 저장 단계에서 막지만, 혹시 잘못된 값이면 계산하지 않는다
      const next = nextInterval(dday.date, n, dday.countFromOne, today);
      return upcoming(daysBetween(today, next.date), next.date, `${next.dayCount}일`);
    }
    case "none": {
      const d = daysBetween(today, dday.date);
      if (d >= 0) return upcoming(d, dday.date, null);
      const passed = -d + (dday.countFromOne ? 1 : 0);
      return {
        kind: "past",
        days: passed,
        targetDate: dday.date,
        label: `D+${passed}`,
        detail: null,
        isToday: false,
      };
    }
  }
}

/** DD-11: 오늘이 D-day 인 양력 항목이 하나라도 있는가 */
export function hasDdayToday(ddays: Dday[], today: string): boolean {
  return ddays.some((d) => computeDday(d, today)?.isToday === true);
}

export type DdayWithStatus = { dday: Dday; status: DdayStatus | null };

/**
 * DD-10 정렬:
 *  1. 핀 고정 (양력만) — 안에서 2·3 과 같은 규칙
 *  2. 다가오는 항목 — 남은 일수가 적은 순
 *  3. 지난 항목 (반복 안 함의 D+) — 최근 날짜 순
 *  4. 음력 — 월·일 순 (연도 무시)
 * 같은 값이면 먼저 만든 순.
 */
export function sortDdays(ddays: Dday[], today: string): DdayWithStatus[] {
  const items = ddays.map((dday) => ({ dday, status: computeDday(dday, today) }));

  // 핀+다가옴 0, 핀+지남 1, 다가옴 2, 지남 3, 음력 4
  const rank = ({ dday, status }: DdayWithStatus): number => {
    if (!status) return 4;
    return (dday.pinned ? 0 : 2) + (status.kind === "upcoming" ? 0 : 1);
  };

  return items.sort((a, b) => {
    const ra = rank(a);
    const rb = rank(b);
    if (ra !== rb) return ra - rb;

    if (a.status && b.status) {
      // 다가오는 항목은 남은 일수 오름차순, 지난 항목은 지난 일수 오름차순(= 최근 날짜 순)
      const diff =
        a.status.kind === "upcoming"
          ? a.status.days - b.status.days
          : b.status.targetDate.localeCompare(a.status.targetDate);
      if (diff !== 0) return diff;
    } else {
      const diff = a.dday.date.slice(5).localeCompare(b.dday.date.slice(5)); // "MM-DD"
      if (diff !== 0) return diff;
    }
    return a.dday.createdAt - b.dday.createdAt || a.dday.id - b.dday.id;
  });
}

/* ===== 입력 검사 (요구사항 6.2) ===== */

export const INTERVAL_MIN = 5;
export const INTERVAL_MAX = 9999;
export const LUNAR_YEAR_MIN = 1900;
export const LUNAR_YEAR_MAX = 2100;

export const MSG_FEB29 = "2월 29일은 매년 반복할 수 없어요. 2월 28일이나 3월 1일을 선택해 주세요.";
export const MSG_LUNAR = "음력 날짜는 반복과 날짜 계산을 하지 않아요. 목록에 날짜와 제목만 표시돼요.";

/** 숫자만 남기고 "YYYY-MM-DD" 모양으로 "-" 를 넣는다. 예) "19551213" → "1955-12-13" */
export function formatLunarInput(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 4) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`;
}

/** DD-2: 음력 날짜 형식 검사. 문제가 있으면 안내 문구, 괜찮으면 null */
export function validateLunarDate(text: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return "음력 날짜를 YYYY-MM-DD 형식으로 입력해 주세요.";
  const [y, m, d] = match.slice(1).map(Number);
  if (y < LUNAR_YEAR_MIN || y > LUNAR_YEAR_MAX) {
    return `연도는 ${LUNAR_YEAR_MIN}~${LUNAR_YEAR_MAX} 사이로 입력해 주세요.`;
  }
  if (m < 1 || m > 12) return "월은 1~12 사이로 입력해 주세요.";
  if (d < 1 || d > 30) return "음력 날짜의 일은 1~30 사이로 입력해 주세요.";
  return null;
}

/** 저장 직전 검사. 문제가 있으면 안내 문구, 괜찮으면 null */
export function validateDdayInput(input: DdayInput, today: string): string | null {
  if (!input.title.trim()) return "제목을 입력해 주세요.";
  if (input.calendarType === "lunar") return validateLunarDate(input.date);

  if (input.repeatType === "yearly" && isFeb29(input.date)) return MSG_FEB29;
  if (input.repeatType === "interval") {
    const n = input.intervalDays;
    if (n === null || !Number.isInteger(n) || n < INTERVAL_MIN || n > INTERVAL_MAX) {
      return `며칠마다인지 ${INTERVAL_MIN}~${INTERVAL_MAX} 사이로 입력해 주세요.`;
    }
    if (input.date > today) return "N일마다 반복은 오늘이나 지난 날짜부터 시작할 수 있어요.";
  }
  return null;
}

/** "2026-12-01" → "2026.12.01" */
export function formatDdayDate(key: string): string {
  return key.replaceAll("-", ".");
}
