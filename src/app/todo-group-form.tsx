import { AppButton } from "@/components/app-button";
import { FormField } from "@/components/form-field";
import { TextField } from "@/components/text-field";
import { createGroup, getGroup, renameGroup } from "@/db/repositories/todo-repo";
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
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editingId === null) return;
    let active = true;
    (async () => {
      const group = await getGroup(db, editingId);
      if (active && group) setName(group.name);
    })();
    return () => {
      active = false;
    };
  }, [db, editingId]);

  const trimmed = name.trim();
  const canSave = trimmed.length > 0 && !saving;

  const handleSave = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      if (editingId !== null) await renameGroup(db, editingId, trimmed);
      else await createGroup(db, trimmed);
      router.back();
    } catch (e) {
      Alert.alert("저장하지 못했어요", String(e));
      setSaving(false);
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: editingId !== null ? "그룹 이름 바꾸기" : "새 그룹" }} />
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

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.xl },
});
