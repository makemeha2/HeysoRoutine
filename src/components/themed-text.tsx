import { fontSize } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { StyleSheet, Text, type TextProps } from "react-native";

type Variant = "title" | "subtitle" | "body" | "caption";

type Props = TextProps & { variant?: Variant; muted?: boolean };

export function ThemedText({
  variant = "body",
  muted = false,
  style,
  ...rest
}: Props) {
  const { colors } = useTheme();
  return (
    <Text
      style={[
        styles[variant],
        { color: muted ? colors.textMuted : colors.text },
        style, // 바깥에서 넘긴 스타일이 마지막 → 덮어쓰기 가능
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.title, fontWeight: "600" },
  subtitle: { fontSize: fontSize.subtitle, fontWeight: "500" },
  body: { fontSize: fontSize.body },
  caption: { fontSize: fontSize.caption },
});
