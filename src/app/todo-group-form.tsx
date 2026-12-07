import { AppButton } from "@/components/app-button";
import { FormField } from "@/components/form-field";
import { RevertButton } from "@/components/revert-button";
import { TextField } from "@/components/text-field";
import { createGroup, getGroup, renameGroup } from "@/db/repositories/todo-repo";
import { useSaveOnLeave } from "@/hooks/use-save-on-leave";
import { spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState } from "react";
import { Alert, ScrollView, StyleSheet } from "react-native";

/**
 * ToDo 그룹 이름 입력 모달. (Android 에는 Alert.prompt 가 없어서 화면으로 만든다)
 *  - /todo-group-form       → 새 그룹
 *  - /todo-group-form?id=2  → 2번 그룹 이름 바꾸기
 */
export default function TodoGroupFormScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const editingId = params.id ? Number(params.id) : null;
  const isEdit = editingId !== null;
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  // 편집일 때 불러온 이름 (되돌리기·비교 기준)
  const [initial, setInitial] = useState<GroupSnapshot | null>(null);

  useEffect(() => {
    if (editingId === null) return;
    let active = true;
    (async () => {
      const group = await getGroup(db, editingId);
      if (active && group) {
        setName(group.name);
        setInitial({ name: group.name.trim() });
      }
    })();
    return () => {
      active = false;
    };
  }, [db, editingId]);

  const trimmed = name.trim();

  // 편집: 저장 버튼 또는 화면을 나갈 때 바꾼 이름을 저장 (새 그룹은 아래 handleSave 방식 그대로)
  const autosave = useSaveOnLeave<GroupSnapshot>({
    enabled: isEdit,
    initial,
    current: { name: trimmed },
    validate: (v) => (v.name ? null : "이름이 비어 있어 저장하지 못했어요"),
    save: async (v) => {
      if (editingId !== null) await renameGroup(db, editingId, v.name);
    },
    onRevert: (v) => setName(v.name),
  });

  const canSave = trimmed.length > 0 && !saving && !autosave.saving;

  const handleSave = async () => {
    if (!canSave) return;
    if (isEdit) {
      await autosave.saveAndLeave();
      return;
    }
    setSaving(true);
    try {
      await createGroup(db, trimmed);
      router.back();
    } catch (e) {
      Alert.alert("저장하지 못했어요", String(e));
      setSaving(false);
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: isEdit ? "그룹 이름 바꾸기" : "새 그룹",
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
        <FormField label="그룹 이름">
          <TextField
            value={name}
            onChangeText={setName}
            placeholder="예: 회사, 집, 장보기"
            maxLength={20}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={handleSave}
          />
        </FormField>
        <AppButton title="저장" onPress={handleSave} disabled={!canSave} />
      </ScrollView>
    </>
  );
}

type GroupSnapshot = { name: string };

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.xl },
});
