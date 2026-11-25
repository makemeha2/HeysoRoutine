import { AppButton } from "@/components/app-button";
import { CheckCircle } from "@/components/check-circle";
import { EmptyState } from "@/components/empty-state";
import { Screen } from "@/components/screen";
import { TextField } from "@/components/text-field";
import { ThemedText } from "@/components/themed-text";
import {
  addTodo,
  clearDoneTodos,
  deleteGroup,
  deleteTodo,
  listGroupsWithTodos,
  setTodoDone,
  type TodoGroupWithTodos,
} from "@/db/repositories/todo-repo";
import type { Todo, TodoGroup } from "@/db/types";
import { useKeyboardHeight } from "@/hooks/use-keyboard-height";
import { radius, spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { sortTodos } from "@/utils/todo-sort";
import { router, useFocusEffect } from "expo-router";
import { useBottomTabBarHeight } from "expo-router/tabs";
import { useSQLiteContext } from "expo-sqlite";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCallback, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, View } from "react-native";

/**
 * ToDo 탭: 모든 그룹을 한 화면에 묶음으로 보여 준다.
 * 할 일은 적고 → 체크하고 → 지우면 끝 (기록은 남기지 않는다).
 */
export default function TodoScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const [groups, setGroups] = useState<TodoGroupWithTodos[]>([]);
  const [loaded, setLoaded] = useState(false);

  // 할 일을 추가할 그룹 (null 이면 아래 입력 줄을 숨김)
  const [addingTo, setAddingTo] = useState<TodoGroup | null>(null);
  const [draft, setDraft] = useState("");

  // 아래 입력 줄을 키보드 바로 위에 띄우기 위한 여백.
  //  - Android 가 알려 주는 키보드 높이는 아래 내비게이션 바 높이를 이미 뺀 값이고,
  //  - 탭 바 높이에는 내비게이션 바 높이가 들어 있다.
  //  → 화면 맨 아래 기준 키보드 높이(키보드 + 내비게이션 바)에서 탭 바 높이를 뺀다
  const keyboardHeight = useKeyboardHeight();
  const tabBarHeight = useBottomTabBarHeight();
  const insets = useSafeAreaInsets();
  const keyboardInset =
    keyboardHeight > 0 ? Math.max(0, keyboardHeight + insets.bottom - tabBarHeight) : 0;

  const reload = useCallback(async () => {
    const list = await listGroupsWithTodos(db);
    setGroups(list);
    setLoaded(true);
  }, [db]);

  // 그룹 모달에서 돌아오면 바뀌어 있어야 하므로 포커스될 때마다 불러온다
  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        const list = await listGroupsWithTodos(db);
        if (!active) return;
        setGroups(list);
        setLoaded(true);
      })();
      return () => {
        active = false;
      };
    }, [db]),
  );

  /** 한 그룹의 할 일 목록만 바꾼다 (화면 먼저 → DB 는 나중, 실패하면 다시 불러오기) */
  const updateTodos = (groupId: number, change: (todos: Todo[]) => Todo[]) => {
    setGroups((prev) =>
      prev.map((g) => (g.group.id === groupId ? { ...g, todos: sortTodos(change(g.todos)) } : g)),
    );
  };

  const failed = (e: unknown) => {
    Alert.alert("저장하지 못했어요", String(e));
    reload().catch((err) => console.warn("[ToDo] 다시 불러오기 실패", err));
  };

  const toggle = async (todo: Todo) => {
    const done = !todo.done;
    const at = Date.now();
    updateTodos(todo.groupId, (list) =>
      list.map((t) => (t.id === todo.id ? { ...t, done, doneAt: done ? at : null } : t)),
    );
    try {
      await setTodoDone(db, todo.id, done, at);
    } catch (e) {
      failed(e);
    }
  };

  const remove = async (todo: Todo) => {
    updateTodos(todo.groupId, (list) => list.filter((t) => t.id !== todo.id));
    try {
      await deleteTodo(db, todo.id);
    } catch (e) {
      failed(e);
    }
  };

  const clearDone = async (groupId: number) => {
    updateTodos(groupId, (list) => list.filter((t) => !t.done));
    try {
      await clearDoneTodos(db, groupId);
    } catch (e) {
      failed(e);
    }
  };

  /** 그룹에 할 일 하나 추가 (DB 저장 후 화면에 붙인다) */
  const addTitle = async (groupId: number, title: string) => {
    try {
      const todo = await addTodo(db, groupId, title);
      updateTodos(groupId, (list) => [...list, todo]);
    } catch (e) {
      failed(e);
    }
  };

  /** 입력 줄에서 완료: 적은 게 있으면 추가하고 입력 줄은 열어 둔다 (연속으로 적기) */
  const submitDraft = (keepOpen: boolean) => {
    const title = draft.trim();
    const target = addingTo;
    if (!target || !title) {
      if (!keepOpen || !title) setAddingTo(null);
      return;
    }
    setDraft("");
    if (!keepOpen) setAddingTo(null);
    addTitle(target.id, title);
  };

  /** 그룹의 [+]: 다른 그룹에 적던 내용이 있으면 먼저 그 그룹에 추가해 두고 옮긴다 */
  const startAdding = (group: TodoGroup) => {
    const pending = draft.trim();
    if (addingTo && pending) addTitle(addingTo.id, pending);
    setDraft("");
    setAddingTo(group);
  };

  const openGroupMenu = (entry: TodoGroupWithTodos) => {
    const { group, todos } = entry;
    Alert.alert(group.name, undefined, [
      {
        text: "이름 바꾸기",
        onPress: () =>
          router.push({ pathname: "/todo-group-form", params: { id: String(group.id) } }),
      },
      {
        text: "그룹 삭제",
        style: "destructive",
        onPress: () =>
          Alert.alert(
            "그룹 삭제",
            todos.length > 0
              ? `'${group.name}' 그룹과 할 일 ${todos.length}개를 지울까요?`
              : `'${group.name}' 그룹을 지울까요?`,
            [
              { text: "취소", style: "cancel" },
              {
                text: "삭제",
                style: "destructive",
                onPress: async () => {
                  if (addingTo?.id === group.id) setAddingTo(null);
                  setGroups((prev) => prev.filter((g) => g.group.id !== group.id));
                  try {
                    await deleteGroup(db, group.id);
                  } catch (e) {
                    failed(e);
                  }
                },
              },
            ],
          ),
      },
      { text: "취소", style: "cancel" },
    ]);
  };

  const openNewGroup = () => router.push("/todo-group-form");

  if (!loaded) return <Screen>{null}</Screen>;

  if (groups.length === 0) {
    return (
      <Screen>
        <EmptyState
          message={"아직 그룹이 없어요.\n그룹을 만들고 할 일을 적어 볼까요?"}
          actionLabel="그룹 만들기"
          onAction={openNewGroup}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.list}
        // 입력 줄이 떠 있을 때 체크·삭제를 눌러도 키보드 닫기로 먹히지 않게
        keyboardShouldPersistTaps="handled"
      >
        {groups.map((entry) => (
          <GroupSection
            key={entry.group.id}
            entry={entry}
            adding={addingTo?.id === entry.group.id}
            onAdd={() => startAdding(entry.group)}
            onMenu={() => openGroupMenu(entry)}
            onClearDone={() => clearDone(entry.group.id)}
            onToggle={toggle}
            onRemove={remove}
          />
        ))}
        <AppButton title="+ 새 그룹" variant="ghost" onPress={openNewGroup} />
      </ScrollView>

      {addingTo && (
        // 화면 아래 입력 줄: 어느 그룹에 추가하는지 보여 주고, 키보드 바로 위에 붙는다
        <View
          style={[
            styles.inputBar,
            { borderColor: colors.border, marginBottom: keyboardInset },
          ]}
        >
          <ThemedText variant="caption" muted>
            {addingTo.name}에 추가
          </ThemedText>
          <TextField
            // 그룹을 바꾸면 입력칸을 새로 만들어 autoFocus 로 키보드를 다시 띄운다
            key={addingTo.id}
            value={draft}
            onChangeText={setDraft}
            placeholder="할 일 입력 후 완료"
            autoFocus
            maxLength={100}
            returnKeyType="done"
            // 완료를 눌러도 키보드를 닫지 않고 다음 할 일을 바로 적을 수 있게
            submitBehavior="submit"
            onSubmitEditing={() => submitDraft(true)}
            onBlur={() => submitDraft(false)}
            accessibilityLabel={`${addingTo.name} 그룹에 할 일 추가`}
          />
        </View>
      )}
    </Screen>
  );
}

