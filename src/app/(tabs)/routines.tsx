import { AppButton } from "@/components/app-button";
import { Screen } from "@/components/screen";
import { ThemedText } from "@/components/themed-text";
import { createItem, listItems } from "@/db/repositories/item-repo";
import { createRoutine, listRoutines } from "@/db/repositories/routine-repo";
import { ROUTINE_PALETTE } from "@/theme/colors";
import { radius, spacing } from "@/theme/tokens";
import { useSQLiteContext } from "expo-sqlite";
import { StyleSheet, View } from "react-native";

export default function RoutinesScreen() {
  // ...
  const db = useSQLiteContext();

  async function runTest() {
    const id = await createRoutine(db, "평일 루틴", [1, 2, 3, 4, 5]);
    await createItem(db, {
      routineId: id,
      title: "기상",
      startMinute: 420,
      durationMin: 10,
      memo: "",
      color: "sage",
      alarmEnabled: true,
      preAlarmMin: 0,
    });
    console.log(JSON.stringify(await listRoutines(db), null, 2));
    console.log(await listItems(db, id));
  }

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

        <AppButton title="테스트" onPress={() => runTest()} />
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
