import { showToast } from "@/components/toast";
import { router, usePreventRemove } from "expo-router";
import { useRef, useState } from "react";
import { Alert } from "react-native";

/*
 * 편집 화면 공통: "저장 버튼" 또는 "화면을 나갈 때" 고친 내용을 저장한다.
 *
 *  - 화면이 닫히려는 순간(헤더 뒤로, 안드로이드 뒤로 버튼, 모달 쓸어내리기, router.replace 등)을
 *    usePreventRemove 로 잠깐 막고 → 저장 → 막았던 이동을 다시 실행한다.
 *  - 고친 내용이 없으면 막지 않는다 (그냥 닫힘, 메시지 없음).
 *  - 값이 올바르지 않으면: 나갈 때는 저장하지 않고 이유를 메시지로 알린 뒤 나간다.
 *                          저장 버튼일 때는 이유를 알리고 화면에 남는다.
 *  - 저장에 실패하면(DB 오류) 알림창을 띄우고 화면에 남는다.
 *
 * 새로 만드는 화면에는 쓰지 않는다 (enabled = false). 그 화면들은 원래 방식대로 동작한다.
 */

type Options<T> = {
  /** 편집 화면이고 기존 값을 다 불러왔을 때만 true */
  enabled: boolean;
  /** 불러온 값 (되돌리기·비교 기준). 불러오기 전에는 null */
  initial: T | null;
  /** 지금 화면의 값. 비교가 정확하도록 앞뒤 공백 정리 등을 해서 넘긴다 */
  current: T;
  /** 저장할 수 없는 값이면 사용자에게 보여 줄 이유, 괜찮으면 null */
  validate: (value: T) => string | null;
  /** 실제 저장. 문자열을 돌려주면 기본 "저장했어요" 대신 그 문구를 보여 준다 */
  save: (value: T, initial: T) => Promise<string | void>;
  /** 되돌리기: 화면의 값을 initial 로 바꾼다 */
  onRevert: (initial: T) => void;
};

/** 두 값이 같은지. 화면 값은 문자열·숫자·불리언·배열로만 이루어져 JSON 비교로 충분하다 */
function isSame<T>(a: T, b: T) {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function useSaveOnLeave<T>({
  enabled,
  initial,
  current,
  validate,
  save,
  onRevert,
}: Options<T>) {
  const [saving, setSaving] = useState(false);
  // 저장·삭제가 끝나 일부러 나가는 중이면 더 막지 않는다
  const [leaving, setLeaving] = useState(false);
  // 저장 중에 뒤로가기를 또 눌러도 두 번 저장하지 않도록 (state 는 다음 그리기까지 늦게 바뀌므로 ref)
  const busyRef = useRef(false);

  const isDirty = enabled && initial !== null && !isSame(initial, current);

  /**
   * 고친 내용이 있으면 저장한다. 화면을 떠나도 되면 true.
   *  - "leave": 나가는 중. 값이 올바르지 않으면 저장 없이 나간다
   *  - "button": 저장 버튼. 값이 올바르지 않으면 화면에 남는다
   */
  const commit = async (mode: "leave" | "button"): Promise<boolean> => {
    if (busyRef.current) return false;
    if (!isDirty || initial === null) return true;

    const problem = validate(current);
    if (problem) {
      if (mode === "leave") {
        // 화면이 닫히고 아래 화면 위에 메시지가 보인다
        showToast(problem, "error");
        return true;
      }
      // 저장 버튼: 화면에 남으므로 모달·키보드에 가려지지 않는 알림창으로 알린다
      Alert.alert("저장할 수 없어요", problem);
      return false;
    }

    busyRef.current = true;
    setSaving(true);
    try {
      const message = await save(current, initial);
      showToast(message || "저장했어요");
      return true;
    } catch (e) {
      Alert.alert("저장하지 못했어요", String(e));
      return false;
    } finally {
      busyRef.current = false;
      setSaving(false);
    }
  };

  const disablePrevention = usePreventRemove(isDirty && !leaving, ({ repeat }) => {
    void (async () => {
      if (await commit("leave")) {
        setLeaving(true);
        repeat(); // 막아 두었던 이동(뒤로 가기·replace 등)을 다시 실행
      }
    })();
  });

  /** 저장하지 않고 나간다 (삭제한 뒤 등) */
  const leaveWithoutSaving = () => {
    setLeaving(true);
    disablePrevention();
    router.back();
  };

  /** 저장 버튼: 저장하고 닫는다 */
  const saveAndLeave = async () => {
    if (await commit("button")) leaveWithoutSaving();
  };

  /** 되돌리기 버튼: 확인 후 불러온 값으로 돌리고 화면에 남는다 */
  const revert = () => {
    if (!isDirty || initial === null) return;
    Alert.alert("되돌리기", "고친 내용을 처음 상태로 되돌릴까요?", [
      { text: "취소", style: "cancel" },
      { text: "되돌리기", style: "destructive", onPress: () => onRevert(initial) },
    ]);
  };

  return { isDirty, saving, saveAndLeave, leaveWithoutSaving, revert };
}
