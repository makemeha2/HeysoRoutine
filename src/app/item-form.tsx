import { AppButton } from "@/components/app-button";
import { Chip } from "@/components/chip";
import { ColorPicker } from "@/components/color-picker";
import { FormField } from "@/components/form-field";
import { TextField } from "@/components/text-field";
import { ThemedText } from "@/components/themed-text";
import { useKeyboardHeight } from "@/hooks/use-keyboard-height";
import { rescheduleAll } from "@/notifications/scheduler";
import {
  createItem,
  deleteItem,
  getItem,
  updateItem,
} from "@/db/repositories/item-repo";
import type { PreAlarmMin, RoutineItemInput } from "@/db/types";
import { DEFAULT_ROUTINE_COLOR, type RoutineColorKey } from "@/theme/colors";
import { radius, spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { dateToMinute, minuteToDate, minuteToLabel } from "@/utils/date";
import { DateTimePicker } from "@expo/ui/community/datetime-picker";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Switch,
  View,
} from "react-native";

const DURATION_PRESETS = [10, 15, 30, 45, 60, 90];
const PRE_ALARM_OPTIONS: { value: PreAlarmMin; label: string }[] = [
  { value: 0, label: "없음" },
  { value: 5, label: "5분 전" },
  { value: 15, label: "15분 전" },
];

/**
 * 루틴 항목 추가/편집 모달.
 *  - /item-form?routineId=3        → 3번 루틴에 새 항목
 *  - /item-form?routineId=3&id=7   → 7번 항목 편집
 */
