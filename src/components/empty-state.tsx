import { spacing } from "@/theme/tokens";
import { StyleSheet, View } from "react-native";
import { AppButton } from "./app-button";
import { ThemedText } from "./themed-text";

type Props = {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
};

export function EmptyState({ message, actionLabel, onAction }: Props) {
  return (
    <View style={styles.container}>
      <ThemedText muted style={styles.message}>
        {message}
      </ThemedText>
      {actionLabel && onAction && (
        <AppButton title={actionLabel} onPress={onAction} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.lg,
  },
  message: {
    textAlign: "center",
  },
});
