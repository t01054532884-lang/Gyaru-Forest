# 3팀 핏 검수(12/18) 옷 그림 고침 — 관리자팀 그림

3팀 `docs/art-ref/dev3-notes/fit1218/README.md`에서 나온 그림 문제를 고쳤어요. 앞뒤가 같은 1024×1536 캔버스와 기준점을 쓰는 paperdoll 규격은 그대로예요.

## 고친 것

| 옷 | 문제 | 고친 방법 |
|---|---|---|
| xmas_pink_coat | 뒤에서 검은 퍼가 사라짐 | 뒷모습 새 그림(GPT 2k), 뒷몸에 0.97배·아래 4px로 맞춤 → 뒷몸과 다른 픽셀만 떼어 냄 → back43 |
| corset_top | 앞은 검은 퍼프 소매, 뒤는 끈 민소매 | 퍼프 소매가 있는 뒷모습을 새로 그려 소매만 떼어 냄 → 기존 뒤 그림에 합침 → 회색(색 따라감)으로 바꿔 back43 |
| fur_coat | 뒤가 회색빛 | 뒤 mask 밝은 면을 끌어올림(255-(255-v)×0.45). ⚠ back43을 back44로 다시 돌리면 없어지니 그때는 다시 해야 함 |
| ski_jacket | 뒤 소매와 몸 사이로 맨팔이 보임 | 몸판과 소매 사이 틈을 한 가지 천 색으로 메움 (back44 원본 고침, 옛 원본은 raw/orig) |
| short_padding | 뒤 겨드랑이에 맨살과 흰 덩어리가 보임 | 같은 방법으로 틈을 메움 |
| bandana | 앞은 머리띠인데 뒤는 두건 · 앞 오른쪽 귀 옆에 검은 덩어리 | 뒤를 매듭 머리띠로 새로 그림(회색, 색 따라감) → back45 · 앞 네 장에서 매듭 꼬리·부스러기를 지움 |
| xmas_star_band · sunglasses | 뒷모습 없음 | 뒷모습 새 그림(1k 투명) → back45 |
| gem_earring · xmas_ornament_ear · fishnet · xmas_fur_warmer · 손 소품 10 | 뒷모습 없음 | 앞 그림을 좌우로 뒤집어 `_back_mask/_back_fixed`로 만듦 (좌우 대칭이라 맞음) |
| clear_heels | 앞 발가락이 밝은 피부색으로 고정 | 발가락 피부색 2,336px를 `_fixed`에서 `_skin`으로 옮김 (명암은 밝기로 남김) |

## 코드 (src/paperdoll.js, 목록만)

- BACK43에 `xmas_pink_coat` 추가.
- BACK45에 `xmas_star_band`, `sunglasses`, `gem_earring`, `xmas_ornament_ear`, `fishnet`, `xmas_fur_warmer`, 손 소품 10개(`...WEAR.hand`) 추가.
- 손 소품이 뒷모습에서도 나와요. 어깨에 메는 가방은 뒷머리 밑에, 손에 끼거나 드는 4개(`HELD`: mittens, hotpack, phone_deco, gem_strap)는 위에 그려요.

## 확인

- `qa-fit1218.html?set=tops|acc|legs|hand` (dev 서버). 진짜 renderDoll로 헤어 3(long·bob·high_pony) × 앞/뒤를 그리고, 줄마다 피부를 바꿔요.
- 결과는 `sheets/sheet-*.jpg`에 있어요. 투명 힐 발가락은 피부 3가지(#8a5533·#c98b5e·#ffe6d8)로 따로 확인했어요.

## 크레딧

GPT Image 2k × 2 + 1k × 3 = 7.75. 누적 약 94.25 / 250.
