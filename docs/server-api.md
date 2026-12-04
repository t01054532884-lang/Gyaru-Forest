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

## 6. 서버 저장·돈 (2-1) — 실제 서버 적용·테스트 완료

돈·유료 꾸미기·옷은 **이 함수로만** 바뀐다. 화면은 결과의 `coins`·`item`·`body`·`makeup`으로 화면 값을 맞춘다(화면에서 직접 더하고 빼지 않기). 가격은 서버 가격표(`catalog`, `node server/gen-catalog.mjs`로 게임 코드에서 생성)가 정함.

| 함수 | 보낼 것 | 돌려주는 것 / 오류 |
|---|---|---|
| `eco_state` | `{}` | `{coins, body, makeup, items, claims, earned_today, cap}` |
| `eco_start` | `{body:{skin,hair,hairStyle,faceShape}, outfit:{top,bottom,shoes}}` (첫 캐릭터 완성 때 한 번) | 상태 / `already` |
| `eco_buy` | `{sku:'cloth:heart_tee', qty:1, color:'#ff7fbf'}` · `{sku:'seed:carrot', qty:5}` | `{ok, coins, item}` / `no_money` `unknown_item` `owned` `qty` |
| `eco_sell` | `{sku:'fish:fish_carp', qty:3}` | `{ok, coins}` / `fish_cap`(물고기 하루 300) `daily_cap`(전체 8,000) `unknown_item` |
| `eco_quest` | `{qid:'q1'}` | `{ok, coins, item}` / `already` |
| `eco_body` | `{new_body:{faceShape:'oval'}}` (바뀐 것만 계산) | `{ok, coins, body, cost}` / `no_money` `not_started` |
| `eco_makeup` | `{new_makeup:{lens:'#ff6fb5', ...}}` | `{ok, coins, makeup, cost}` (지우기·맨얼굴은 0) / `no_money` |
| `save_progress` / `load_progress` | `{data:{...진행 상태}}` | 돈·꾸미기·옷 칸(coins·look·makeup·items·unlocked)은 서버가 자동으로 뺌 |
| `claim_attendance` | `{}` | `{ok, coins, amount, streak}` (하루 80, 7일째 +250) / `already` |
| `claim_first` | `{kind}` kind = first_prop·first_save·room_info·first_visit·first_sticker·first_outfit·first_diary | `{ok, coins, amount}` / `already` `not_yet`(서버가 아직 조건 안 맞는다고 판단) |

sku 이름: `seed:<작물>` `cloth:<옷id>` `sapling:<과일>` `field:1|2` `chicken` `camp:<매점>` `pick:<번호>` `craft:<공방>` / 팔기 `crop:` `fruit:` `ore:` `egg:` `fish:` `gemcraft:`. 리본룸 가구·소품 sku는 아이템 코드가 생기면 gen-catalog에 추가(관리자팀).

## 7. 리본룸 방 — 실제 서버 적용·테스트 완료

| 함수 | 보낼 것 | 돌려주는 것 |
|---|---|---|
| `get_room` | `{o: 주인uid}` | `{owner, nick, bio, interest_tags, name, visibility, tags, layout, version, allow_quiet, guestbook_policy, mine}` / 못 보면 `null` |
| `save_room` | `{layout:{items:[...], floor, wallpaper}, expected_version}` | `{ok, version}` / `conflict`(다른 곳에서 먼저 저장 → 편집 내용 유지하고 다시 불러오기 안내) `too_many`(200개) `too_big` |
| `set_room_info` | `{room_name?, vis?:'public'|'friends'|'private', room_tags?:[최대 5]}` | `{ok}` |
| `set_room_options` | `{quiet?:true/false, gb?:'all'|'friends'|'closed'}` | `{ok}` |
| `list_rooms` | `{tab:'new'|'friends', tag?, lim?}` | `[{owner, nick, name, visibility, tags, last_active, photo}]` (빈 방·차단 관계 제외) |
| `write_room_guestbook` | `{owner_id, msg(40자), sticker_id?}` | `'ok'` / `daily_limit` `closed` `friends_only` `unavailable` `too_long` `empty` `self` |
| `hide_guestbook` | `{entry: id, hide: true/false}` (방 주인만) | `'ok'` |
| 방명록 읽기 | `GET /rest/v1/guestbook?owner=eq.<주인>&select=id,writer,body,sticker,hidden,created_at&order=created_at.desc` | |
| 찜 | `POST/DELETE /rest/v1/room_favorites` `{user_id: 내uid, owner}` | |
| 프로필 | `PATCH /rest/v1/profiles?id=eq.<내uid>` `{interest_tags:[최대 3], bio:'30자'}` | |

**방 실시간**: `net.connect({..., map:'room', ch: 주인uid})` → 서버가 `can_enter_room`으로 확인(비공개·친구만·차단), 정원 8명, 주인에게 내보내지면 24시간 못 들어옴(close code 4001, `'kicked'` 메시지). 방 주인만 `net.send({type:'kick', uid})`. 꾸미기 저장 뒤 주인이 `net.send({type:'room-updated', version})` 보내면 방 안 사람에게 `'room-updated'` → 다시 `get_room`. 마을·캠프는 기존 `map:'plaza'|'camp'`.
**지금 대화 중 인원**: `GET <서버>/rooms-online` → `{주인uid: 인원}`.
배치 JSON: 기획 10번 9-1 형식(물건마다 uid, 소품은 `{on: 가구uid, slot}`).

