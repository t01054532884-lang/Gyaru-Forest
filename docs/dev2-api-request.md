# 개발 2팀 → 관리자팀: 📱 갸루 폰 · 💬 DM · 👭 모임 서버 요청서

> 개발 2팀 · 2026-12-05 · 기준 문서: `docs/plan/19-폰-메뉴-DM.md` 6장(서버 10항목) + 11번 3장(모임)
> 제작자 결정: **DM 전체 1차** (단짝 1:1 + 모임 단체방 + 글·방 사진·스티커·반응·내 폰 사진)
> 화면은 이 문서 모양 그대로 **가짜(mock) 모듈 `src/dmApi.js`** 로 먼저 만들고, 서버가 나오면 같은 함수 이름으로 갈아 끼웁니다.
> 이름·모양을 바꾸고 싶으면 이 문서를 고쳐서 알려 주세요 — 화면 쪽은 `src/dmApi.js` 한 파일만 바꾸면 됩니다.

## 0. 공통
- Supabase 함수는 모두 `rpc(s, '<이름>', {인자})` (security definer, `auth.uid()` 기준). 오류는 `{ error: '<코드>' }` 로 돌려주면 화면이 한국어 문구로 바꿉니다.
- **차단·DM 받기 설정·단짝 아님은 모두 같은 코드 `unavailable`** 로 (차단·설정이 들키지 않게, 01 6번과 같음).
- 시각은 ISO 문자열 또는 ms 숫자 — 둘 다 받음.
- 메시지 번호 `seq` = 대화방(DO) 안에서 1부터 늘어나는 정수.

| 오류 코드 | 화면 문구 |
|---|---|
| `unavailable` | 지금은 DM을 보낼 수 없는 상대예요 |
| `not_member` | 이 대화방의 멤버가 아니에요 |
| `private` · `bad` · `link` | 01 문서 문구 그대로 (개인정보 · 욕설 · 링크) |
| `fast` · `repeat` | ⏳ 조금 천천히 / 같은 말은 연달아 보낼 수 없어요 |
| `too_long` | 300자까지 보낼 수 있어요 |
| `daily_photo_limit` | 오늘 보낼 수 있는 사진(30장)을 다 썼어요 |
| `temp_protect` | 🛡️ 신고가 접수돼 이 대화방은 잠시(1시간) 쉬어요 |
| `feature_off` | 이 버전에서는 쓸 수 없어요 |
| `group_full` | 모임은 12명까지예요 |
| `too_many_groups` | 모임은 10개까지 들어갈 수 있어요 (제안값) |

---

## 1. 대화방 목록 (서버 1 · 4) — Supabase
표 제안: `dm_threads(id uuid, kind 'pair'|'group', group_id, pair_key text unique /* 작은uid:큰uid */, last_seq int, last_at, last_kind, last_from uuid, last_preview text /* 30자 */, created_at)`
`dm_members(thread_id, uid, last_read_seq int, pinned bool, hidden bool, joined_at, left_at)`
- `last_*` 는 방 서버(DO)가 보낼 때마다 서비스 키로 `dm_server_sync` 호출해 갱신 (글 본문은 DB에 안 둠 — 19번 5장). 미리보기는 글이면 앞 30자, 사진이면 `photo`, 스티커면 `sticker` 종류만 두고 화면이 "사진을 보냈어요" 로 바꿈.

### `dm_threads()` → 배열
```js
[{
  id: 'uuid', kind: 'pair' | 'group',
  title: '미미',            // 1:1 = 상대 닉네임, 모임 = 모임 이름
  emoji: '🙂',             // 1:1 = 상대 대표 이모지(없으면 null), 모임 = 모임 이모지
  other: { uid, nick } | null,       // 1:1 만
  group: { id, name, emoji, color, member_count } | null,  // 모임방만
  last: { seq, at, kind: 'text'|'sticker'|'roomshot'|'photo', preview, from_me: bool } | null,
  unread: 3,               // last_seq - 내 last_read_seq (내가 보낸 건 빼고)
  pinned: false, hidden: false,
  can_send: true,          // 단짝 끊김·차단·모임 나감 → false (지난 대화는 읽기만)
  readonly_reason: null | 'not_friend' | 'left'   // 'blocked' 는 목록에서 아예 빼기
}]
```
- 숨김(`hidden`)인 방도 내려 주되, 새 메시지가 오면 서버가 `hidden=false` 로 되돌림 (인스타 방식).

