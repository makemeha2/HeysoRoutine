# 일기 월별 보기 · 캘린더 일정 열기 · 지금 목표 · ToDo 탭 설계

## 목적

- **일기:** 일기가 쌓여도 원하는 달을 바로 찾아볼 수 있게 한다.
- **캘린더 일정:** 오늘 화면에서 일정을 누르면 원래 캘린더 앱에서 자세히 보거나 고칠 수 있게 한다.
- **짧은계획:** 기능이 무거웠다. "지금 당장의 목표" 한 줄로 줄여 오늘 화면에서 집중하게 한다.
- **ToDo:** 오늘 할 일이나 당장 떠오른 일을 그룹별로 빠르게 적고, 체크하고, 지울 수 있게 한다. 기록은 남기지 않는다.

## 목표 / 하지 않을 것

- 하지 않을 것
  - ToDo 기록·통계, 마감일, 알림, 순서 바꾸기(드래그)
  - 일기 검색
  - 캘린더 일정 고치기(캘린더 앱에 맡긴다)
  - 지금 목표 여러 개, 목표 기록
- 실패로 볼 경우
  - 짧은계획을 없애면서 기존 백업을 불러올 수 없게 되는 것
  - ToDo 를 적는 데 여러 번 눌러야 하는 것

## 접근 방식

- **ToDo 화면: B. 전체 한 화면 (선택됨)**
  - 모든 그룹을 묶음으로 쭉 보여 준다. 전체를 한눈에 볼 수 있다.
  - A(그룹 칩으로 하나씩 보기)는 적기는 빠르지만 다른 그룹을 보려면 옮겨 다녀야 한다.
- **캘린더 앱이 없을 때: 앱 안 일정 상세 창 + 구글 캘린더 설치 버튼 (제안)**
  - 플레이스토어로 바로 보내면 일정 내용을 볼 수 없다.
  - 구글 캘린더 웹은 브라우저에서 따로 로그인해야 해서 뺐다.
- **지금 목표 저장: 기존 `app_setting` 에 키 하나 (제안)**
  - 값이 한 줄이라 새 테이블은 필요 없다.

## 데이터 — DB v4 (한 번의 마이그레이션)

```sql
-- ① 진행중인 가장 최근 계획의 '할 일'을 지금 목표로 옮긴다 (없으면 아무것도 안 함)
INSERT OR REPLACE INTO app_setting (key, value)
  SELECT 'today.goal', json_quote(title) FROM plan
  WHERE status = 'in_progress' ORDER BY updated_at DESC, id DESC LIMIT 1;
DROP TABLE plan;

-- ② ToDo
CREATE TABLE todo_group (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT    NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE todo (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id   INTEGER NOT NULL REFERENCES todo_group(id) ON DELETE CASCADE,
  title      TEXT    NOT NULL,
  done       INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  done_at    INTEGER
);
CREATE INDEX idx_todo_group ON todo(group_id);
INSERT INTO todo_group (name, created_at) VALUES ('기본', <마이그레이션 시각>);
```

- `setting-repo` 에 `"today.goal": string`(기본값 `""`)을 추가한다.
- 백업 검사표 `REQUIRED_TABLES[4] = [...V1, "app_setting", "todo_group", "todo"]`
  - v1~v3 백업은 메모리 사본에서 v4 로 올라간다. 이 과정에서 계획이 지금 목표로 옮겨진다.
  - 이 내용은 단위 테스트(버전마다 목록이 있는지)로 지킨다.

## 1. 일기 월별 보기 (`src/app/(tabs)/diary.tsx`)

- 목록 위에 `‹  2026년 11월  ›` 줄을 둔다. 처음에는 이번 달이다.
  - 화면 상태로 `month: "YYYY-MM"` 를 들고 있다.
- 조회: `listEntriesInMonth(db, month)` 는 `date >= 'YYYY-MM-01' AND date < 다음달-01` 조건을 쓰고, 정렬은 지금과 같다.
- 가운데를 누르면 선택 창이 뜬다(RN `Modal`, 화면 안 컴포넌트 `month-picker.tsx`).
  - 위쪽에서 연도를 ‹ › 로 바꾼다. 아래 12개월 버튼(3×4) 중 하나를 누르면 그 달로 가고 창이 닫힌다.
  - 지금 고른 달은 강조한다.
- 빈 달은 EmptyState("이 달에는 일기가 없어요")와 일기 쓰기 버튼을 보여 준다.
- 일기를 저장하고 돌아오면, 보고 있던 달을 그대로 다시 불러온다.
  - 다른 달 날짜로 일기를 썼다면 그 일기는 지금 보는 달에 보이지 않는다. 이건 일부러 이렇게 둔다.
- 순수 함수 `src/utils/month.ts`(테스트 대상)
  - `toMonthKey(date)`
  - `shiftMonth(month, delta)`: 12월 다음은 1월, 연도가 넘어간다.
  - `monthRange(month)` → `{ start, end }`
  - `formatMonthLabel(month)` → "2026년 11월"

## 2. 캘린더 일정 누르기 (`today-calendar.tsx`, `device-calendar.ts`)

- `TodayCalendarEvent` 에 다음 필드를 추가한다.
  - `eventId`: 원래 일정 ID. 지금의 `id` 는 반복 회차를 구분하려고 시작 시각을 붙인 값이다.
  - `notes: string | null`
  - `startLabel` 은 기존 분 값으로 만든다.
