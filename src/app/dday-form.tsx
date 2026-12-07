import { AppButton } from "@/components/app-button";
import { Chip } from "@/components/chip";
import { ColorPicker } from "@/components/color-picker";
import { DdayIconPicker } from "@/components/dday-icon-picker";
import { FormField } from "@/components/form-field";
import { RevertButton } from "@/components/revert-button";
import { TextField } from "@/components/text-field";
import { ThemedText } from "@/components/themed-text";
import { createDday, deleteDday, getDday, updateDday } from "@/db/repositories/dday-repo";
import type { CalendarType, DdayInput, DisplayMode, RepeatType } from "@/db/types";
import {
  formatDdayDate,
  formatLunarInput,
  INTERVAL_MAX,
  INTERVAL_MIN,
  isFeb29,
  MSG_FEB29,
  MSG_LUNAR,
  validateDdayInput,
} from "@/dday/dday-calc";
import { DEFAULT_DDAY_ICON, type DdayIconKey } from "@/dday/dday-icons";
import { useKeyboardHeight } from "@/hooks/use-keyboard-height";
import { useSaveOnLeave } from "@/hooks/use-save-on-leave";
import { DEFAULT_ROUTINE_COLOR, type RoutineColorKey } from "@/theme/colors";
import { radius, spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { fromDateKey, toDateKey } from "@/utils/date";
import { DateTimePicker } from "@expo/ui/community/datetime-picker";
import { router, Stack, useLocalSearchParams, usePreventRemove } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Switch, View } from "react-native";

const CALENDAR_OPTIONS: { value: CalendarType; label: string }[] = [
  { value: "solar", label: "양력" },
  { value: "lunar", label: "음력" },
];
const REPEAT_OPTIONS: { value: RepeatType; label: string }[] = [
  { value: "yearly", label: "매년" },
  { value: "interval", label: "N일마다" },
  { value: "none", label: "반복 안 함" },
];
const DISPLAY_OPTIONS: { value: DisplayMode; label: string }[] = [
  { value: "dday", label: "D-day 크게" },
  { value: "date", label: "날짜 크게" },
];

/** 화면에서 들고 있는 입력값. 양력 날짜와 음력 글자는 따로 둔다 */
type FormState = {
  title: string;
  calendarType: CalendarType;
  solarDate: string; // 날짜 선택기 값 "YYYY-MM-DD"
  lunarText: string; // 음력 입력칸 글자 (DD-1)
  repeatType: RepeatType;
  intervalText: string; // N 입력칸 글자
  countFromOne: boolean;
  displayMode: DisplayMode;
  color: RoutineColorKey;
  icon: DdayIconKey;
  pinned: boolean;
};

function emptyState(today: string): FormState {
  return {
    title: "",
    calendarType: "solar",
    solarDate: today,
    lunarText: "",
    repeatType: "none",
    intervalText: "100",
    countFromOne: false,
    displayMode: "dday",
    color: DEFAULT_ROUTINE_COLOR,
    icon: DEFAULT_DDAY_ICON,
    pinned: false,
  };
}

function toInput(s: FormState): DdayInput {
  const lunar = s.calendarType === "lunar";
  return {
    title: s.title.trim(),
    calendarType: s.calendarType,
    date: lunar ? s.lunarText : s.solarDate,
    repeatType: lunar ? "none" : s.repeatType,
    intervalDays:
      !lunar && s.repeatType === "interval" && s.intervalText !== ""
        ? Number(s.intervalText)
        : null,
    countFromOne: s.countFromOne,
    displayMode: s.displayMode,
    color: s.color,
    icon: s.icon,
    pinned: !lunar && s.pinned,
  };
}

/**
 * 디데이 추가/편집 모달 (요구사항 6.2).
 *  - /dday-form        → 새 디데이
 *  - /dday-form?id=5   → 5번 디데이 편집
 */