### `dm_open_pair(target uuid)` → `{ thread_id }` | `{ error: 'unavailable' }`
단짝일 때만 1:1 방을 만들거나 기존 방 id 를 줌.

### `dm_set_flags(thread_id, pinned bool|null, hidden bool|null)` → `{ ok: true }`
### `dm_mark_read(thread_id, seq int)` → `{ ok: true }`
`last_read_seq = greatest(기존, seq)`. 읽음 표시 끈 사람도 안 읽은 수 계산용으로는 갱신하되, 방 서버가 **다른 사람에게 알려 주지는 않음**(4번).

---

## 2. DM 설정 (06 '귓속말 받기' → 'DM 받기') — Supabase `user_settings` 칸 추가
### `dm_settings()` → `{ dm_policy: 'friends_groups'|'friends'|'nobody', read_receipts: true, typing: true, photo_notice_at: null|시각 }`
### `dm_set_settings({ dm_policy?, read_receipts?, typing?, photo_notice_seen?: true })` → 위와 같은 모양
- 기본: `friends_groups` · 읽음 켬 · 입력 중 켬.
- `photo_notice_seen`: 내 폰 사진 첫 안내 카드를 본 시각 저장. **만 14~18세는 매번 카드**라 화면이 나이대를 알아야 함 → `dm_settings()` 에 `minor: true|false` 도 같이 주세요 (나이 정보가 없으면 `true` 로 = 매번 안내).

---

## 3. 메시지 방 서버 (서버 2 · 3 · 4 · 6) — Cloudflare Worker `dm:<thread_id>` DO
연결: `wss://<PLAZA_SERVER>/dm/<thread_id>?token=<supabase access token>` (지금 방 연결과 같은 방식). DO 는 연결 때 `dm_member_check(thread_id)` 로 멤버·단짝·차단 확인.

### 화면 → 서버
| type | 모양 | 비고 |
|---|---|---|
| `hello` | `{ type:'hello', since: 0 }` | 접속 직후. 최근 50개 + 읽음 상태 받음 |
| `history` | `{ type:'history', before: seq, limit: 50 }` | 위로 스크롤 |
| `send` | `{ type:'send', cid:'임시id', kind:'text', text }` | 300자 · 01 필터 · 1초 1개 · 같은 말 반복 막기 |
| | `{ type:'send', cid, kind:'sticker', sticker:'heart_01' }` | 가진 스티커인지 확인 (기본 스티커는 누구나) |
| | `{ type:'send', cid, kind:'roomshot', photo:{ key, w, h }, room:{ owner: uid } }` | 사진 모드로 찍은 방 사진 (5번으로 올린 key) |
| | `{ type:'send', cid, kind:'photo', photo:{ key, w, h } }` | 내 폰 사진 — 기능 스위치 `dm_photo` 켜진 판만 |
| `react` | `{ type:'react', seq, emoji: '💗'|'😂'|'😮'|'😢'|'👏'|'🔥'|null }` | 한 사람 한 메시지에 1개 (null = 빼기) |
| `unsend` | `{ type:'unsend', seq }` | 내가 보낸 것만. 7일 숨김 보관 후 삭제 |
| `read` | `{ type:'read', seq }` | 서버가 `dm_mark_read` 도 갱신 |
| `typing` | `{ type:'typing', on: true|false }` | 입력 중 끈 사람은 안 보냄. 서버는 5초 뒤 자동 false |

### 서버 → 화면
| type | 모양 |
|---|---|
| `history` | `{ type:'history', msgs:[메시지…], more: bool, reads: [12, 15, 9], me_read: 15 }` |
| `msg` | `{ type:'msg', msg: 메시지 }` (내가 보낸 것도 이걸로 다시 옴, `cid` 포함) |
| `send-fail` | `{ type:'send-fail', cid, reason: '오류 코드' }` |
| `react` | `{ type:'react', seq, reactions: { '💗': 2, '😂': 1 }, mine: '💗' }` (받는 사람마다 mine 다름) |
| `unsent` | `{ type:'unsent', seq }` → 양쪽 화면에서 사라짐 |
| `reads` | `{ type:'reads', reads: [12, 15] }` — **읽음 표시 켠 다른 멤버들의 last_read_seq 만** (누가인지는 빼고). 1:1 이면 값 0~1개, 단체방은 n명. 내가 읽음 표시를 끄면 이 메시지를 안 보내 줌 |
| `typing` | `{ type:'typing', nick, on }` (나 빼고, 입력 중 표시 켠 사람끼리만) |
| `protect` | `{ type:'protect', until }` — 임시 보호 시작(18): 보내기 막힘 |

