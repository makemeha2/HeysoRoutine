/** "지금 목표" 최대 글자 수 */
export const GOAL_MAX_LENGTH = 80;

/** 입력한 목표를 저장할 형태로: 줄바꿈은 띄어쓰기로, 앞뒤 공백 제거, 최대 글자 수로 자르기 */
export function normalizeGoal(input: string): string {
  return input.replace(/\s*\n\s*/g, " ").trim().slice(0, GOAL_MAX_LENGTH);
}
