import { AppButton } from "@/components/app-button";
import { Chip } from "@/components/chip";
import { FormField } from "@/components/form-field";
import { TextField } from "@/components/text-field";
import {
  createPlan,
  deletePlan,
  getPlan,
  listRecentCategories,
  updatePlan,
} from "@/db/repositories/plan-repo";
import {
  PLAN_STATUS_LABEL,
  PLAN_STATUSES,
  type PlanInput,
  type PlanStatus,
} from "@/db/types";
import { useKeyboardHeight } from "@/hooks/use-keyboard-height";
import { spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { router, Stack, useLocalSearchParams, usePreventRemove } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState } from "react";
import { Alert, ScrollView, StyleSheet, View } from "react-native";

const EMPTY: PlanInput = {
  category: "",
  title: "",
  method: "",
  result: "",
  status: "in_progress",
};

/**
 * 짧은계획 세우기/편집 모달.
 *  - /plan-form        → 새 계획 (상태 기본값: 진행중)
 *  - /plan-form?id=5   → 5번 계획 편집
 */
export default function PlanFormScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const editingId = params.id ? Number(params.id) : null;
  const isEdit = editingId !== null;

  const db = useSQLiteContext();
  const { colors } = useTheme();

  const [category, setCategory] = useState("");
  const [title, setTitle] = useState("");
  const [method, setMethod] = useState("");
  const [result, setResult] = useState("");
  const [status, setStatus] = useState<PlanStatus>("in_progress");
  const [recentCategories, setRecentCategories] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  // ── 저장하지 않은 내용 확인 (diary-form 과 같은 방식) ──────
  const [initial, setInitial] = useState<PlanInput | null>(() => (isEdit ? null : EMPTY));
  const [leaving, setLeaving] = useState(false);

  const isDirty =
    initial !== null &&
    (category !== initial.category ||
      title !== initial.title ||
      method !== initial.method ||
      result !== initial.result ||
      status !== initial.status);

  const disablePrevention = usePreventRemove(isDirty && !leaving, ({ repeat }) => {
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

  const leave = () => {
    setLeaving(true);
    disablePrevention();
    router.back();
  };

  // 여러 줄 입력이 아래쪽에 있으므로 키보드 높이만큼 여백을 준다
  const keyboardHeight = useKeyboardHeight();

  // 최근 카테고리 칩
  useEffect(() => {
    let active = true;
    (async () => {
      const list = await listRecentCategories(db);
      if (active) setRecentCategories(list);
    })();
    return () => {
      active = false;
    };
  }, [db]);

  // 편집이면 기존 내용을 한 번 불러와 채운다
  useEffect(() => {
    if (editingId === null) return;
    let active = true;
    (async () => {
      const plan = await getPlan(db, editingId);
      if (!active || !plan) return;
      setCategory(plan.category);
      setTitle(plan.title);
      setMethod(plan.method);
      setResult(plan.result);
      setStatus(plan.status);
      setInitial({
        category: plan.category,
        title: plan.title,
        method: plan.method,
        result: plan.result,
        status: plan.status,
      });
    })();
    return () => {
      active = false;
    };
  }, [db, editingId]);

  const trimmedTitle = title.trim();
  const canSave = trimmedTitle.length > 0 && !saving;

  const handleSave = async () => {
    if (!canSave) return;
    // 바뀐 게 없으면 갱신일시를 올리지 않는다 (그냥 저장만 눌러도 '지금 집중' 카드가 바뀌지 않도록)
    if (isEdit && !isDirty) {
      leave();
      return;
    }
    setSaving(true);
    const input: PlanInput = {
      category: category.trim(),
      title: trimmedTitle,
      method: method.trimEnd(),
      result: result.trimEnd(),
      status,
    };
    try {
      if (editingId !== null) await updatePlan(db, editingId, input);
      else await createPlan(db, input);
      leave();
    } catch (e) {
      Alert.alert("저장하지 못했어요", String(e));
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (editingId === null) return;
    Alert.alert("짧은계획 삭제", `'${trimmedTitle}' 계획을 삭제할까요?`, [
      { text: "취소", style: "cancel" },
      {
        text: "삭제",
        style: "destructive",
        onPress: async () => {
          try {
            await deletePlan(db, editingId);
            leave();
          } catch (e) {
            Alert.alert("삭제하지 못했어요", String(e));
          }
        },
      },
    ]);
  };

  return (
    <>
      <Stack.Screen options={{ title: isEdit ? "짧은계획 편집" : "짧은계획 세우기" }} />
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: spacing.xxl + keyboardHeight },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <FormField label="카테고리">
          <TextField
            value={category}
            onChangeText={setCategory}
            placeholder="예: 학습, 업무"
            maxLength={20}
          />
          {recentCategories.length > 0 && (
            <View style={styles.chips}>
              {recentCategories.map((c) => (
                <Chip
                  key={c}
                  label={c}
                  selected={category.trim() === c}
                  onPress={() => setCategory(c)}
                />
              ))}
            </View>
          )}
        </FormField>

        <FormField label="할 일">
          <TextField
            value={title}
            onChangeText={setTitle}
            placeholder="지금 집중할 일 한 가지"
            autoFocus={!isEdit}
            maxLength={80}
          />
        </FormField>

        <FormField label="진행 방법">
          <TextField
            value={method}
            onChangeText={setMethod}
            placeholder="어떻게 진행할지 대략적으로 적어 보세요."
            multiline
          />
        </FormField>

        <FormField label="결과">
          <TextField
            value={result}
            onChangeText={setResult}
            placeholder="해 보니 어땠는지, 무엇을 얻었는지"
            multiline
          />
        </FormField>

        <FormField label="상태">
          <View style={styles.chips}>
            {PLAN_STATUSES.map((s) => (
              <Chip
                key={s}
                label={PLAN_STATUS_LABEL[s]}
                selected={status === s}
                onPress={() => setStatus(s)}
              />
            ))}
          </View>
        </FormField>

        <View style={styles.actions}>
          <AppButton title="저장" onPress={handleSave} disabled={!canSave} />
          {isEdit && (
            <AppButton title="계획 삭제" variant="ghost" onPress={handleDelete} />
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
