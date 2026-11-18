import { Screen } from "@/components/screen";
import { ThemedText } from "@/components/themed-text";

export default function DiaryScreen() {
  return (
    <Screen>
      <ThemedText variant="title">일기 목록</ThemedText>
      <ThemedText muted>아직 작성한 일기가 없어요.</ThemedText>
    </Screen>
  );
}