메시지 모양:
```js
{ seq, cid?, from: uid, nick, at, kind: 'text'|'sticker'|'roomshot'|'photo'|'system',
  text?, sticker?, photo?: { url, w, h, expired: false }, room?: { owner, nick, can_visit: bool },
  reactions: { '💗': 1 }, mine_reaction: '💗' | null }
```
- `room.can_visit`: **받는 사람 기준** 그 방에 들어갈 수 있는지 (17번 방 공개 범위). 사람마다 다르면 화면이 [🏠 놀러 가기] 누를 때 `room_enter` 결과로 다시 확인하니 대략값이어도 됨.
- `system`: "하나 님이 모임에 들어왔어요" 같은 안내 (text 에 담기).
- 90일 지난 사진은 `photo.expired: true`, `url: null` → 화면에 "만료된 사진".

### 새 DM 알림 (서버 6) — 지금 우체국(hub) 길
대화방을 안 열어 둔 사람에게 hub 가 지금 접속한 맵 방으로 `{ type:'dm-notify', thread_id, seq, from_nick, kind, preview }` 를 보내 주세요.
화면은 `online.js` 가 이 type 을 `emit('dm-notify', m)` 하도록 한 줄 추가해 둠 → 📱 폰 버튼 숫자 점.

---

## 4. 사진 올리기 (서버 5) — R2
### `dm_photo_upload(thread_id, kind 'roomshot'|'photo', bytes int, mime 'image/jpeg'|'image/webp')` → `{ key, put_url, expires_in: 300 }`
- 오류: `daily_photo_limit`(방 사진+폰 사진 하루 30장) · `too_big`(400KB 넘음) · `feature_off`(`photo` 인데 `dm_photo` 꺼진 판) · `unavailable`.
- 화면이 **먼저** 긴 변 1080px · 400KB 이하 · JPEG 다시 저장(EXIF·GPS 전부 빠짐)으로 만들어 PUT 합니다 (`src/photoPrep.js`). 서버는 크기·종류만 다시 확인.
- R2 `dm/` 폴더 **90일 수명 주기**, 읽기 주소는 방 서버가 메시지에 넣어 줌(서명 주소 또는 Worker 경유 — 멤버만 볼 수 있게).

---

## 5. 신고 · 차단 (서버 7)
### `dm_report(thread_id, seq, reason 'bad'|'private'|'sexual'|'scam'|'etc', detail text)` → `{ ok: true, protected: bool }`
- 서버가 **앞뒤 20개 메시지**를 DO 에서 꺼내 `reports`(종류 'dm')에 붙임 · 단체방에서 서로 다른 3명 → 임시 보호(`protected: true`) · 관리자 화면엔 신고된 대화만.
- 화면은 신고 즉시 내 화면에서 그 메시지를 흐리게 + "이 사람 차단도 할까요?".
- 차단은 지금 `block_user` 그대로 씀. 차단하면 1:1 방은 목록에서 빠지고(`dm_threads` 가 안 내려 줌), 모임 방에선 그 사람 메시지가 화면에서 '차단한 사용자' 로 가려짐(화면이 `my_blocks` 로 처리).
- 사진 신고 → 받은 사람 화면 즉시 흐림(화면) · 불법촬영물·미성년 성적 이미지 → `sexual` 신고 시 서버가 바로 R2 삭제 + 운영자 알림 (05).

---

## 6. 👭 모임 (11번 3장 · 서버 4) — Supabase
표: `groups(id, name 12자, emoji, color, owner, created_at)` · `group_members(group_id, uid, role 'owner'|'member', joined_at)` · `group_invites(id, group_id, from_uid, to_uid, created_at, status)` · `group_links(code 8글자, group_id, expires_at 7일)` · `group_requests(group_id, uid, created_at)`

