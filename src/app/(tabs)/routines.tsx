import { Screen } from "@/components/screen";
import { ThemedText } from "@/components/themed-text";
import { ROUTINE_PALETTE } from "@/theme/colors";
import { radius, spacing } from "@/theme/tokens";
import { StyleSheet, View } from "react-native";

export default function RoutinesScreen() {
  return (
    <Screen>
      <ThemedText variant="title">루틴 목록</ThemedText>
      <ThemedText variant="caption" muted style={styles.sectionLabel}>
        색상 팔레트 미리보기
      </ThemedText>

      <View style={styles.palette}>
        {Object.entries(ROUTINE_PALETTE).map(([name, color]) => (
          <View key={name} style={styles.swatch}>
            <View style={[styles.dot, { backgroundColor: color }]} />
            <ThemedText variant="caption" muted>
              {name}
            </ThemedText>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionLabel: {
    marginTop: spacing.xl,
    marginBottom: spacing.md,
  },
  palette: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
  },
  swatch: {
    alignItems: "center",
    gap: spacing.xs,
  },
  dot: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
  },
});
