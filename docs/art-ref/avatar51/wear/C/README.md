# 옷 C1~C8 — 16벌, 앞 + 뒤 (12/24)

원본 `gpt/hf/C1~C8-*.webp`(윗줄 = 첫 옷, 아랫줄 = 둘째 옷, 왼쪽 = 앞, 오른쪽 = 뒤)를 01-a 몸 틀(1024×1536) 층으로 옮김. 힉스필드 크레딧 0(새로 그린 것 없음).
3팀은 아래 표의 `게임 id` ↔ 파일로 연결하면 돼요. 층 형식은 기본 옷 A(`../A/README.md`)와 같아요.

## 파일 ↔ 게임 id
| 묶음 | 게임 id(src/avatar.js) | 옷 | 원본 | 앞 층 | 뒤 층 | 색 고정 층 | 조각 앞/뒤 | 선 굵기 중앙값 앞/뒤 | 꺾임 최대 앞/뒤 | 톱니 앞/뒤 |
|---|---|---|---|---|---|---|---|---|---|---|
| C1 | `jersey` | 라인 저지(크롭 · 긴 소매) | `gpt/hf/C1-jersey-hearttee.webp` | `doll/jersey_{orig,mask,gloss,fixed}.png` | `doll/back_jersey_{orig,mask,gloss,fixed}.png` | — | 1/1 | 5.91/5.92 | 3.58/3.6 | 0/0 |
| C1 | `heart_tee` | 하트 티 | `gpt/hf/C1-jersey-hearttee.webp` | `doll/heart_tee_{orig,mask,gloss,fixed}.png` | `doll/back_heart_tee_{orig,mask,gloss,fixed}.png` | `heart_tee_print_orig` | 1/1 | 5.92/5.92 | 1.51/1.71 | 0/0 |
| C2 | `fur_collar_jacket` | 퍼 카라 재킷 | `gpt/hf/C2-furjacket-bolero.webp` | `doll/fur_collar_jacket_{orig,mask,gloss,fixed}.png` | `doll/back_fur_collar_jacket_{orig,mask,gloss,fixed}.png` | — | 1/1 | 6/5.99 | 3.24/3.76 | 1/0 |
| C2 | `fur_bolero` | 퍼 볼레로 | `gpt/hf/C2-furjacket-bolero.webp` | `doll/fur_bolero_{orig,mask,gloss,fixed}.png` | `doll/back_fur_bolero_{orig,mask,gloss,fixed}.png` | — | 1/1 | 6.18/6.18 | 2.83/2.85 | 6/4 |
| C3 | `denim_mini` | 데님 미니 | `gpt/hf/C3-denim-leather.webp` | `doll/denim_mini_{orig,mask,gloss,fixed}.png` | `doll/back_denim_mini_{orig,mask,gloss,fixed}.png` | — | 1/1 | 5.85/5.82 | 1.12/0.87 | 0/0 |
| C3 | `leather_pleats` | 레더 플리츠 | `gpt/hf/C3-denim-leather.webp` | `doll/leather_pleats_{orig,mask,gloss,fixed}.png` | `doll/back_leather_pleats_{orig,mask,gloss,fixed}.png` | — | 1/1 | 6.23/6.25 | 2.15/2.22 | 0/0 |
| C4 | `slip_dress` | 슬립 원피스 | `gpt/hf/C4-slip-blackmini.webp` | `doll/slip_dress_{orig,mask,gloss,fixed}.png` | `doll/back_slip_dress_{orig,mask,gloss,fixed}.png` | — | 1/1 | 5.93/5.93 | 2.43/2.49 | 0/0 |
| C4 | `black_onepiece` | 블랙 미니 원피스 | `gpt/hf/C4-slip-blackmini.webp` | `doll/black_onepiece_{orig,mask,gloss,fixed}.png` | `doll/back_black_onepiece_{orig,mask,gloss,fixed}.png` | `black_onepiece_chain_orig` · `back_black_onepiece_chain_orig` | 1/1 | 7.46/7.64 | 2.6/2.89 | 0/0 |
| C5 | `long_boots` | 롱부츠 | `gpt/hf/C5-boots-sneakers.webp` | `doll/long_boots_{orig,mask,gloss,fixed}.png` | `doll/back_long_boots_{orig,mask,gloss,fixed}.png` | — | 1/1 | 5.89/5.89 | 3.56/3.12 | 0/0 |
| C5 | `chunky_sneakers` | 청키 스니커즈 | `gpt/hf/C5-boots-sneakers.webp` | `doll/chunky_sneakers_{orig,mask,gloss,fixed}.png` | `doll/back_chunky_sneakers_{orig,mask,gloss,fixed}.png` | — | 1/1 | 5.9/5.95 | 3.01/3.32 | 0/0 |
| C6 | `loose_socks` | 루즈삭스 | `gpt/hf/C6-loosesocks-furwarmer.webp` | `doll/loose_socks_{orig,mask,gloss,fixed}.png` | `doll/back_loose_socks_{orig,mask,gloss,fixed}.png` | — | 2/2 | 5.98/5.98 | 2.65/2.07 | 4/1 |
| C6 | `fur_warmer` | 퍼 워머 | `gpt/hf/C6-loosesocks-furwarmer.webp` | `doll/fur_warmer_{orig,mask,gloss,fixed}.png` | `doll/back_fur_warmer_{orig,mask,gloss,fixed}.png` | `fur_warmer_charm_orig` | 1/1 | 5.9/5.91 | 3.87/3.35 | 2/6 |
| C7 | `zip_hoodie` | 집업 후디 | `gpt/hf/C7-hoodie-ribknit.webp` | `doll/zip_hoodie_{orig,mask,gloss,fixed}.png` | `doll/back_zip_hoodie_{orig,mask,gloss,fixed}.png` | `zip_hoodie_zip_orig` | 1/1 | 6.03/6.07 | 2.95/3.14 | 0/0 |
| C7 | `knit_crop` | 립 니트 | `gpt/hf/C7-hoodie-ribknit.webp` | `doll/knit_crop_{orig,mask,gloss,fixed}.png` | `doll/back_knit_crop_{orig,mask,gloss,fixed}.png` | `knit_crop_eyelet_orig` | 1/1 | 6.14/6.15 | 3.47/3.07 | 0/0 |
| C8 | `corset_top` | 코르셋 톱 | `gpt/hf/C8-corset-offshoulder.webp` | `doll/corset_top_{orig,mask,gloss,fixed}.png` | `doll/back_corset_top_{orig,mask,gloss,fixed}.png` | `corset_top_hook_orig` | 1/1 | 5.95/5.99 | 2.85/3.35 | 2/2 |
| C8 | `off_shoulder` | 오프숄더 | `gpt/hf/C8-corset-offshoulder.webp` | `doll/off_shoulder_{orig,mask,gloss,fixed}.png` | `doll/back_off_shoulder_{orig,mask,gloss,fixed}.png` | `off_shoulder_buckle_orig` | 1/1 | 5.9/5.89 | 2.64/2.45 | 0/0 |
- 색 고정 층(`<id>_<부분>_orig`)은 옷 층 위에 그대로 올림(색 안 바뀜): 하트 프린트 · 체인 벨트 · 퍼 워머 하트 참 · 지퍼(+하트 풀러) · 니트 아일릿 · 코르셋 훅 · 오프숄더 하트 버클.
- `black_onepiece` 는 `src/clothColors.js` 색 표에 없어서 원래 색(검정 + 호피 테두리)만 시트에 넣음. 호피 무늬는 피부색 범위에 걸려 `skin_px` 가 크지만 가장자리 2px 안은 0.
- 루즈삭스 조각 2개 = 왼쪽 · 오른쪽 양말(떨어진 조각 0). 신발 · 부츠 · 워머는 두 짝이 살짝 겹쳐 1개로 셈.
- 톱니 수는 모두 퍼 털끝(재킷 카라 · 볼레로 · 워머) · 레이스(코르셋 밑단) · 루즈삭스 입구 주름 자리 — 그림 무늬.

