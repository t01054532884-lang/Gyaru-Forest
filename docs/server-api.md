# 갸루의 숲 서버 사용법 (개발팀용)

관리자팀이 만든 서버 기능을 게임 화면에 붙일 때 이 문서를 보면 된다.
서버 코드: `server/src/index.js`, DB: `docs/supabase-schema*.sql`, 연결 모듈: `src/online.js`, `src/auth.js`, `src/multiplayer.js`.

## 1. 실시간 (OnlineNet, `game.net`)

| 하고 싶은 것 | 보내기 | 받는 이벤트 `net.on(...)` |
|---|---|---|
| 맵 채팅 | `net.sendChat(text)` | `'chat'` `{uid, nick, text, at}` |
| 전체 채팅 (모든 맵, 10초에 1번) | `net.sendGlobal(text)` | `'global'` `{uid, nick, map, text, at}` |
| 귓속말 | `net.sendWhisper(상대닉네임, text)` | 성공 `'whisper'` `{from, fromNick, to, toNick, text, at, mine?}` (mine=true면 내가 보낸 것) / 실패 `'whisper-fail'` `{to, reason}` |
| 친구 접속 상태 | `net.requestPresence()` | `'presence'` `{list:[{uid, nick, online, map}]}` (map은 친구가 '맵까지 보이기'일 때만, 숨김이면 online=false) |
| 막힘 안내 | — | `'chat-blocked'` `(reason, chat)` |

- 글자 수는 40자. 맵 채팅·귓속말은 1.5초에 1번, 전체 채팅은 10초에 1번.
- `whisper-fail` reason: `not_found`(그런 닉네임 없음) · `friends_only`(친구만 귓속말 받음) · `unavailable`(받을 수 없음 — 차단·거부, 이유는 숨김) · `self` · `offline`(접속 안 함) · `server`
- `chat-blocked` reason: `private`(⚠️ 개인정보가 노출되는 채팅은 막혀있습니다) · `bad`(욕설) · `link` · `fast`(1.5초) · `fast-global`(전체는 10초에 한 번)
- 60초 안에 나눠 보낸 번호·주소도 서버가 이어 붙여 검사함.
- 다른 유저 목록: `net.peers` (Map uid → {nick, group...}), `'peers'` 이벤트, `'system'`(들어왔어요/나갔어요).
- 말풍선은 ⚙️ `garu-settings.bubbles === false`면 안 뜸(online.js가 처리).

## 2. 친구 (Supabase 함수, 로그인 토큰으로 호출)

`POST {SB_URL}/rest/v1/rpc/<함수>` · 헤더 `apikey: SB_KEY`, `Authorization: Bearer <세션 access_token>`, `Content-Type: application/json`
(auth.js의 `getSession()`으로 토큰을 얻는다)

| 함수 | 보낼 것 | 돌려주는 것 |
|---|---|---|
| `send_friend_request` | `{target: uid, msg?: '20자'}` | `'sent'` `'now_friends'`(상대도 신청해 둠) `'already_friends'` `'unavailable'` `'my_list_full'` `'too_many_pending'` `'daily_limit'` `'invalid'` |
| `respond_friend_request` | `{sender: uid, accept: true/false}` | `'now_friends'` `'declined'` `'not_found'` `'my_list_full'` |
| `cancel_friend_request` | `{target}` | 없음 |
| `remove_friend` | `{target}` | 없음 |
| `my_friends` | `{}` | `[{uid, nickname, presence}]` |
| `write_guestbook` | `{owner_id, msg}` | `'ok'` `'not_friend'` `'daily_limit'` |
| `get_friend_island` | `{friend}` | 섬 모습 JSON (친구·허락했을 때만) |

받은 신청 목록: `GET /rest/v1/friend_requests?to_user=eq.<내uid>&status=eq.pending&select=from_user,message,created_at`
→ 닉네임은 `GET /rest/v1/profiles?id=in.(uid1,uid2)&select=id,nickname`

## 3. 설정 (서버 저장, ⚙️에서)

`GET /rest/v1/user_settings?select=*` (본인 줄만 보임)
`PATCH /rest/v1/user_settings?user_id=eq.<내uid>` 바꿀 수 있는 칸만:
- `friend_requests_on` (true/false)
- `whisper_policy` (`everyone` / `friends` / `nobody`, 기본 friends)
- `presence_policy` (`map` / `online_only` / `hidden`, 기본 map)
- `island_visit` (`friends` / `nobody`)
- `friend_login_toast` (true/false)

## 4. 신고·차단 (표에 바로)

- 신고: `POST /rest/v1/reports` `{reporter: 내uid, target, reason, chat_context: [...최근 20줄]}`
- 차단: `POST /rest/v1/blocks` `{blocker: 내uid, blocked}` · 해제 `DELETE /rest/v1/blocks?blocker=eq.<내uid>&blocked=eq.<상대>` · 목록 `GET /rest/v1/blocks?select=blocked`
- 차단하면 친구·신청은 DB가 자동으로 정리함. 귓속말도 서버가 막음(서로).

## 5. 하면 안 되는 것

- 돈·유료 꾸미기·아이템을 `saves`나 클라이언트에서 직접 확정하지 않기 (`player_economy`는 서버 함수로만 바뀜, 아직 함수 없음 → 관리자팀이 만들 예정).
- 입력칸에 실시간 검사 넣을 때 한글 조합 중(compositionstart~end)엔 칸 모양 바꾸지 않기 (아이폰 입력 끊김).
