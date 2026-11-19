import { useEffect, useState } from "react";
import { AppState } from "react-native";

/** 다음 "정각 분"(초가 0 이 되는 순간)까지 남은 밀리초 */
function msUntilNextMinute(date: Date): number {
  return 60_000 - (date.getSeconds() * 1000 + date.getMilliseconds());
}

/**
 * 현재 시각. 매 분 0초마다, 그리고 앱이 다시 화면에 나올 때 갱신된다.
 *
 * - setInterval(60초) 대신 "다음 정각 분까지" setTimeout 을 반복한다.
 *   그래야 07:00:00 에 정확히 바뀐다 (interval 은 시작 시점에 따라 최대 59초 늦을 수 있음).
 * - 앱이 백그라운드에 있는 동안 타이머는 멈추므로, 돌아왔을 때(AppState "active") 즉시 갱신한다.
 */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;

    const tick = () => {
      const current = new Date();
      setNow(current);
      timer = setTimeout(tick, msUntilNextMinute(current));
    };

    timer = setTimeout(tick, msUntilNextMinute(new Date()));

    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        clearTimeout(timer);
        tick();
      }
    });

    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, []);

  return now;
}
