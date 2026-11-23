# 설정 메뉴 + DB 백업/불러오기 설계

## 목적
폰을 바꾸거나 데이터가 망가졌을 때를 대비해 앱 데이터 전체를 파일 하나로 남기고, 그 파일로 되돌릴 수 있게 한다.
기능을 담을 곳으로 설정 화면을 새로 만든다. 지금은 항목이 백업 하나지만, 나중에 언어 선택이나 유료 구매 같은 항목이 같은 목록에 붙는다.

## 목표 / 하지 않을 것
- 목표: 설정 화면을 만든다. DB 파일(`heyso.db`)을 통째로 사용자가 고른 폴더에 저장한다. 폰 안의 백업 파일을 골라 앱을 끄지 않고 복원한다.
- 하지 않을 것: 자동 또는 주기 백업, 클라우드 업로드, JSON·CSV 내보내기, 일부 데이터만 복원하기.
- 실패로 볼 경우: 잘못된 파일을 고르거나 복원이 중간에 실패해서 기존 데이터를 잃는 것.

## 접근 방식
- 저장 방식: **A. 폴더 직접 선택 (선택됨)**. 백업할 때마다 폴더를 고르고 그 폴더에 파일을 바로 쓴다.
  B(공유 창)는 폰에 저장하려면 한 번 더 골라야 해서 "핸드폰에 저장"이라는 요청과 거리가 있다.
- 복사 방식: DB 파일을 통째로 복사한다(사용자가 정함). JSON 같은 형식 변환은 하지 않는다.

## 설계
**새로 설치할 패키지:** `expo-file-system` 하나뿐이다(`npx expo install`). 파일 고르기도 이 패키지의 `File.pickFileAsync` 로 하므로 document-picker 와 sharing 은 설치하지 않는다.

**설정 화면** (`src/app/settings.tsx`, 루트 Stack 에 일반 화면으로 push)
- 모든 탭 헤더의 오른쪽에 ⚙️ 버튼을 둔다(`expo-symbols`). 루틴 탭은 안쪽 Stack 이 헤더를 그리므로 그쪽에도 같은 버튼을 둔다.
- 화면 구성: "데이터" 묶음 아래에 "백업하기"와 "백업 불러오기" 줄을 둔다. 나중에 다른 묶음을 추가할 수 있는 목록 형태로 만든다.

**백업** (`src/db/backup.ts` → `exportBackup(db)`)
1. `Directory.pickDirectoryAsync()` 로 폴더를 고른다. 취소하면 아무것도 하지 않는다.
2. `db.serializeAsync()` 로 DB 를 바이트로 뽑는다.
3. 고른 폴더에 `dir.createFile("heyso-backup-YYYYMMDD-HHmm.db", "application/octet-stream")` 로 파일을 만들고 `write(bytes)` 로 쓴다.
4. 완료되면 Alert 로 파일 이름을 알려 준다.
- 폴더 권한을 앱을 다시 켠 뒤에도 쓸 수 있는지는 문서로 확인되지 않는다. 그래서 백업할 때마다 폴더를 새로 고른다.

**불러오기** (`importBackup(db)`)
1. "지금 데이터가 모두 백업 시점으로 바뀌어요" 확인창을 띄운다.
2. `File.pickFileAsync()` 로 파일을 고르고 `bytes()` 로 읽는다.
3. `deserializeDatabaseAsync(bytes)` 로 메모리에 연다. 파일을 검사해서 아래에 해당하면 거부한다.
   - 열리지 않거나 `routine` 테이블이 없으면 "이 앱의 백업 파일이 아니에요".
   - `PRAGMA user_version` 이 앱의 최신 버전보다 크면 "더 새 버전 앱의 백업이에요".
4. 안전장치: 지금 DB 를 `serializeAsync()` 로 뽑아 앱 내부(`Paths.document/pre-restore.db`)에 덮어쓴다.
5. `backupDatabaseAsync({ sourceDatabase: 임시 DB, destDatabase: db })` 로 실행 중인 DB 에 덮어쓴다(user_version 도 함께 복사된다).
6. `migrateDb(db)` 로 옛 버전 백업을 최신 구조로 올리고, `rescheduleAll(db)` 로 알림을 다시 예약한다. 임시 DB 는 닫는다.
7. 완료되면 Alert 를 띄우고 `router.navigate("/")` 로 이동한다. 각 화면은 useFocusEffect 로 다시 불러오므로 바뀐 데이터가 보인다.
- 3단계에서 실패하면 기존 DB 는 건드리지 않는다. 5~6단계에서 실패하면 오류 Alert 에 "앱 내부에 복원 직전 데이터가 남아 있다"는 안내를 넣는다(그 파일로 되돌리는 화면은 이번 범위에서 뺀다).
- 처리 중에는 줄을 비활성화하고 로딩 표시를 보여 준다.

## 구현하면서 정할 것
문구, 줄 모양, 아이콘 크기는 기존 테마 토큰과 컴포넌트에 맞춘다. `migrateDb` 의 PRAGMA journal_mode 실행을 재사용해도 되는지는 구현하면서 확인한다.

## 기기에서 확인해야 할 것
`pickDirectoryAsync` 로 고른 폴더(content:// URI)에 `createFile` 과 `write` 로 파일이 실제로 써지는지. 문서에 SAF 동작이 거의 설명되어 있지 않아 실제 기기에서 확인해야 한다.
