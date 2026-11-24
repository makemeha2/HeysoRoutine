# 기기 캘린더(구글 캘린더) 연동 설계

## 목적
오늘 화면 하나만 보고 하루 일정을 파악하게 한다. 폰에 동기화된 구글 캘린더 일정을 루틴 항목 사이에 시간 순서대로 끼워 보여 준다.
캘린더 일정은 루틴과 구분되게 표시하고, 완료 체크는 하지 않는다.

## 목표 / 하지 않을 것
- 목표
  - 설정에서 연동을 켜고 끈다. 켤 때 캘린더 권한을 요청하고, 보여 줄 캘린더를 고른다.
  - 오늘 화면에 루틴과 일정을 합쳐서 시간순으로 보여 준다.
  - 아래로 당겨서 새로고침할 수 있다.
  - '루틴만' 보기로 전환할 수 있다.
- 하지 않을 것
  - 캘린더 일정 만들기·고치기
  - 캘린더 일정 알림 (구글 캘린더가 이미 알려 준다)
  - Google Calendar REST API, OAuth
  - iOS 대응
- 실패로 볼 경우
  - 연동을 켰다는 이유로 루틴 체크 흐름이 느려지거나 헷갈리는 것
  - 완료 개수에 일정이 섞이는 것

## 접근 방식 (선택됨: A)
- **A. 기기 캘린더 읽기 (`expo-calendar`) — 선택**
  - 폰에 이미 동기화된 데이터를 로컬에서 읽는다.
  - 로그인, 토큰, 네트워크, 할당량이 필요 없다.
- B. Google Calendar REST API
  - OAuth, 토큰 갱신, 앱 검증(테스트 상태에서는 7일마다 토큰 만료) 부담이 크다.
  - 개인용 Android 앱에는 이득이 없다.

## 제약
- `npx expo install expo-calendar`. app.json `android.permissions` 에 `android.permission.READ_CALENDAR` 를 추가한다.
- Expo Go 에서는 동작하지 않는다. 확인하려면 개발 빌드나 APK 를 다시 빌드해야 한다.
- SDK 58 의 새 API(`Calendar.requestCalendarPermissions`, `Calendar.getCalendars`, `Calendar.listEvents`)를 쓴다.
  레거시 `*Async` 함수는 쓰지 않는다.
- 캘린더가 바뀌었다는 알림 API 는 없다. 필요할 때 다시 읽는다.

## 설계

### 설정 저장 — DB v3
- 테이블: `app_setting(key TEXT PRIMARY KEY, value TEXT NOT NULL)`
- `src/db/repositories/setting-repo.ts`: `getSetting(db, key)`, `setSetting(db, key, value)`. 값은 JSON 문자열로 저장한다.
- 키
  - `calendar.enabled`: boolean
  - `calendar.ids`: string[]
  - `today.routineOnly`: boolean
- `backup.ts` 의 `REQUIRED_TABLES` 에 `3: [...v2, "app_setting"]` 를 추가한다. v1·v2 백업은 메모리 사본에서 v3 로 올라가므로 그대로 불러올 수 있다.
- 다른 폰 백업을 불러오면 그 폰의 캘린더 ID 가 들어온다. 지금 기기에 없는 ID 는 조회할 때 무시한다.

### 캘린더 읽기 — `src/calendar/device-calendar.ts`
- `listSelectableCalendars()`
  - 권한이 있을 때 `getCalendars()` 결과를 계정 이름(`source.name`) 순으로 정렬해 돌려준다.
  - 각 항목: `{ id, title, color, accountName }`
- `loadTodayEvents(dateKey, calendarIds)`
  - 그날 00:00~24:00 범위로 `listEvents` 를 부른다. 지금 기기에 있는 캘린더 ID 만 넘긴다.
  - 결과를 `TodayCalendarEvent` 로 바꿔서 돌려준다: `{ id, title, color, allDay, startMinute, endMinute, location }`
  - 어제 시작했거나 내일 끝나는 일정은 0~1440분으로 잘라서 시작·끝 분을 계산한다.
  - 상태가 취소(canceled)인 일정은 뺀다.
