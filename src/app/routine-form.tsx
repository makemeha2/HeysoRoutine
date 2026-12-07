import { AppButton } from "@/components/app-button";
import { Chip } from "@/components/chip";
import { FormField } from "@/components/form-field";
import { RevertButton } from "@/components/revert-button";
import { TextField } from "@/components/text-field";
import { ThemedText } from "@/components/themed-text";
import {
  createRoutine,
  deleteRoutine,
  duplicateRoutine,
  getRoutine,
  listDayOwners,
  updateRoutine,
} from "@/db/repositories/routine-repo";
import { useSaveOnLeave } from "@/hooks/use-save-on-leave";
import { rescheduleAll } from "@/notifications/scheduler";
import { spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { DAY_LABELS, DAY_ORDER } from "@/utils/date";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState } from "react";
import { Alert, ScrollView, StyleSheet, View } from "react-native";

/**
 * 루틴 만들기/편집 모달.
 *  - /routine-form        → 새 루틴
 *  - /routine-form?id=3   → 3번 루틴 편집
 *  - /routine-form?copyFrom=3 → 3번 루틴을 복사한 새 루틴 (항목까지 복사, 요일은 비움)
 */
export default function RoutineFormScreen() {
  const params = useLocalSearchParams<{ id?: string; copyFrom?: string }>();
  const editingId = params.id ? Number(params.id) : null;
  const isEdit = editingId !== null;
  // 복사 모드: 편집이 아닐 때만 (id 와 copyFrom 이 함께 오면 편집 우선)
  const copySourceId = !isEdit && params.copyFrom ? Number(params.copyFrom) : null;
  const isCopy = copySourceId !== null;

  const db = useSQLiteContext();
  const { colors } = useTheme();

  // 폼 상태: 입력값은 모두 state 로 관리하는 "제어 컴포넌트" 방식 (React 웹과 동일)
  const [name, setName] = useState("");
  const [days, setDays] = useState<Set<number>>(new Set());
  const [dayOwners, setDayOwners] = useState<
    Map<number, { routineId: number; name: string }>
  >(new Map());
  const [saving, setSaving] = useState(false);
  // 편집일 때 불러온 값 (되돌리기·"고친 내용이 있는지" 비교 기준)
  const [initial, setInitial] = useState<RoutineSnapshot | null>(null);

  // 모달은 열릴 때 한 번만 불러오면 되므로 useEffect 로 충분
  useEffect(() => {
    let active = true;
    (async () => {
      const owners = await listDayOwners(db);
      const routine = editingId !== null ? await getRoutine(db, editingId) : null;
      const source = copySourceId !== null ? await getRoutine(db, copySourceId) : null;
      if (!active) return;
      setDayOwners(owners);
      if (routine) {
        setName(routine.name);
        setDays(new Set(routine.days));
        setInitial(toSnapshot(routine.name, routine.days));
      } else if (source) {
        // 한 요일엔 루틴이 하나뿐이라 요일은 복사하지 않고 비워 둔다
        setName(`${source.name} 복사본`.slice(0, NAME_MAX_LENGTH));
      }
    })();
    return () => {
      active = false;
    };
  }, [db, editingId, copySourceId]);

  /** 요일 토글. Set 을 "직접 수정하지 않고" 새 Set 을 만들어야 React 가 변경을 알아챈다 */
  const toggleDay = (day: number) => {
    setDays((prev) => {
      const next = new Set(prev);
      if (next.has(day)) next.delete(day);
      else next.add(day);
      return next;
    });
  };

  // 선택한 요일 중 "다른 루틴"이 이미 가진 요일 → 저장하면 이쪽으로 옮겨진다고 안내
  const movedDays = DAY_ORDER.filter((d) => {
    const owner = dayOwners.get(d);
    return days.has(d) && owner && owner.routineId !== editingId;
  });
  const moveHint =
    movedDays.length > 0
      ? movedDays
          .map((d) => `${DAY_LABELS[d]}요일은 '${dayOwners.get(d)?.name}'에서`)
          .join(", ") + " 이 루틴으로 옮겨집니다."
      : "요일마다 루틴은 하나만 배정됩니다.";

  const trimmedName = name.trim();

  // 편집: 저장 버튼 또는 화면을 나갈 때 고친 내용을 저장 (새 루틴·복사는 아래 handleSave 방식 그대로)
  const autosave = useSaveOnLeave<RoutineSnapshot>({
    enabled: isEdit,
    initial,
    current: toSnapshot(name, days),
    validate: (v) => (v.name ? null : "이름이 비어 있어 저장하지 못했어요"),
    save: async (v) => {
      if (editingId === null) return;
      await updateRoutine(db, editingId, v.name, v.days);
      void rescheduleAll(db); // N-5: 요일·이름(알림 문구)이 바뀌었다
    },
    onRevert: (v) => {
      setName(v.name);
      setDays(new Set(v.days));
    },
  });

  const handleSave = async () => {
    if (isEdit) {
      await autosave.saveAndLeave();
      return;
    }
    if (!trimmedName || saving) return;
    setSaving(true);
    try {
      const dayList = [...days];
      const newId =
        copySourceId !== null
          ? await duplicateRoutine(db, copySourceId, trimmedName, dayList)
          : await createRoutine(db, trimmedName, dayList);
      // 다른 루틴의 요일을 가져왔을 수 있으므로 새 루틴이어도 재예약
      void rescheduleAll(db);
      // 새로 만들었으면 모달을 닫고 상세 화면으로 이동해 바로 항목을 추가하게
      router.back();
      router.push({ pathname: "/routines/[id]", params: { id: String(newId) } });
    } catch (e) {
      Alert.alert("저장하지 못했어요", String(e));
      setSaving(false);
    }
  };

  /**
   * 편집 중인 루틴을 복사하는 폼으로 바꿔 연다.
   * replace 로 이 화면이 닫히므로, 고친 내용이 있으면 먼저 저장된 뒤(useSaveOnLeave) 저장된 내용 기준으로 복사된다
   */
  const handleCopy = () => {
    if (editingId === null) return;
    router.replace({
      pathname: "/routine-form",
      params: { copyFrom: String(editingId) },
    });
  };

  const handleDelete = () => {
    if (editingId === null) return;
    Alert.alert(
      "루틴 삭제",
      `'${trimmedName}' 루틴과 그 안의 항목이 모두 삭제됩니다.`,
      [
        { text: "취소", style: "cancel" },
        {
          text: "삭제",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteRoutine(db, editingId);
              void rescheduleAll(db);
              autosave.leaveWithoutSaving();
            } catch (e) {
              Alert.alert("삭제하지 못했어요", String(e));
              return;
            } // 상세 화면은 포커스될 때 루틴이 없음을 보고 스스로 목록으로 돌아감
          },
        },
      ],
    );
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: isEdit ? "루틴 편집" : isCopy ? "루틴 복사" : "새 루틴",
          headerRight: isEdit
            ? () => <RevertButton enabled={autosave.isDirty} onPress={autosave.revert} />
            : undefined,
        }}
      />
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <FormField label="이름">
          <TextField
            value={name}
            onChangeText={setName}
            placeholder="예: 평일 루틴"
            autoFocus={!isEdit}
            selectTextOnFocus={isCopy}
            maxLength={NAME_MAX_LENGTH}
            returnKeyType="done"
          />
        </FormField>

        {isCopy && (
          <ThemedText variant="caption" muted>
            항목(시각·소요 시간·메모·색상·알림)은 모두 복사되고, 요일은 새로 고릅니다.
          </ThemedText>
        )}

        <FormField label="요일" hint={moveHint}>
          <View style={styles.chips}>
            {DAY_ORDER.map((d) => (
              <Chip
                key={d}
                label={DAY_LABELS[d]}
                selected={days.has(d)}
                onPress={() => toggleDay(d)}
              />
            ))}
          </View>
        </FormField>

        <View style={styles.actions}>
          <AppButton
            title="저장"
            onPress={handleSave}
            disabled={!trimmedName || saving || autosave.saving}
          />
          {isEdit && (
            <>
              <AppButton title="이 루틴 복사" variant="ghost" onPress={handleCopy} />
              <AppButton title="루틴 삭제" variant="ghost" onPress={handleDelete} />
            </>
          )}
        </View>
      </ScrollView>
    </>
  );
}

const NAME_MAX_LENGTH = 30;

/** 저장·비교에 쓰는 값. 요일은 순서와 상관없이 비교되도록 정렬한 배열로 */
type RoutineSnapshot = { name: string; days: number[] };

function toSnapshot(name: string, days: Iterable<number>): RoutineSnapshot {
  return { name: name.trim(), days: [...days].sort((a, b) => a - b) };
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.xl },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  actions: { gap: spacing.md, marginTop: spacing.md },
});
