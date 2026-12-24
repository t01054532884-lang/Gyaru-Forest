# 옷 C1~C8 — 16벌, 앞 + 뒤 (12/24)

원본 `gpt/hf/C1~C8-*.webp`(윗줄 = 첫 옷, 아랫줄 = 둘째 옷, 왼쪽 = 앞, 오른쪽 = 뒤)를 01-a 몸 틀(1024×1536) 층으로 옮김. 힉스필드 크레딧 0(새로 그린 것 없음).
3팀은 아래 표의 `게임 id` ↔ 파일로 연결하면 돼요. 층 형식은 기본 옷 A(`../A/README.md`)와 같아요.

## 파일 ↔ 게임 id
| 묶음 | 게임 id(src/avatar.js) | 옷 | 원본 | 앞 층 | 뒤 층 | 색 고정 층 | 조각 앞/뒤 | 선 굵기 중앙값 앞/뒤 | 꺾임 최대 앞/뒤 | 톱니 앞/뒤 |
|---|---|---|---|---|---|---|---|---|---|---|
| C1 | `jersey` | 라인 저지(크롭 · 긴 소매) | `gpt/hf/C1-jersey-hearttee.webp` | `doll/jersey_{orig,mask,gloss,fixed}.png` | `doll/back_jersey_{orig,mask,gloss,fixed}.png` | — | 1/1 | 5.82/5.77 | 3.25/2.94 | 0/0 |
| C1 | `heart_tee` | 하트 티 | `gpt/hf/C1-jersey-hearttee.webp` | `doll/heart_tee_{orig,mask,gloss,fixed}.png` | `doll/back_heart_tee_{orig,mask,gloss,fixed}.png` | `heart_tee_print_orig` | 1/1 | 5.91/5.91 | 1.56/1.93 | 0/0 |
| C2 | `fur_collar_jacket` | 퍼 카라 재킷 | `gpt/hf/C2-furjacket-bolero.webp` | `doll/fur_collar_jacket_{orig,mask,gloss,fixed}.png` | `doll/back_fur_collar_jacket_{orig,mask,gloss,fixed}.png` | — | 1/1 | 5.82/5.82 | 3.61/3.23 | 6/4 |
| C2 | `fur_bolero` | 퍼 볼레로 | `gpt/hf/C2-furjacket-bolero.webp` | `doll/fur_bolero_{orig,mask,gloss,fixed}.png` | `doll/back_fur_bolero_{orig,mask,gloss,fixed}.png` | — | 1/1 | 6.06/6.06 | 2.86/3.01 | 6/4 |
| C3 | `denim_mini` | 데님 미니 | `gpt/hf/C3-denim-leather.webp` | `doll/denim_mini_{orig,mask,gloss,fixed}.png` | `doll/back_denim_mini_{orig,mask,gloss,fixed}.png` | — | 1/1 | 5.89/5.82 | 1.06/0.91 | 0/0 |
| C3 | `leather_pleats` | 레더 플리츠 | `gpt/hf/C3-denim-leather.webp` | `doll/leather_pleats_{orig,mask,gloss,fixed}.png` | `doll/back_leather_pleats_{orig,mask,gloss,fixed}.png` | — | 1/1 | 6.23/6.25 | 2.15/2.22 | 0/0 |
| C4 | `slip_dress` | 슬립 원피스 | `gpt/hf/C4-slip-blackmini.webp` | `doll/slip_dress_{orig,mask,gloss,fixed}.png` | `doll/back_slip_dress_{orig,mask,gloss,fixed}.png` | — | 1/1 | 5.96/5.94 | 2.89/2.43 | 0/0 |
| C4 | `black_onepiece` | 블랙 미니 원피스 | `gpt/hf/C4-slip-blackmini.webp` | `doll/black_onepiece_{orig,mask,gloss,fixed}.png` | `doll/back_black_onepiece_{orig,mask,gloss,fixed}.png` | `black_onepiece_chain_orig` · `back_black_onepiece_chain_orig` | 1/1 | 7.12/6.95 | 2.45/2.85 | 0/0 |
| C5 | `long_boots` | 롱부츠 | `gpt/hf/C5-boots-sneakers.webp` | `doll/long_boots_{orig,mask,gloss,fixed}.png` | `doll/back_long_boots_{orig,mask,gloss,fixed}.png` | — | 1/1 | 5.89/5.89 | 3.56/3.12 | 0/0 |
| C5 | `chunky_sneakers` | 청키 스니커즈 | `gpt/hf/C5-boots-sneakers.webp` | `doll/chunky_sneakers_{orig,mask,gloss,fixed}.png` | `doll/back_chunky_sneakers_{orig,mask,gloss,fixed}.png` | — | 1/1 | 5.9/5.95 | 3.01/3.32 | 0/0 |
| C6 | `loose_socks` | 루즈삭스 | `gpt/hf/C6-loosesocks-furwarmer.webp` | `doll/loose_socks_{orig,mask,gloss,fixed}.png` | `doll/back_loose_socks_{orig,mask,gloss,fixed}.png` | — | 2/2 | 5.98/5.98 | 2.65/2.07 | 4/1 |
| C6 | `fur_warmer` | 퍼 워머 | `gpt/hf/C6-loosesocks-furwarmer.webp` | `doll/fur_warmer_{orig,mask,gloss,fixed}.png` | `doll/back_fur_warmer_{orig,mask,gloss,fixed}.png` | `fur_warmer_charm_orig` | 1/1 | 5.9/5.91 | 3.87/3.35 | 2/6 |
| C7 | `zip_hoodie` | 집업 후디 | `gpt/hf/C7-hoodie-ribknit.webp` | `doll/zip_hoodie_{orig,mask,gloss,fixed}.png` | `doll/back_zip_hoodie_{orig,mask,gloss,fixed}.png` | `zip_hoodie_zip_orig` | 1/1 | 5.82/5.82 | 2.92/2.86 | 0/0 |
| C7 | `knit_crop` | 립 니트 | `gpt/hf/C7-hoodie-ribknit.webp` | `doll/knit_crop_{orig,mask,gloss,fixed}.png` | `doll/back_knit_crop_{orig,mask,gloss,fixed}.png` | `knit_crop_eyelet_orig` | 1/1 | 6.06/6.08 | 3.02/3.65 | 0/0 |
| C8 | `corset_top` | 코르셋 톱 | `gpt/hf/C8-corset-offshoulder.webp` | `doll/corset_top_{orig,mask,gloss,fixed}.png` | `doll/back_corset_top_{orig,mask,gloss,fixed}.png` | `corset_top_hook_orig` | 1/1 | 5.91/5.92 | 3.5/3.54 | 2/0 |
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
