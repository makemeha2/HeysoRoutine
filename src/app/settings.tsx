import { ThemedText } from "@/components/themed-text";
import { BackupError, exportBackup, pickBackupFile, restoreBackup } from "@/db/backup";
import { radius, spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { router, Stack } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useState, type ReactNode } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from "react-native";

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

  const handleBackup = async () => {
    if (busy) return;
    setBusy("backup");
    try {
      const name = await exportBackup(db);
      if (name) Alert.alert("백업했어요", `고른 폴더에 '${name}' 파일로 저장했어요.`);
    } catch (e) {
      Alert.alert("백업하지 못했어요", String(e));
    } finally {
      setBusy(null);
    }
  };

  const runRestore = async () => {
    setBusy("restore");
    try {
      const bytes = await pickBackupFile();
      if (!bytes) return; // 파일 선택 취소
      await restoreBackup(db, bytes);
      Alert.alert("불러왔어요", "백업 시점의 데이터로 바꿨어요.");
      router.navigate("/"); // 오늘 화면에서 바뀐 데이터를 다시 불러온다
    } catch (e) {
      if (e instanceof BackupError) {
        Alert.alert("불러오지 못했어요", e.message);
      } else {
        Alert.alert(
          "불러오지 못했어요",
          `${String(e)}\n\n불러오기 직전 데이터는 앱 내부에 따로 저장해 두었어요.`,
        );
      }
    } finally {
      setBusy(null);
    }
  };

  const handleRestore = () => {
    if (busy) return;
    Alert.alert(
      "백업 불러오기",
      "지금 앱의 루틴·일기·짧은계획이 모두 백업 시점의 데이터로 바뀌어요. 계속할까요?",
      [
        { text: "취소", style: "cancel" },
        { text: "불러오기", style: "destructive", onPress: runRestore },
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
        <Section title="데이터">
          <Row
            title="백업하기"
            description="폴더를 골라 전체 데이터를 파일 하나로 저장해요."
            onPress={handleBackup}
            loading={busy === "backup"}
            disabled={busy !== null}
          />
          <Row
            title="백업 불러오기"
            description="백업 파일을 골라 그 시점의 데이터로 되돌려요."
            onPress={handleRestore}
            loading={busy === "restore"}
            disabled={busy !== null}
          />
        </Section>
      </ScrollView>
    </>
  );
}

/* ───────────── 설정 화면 안에서만 쓰는 작은 컴포넌트들 ───────────── */

function Section({ title, children }: { title: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.section}>
      <ThemedText variant="caption" muted style={styles.sectionTitle}>
        {title}
      </ThemedText>
      <View
        style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.border }]}
      >
        {children}
      </View>
    </View>
  );
}

function Row({
  title,
  description,
  onPress,
  loading,
  disabled,
}: {
  title: string;
  description: string;
  onPress: () => void;
  loading: boolean;
  disabled: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled, busy: loading }}
      style={({ pressed }) => [
        styles.row,
        { borderColor: colors.border, opacity: disabled && !loading ? 0.4 : pressed ? 0.6 : 1 },
      ]}
    >
      <View style={styles.rowText}>
        <ThemedText variant="subtitle">{title}</ThemedText>
        <ThemedText variant="caption" muted>
          {description}
        </ThemedText>
      </View>
      {loading && <ActivityIndicator color={colors.primary} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.xl },
  section: { gap: spacing.sm },
  sectionTitle: { paddingHorizontal: spacing.xs },
  group: {
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.lg,
    // 줄 사이 구분선 (마지막 줄 아래 선은 group 테두리와 겹쳐 보이지 않는다)
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowText: { flex: 1, gap: 2 },
});
