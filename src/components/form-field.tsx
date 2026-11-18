import { spacing } from "@/theme/tokens";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { ThemedText } from "./themed-text";

type Props = { label: string; hint?: string; children: ReactNode };

/** 폼의 한 칸: 위에 라벨, 아래에 입력 요소, 필요하면 안내 문구 */
export function FormField({ label, hint, children }: Props) {
  return (
    <View style={styles.field}>
      <ThemedText variant="caption" muted>
        {label}
      </ThemedText>
      {children}
      {hint ? (
        <ThemedText variant="caption" muted>
          {hint}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
});
