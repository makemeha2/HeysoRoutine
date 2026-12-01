import { DatabaseProvider } from "@/db/database-provider";
import { NotificationBootstrap } from "@/notifications/notification-bootstrap";
import { useTheme } from "@/theme/use-theme";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";

/** 모달로 바로 들어와도(딥링크 등) 그 아래에 탭 화면이 깔리도록 */
export const unstable_settings = { anchor: "(tabs)" };

export default function RootLayout() {
  const { colors, isDark } = useTheme();
  const base = isDark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
    },
  };

  return (
    <ThemeProvider value={navTheme}>
      <DatabaseProvider>
        {/* 화면 없이 알림 준비만 (채널·권한·재예약·알림 탭 처리) */}
        <NotificationBootstrap />
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          {/* 모달은 탭 "위"에 떠야 하므로 루트 Stack 에 둔다 */}
          <Stack.Screen name="routine-form" options={{ presentation: "modal" }} />
          <Stack.Screen name="item-form" options={{ presentation: "modal" }} />
          <Stack.Screen name="diary-form" options={{ presentation: "modal" }} />
          {/* 설정은 모달이 아니라 일반 화면으로 쌓는다 (뒤로 가기로 돌아옴) */}
          <Stack.Screen name="settings" options={{ title: "설정" }} />
          <Stack.Screen name="todo-group-form" options={{ presentation: "modal" }} />
          <Stack.Screen name="dday-form" options={{ presentation: "modal" }} />
        </Stack>
      </DatabaseProvider>
    </ThemeProvider>
  );
}
