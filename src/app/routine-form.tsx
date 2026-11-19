import { AppButton } from "@/components/app-button";
import { Chip } from "@/components/chip";
import { FormField } from "@/components/form-field";
import { TextField } from "@/components/text-field";
import {
  createRoutine,
  deleteRoutine,
  getRoutine,
  listDayOwners,
  updateRoutine,
} from "@/db/repositories/routine-repo";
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
 */
export default function RoutineFormScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const editingId = params.id ? Number(params.id) : null;
  const isEdit = editingId !== null;

  const db = useSQLiteContext();
  const { colors } = useTheme();

  // 폼 상태: 입력값은 모두 state 로 관리하는 "제어 컴포넌트" 방식 (React 웹과 동일)
  const [name, setName] = useState("");
  const [days, setDays] = useState<Set<number>>(new Set());
  const [dayOwners, setDayOwners] = useState<
    Map<number, { routineId: number; name: string }>
  >(new Map());
  const [saving, setSaving] = useState(false);

  // 모달은 열릴 때 한 번만 불러오면 되므로 useEffect 로 충분
  useEffect(() => {
    let active = true;
    (async () => {
      const owners = await listDayOwners(db);
      const routine = editingId !== null ? await getRoutine(db, editingId) : null;
      if (!active) return;
      setDayOwners(owners);
      if (routine) {
        setName(routine.name);
        setDays(new Set(routine.days));
      }
    })();
    return () => {
      active = false;
    };
  }, [db, editingId]);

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

  const handleSave = async () => {
    if (!trimmedName || saving) return;
    setSaving(true);
    try {
      const dayList = [...days];
      if (editingId !== null) {
        await updateRoutine(db, editingId, trimmedName, dayList);
        void rescheduleAll(db); // N-5: 요일이 바뀌면 알림 요일도 바뀐다
        router.back();
      } else {
        const newId = await createRoutine(db, trimmedName, dayList);
        // 다른 루틴의 요일을 가져왔을 수 있으므로 새 루틴이어도 재예약
        void rescheduleAll(db);
        // 새로 만들었으면 모달을 닫고 상세 화면으로 이동해 바로 항목을 추가하게
        router.back();
        router.push({ pathname: "/routines/[id]", params: { id: String(newId) } });
      }
    } catch (e) {
      Alert.alert("저장하지 못했어요", String(e));
      setSaving(false);
    }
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
              router.back();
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
      <Stack.Screen options={{ title: isEdit ? "루틴 편집" : "새 루틴" }} />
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
            maxLength={30}
            returnKeyType="done"
          />
        </FormField>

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
            disabled={!trimmedName || saving}
          />
          {isEdit && (
            <AppButton title="루틴 삭제" variant="ghost" onPress={handleDelete} />
          )}
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.xl },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  actions: { gap: spacing.md, marginTop: spacing.md },
});
