import { SettingsButton } from "@/components/settings-button";
import { Stack } from "expo-router";

/**
 * 다른 탭(예: 오늘 탭)에서 곧바로 상세 화면으로 들어와도
 * 그 아래에 목록(index)이 깔리도록 → 뒤로 가기를 누르면 목록이 나온다.
 */
export const unstable_settings = { anchor: "index" };

/**
 * 루틴 탭 안의 Stack.
 * 목록(index) → 상세([id]) 로 "쌓이며" 이동하고, 뒤로 가기로 돌아온다.
 * 탭 바는 그대로 보인다 (Stack 이 탭 "안에" 있으므로).
 */
export default function RoutinesLayout() {
  return (
    <Stack>
      <Stack.Screen
        name="index"
        options={{ title: "루틴", headerRight: () => <SettingsButton /> }}
      />
      <Stack.Screen name="[id]" options={{ title: "" }} />
    </Stack>
  );
}
