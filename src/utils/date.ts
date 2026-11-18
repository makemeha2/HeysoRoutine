const pad2 = (n: number) => String(n).padStart(2, "0");

/** 로컬 시간 기준 "YYYY-MM-DD" (toISOString은 UTC라 쓰지 않음) */
export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/** 450 → "07:30" */
export function minuteToLabel(min: number): string {
  return `${pad2(Math.floor(min / 60))}:${pad2(min % 60)}`;
}

/** "07:30" → 450 */
export function labelToMinute(label: string): number {
  const [h, m] = label.split(":").map(Number);
  return h * 60 + m;
}