- **캐시**
  - 모듈 안 메모리에 `dateKey + 캘린더ID 목록` 을 키로 두고 결과를 보관한다.
  - 오늘 화면에 들어올 때는 캐시를 쓰고, 날짜가 바뀌거나 새로고침하거나 설정을 바꾸면 다시 읽는다.
  - 앱을 새로 켜면 캐시가 비어 있으므로 한 번 읽는다.
  - 로컬 조회라 DB 캐시까지는 두지 않는다.

### 설정 화면 — '캘린더' 묶음 (데이터 묶음 위)
- **캘린더 일정 보기**: 스위치. 켜면 권한을 요청한다.
  - 거부하면 다시 끄고 "설정 앱에서 캘린더 권한을 허용해 주세요" 를 안내한다.
  - 다시 물을 수 없는 상태면 `Linking.openSettings()` 버튼을 보여 준다.
- **보여 줄 캘린더**: 켜져 있을 때만 보인다.
  - 계정별로 묶은 체크 목록이고, 색 점과 캘린더 이름을 보여 준다.
  - 처음 켤 때 기본값은 `isPrimary` 캘린더 전부다. 없으면 전체를 고른다.

### 오늘 화면
- 합친 목록 타입: `TodayEntry = { kind: "routine", item } | { kind: "calendar", event }`
  - 시작 분 순서로 정렬한다.
  - 시작 시각이 같으면 루틴이 먼저 온다.
- **종일 일정**: 목록 위에 "종일" 줄로 따로 모아서 보여 준다. 칩처럼 작게, 캘린더 색 점과 제목만 보여 준다.
- **캘린더 카드**
  - 루틴 카드와 같은 모양이다.
  - 색 막대는 캘린더 색을 쓴다.
  - 체크 동그라미 자리에 📅 아이콘(`calendar_today` / `calendar`)을 넣는다.
  - 메모 자리에 장소를 보여 준다.
  - 진행 중 강조(`isInProgress`)를 똑같이 적용한다.
  - 눌러도 반응하지 않는다.
- **진행 표시**: "x / y 완료" 는 루틴 항목만 센다.
- **보기 전환**
  - 헤더 줄 오른쪽에 `전체 / 루틴만` 칩 두 개를 둔다. 연동이 켜져 있을 때만 보인다.
  - 고른 값은 `today.routineOnly` 에 저장한다.
- **새로고침**
  - `FlatList` 의 `refreshControl` 로 당겨서 새로고침한다.
  - 캘린더 캐시를 무시하고 다시 읽는다. 루틴과 완료 기록도 함께 다시 읽는다.
- **루틴이 없는 날**
  - 캘린더 일정이 있으면 일정만 보여 준다.
  - 일정도 없으면 지금처럼 "루틴이 없어요" 빈 화면을 보여 준다.
  - 루틴만 보기 상태에서는 지금과 똑같이 동작한다.
- **권한이 사라진 경우** (연동은 켜져 있는데 권한을 회수한 경우)
  - 일정을 조용히 빼고, 목록 위에 "캘린더 권한이 필요해요" 안내 한 줄을 보여 준다.

## 기기에서 확인할 것
- 반복 일정이 그날의 개별 일정으로 펼쳐져 나오는지. 문서에 적혀 있지 않다. 안 펼쳐지면 그 부분만 다시 설계한다.
- `listEvents` 가 돌려주는 날짜가 ISO 문자열인지 Date 인지. 둘 다 처리하게 만든다.

## 구현하면서 정할 것
문구, 칩과 아이콘 크기, 종일 줄의 정확한 모양은 기존 테마 토큰과 컴포넌트에 맞춘다.
