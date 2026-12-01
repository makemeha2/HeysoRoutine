/**
 * 디데이 아이콘 세트. DB 에는 이모지 대신 "키"를 저장한다.
 * (이모지를 바꾸거나 나중에 그림 아이콘으로 바꿔도 저장된 데이터는 그대로 쓸 수 있게)
 */
export const DDAY_ICONS = {
  cake: "🎂",
  ring: "💍",
  heart: "💕",
  grad: "🎓",
  candle: "🕯️",
  plane: "✈️",
  baby: "👶",
  home: "🏠",
  work: "💼",
  party: "🎉",
  hospital: "🏥",
  star: "⭐",
} as const;

export type DdayIconKey = keyof typeof DDAY_ICONS;
export const DEFAULT_DDAY_ICON: DdayIconKey = "star";

export function isDdayIconKey(value: string): value is DdayIconKey {
  return Object.hasOwn(DDAY_ICONS, value);
}
