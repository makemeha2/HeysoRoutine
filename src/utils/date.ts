const pad2 = (n: number) => String(n).padStart(2, "0");

/** 로컬 시간 기준 "YYYY-MM-DD" (toISOString은 UTC라 쓰지 않음) */
export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/** 450 → "07:30" (1440 이상이면 다음날 시각으로 돌려서 표시) */
export function minuteToLabel(min: number): string {
  const m = ((min % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
}

/** "07:30" → 450. 형식이 틀리면 null */
export function labelToMinute(label: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(label.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h > 23 || m > 59) return null;
  return h * 60 + m;
}

/** 시간 선택기용: 450 → 오늘 07:30 의 Date */
export function minuteToDate(min: number): Date {
  const d = new Date();
  d.setHours(Math.floor(min / 60), min % 60, 0, 0);
  return d;
}

/** 시간 선택기용: Date → 자정부터 몇 분째인지 */
export function dateToMinute(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

/** 0=일 ~ 6=토 (JS Date.getDay() 와 같은 기준) */
export const DAY_LABELS = ["일", "월", "화", "수", "목", "금", "토"] as const;

/** 화면 표시 순서: 월요일부터 */
export const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

/** [1,2,3,4,5] → "평일", [] → "요일 없음", [1,3] → "월 수" */
export function formatDays(days: number[]): string {
  const set = new Set(days);
  if (set.size === 0) return "요일 없음";
  if (set.size === 7) return "매일";
  if (set.size === 5 && [1, 2, 3, 4, 5].every((d) => set.has(d))) return "평일";
  if (set.size === 2 && set.has(0) && set.has(6)) return "주말";
  return DAY_ORDER.filter((d) => set.has(d))
    .map((d) => DAY_LABELS[d])
    .join(" ");
}
