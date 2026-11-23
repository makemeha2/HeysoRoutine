import { spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Pressable, StyleSheet } from "react-native";

/** 헤더 오른쪽 ⚙️ 버튼: 설정 화면으로 이동 */
export function SettingsButton() {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => router.push("/settings")}
      accessibilityRole="button"
      accessibilityLabel="설정"
      hitSlop={8}
      style={({ pressed }) => [styles.button, { opacity: pressed ? 0.5 : 1 }]}
    >
      <SymbolView
        name={{ ios: "gearshape", android: "settings", web: "settings" }}
        tintColor={colors.textMuted}
        size={22}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { paddingHorizontal: spacing.md },
});
