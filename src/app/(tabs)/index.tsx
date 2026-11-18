import { EmptyState } from "@/components/empty-state";
import { Screen } from "@/components/screen";
import { router } from "expo-router";

export default function TodayScreen() {
  return (
    <Screen>
      <EmptyState
        message={"오늘의 루틴이 없어요.\n루틴을 만들어 볼까요?"}
        actionLabel="루틴 만들기"
        onAction={() => router.push("/routine-form")}
      />
    </Screen>
  );
}
