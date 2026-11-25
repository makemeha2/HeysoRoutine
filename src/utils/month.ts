/** 월을 나타내는 키: "YYYY-MM" (예: "2026-11") */
export type MonthKey = string;

const pad2 = (n: number) => String(n).padStart(2, "0");

const parse = (month: MonthKey) => {
  const [y, m] = month.split("-").map(Number);
  return { y, m }; // m: 1~12
};

const build = (y: number, m: number): MonthKey => `${y}-${pad2(m)}`;

/** Date → 그 달의 키 (로컬 시간 기준) */
export function toMonthKey(date: Date): MonthKey {
  return build(date.getFullYear(), date.getMonth() + 1);
}

/** 연·월(1~12)로 키 만들기 */
export function makeMonthKey(year: number, month: number): MonthKey {
  return build(year, month);
}

/** 몇 달 앞/뒤로 이동 (12월 다음은 다음 해 1월) */
export function shiftMonth(month: MonthKey, delta: number): MonthKey {
  const { y, m } = parse(month);
  const index = y * 12 + (m - 1) + delta; // 0년 1월부터 센 달 수
  return build(Math.floor(index / 12), (index % 12) + 1);
}

/**
 * 그 달 일기를 고르는 날짜 범위. DB 의 date("YYYY-MM-DD")와 문자열로 비교한다.
 * start 이상, end 미만.
 */
export function monthRange(month: MonthKey): { start: string; end: string } {
  return { start: `${month}-01`, end: `${shiftMonth(month, 1)}-01` };
}

/** "2026-11" → "2026년 11월" */
export function formatMonthLabel(month: MonthKey): string {
  const { y, m } = parse(month);
  return `${y}년 ${m}월`;
}

/** 키에서 연·월 꺼내기 (선택 창에서 사용) */
export function monthParts(month: MonthKey): { year: number; month: number } {
  const { y, m } = parse(month);
  return { year: y, month: m };
}
