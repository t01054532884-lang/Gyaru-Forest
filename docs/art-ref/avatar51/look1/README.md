# 51 시범 한 벌 (look1) — 4-style-intro 핑크 트윈테일 기준, 자체 제작 SVG (크레딧 0)
기획: `docs/plan/51-아바타-리디자인.md` 5장. 옛 1024×1536 캔버스 좌표로 그림(3팀 변형 틀을 같이 통과하게). `public/doll` 은 안 건드림.

## 파일 (`doll/`)
| 파일 | 내용 | 게임에서 |
|---|---|---|
| head_mask / head_fixed | 갸름·뾰족 턱 얼굴형(턱 끝 511,684) + 작은 귀 + 가는 목(489~533) · 음영은 mask 회색 | 피부색 곱하기 / 선 |
| eyes_clip · eyes_white · eyes_fixed · eyes_skin | 반쯤 감긴 눈(윗눈꺼풀 거의 수평, 홍채 위 약 1/4), 윙 아이라인, 반짝임(흰색 알파 1) · 스모키 그늘 | 시안 4와 같은 4장 구성 |
| eyes_lash | 속눈썹 — **앞머리 위**에 그림 (기준 그림처럼 앞머리에 겹침) | 3팀: 앞머리 위 레이어 필요 |
| brows_fixed | 가는 눈썹 — 미리보기는 앞머리 위에 알파 0.65 | 3팀: 눈썹 코드 대신/위치 |
| iris.json | 미리보기 홍채 원 (606,512)/(416,512) r 38.5 | 게임은 코드 홍채 |
| hair-twin_back_mask/fixed | 머리 뒤 + 트윈테일(웨이브 다발 5개 × 2) | 머리색 곱하기 / 선·윤기 |
| hair-twin_front_mask/fixed | 일자 앞머리(가는 V 틈) · 정수리 윤기 띠 · 옆 가닥 · 검정 리본(fixed, 고정색) | 머리색 곱하기 / 선·윤기·리본 |
- 코·입은 시안 4 (`../doll/face-nose-button_*`, `face-lips-full_*`)

## 도구 (`tools/`, NODE_PATH = garu-forest/server/node_modules)
- `face.cjs` · `hair.cjs` → doll/ 다시 그림
- `compose.cjs` → 미리보기 합성(게임 코드 안 씀): 옛 몸은 머리 위쪽(y<704)을 지우고 씀, k·legs 는 3팀 headscale 과 같은 방식
- `sheetmid.cjs` → `../sheets/look1-mid.png` (얼굴·머리 중간 시트)
- `grid.cjs` → 좌표 격자 보기

## 옷 (outfit.cjs) — 옛 몸 좌표
| 파일 | 내용 |
|---|---|
| top-corset1_mask/fixed | 분홍 코르셋: 하트 목선 + 검정 레이스 단, 가는 검정 끈, 가운데 검정 판 + 분홍 끈 X·금색 구멍·작은 리본, 뼈대 선, 어깨 검정 프릴 |
| bottom-frill1_mask/fixed | 프릴 층 치마: 분홍 2단 + 맨 아래 검정 레이스 단(mask 진회색이라 옷 색을 바꿔도 검정) |
| shoes-ribbon1_mask/fixed | 리본 통굽: 검정 앞코(fixed) + 분홍 높은 굽(mask, 88px) + 분홍 리본(fixed) |
| neck-choker1_fixed | 검정 초커 + 금테 분홍 하트 — 새 목이 머리 레이어라 미리보기는 머리 묶음(같이 줄임) |
| acc-hoop_fixed | 금색 링 귀걸이 (귓불 706,590 / 316,590) |
| body1_mask/fixed | **미리보기용 맨살 몸통·위팔·허벅지** — 옛 몸의 티·쇼츠를 지우고 깖. 3팀 새 체형이 오면 버림 |
- 시트: `../sheets/look1.png` (`tools/sheet1.cjs`) — 전신 옛 비율 / 머리 0.75·다리 1.1(headscale 방식) / 기준 그림, 얼굴 확대, 색 바꾸기 3종
- 3팀 새 체형 변형 틀은 아직 없음 → 받으면 옷 3장·body1 을 그 틀에 통과시켜 다시 시트

