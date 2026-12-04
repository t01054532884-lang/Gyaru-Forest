# 📷 실제 사진 올리기 공통 길 — 사용법 (개발 2팀 → 1팀 · 관리자팀)

> 개발 2팀 · 2026-12-05 · 파일 `src/photoUpload.js` (+ `src/photoPrep.js`) · 기준: 11번 일정 5주차, 14번 사진 규칙, 19번 3장
> DM 사진(💬)이 이미 이 길로 실서버에서 동작함 (관리자팀 확인: 497×1080, 120KB, EXIF·GPS 없음).
> 1팀 📷 사진 스토리는 아래 3줄이면 같은 규칙으로 올릴 수 있어요.

## 화면이 해 주는 것
| 단계 | 내용 |
|---|---|
| 1. 안내 카드 | 처음 한 번(만 14~18세는 **매번**): 얼굴 동의 · 집·학교·창밖 · 송장·번호판·전화번호 · GPS 자동 삭제 · 불법 촬영물 영구 정지 |
| 2. 고르기 | `<input type=file accept=image/*>` (폰 사진첩·카메라) |
| 3. 줄이기 | 긴 변 **1080px** · **400KB 이하** · JPEG 다시 저장 → **EXIF·GPS 전부 빠짐** · 폰 사진 방향 반영 |
| 4. 미리보기 | "📏 1080×810 · 210KB · 📍 위치 정보 지웠어요" 확인 |
| 5. 예약 → 올리기 | 서버 예약 함수가 준 `{ bucket, path }` 에 Supabase Storage 로 직접 올림 |
| 6. 보기 | `signedUrls(bucket, paths)` → 서명 주소(1시간, 볼 권한 있는 사람만) |
| 신고 흐림 | `markReported(el)` → 신고한 사람 화면에서 즉시 흐림 (CSS `.ph-reported`) |

## 쓰는 법 (1팀 스토리 예시)
```js
import { uploadPhotoFlow, signedUrls, markReported } from './photoUpload.js';
import { getSession, rpc } from './auth.js';

const s = await getSession();
const st = await rpc(s, 'dm_settings'); // photo_notice_at · minor 를 같이 씀 (안내 카드 '처음 한 번' 기록 공유)
const r = await uploadPhotoFlow({
  purpose: 'story',                       // 안내 카드 문구: 'dm' | 'story'
  title: '스토리에 올릴까요?', okLabel: '올리기',
  notice: { seen: !!st.photo_notice_at, minor: st.minor, onSeen: () => rpc(s, 'dm_set_settings', { p: { photo_notice_seen: true } }) },
  reserve: (blob) => rpc(s, 'story_photo_upload', { bytes: blob.size, mime: blob.type }), // ← 서버(관리자팀)
});
if (r === null) return;                   // 사용자가 취소
if (r.error) return toast(r.text || errText(r.error));
// r = { bucket, path, w, h, bytes, localUrl } → 스토리 글에 path·w·h 저장, 내 화면엔 localUrl 로 바로 보여 주기
```
- 폰 안(📱)에서 쓰면 `host: phone.el.querySelector('.gp-shell')` 를 주면 카드가 폰 화면 안에 뜸. 안 주면 화면 전체 위에 뜸.
- 이미 줄인 사진(예: 📸 방 사진 모드 결과)은 `uploadPrepared(await prepPhoto(dataUrl), reserve)` — 안내 카드·미리보기 없이.
- 받는 쪽: `const urls = await signedUrls('stories', paths)` → `urls.get(path)`. 1시간 안에는 다시 요청 안 함(캐시).

## 서버 — 스토리용 (✅ 관리자팀 schema-17, main docs/server-api.md '📷 스토리 사진')
- 예약: `story_photo_upload(bytes, mime)` → `{ key, bucket:'stories', path:'<uid>/<32hex>.jpg', expires_in }` — 위 예시의 `reserve` 그대로
- 하루 **10장** (DM 30장과 따로) → 오류 `daily_photo_limit` 이면 화면 문구는 **"오늘 올릴 수 있는 스토리 사진(10장)을 다 썼어요"** 로 (dmApi 의 errText 는 DM 30장 문구라 스토리에선 직접 쓰기)
- 보기: 올린 사람 + 친구 + 같은 모임 멤버만, **90일**까지 → `signedUrls('stories', paths)`
- 신고: `story_photo_report(path, reason, detail?)` → `{ ok, removed }` · `sexual` 이면 즉시 아무도 못 봄. 신고한 사람 화면은 바로 `markReported(imgEl)`
- 안내 카드 '처음 한 번' 기록은 `dm_settings().photo_notice_at` 을 같이 씀 (위 예시 그대로)

## 기능 스위치
- DM 내 폰 사진: `dm_photo` · 스토리 실제 사진: `photoUpload` (`src/features.js`, 토스 판은 둘 다 끔 권장)
