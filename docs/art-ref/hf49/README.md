# 기획 49번 7-2장 겨울 퍼 묶음 그림 6장 (12/18) — 힉스필드 GPT Image 2.6

- 옷 5장: 2k high(1360×2048) × 2크레딧. 기본 몸 `nana-base-blank-v1.png` + 같은 칸 예시 편집본 1장을 참고로 넣고 "몸·자리 그대로, 옷만" 편집했어요.
- 아이콘 1장: 1k × 1.25크레딧, 초록 배경으로 그려서 뺐어요.
- 모두 첫 장에 통과해 재시도는 없어요. **11.25크레딧**, 누적 약 **118 / 250**이에요.
- `raw/` = GPT 원본 · `edit-wear-<id>.png` = 흰 배경을 뺀 편집본 · `sheets/` = 검수 시트(진짜 `renderDoll`)

| # | 게임 파일 | 이름 | 칸 · 색 | 핫핑크 포인트 |
|---|---|---|---|---|
| W1 | `public/doll/legs-fur_warmer_*` | 퍼 레그워머 | `legs` · **색 마스크**(퍼 = 흰·회색) → 브라운 `#8a5a3c` · 베이지 `#e8d4b4` · 블랙 `#1a1a1a` · 화이트 `#ffffff` | 바깥쪽 리본 + 라인스톤 하트(색 고정) |
| W2 | `public/doll/legs-fur_warmer_lux_*` | 롱 퍼 럭스 💎20 | `legs` · 색 고정(흰색으로 그리면 그림 그대로) | 윗단 라인스톤 밴드 + 하트 보석 |
| W3 | `public/doll/acc-leopard_trapper_*` | 호피 퍼 헌팅캡 | `acc` · 색 고정 | 귀덮개 끈·방울 + 하트 핀 |
| W4 | `public/doll/top-fur_bolero_*` | 퍼 볼레로 | `top` · **색 마스크**(퍼만) · 안쪽 흰 티는 고정 | 앞 리본 + 라인스톤 하트 |
| W5 | `public/doll/hand-fur_clutch_*` | 퍼 클러치 | `hand` · **색 마스크** · 지금 손 자리(퍼 가방 `fur_bag`과 같음) | 크리스털 리본 가운데 하트 보석 |
| W6 | `public/icons/set-winter_fur.webp` (256, 투명) · 원본 `set-winter_fur.png` | 세트 C 상점 카드 | 갸루 스티커(색연필 결 · 흰 다이컷) | 리본·방울 |

- 어스톤 규칙: 브라운·베이지는 옷·레그워머·가방에만 썼고, 모든 그림에 핫핑크 포인트가 있어요. 글자·로고·얼굴·실제 브랜드는 없어요.
- 뒷모습 그림은 없어요(기존 `xmas_fur_warmer`처럼 앞 그림 규칙). 헌팅캡 뒷모습이 필요하면 따로 요청해 주세요.
- 레그워머: 3팀 말대로 밑단 아래는 잘리니 발 부분은 그리지 않아도 돼요. 그림의 밑단은 발목(신발 위)까지예요. W2는 발목~무릎까지 덮고, W1보다 길고 호피 결이 길어요(요청서의 '무릎 위'보다는 조금 짧아요).

## 다시 만들기 (`NODE_PATH=garu-forest/server/node_modules`, 저장소 맨 위에서)
```sh
E=docs/art-ref/hf49
node server/tools/xmas-art.mjs bg $E/raw/fur_warmer.png $E/edit-wear-fur_warmer.png   # 5벌 모두
node server/tools/wear-layer.mjs --kind legs --edit $E/edit-wear-fur_warmer.png --name legs-fur_warmer --out public/doll
#   legs: fur_warmer_lux / top: fur_bolero / hand: fur_clutch
#   acc: leopard_trapper — 방울이 y 1050 아래까지 내려와서, wear-layer 의 acc 범위만 [0,1200]으로 바꾼 임시 사본으로 돌렸어요(사본은 지움, 도구 코드는 안 고침)
node $E/tools/fix49.cjs     # 럭스·헌팅캡 베이지 호피가 맨살로 빠진 것 → 고정 색 · 볼레로 안쪽 티 → 흰 고정 · 클러치는 손·가방 자리만
node $E/tools/fix49b.cjs    # 헌팅캡 정수리 구멍(민머리 살색과 같은 베이지) 메우기 · 클러치 다리 옆 선 지우기
node $E/tools/chroma-icon.cjs $E/raw/set-winter_fur.png $E/set-winter_fur.png public/icons/set-winter_fur.webp
```

## 검수 (`qa-49.html`: dev 서버 → 콘솔 `COLOR='#8a5a3c'; await sheet('fur_warmer')`)
- 등록 전이라 같은 칸의 기존 옷 자리에 끼워 그려요: 레그워머 → `xmas_fur_warmer`, 헌팅캡 → `knit_beanie`, 볼레로 → `cardigan_ribbon`, 클러치 → `fur_bag`
- `sheets/sheet-<id>.jpg`: 헤어 12 × 피부 5, 5종 모두
- `sheet-colors-4.jpg`: 마스크 3종 × 4색(브라운·베이지·블랙·화이트)
- `sheet-overview-light-dark.jpg`: 밝은 피부·어두운 피부 한눈에
- `sheet-set-icon-24-48-96-256.jpg`: 흰·검·분홍 바탕
- `sheet-gpt-raw-5.jpg`: GPT 원본 5장

