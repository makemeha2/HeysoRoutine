import type { SQLiteDatabase } from "expo-sqlite";

/**
 * 앱 설정 (key → JSON 값).
 * 키를 한곳에 모아 두어 오타를 막고, 각 값의 타입과 기본값을 함께 정한다.
 */
export type SettingValues = {
  "calendar.enabled": boolean; // 캘린더 일정 보기
  "calendar.ids": string[]; // 보여 줄 캘린더 ID 목록
  "today.routineOnly": boolean; // 오늘 화면에서 루틴만 보기
  "today.goal": string; // 오늘 화면의 "지금 목표" 한 줄 (비어 있으면 없음)
};

export type SettingKey = keyof SettingValues;

const DEFAULTS: SettingValues = {
  "calendar.enabled": false,
  "calendar.ids": [],
  "today.routineOnly": false,
  "today.goal": "",
};

export async function getSetting<K extends SettingKey>(
  db: SQLiteDatabase,
  key: K,
): Promise<SettingValues[K]> {
  const row = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM app_setting WHERE key = ?",
    key,
  );
  if (!row) return DEFAULTS[key];
  try {
    return JSON.parse(row.value) as SettingValues[K];
  } catch {
    return DEFAULTS[key]; // 깨진 값이면 기본값
  }
}

export async function setSetting<K extends SettingKey>(
  db: SQLiteDatabase,
  key: K,
  value: SettingValues[K],
) {
  await db.runAsync(
    `INSERT INTO app_setting (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    key,
    JSON.stringify(value),
  );
}
