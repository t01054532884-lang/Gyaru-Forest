# 🎀 에리카 DM 자동 답장 — 개발 메모 (개발 3팀 · 12/14)
> 기획: 28번 4장. 이 문서는 무엇을 어디에 만들었는지와 적용 순서만 적어요.

## 만든 것
| 기획 4-7 | 파일 | 내용 |
|---|---|---|
| 1~4 | `docs/supabase-schema-40-official-dm.sql` (**적용 전**) | `official_faq`(기본 12줄, 4번 방 넓히기는 꺼 둠) · `official_inbox`(관리자만, 90일 뒤 지움) · `official_faq_list` · `official_inbox_add` · `dm_after_auto` · `official_reply_check` · `admin_official_inbox/counts/close/replied` · `admin_faq_list/save` |
| 5 | `server/src/official.js` · `server/src/dm.js` | 분류 → 1~3분 뒤(위험 말은 30초~1분) DO 알람으로 공식 계정 이름 답장(`auto: true`), 5초 전 '에리카가 입력 중…'. 묶기 · 같은 FAQ 10분 · 하루 20번 · 짧은 말 하루 1번 · 욕설 1시간 멈춤 · 운영자가 직접 답하면 대기 중 자동 답장 취소 |
| 6 | `server/src/index.js` `/admin/official-reply` | 공식 계정 토큰 확인(official_reply_check) → 그 방에 답장 → 문의함 '답장함' |
| 8 | `src/officialInbox.js` · `src/dm.js` | 공식 계정으로 들어오면 DM 목록 위 💌 버튼(🚨긴급 있으면 빨간 점) → 답할 것/전부/FAQ 탭, 답장 칸 위 안전 안내 고정, 📋 답 고르기 |
| 9 | `src/dm.js` · `src/dmApi.js` · `src/phone.css` | 말풍선 아래 '⚡ 자동 안내' · '에리카가 입력 중…' · 안내 카드 문구(운영팀이 볼 수 있어요) · 가짜 대화(혼자 하기)도 같은 규칙으로 5초 뒤 답 |

- 위험 말·넘기기·개인정보 가리기 규칙은 코드에 고정(admin에서 못 끔). FAQ 글·키워드만 표에서 고쳐요(5분 캐시).
- 공식 방은 개인정보·나쁜 말을 **막지 않고 가려서** 저장해요(`****`, 못 가리면 통째로 '🔒 개인정보가 들어 있어서 가렸어요'). 다른 방은 지금처럼 막아요.
- 판단은 원문으로 하고, 저장·문의함에는 가린 글만 남아요. 자동 답장 기록 = 분류·FAQ id·시각.
- Worker는 따로 키 없이 **보낸 이용자의 토큰**으로 Supabase를 불러요 → 자기 공식 DM 방 것만 쌓을 수 있음.
- 기획과 다른 점: 메시지 종류는 `kind: 'auto'` 대신 `kind: 'text'` + `auto: true` (옛 화면도 글은 그대로 보이게).

## 시험 (배포 없이 돌림)
- `node server/test-official.mjs` — 기획 4-8 문장: FAQ 36/36 · 넘기기 20/20 · 위험 10/10 · 개인정보 5/5 · 욕설 5/5 + 규칙 4개. (튜닝에 안 쓴 새 문장 15개도 15/15)
- `node server/test-dm-erika.mjs` — 진짜 `dm.js`를 가짜 저장소·가짜 Supabase로: 예약·묶기·입력 중·문의함·가리기·109/1388·욕설 멈춤·운영자 답장·보내기 취소 알람과 같이 쓰기·일반 방은 그대로 (26개)

## 적용 순서 (관리자팀, 제작자 승인 뒤)
1. Supabase: `docs/supabase-schema-40-official-dm.sql` 한 번 (다시 돌려도 안전)
2. Worker: `server` 폴더에서 `npx wrangler deploy` (새 비밀 값 없음)
3. 화면: 평소처럼 test → 기본·admin
- 순서가 바뀌어도 안 깨져요: SQL 없이 Worker만 → FAQ는 코드 기본값으로 답하고 문의함·목록 미리보기만 빠짐. Worker 없이 화면만 → 문의함은 '준비 중', 자동 답장은 안 옴.
- 적용 뒤 확인: 테스트 계정으로 공식 갸루에 "낚시 어디서 해?" → 1~3분 뒤 ⚡ 답, "로그인이 안 돼요" → admin 💌 문의함에 '계정'.
