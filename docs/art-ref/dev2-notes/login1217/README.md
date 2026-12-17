# 🔑 시작 화면 로그인 (기획 43 · 개발 2팀 12/17)

| 시트 | |
|---|---|
| [sheet-1-iOS-시작화면](sheet-1-iOS-시작화면.webp) | 스위치 켬(Apple·카카오) · Apple 만 켬 · 끔 · 약관 |
| [sheet-2-토스-시작화면](sheet-2-토스-시작화면.webp) | 스위치 켬 · 끔 |

## 무엇을 바꿨나
| 파일 | 누구 | 바꾼 것 |
|---|---|---|
| `src/startLogin.js` (새 파일) | 2팀 | 시작 화면. iOS: Apple(위) · 카카오 · 작은 '먼저 둘러볼게요' / 토스: 게스트(위) · 토스 로그인 · 약관은 화면 안 창 |
| `src/auth.js` | 1팀(공용) | 두 개만 **더함**: `signInAppleNative()` (기본 Apple 창 → Supabase `/token?grant_type=id_token`, nonce 포함) · `hasSavedSession()` (기기에 토큰 있나). 다른 줄은 안 건드림 |
| `src/main.js` | 1팀 | `tick();` 다음 한 줄: `import('./startLogin.js').then((m) => m.maybeShowStart())` |
| `native/apple-login/` (새) | 2팀 | 로컬 Capacitor 플러그인 `GaruAppleLogin` (Swift, AuthenticationServices). 이름·이메일은 안 받음 |
| `package.json` | | `"garu-apple-login": "file:native/apple-login"` |
| `ios/App/CapApp-SPM/Package.swift` | | `npx cap update ios` 가 만든 두 줄 (GaruAppleLogin) |
| `ios/App/App/App.entitlements` (새) | | Sign in with Apple 권한 — **12/18 빌드 설정에 연결함** (아래) |

## 언제 뜨나
- 판이 **iOS 나 토스**이고, 서버 연결이 있고, **기기에 계정(토큰)이 없을 때만**. 이미 쓰던 계정은 건너뜀. ⚙️ 로그아웃하면 다시 뜸.
- 서버 기능 스위치(catalog_meta features)를 먼저 읽고 판단 → 관리자팀이 켜면 바로 반영.
- 스위치: `appleLogin` · `kakaoLogin` · `tossLogin`. 꺼진 버튼은 숨김. **iOS 는 Apple 이 꺼지면 카카오도 숨김**(4.8).
- 숨기고 나서 로그인 버튼이 없으면 **시작 화면 자체를 안 띄움** = 지금과 같음 (iOS 스위치 끔 / 토스 tossLogin 끔).
- 웹·안드로이드: 안 뜸 (지금 그대로).
- 📸 `?shot=` · `?room2d=1` 시험 화면에선 안 뜸. 점검: `?startLogin=ios|toss` (+ `&ff=appleLogin:1,kakaoLogin:1`) — 보여 주기만, 버튼은 안내만.

## 버튼이 하는 일 (기기에 계정이 없을 때 = 합칠 게스트 없음)
| 버튼 | 하는 일 |
|---|---|
| Apple로 시작하기 | 기본 Apple 창 → id_token 로그인 (처음이면 새 계정, Apple 로 쓰던 계정이면 그 계정) → 새로고침 |
| 카카오로 계정 연결하기 | 지금 방식 `signInProvider('kakao')` (앱 안 브라우저 → `com.gyaruvillage.app://auth`) |
| 먼저 둘러볼게요 / 게스트로 시작하기 | `signInGuest()` → 바로 게임 (닉네임은 지금처럼 나중에) |
| 토스로 로그인하여 시작하기 | `signInToss()` → 세션 받으면 새로고침 |
- 계정 합치기 없음 (지금 방식 그대로). 게스트로 놀다가 ⚙️ 설정에서 연결하는 길은 지금 그대로(Apple 도 거기선 지금처럼 브라우저 창).

## 📱 iOS 빌드 설정 (Apple 플러그인)
1. **제작자**: Apple Developer → Identifiers → `com.gyaruvillage.app` → **Sign in with Apple** 켜기 (기획 43 5-1).
2. 그다음 **Xcode 빌드 설정** — App 타깃 Debug·Release 둘 다:
   `CODE_SIGN_ENTITLEMENTS = App/App.entitlements`
   (Xcode: App 타깃 › Signing & Capabilities › + Capability › Sign in with Apple 과 같음. 파일은 이미 있음)
   ✅ 12/18 연결 (관리자팀: 앱 ID 에 Sign in with Apple 켜짐 확인). project.pbxproj App 타깃 Debug·Release 에 한 줄씩.
   ⚠️ Codemagic 서명 프로파일이 권한 켜기 **전**에 만든 것이면 새 프로파일이 필요 — 첫 빌드에서 관리자팀 확인.
3. Codemagic: 따로 바꿀 것 없음. `npm ci` 가 `native/apple-login` 을 링크하고 `npm run build:ios`(cap sync) 가 플러그인을 붙임 (packageClassList 에 `GaruAppleLoginPlugin`). 자동 서명이면 1번 뒤 프로파일을 새로 받게 한 번 다시 빌드.
4. 최소 iOS 15 (지금 앱과 같음).
- 커뮤니티 플러그인(`@capacitor-community/apple-sign-in` 7.1.0)은 SPM 이 Capacitor 7.x 에 묶여 있어 우리 8.6.3 과 안 맞음 → 로컬 플러그인으로 만듦.
- ⚠️ Windows 에선 iOS 빌드를 못 돌려 봄 → **Swift 컴파일·Apple 창은 다음 iOS 빌드(1.0.2)에서 처음 확인**.

## 관리자팀 확인할 것
- ✅ (12/18 확인됨) Supabase Apple 제공자: 기본 창 로그인은 **Client IDs 에 번들 ID `com.gyaruvillage.app`** 이 있어야 id_token 이 통과 (웹용 Services ID 와 같이 쉼표로).
- 계정 삭제 때 Apple 토큰 해지: 플러그인이 `authorizationCode` 도 돌려줌 (지금은 안 씀).
- 버튼 글자: 확정안대로 'Apple로 시작하기'. Apple 디자인 가이드의 기본 문구는 'Apple로 로그인 / Apple로 계속하기 / Apple로 등록'이라 심사에서 말이 나오면 '**Apple로 계속하기**'로 바꾸면 됨 (한 줄).
