const pad2 = (n: number) => String(n).padStart(2, "0");

/** 로컬 시간 기준 "YYYY-MM-DD" (toISOString은 UTC라 쓰지 않음) */
export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/**
 * "YYYY-MM-DD" → 그날 0시(로컬)의 Date. toDateKey 의 반대.
 * new Date("2026-11-21") 은 UTC 0시로 해석되어 날짜가 하루 밀릴 수 있으므로 직접 나눠서 만든다.
 */
export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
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

/** 2026-11-19 → "11월 19일 목요일" */
export function formatDateLabel(date: Date): string {
  return `${date.getMonth() + 1}월 ${date.getDate()}일 ${DAY_LABELS[date.getDay()]}요일`;
}

/**
 * 일기를 고친 시각 표시용 (epoch ms → 문구).
 *  - 오늘 고쳤으면 "14:30 수정"
 *  - 다른 날 고쳤으면 "11/20 14:30 수정" (일기 날짜와 고친 날이 다를 수 있어서)
 */
export function formatEditedAt(ms: number): string {
  return `${formatShortDateTime(ms)} 수정`;
}

/** epoch ms → 오늘이면 "14:30", 다른 날이면 "11/20 14:30" */
export function formatShortDateTime(ms: number): string {
  const d = new Date(ms);
  const time = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  const sameDay = toDateKey(d) === toDateKey(new Date());
  return sameDay ? time : `${d.getMonth() + 1}/${d.getDate()} ${time}`;
}

/** 일기 목록 묶음 제목: 올해면 "11월 21일 토요일", 다른 해면 "2025년 11월 21일 금요일" */
export function formatDiaryDate(key: string): string {
  const date = fromDateKey(key);
  const label = formatDateLabel(date);
  return date.getFullYear() === new Date().getFullYear()
    ? label
    : `${date.getFullYear()}년 ${label}`;
}

/**
 * 알림의 주간 반복 시각 계산.
 *  - 우리 DB: 0=일 ~ 6=토  /  expo-notifications: 1=일 ~ 7=토  → +1
 *  - minute 이 음수면(예: 00:05 시작의 15분 전 = -10) "전날" 23:50 으로 넘긴다
 */
export function toWeeklyTime(dayOfWeek: number, minute: number) {
  let day = dayOfWeek;
  let m = minute;
  if (m < 0) {
    m += 1440;
    day = (day + 6) % 7; // 하루 전 요일 (일요일의 전날 = 토요일)
  }
  return { weekday: day + 1, hour: Math.floor(m / 60), minute: m % 60 };
}

/** 지금 진행 중인 항목인가? (자정을 넘는 항목은 오늘 24:00 까지만 진행 중으로 본다 — 요구사항 5장) */
export function isInProgress(
  startMinute: number,
  durationMin: number,
  nowMinute: number,
): boolean {
  const end = Math.min(startMinute + durationMin, 1440);
  return nowMinute >= startMinute && nowMinute < end;
}
