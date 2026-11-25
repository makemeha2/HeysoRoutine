import { radius, spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import {
  formatMonthLabel,
  makeMonthKey,
  monthParts,
  shiftMonth,
  type MonthKey,
} from "@/utils/month";
import { useState } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { ThemedText } from "./themed-text";

/**
 * 목록 위의 "‹ 2026년 11월 ›" 줄.
 * 양옆 버튼으로 한 달씩 이동하고, 가운데를 누르면 연·월 선택 창이 열린다.
 */
export function MonthBar({
  month,
  onChange,
}: {
  month: MonthKey;
  onChange: (month: MonthKey) => void;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);

  return (
    <View style={styles.bar}>
      <ArrowButton label="‹" a11y="이전 달" onPress={() => onChange(shiftMonth(month, -1))} />
      <Pressable
        onPress={() => setPickerOpen(true)}
        accessibilityRole="button"
        accessibilityHint="눌러서 연도와 월 고르기"
        style={({ pressed }) => [styles.label, { opacity: pressed ? 0.6 : 1 }]}
      >
        <ThemedText variant="subtitle">{formatMonthLabel(month)}</ThemedText>
      </Pressable>
      <ArrowButton label="›" a11y="다음 달" onPress={() => onChange(shiftMonth(month, 1))} />

      <MonthPickerModal
        // 달이 바뀌면 새로 만들어 연도 선택을 그 달의 연도로 되돌린다
        key={month}
        visible={pickerOpen}
        month={month}
        onClose={() => setPickerOpen(false)}
        onPick={(picked) => {
          setPickerOpen(false);
          onChange(picked);
        }}
      />
    </View>
  );
}

function ArrowButton({
  label,
  a11y,
  onPress,
}: {
  label: string;
  a11y: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={({ pressed }) => [
        styles.arrow,
        { borderColor: colors.border, opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <ThemedText variant="subtitle">{label}</ThemedText>
    </Pressable>
  );
}

/** 연도는 ‹ › 로 바꾸고, 12개월 중 하나를 누르면 바로 그 달로 간다 */
function MonthPickerModal({
  visible,
  month,
  onClose,
  onPick,
}: {
  visible: boolean;
  month: MonthKey;
  onClose: () => void;
  onPick: (month: MonthKey) => void;
}) {
  const { colors } = useTheme();
  const current = monthParts(month);
  const [year, setYear] = useState(current.year);

  // 연도만 넘겨 보고 닫았으면, 다음에 열 때는 보고 있는 달의 연도에서 시작한다
  const close = () => {
    setYear(current.year);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={close} // Android 뒤로 가기
    >
      {/* 바깥(어두운 부분)을 누르면 닫힌다 */}
      <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="닫기">
        {/* 안쪽을 눌렀을 때는 닫히지 않도록 이벤트를 여기서 멈춘다 */}
        <Pressable
          style={[styles.sheet, { backgroundColor: colors.surface }]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.yearRow}>
            <ArrowButton label="‹" a11y="이전 해" onPress={() => setYear((y) => y - 1)} />
            <ThemedText variant="subtitle" style={styles.yearLabel}>
              {year}년
            </ThemedText>
            <ArrowButton label="›" a11y="다음 해" onPress={() => setYear((y) => y + 1)} />
          </View>
          <View style={styles.grid}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
              const selected = year === current.year && m === current.month;
              return (
                <Pressable
                  key={m}
                  onPress={() => onPick(makeMonthKey(year, m))}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={({ pressed }) => [
                    styles.monthCell,
                    {
                      backgroundColor: selected ? colors.primary : "transparent",
                      borderColor: selected ? colors.primary : colors.border,
                      opacity: pressed ? 0.6 : 1,
                    },
                  ]}
                >
                  <ThemedText style={{ color: selected ? colors.onPrimary : colors.text }}>
                    {m}월
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.sm,
  },
  label: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  arrow: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.full,
    borderWidth: 1,
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    padding: spacing.xl,
  },
  sheet: { borderRadius: radius.lg, padding: spacing.lg, gap: spacing.lg },
  yearRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  yearLabel: { flex: 1, textAlign: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  // 한 줄에 3개 (간격 2개를 빼고 3등분)
  monthCell: {
    flexBasis: "30%",
    flexGrow: 1,
    alignItems: "center",
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
});
