import { Tabs } from "expo-router";

export default function TabLayout() {
  return (
    <Tabs>
      <Tabs.Screen name="index" options={{ title: "오늘" }} />
      <Tabs.Screen name="routines" options={{ title: "루틴" }} />
      <Tabs.Screen name="diary" options={{ title: "일기" }} />
    </Tabs>
  );
}
