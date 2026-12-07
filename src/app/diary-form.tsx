import { AppButton } from "@/components/app-button";
import { FormField } from "@/components/form-field";
import { RevertButton } from "@/components/revert-button";
import { TextField } from "@/components/text-field";
import { ThemedText } from "@/components/themed-text";
import {
  createEntry,
  deleteEntry,
  getEntry,
  updateEntry,
} from "@/db/repositories/diary-repo";
import { useKeyboardHeight } from "@/hooks/use-keyboard-height";
import { useSaveOnLeave } from "@/hooks/use-save-on-leave";
import { radius, spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { formatDiaryDate, fromDateKey, toDateKey } from "@/utils/date";
import { DateTimePicker } from "@expo/ui/community/datetime-picker";
import { router, Stack, useLocalSearchParams, usePreventRemove } from "expo-router";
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

type Snapshot = { date: string; title: string; content: string };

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

  // ── 저장하지 않은 내용 확인 ──────────────────────────────
  // "처음 상태"를 기억해 두고 지금 입력값과 비교한다.
  //  - 새 일기: 오늘 날짜 + 빈 제목/본문
  //  - 편집: DB 에서 불러온 값 (불러오기 전엔 null → 비교하지 않음)
  const [initial, setInitial] = useState<Snapshot | null>(() =>
    isEdit ? null : { date, title: "", content: "" },
  );
  // 저장·삭제·"나가기"를 고른 뒤에는 더 막지 않는다
  const [leaving, setLeaving] = useState(false);

  // ── 편집: 저장 버튼 또는 화면을 나갈 때 고친 내용을 저장 ──────
  const autosave = useSaveOnLeave<Snapshot>({
    enabled: isEdit,
    initial,
    // 저장할 때와 같은 정리(제목 앞뒤 공백, 본문 끝 빈 줄)를 한 값으로 비교
    current: { date, title: title.trim(), content: content.trimEnd() },
    // 제목이 비어도 본문을 잃지 않도록 날짜로 채워 저장하므로, 막는 경우가 없다
    validate: () => null,
    save: async (v) => {
      if (editingId === null) return;
      const filledTitle = v.title || defaultTitle(v.date);
      await updateEntry(db, editingId, { ...v, title: filledTitle });
      if (!v.title) {
        return `제목이 비어 있어 '${filledTitle}'(으)로 저장했어요`;
      }
    },
    onRevert: (v) => {
      setDate(v.date);
      setTitle(v.title);
      setContent(v.content);
    },
  });

  // ── 새 일기: 저장하지 않은 내용 확인 ──────
  const isDirty =
    !isEdit &&
    initial !== null &&
    (date !== initial.date ||
      title !== initial.title ||
      content !== initial.content);

  // 화면이 "없어지려는" 순간(헤더 뒤로, 안드로이드 뒤로 버튼, 모달 쓸어내리기 등)을 가로챈다.
  // 내부적으로 React Navigation 의 beforeRemove 이벤트를 쓰는 훅이다.
  const disablePrevention = usePreventRemove(isDirty && !leaving, ({ repeat }) => {
    Alert.alert("저장하지 않은 내용이 있어요", "작성 중인 내용을 버리고 나갈까요?", [
      { text: "계속 쓰기", style: "cancel" },
      {
        text: "나가기",
        style: "destructive",
        onPress: () => {
          setLeaving(true);
          repeat(); // 막아 두었던 "뒤로 가기"를 다시 실행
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
      // 비교는 저장할 때와 같은 정리를 한 값으로 한다
      setInitial({
        date: entry.date,
        title: entry.title.trim(),
        content: entry.content.trimEnd(),
      });
    })();
    return () => {
      active = false;
    };
  }, [db, editingId]);

  const trimmedTitle = title.trim();
  // 편집은 제목이 비어도 날짜로 채워 저장하므로 막지 않는다
  const canSave = (isEdit || trimmedTitle.length > 0) && !saving && !autosave.saving;

  const handleSave = async () => {
    if (!canSave) return;
    if (isEdit) {
      await autosave.saveAndLeave();
      return;
    }
    setSaving(true);
    // 본문은 Markdown 내보내기(F-1)를 위해 손대지 않고 "순수 텍스트" 그대로 저장.
    // 끝에 붙은 빈 줄만 정리한다 (앞쪽 들여쓰기는 의도일 수 있으므로 trimEnd)
    const input = { date, title: trimmedTitle, content: content.trimEnd() };
    try {
      await createEntry(db, input);
      leave();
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
      <Stack.Screen
        options={{
          title: isEdit ? "일기 편집" : "일기 쓰기",
          headerRight: isEdit
            ? () => <RevertButton enabled={autosave.isDirty} onPress={autosave.revert} />
            : undefined,
        }}
      />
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

        <FormField label="내용" hint={`${content.length.toLocaleString()}자`}>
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

/** 편집 중 제목을 비웠을 때 채울 제목. 예) "12월 7일 월요일 일기" */
function defaultTitle(dateKey: string) {
  return `${formatDiaryDate(dateKey)} 일기`;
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
