import { getSetting, setSetting } from "@/db/repositories/setting-repo";
import { radius, spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { GOAL_MAX_LENGTH, normalizeGoal } from "@/utils/goal";
import { useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useRef, useState } from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";
import { Card } from "./card";
import { TextField } from "./text-field";
import { ThemedText } from "./themed-text";

/**
 * 오늘 화면 맨 위의 "지금 목표" 한 줄.
 *  - 비어 있으면 입력칸, 적으면 카드로 보여 준다.
 *  - 문장을 누르면 그 자리에서 고치고, [완료]를 누르면 지운다 (기록은 남기지 않는다).
 */
export function GoalCard() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const [goal, setGoal] = useState("");
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState(false);
  const [loaded, setLoaded] = useState(false);
  // 키보드의 완료를 누르면 곧이어 blur 도 온다 → 같은 내용을 두 번 저장하지 않도록 표시
  const submittedRef = useRef(false);

  // 백업을 불러오고 돌아오는 경우도 있으므로 화면이 보일 때마다 읽는다
  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        const saved = await getSetting(db, "today.goal");
        if (!active) return;
        setGoal(saved);
        setLoaded(true);
      })();
      return () => {
        active = false;
      };
    }, [db]),
  );

  const save = async (value: string) => {
    const next = normalizeGoal(value);
    const prev = goal;
    setGoal(next); // 화면 먼저 바꾸고
    setDraft("");
    setEditing(false);
    try {
      await setSetting(db, "today.goal", next); // DB 에 저장
    } catch (e) {
      setGoal(prev); // 실패하면 되돌린다
      Alert.alert("저장하지 못했어요", String(e));
    }
  };

  if (!loaded) return null;

  // 입력 모드: 목표가 없거나, 고치는 중
  if (!goal || editing) {
    return (
      <View style={styles.wrap}>
        <TextField
          value={draft}
          onChangeText={setDraft}
          placeholder="지금 당장 무엇을 할지 잊지 말아요."
          maxLength={GOAL_MAX_LENGTH}
          returnKeyType="done"
          autoFocus={editing}
          onSubmitEditing={() => {
            submittedRef.current = true;
            save(draft);
          }}
          onBlur={() => {
            if (submittedRef.current) {
              submittedRef.current = false;
              return;
            }
            // 다른 곳을 눌러 키보드가 닫혀도, 적은 내용이 있으면 저장한다
            const next = normalizeGoal(draft);
            if (next && next !== goal) save(next);
            else setEditing(false);
          }}
          accessibilityLabel="지금 목표 입력"
        />
      </View>
    );
  }

  return (
    <Card style={[styles.card, { borderColor: colors.primary }]}>
      <Pressable
        style={styles.body}
        onPress={() => {
          setDraft(goal);
          setEditing(true);
        }}
        accessibilityRole="button"
        accessibilityHint="눌러서 목표 고치기"
      >
        <ThemedText variant="caption" muted>
          지금 목표
        </ThemedText>
        <ThemedText variant="subtitle">{goal}</ThemedText>
      </Pressable>
      <Pressable
        onPress={() => save("")}
        accessibilityRole="button"
        accessibilityLabel="목표 완료"
        hitSlop={8}
        style={({ pressed }) => [
          styles.doneButton,
          { backgroundColor: colors.primary, opacity: pressed ? 0.7 : 1 },
        ]}
      >
        <ThemedText variant="caption" style={{ color: colors.onPrimary }}>
          완료
        </ThemedText>
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.lg },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderWidth: 2,
    marginBottom: spacing.lg,
  },
  body: { flex: 1, gap: 2 },
  doneButton: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
  },
});
