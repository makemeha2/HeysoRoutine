import { DEFAULT_ROUTINE_COLOR } from "@/theme/colors";
import { toPlan, toRoutineItem, type PlanRow, type RoutineItemRow } from "../types";

describe("toRoutineItem (DB 행 → 앱 형식)", () => {
  const row: RoutineItemRow = {
    id: 1,
    routine_id: 2,
    title: "스트레칭",
    start_minute: 420,
    duration_min: 15,
    memo: "",
    color: "sage",
    alarm_enabled: 1,
    pre_alarm_min: 5,
  };

  test("이름을 camelCase 로 바꾸고 0/1 을 boolean 으로", () => {
    expect(toRoutineItem(row)).toEqual({
      id: 1,
      routineId: 2,
      title: "스트레칭",
      startMinute: 420,
      durationMin: 15,
      memo: "",
      color: "sage",
      alarmEnabled: true,
      preAlarmMin: 5,
    });
    expect(toRoutineItem({ ...row, alarm_enabled: 0 }).alarmEnabled).toBe(false);
  });

  test("모르는 색은 기본색으로", () => {
    expect(toRoutineItem({ ...row, color: "neon" }).color).toBe(DEFAULT_ROUTINE_COLOR);
    // 객체에 원래 있는 속성 이름("toString")도 색으로 받아들이지 않는다
    expect(toRoutineItem({ ...row, color: "toString" }).color).toBe(DEFAULT_ROUTINE_COLOR);
  });

  test("허용되지 않은 미리 알림 값은 0(정각)으로", () => {
    expect(toRoutineItem({ ...row, pre_alarm_min: 7 }).preAlarmMin).toBe(0);
  });
});

describe("toPlan", () => {
  const row: PlanRow = {
    id: 1,
    category: "학습",
    title: "플러그인 정리",
    method: "",
    result: "",
    status: "done",
    created_at: 100,
    updated_at: 200,
  };

  test("알려진 상태는 그대로", () => {
    expect(toPlan(row)).toMatchObject({ status: "done", createdAt: 100, updatedAt: 200 });
  });

  test("모르는 상태는 '진행중' 으로", () => {
    expect(toPlan({ ...row, status: "archived" }).status).toBe("in_progress");
  });
});
