import { AppButton } from "@/components/app-button";
import { FormField } from "@/components/form-field";
import { TextField } from "@/components/text-field";
import { ThemedText } from "@/components/themed-text";
import {
  createEntry,
  deleteEntry,
  getEntry,
  updateEntry,
} from "@/db/repositories/diary-repo";
import { useKeyboardHeight } from "@/hooks/use-keyboard-height";
import { radius, spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { formatDiaryDate, fromDateKey, toDateKey } from "@/utils/date";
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
  View,
} from "react-native";

/**
 * 일기 쓰기/편집 모달.
 *  - /diary-form        → 새 일기 (날짜 기본값: 오늘)
 *  - /diary-form?id=5   → 5번 일기 편집
 */
export default function DiaryFormScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const editingId = params.id ? Number(params.id) : null;
  const isEdit = editingId !== null;

  const db = useSQLiteContext();
  const { colors, isDark } = useTheme();

  // 날짜는 DB 와 같은 "YYYY-MM-DD" 문자열로 들고 있고, 선택기에 넘길 때만 Date 로 바꾼다
  const [date, setDate] = useState(() => toDateKey(new Date())); // D-2: 기본값 오늘
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [saving, setSaving] = useState(false);

  // ── 키보드 처리 (item-form 과 같은 방식) ─────────────────
  // 본문은 맨 아래에 있고 쓸수록 길어지므로, 키보드 높이만큼 여백을 주고 끝까지 스크롤한다
  const scrollRef = useRef<ScrollViewInstance>(null);
  const keyboardHeight = useKeyboardHeight();
  const [contentFocused, setContentFocused] = useState(false);
  // 본문의 커서 위치. 화면을 다시 그릴 필요는 없으므로 state 가 아니라 ref 에 둔다
  const cursorRef = useRef(0);

  // item-form 의 메모(200자 제한)와 달리 일기는 길다.
  // 긴 글의 "중간"을 고치는 중에 끝으로 튀면 쓰던 줄이 사라지므로, 커서가 맨 끝일 때만 따라간다
  const shouldFollowEnd = () =>
    contentFocused && cursorRef.current >= content.length;

  const scrollToContent = () => {
    if (shouldFollowEnd()) scrollRef.current?.scrollToEnd({ animated: true });
  };

  // 제목을 쓰다가(키보드가 이미 떠 있는 채로) 본문으로 옮겨 온 경우
  useEffect(() => {
    if (contentFocused && keyboardHeight > 0 && cursorRef.current >= content.length) {
      scrollRef.current?.scrollToEnd({ animated: true });
    }
    // content 는 일부러 뺐다: 글자를 칠 때마다가 아니라 "포커스/키보드가 바뀔 때"만 실행하려는 것
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentFocused, keyboardHeight]);

  // 편집이면 기존 내용을 한 번 불러와 채운다
  useEffect(() => {
    if (editingId === null) return;
    let active = true;
    (async () => {
      const entry = await getEntry(db, editingId);
      if (!active || !entry) return;
      setDate(entry.date);
      setTitle(entry.title);
      setContent(entry.content);
    })();
    return () => {
      active = false;
    };
  }, [db, editingId]);

  const trimmedTitle = title.trim();
  const canSave = trimmedTitle.length > 0 && !saving;

  const handleSave = async () => {
    if (!canSave) return;
    setSaving(true);
    // 본문은 Markdown 내보내기(F-1)를 위해 손대지 않고 "순수 텍스트" 그대로 저장.
    // 끝에 붙은 빈 줄만 정리한다 (앞쪽 들여쓰기는 의도일 수 있으므로 trimEnd)
    const input = { date, title: trimmedTitle, content: content.trimEnd() };
    try {
      if (editingId !== null) await updateEntry(db, editingId, input);
      else await createEntry(db, input);
      router.back();
    } catch (e) {
      Alert.alert("저장하지 못했어요", String(e));
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (editingId === null) return;
    Alert.alert("일기 삭제", `'${trimmedTitle}' 일기를 삭제할까요?`, [
      { text: "취소", style: "cancel" },
      {
        text: "삭제",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteEntry(db, editingId);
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
      <Stack.Screen options={{ title: isEdit ? "일기 편집" : "일기 쓰기" }} />
      <ScrollView
        ref={scrollRef}
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: spacing.xxl + keyboardHeight },
        ]}
        // 키보드가 떠 있어도 버튼·날짜를 한 번에 누를 수 있게 (첫 탭이 키보드 닫기로 먹히지 않음)
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={scrollToContent}
      >
        <FormField label="날짜">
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
            <ThemedText variant="subtitle">{formatDiaryDate(date)}</ThemedText>
          </Pressable>
          {showDatePicker && (
            <DateTimePicker
              value={fromDateKey(date)}
              mode="date"
              presentation="dialog"
              accentColor={colors.primary}
              themeVariant={isDark ? "dark" : "light"}
              onValueChange={(_event, picked) => {
                setShowDatePicker(false);
                setDate(toDateKey(picked));
              }}
              onDismiss={() => setShowDatePicker(false)}
            />
          )}
        </FormField>

        <FormField label="제목">
          <TextField
            value={title}
            onChangeText={setTitle}
            placeholder="오늘을 한 줄로"
            autoFocus={!isEdit}
            maxLength={60}
          />
        </FormField>

        <FormField label="내용">
          <TextField
            value={content}
            onChangeText={setContent}
            placeholder="오늘 있었던 일, 느낀 점을 자유롭게 적어 보세요."
            onFocus={() => setContentFocused(true)}
            onBlur={() => setContentFocused(false)}
            onSelectionChange={(e) => {
              cursorRef.current = e.nativeEvent.selection.end;
            }}
            multiline
            style={styles.body}
          />
        </FormField>

        <View style={styles.actions}>
          <AppButton title="저장" onPress={handleSave} disabled={!canSave} />
          {isEdit && (
            <AppButton title="일기 삭제" variant="ghost" onPress={handleDelete} />
          )}
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.xl },
  dateButton: {
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
  },
  // 일기 본문은 길게 쓰므로 기본(96)보다 넉넉하게. 줄 간격도 살짝 띄워 읽기 편하게
  body: { minHeight: 240, lineHeight: 22 },
  actions: { gap: spacing.md, marginTop: spacing.md },
});
