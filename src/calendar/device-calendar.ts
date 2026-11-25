import * as Calendar from "expo-calendar";
import { fromDateKey } from "@/utils/date";
import { allDayCovers, DAY_MINUTES, minuteInDay } from "./event-time";

export { defaultCalendarIds } from "./event-time";

/** 설정 화면의 캘린더 선택 목록 한 줄 */
export type SelectableCalendar = {
  id: string;
  title: string;
  color: string | null;
  accountName: string;
  isPrimary: boolean;
};

/** 오늘 화면에 보여 줄 일정 하나 (시각은 그날 0시 기준 "분") */
export type TodayCalendarEvent = {
  id: string; // 반복 일정은 같은 id 가 여러 번 나올 수 있어 시작 시각을 붙여 고유하게 만든다
  eventId: string; // 캘린더 앱으로 열 때 쓰는 원래 일정 ID
  title: string;
  color: string | null;
  allDay: boolean;
  startMinute: number; // 0 ~ 1440 (어제 시작했으면 0)
  endMinute: number; // 0 ~ 1440 (내일 끝나면 1440)
  location: string | null;
  notes: string | null;
};

/** 권한 상태: granted(허용) / ask(물어볼 수 있음) / blocked(설정 앱에서만 바꿀 수 있음) */
export type CalendarPermission = "granted" | "ask" | "blocked";

export async function getCalendarPermission(): Promise<CalendarPermission> {
  const res = await Calendar.getCalendarPermissions();
  if (res.granted) return "granted";
  return res.canAskAgain ? "ask" : "blocked";
}

export async function requestCalendarPermission(): Promise<CalendarPermission> {
  const res = await Calendar.requestCalendarPermissions();
  if (res.granted) return "granted";
  return res.canAskAgain ? "ask" : "blocked";
}

/** 고를 수 있는 캘린더 목록 (계정 이름 → 기본 캘린더 → 이름 순) */
export async function listSelectableCalendars(): Promise<SelectableCalendar[]> {
  const calendars = await Calendar.getCalendars();
  return calendars
    .filter((c) => c.isVisible !== false)
    .map((c) => ({
      id: c.id,
      title: c.title ?? "",
      color: c.color ?? null,
      accountName: c.source?.name ?? "",
      isPrimary: c.isPrimary === true,
    }))
    .sort(
      (a, b) =>
        a.accountName.localeCompare(b.accountName) ||
        Number(b.isPrimary) - Number(a.isPrimary) ||
        a.title.localeCompare(b.title),
    );
}

// ── 캐시 ────────────────────────────────────────────────
// 기기 안의 캘린더를 읽는 것이라 비용은 작지만, 화면에 들어올 때마다 읽을 필요는 없다.
// "날짜 + 캘린더 목록" 이 같으면 저장해 둔 결과를 쓰고, 새로고침이면 무시한다.
let cache: { key: string; events: TodayCalendarEvent[] } | null = null;

/** 설정을 바꿨거나 백업을 불러왔을 때 호출 */
export function clearCalendarCache() {
  cache = null;
}

/**
 * 그날(dateKey)의 일정을 읽는다.
 * @param calendarIds 설정에 저장된 캘린더 ID. 지금 기기에 없는 ID 는 무시한다
 * @param force true 면 캐시를 무시하고 다시 읽는다 (당겨서 새로고침)
 */
export async function loadDayEvents(
  dateKey: string,
  calendarIds: string[],
  force = false,
): Promise<TodayCalendarEvent[]> {
  const key = `${dateKey}|${[...calendarIds].sort().join(",")}`;
  if (!force && cache?.key === key) return cache.events;

  // 다른 폰 백업을 불러온 경우 등 → 지금 기기에 있는 캘린더만 남긴다
  const all = await Calendar.getCalendars();
  const colorById = new Map(all.map((c) => [c.id, c.color ?? null]));
  const ids = calendarIds.filter((id) => colorById.has(id));

  let events: TodayCalendarEvent[] = [];
  if (ids.length > 0) {
    const dayStart = fromDateKey(dateKey);
    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayEnd.getDate() + 1);

    const raw = await Calendar.listEvents(ids, dayStart, dayEnd);
    events = raw
      .filter((e) => e.status !== Calendar.EventStatus.CANCELED)
      .map((e) => {
        const start = new Date(e.startDate); // ISO 문자열이든 Date 든 처리
        const end = new Date(e.endDate);
        return { e, start, end };
      })
      .filter(({ e, start, end }) =>
        e.allDay ? allDayCovers(start, end, dateKey) : end > dayStart && start < dayEnd,
      )
      .map(({ e, start, end }) => ({
        id: `${e.id}@${start.getTime()}`,
        eventId: e.id,
        title: e.title || "(제목 없음)",
        color: colorById.get(e.calendarId) ?? null,
        allDay: e.allDay,
        startMinute: e.allDay ? 0 : minuteInDay(start, dayStart),
        endMinute: e.allDay ? DAY_MINUTES : minuteInDay(end, dayStart),
        location: e.location || null,
        notes: e.notes || null,
      }));
  }

  cache = { key, events };
  return events;
}

/** 캘린더 앱으로 열기 결과 */
export type OpenEventResult = "opened" | "noApp" | "notFound";

/**
 * 폰에 설치된 캘린더 앱(구글 캘린더, 삼성 캘린더 등)으로 일정을 연다.
 *  - notFound: 불러온 뒤 일정이 지워졌거나 권한이 없어 일정을 찾지 못함
 *  - noApp: 일정은 있지만 열 수 있는 캘린더 앱이 없음
 */
export async function openEventInCalendarApp(eventId: string): Promise<OpenEventResult> {
  let event: Awaited<ReturnType<typeof Calendar.ExpoCalendarEvent.get>>;
  try {
    event = await Calendar.ExpoCalendarEvent.get(eventId);
    if (!event) return "notFound";
  } catch (e) {
    console.warn("[캘린더] 일정을 찾지 못함", e);
    return "notFound";
  }
  try {
    await event.openInCalendar();
    return "opened";
  } catch (e) {
    console.warn("[캘린더] 캘린더 앱으로 열지 못함", e);
    return "noApp";
  }
}