/* ───────────── 화면 안에서만 쓰는 작은 컴포넌트들 ───────────── */

function GroupSection({
  entry,
  adding,
  onAdd,
  onMenu,
  onClearDone,
  onToggle,
  onRemove,
}: {
  entry: TodoGroupWithTodos;
  adding: boolean;
  onAdd: () => void;
  onMenu: () => void;
  onClearDone: () => void;
  onToggle: (todo: Todo) => void;
  onRemove: (todo: Todo) => void;
}) {
  const { colors } = useTheme();
  const { group, todos } = entry;
  const hasDone = todos.some((t) => t.done);

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <ThemedText variant="subtitle" style={styles.groupName} numberOfLines={1}>
          {group.name}
        </ThemedText>
        {hasDone && <HeaderButton label="완료 지우기" onPress={onClearDone} />}
        <HeaderButton
          label="+"
          onPress={onAdd}
          accessibilityLabel={`${group.name} 그룹에 할 일 추가`}
          highlighted={adding}
        />
        <HeaderButton label="⋯" onPress={onMenu} accessibilityLabel={`${group.name} 그룹 메뉴`} />
      </View>

      <View
        style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.border }]}
      >
        {todos.length === 0 ? (
          <Pressable onPress={onAdd} style={styles.emptyRow}>
            <ThemedText muted>+ 할 일 추가</ThemedText>
          </Pressable>
        ) : (
          todos.map((todo, i) => (
            <View
              key={todo.id}
              style={[
                styles.row,
                i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
              ]}
            >
              <Pressable
                onPress={() => onToggle(todo)}
                style={styles.rowMain}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: todo.done }}
              >
                <CheckCircle checked={todo.done} />
                <ThemedText
                  muted={todo.done}
                  style={[styles.title, todo.done && styles.doneTitle]}
                >
                  {todo.title}
                </ThemedText>
              </Pressable>
              <Pressable
                onPress={() => onRemove(todo)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`'${todo.title}' 지우기`}
                style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
              >
                <ThemedText muted style={styles.remove}>
                  ✕
                </ThemedText>
              </Pressable>
            </View>
          ))
        )}
      </View>
    </View>
  );
}

function HeaderButton({
  label,
  onPress,
  accessibilityLabel,
  highlighted = false,
}: {
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
  highlighted?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [
        styles.headerButton,
        {
          borderColor: highlighted ? colors.primary : colors.border,
          opacity: pressed ? 0.6 : 1,
        },
      ]}
    >
      <ThemedText variant="caption" style={{ color: highlighted ? colors.primary : colors.text }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.xl, paddingBottom: spacing.lg },
  section: { gap: spacing.sm },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  groupName: { flex: 1 },
  headerButton: {
    minWidth: 32,
    alignItems: "center",
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  group: {
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  rowMain: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.md },
  title: { flex: 1 },
  doneTitle: { textDecorationLine: "line-through" },
  remove: { fontSize: 16, paddingHorizontal: spacing.xs },
  emptyRow: { padding: spacing.md },
  inputBar: {
    gap: spacing.xs,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
