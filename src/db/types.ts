import type { RoutineColorKey } from "@/theme/colors";

export type RoutineItem = {
  id: number;
  routineId: number;
  title: string;
  startMinute: number;
  durationMin: number;
  memo: string;
  color: RoutineColorKey;
  alarmEnabled: boolean; // DB에선 0/1 → 여기선 boolean
  preAlarmMin: 0 | 5 | 15;
};

// 새로 만들 때는 id가 아직 없으므로 제외
export type RoutineItemInput = Omit<RoutineItem, "id">;

export type PreAlarmMin = RoutineItem["preAlarmMin"];

export type Routine = {
  id: number;
  name: string;
  createdAt: number; // epoch ms
  days: number[]; // 0=일 ~ 6=토
};

export type RoutineInput = Pick<Routine, "name" | "days">;

export type ItemCompletion = {
  itemId: number;
  date: string; // "YYYY-MM-DD"
  completedAt: number;
};

export type DiaryEntry = {
  id: number;
  date: string; // "YYYY-MM-DD"
  title: string;
  content: string;
  createdAt: number;
  updatedAt: number;
};

export type DiaryEntryInput = Pick<DiaryEntry, "date" | "title" | "content">;

/* ===== Row 타입 (DB 컬럼 그대로, snake_case) ===== */

export type RoutineRow = {
  id: number;
  name: string;
  created_at: number;
};

export type RoutineItemRow = {
  id: number;
  routine_id: number;
  title: string;
  start_minute: number;
  duration_min: number;
  memo: string;
  color: string;
  alarm_enabled: number; // 0 | 1
  pre_alarm_min: number;
};

export type ItemCompletionRow = {
  item_id: number;
  date: string;
  completed_at: number;
};

export type DiaryEntryRow = {
  id: number;
  date: string;
  title: string;
  content: string;
  created_at: number;
  updated_at: number;
};

/* ===== 변환 함수 (Row → 도메인) ===== */

export function toRoutine(row: RoutineRow, days: number[]): Routine {
  return { id: row.id, name: row.name, createdAt: row.created_at, days };
}

export function toRoutineItem(row: RoutineItemRow): RoutineItem {
  return {
    id: row.id,
    routineId: row.routine_id,
    title: row.title,
    startMinute: row.start_minute,
    durationMin: row.duration_min,
    memo: row.memo,
    color: row.color as RoutineColorKey,
    alarmEnabled: row.alarm_enabled === 1,
    preAlarmMin: row.pre_alarm_min as PreAlarmMin,
  };
}

export function toItemCompletion(row: ItemCompletionRow): ItemCompletion {
  return { itemId: row.item_id, date: row.date, completedAt: row.completed_at };
}

export function toDiaryEntry(row: DiaryEntryRow): DiaryEntry {
  return {
    id: row.id,
    date: row.date,
    title: row.title,
    content: row.content,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
