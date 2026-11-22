# 짧은계획 탭 + 탭 아이콘 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 짧은계획(카테고리/할 일/진행 방법/결과/상태)을 등록·목록화하고, 오늘 화면에 '지금 집중' 카드 1개를 띄우며, 모든 탭에 아이콘을 붙인다.

**Architecture:** 일기 기능(diary-repo / diary.tsx / diary-form.tsx)과 같은 3층 구조. DB 마이그레이션 v2 로 `plan` 테이블 추가. 아이콘은 이미 설치된 `expo-symbols` 의 `SymbolView`.

**Tech Stack:** Expo SDK 58, expo-router Tabs, expo-sqlite, expo-symbols.

**Spec:** `docs/superpowers/specs/2026-11-22-short-plan-design.md`

## Global Constraints

- 탭 제목: "짧은계획" (일기 탭 뒤). 모달 제목: 새로 "짧은계획 세우기", 편집 "짧은계획 편집".
- 상태값 DB: `in_progress` | `done` | `follow_up` → 표시: 진행중 / 완료 / 후속작업. 기본 `in_progress`.
- 입력 라벨: 카테고리 / 할 일 / 진행 방법 / 결과 / 상태. 할 일만 필수.
- 아이콘 (ios / android·web): 오늘 `sun.max`/`today`, 루틴 `list.bullet`/`checklist`, 일기 `book`/`menu_book`, 짧은계획 `flag`/`flag`.
- 기존 컴포넌트(Card, Chip, FormField, TextField, AppButton, EmptyState, Screen, ThemedText)와 테마 토큰만 사용. 새 패키지 설치 없음.
- 이 프로젝트에는 테스트 러너가 없다. 각 Task 의 검증은 `npx tsc --noEmit` + `npx expo lint` + 앱 실행 확인.

## Review Focus

1. 기존 사용자(DB user_version=1) 업데이트 시 v2 마이그레이션만 실행되고 루틴·일기 데이터가 유지돼야 함.
2. 진행중 계획이 0개일 때 오늘 화면이 깨지지 않고 '짧은계획 세우기' 버튼만 보임 (루틴 없음 분기 포함).
3. 편집 모달에서 상태를 '완료'로 저장 후 돌아오면 오늘 카드가 즉시 다음 진행중 계획으로 바뀌거나 사라짐 (useFocusEffect 재조회).
4. 카테고리 공백만 입력 → 빈 문자열로 저장, 최근 카테고리 칩에 빈 칩이 생기지 않음.
5. 상태만 바꿔도 "저장하지 않은 내용" 확인이 뜸 (dirty 비교에 status 포함).

---

### Task 1: DB — 타입, 마이그레이션 v2, plan-repo

**Files:**
- Modify: `src/db/types.ts` (Plan 타입·Row·변환 추가)
- Modify: `src/db/migrations.ts` (`LATEST_VERSION = 2`, `if (current < 2)` 블록에 spec 의 `CREATE TABLE plan` + 인덱스)
- Create: `src/db/repositories/plan-repo.ts`

**Interfaces — Produces:**
- `type PlanStatus = "in_progress" | "done" | "follow_up"`; `PLAN_STATUS_LABEL: Record<PlanStatus, string>`; `PLAN_STATUSES: readonly PlanStatus[]` (types.ts)
- `type Plan = { id; category; title; method; result; status: PlanStatus; createdAt; updatedAt }`, `type PlanInput = Pick<Plan, "category"|"title"|"method"|"result"|"status">`, `PlanRow`, `toPlan(row)` (모르는 status → `in_progress`)
- `listPlans(db): Promise<Plan[]>` — `ORDER BY updated_at DESC`
- `getPlan(db, id): Promise<Plan | null>`
- `createPlan(db, input): Promise<number>` / `updatePlan(db, id, input)` / `deletePlan(db, id)`
- `getFocusPlan(db): Promise<Plan | null>` — `WHERE status='in_progress' ORDER BY updated_at DESC LIMIT 1`
- `listRecentCategories(db): Promise<string[]>` — `category <> ''` 를 `MAX(updated_at)` 내림차순 GROUP BY, `LIMIT 8`