export default function DdayFormScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const editingId = params.id ? Number(params.id) : null;
  const isEdit = editingId !== null;

  const db = useSQLiteContext();
  const { colors, isDark } = useTheme();
  const [today] = useState(() => toDateKey(new Date()));

  const [form, setForm] = useState<FormState>(() => emptyState(today));
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [saving, setSaving] = useState(false);
  // 키보드가 아래쪽 입력칸(색상·아이콘·고정·저장)을 가리지 않도록, 키보드 높이만큼 아래 여백을 더한다 (item-form 과 같은 방식)
  const keyboardHeight = useKeyboardHeight();

  /** 일부 값만 바꾸기 */
  const patch = (changes: Partial<FormState>) => setForm((prev) => ({ ...prev, ...changes }));

  // 처음 상태: 새 디데이는 빈 값, 편집은 불러온 값 (불러오기 전엔 null)
  const [initial, setInitial] = useState<FormState | null>(() =>
    isEdit ? null : emptyState(today),
  );

  // ── 편집: 저장 버튼 또는 화면을 나갈 때 고친 내용을 저장 ──────
  const autosave = useSaveOnLeave<FormState>({
    enabled: isEdit,
    initial,
    current: { ...form, title: form.title.trim() },
    validate: (v) => {
      if (!v.title) return "제목이 비어 있어 저장하지 못했어요";
      // DD-2, DD-4: 형식·N 범위·기준일 검사
      const problem = validateDdayInput(toInput(v), toDateKey(new Date()));
      return problem ? `저장하지 못했어요. ${problem}` : null;
    },
    save: async (v) => {
      if (editingId !== null) await updateDday(db, editingId, toInput(v));
    },
    onRevert: (v) => setForm(v),
  });

  // ── 새 디데이: 저장하지 않은 내용 확인 (diary-form 과 같은 방식) ──────
  const [leaving, setLeaving] = useState(false);
  const isNewDirty =
    !isEdit && initial !== null && JSON.stringify(initial) !== JSON.stringify(form);

  const disablePrevention = usePreventRemove(isNewDirty && !leaving, ({ repeat }) => {
    Alert.alert("저장하지 않은 내용이 있어요", "작성 중인 내용을 버리고 나갈까요?", [
      { text: "계속 쓰기", style: "cancel" },
      {
        text: "나가기",
        style: "destructive",
        onPress: () => {
          setLeaving(true);
          repeat();
        },
      },
    ]);
  });

  /** 저장·삭제가 끝나 일부러 나갈 때: 막기를 먼저 풀고 뒤로 간다 */
  const leave = () => {
    if (isEdit) {
      autosave.leaveWithoutSaving();
      return;
    }
    setLeaving(true);
    disablePrevention();
    router.back();
  };

  // 편집이면 기존 값을 한 번 불러와 채운다
  useEffect(() => {
    if (editingId === null) return;
    let active = true;
    (async () => {
      const d = await getDday(db, editingId);
      if (!active || !d) return;
      const lunar = d.calendarType === "lunar";
      const loaded: FormState = {
        title: d.title,
        calendarType: d.calendarType,
        solarDate: lunar ? today : d.date,
        lunarText: lunar ? d.date : "",
        repeatType: d.repeatType,
        intervalText: d.intervalDays !== null ? String(d.intervalDays) : "100",
        countFromOne: d.countFromOne,
        displayMode: d.displayMode,
        color: d.color,
        icon: d.icon,
        pinned: d.pinned,
      };
      setForm(loaded);
      // 비교는 제목 앞뒤 공백을 정리한 값으로 한다 (편집 저장 기준과 같게)
      setInitial({ ...loaded, title: loaded.title.trim() });
    })();
    return () => {
      active = false;
    };
  }, [db, editingId, today]);

  const isLunar = form.calendarType === "lunar";
  // DD-3: 양력 2월 29일이면 "매년"을 누를 수 없고 안내 문구를 보여준다
  const feb29 = !isLunar && isFeb29(form.solarDate);

  /** DD-1: 양력↔음력을 바꾸면 입력한 날짜는 지운다 (양력은 오늘로 되돌림) */
  const changeCalendarType = (next: CalendarType) => {
    if (next === form.calendarType) return;
    patch({ calendarType: next, solarDate: today, lunarText: "" });
  };

  /** DD-3: "매년"인 채로 2월 29일을 고르면 "반복 안 함"으로 바꾼다. 다른 날로 바꿀 때는 반복값을 건드리지 않는다 */
  const changeSolarDate = (next: string) => {
    if (isFeb29(next) && form.repeatType === "yearly") {
      patch({ solarDate: next, repeatType: "none" });
    } else {
      patch({ solarDate: next });
    }
  };

  const canSave = form.title.trim().length > 0 && !saving && !autosave.saving;

  const handleSave = async () => {
    if (!canSave) return;
    if (isEdit) {
      await autosave.saveAndLeave();
      return;
    }
    const input = toInput(form);
    // DD-2, DD-4: 형식·N 범위·기준일 검사. 문제가 있으면 알려 주고 저장하지 않는다
    const problem = validateDdayInput(input, toDateKey(new Date()));
    if (problem) {
      Alert.alert("저장할 수 없어요", problem);
      return;
    }
    setSaving(true);
    try {
      await createDday(db, input);
      leave();
    } catch (e) {
      Alert.alert("저장하지 못했어요", String(e));
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (editingId === null) return;
    Alert.alert("디데이 삭제", `'${form.title.trim()}'을(를) 삭제할까요?`, [
      { text: "취소", style: "cancel" },
      {
        text: "삭제",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteDday(db, editingId);
            leave();
          } catch (e) {
            Alert.alert("삭제하지 못했어요", String(e));
          }
        },
      },
    ]);
  };

  const showCountFromOne = !isLunar && form.repeatType !== "yearly";

  return (
    <>
      <Stack.Screen
        options={{
          title: isEdit ? "디데이 편집" : "디데이 추가",
          headerRight: isEdit
            ? () => <RevertButton enabled={autosave.isDirty} onPress={autosave.revert} />
            : undefined,
        }}
      />
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={[styles.content, { paddingBottom: spacing.xxl + keyboardHeight }]}
        keyboardShouldPersistTaps="handled"
      >
        <FormField label="제목">
          <TextField
            value={form.title}
            onChangeText={(title) => patch({ title })}
            placeholder="예: 결혼기념일"
            autoFocus={!isEdit}
            maxLength={40}
          />
        </FormField>

        <FormField label="구분">
          <View style={styles.chips}>
            {CALENDAR_OPTIONS.map((o) => (
              <Chip
                key={o.value}
                label={o.label}
                selected={form.calendarType === o.value}
                onPress={() => changeCalendarType(o.value)}
              />
            ))}
          </View>
        </FormField>

        <FormField label="날짜">
          {isLunar ? (
            <>
              <TextField
                value={form.lunarText}
                onChangeText={(text) => patch({ lunarText: formatLunarInput(text) })}
                placeholder="YYYY-MM-DD"
                keyboardType="number-pad"
                maxLength={10}
              />
              <ThemedText variant="caption" muted>
                {MSG_LUNAR}
              </ThemedText>
            </>
          ) : (
            <>
              <Pressable
                onPress={() => setShowDatePicker(true)}
                style={({ pressed }) => [
                  styles.dateButton,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
              >
                <ThemedText variant="subtitle">{formatDdayDate(form.solarDate)}</ThemedText>
              </Pressable>
              {showDatePicker && (
                <DateTimePicker
                  value={fromDateKey(form.solarDate)}
                  mode="date"
                  presentation="dialog"
                  accentColor={colors.primary}
                  themeVariant={isDark ? "dark" : "light"}
                  onValueChange={(_event, picked) => {
                    setShowDatePicker(false);
                    changeSolarDate(toDateKey(picked));
                  }}
                  onDismiss={() => setShowDatePicker(false)}
                />
              )}
              {feb29 ? (
                <ThemedText variant="caption" style={{ color: colors.danger }}>
                  {MSG_FEB29}
                </ThemedText>
              ) : null}
            </>
          )}
        </FormField>

        {/* DD-1: 음력이면 계산용 입력칸은 숨긴다 */}
        {!isLunar && (
          <>
            <FormField label="반복">
              <View style={styles.chips}>
                {REPEAT_OPTIONS.map((o) => (
                  <Chip
                    key={o.value}
                    label={o.label}
                    selected={form.repeatType === o.value}
                    disabled={o.value === "yearly" && feb29}
                    onPress={() => patch({ repeatType: o.value })}
                  />
                ))}
              </View>
              {form.repeatType === "interval" && (
                <View style={styles.intervalRow}>
                  <TextField
                    value={form.intervalText}
                    onChangeText={(t) => patch({ intervalText: t.replace(/\D/g, "") })}
                    keyboardType="number-pad"
                    maxLength={4}
                    style={styles.intervalInput}
                  />
                  <ThemedText>일마다</ThemedText>
                  <ThemedText variant="caption" muted>
                    ({INTERVAL_MIN}~{INTERVAL_MAX}일, 기준일은 오늘까지)
                  </ThemedText>
                </View>
              )}
            </FormField>

            {showCountFromOne && (
              <View style={styles.switchRow}>
                <ThemedText>당일을 1일로 세기</ThemedText>
                <Switch
                  value={form.countFromOne}
                  onValueChange={(countFromOne) => patch({ countFromOne })}
                  trackColor={{ true: colors.primary, false: colors.border }}
                />
              </View>
            )}

            <FormField label="표시 방식">
              <View style={styles.chips}>
                {DISPLAY_OPTIONS.map((o) => (
                  <Chip
                    key={o.value}
                    label={o.label}
                    selected={form.displayMode === o.value}
                    onPress={() => patch({ displayMode: o.value })}
                  />
                ))}
              </View>
            </FormField>
          </>
        )}

        <FormField label="색상">
          <ColorPicker value={form.color} onChange={(color) => patch({ color })} />
        </FormField>

        <FormField label="아이콘">
          <DdayIconPicker
            value={form.icon}
            color={form.color}
            onChange={(icon) => patch({ icon })}
          />
        </FormField>

        {!isLunar && (
          <View style={styles.switchRow}>
            <ThemedText>목록 위에 고정</ThemedText>
            <Switch
              value={form.pinned}
              onValueChange={(pinned) => patch({ pinned })}
              trackColor={{ true: colors.primary, false: colors.border }}
            />
          </View>
        )}

        <View style={styles.actions}>
          <AppButton title="저장" onPress={handleSave} disabled={!canSave} />
          {isEdit && <AppButton title="디데이 삭제" variant="ghost" onPress={handleDelete} />}
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.xl },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  dateButton: {
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
  },
  intervalRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" },
  intervalInput: { width: 80, textAlign: "center" },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  actions: { gap: spacing.md, marginTop: spacing.md },
});
