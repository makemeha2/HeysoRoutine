/* 간격은 4의 배수로만 사용하는 것이 일반적인 규칙이다. */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;
export const radius = { sm: 6, md: 12, lg: 16, full: 999 } as const;
export const fontSize = {
  caption: 12,
  body: 15,
  subtitle: 17,
  title: 22,
} as const;
