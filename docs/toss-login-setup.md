# 💙 토스로 로그인 — 켜는 순서 (제작자 · 관리자팀)

코드는 2팀이 넣어 두었어요. 아래 값과 설정이 들어가기 전에는 서버가 `not_ready`로 답하고, 화면은 "토스 로그인은 곧 열려요 💙"라고만 보여요.
**비밀 값 자체는 어디에도 커밋하거나 채팅에 붙이지 마세요.**

## 어떻게 동작하나요

1. 토스판 ⚙️ 설정 → 계정에서 **[💙 토스로 로그인]**을 눌러요. 토스판에서는 카카오·Apple 버튼이 안 보여요.
2. 화면이 `TossAuth.login()`을 불러 `authorizationCode`와 `referrer`를 받아요.
3. 화면이 그 값을 Worker의 `POST /auth/toss`로 보내요. 지금 로그인돼 있으면 그 토큰도 함께 보내요.
4. Worker가 하는 일:
   - mTLS 인증서로 토스 `generate-token` → `login-me`를 불러 `userKey`를 받아요.
   - `toss_accounts` 표(schema-49)에서 계정을 찾아요.
     - 처음 보는 토스 + 게스트로 하던 중 → **그 게스트 계정에 연결**해요. 기록은 그대로예요.
     - 처음 보는 토스 + 로그인 없음 → 새 계정을 만들어요. 닉네임은 평소처럼 정해요.
     - 이미 연결된 토스 → 그 계정으로 로그인해요. 지금 다른 게스트로 하던 중이면 "그 계정으로 들어갈까요?"라고 먼저 물어요.
   - Supabase 세션을 만들어 돌려줘요. 메일은 보내지 않아요. 계정 이메일 칸에는 `toss-<userKey>@toss-login.invalid` 같은 가짜 주소가 들어가요.
5. 개인정보는 받지 않아요. 토스 `userKey`만 써요.

## 제작자가 할 일

### ① 앱인토스 콘솔 — 토스 로그인 설정
- 미니앱 → **토스 로그인** 메뉴:
  - **동의 항목**: 이름·이메일·성별·생년월일·국적·전화·CI를 **전부 '사용 안 함'**으로 둬요(userKey만 써요).
  - **약관**: 토스 로그인 필수 약관(서비스 약관·제3자 제공)은 자동으로 들어가요. 콘솔에서 동의는 **대표관리자 계정만** 할 수 있어요.
  - 우리 서비스 이용약관과 개인정보 처리방침 링크를 등록해요. 개인정보 수집 항목은 '없음(토스 userKey만)'이에요.
  - **연결 끊기 콜백**(토스에서 연결을 끊거나 탈퇴할 때 우리에게 알림):
    - URL: `https://gyaru-forest-plaza.choose-c.workers.dev/auth/toss/unlink`
    - 메서드: `POST` (GET도 받아요)
    - Basic 인증 값: 직접 정한 `아이디:비밀번호`. 이 값을 ③의 `TOSS_UNLINK_BASIC`에도 **똑같이** 넣어요.
    - 서버는 `아이디:비밀번호` 그대로나 base64 둘 다 받아요.
  - 이 콜백은 문서상 이름·이메일·성별 말고 다른 항목을 쓸 때만 필수예요. 하지만 넣어 두는 걸 추천해요.

### ② 앱인토스 콘솔 — mTLS 인증서 발급
- 미니앱 → 왼쪽 메뉴 **개발 > mTLS 인증서** → **+ 발급받기** → 이름 입력(예: `garulogin`, 띄어쓰기·한글·특수문자 X) → **발급받기**.
- `mTLS_인증서_<날짜>.zip`을 받아요. 안에 `<이름>_public.crt`, `<이름>_private.key` 두 파일이 있어요.
  - **저장소 폴더 밖**에 두세요. `private.key`는 비밀번호와 같아요.

### ③ Worker에 넣기 (server 폴더에서, 관리자팀이 제작자 OK 뒤에)
```
npx wrangler mtls-certificate upload --cert <경로>/<이름>_public.crt --key <경로>/<이름>_private.key --name toss-login
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npx wrangler secret put TOSS_UNLINK_BASIC
```
- 첫 줄 결과의 **certificate_id**로 `server/wrangler.jsonc` 위쪽 주석 줄을 풀어요.
  - `"mtls_certificates": [{ "binding": "TOSS_MTLS", "certificate_id": "<id>" }],`
  - certificate_id는 비밀이 아니에요. 커밋해도 돼요.
- `SUPABASE_SERVICE_ROLE_KEY`: Supabase → Project Settings → API → `service_role` 키.
  - ⚠️ 모든 권한이 있는 키예요. Worker 비밀 값으로만 두고, 화면 코드·저장소·채팅에는 절대 넣지 마세요.
- `TOSS_UNLINK_BASIC`: ①에서 정한 `아이디:비밀번호`.

### ④ Supabase SQL
- `docs/supabase-schema-49-toss-login.sql`을 적용해요. `toss_accounts` 표가 생겨요. 다시 돌려도 괜찮아요.

### ⑤ 배포
- `npx wrangler deploy` (server 폴더) → `npm run build:toss`로 .ait를 다시 만들어 올려요.
- 서버를 켜기 전에 .ait를 먼저 올려야 하면, 서버 설정 표 `catalog_meta.features.toss`에 `"tossLogin": false`를 넣어 버튼을 숨길 수 있어요.

## 확인 (샌드박스 앱)
- 게스트로 닉네임 정하기 → 설정 → [💙 토스로 로그인] → "토스 계정을 연결했어요 ✅" → 로그인 줄에 '토스 연결됨 ✅'이 보여야 해요.
- 앱 데이터를 지우고 다시 열기 → [💙 토스로 로그인] → 같은 닉네임·기록이 나와야 해요.
- 문제가 생기면 Worker 로그(`npx wrangler tail`)를 봐요. 오류 이름:
  - `toss_code`: 코드가 만료됐거나 이미 썼어요.
  - `toss_me`: login-me 실패예요.
  - `not_ready`: 인증서나 비밀 값이 없어요.
  - `session`: Supabase 세션 만들기 실패예요.

## 알아 둘 점
- 토스 accessToken은 저장하지 않아요. userKey를 받은 뒤 버려요. 토스 쪽 연결 해제 API(remove-by-*)도 부르지 않아요.
- 연결 끊기 콜백이 와도 게임 계정과 기록은 지우지 않아요.
  - 연결 끊기·약관 철회는 표에 끊긴 시각과 이유만 남겨요. 다시 로그인하면 같은 계정으로 돌아와요.
  - 토스 탈퇴는 연결 줄을 지워요.
- 이미 로그인된 다른 기기의 세션을 바로 끊지는 않아요(필요하면 나중에 추가).
- 가짜 이메일 도메인 `.invalid`는 실제로 없는 주소용이에요. Supabase가 이 도메인을 거부하면 `server/src/tossLogin.js`의 `tossEmail`만 바꾸면 돼요.
