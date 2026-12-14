# 📱 앱 판 만들기 — iOS(TestFlight) · 앱인토스 (관리자팀, 2026-12-07)

같은 코드에서 판(flavor)만 바꿔 빌드한다. 서버(Supabase · 방 서버 Worker)는 **웹·iOS·앱인토스 모두 같은 곳** → 서로 같은 마을·방에서 만난다.

| 판 | 빌드 | 결과물 | 올리는 곳 |
|---|---|---|---|
| 웹 | `npm run build` | `dist/` | Cloudflare Pages (test · main) |
| iOS | `npm run build:ios` (= `vite build --mode ios` + `cap sync ios`) | `ios/` Xcode 프로젝트 | Codemagic → TestFlight (`codemagic.yaml`) |
| 앱인토스 | `npm run build:toss` (= `vite build --mode toss` + `ait build`) | `gyaru-village.ait` | 앱인토스 콘솔 → 토스 앱 QR 테스트 |

- 판 값: `.env.ios` / `.env.toss` 의 `VITE_FLAVOR` → `src/features.js`
  - `FLAVORS`: 판 기본값 (서버 설정 표 `catalog_meta.features` 로 바꿀 수 있음)
  - `LOCK`: 서버 설정 표로도 **못 켜는** 값 — 앱에서 아직 안 되는 것
    - iOS: 카카오 로그인(앱으로 돌아오는 딥링크 아직 없음) → 게스트로 시작, Apple 로그인은 만든 뒤 켬
    - 앱인토스: 카카오·Apple 로그인, 초대 링크(웹 주소)·외부 링크 끔 (DM·방 말풍선·모임은 12/8부터 켬 · 📷 DM 폰 사진만 끔)
- 초대 링크 주소: 앱에서는 `capacitor://` 같은 주소라 `config.js WEB_URL`(공개 웹 주소)로 만든다.
- test 서버 초대 코드: 앱에는 주소창이 없어서 빌드 때 `VITE_INVITE_CODE` 로 넣는다.
  - iOS: Codemagic 환경 변수 그룹 `garu` (Secret)
  - 앱인토스: 빌드하는 PC의 `.env.toss.local` (git에 안 올라감)
  - 값은 저장소·문서·채팅에 쓰지 않는다. 공개 출시 때 초대 코드를 없애면 같이 지운다.

## iOS — 처음 한 번 (제작자)
1. Apple Developer → Identifiers: `com.gyaruvillage.app` 등록 (Sign in with Apple 체크)
2. App Store Connect → 새 앱 '갸루 빌리지' → Apple ID(숫자)를 `codemagic.yaml` 의 `APP_STORE_APPLE_ID` 에 (관리자팀이 넣고 푸시)
3. Codemagic → Add application → `Gyaru-Forest` 저장소 → 그룹 `garu` 에 `VITE_INVITE_CODE` (Secret)
4. Start build → 끝나면 TestFlight 내부 테스트로 바로 받음 (내부 테스트는 심사 없음)

App Store 심사 전에 꼭: Apple 로그인(4.8) · 계정 삭제(5.1.1(v)) · 앱 아이콘 · 개인정보 매니페스트(PrivacyInfo.xcprivacy) · 앱 개인정보 라벨 · 문의 연락처(1.2).

## 앱인토스 — 처음 한 번 (제작자)
1. 앱인토스 콘솔 → 앱 등록, 앱 이름(영문 id) **`gyaru-village`** (한 번 정하면 못 바꿈 — 다른 값이면 `apps-in-toss.config.ts` 를 그 값으로)
2. 관리자팀이 `npm run build:toss` → `gyaru-village.ait` 를 콘솔에 올림 → 토스 앱 QR로 테스트
3. 내비게이션 바는 불투명(기본) — 토스 '닫기' 버튼과 게임 위쪽 버튼이 안 겹친다

### 토스 로그인 (앱인토스 출시 전 필수 — 아직 안 만듦)
앱인토스는 **토스 로그인만** 쓸 수 있다. 지금 토스 판은 게스트로만 들어감 → 기기를 바꾸면 계정을 못 찾음.
흐름:
1. 화면: `appLogin()` (web-framework) → `authorizationCode`, `referrer`
2. 우리 서버: 토스 API로 코드 → 토큰 → 사용자 키(userKey) 교환. 토스가 준 **mTLS 인증서**가 필요 → 콘솔에서 발급(제작자), Cloudflare Worker의 mTLS 인증서 바인딩에 넣음(비밀 값, 저장소에 안 올림)
3. Worker가 userKey로 Supabase 계정을 찾거나 만들고(서비스 키 — Worker 비밀 값) 로그인 토큰을 돌려줌. 게스트로 하던 사람은 지금 계정에 토스를 이어 붙임
4. 재가입 막기(05 문서) 기준에 토스 userKey 추가
- Worker 배포는 공개 서버에도 영향 → 제작자 확인 받고 배포
- 같은 사람이 토스·카카오/Apple로 따로 들어오면 계정이 둘 → '계정 잇기'는 나중 과제

## 웹·앱 사이에서 같이 놀 때
- 같은 서버라 마을·방 구경·방명록·반응·스토리는 서로 된다.
- DM: 12/8 제작자 결정으로 앱인토스도 DM·방 채팅·모임을 켬(만 19세 이상) → 판끼리 DM이 오간다. 'DM을 못 받는 친구' 표시는 만들어 둠(835f6b3, 기능 스위치 `tossNoDm` · schema-28) — 지금은 꺼 둠. 토스 판 📷 내 폰 사진(dm_photo): permissions에 `photos: read`(앨범 읽기만)를 넣고 토스 앨범 고르기(`src/tossPhoto.js`, Device.getPhotos 한 장 · 권한 없으면 권한 창)까지 만들어 둠 — 스위치는 꺼 둠, 토스 QR로 권한 화면 확인 뒤 서버 설정 표에서 켬.
