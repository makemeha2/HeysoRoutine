import { spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

type Props = { children: ReactNode };

export function Screen({ children }: Props) {
  const { colors } = useTheme();
  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: spacing.lg,
  },
});