- 시간 있는 일정 카드와 종일 칩 모두 누를 수 있게 한다.
- `openEventInCalendarApp(eventId)`
  - `ExpoCalendarEvent.get(eventId)` 로 일정을 가져와 `.openInCalendar()` 를 부른다.
  - 예외가 나면(열 수 있는 앱이 없거나 일정을 찾지 못함) `false` 를 돌려준다.
- `false` 면 앱 안 상세 창(`calendar-event-sheet.tsx`, RN `Modal`)을 띄운다.
  - 내용: 색 점, 제목, 시간(종일이면 "종일"), 장소, 메모
  - 버튼: "구글 캘린더 설치"
    - `Linking.openURL("market://details?id=com.google.android.calendar")` 를 먼저 시도한다.
    - 실패하면 `https://play.google.com/store/apps/details?id=com.google.android.calendar` 를 연다.
  - 버튼: "닫기"
- 확인은 개발 빌드나 APK 에서만 할 수 있다(Expo Go 미지원). 반복 일정이 회차로 열리는지, 일정 전체로 열리는지도 폰에서 확인한다.

## 3. 지금 목표 (짧은계획 대체)

- **삭제할 파일:** `src/app/(tabs)/plans.tsx`, `src/app/plan-form.tsx`, `src/components/focus-plan-card.tsx`, `src/components/plan-status-badge.tsx`, `src/db/repositories/plan-repo.ts`
- **같이 정리할 것:** `types.ts` 의 Plan 관련 코드와 그 테스트, 루트 Stack 의 `plan-form` 등록
- 오늘 화면 맨 위(헤더 아래)에 `GoalCard` 를 둔다(`src/components/goal-card.tsx`).
  - **목표가 없을 때:** 한 줄 입력칸(placeholder "지금 당장 무엇을 할지 잊지 말아요.")을 보여 준다. 키보드의 완료를 누르면 저장한다.
  - **목표가 있을 때:** 카드에 "지금 목표" 라벨, 목표 문장, [완료] 버튼을 보여 준다.
    - 문장을 누르면 그 자리에서 입력칸으로 바뀐다.
    - [완료]를 누르면 `""` 로 저장하고 입력칸으로 돌아간다. 확인창은 띄우지 않는다. 기록이 없으니 지우는 비용이 작다.
  - 최대 80자. 앞뒤 공백은 정리한다.

## 4. ToDo 탭 (`src/app/(tabs)/todo.tsx`, 짧은계획 탭 자리)

- **탭**
  - 제목 "ToDo"
  - 아이콘: iOS `checkmark.square`, Android/웹 `check_box`
  - 순서: 오늘 · 루틴 · 일기 · ToDo
- **화면**
  - ScrollView 안에 그룹 묶음을 만든 순서대로 쌓는다.
  - 그룹 머리줄: 그룹 이름, [완료 지우기](완료한 항목이 있을 때만), [+], [⋯]
    - [⋯]: 이름 바꾸기 / 그룹 삭제(확인창: "그룹과 할 일 n개를 지울까요?")
  - 할 일 줄: ☐/☑ 체크, 제목, ✕
    - 체크한 항목은 취소선을 긋고 흐리게 표시한다. 자리는 그대로 둔다(사용자 피드백: 체크할 때 순서가 바뀌면 헷갈림).
    - 정렬은 만든 순서(체크 여부와 무관).
  - [+]를 누르면 그 그룹 끝에 입력 줄이 열린다.
    - 키보드의 완료를 누르면 추가하고, 입력 줄은 열린 채로 둔다. 여러 개를 연속으로 적을 수 있다.
    - 빈 칸에서 완료를 누르거나 입력칸을 벗어나면 닫힌다.
  - 맨 아래 "+ 새 그룹" 버튼
- **그룹 이름 입력**
  - Android 에는 `Alert.prompt` 가 없다. 그래서 작은 모달 화면 `src/app/todo-group-form.tsx` 를 만든다(루트 Stack, presentation modal).
    - `?id=` 가 있으면 이름 바꾸기, 없으면 새 그룹이다.
  - 그룹이 0개면 EmptyState 와 "그룹 만들기" 버튼을 보여 준다.
- **repo** `src/db/repositories/todo-repo.ts`
  - `listGroupsWithTodos(db)`: 그룹과 할 일을 정렬된 상태로 돌려준다.
  - `createGroup`, `renameGroup`, `deleteGroup`
  - `addTodo(db, groupId, title)`, `setTodoDone(db, id, done)`, `deleteTodo`, `clearDoneTodos(db, groupId)`
- 체크와 삭제는 화면을 먼저 바꾸고 DB 에 저장한다. 오늘 화면의 낙관적 업데이트와 같은 방식이다.
- 정렬은 순수 함수 `sortTodos(todos)` 로 만들고 테스트한다.

## 테스트 (Jest 단위)

- `month.ts`
  - 연도 넘김: 2026-12 +1 → 2027-01, 2026-01 −1 → 2025-12
  - 범위, 표시 문구
- `sortTodos`: 만든 순서, 체크해도 자리 유지
- `REQUIRED_TABLES`: v4 항목이 있는지. 기존 테스트가 자동으로 잡는다.
- `goal` 문구 정리 함수(공백 정리, 80자 제한)

## 구현 순서

1. DB v4 + repo + 백업 검사표, 짧은계획 제거 + 지금 목표
2. ToDo 탭과 그룹 모달
3. 일기 월별 보기
4. 캘린더 일정 열기와 상세 창

## 구현하면서 정할 것

문구, 간격, 아이콘 크기는 기존 테마 토큰과 컴포넌트에 맞춘다.