## 3팀 검수(belt49) 반영 — 레그워머 2종 (12/18, 0크레딧)
- `tools/fix49c.cjs` → `tools/fix49d.cjs` 순서로 실행했어요 (+ fix49d 끝 덧붙임: 럭스 맨 아래 어두운 발 선·150px 이하 조각).
- W1·W2 발 지움: 밑단 아래 흰 양말과 발 선을 mask·skin·fixed·erase에서 모두 지웠어요. 퍼 끝은 그대로라서 overShoe 줄로 자르지 않아도 신발 위에 그려져요(3팀이 overShoe를 1536 같은 '안 자름' 값으로 쓰면 돼요).
- W2 롱 퍼 럭스 정강이: 베이지 호피가 맨살 색과 같아 빠져 있던 가운데를 편집본 색으로 fixed에 채웠어요(약 2.2만 px).
- W1 회색 테두리: 퍼 가장자리의 밝고 색이 약한 픽셀(2743px)을 fixed에서 mask로 옮겨, 고른 색을 따라가게 했어요. 핫핑크 리본은 그대로예요.
- 확인: `sheets/sheet-warmers-shoes-fix.jpg` (브라운·블랙 W1, 럭스 × 밝은·어두운 피부 × 신발 6, 잘라 내기 없음) · `sheets/sheet-warmers-layers-fix.jpg` (레이어만, 어두운 배경).
- 뒷모습(헌팅캡·볼레로·클러치·럭스)은 생성이 필요해서 관리자팀 승인을 기다려요.

## 뒷모습 2장 — 헌팅캡 · 볼레로 (12/18, 2.5크레딧)
- 관리자팀 승인 뒤 GPT Image 2.6 1k(high)로 2장 생성(1.25 × 2 = 2.5크레딧, 누적 약 120.5/250). 앞 그림(raw/leopard_trapper.png, raw/fur_bolero.png)을 참고로 줬어요.
  - 클러치·롱 퍼 럭스는 3팀이 코드 뒤집기(FLIP_BACK, 512ad0f)로 해결해서 생성하지 않았어요.
- 원본: `raw/leopard_trapper_back_raw.png`(흰 배경) · `raw/fur_bolero_back_raw.png`(투명으로 나옴).
- `tools/back49.cjs` → `public/doll/acc-leopard_trapper_back_{mask,fixed}.png` · `public/doll/top-fur_bolero_back_{mask,fixed}.png` (BACK45 방식).
  - 헌팅캡: 호피 뒤통수 + 크림 퍼 테두리 + 귀덮개 + 핫핑크 끈·방울. 앞 폭에 그대로 맞추면 목까지 내려와서 0.82배, 머리 가운데·위 기준. 방울 높이는 앞과 같아요.
  - 볼레로: 등판 퍼 + 짧은 퍼 소매만 (앞 트임·리본·흰 티 없음). 회색 퍼 = mask라서 볼레로 5색을 따라가요.
- 3팀 등록: `BACK45`에 `leopard_trapper`, `fur_bolero` 추가 (볼레로는 BACK43 아님 = erase·waist 파일 없음).
- 확인: `sheets/sheet-back-trapper-bolero.jpg` — 헤어 12 × (핑크 볼레로·밝은 피부 / 블랙·어두운 피부 / 화이트·실버 헤어) 뒷모습 + 앞모습 한 줄. 검수 페이지에서 니트 비니·리본 카디건 자리에 끼워 진짜 renderDoll로 그렸어요.

## W1 퍼 레그워머 뒷모습 (12/18, 0크레딧)
- 3팀 `belt49/fur_warmer-back-holes.jpg`: 자동 뒷모습이 리본(fixed)을 빼면 구멍(부츠·맨살이 비침)과 하트 참이 남았어요.
- `tools/warmer-back49.cjs` → `public/doll/legs-fur_warmer_back_{mask,fixed}.png` (BACK45 방식, 퍼 = mask라서 색을 따라가요, skin 없음).
  - 핫핑크 리본 픽셀을 줄마다 찾고 ±7px 넓혀 지웠어요. 매듭 줄(y<1240)은 바깥쪽 30px을 더 넓혀 하트 참까지 지웠어요.
  - 지운 자리는 다리 안쪽으로 60~150px 옮긴 자리의 mask·fixed를 복사해 퍼 결로 메웠어요. 원래만큼 불투명한 자리만 골라서 구멍이 안 생겨요. 메운 곳은 28994px이고, 못 메운 곳은 8px이에요.
- 3팀 등록: `BACK45`에 `fur_warmer` 추가.
- 확인: `sheets/sheet-back-fur_warmer.jpg` — 베이지·브라운·블랙·핑크 × 신발 7(롱부츠·하트 힐·청키·어그 미니·메리제인·버클·클리어 힐) 뒷모습(overShoe 1536). 리본·참·구멍 없이 퍼만 보여요. 밑단 퍼 끝 사이 작은 틈은 앞모습과 같아요.
