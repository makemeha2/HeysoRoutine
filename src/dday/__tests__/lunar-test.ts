import { lunarToSolar } from "../lunar";

describe("lunarToSolar (양력보기)", () => {
  test("설날·추석: 알려진 양력 날짜와 같다", () => {
    expect(lunarToSolar("1955-01-01", 2026)).toEqual({ ok: true, solarDate: "2026-02-17" });
    expect(lunarToSolar("1990-08-15", 2026)).toEqual({ ok: true, solarDate: "2026-09-25" });
  });

  test("저장된 연도는 무시하고 넘겨받은 해로 계산한다", () => {
    expect(lunarToSolar("1955-08-15", 2026)).toEqual(lunarToSolar("2000-08-15", 2026));
  });

  test("음력 12월은 양력으로 다음 해가 될 수 있다", () => {
    expect(lunarToSolar("1955-12-13", 2026)).toEqual({ ok: true, solarDate: "2027-01-20" });
  });

  test("그해 그 달에 30일이 없으면 안내 문구", () => {
    const r = lunarToSolar("1955-02-30", 2026);
    expect(r).toEqual({ ok: false, message: "2026년 음력 2월은 29일까지라 양력으로 바꿀 수 없어요." });
  });

  test("변환 범위를 벗어난 해면 안내 문구", () => {
    expect(lunarToSolar("1955-01-01", 2051)).toEqual({
      ok: false,
      message: "변환할 수 없는 연도예요.",
    });
  });
});
