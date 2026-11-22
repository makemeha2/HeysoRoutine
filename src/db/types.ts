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

/** 짧은계획 상태: 진행중 / 완료 / 후속작업 */
export type PlanStatus = "in_progress" | "done" | "follow_up";

export const PLAN_STATUSES: readonly PlanStatus[] = ["in_progress", "done", "follow_up"];

export const PLAN_STATUS_LABEL: Record<PlanStatus, string> = {
  in_progress: "진행중",
  done: "완료",
  follow_up: "후속작업",
};

export type Plan = {
  id: number;
  category: string; // 비어 있을 수 있음
  title: string; // 할 일 (필수)
  method: string; // 진행 방법
  result: string; // 결과
  status: PlanStatus;
  createdAt: number;
  updatedAt: number;
};

export type PlanInput = Pick<Plan, "category" | "title" | "method" | "result" | "status">;

/* ===== Row 타입 (DB 컬럼 그대로, snake_case) ===== */

export type PlanRow = {
  id: number;
  category: string;
  title: string;
  method: string;
  result: string;
  status: string;
  created_at: number;
  updated_at: number;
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

function toPlanStatus(value: string): PlanStatus {
  return PLAN_STATUSES.find((s) => s === value) ?? "in_progress";
}

export function toPlan(row: PlanRow): Plan {
  return {
    id: row.id,
    category: row.category,
    title: row.title,
    method: row.method,
    result: row.result,
    status: toPlanStatus(row.status),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
