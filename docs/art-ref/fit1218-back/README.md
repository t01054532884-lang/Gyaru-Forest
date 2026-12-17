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

## 어두운 피부 손·팔 둘레 틈 (12/18 2차, 3팀 dark-hands-fringe)

원인은 옷 그림의 `_erase`예요. 몸 손·팔 외곽선을 가늘게 지우는데, 옷 쪽 `_skin`과 `_fixed`의 손이 몸 손과 조금 어긋나 그 틈으로 배경이 비쳤어요. 새로 생성하지 않고 기존 옷 그림 24벌을 가공했어요(크레딧 0).
- **손 자리:** 몸 맨살(body_mask) 팔·손에서 14px 안쪽이고 옷 천 밖이면, 옷의 `_erase`·`_skin`·손 외곽선(`_fixed`의 얇은 선)을 지워요. 그러면 몸 손이 그대로 보여요.
- **옷 천으로 남기는 것:** `_mask`, 밝거나 색 있는 `_fixed`, 두꺼운 어두운 천(검은 원피스·퍼 커프). 여기서 3px 안쪽은 지우지 않아요.
- **기본 티 소매 끝 높이:** 지운 틈 좌우 30px 안에 맨살이 있으면 맨살로 메워요. 지우개는 그대로 둬요.
- **고친 옷:** top 17벌(cable_knit, cardigan_ribbon, corset_top, fur_coat, fur_collar_jacket, jersey, knit_crop, lace_blouse, leopard_tee, off_shoulder, rudolph_knit, sailor_top, santa_crop, short_padding, xmas_pink_coat, xmas_silver_crop, zip_hoodie), dress 7벌.
- **핑크 퍼 코트:** 색이 고정된 그림이라 어두운 픽셀을 모두 천으로 보고 처리했어요(`tools/handfix-dark-fabric.cjs`).
- **확인:** `qa-hands.html`(?skin=색). `sheets/hands-before.jpg`와 `hands-after.jpg`(#8a5533), `hands-after-light.jpg`(#ffe6d8), `hands-before-after.jpg`(왼쪽 전, 오른쪽 후 확대).
- **남은 것:** 기본 티 소매 끝 높이(위팔)의 짧은 외곽선 끊김은 고치기 전에도 있었고 그대로예요(검은 원피스, 코르셋 등). 손 틈과는 다른 문제예요.
- ⚠ 옷 그림 변환 스크립트(wear-layer 등)로 앞 그림을 다시 만들면 이 가공이 없어져요. 그때는 `tools/handfix.cjs`를 다시 돌려 주세요(repo 루트, NODE_PATH=server/node_modules).

## 레그워머 뒷모습

`legs-leg_warmer_knit_back_mask/_fixed`(앞 그림 좌우 뒤집기)를 만들고 BACK45에 등록했어요.

## 팔 외곽선 끊김 메우기 (12/18, 0크레딧)

- **증상:** 민소매·짧은 소매 옷에서 윗팔과 아래팔 이음매(예전 티 소매 끝 높이)에 1~4px 틈과 외곽선 계단이 생겨요. 배경이 비치고, 어두운 피부에서 잘 보였어요.
- **원인:** 윗팔은 옷의 `_skin`/`_fixed`가 다시 그리고 아래팔은 기본 몸이 그려요. 그런데 옷 `_erase`가 몸의 티 소매를 지우면서 경계를 조금 넓게 지웠어요.
- **방법:** `tools/armgap.cjs`를 썼어요.
  1. 실제 렌더에서 R=4 닫힘으로 틈을 찾았어요(y 690~900).
  2. '옷 그림과 몸 그림 사이 틈'이거나 'erase가 몸을 지운 몸 외곽선 틈'인 덩어리만 골랐어요.
  3. 외곽선 자리는 가까운 어두운 선 색을 옷 `_fixed`에, 맨살 자리는 가까운 맨살 값을 옷 `_skin`에 넣었어요.
  4. 퍼·레이스 가장자리처럼 옷 자체가 오목한 곳은 건드리지 않았어요.
- **대상:** top·dress 23종의 `_skin`/`_fixed`예요. `_erase`·`_mask`는 그대로예요. 스키 재킷·케이블 니트·숏 패딩은 틈이 없어서 뺐어요. 기본 티 3종(basic-tee, heart-tee, nana-crop)도 뺐어요.
- **확인:**
  - `qa-armgap.html`(`?skin=`로 피부색을 바꿔 볼 수 있어요)
  - `sheets/armgap-before-after.jpg`: 어두운 피부, 주요 8종 전후
  - `sheets/armgap-before-all.jpg`, `armgap-after-all.jpg`: 26종 전체
  - `sheets/armgap-after-light.jpg`: 밝은 피부에서 찌꺼기가 없는지 확인
- **남은 것:** 1px 점 몇 개는 남아 있어요(잘 안 보여요).

### 3팀 확인 메모 (12/18)
- 니트 원피스·숏패딩에서 소매와 몸통 사이 빈틈이 맨살로 채워져 맨팔이 보였어요. 원인은 주로 e5cfdd1의 '소매 끝 틈 맨살 메움'이에요(숏패딩은 1463801에서 안 건드림). 3팀 코드(76033a9)가 그 자리의 옷 _skin도 지워서 지금은 괜찮아요.
- **앞으로 옷 앞 그림을 다시 뽑거나 메울 때는, 소매와 몸통 사이 빈틈을 맨살로 채우지 않아요.**
- 다음 후보: 폰 꾸미기·젬 스트랩의 뒷면(케이스) 그림. 지금은 뒤에서도 화면 쪽 그림이에요.
