import { SettingsButton } from "@/components/settings-button";
import { TabIcon } from "@/components/tab-icon";
import { useDdayBadge } from "@/hooks/use-dday-badge";
import { useTheme } from "@/theme/use-theme";
import { Tabs } from "expo-router";

export default function TabLayout() {
  const { colors } = useTheme();
  const showDdayBadge = useDdayBadge();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        sceneStyle: { backgroundColor: colors.background },
        // 모든 탭 헤더 오른쪽에 설정 버튼 (루틴 탭은 안쪽 Stack 헤더에 따로 둔다)
        headerRight: () => <SettingsButton />,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "오늘",
          tabBarIcon: ({ color, size }) => (
            <TabIcon ios="sun.max" android="today" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="routines"
        // 루틴 탭은 안쪽 Stack 이 자기 헤더를 그리므로 탭 헤더는 숨긴다 (헤더 2개 방지)
        options={{
          title: "루틴",
          headerShown: false,
          tabBarIcon: ({ color, size }) => (
            <TabIcon ios="list.bullet" android="checklist" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="diary"
        options={{
          title: "일기",
          tabBarIcon: ({ color, size }) => (
            <TabIcon ios="book" android="menu_book" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="todo"
        options={{
          title: "ToDo",
          tabBarIcon: ({ color, size }) => (
            <TabIcon ios="checkmark.square" android="check_box" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="dday"
        options={{
          title: "디데이",
          // DD-11: 오늘이 D-day 인 항목이 있으면 "!" (없으면 undefined → 뱃지 없음)
          tabBarBadge: showDdayBadge ? "!" : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.danger, color: colors.onPrimary },
          tabBarIcon: ({ color, size }) => (
            <TabIcon ios="calendar" android="event" color={color} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}
