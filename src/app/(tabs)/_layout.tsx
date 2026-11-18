import { useTheme } from "@/theme/use-theme";
import { Tabs } from "expo-router";

export default function TabLayout() {
  const { colors } = useTheme();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "오늘" }} />
      <Tabs.Screen name="routines" options={{ title: "루틴" }} />
      <Tabs.Screen name="diary" options={{ title: "일기" }} />
    </Tabs>
  );
}
