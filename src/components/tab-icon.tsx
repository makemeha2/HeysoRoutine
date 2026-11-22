import { SymbolView, type AndroidSymbol, type SFSymbol } from "expo-symbols";
import type { ColorValue } from "react-native";

type Props = {
  ios: SFSymbol; // iOS: SF Symbols 이름
  android: AndroidSymbol; // Android·웹: Material Symbols 이름
  color: ColorValue;
  size: number;
};

/** 탭 바 아이콘. 탭이 넘겨주는 색(활성/비활성)과 크기를 그대로 쓴다 */
export function TabIcon({ ios, android, color, size }: Props) {
  return (
    <SymbolView name={{ ios, android, web: android }} tintColor={color} size={size} />
  );
}
