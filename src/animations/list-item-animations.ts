import { cubicBezier, Easing, FadeOut, LinearTransition } from "react-native-reanimated";

/*
 * 목록 항목 애니메이션 설정을 한곳에 모은 파일.
 * 화면·계산 코드는 이 값들만 가져다 쓰므로, 속도나 종류를 바꿀 때는 여기만 고치면 된다.
 *
 * - 빌더(LinearTransition 등)는 렌더마다 새로 만들면 비용이 들어서 모듈 범위에 한 번만 만든다.
 * - 휴대폰 설정의 "애니메이션 줄이기"를 켜면 Reanimated 가 기본으로 움직임을 생략한다 (ReduceMotion.System).
 */

/** 화면 안에서 위치가 바뀌는 움직임 (정렬로 자리 이동) */
const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);
/** 나타나고 사라지는 움직임 */
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
/** CSS 트랜지션(스타일 값 변화)용 ease-out */
export const CSS_EASE_OUT = cubicBezier(0.23, 1, 0.32, 1);

/** 삭제된 항목이 옅어지며 사라지는 시간 */
export const ITEM_EXIT_MS = 200;
/** 남은 항목이 새 자리로 미끄러지는 시간 */
export const ITEM_MOVE_MS = 280;
/** "방금 바뀐 항목" 강조가 유지되는 시간 */
export const HIGHLIGHT_MS = 1000;
/** 강조가 켜지고 꺼지는 시간 */
export const HIGHLIGHT_FADE_MS = 250;

/** 정렬·삭제로 자리가 바뀔 때 (남은 항목이 비켜 주거나 따라 올라옴) */
export const ITEM_LAYOUT = LinearTransition.duration(ITEM_MOVE_MS).easing(EASE_IN_OUT);

/** 항목이 목록에서 빠질 때 */
export const ITEM_EXITING = FadeOut.duration(ITEM_EXIT_MS).easing(EASE_OUT);

/**
 * 삭제 직후용: 지워진 항목이 다 사라진 뒤에(ITEM_EXIT_MS) 남은 항목이 올라오게 한다.
 * 동시에 움직이면 사라지는 카드와 올라오는 카드가 겹쳐 무슨 일인지 알기 어렵다.
 */
export const ITEM_LAYOUT_AFTER_EXIT = LinearTransition.duration(ITEM_MOVE_MS)
  .easing(EASE_IN_OUT)
  .delay(ITEM_EXIT_MS);