export default function ItemFormScreen() {
  const params = useLocalSearchParams<{ routineId: string; id?: string }>();
  const routineId = Number(params.routineId);
  const editingId = params.id ? Number(params.id) : null;
  const isEdit = editingId !== null;

  const db = useSQLiteContext();
  const { colors, isDark } = useTheme();

  const [title, setTitle] = useState("");
  const [startMinute, setStartMinute] = useState(7 * 60); // 기본 07:00
  // 숫자 입력칸은 "문자열"로 들고 있다가 저장할 때 숫자로 바꾼다 (입력 중 빈 칸 허용)
  const [durationText, setDurationText] = useState("30");
  const [memo, setMemo] = useState("");
  const [color, setColor] = useState<RoutineColorKey>(DEFAULT_ROUTINE_COLOR);
  const [alarmEnabled, setAlarmEnabled] = useState(true);
  const [preAlarmMin, setPreAlarmMin] = useState<PreAlarmMin>(0);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [saving, setSaving] = useState(false);

  // ── 키보드 처리 ──────────────────────────────────────────
  // ScrollView 를 코드로 움직이기 위한 참조 (React 웹의 useRef + DOM 참조와 같은 개념)
  // RN 0.88 부터 ScrollView 는 함수 컴포넌트라 ref 타입은 ScrollViewInstance
  const scrollRef = useRef<ScrollViewInstance>(null);
  const keyboardHeight = useKeyboardHeight();
  const [memoFocused, setMemoFocused] = useState(false);

  const scrollToMemo = () => {
    if (memoFocused) scrollRef.current?.scrollToEnd({ animated: true });
  };

  // 제목 입력 중 키보드가 이미 떠 있는 상태에서 메모로 옮겨 온 경우
  useEffect(() => {
    if (memoFocused && keyboardHeight > 0) {
      scrollRef.current?.scrollToEnd({ animated: true });
    }
  }, [memoFocused, keyboardHeight]);

  useEffect(() => {
    if (editingId === null) return;
    let active = true;
    (async () => {
      const item = await getItem(db, editingId);
      if (!active || !item) return;
      setTitle(item.title);
      setStartMinute(item.startMinute);
      setDurationText(String(item.durationMin));
      setMemo(item.memo);
      setColor(item.color);
      setAlarmEnabled(item.alarmEnabled);
      setPreAlarmMin(item.preAlarmMin);
    })();
    return () => {
      active = false;
    };
  }, [db, editingId]);

  const duration = Number(durationText);
  const durationValid =
    Number.isInteger(duration) && duration >= 1 && duration <= 1440;
  const trimmedTitle = title.trim();
  const canSave = trimmedTitle.length > 0 && durationValid && !saving;

  const handleSave = async () => {
    if (!canSave) return;
    setSaving(true);
    const input: RoutineItemInput = {
      routineId,
      title: trimmedTitle,
      startMinute,
      durationMin: duration,
      memo: memo.trim(),
      color,
      alarmEnabled,
      // 알림을 끄면 미리 알림도 의미가 없으므로 0 으로 저장
      preAlarmMin: alarmEnabled ? preAlarmMin : 0,
    };
    try {
      if (editingId !== null) await updateItem(db, editingId, input);
      else await createItem(db, input);
      void rescheduleAll(db); // N-5: 시각·알림 설정이 바뀌었을 수 있다
      router.back();
    } catch (e) {
      Alert.alert("저장하지 못했어요", String(e));
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (editingId === null) return;
    Alert.alert("항목 삭제", `'${trimmedTitle}' 항목을 삭제할까요?`, [
      { text: "취소", style: "cancel" },
      {
        text: "삭제",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteItem(db, editingId);
            void rescheduleAll(db);
            router.back();
          } catch (e) {
            Alert.alert("삭제하지 못했어요", String(e));
          }
        },
      },
    ]);
  };

  return (
    <>
      <Stack.Screen options={{ title: isEdit ? "항목 편집" : "새 항목" }} />
      <ScrollView
        ref={scrollRef}
        style={{ backgroundColor: colors.background }}
        // 키보드 높이만큼 아래 여백을 더해, 맨 아래 메모 칸까지 스크롤로 올릴 수 있게
        contentContainerStyle={[styles.content, { paddingBottom: spacing.xxl + keyboardHeight }]}
        keyboardShouldPersistTaps="handled"
        // 여백이 늘어나거나 메모가 여러 줄로 길어질 때마다 → 메모 칸이 보이도록 끝까지 스크롤
        onContentSizeChange={scrollToMemo}
      >
        <FormField label="제목">
          <TextField
            value={title}
            onChangeText={setTitle}
            placeholder="예: 스트레칭"
            autoFocus={!isEdit}
            maxLength={40}
          />
        </FormField>

        <FormField label="시작 시각">
          {/* 시각을 누르면 Android 기본 시간 선택 대화상자가 뜬다 */}
          <Pressable
            onPress={() => setShowTimePicker(true)}
            style={({ pressed }) => [
              styles.timeButton,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <ThemedText variant="title">{minuteToLabel(startMinute)}</ThemedText>
          </Pressable>
          {showTimePicker && (
            <DateTimePicker
              value={minuteToDate(startMinute)}
              mode="time"
              is24Hour
              presentation="dialog"
              accentColor={colors.primary}
              themeVariant={isDark ? "dark" : "light"}
              onValueChange={(_event, date) => {
                setShowTimePicker(false); // 대화상자는 닫힐 때 컴포넌트를 내려줘야 함
                setStartMinute(dateToMinute(date));
              }}
              onDismiss={() => setShowTimePicker(false)}
            />
          )}
        </FormField>

        <FormField
          label="소요 시간 (분)"
          hint={durationValid ? undefined : "1 ~ 1440 사이의 숫자를 입력하세요."}
        >
          <View style={styles.chips}>
            {DURATION_PRESETS.map((m) => (
              <Chip
                key={m}
                label={`${m}`}
                selected={duration === m}
                onPress={() => setDurationText(String(m))}
              />
            ))}
          </View>
          <TextField
            value={durationText}
            onChangeText={(t) => setDurationText(t.replace(/[^0-9]/g, ""))}
            keyboardType="number-pad"
            maxLength={4}
          />
        </FormField>

        <FormField label="색상">
          <ColorPicker value={color} onChange={setColor} />
        </FormField>

        <FormField label="알림">
          <View style={styles.switchRow}>
            <ThemedText>시작 시각에 알림 받기</ThemedText>
            <Switch
              value={alarmEnabled}
              onValueChange={setAlarmEnabled}
              trackColor={{ true: colors.primary, false: colors.border }}
            />
          </View>
          <View style={styles.chips}>
            {PRE_ALARM_OPTIONS.map((o) => (
              <Chip
                key={o.value}
                label={o.label}
                selected={alarmEnabled && preAlarmMin === o.value}
                disabled={!alarmEnabled}
                onPress={() => setPreAlarmMin(o.value)}
              />
            ))}
          </View>
        </FormField>

        <FormField label="메모">
          <TextField
            value={memo}
            onChangeText={setMemo}
            placeholder="선택 사항"
            onFocus={() => setMemoFocused(true)}
            onBlur={() => setMemoFocused(false)}
            multiline
            maxLength={200}
          />
        </FormField>

        <View style={styles.actions}>
          <AppButton title="저장" onPress={handleSave} disabled={!canSave} />
          {isEdit && (
            <AppButton title="항목 삭제" variant="ghost" onPress={handleDelete} />
          )}
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.xl },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  timeButton: {
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  actions: { gap: spacing.md, marginTop: spacing.md },
});