## 🌷 리본 가든 (08-garden.sql, 2026-12-04)
모두 `rpc(이름, 인자)`. 실패하면 `{error: ...}`, 성공하면 `{ok: true, ...}`. 남은 시간은 **응답의 `now`·`ready_at`** 으로 계산 (기기 시계 안 믿음).
| 함수 | 인자 | 돌려주는 것 · 오류 |
|---|---|---|
| `garden_state` | — | now, coins, plots[{plot, crop, planted_at, ready_at, ready, watered, boosts, shiny(다 자란 칸만)}], level, slots, bag{daisy, "daisy*"(반짝)}, harvests, unlocked[], boosts, boost_used_today, boost_bought_today, sell_today, sell_left, tutorial{seed, boost} |
| `garden_plant` | plot, crop | plots, coins · unknown_crop, bad_plot, locked{need}, occupied, coins |
| `garden_tutorial_seed` | plot(기본 0) | 데이지 1분, 씨앗값 0 · already, bad_plot, occupied |
| `garden_water` | plot | ready_at, now · empty, ready, already |
| `garden_boost` | plot | ready_at, ready, now, boosts, boost_used_today · empty, ready, plot_max, day_max, no_boost |
| `garden_buy_boost` | qty(1~5) | coins, boosts · qty, day_max{left}, coins |
| `garden_tutorial_boost` | — | boosts · already |
| `garden_harvest` / `garden_harvest_all` | plot / — | got[{plot, crop, shiny}], bonus_boost(10번마다), bag, harvests, boosts · not_ready |
| `garden_sell` | crop, qty, shiny(기본 false) | coins, gain, bag, sell_left · not_owned{have}, garden_cap{left, price}, daily_cap, unknown_crop |
| `garden_expand` | — | coins, level, slots · max, coins{cost} |
| `claim_first` | 'first_plant' 30 · 'first_harvest' 50 · 'first_sell' 50 · 'first_buy' 50 (추가) | 실제 기록 있을 때만 · not_yet, already |
- 작물·규칙 숫자는 `src/garden.js` (서버와 같은 값). 바꾸면 관리자팀이 gen-catalog 로 서버에 다시 적용.
- 아직 없음: 스토리 보상에서 영양제 +1 / 7일 연속 +3 (스토리 서버 만들 때).

## 💬 DM · 👭 모임 (schema-15·16, 방 서버 dm.js — 2026-12-06)
2팀 요청서(`docs/dev2-api-request.md`, dev2-dm 브랜치)의 이름·모양을 그대로 따름. 다른 점만 적음.
- **사진 올리기**: `dm_photo_upload(thread_id, kind, bytes, mime)` → `{ key, bucket:'dm', path, expires_in }` (put_url 아님).
  화면이 Supabase Storage에 직접 올림: `supabase.storage.from('dm').upload(path, blob, { contentType })` — 10분 안, 내가 받은 path만 됨(저장소 규칙).
  메시지 보내기: `{ type:'send', kind:'roomshot'|'photo', photo:{ path, w, h }, room?:{ owner, nick } }`.
  받을 때 `photo.url`은 null → 화면이 `storage.from('dm').createSignedUrl(path, 3600)`로 받음(대화방 멤버만 됨). 90일 지나면 `photo.expired:true, path:null`.
  R2는 결제 등록 뒤 옮길 예정(그때 path 모양 유지).
- **신고**: Supabase 함수가 아니라 방 서버로 `{ type:'report', seq, reason, detail }` → `{ type:'report-ok', seq, ok }`. 서버가 앞뒤 20개를 붙여 `dm_report` 기록, 단체방 3명이면 `protect`, `sexual`이면 사진을 '만료'로 바꿈.
- 접속: `wss://gyaru-forest-plaza.choose-c.workers.dev/dm/<thread_id>?token=<access token>&invite=<초대 코드>` (초대 코드는 지금 방 연결과 같음).
- 새 DM 알림: 대화방을 안 연 멤버에게 지금 있는 맵 방으로 `{ type:'dm-notify', thread_id, seq, from_nick, kind, preview }`.
- `dm_settings()`의 `minor`는 나이 정보가 아직 없어 항상 true.
- 모임 시스템 메시지("○○님이 들어왔어요")는 아직 없음(다음에 방 서버에서).

## 📷 스토리 사진 (schema-17 — 2026-12-06)
- `story_photo_upload(bytes, mime)` → `{ key, bucket:'stories', path:'<uid>/<32hex>.jpg', expires_in }` · 오류 `daily_photo_limit`(하루 10장, DM 30장과 따로) · `too_big` · `bad`
- 올리기: `storage.from('stories').upload(path)` (10분 안, 내 폴더·예약한 key만) · 보기: `createSignedUrl(path)` — 올린 사람 + 친구 + 같은 모임 멤버만, 90일까지 (스토리 표의 공개 범위가 생기면 그 규칙으로 좁힘)
- 신고: `story_photo_report(path, reason, detail?)` → `{ ok, removed }` — `sexual`이면 즉시 아무도 못 봄
- 안내 카드 '처음 한 번'은 `dm_settings().photo_notice_at`·`dm_set_settings({p:{photo_notice_seen:true}})`를 같이 씀