| 함수 | 인자 | 응답 |
|---|---|---|
| `groups_mine()` | — | `[{ id, name, emoji, color, role, member_count, thread_id, pending_requests }]` |
| `group_create(name, emoji, color)` | | `{ id, thread_id }` — **모임 단체방 자동 생성**, 만든 사람 = 방장 |
| `group_members(group_id)` | | `[{ uid, nick, role, is_friend }]` (멤버만 볼 수 있음) |
| `group_invite(group_id, uids uuid[])` | 단짝만 초대 가능 | `{ sent: 2, skipped: ['unavailable'] }` |
| `group_invites_mine()` | | `[{ id, group: { id, name, emoji, member_count }, from_nick, at }]` (멤버 닉네임은 들어오기 전엔 안 보임) |
| `group_invite_respond(invite_id, accept bool)` | | `{ ok, group_id }` — 수락하면 멤버 + 단체방 멤버 추가 + system 메시지 |
| `group_link_create(group_id)` | 방장만 · `kakaoInvite` 켠 판 | `{ code, url, expires_at }` |
| `group_link_preview(code)` | | `{ name, emoji, member_count }` |
| `group_join_request(code)` | | `{ ok: 'requested' }` |
| `group_requests(group_id)` | 방장만 | `[{ uid, nick, at }]` |
| `group_request_respond(group_id, uid, accept)` | 방장만 | `{ ok }` |
| `group_leave(group_id)` | | `{ ok }` — 단체방에서도 나감, **알림 없음**. 방장이 나가면 가장 오래된 멤버가 방장(없으면 모임 없앰) |
| `group_kick(group_id, uid)` | 방장만 | `{ ok }` |
| `group_update(group_id, name?, emoji?, color?)` | 방장만 | `{ ok }` |
| `group_transfer(group_id, uid)` | 방장만 | `{ ok }` |
| `group_delete(group_id)` | 방장만 | `{ ok }` — 단체방도 닫힘(읽기만 → 30일 뒤 삭제 제안) |

- 모임 최대 12명 · 이름은 01 필터.
- 같은 모임 멤버끼리 1:1 DM: `dm_open_pair` 가 "단짝 **또는** 같은 모임 멤버" 이고 상대 `dm_policy` 가 `friends_groups` 일 때 허용.

---

## 7. 기능 스위치 (서버 9) — `catalog_meta.features`
화면이 읽는 키 (`src/features.js`):
| 키 | 뜻 | 기본 | toss |
|---|---|---|---|
| `phone` | 📱 갸루 폰 + 하단 바 4칸 | 켬 | 켬 |
| `dm` | 💬 DM 앱 전체 (단짝 1:1) | 켬 | **끔** |
| `groupChat` | 👭 모임 + 모임 단체방 | 켬 | 끔 |
| `dm_photo` | 📷 내 폰 사진 보내기 | 켬 | 끔 |
| `kakaoInvite` | 모임 카톡 초대 링크 | 끔 | 끔 |
| `oldWhisper` | 옛 채팅창 '💌 귓속말' 탭 | 끔 | 끔 |
| `mapChat` · `globalChat` | 옛 맵·전체 채팅 | 끔 | 끔 |
> ⚠️ 원래 `dm` 키는 옛 귓속말 탭을 켜고 끄던 키였는데, 이제 **DM 앱** 뜻으로 쓰고 옛 귓속말 탭은 `oldWhisper` 로 옮겼습니다. 서버 설정 표에 `dm:true` 가 있으면 이제 DM 앱이 켜집니다.

## 8. 없애기 (서버 8)
- 화면: 옛 채팅창의 전체·맵 탭과 귓속말 탭은 기능 스위치로 숨김(코드는 남김). 방 말풍선(17)은 그대로.
- 서버: `whisper` · `global` 경로는 기능이 꺼진 동안 남겨 두고, 2차 정리 때 지워도 됨 (화면은 이미 안 씀).

## 9. 화면 쪽 가짜 모듈
- `src/dmApi.js` 의 `MockDmApi` 가 위 모양 그대로 동작 (localStorage `garu-dm-mock-v1`, 가짜 단짝 3명·모임 1개, 답장·입력 중 흉내).
- 켜지는 때: 개발 서버(`npm run dev`) 또는 주소에 `?dmmock=1`. 배포 빌드에선 `ServerDmApi`(위 함수들 호출)로 바뀌고, 서버 함수가 아직 없으면 DM 앱에 "서버 준비 중" 만 보임 → **테스트 서버에 가짜 대화가 섞일 일 없음**.
