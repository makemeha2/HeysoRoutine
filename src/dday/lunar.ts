import KoreanLunarCalendar from "korean-lunar-calendar";

const pad2 = (n: number) => String(n).padStart(2, "0");

export type LunarToSolarResult =
  | { ok: true; solarDate: string } // "YYYY-MM-DD"
  | { ok: false; message: string };

/**
 * "양력보기": 저장된 음력 날짜의 월·일을 "음력 year 년"에 대입해 양력으로 바꾼다.
 *  - 윤달은 입력받지 않으므로 평달로 계산한다 (DD-2).
 *  - 음력 12월 같은 연말 날짜는 양력으로 다음 해가 될 수 있다.
 *  - 결과는 화면에만 잠깐 보여 주고 저장하지 않는다.
 */
export function lunarToSolar(lunarDate: string, year: number): LunarToSolarResult {
  const [, m, d] = lunarDate.split("-").map(Number);
  const calendar = new KoreanLunarCalendar();

  if (!calendar.setLunarDate(year, m, d, false)) {
    // 그해 그 달에 30일이 없는 경우인지, 변환 범위(음력 2050년 11월까지)를 벗어났는지 구분한다
    if (d === 30 && calendar.setLunarDate(year, m, 29, false)) {
      return { ok: false, message: `${year}년 음력 ${m}월은 29일까지라 양력으로 바꿀 수 없어요.` };
    }
    return { ok: false, message: "변환할 수 없는 연도예요." };
  }

  const s = calendar.getSolarCalendar();
  return { ok: true, solarDate: `${s.year}-${pad2(s.month)}-${pad2(s.day)}` };
}
