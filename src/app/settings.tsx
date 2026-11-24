import { clearCalendarCache } from "@/calendar/device-calendar";
import { CalendarSettingsSection } from "@/components/calendar-settings-section";
import { SettingsRow, SettingsSection } from "@/components/settings-list";
import {
  BackupError,
  exportBackup,
  pickBackupFile,
  isBackupError,
  isRestoreFailedError,
  restoreBackup,
} from "@/db/backup";
import { spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { router, Stack } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useRef, useState } from "react";
import { Alert, ScrollView, StyleSheet } from "react-native";

type Busy = "backup" | "restore" | null;

/**
 * 설정 화면. 묶음(Section) 단위로 항목을 쌓는다.
 * 지금은 "데이터" 묶음뿐이고, 언어 선택·유료 구매 등은 새 묶음으로 추가하면 된다.
 */
export default function SettingsScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  // 처리 중에는 다른 항목을 누를 수 없게 (두 번 실행 방지)
  const [busy, setBusy] = useState<Busy>(null);
  // state 는 다음 렌더에야 바뀌므로, 같은 순간 두 번 눌러도 막히도록 ref 로 한 번 더 잠근다
  const lockRef = useRef(false);
  const start = (kind: Exclude<Busy, null>) => {
    if (lockRef.current) return false;
    lockRef.current = true;
    setBusy(kind);
    return true;
  };
  const finish = () => {
    lockRef.current = false;
    setBusy(null);
  };

  const handleBackup = async () => {
    if (!start("backup")) return;
    try {
      const name = await exportBackup(db);
      if (name) Alert.alert("백업했어요", `고른 폴더에 '${name}' 파일로 저장했어요.`);
    } catch (e) {
      Alert.alert("백업하지 못했어요", String(e));
    } finally {
      finish();
    }
  };

  const runRestore = async () => {
    try {
      let bytes: Uint8Array | null;
      try {
        bytes = await pickBackupFile();
      } catch {
        throw new BackupError("파일을 읽지 못했어요.");
      }
      if (!bytes) return; // 파일 선택 취소
      await restoreBackup(db, bytes);
      clearCalendarCache(); // 불러온 설정(캘린더 선택)이 바로 반영되도록
      Alert.alert("불러왔어요", "백업 시점의 데이터로 바꿨어요.");
      router.navigate("/"); // 오늘 화면에서 바뀐 데이터를 다시 불러온다
    } catch (e) {
      if (isBackupError(e)) {
        // 검사·준비 단계에서 멈춤 → 지금 데이터는 그대로
        Alert.alert("불러오지 못했어요", `${e.message}\n지금 데이터는 바뀌지 않았어요.`);
      } else if (isRestoreFailedError(e)) {
        // 덮어쓰는 도중 실패 → 데이터가 바뀌었을 수 있음
        Alert.alert(
          "불러오는 중 문제가 생겼어요",
          `${e.message}\n\n불러오기 직전 데이터는 앱 내부에 따로 보관해 두었어요.`,
        );
      } else {
        Alert.alert("불러오지 못했어요", String(e));
      }
    } finally {
      finish();
    }
  };

  const handleRestore = () => {
    if (lockRef.current) return;
    Alert.alert(
      "백업 불러오기",
      "지금 앱의 루틴·일기·짧은계획이 모두 백업 시점의 데이터로 바뀌어요. 계속할까요?",
      [
        { text: "취소", style: "cancel" },
        {
          text: "불러오기",
          style: "destructive",
          onPress: () => {
            if (start("restore")) runRestore();
          },
        },
      ],
    );
  };

  return (
    <>
      <Stack.Screen options={{ title: "설정" }} />
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={styles.content}
      >
        <CalendarSettingsSection />
        <SettingsSection title="데이터">
          <SettingsRow
            title="백업하기"
            description="폴더를 골라 전체 데이터를 파일 하나로 저장해요."
            onPress={handleBackup}
            loading={busy === "backup"}
            disabled={busy !== null}
          />
          <SettingsRow
            title="백업 불러오기"
            description="백업 파일을 골라 그 시점의 데이터로 되돌려요."
            onPress={handleRestore}
            loading={busy === "restore"}
            disabled={busy !== null}
          />
        </SettingsSection>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.xl },
});
