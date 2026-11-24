import {
  clearCalendarCache,
  defaultCalendarIds,
  getCalendarPermission,
  listSelectableCalendars,
  requestCalendarPermission,
  type CalendarPermission,
  type SelectableCalendar,
} from "@/calendar/device-calendar";
import { getSetting, setSetting } from "@/db/repositories/setting-repo";
import { spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { useSQLiteContext } from "expo-sqlite";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { Alert, Linking, StyleSheet, View } from "react-native";
import { SettingsRow, SettingsSection, SettingsSwitchRow } from "./settings-list";

/**
 * 설정 화면의 '캘린더' 묶음.
 *  - 연동 스위치: 켜면 권한을 묻고, 처음이면 기본 캘린더를 골라 둔다
 *  - 보여 줄 캘린더: 켜져 있고 권한이 있을 때만 체크 목록
 */
export function CalendarSettingsSection() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const [enabled, setEnabled] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [calendars, setCalendars] = useState<SelectableCalendar[]>([]);
  const [permission, setPermission] = useState<CalendarPermission | null>(null);
  const [working, setWorking] = useState(false);

  // 처음 열 때 저장된 설정과 권한 상태를 불러온다
  useEffect(() => {
    let active = true;
    (async () => {
      const on = await getSetting(db, "calendar.enabled");
      const ids = await getSetting(db, "calendar.ids");
      let perm: CalendarPermission | null = null;
      let list: SelectableCalendar[] = [];
      if (on) {
        try {
          perm = await getCalendarPermission();
          if (perm === "granted") list = await listSelectableCalendars();
        } catch (e) {
          console.warn("[캘린더] 불러오기 실패", e);
        }
      }
      if (!active) return;
      setEnabled(on);
      setSelectedIds(ids);
      setPermission(perm);
      setCalendars(list);
    })();
    return () => {
      active = false;
    };
  }, [db]);

  const explainBlocked = () => {
    Alert.alert(
      "캘린더 권한이 필요해요",
      "설정 앱에서 HeysoRoutine 의 캘린더 권한을 허용해 주세요.",
      [
        { text: "닫기", style: "cancel" },
        { text: "설정 열기", onPress: () => Linking.openSettings() },
      ],
    );
  };

  /** 권한을 받고 캘린더 목록을 불러온다. 성공하면 true */
  const grantAndLoad = async (): Promise<boolean> => {
    const perm = await requestCalendarPermission();
    setPermission(perm);
    if (perm !== "granted") {
      if (perm === "blocked") explainBlocked();
      else Alert.alert("캘린더 권한이 없어 일정을 보여 줄 수 없어요.");
      return false;
    }
    const list = await listSelectableCalendars();
    setCalendars(list);
    // 처음 켜는 경우(고른 캘린더가 하나도 없으면) 기본 캘린더를 골라 둔다
    if (selectedIds.length === 0) {
      const ids = defaultCalendarIds(list);
      setSelectedIds(ids);
      await setSetting(db, "calendar.ids", ids);
    }
    clearCalendarCache();
    return true;
  };

  const toggleEnabled = async (next: boolean) => {
    if (working) return;
    setWorking(true);
    try {
      if (next && !(await grantAndLoad())) return; // 권한이 없으면 꺼진 채로 둔다
      setEnabled(next);
      await setSetting(db, "calendar.enabled", next);
      clearCalendarCache();
    } catch (e) {
      Alert.alert("캘린더 설정을 바꾸지 못했어요", String(e));
    } finally {
      setWorking(false);
    }
  };

  const toggleCalendar = async (id: string) => {
    const next = selectedIds.includes(id)
      ? selectedIds.filter((x) => x !== id)
      : [...selectedIds, id];
    setSelectedIds(next);
    clearCalendarCache();
    try {
      await setSetting(db, "calendar.ids", next);
    } catch (e) {
      Alert.alert("저장하지 못했어요", String(e));
    }
  };

  const requestAgain = () => {
    if (permission === "blocked") explainBlocked();
    else void grantAndLoad();
  };

  return (
    <SettingsSection title="캘린더">
      <SettingsSwitchRow
        title="캘린더 일정 보기"
        description="폰에 동기화된 구글 캘린더 일정을 오늘 화면에 함께 보여 줘요."
        value={enabled}
        onValueChange={toggleEnabled}
        disabled={working}
      />

      {/* 켜져 있는데 권한이 사라진 경우 (설정 앱에서 회수 등) */}
      {enabled && permission !== null && permission !== "granted" && (
        <SettingsRow
          title="캘린더 권한 허용하기"
          description="권한이 없어 지금은 일정을 불러올 수 없어요."
          onPress={requestAgain}
        />
      )}

      {enabled &&
        permission === "granted" &&
        calendars.map((c, i) => {
          // 계정이 바뀌는 첫 줄에만 계정 이름을 붙여 묶음처럼 보이게
          const showAccount = i === 0 || calendars[i - 1].accountName !== c.accountName;
          const checked = selectedIds.includes(c.id);
          return (
            <SettingsRow
              key={c.id}
              title={c.title}
              description={showAccount ? c.accountName || "이 기기" : undefined}
              onPress={() => toggleCalendar(c.id)}
              leading={
                <View style={[styles.dot, { backgroundColor: c.color ?? colors.textMuted }]} />
              }
              trailing={
                <SymbolView
                  name={
                    checked
                      ? { ios: "checkmark.circle.fill", android: "check_circle", web: "check_circle" }
                      : {
                          ios: "circle",
                          android: "radio_button_unchecked",
                          web: "radio_button_unchecked",
                        }
                  }
                  tintColor={checked ? colors.primary : colors.border}
                  size={22}
                />
              }
            />
          );
        })}
    </SettingsSection>
  );
}

const styles = StyleSheet.create({
  dot: { width: 10, height: 10, borderRadius: 5, marginRight: spacing.xs },
});
