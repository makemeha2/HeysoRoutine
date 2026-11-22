# 짧은계획 탭 + 탭 아이콘 설계

## 목적
지금 하는 일에 집중하려는 기능이다. 작업 중에 우선순위가 낮은 일이나 다른 일로 경로가 바뀌지 않도록,
지금 할 일 하나를 구체적으로든 대략적으로든 적어 둔다. 앱을 켜자마자 지금 할 일이 한눈에 보여야 한다.

## 목표 / 하지 않을 것
- 목표: 짧은계획을 등록·수정·삭제한다. 목록에서 한눈에 본다. 오늘 화면에 '지금 집중' 카드를 1개 보여 준다. 모든 탭에 아이콘을 붙인다.
- 하지 않을 것: 카테고리 관리 화면, 상태 필터·검색, 알림, 후속작업을 새 계획으로 자동 연결하는 기능.
- 실패로 볼 경우: 오늘 화면에 계획이 여러 개 떠서 무엇에 집중할지 다시 흐려지는 것.

## 접근 방식 (선택됨: A)
- **A. 오늘 화면 맨 위에 집중 카드 1개 (선택)**: 루틴 체크는 그대로 두고 위에 카드 한 장만 더한다. 범위가 작고, 하나만 보여 주는 게 목적에 맞는다.
- B. 앱 시작 탭을 짧은계획 탭으로 바꾸기: 진행중인 계획이 여러 개면 집중이 흐려지고, 루틴 체크까지 한 단계가 더 생긴다.
- C. 진행중인 계획을 오늘 화면에 전부 보여 주기: 집중이라는 목적과 맞지 않다.

## 데이터
마이그레이션을 버전 2로 올리고 `if (current < 2)` 단계를 추가한다. 기존 데이터는 그대로 유지한다.

```sql
CREATE TABLE plan (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  category   TEXT    NOT NULL DEFAULT '',
  title      TEXT    NOT NULL,            -- 할 일 (필수)
  method     TEXT    NOT NULL DEFAULT '', -- 진행 방법
  result     TEXT    NOT NULL DEFAULT '', -- 결과
  status     TEXT    NOT NULL DEFAULT 'in_progress'
             CHECK (status IN ('in_progress','done','follow_up')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_plan_status_updated ON plan(status, updated_at);
```
상태 표시: in_progress = 진행중, done = 완료, follow_up = 후속작업.

`src/db/repositories/plan-repo.ts` 에 만들 함수: `listPlans`(updated_at DESC), `getPlan`, `createPlan`, `updatePlan`, `deletePlan`,
`getFocusPlan`(진행중인 것 중 updated_at 이 가장 최근인 1개), `listRecentCategories`(최근에 쓴 순서, 빈 값 제외, 최대 8개).
타입과 Row 변환 함수는 `src/db/types.ts` 에 기존 방식대로 추가한다.

## 화면
- **탭**: `src/app/(tabs)/plans.tsx`. 제목은 '짧은계획'이고 일기 탭 뒤에 둔다.
  - 목록은 갱신일시가 최근인 것부터 보여 준다. 카드에는 카테고리 · 상태 배지 · 할 일(1줄) · 갱신일시를 보여 준다. 한 번도 고치지 않은 계획은 등록일시를 보여 준다.
  - 카드를 누르면 편집 화면이 열린다. 아래쪽에 '계획 세우기' 버튼을 둔다. 계획이 하나도 없으면 EmptyState 를 보여 준다.
- **모달**: `src/app/plan-form.tsx` (일기 작성 화면과 같은 구조).
  - 입력 항목: 카테고리(직접 입력하고, 그 아래에 최근 카테고리 칩을 보여 준다. 칩을 누르면 입력칸이 채워진다) / 할 일(필수) / 진행 방법(여러 줄) / 결과(여러 줄) / 상태(칩 3개, 기본값은 진행중).
  - 저장하면 목록으로 돌아간다. 편집할 때는 삭제 버튼을 보여 준다. 저장하지 않은 내용이 있으면 나가기 전에 확인한다.
- **오늘 화면**: 날짜 헤더 아래에 '지금 집중' 카드를 둔다. 루틴이 있든 없든 항상 보인다.
  - 카드 내용: 카테고리 · 할 일 · 진행 방법(앞 2줄). 누르면 편집 화면이 열린다.
  - 진행중인 계획이 없으면 작은 '짧은계획 세우기' 버튼만 보여 준다.
  - 화면에 들어올 때마다 다시 불러오므로(useFocusEffect), 편집 화면에서 '완료'로 바꾸면 카드가 바로 사라진다.

## 탭 아이콘
이미 설치되어 있는 `expo-symbols` 의 `SymbolView` 를 쓴다(SDK 58 은 Android·iOS·web 을 지원한다).
플랫폼별로 `name={{ ios, android, web }}` 을 넘기고, 색은 `tintColor` 로 탭의 활성/비활성 색을 받는다.

| 탭 | iOS (SF Symbols) | Android/web (Material Symbols) |
|----|------------------|-------------------------------|
| 오늘 | sun.max | today |
| 루틴 | list.bullet | checklist |
| 일기 | book | menu_book |
| 짧은계획 | flag | flag |

## 구현하면서 정할 것
배지 색, 간격, 정확한 문구는 기존 테마 토큰과 컴포넌트(Card, Chip, FormField, TextField)에 맞춘다.