- [ ] Step 1: 위 코드 작성
- [ ] Step 2: `npx tsc --noEmit` → 에러 0
- [ ] Step 3: Commit `feat: 짧은계획 DB 테이블과 repo 추가`

### Task 2: 탭 아이콘 + 짧은계획 목록 탭

**Files:**
- Create: `src/components/tab-icon.tsx` — `TabIcon({ ios, android, color, size }: { ios: SFSymbol; android: AndroidSymbol; color: string; size: number })` 가 `SymbolView name={{ ios, android, web: android }} tintColor={color} size={size}` 렌더
- Modify: `src/app/(tabs)/_layout.tsx` — 4개 탭에 `tabBarIcon: ({ color, size }) => <TabIcon …/>`, `plans` 탭 추가 (title "짧은계획")
- Create: `src/app/(tabs)/plans.tsx` — diary.tsx 처럼 useFocusEffect 로 `listPlans`. FlatList 카드: 1행 `카테고리`(없으면 생략) + 상태 배지, 2행 할 일(1줄), 3행 caption 시각 — `updatedAt > createdAt` 이면 `formatEditedAt(updatedAt)` 아니면 `"등록 " + 시각`. 카드 탭 → `/plan-form?id=`. 하단 "계획 세우기" 버튼, 빈 목록이면 EmptyState.
- Modify: `src/app/_layout.tsx` — `<Stack.Screen name="plan-form" options={{ presentation: "modal" }} />`
- Create (helper): `src/components/plan-status-badge.tsx` — `PlanStatusBadge({ status })` (진행중=primary, 완료=muted, 후속작업=border색 계열; 목록·오늘 카드 공용)

- [ ] Step 1: 구현 (`SFSymbol`/`AndroidSymbol` 타입은 expo-symbols 에서 export 되는 이름을 확인해 사용)
- [ ] Step 2: tsc + lint 통과, 웹/기기에서 4개 탭 아이콘 표시 확인
- [ ] Step 3: Commit `feat: 탭 아이콘과 짧은계획 목록 탭`

### Task 3: plan-form 모달

**Files:**
- Create: `src/app/plan-form.tsx` — diary-form.tsx 구조 복제 (usePreventRemove, leave(), 편집 로드, 저장/삭제 Alert)

**Interfaces — Consumes:** Task 1 repo 함수 전부, `PLAN_STATUSES`, `PLAN_STATUS_LABEL`, `Chip`.

- 필드: 카테고리 TextField(maxLength 20) + 그 아래 `listRecentCategories` 칩 가로 wrap (현재 값과 같으면 selected, 누르면 setCategory) / 할 일 TextField(maxLength 80, 새 계획이면 autoFocus) / 진행 방법 multiline / 결과 multiline / 상태 Chip 3개
- Snapshot 비교 필드: category, title, method, result, status
- 저장 값: category·title `trim()`, method·result `trimEnd()`

- [ ] Step 1: 구현
- [ ] Step 2: tsc + lint, 등록→목록 복귀, 편집·삭제, 상태만 바꾸고 뒤로 시 확인창 확인
- [ ] Step 3: Commit `feat: 짧은계획 작성·편집 모달`

### Task 4: 오늘 화면 '지금 집중' 카드

**Files:**
- Create: `src/components/focus-plan-card.tsx` — `FocusPlanCard({ plan }: { plan: Plan | null })`. plan 있으면 Card(테두리 primary): caption "지금 집중 · {카테고리}" + 배지, subtitle 할 일, method 2줄; 누르면 `/plan-form?id=`. null 이면 ghost AppButton "짧은계획 세우기" → `/plan-form`.
- Modify: `src/app/(tabs)/index.tsx` — useFocusEffect 안에서 `getFocusPlan` 함께 조회해 state 저장. 두 분기(루틴 없음/있음) 모두 `TodayHeader` 아래, `NotificationBanner` 위에 `<FocusPlanCard plan={focusPlan} />`.

- [ ] Step 1: 구현
- [ ] Step 2: tsc + lint, Review Focus 2·3 시나리오 수동 확인
- [ ] Step 3: Commit `feat: 오늘 화면에 지금 집중 카드`
