import { useEffect, useState } from "react";
import { Keyboard } from "react-native";

/**
 * 지금 화면에 올라와 있는 키보드의 높이(dp). 키보드가 없으면 0.
 *
 * Android 는 화면을 상태 바/내비게이션 바 뒤까지 그리는 edge-to-edge 방식이라
 * 키보드가 올라와도 화면이 저절로 줄어들지 않을 수 있다.
 * 그래서 키보드 높이를 직접 알아내 그만큼 여백을 주는 데 쓴다.
 */
export function useKeyboardHeight() {
  const [height, setHeight] = useState(0);

  useEffect(() => {
    // Android 에서는 "Will" 이벤트가 오지 않으므로 "Did" 이벤트를 쓴다
    const showSub = Keyboard.addListener("keyboardDidShow", (e) =>
      setHeight(e.endCoordinates.height),
    );
    const hideSub = Keyboard.addListener("keyboardDidHide", () => setHeight(0));

    // 화면이 사라질 때 구독 해제 (해제하지 않으면 메모리 누수)
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  return height;
}
