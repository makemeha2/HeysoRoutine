import { fontSize, radius, spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { StyleSheet, TextInput, type TextInputProps } from "react-native";

/** 테마 색이 적용된 TextInput. 원래 TextInput 의 props 를 모두 받는다 */
export function TextField({ style, multiline, ...rest }: TextInputProps) {
  const { colors } = useTheme();

  return (
    <TextInput
      placeholderTextColor={colors.textMuted}
      multiline={multiline}
      // Android 의 여러 줄 입력은 기본이 가운데 정렬이라 위쪽부터 쓰도록 지정
      textAlignVertical={multiline ? "top" : "center"}
      style={[
        styles.input,
        multiline && styles.multiline,
        {
          color: colors.text,
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  input: {
    fontSize: fontSize.body,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  multiline: { minHeight: 96 },
});
