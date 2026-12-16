# garu-apple-login (로컬 Capacitor 플러그인)

iOS 앱의 **앱 안 기본 Apple 로그인 창**(기획 43 안 A). `src/auth.js` 의 `signInAppleNative()` 가 씀.

- 커뮤니티 플러그인 `@capacitor-community/apple-sign-in` 7.1.0 은 SPM 이 Capacitor 7.x 에 묶여 있어(우리는 8.6.3) 직접 만듦.
- `package.json` 의 `"garu-apple-login": "file:native/apple-login"` → `npx cap sync ios` 가 `ios/App/CapApp-SPM/Package.swift` 에 붙임.
- iOS 빌드 설정은 `docs/art-ref/dev2-notes/login1217/README.md` 의 'iOS 빌드 설정' 참고 (Sign in with Apple 권한 · entitlements).