## 따온 한 벌 (doll2) — 관리자 피드백(417ec62 검토) 반영, 기준 그림에서 직접 따 옴
기준 그림 `docs/plan/ref-51/4-style-intro.webp` 왼쪽에서 두 번째 핑크 트윈테일을 **새로 그리지 않고 따 와서** 정면 대칭으로 바로잡음. 칠한 질감 그대로, 명암은 회색 mask 라 색 바꾸기 유지. Higgsfield 0 크레딧.

순서 (tools/, NODE_PATH=garu-forest/server/node_modules):
1. `trace0.cjs` → `trace/head_raw.png`(머리: 2.689배, +4.87° 기울기 바로잡기, 눈 가운데 → 옛 좌표 511,516) · `trace/body_raw.png`(몸: 1.95배, 기울기 없음, 최종 좌표 발바닥 1480)
2. `trace1.cjs head|body` → `*_sym.png` 보는 사람 기준 왼쪽 반을 뒤집어 대칭. 몸은 살짝 돌아서 있어 줄마다 가운데 선을 옮김(`seglib.bodyOff`: 초커 516 · 코르셋 끈 538 · 허벅지 511 · 통굽 사이 532)
3. `exphead.cjs` → 머리·얼굴 레이어, `touchface.cjs` → 고칠 점(입술 1.18배·살짝 벌림, 볼 블러셔, 윤기 띠 부드럽게, 머리 외곽 배경 테 벗기기, 속눈썹 자리 구멍 메우기, 귀걸이 금색)
4. `expbody.cjs` → 몸·옷 레이어 (옆 사람과 잡은 손은 버리고 손 새로 그림)
5. `compose2.cjs` 미리보기 합성 / `sheet2.cjs` → `../sheets/look1-trace.png`
(`trace/` 는 기준 그림에서 다시 만들 수 있어 커밋 안 함, 21MB)

좌표: **머리 묶음은 옛 좌표(1024×1536, 눈 가운데 511,516)** → 합성 때 **k = 0.725, 기준점 P = (511, −91)** 로 줄이면 눈 가운데가 (511,349). **몸 묶음은 이미 최종 좌표**(발바닥 1480, 변형 필요 없음).

| 파일 | 묶음 | 내용 |
|---|---|---|
| hair-twin_back_mask/fixed | 머리(뒤) | 트윈테일 뒷머리·꼬리 컬 — mask 회색 명암, fixed 선·윤기 |
| head_mask/fixed | 머리 | 뾰족 턱 얼굴·귀 피부(mask), 선·볼 블러셔(fixed) |
| eyes_white/clip/fixed/lash | 머리 | 흰자 / 홍채 자르는 틀 / 아이라인·날개·속눈썹·반짝이 / 앞머리 위로 올라오는 속눈썹. 홍채는 코드(`iris.json`: L 418,519 · R 604,519 · r 35) |
| lips_mask/fixed | 머리 | 도톰한 입술(회색) + 살짝 벌린 틈·윤기 |
| hair-twin_front_mask/fixed | 머리(앞) | 일자 앞머리·정수리 가르마·리본 사이 머리 |
| hair-twin_bow_fixed | 머리(앞) | 검정 리본 2개 (각진 주름·회색 하이라이트) |
| acc-hoop_fixed | 머리 | 금색 링 귀걸이 |
| body_mask/fixed | 몸 | 맨살 몸(옷 밑 메움)·새 손 |
| corset_mask/fixed | 몸 | 분홍 코르셋 + 가운데 검정 끈 판·리본·검정 어깨 프릴·끈 |
| skirt_mask/fixed | 몸 | 분홍 프릴 2단(mask) + 검정 단(fixed) |
| legwear_fixed | 몸 | 가터·망사 스타킹·분홍 리본 밴드 |
| shoes_mask/fixed | 몸 | 분홍 통굽(mask) + 검정 앞코·분홍 리본(fixed) |
| choker_fixed / bracelet_fixed | 몸 | 하트 초커 / 금색 팔찌 |

