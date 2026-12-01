import { listDdays } from "@/db/repositories/dday-repo";
import type { Dday } from "@/db/types";
import { hasDdayToday } from "@/dday/dday-calc";
import { toDateKey } from "@/utils/date";
import { useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useMemo, useState } from "react";
import { useNow } from "./use-now";

/**
 * 디데이 탭 뱃지를 보여 줄지 (DD-11~13).
 *  - 목록은 "탭 화면 묶음"이 다시 보일 때마다 불러온다. 편집 모달·설정(백업 복원)에서 돌아오면 바뀐 내용이 반영된다.
 *  - 오늘 날짜는 useNow 기준이라 앱이 다시 앞으로 올 때 갱신된다. 날짜(일)가 바뀔 때만 다시 계산한다.
 */
export function useDdayBadge(): boolean {
  const db = useSQLiteContext();
  const [ddays, setDdays] = useState<Dday[]>([]);
  const today = toDateKey(useNow());

  useFocusEffect(
    useCallback(() => {
      let active = true;
      listDdays(db)
        .then((list) => {
          if (active) setDdays(list);
        })
        .catch((e) => console.warn("[디데이] 뱃지 계산 실패", e));
      return () => {
        active = false;
      };
    }, [db]),
  );

  return useMemo(() => hasDdayToday(ddays, today), [ddays, today]);
}
