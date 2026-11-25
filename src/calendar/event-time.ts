/**
 * 캘린더 일정 시간 계산 (순수 함수). expo-calendar 없이 단위 테스트할 수 있게 따로 둔다.
 */
import type { SelectableCalendar } from "./device-calendar";

export const DAY_MINUTES = 24 * 60;

/** 처음 연동을 켤 때 기본으로 고를 캘린더: 계정별 기본 캘린더, 없으면 전부 */
export function defaultCalendarIds(calendars: SelectableCalendar[]): string[] {
  const primary = calendars.filter((c) => c.isPrimary).map((c) => c.id);
  return primary.length > 0 ? primary : calendars.map((c) => c.id);
}

/** Date 를 그날 0시 기준 분으로 (그날 범위 밖이면 0 / 1440 으로 자른다) */
export function minuteInDay(date: Date, dayStart: Date): number {
  const diff = Math.round((date.getTime() - dayStart.getTime()) / 60000);
  return Math.min(DAY_MINUTES, Math.max(0, diff));
}

/**
 * 종일 일정이 이 날짜에 해당하는지.
 * Android 는 종일 일정을 "UTC 자정 ~ 다음 UTC 자정" 으로 저장하므로,
 * 현지 시각으로 보면 이틀에 걸쳐 보인다(한국이면 09:00~다음날 09:00). 그래서 UTC 날짜로 판단한다.
 */
export function allDayCovers(start: Date, end: Date, dateKey: string): boolean {
  const utcKey = (d: Date) => d.toISOString().slice(0, 10); // "YYYY-MM-DD"
  return utcKey(start) <= dateKey && dateKey < utcKey(end);
}