### 2차 (관리자 고칠 점 1~7 반영)
- 눈: 윗눈꺼풀이 홍채 윗부분을 덮게 눈 구멍(OPEN)을 낮춤, 눈 둘레 네모 자국 지움. 미리보기 홍채는 세로 그라데이션 + 큰 흰 반짝임(게임은 코드 홍채라 연결 때 맞춤)
- 입: 뒤집지 않은 기준 입(head_raw)을 그대로 가운데로 옮김 / 코: 작은 그늘 + 밝은 점 / 볼터치 진하게
- 턱 아래 목은 머리 그림에서 잘라 내고 몸 그림(body)에만 둠. 머리·몸 외곽 보라 배경 자국 벗김
- 다리: 줄마다 가운데 선을 옮겨 왼다리 가운데를 x 412 로 곧게(X자 없앰), 가랑이 살색 조각 제거, 통굽 사이는 기준만큼
- 손: `hands_mask/fixed` 손가락 나뉜 작은 손(치마 위에 그림) + `nails_clip`(네일 칠할 자리)
- 피부: 미리보기 기본을 게임 `avatar.js SKIN[1] #f6c7a8` 로, mask 는 밝은 살 ≈ 250 이라 곱하면 제 색
- 맨몸: 옷 밑 몸통은 손으로 잡은 맨몸 윤곽(TORSO), 옷 자국 자리는 원통 그늘로 새로 칠함, 몸 외곽선. `basewear.cjs` → `top-tee_*`, `bottom-shorts_*` (기본 티·쇼츠)
- 새 기본 몸 윤곽: `outline.cjs` → `doll2/body_outline.png`, `doll2/body_coords.json` (줄마다 살 구간, 최종 좌표)
- 맨발은 아직 없음(발목 1336 까지, 그 아래는 통굽 속)

## 3차 (기획 51 6절 그림체 기준, 12/23)
- **비율 고정값 1 : 3.30** — 머리카락 맨 위(리본 제외) y 90 · 턱 511 · 맨발 바닥 1480 → 머리 421 : 전체 1390. 머리 묶음은 옛 머리 좌표를 k 0.805, 기준점 (511, −91.8)로 얹음(눈 가운데 511, 397.5). 값은 `doll2/ratio.json`. 통굽(신발 밑 1530)을 신고 재면 1 : 3.42.
- **새 기본 몸** `tools/newbody.cjs` — 옷 자국에서 따지 않고 새로 그림(어깨·허리·골반, 맨발, 외곽선 3px 같은 굵기, 셀 그늘). 티·쇼츠 `basewear.cjs` 다시 맞춤. 따 온 옷은 `trace/wear`(옛 몸) → `warpwear.cjs`(세로 대응 표·다리 20px 안쪽) → `cleanwear.cjs`(옛 팔 선·구멍·신발 사이 보라·부스러기 정리) → `doll2`.
- **눈** `tools/eyes3.cjs` — 기준 왼눈을 눈꺼풀·아이라인·속눈썹까지 통째로(살색으로 덮지 않음), 홍채는 눈구멍 모양으로 잘림, 홍채 가운데 (416,512) r 34.
- **입·볼** `touchface.cjs` — 입술색만 골라 기준 크기(약 57px)·또렷한 경계, 볼터치 연하고 넓게.
- **머리** `tools/hair3.cjs` — 트윈테일 꼬리를 같은 기준 그림 맨 왼쪽 금발 포니테일의 굵은 컬(4덩어리, 크기 제각각)에서 따 와 회색 mask 로. 옛 S자 꼬리는 지움. 옆머리는 `hair-twin_side` 층으로 분리(얼굴 위·앞머리 밑). 머리 위 삐친 조각 정리.
- 다시 만들기: `node exphead.cjs; node touchface.cjs; node eyes3.cjs; node hair3.cjs; node expbody.cjs; node newbody.cjs; node basewear.cjs; node warpwear.cjs; node cleanwear.cjs; node cleanwear.cjs; node outline.cjs; node sheet2.cjs`
