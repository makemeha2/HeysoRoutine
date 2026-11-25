import { GOAL_MAX_LENGTH, normalizeGoal } from "../goal";

describe("normalizeGoal", () => {
  test("앞뒤 공백 제거", () => {
    expect(normalizeGoal("  플러그인 정리  ")).toBe("플러그인 정리");
  });

  test("줄바꿈은 띄어쓰기 하나로", () => {
    expect(normalizeGoal("검색하고\n  정리하기")).toBe("검색하고 정리하기");
  });

  test("공백만 있으면 빈 문자열 (= 목표 없음)", () => {
    expect(normalizeGoal("   \n ")).toBe("");
  });

  test(`최대 ${GOAL_MAX_LENGTH}자로 자른다`, () => {
    expect(normalizeGoal("가".repeat(100))).toHaveLength(GOAL_MAX_LENGTH);
  });
});
