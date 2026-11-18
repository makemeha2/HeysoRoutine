export const lightColors = {
  background: "#F7F5F2", // 따뜻한 미색 배경
  surface: "#FFFFFF", // 카드 배경
  text: "#2F3437",
  textMuted: "#7A8085", // 보조 글자 (시간, 메모)
  border: "#E6E2DC",
  primary: "#5B8A72", // 차분한 세이지 그린
  onPrimary: "#FFFFFF", // primary 위에 올라가는 글자
  danger: "#C0675F",
};

/* typeof lightColors 를 사용한 이유는 lightColors의 요소가 darkColors에서 누락되었을 경우, 바로 오류를 감지할 수 있도록 하기위해 */
export const darkColors: typeof lightColors = {
  background: "#1B1D1F",
  surface: "#25282B",
  text: "#ECEAE6",
  textMuted: "#9BA1A6",
  border: "#34383C",
  primary: "#8FB39A",
  onPrimary: "#1B1D1F",
  danger: "#E08A82",
};

export type ThemeColors = typeof lightColors;

export const ROUTINE_PALETTE = {
  sage: "#8FB39A",
  sky: "#8DB4D3",
  lavender: "#B3A6D4",
  peach: "#E8B79A",
  sand: "#D9C59A",
  rose: "#D9A5B3",
  slate: "#9AA5B1",
} as const;

export type RoutineColorKey = keyof typeof ROUTINE_PALETTE;
export const DEFAULT_ROUTINE_COLOR: RoutineColorKey = "sage";
