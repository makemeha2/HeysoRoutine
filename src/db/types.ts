import {
  DEFAULT_DDAY_ICON,
  isDdayIconKey,
  type DdayIconKey,
} from "@/dday/dday-icons";
import {
  DEFAULT_ROUTINE_COLOR,
  ROUTINE_PALETTE,
  type RoutineColorKey,
} from "@/theme/colors";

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

/** ToDo 그룹 하나와 그 안의 할 일 */
export type TodoGroup = {
  id: number;
  name: string;
  createdAt: number;
};

export type Todo = {
  id: number;
  groupId: number;
  title: string;
  done: boolean;
  createdAt: number;
  doneAt: number | null;
};

/** 디데이 (요구사항 6장) */
export type CalendarType = "solar" | "lunar";
export type RepeatType = "yearly" | "interval" | "none";
export type DisplayMode = "dday" | "date";

export type Dday = {
  id: number;
  title: string;
  calendarType: CalendarType;
  date: string; // "YYYY-MM-DD" (양력·음력 공통)
  repeatType: RepeatType; // 음력은 항상 "none"
  intervalDays: number | null; // N일마다일 때만 5~9999
  countFromOne: boolean; // 당일을 1일로 세기
  displayMode: DisplayMode;
  color: RoutineColorKey;
  icon: DdayIconKey;
  pinned: boolean; // 음력은 항상 false
  createdAt: number;
  updatedAt: number;
};

export type DdayInput = Omit<Dday, "id" | "createdAt" | "updatedAt">;

/* ===== Row 타입 (DB 컬럼 그대로, snake_case) ===== */

export type DdayRow = {
  id: number;
  title: string;
  calendar_type: string;
  date: string;
  repeat_type: string;
  interval_days: number | null;
  count_from_one: number; // 0 | 1
  display_mode: string;
  color: string;
  icon: string;
  pinned: number; // 0 | 1
  created_at: number;
  updated_at: number;
};

export type TodoGroupRow = {
  id: number;
  name: string;
  created_at: number;
};

export type TodoRow = {
  id: number;
  group_id: number;
  title: string;
  done: number; // 0 | 1
  created_at: number;
  done_at: number | null;
};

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

/** DB 의 문자열이 팔레트에 있는 키인지 확인 (타입 가드) */
function isRoutineColorKey(value: string): value is RoutineColorKey {
  // `in` 은 "toString" 같은 상속 속성도 true 라서 hasOwn 사용
  return Object.hasOwn(ROUTINE_PALETTE, value);
}

const PRE_ALARM_VALUES: readonly PreAlarmMin[] = [0, 5, 15];
function toPreAlarmMin(value: number): PreAlarmMin {
  return PRE_ALARM_VALUES.find((v) => v === value) ?? 0;
}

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
    // `as` 강제 변환 대신 검사 후 변환 → 모르는 값이면 기본색
    color: isRoutineColorKey(row.color) ? row.color : DEFAULT_ROUTINE_COLOR,
    alarmEnabled: row.alarm_enabled === 1,
    preAlarmMin: toPreAlarmMin(row.pre_alarm_min),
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

export function toDday(row: DdayRow): Dday {
  const calendarType: CalendarType = row.calendar_type === "lunar" ? "lunar" : "solar";
  const repeatType: RepeatType =
    calendarType === "solar" && (row.repeat_type === "yearly" || row.repeat_type === "interval")
      ? row.repeat_type
      : "none";
  return {
    id: row.id,
    title: row.title,
    calendarType,
    date: row.date,
    repeatType,
    intervalDays: repeatType === "interval" ? row.interval_days : null,
    countFromOne: row.count_from_one === 1,
    displayMode: row.display_mode === "date" ? "date" : "dday",
    color: isRoutineColorKey(row.color) ? row.color : DEFAULT_ROUTINE_COLOR,
    icon: isDdayIconKey(row.icon) ? row.icon : DEFAULT_DDAY_ICON,
    pinned: calendarType === "solar" && row.pinned === 1, // DD-5: 음력은 핀 없음
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toTodoGroup(row: TodoGroupRow): TodoGroup {
  return { id: row.id, name: row.name, createdAt: row.created_at };
}

export function toTodo(row: TodoRow): Todo {
  return {
    id: row.id,
    groupId: row.group_id,
    title: row.title,
    done: row.done === 1,
    createdAt: row.created_at,
    doneAt: row.done_at,
  };
}