## 파일
| 파일 | 하는 일 |
|---|---|
| `fitC.cjs` | 옷마다 점 짝(틀 ↔ 원본)으로 TPS(`../A/warp.cjs`), 왼쪽 반만 적고 대칭. 뒤 = 틀 x 뒤집고(1024 − x) 원본은 뒤 그림 같은 쪽. 다리 · 발 옷은 짝마다 따로(affine, 롱부츠는 발목 줄 점 더함). 구멍: 재킷 · 부츠 · 양말 입구는 색 이어 칠하기(`hole`), 후디 모자 안감은 다각형(`poly`) → 목이 보임. `node fitC.cjs [id,...]` |
| `line.cjs` | 선 정리 공용: 흐린 점 지우기 · 작은 조각 지우기 · `thinInner`(머리 `face/v2/hairfit.cjs` 방식 — 윤곽은 그대로, 6px 밖 선을 천 색으로) + 옷용 굵히기(줄여 붙여 얇아진 선 · 구멍 가장자리를 윤곽에서 6.2px 띠만큼 선 색으로) · 3팀 층 나누기 · 금속 떼기 |
| `qa.cjs` | 선 굵기 · 피부색 점(전체 / 가장자리 2px) + `face/v2/edgecheck.cjs`(조각 · 가장자리 선) + `face/v2/outlinecheck.cjs`(꺾임 · 톱니 · 흐린 점) → `doll/qa-report.json` · `doll/edgecheck.txt` |
| `sheetC.cjs` | 검수 시트 `sheets/wear-C1-C8.png`: 옷마다 한 줄, 앞 [색 1 · 색 2 · 색 3 · 색 1 + 어두운 피부 #8a5533] · 뒤 [같은 넷]. 색 = 색 표 앞 3가지, 바꾸는 방식 = 게임 ramp |
| `runs.cjs` | 원본 줄마다 불투명 구간(점 짝 고를 때) |

## 검사 숫자 (32층)
- 조각: 모두 1개(루즈삭스만 양말 2짝) · 떨어진 조각 0
- 바깥 가장자리 선: 32층 모두 100%
- 바깥 선 굵기 중앙값: 5.77~6.25px(블랙 원피스만 천이 검정이라 선과 이어져 7.12 / 6.95)
- 흐린 점: 0 · 가장자리 피부색 점: 0
- 꺾임(2차 차분) 최대 3.87(퍼 워머 털끝), 머리 H1~H6(3.42~3.74)과 같은 범위
- 몸에 얹어 봄: 소매 안쪽 · 겨드랑이 · 엉덩이 · 발목에서 몸이 비치지 않게 점 짝 고침(후디 · 니트 겨드랑이, 원피스 엉덩이, 롱부츠 발목)
- 바깥선 3배 확대: 32층 앞 · 뒤 모두 3배(최근접) 타일 40장으로 두 번 훑음. 고친 것: 소매 이음선이 바깥선 앞에서 끊겨 생긴 밝은 틈(겨드랑이), 체인 끝이 허리 바깥선을 덮던 것, 선 안쪽 가장자리 계단 · 섞인 점, 짝(부츠 · 신발 · 양말)을 따로 다듬어 맞닿는 곳 흰 점 없앰. 피부색 점은 어느 타일에도 없음.
- 남겨 둔 것(원본 그림 무늬): 슬립 원피스 옆선 안쪽 밝은 분홍 줄 = 새틴 윤기 테두리(색 #e890a7, 바깥선은 한 줄로 이어짐), 오프숄더 레이스 밑 회색 = 레이스 망, 코르셋 끈 밝은 줄 = 끈 윤기, 롱부츠 뒤 뒤꿈치 안쪽 판 선, 퍼 재킷 겨드랑이 안쪽 연한 띠 = 원본 안감 테두리
- 아직 작게 남은 것: 퍼 재킷 소매 끝과 퍼가 만나는 곳 작은 흰 점 3곳 · 루즈삭스 주름 끝이 바깥선에 닿는 곳 작은 어두운 점(주름선 끝) · 데님 미니 밑단 모서리 올 풀림 모양(원본)


## 12/24 관리자 검수 뒤 고침(몸 + 옷 겹쳐 확인)

| 고친 것 | 어떻게 | 검사 숫자 |
|---|---|---|
| 긴 소매 4벌(jersey · fur_collar_jacket · zip_hoodie · knit_crop) 소매 밖으로 팔선 · 살 | `arm.cjs`: 소매 바깥 · 안쪽 틀 점(+ 가운데 점)을 몸 팔 가장자리 3px(저지 4px) 바깥으로 → 붙여 본 옷 가장자리와 팔 가장자리를 같은 수직선에서 재서 모자란 만큼 다시 미는 것 3번 → 남은 경계 점은 선 색으로 덮음. 소매 끝 모서리는 그 선을 늘리고 4px(재킷 9px) 더. 넓힌 소매 선 안쪽 탁한 띠는 안쪽 천 색으로(rimFix). 앞 몸 팔 모양은 그대로 | 소매 끝(손목) 위 몸 비침 = 8층 모두 0/0(`qa-report.json` arm_exposed) |
| 어깨끈 2벌(slip_dress · corset_top) 속 빈 두 줄 · 분홍 조각 · 살 구멍 | `line.cjs strapFix`: 끈을 줄마다 다시 그림 — 끈 가장자리를 위아래로 고르게, 양쪽 6px 선 + 가운데 끈 천 한 색으로 꽉, 코르셋은 바깥 레이스 원래 점 그대로(레이스 · 끈 사이 구멍 없음) | 앞 · 뒤 4층 |
| denim_mini 티와 같이 입으면 허리 옆 살 혹 | 허리 위 바깥 점 421→411, 가운데 점(399,729) 추가, 395,750→391 | 티와 같이 입은 허리 옆 몸 비침 0/0(waist_exposed_with_tee) |
| slip_dress 오른쪽 옆구리 살 6점 | 옆선 가운데 점(413,697) 추가 | 혼자 입어도 · 티와 같이도 0/0 |
| 앞 몸 `bun/doll/body_*` | `../../face/v2/frontbody.cjs`: 몸통 안 옛 민소매 · 속바지 자국을 크게 흐려 매끈하게(뒷몸과 같은 방식), 발가락 네모 얼룩 흐림(발가락 사이 선은 그대로), 바깥선 6px 한 줄 새로(윤곽은 3×3 흐림만 · 손과 목 자른 곳은 원래 점). 층 나누기는 3팀 body.cjs 와 같은 규칙. 고치기 전 판 = `body_*_pre1224.png` | 조각 13→1, 흐린 점 373→0, 톱니 34→0, 자국 점 0, 모양 차이 266px(가장자리만) |
| 발톱 층 `toenail_orig` | 발 사이(몸 밖)에 있던 점 724px 를 몸 모양 안으로 자름(고치기 전 `toenail_orig_pre1224.png`). 발가락 자리와 맞음 | 몸 밖 발톱 점 0 |
| 뒷몸 | `backbody.cjs` 가 고치기 전 앞 몸(`body_orig_pre1224`)을 읽게 바꿈 → 합격한 뒷몸은 그대로 | — |

몸 위 3배 시트: `../../sheets/wear-C-onbody/<id>.webp`(왼쪽 앞 · 오른쪽 뒤, 위옷은 기본 치마 · 치마는 기본 티와 같이), `body-front.webp`(앞 몸 고치기 전 · 후). 만들기 `node onbody.cjs`.

## 12/24 2차 검수 뒤 고침

| 고친 것 | 어떻게 | 검사 숫자 |
|---|---|---|
| 앞 몸 허리 옆선(겨드랑이 밑 ~ 허리) 완만한 물결 | `frontbody.cjs` 3b: 줄 602~716 의 몸통 왼 · 오른 끝을 가우스(σ 14줄)로 고름 | 옆선 302px 옮김 |
| 앞 몸 발가락 사이 옅은 점선 | 5b: 원래 옅은 선 자리(발마다 4곳)에 바깥선 색 짧은 선(20px, 굵기 2.6 → 0.5)을 새로 그림, 옛 옅은 선은 둘레 피부색으로 | 8줄 |
| 앞 · 뒤 발 바깥선 | 앞 3c · 뒤(`backbody.cjs` 6c): 발마다 옆선 가우스(σ 9줄), 앞 발은 모양을 더 흐림 | 뒷몸은 발 줄(y 1243~1406)만 바뀜 |
| 어깨 위 검은 쐐기(knit_crop · 기본 티 A) | `line.cjs shoulderCover`: 어깨 줄(455~545)마다 가장자리 띠 30px(선 + 천)를 몸 끝 2px 바깥까지 늘려 옮기고, 어깨 줄만 선을 6px 로 다시(블랙 원피스는 천이 검정이라 늘리기만). 어깨를 덮는 7벌 모두에 적용, 티 A 는 `../A/shoulderA.cjs` | 어깨 몸 비침(qa shoulder_exposed) 7벌 앞뒤 + 티 A 모두 0/0 |
| 몸 고친 뒤 다시 잰 것 | 긴 소매 arm_exposed · 치마+티 허리 옆 · 원피스 혼자 허리 옆 | 모두 0/0 |

## 12/24 C9~C16 (16벌, 앞 · 뒤 32층)

점 짝은 손으로 찍지 않고 `marks.cjs`(원본 기준점 자동 찾기) → `auto.cjs`(틀 자리, `pairs-auto.json`)로 만듦. 상의 목 옆 · 어깨 · 소매 · 겨드랑이는 하트 티(HTEE) 원본→틀 TPS 로 옮기고, 옆선은 몸 옆선 4~5px 바깥(좌우 중 넓은 쪽), 허리 밑은 틀 20px 마다 점. 신발은 `legs()`. 금속 · 진주 · 큐빅은 `<id>_metal_orig.png`(색 고정). 반소매 상의 · 퍼프 원피스는 겨드랑이 가시 깎기(`line.cjs despur`) · 어깨 덮기.
시트: `sheets/wear-C9-C16.png`(3색 + 어두운 피부, 앞 · 뒤), `sheets/wear-C-onbody/<id>.webp`(3배)

| 묶음 | 게임 id | 옷 | 파일(앞 / 뒤) | 색 고정 | 선 px 앞/뒤 | 꺾임 앞/뒤 | 톱니 앞/뒤 |
|---|---|---|---|---|---|---|---|
| C9 | `leopard_tee` | 호피 티 | `leopard_tee_orig` / `back_leopard_tee_orig` (+ _mask · _gloss · _fixed) | - | 6.1/6.09 | 2.77/3.05 | 1/0 |
| C9 | `sailor_top` | 세일러 | `sailor_top_orig` / `back_sailor_top_orig` (+ _mask · _gloss · _fixed) | metal | 5.98/5.95 | 2.88/3.69 | 0/0 |
| C10 | `lace_blouse` | 레이스 블라우스 | `lace_blouse_orig` / `back_lace_blouse_orig` (+ _mask · _gloss · _fixed) | metal | 6.01/5.97 | 3.48/3.68 | 0/0 |
| C10 | `cardigan_ribbon` | 리본 가디건 | `cardigan_ribbon_orig` / `back_cardigan_ribbon_orig` (+ _mask · _gloss · _fixed) | metal | 6.05/6.06 | 3.19/2.7 | 0/0 |
| C11 | `cargo_mini` | 카고 스커트 | `cargo_mini_orig` / `back_cargo_mini_orig` (+ _mask · _gloss · _fixed) | metal | 6.12/7.04 | 2.61/2.69 | 0/0 |
| C11 | `low_jeans` | 로우라이즈 플레어 팬츠 | `low_jeans_orig` / `back_low_jeans_orig` (+ _mask · _gloss · _fixed) | metal | 5.9/5.91 | 2.37/2.41 | 3/0 |
| C12 | `tennis_skirt` | 테니스 스커트 | `tennis_skirt_orig` / `back_tennis_skirt_orig` (+ _mask · _gloss · _fixed) | metal | 6.11/6.09 | 2.13/1.84 | 0/0 |
| C12 | `frill_tiered` | 2단 프릴 | `frill_tiered_orig` / `back_frill_tiered_orig` (+ _mask · _gloss · _fixed) | - | 6.17/6.17 | 2.38/2.26 | 0/0 |
| C13 | `tutu` | 4단 프릴 | `tutu_orig` / `back_tutu_orig` (+ _mask · _gloss · _fixed) | metal | 6.21/6.23 | 2.36/2.27 | 0/0 |
| C13 | `fur_mini` | 퍼 스커트 | `fur_mini_orig` / `back_fur_mini_orig` (+ _mask · _gloss · _fixed) | metal | 6.1/6.09 | 2.89/2.97 | 8/6 |
| C14 | `checker_mini` | 체크 스커트 | `checker_mini_orig` / `back_checker_mini_orig` (+ _mask · _gloss · _fixed) | metal | 6.15/6.13 | 1.93/2.02 | 0/0 |
| C14 | `pleats` | 흰 줄 주름 스커트 | `pleats_orig` / `back_pleats_orig` (+ _mask · _gloss · _fixed) | metal | 6.2/6.2 | 2.28/2.21 | 0/0 |
| C15 | `lace_babydoll` | 퍼프 원피스 | `lace_babydoll_orig` / `back_lace_babydoll_orig` (+ _mask · _gloss · _fixed) | metal | 6.15/6.11 | 3.66/3.14 | 1/4 |
| C15 | `velvet_party` | 파티 원피스(끈 없음) | `velvet_party_orig` / `back_velvet_party_orig` (+ _mask · _gloss · _fixed) | metal | 5.98/6.03 | 1.2/1.11 | 0/0 |
| C16 | `fur_boots` | 퍼 부츠 | `fur_boots_orig` / `back_fur_boots_orig` (+ _mask · _gloss · _fixed) | metal | 5.94/5.92 | 2.4/2.4 | 0/0 |
| C16 | `heart_heels` | 통굽 힐(하트 끈) | `heart_heels_orig` / `back_heart_heels_orig` (+ _mask · _gloss · _fixed) | metal | 5.86/5.97 | 3.56/3.45 | 0/0 |

- 검사: 64층(C1~C16) 바깥 선 100%, 흐린 점 0, 가장자리 피부색 0, 어깨 몸 비침 · 허리 옆 몸 비침(치마 · 바지 + 티, 원피스 혼자 · + 티) 모두 0/0. `waist.cjs` 는 옷 밑단 아래로 보이는 다리는 안 세게 바꿈(같은 칸 40px 아래에 옷이 있는 몸 점만)
- 남은 톱니: 퍼 스커트(털 가장자리), 와이드 바지 밑단 안쪽 끝 맞닿음(3), 퍼프 원피스 소매 끝 레이스 꼬리(1/4), 호피 티 소매 끝(1) — 그림 모양
- id 는 이름으로 맞춤(관리자 확인 필요): 4단 프릴 → `tutu`, 2단 프릴 → `frill_tiered`, 흰 줄 주름 → `pleats`, 퍼프 원피스 → `lace_babydoll`, 파티 원피스 → `velvet_party`, 통굽 힐 → `heart_heels`, 플레어 팬츠 → `low_jeans`

### 12/24 묶음 2 검수 반영(3차)
- `tennis_skirt` · `tutu` · `checker_mini`: `auto.cjs` SPEC `hemY: 932` → 가로 · 세로 같은 k(0.344~0.346, 무늬 안 찌그러짐), 허리 끝은 k 자리 그대로(690 줄 x 439~441, 기본 티 420 안쪽). 밑단 931~932(pleats 918 + 14). 금속 구역 다시 잡음
- `heart_heels`: 위 1270 · kx 0.36 · 가운데 446/578 + `grow`(`growEdge`: 1325 줄부터 신발 줄 가장자리를 몸 발 ± 4px 바깥까지, 바깥 9px 선은 통째로 옮기고 안쪽 천만 늘임) · `mouth`(입구 안감 · 깔창 씨앗 → 몸 발이 있는 칸만 투명, 발등 피부색이 바뀜). 뒤도 grow
- `cardigan_ribbon` · `lace_babydoll`: `vneck`(V 안 밝은 천을 틀 세모 안에서만 채워 찾아 투명, 목 위 옛 목선 띠 지움, 비운 가장자리 6.5px 선 · 레이스는 그대로, 가장자리 다듬기). V 끝 562 / 577(가슴선 위)
- `lace_blouse`: `wedge`(칼라 옆 [422~466, 466~500] · 반대쪽 — 선 속 밝은 틈 · 비침을 선 색으로, 6.5px 넘는 두꺼운 선은 밑 천 평균 색)
- `fur_boots`: 금속 구역 [384, 1236, 640, 1310](체인 · 하트 참 전부) → 갈색 · 검정에서도 은색
- `qa.cjs` 에 두 검사 추가: `feet_out_px`(신발 옆으로 나온 발 — 1325 줄부터, 신발 줄 폭이 가장 넓은 줄의 60% 이상인 줄. 끈 둥근 윗끝 · 뒤 끈 밑 틈은 다리가 보이는 디자인이라 뺌), `skirt_wider_than_tee_px`(기본 티와 같은 줄 640 ~ 티 가장 넓은 줄에서 티 밖 치마 점)
- 결과: feet_out 신발 8층 모두 0. skirt_wider: 새 3벌 · frill_tiered · pleats · fur_mini(앞) · denim_mini · low_jeans(앞) 0, 남음 leather_pleats 230/273 · cargo_mini 6/11 · back_low_jeans 1 · back_fur_mini 3(이번 지적 밖이라 손대지 않음)

## 12/24 묶음 2 검수 반영(4차)
- cardigan_ribbon: 가슴 아래 y 566~630 띠를 위·아래 줄 색 사이로 이어 칠함(`evenBand`, 회색 리본 칸 제외). y 575 가로 색 갈림이 없어짐.
- heart_heels: 바깥 선을 4배로 매끈하게 다시 긋고(`cleanLine`, 두 짝은 512에서 따로), 선 옆 얼룩을 천 색으로 바꿈. 입구는 줄마다 안감 칸 왼끝~오른끝을 비우고, 발 위의 입구 테 면도 신발 바깥 선 앞까지 비움. 버클은 분홍빛 테까지 은색 층으로(`splitMetal` loose).
  - 뒤: 두 짝이 붙던 틈을 벌림(bx 5→2, 짝 2조각).
- lace_blouse: 어깨 틈 메움을 평균색 대신 아래 레이스 결로 바꿈(네모 칸 없어짐). 분홍 점 6개는 둘레 회색 레이스 색으로(`speck`).
- leather_pleats: 허리 옆 틀 점을 안쪽으로 옮김(424→430, 397→409). skirt_wider_than_tee 230/273 → 0/0.
- cargo_mini, back_low_jeans, back_fur_mini는 그대로 둠.

## 12/24 하트 힐 발목 끈 새로 그림(5차, `drawStrap`)
- 원본 끈(고리·구멍·안감)은 지웠어요. 앞은 y < 1324, 뒤는 y < 1314예요.
- 새 끈: 발목을 감는 납작한 끈 한 줄이에요(높이 24px, 다리 양 끝보다 3px 밖, 가운데가 4~5px 아래로 휨). 색은 신발 분홍이고, 위는 밝게 아래는 진하게 칠한 뒤 윤기 줄을 넣었어요. 바깥 선은 cleanLine이 6px로 그었어요.
- 앞: 끈 양 끝에서 신발 옆판까지 좁은 띠(15px)를 내려 한 조각으로 이었어요. 바깥쪽에 은색 하트 버클을 달았어요(좌우 대칭, 20px). 버클은 선을 그은 뒤에 얹고, metal 층으로 나눠요.
- 뒤: 같은 끈에 버클은 없고, 가운데 세로 띠(20px)가 뒤축으로 이어져요.

## 12/24 퍼 재킷 털 마스크(`furmask.cjs`)
- doll/fur_collar_jacket_fur_mask.png, back_fur_collar_jacket_fur_mask.png를 만들었어요.
- 털 칸 = 크림색(채도 < 0.28, 밝기 > 120)이에요. 닫기 R=2를 하고, 1200칸 미만 조각(은 단추, 소매 윤기 줄)은 버린 뒤 바깥으로 1px 넓혔어요.
- 값은 그 칸의 옷 마스크 값 그대로예요. 3팀은 무늬를 칠할 때 옷 마스크에서 이 칸을 빼고, 털은 이 마스크로 따로 칠하면 돼요.
- 털 칸 수: 앞 19,981, 뒤 14,282.

## need-art 1차(12/24): 루비 · 갸루 크리스마스 5개 (생성 0, 합격 그림 C22~C27)
| id | 그림 | 맞춘 법 | 층 |
|---|---|---|---|
| `fur_warmer_lux` | C26 아래 긴 호피 퍼 워머 | `legs` 990~1318(퍼 워머보다 위에서 시작) | 진주 · 하트 체인 = `_charm_orig` |
| `xmas_fur_warmer` | C27 위 짧은 호피 워머 + 리본 | `legs` 1020~1318(퍼 워머 자리) | — |
| `xmas_silver_crop` | C22a | auto.cjs top, 소매 끝 · 겨드랑이 점은 손으로(`mk`, 털 커프가 겨드랑이보다 처짐) | — |
| `xmas_pink_coat` | C22b | 긴소매라 퍼 재킷 틀 자리에 같은 이름 점(`XCOAT`, 원본 줄 폭으로 찾음) + ARM | — |
| `xmas_black_santa` | C24 아래 | auto.cjs puffdress | — |
- 모두 고정색이라 시트는 원래 색만: `sheets/wear-needart-1.png`, `sheets/wear-C-onbody/<id>.webp`. `node onbody.cjs X` · `node sheetC.cjs X`.
- 숫자: 조각 1(워머 2 = 다리 둘), 바깥 선 100%, 흐린 점 0, 톱니 0~9, 선 굵기 중앙값 5.89~6.6, 어깨 · 팔 비침 0.
- qa 의 `skin_px` 가 워머 · 블랙 산타에서 큰 것은 호피 무늬 황갈색이 피부 색 범위에 걸린 것(가장자리 0, 그림에 피부 없음).

## need-art 2차(12/24): 옷 · 양말 8개 (생성 0, 합격 그림 C19~C26)
| id | 그림 | 맞춘 법 |
|---|---|---|
| `short_padding` · `ski_jacket` | C20 | `longtop.cjs`: 립 니트(KNIT) 틀 자리에 같은 이름 원본 점(손 기준점 + 줄 폭), 밑단 틀 y 662 · 722, ARM = knit_crop |
| `cable_knit` | C21 위(→ `gpt/hf/C21-split-a.png`) | longtop 오프숄더(목 옆 · 어깨를 어깨선 아래로), 밑단 655 |
| `fur_coat` | C21 아래(→ `C21-split-b.png`) | 퍼 재킷 FURJ 틀(`L_FUR_COAT`), 깃 안 hole, ARM = fur_collar_jacket |
| `check_mini_winter` | C23 위 | auto.cjs skirt hemY 905(고정색) |
| `fishnet` · `knee_socks` · `snow_tights` | C19b · C19a · C26 위 | `legsfit.cjs` → `pairs-legs.json`: 줄 15개마다 원본 가장 바깥 점 → 몸 다리 가장자리 ± 1~3px(위 · 아래 5% 빼고) |
- `split.cjs`: C21 은 니트 소매 끝과 퍼 코트 깃이 같은 줄이라 덩어리별로 나눠 따로 저장.
- 눈꽃 타이츠 위 검은 레이스는 `keep`(어두운 칸 → fixed)로 색을 바꿔도 검정. 흰색으로 바꾸면 흰 눈꽃은 안 보임(그림 그대로).
- 숫자: 조각 1(양말 2 = 다리 둘), 바깥 선 100%, 흐린 점 0, 톱니 0~5, 선 굵기 중앙값 5.82~6.18, 팔 · 어깨 · 허리 비침 0, 치마 > 티 0.
- 시트: `sheets/wear-needart-2.png`(표 앞 3색 + 어두운 피부), `sheets/wear-C-onbody/<id>.webp`. `node onbody.cjs X2` · `node sheetC.cjs X2`.
- 12/24 관리자 검수: `xmas_fur_warmer` · `fur_warmer_lux` 앞 밑단 안쪽(어두운 타원 · ∧ 털 테) 덮음 — `hemfill`: 안쪽 테 위 끝에 2차 곡선 + 꼭지 감쌈, 그 위 천을 그대로 아래로 옮겨 채우고 바깥 둥근 밑선 한 줄만 남김.
- 12/24 2차 검수 고침: `short_padding` · `ski_jacket` 깃 두 점을 어깨 점 기준 같은 배율로 올리고 깃 · 어깨 이음 점 추가(몸 위 끝 2~3px 위) → 어깨 덮기(가로로 늘림, 검은 토막 원인)를 빼도 몸 비침 0. `whiten`(흰 줄 바깥 회색 점 → 흰색), `cable_knit` `round`(어깨 모서리 둥글게) · `dash`(목둘레 아래 점선), `knee_socks` `topcut`(윗단 타원 → 앞 테 곡선 한 줄) · `sock`(광택 0.45배 · 세로 골지 · 검은 줄 선 안쪽 끝까지) · `round`(윗단 모서리).
- 외곽 매끈하게 `smooth`(알파 가우스 σ1.6 → 0.5 로 자름, 가장자리 2px 선 색) — 위 4개부터, 신발부터 기본으로 씀. 매끈하게 한 뒤 소매 끝 몸 비침은 다시 덮음.
- 12/24 검수: `xmas_fur_warmer` 리본을 따로 얹는 층으로 — `ribbonsplit.cjs` 가 C27 에서 리본만(`gpt/hf/C27-ribbon-only.png`)과 리본 뺀 워머(`C27-noribbon.png`, 리본 자리는 다리 가운데로 좌우 뒤집은 반대편 칸)를 만들고, fitC `layer` 가 같은 틀로 휘어 `doll/xmas_fur_warmer_ribbon_orig.png`(고정색, 선 원본 굵기)로 저장. 등록: 워머 위에 리본 층(lux 의 _charm_orig 와 같음), 뒤에는 리본 없음.

## need-art 신발 8개(12/24)
- boots(C31 위) · buckle_boots(C25 위) · fur_ugg(C25 아래) · clear_heels(C18a) · platform(C17 위) · ribbon_loafer(C17 아래) · ugg_mini(C18b) · legwarmer(C31 아래, 나나)
- `fitC.cjs` SHOES 표: 짝마다 legs() affine, 신발 밑 1523, 배율 0.42(투명 힐 0.29), smooth 기본
- 통 있는 부츠 · 입구: mouth 씨앗 → 다리가 있는 칸만 투명(mouthKeep: 나머지 안감 그대로), mouthTol(흰 부츠 회색 안감만), mouthUp(입구 위 뒷벽 윗선도 다리 칸은 투명), open(가는 뿔 깎기)
- 색 고정 층 `<id>_metal_orig.png`: 버클 · 큐빅 · 아일렛 · 진주 · 하트. 흰 부츠 버클은 가죽이라 색 따라감
- 레그워머 리본: `ribbonsplit.cjs` 아래쪽 → 다리 밖 리본만 `legwarmer_ribbon_orig.png` 층(위), 다리 안 리본은 본 그림
- 시트: `node sheetC.cjs S` → sheets/wear-needart-shoes.png, `node onbody.cjs S` → sheets/wear-C-onbody/<id>.webp

## 3차 고침(12/24)
- knee_socks 검은 줄: `stripe` 훅 — 윗단 아래 선을 2차식으로 맞춰 평행한 곡선 띠(두께 16px, off 26), 옛 줄은 위 골지로 덮음. 띠는 `<id>_stripe_orig.png`, 하트는 `knee_socks_metal_orig.png`(색 고정). sock 의 네모 띠 칠하기는 끔
- xmas_fur_warmer: 리본 꼬리 연분홍 · 흰 윤기까지 리본으로(끊긴 자국 없앰, ribbonsplit.cjs), 작은 점 버림. grow 1022 로 윗단이 다리 바깥을 덮음

## 4차 고침(12/24)
- ribbon_loafer: `cut`(칸 지우기) + `round`(선 다시) — 뒤축 귀 · 바깥 발목 사선 지움
- clear_heels: 뒤 끈 조각 cut, 윗부분 23px 위로 · 굽 쪽 세로 1.22배(두 칸 legs)로 앞 트임을 발가락 높이에 맞춤, `toe` = 트임 안 중 몸 발이 있는 칸만 투명(피부는 몸 그림)
- legwarmer 리본: ribbonsplit 칸을 y 1212 까지(꼬리 끝 사선), 층 바깥 2px 선(`layer.rim`)
- xmas_fur_warmer: grow 를 윗단 높이(1030~1105, `growTo`)로만 — 밑단 둥근 곡선 그대로

## 남은 옷 9 — 1묶음(12/24): crop · santa_crop
- `auto.cjs` top 에 crop(C29 아래 나나 브라운 크롭) · santa_crop(C28 위) 추가 → `node auto.cjs crop,santa_crop` → `node fitC.cjs crop,santa_crop,back_crop,back_santa_crop` → `node onbody.cjs N crop,santa_crop`.
- crop 은 색이 바뀌는 옷이라 호피 테(목 · 소매)와 분홍 하트를 `crop_print_orig` · `back_crop_print_orig` 색 고정 층으로(`trimsplit.cjs`: 테 칸 안 황갈색 + 무늬 점, 하트 칸 분홍 + 테두리, 350칸 미만 조각 버림). 게임 SUB 에 crop: ['print'] 필요.
- santa_crop 은 고정색(avatar.js fixedColor)이라 층 하나.

## 남은 옷 9 — 2묶음(12/24): santa_dress · shorts
- santa_dress(C30): auto.cjs puffdress 그대로(고정색).
- shorts(C23 아래 나나 반바지): auto pants 에 `wy`(허리 692) · `uni`(세로 배율 = 가로 배율 × uni) 추가, 반바지는 옆선을 그림 폭 그대로(다리 +6px 까지). 선 넓힐 때 원본 가장자리 밝은 테가 선 안 띠로 남아 `bandfix.cjs`(2D: 선 안 0~6px 이 안쪽 천 평균보다 밝으면 그 평균 색, mask · gloss · fixed 다시).
- shorts 호피 벨트 + 은 버클 = `shorts_print_orig` · `back_shorts_print_orig`(trimsplit, 벨트 칸 안 황갈색 · 무늬 · 무채색). 게임 SUB 에 shorts: ['print'] 필요.
- 순서: `node auto.cjs shorts` → `node fitC.cjs shorts,back_shorts` → `node bandfix.cjs shorts` → `node trimsplit.cjs shorts` → `node onbody.cjs N shorts`.

## 남은 옷 9 — rudolph_knee(12/24)
- C27 아래 루돌프 니삭스: `legsfit.cjs` SPEC(ty0 985 · ty1 1428 · m 3, knee_socks 와 같은 자리) → `node fitC.cjs rudolph_knee,back_rudolph_knee`(smooth).
- 앞 루돌프 얼굴(뿔 · 귀 · 눈 · 코 · 주둥이) = `rudolph_knee_print_orig` 색 고정 층(trimsplit FACE: 얼굴 칸 안 양말 분홍과 RGB 거리 70 넘는 색 + 구멍 메움, 세로 분홍 골지 가는 선 버림). 뒤는 얼굴 없음. 게임 SUB 에 rudolph_knee: ['print'] 필요.
- 털 테 윗단 안쪽(통 입구)은 원본 그대로 보임 — knee_socks 처럼 입구를 지울지 관리자 확인.

## 남은 옷 9 — rudolph_knit(12/24)
- C29 위 루돌프 니트(오프숄더 긴소매, 고정색): `longtop.cjs` SPEC rudolph_knit(hem 650, off) → fitC L_RUDOLPH_KNIT(cable_knit 와 같은 소매 · 어깨 둥글게 · smooth) → `node fitC.cjs rudolph_knit,back_rudolph_knit`.

## 남은 옷 9 — knit_onepiece(12/24)
- C24 위 니트 원피스(오프숄더 긴소매 미니, 색 바꿈 P2): `longtop.cjs` 에 `dt`(옆선 틀 점 = 허리 [440,664] · 엉덩이 [387,745] · 밑단 모서리 [365,833] · 밑단 가운데 · 몸 가운데) 추가 — 몸에 붙는 원피스는 엉덩이가 옷 밖으로 안 나오게.
- 소매 끝 점은 원본 소매 끝 바깥 위 꺾인 곳(250,562)에 — 소매 중간(240,592)에 두면 끝이 늘어나 선 · 천 섞인 탁한 띠가 생김.
- 검은 벨트 + 은 하트 버클 = `knit_onepiece_print_orig` · `back_knit_onepiece_print_orig`(trimsplit BELT: 벨트 칸 무채색 + 가장자리 분홍 테 뺌). 게임 SUB 에 knit_onepiece: ['print'] 필요.
- fitC `norim`(조각마다 rimFix 끄기), bandfix `ZONE` · `MODE=dark|extend` 는 시험용으로 남김(knit_onepiece 최종본엔 안 씀).

## 남은 옷 9 — santa_cape(12/24)
- C28 아래 산타 케이프(고정색): 원본 비율 그대로 0.48 배 격자 점(fitC `SCAPE`) — 깃 위 y 455, 털 단은 팔 바깥, 밑단 y ≈ 774. 팔은 케이프 밑으로 손목부터 나옴.
- 앞 깃 안 회색 안감이 목 자리를 막아 `neckcut.cjs`로 목 트임(목 폭 486~540 에 맞춘 V, 잘린 가장자리 선 4.5px). y 460 위는 머리 층이 덮음. 순서: `node fitC.cjs santa_cape,back_santa_cape` → `node neckcut.cjs santa_cape`.

## clear_heels 앞 발가락 아래 선(12/24)
- 트임 아래 끝에서 몸 발(알파 64~96)과 신발 선 시작(알파 30~148)이 둘 다 반투명 → 배경이 끊긴 밝은 줄로 비침. `toeline.cjs`: 칸마다 트임 마지막 줄 ±2px 를 신발 선 색 불투명으로(몸 발가락 선 위라 굵기 그대로 한 줄). 순서: `node fitC.cjs clear_heels` → `node toeline.cjs clear_heels`.

## 3차 검수 고침(12/24)
- 목 트임: crop · santa_crop · santa_dress 앞 목 안 뒤판 안감 · 뒤 깃 털 단을 `neckcut.cjs`(SPEC 에 셋 추가)로 지워 목 · 가슴 살이 보이게. 게임은 윗옷을 입으면 허리 위 속옷을 안 그리므로(paperdoll51 clipY) 트임 안은 살. 확인 `sheets/wear-C-neckcut-1224.png`(밝은 · 어두운 피부 #8a5533 앞, 뒤). knit_onepiece · rudolph_knit 은 오프숄더, santa_cape 는 이미 트임.
- santa_dress 어깨 깃 옆 두 줄 갈라진 선: `gapfill.cjs`(두 진한 선 사이 투명 틈을 선 색으로) 앞 · 뒤 4곳.
- shorts: `shortsfix.cjs` — 옆선 안 12px 다시 칠함(분홍 · 연갈색 조각), 뒤 벨트 왼쪽 끝 호피, 앞 밑단 어두운 안쪽 반 높이 · 바깥 끝 허벅지 쪽 · 모서리 다시 닫음. 순서: bandfix → shortsfix → trimsplit.
- rudolph_knit: `speckfix.cjs` — 선 안 5~18px 회색 점(작은 조각만) 크림색으로, 앞 · 뒤.
- rudolph_knee: `kneefix.cjs` — 털 윗단 구멍 · 뒤 털 테 지움(앞 털 테 선만, 다리가 털 속으로), 뒤 새끼발가락 갈라진 곳 가는 선 하나, 발 선 안 검은 · 회색 점. 순서: fitC → kneefix → trimsplit.

## 12/24 3차 손질(knit_onepiece · santa_cape · clear_heels) + 색 바꾼 확대 시트
- knit_onepiece
  - `beltend.cjs`: 벨트 양끝이 옆선에 못 닿던 것 → 벨트 칸(sat<30 · lum<215) 기울기를 재어 XS 열을 옆선까지 바깥으로 복사(옆선 줄이 25% 넘게 걸리면 멈춤), 앞 · 뒤 4곳.
  - `fadeband.cjs`: 소매 밴드가 바랜 분홍(보라빛)으로 뜨던 것 → 바랜 픽셀을 안쪽 8~26px 분홍으로 채우고, 남은 sat<70 은 21×21 평균 분홍으로.
  - `sidewiden.cjs`: 엉덩이 옆 몸이 삐져나오던 쐐기 → y 766~834 에서 옆선을 몸 밖 +2px 까지 밀고(±3) 틈은 안쪽 색으로. 뒤에 `trimsplit knit_onepiece` 다시.
- santa_cape: `neckcut.cjs` 의 꺾은선 V 를 `curve`(Catmull-Rom 매끈한 곡선, 좌우 대칭) + 털 결 선(굵기 4 + 털 뭉치 fur 1.6, 안티에일리어싱)으로. `fitC santa_cape,back_santa_cape` 로 자르기 전 층을 다시 만든 뒤 `neckcut santa_cape`.
- clear_heels: `metalfix.cjs` — 색 고정(_metal_orig) 층에 섞여 있던 분홍 반사광 조각(앞 발등 왼쪽 세로 띠 · 위 바깥 모서리, 뒤 끈 옆 · 바깥 옆선)을 빼서 mask · gloss · fixed 로(둥글고 작은 조각 = 보석만 남김), 남은 보석은 무채색 은색, 앞 맨 아래 바깥 보석 4개(두 발)는 원을 재어 색 고정 층에 넣음.
- `recolorview.cjs doll <id> out x y w h 배율`: 원본 · 검정 · 하늘 · 노랑 × 앞 · 뒤 확대 시트(게임처럼 mask 칠 → gloss · fixed · metal · print 얹기). 결과 `sheets/wear-C-recolor-1224/` (crop · shorts · knit_onepiece · rudolph_knee · santa_cape · clear_heels).
  - 검정 시트에서 본 것: santa_cape 리본 · 방울이 망토 색을 따라감(검정 망토면 리본도 검정). 고정할지는 관리자 확인 대기.

## 12/24 4차(관리자 4배 확대 검수)
- crop: `neckcut` 을 `curve` 로 — 호피 목 테 폭은 처음 그림 그대로 두고 테 안쪽 선에서만 비움, 양끝은 어깨 둔덕 바깥(x 572 / 452)에서 곡선으로 들어와 뾰족한 가시 없음. `fitC crop,back_crop` → `neckcut crop` → `trimsplit crop`.
- santa_dress: `thinline.cjs` — 어깨 위 틈을 메운 두꺼운 선(검은 덩어리)을 위 5px 한 줄로(윗변 좌우 5열 평균), 아래는 선 밑 천 색(빨강 · 흰 털, 색이 비슷한 이웃 열만 평균)으로. 앞 · 뒤. gapfill 뒤에.
- shorts(앞): `pinkside.cjs` — 벨트 아래 양 옆선 안 띠(선 굵기 T ~ T+13, y 748~808, 왼쪽은 주머니 리벳 앞 784 까지)를 안쪽 갈색 평균으로 다시 칠함. `hemcorner.cjs` — 밑단 바깥 모서리 두 곳을 Catmull-Rom 곡선으로: 곡선 밖 투명, 안쪽 5.5px 선. shortsfix 뒤에 pinkside → hemcorner.
- rudolph_knee: `furcorner.cjs` — 털 윗단 양 끝 8곳(앞 · 뒤)의 가로 네모를 지우고, 몸 다리 선 → 양말 옆선을 S 곡선(5.5px)으로, 그 안쪽에서 털 물결 시작점까지 짧은 선(4px, 네모 가운데 높이)으로 이음. kneefix 뒤에.
- 색 바꾼 확대 시트 다시: `sheets/wear-C-recolor-1224/` crop · shorts · rudolph_knee · santa_dress.

## 12/24 5차(관리자 색 확대 시트 검수: 원본 · 검정 · 하늘)
- shorts · crop: `shadefix.cjs` — splitTone 이 어두운 갈색 그늘(최대 < 128)을 원래 색 그대로 fixed 로 보내서 검정 · 하늘에서 갈색이 남았음 → 갈색 그늘(r > g > b · r − b ≥ 20 · g − b ≥ 6)은 fixed 를 비우고 mask(회색 t)로. 색 고정은 호피 · 버클 · 리벳만: shorts 벨트 고리 · 벨트 가장자리 갈색 천은 `_print_orig` 에서 빼고(LOOP), 앞 리벳(작은 무채색 둥근 점 + 테)은 `_print_orig` 에 더함. crop 어깨 · 옆 가장자리 12px 안 밝은 띠는 gloss 알파와 mask 밝은 쪽을 0.3 배로. trimsplit 뒤에.
- crop 호피 목 테: 4차의 처음 그림 폭 그대로(테 안쪽 선에서만 비움).
- rudolph_knee: `facecut.cjs` — 무늬 층을 다리마다 진한 선(밝기 < 105)을 벽으로 둘레 칸 가장자리에서 바깥을 채워, 닿지 않은 곳(선 + 뿔 · 눈 안)만 원본으로 다시 만듦(바깥 분홍 테 빠짐). 선 없는 밝은 면(귀 안 · 주둥이, r ≥ 230 · g ≥ 185)은 덩어리째 넣고, 귀는 2px 불린 벽으로 닫힌 작은 칸 + 선까지 3px 키워 분홍 안쪽까지 색 고정.
- clear_heels 뒤: `backgem.cjs` — 뒷끈 보석 = 둘레 15×15 평균 채도의 0.78 배보다 채도가 낮은 둥근 덩어리 + 2px(채도 < 0.34) → `_metal_orig` 무채색 은색. 덜 잡힌 그늘 보석 4개는 씨앗(SEED)으로. y 1402 아래 metal(굽 반짝이 흰 조각)은 지움.
- knit_onepiece:
  - `sleeveband.cjs`: 소매 바깥 띠(선 안 0 ~ 12px 목표색, 12 ~ 24px 원래 그림으로 서서히)를 안쪽 천 중간 색으로, 앞 · 뒤.
  - `hipcurve.cjs`: 엉덩이 옆 y 762 ~ 829 가장자리를 가우스로 고른 곡선 + 선 6px + 안쪽 고른 면.
  - `beltend2.cjs`: 벨트 줄마다 외곽선을 만나면 그 줄만 멈춰 선 밑까지, 색은 안쪽 2 ~ 12 열 평균(줄무늬 없음). 뒤에 `trimsplit knit_onepiece`.
- `recolorview.cjs`: `C3=1` 이면 원본 · 검정 · 하늘 세 칸, `ONLY=front|back`. 시트 `sheets/wear-C-recolor-1224/` 에 crop · shorts · knit_onepiece · rudolph_knee · clear_heels 를 세 칸으로 다시.

## 12/24 6차(관리자: shorts 앞 모양 · 호피 벨트 가장자리)
- `pocketfix.cjs`(앞): 왼쪽 주머니 끝 옆선 안쪽 밝은 조각을 갈색 중간값으로 덮고(외곽선 지나서부터), 주머니 선(3px) · 분홍 스티치(점선)를 Catmull-Rom 으로 양쪽 외곽선 안쪽까지 이음. pinkside 가 덮었던 오른쪽 리벳(645,797)을 4차 전 그림에서 되살림. 오른쪽 아래 옆 외곽선 y 822 ~ 886 계단(850 → 852 에서 4px)을 가우스로 고른 한 줄(8px)로. 인자 = 4차 전 shorts_orig. 뒤에 trimsplit shorts · shadefix shorts,back_shorts.
- `printgrow.cjs`: 호피 벨트 둘레 점(호피 바탕 · 무늬 층에 둘러싸인 점)을 무늬 층으로 키움. 앞 오른쪽 벨트 끝(그늘진 바탕)은 씨앗 채우기(FLOOD). 뒤는 열마다 무늬 위 · 아래 끝 사이(외곽선 전까지)와 벨트 고리 밖 끝까지(BAND). shadefix 뒤에 `node printgrow.cjs shorts ; node printgrow.cjs back_shorts`.

## 12/24 7차(관리자: shorts 벨트 면 전체 고정 · 왼쪽 밑단 모서리)
- `printgrow.cjs` 다시 씀: 색이 아니라 모양으로. 무늬 층 열마다 위 · 아래 끝 → 둘레 25열 중간값으로 고른 벨트 위 · 아래 선 사이를 색 구분 없이 전부 무늬 층(고리 열 = 무늬 8점 이하 열만 빠짐, 3열 이하 틈은 이어 채움). 앞 오른쪽 벨트 끝 · 뒤 오른쪽 두 칸은 외곽선 안 채우기(FLOOD) + 갇힌 점, 뒤 오른쪽 고리 옆 아래 모서리는 PATCH. 순서: trimsplit shorts → shadefix shorts,back_shorts → printgrow shorts → printgrow back_shorts(printgrow 는 한 번만, 겹쳐 돌리면 번짐).
- `edgesmooth.cjs shorts 1 900 928 360`: 왼쪽 밑단 아래 모서리(hemcorner 곡선 끝 395,913 이 튀어나온 점)를 가우스로 고른 가장자리로. pocketfix 뒤, trimsplit 전.

## 12/24 8차 — shorts 앞 허리 안쪽 비우기
- 짧은 상의(knit_crop · zip_hoodie)와 입으면 벌어진 허리 안쪽 갈색 안감 · 뒤 허리 단이 배 앞을 덮어 몸이 바지 뒤에 있는 것처럼 보였음(목 트임 때와 같은 문제).
- `waistopen.cjs`: 앞 그림만. 열마다 앞 허리 단 윗선(안감 아래 두 번째 진한 선)을 찾아 2차 곡선으로 맞추고, 그 위(안감 · 뒤 허리 단)를 모두 투명으로. 앞 허리 단 윗선은 외곽선으로 남고, 곡선이 양 끝에서 올라가 허리 단 끝이 몸 옆선 가까이에서 닫힘. 뒤 그림은 그대로.
- 다시 만들 때 순서: pocketfix → edgesmooth → waistopen → trimsplit shorts → shadefix shorts,back_shorts → printgrow shorts → printgrow back_shorts.
- 확인: `sheets/wear-C-shorts-waistopen-knit_crop.png`(knit_crop 과 입힌 허리 3배, 원래색 · 검정 · 하늘).
- 2판: 윗선을 소수 곡선으로 지우고 그 아래 4.5px 를 선 색으로 새로 그음(가운데 · 양 끝 같은 굵기, 양 끝 톱니 없앰). 허리 끝 모으기는 벨트 · 주머니를 휘게 해야 해서 이번엔 안 함.
