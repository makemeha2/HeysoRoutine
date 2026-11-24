import { radius, spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Switch, View } from "react-native";
import { ThemedText } from "./themed-text";

/** 설정 화면의 한 묶음: 위에 작은 제목, 아래에 줄들을 담은 카드 */
export function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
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

type RowProps = {
  title: string;
  description?: string;
  onPress?: () => void;
  loading?: boolean;
  disabled?: boolean;
  /** 왼쪽에 붙는 작은 요소 (예: 캘린더 색 점) */
  leading?: ReactNode;
  /** 오른쪽 끝 요소 (예: 체크 표시) */
  trailing?: ReactNode;
};

/** 누를 수 있는 설정 한 줄 */
export function SettingsRow({
  title,
  description,
  onPress,
  loading = false,
  disabled = false,
  leading,
  trailing,
}: RowProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || !onPress}
      accessibilityRole="button"
      accessibilityState={{ disabled, busy: loading }}
      style={({ pressed }) => [
        styles.row,
        { borderColor: colors.border, opacity: disabled && !loading ? 0.4 : pressed ? 0.6 : 1 },
      ]}
    >
      {leading}
      <View style={styles.rowText}>
        <ThemedText variant="subtitle">{title}</ThemedText>
        {description ? (
          <ThemedText variant="caption" muted>
            {description}
          </ThemedText>
        ) : null}
      </View>
      {loading ? <ActivityIndicator color={colors.primary} /> : trailing}
    </Pressable>
  );
}

/** 스위치가 달린 설정 한 줄 */
export function SettingsSwitchRow({
  title,
  description,
  value,
  onValueChange,
  disabled = false,
}: {
  title: string;
  description?: string;
  value: boolean;
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { borderColor: colors.border }]}>
      <View style={styles.rowText}>
        <ThemedText variant="subtitle">{title}</ThemedText>
        {description ? (
          <ThemedText variant="caption" muted>
            {description}
          </ThemedText>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{ true: colors.primary, false: colors.border }}
        thumbColor={colors.surface}
      />
    </View>
  );
}

const styles = StyleSheet.create({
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
