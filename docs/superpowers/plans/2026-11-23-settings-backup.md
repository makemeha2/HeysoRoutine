# 설정 메뉴 + DB 백업/불러오기 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** 헤더 ⚙️ → 설정 화면, "데이터" 묶음에 백업하기(폴더 선택 후 .db 저장) / 백업 불러오기(파일 선택 후 실행 중 DB 교체).

**Spec:** `docs/superpowers/specs/2026-11-23-settings-backup-design.md`

## Global Constraints
- 새 패키지는 `expo-file-system` 하나 (`npx expo install expo-file-system`).
- 파일 이름 `heyso-backup-YYYYMMDD-HHmm.db`, MIME `application/octet-stream`. 안전 사본 `Paths.document/pre-restore.db`.
- 테스트 러너 없음 → 검증은 `npx tsc --noEmit` + `npx expo lint` + 기기 확인.

## Review Focus
1. 앱 백업이 아닌 파일 / 손상 파일 → 기존 DB 무변경, 안내 Alert.
2. user_version 1(짧은계획 이전) 백업 복원 → migrateDb 로 plan 테이블 생성.
3. user_version 이 LATEST 보다 큰 백업 → 거부.
4. 폴더·파일 선택 취소 → 아무 일 없음, 오류 Alert 없음.
5. 처리 중 중복 탭 → 두 번 실행되지 않음.

---

### Task 1: 백업 로직
**Files:** Modify `src/db/migrations.ts` (export `LATEST_VERSION`), Create `src/db/backup.ts`
**Produces:**
- `exportBackup(db): Promise<string | null>` — 저장한 파일 이름, 취소 시 null
- `pickBackupFile(): Promise<Uint8Array | null>` — 취소 시 null
- `restoreBackup(db, bytes): Promise<void>` — 검증 실패 시 `BackupError`(사용자용 message) throw
- [ ] 구현 → tsc → commit

### Task 2: 설정 화면 + 헤더 버튼
**Files:** Create `src/app/settings.tsx`, `src/components/settings-button.tsx`; Modify `src/app/_layout.tsx`, `src/app/(tabs)/_layout.tsx`, `src/app/(tabs)/routines/_layout.tsx`
- 확인창 → pickBackupFile → restoreBackup → rescheduleAll 은 restoreBackup 안 → `router.navigate("/")`
- busy 상태로 중복 실행 방지, ActivityIndicator
- [ ] 구현 → tsc + lint → commit
