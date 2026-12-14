# 옷·액세서리 전수 검수 (개발 1팀, 2026-12-15)

실제 renderDoll로 시트를 만들었어요. 시트는 모두 `docs/art-ref/dev1-notes/audit/`에 있어요(-before = 고치기 전, -after = 고친 뒤).
- A) 옷 1개씩 × 앞·뒤 × 피부 밝음·태닝 + 확대: `A-top`, `A-bottom`, `A-dress`
- B) 상의 20 × 하의 8 겹쳐 입기: `B-top-x-bottom`
- C) 액세서리 × 머리 12 × 앞·뒤: `C-acc-x-hair`, `C-neck-x-hair`, `C-hand-x-hair` / 얼굴 액세서리 확대 끔·켬: `C-faceacc-zoom`
- D) 얼굴형 5 × 피부 2 × 액세서리 8: `D-faceshape`

옷 칸에는 '아우터' 칸이 따로 없어요(코트·패딩·가디건도 상의 칸). 그래서 '아우터 × 상의'와 '원피스 + 아우터'는 같이 입을 수 없어요. 대신 B에서 상의 × 하의를 겹쳐 봤어요.

## 1. 코드·파일로 고친 것

| # | 증상 | 아이템 | 고친 방법 |
|---|---|---|---|
| 1 | 몸 선 비침(불투명도 253) | 옷·액세서리·신발·머리 그림 대부분(223장) | 알파 250~254 → 255 |
| 2 | 뒷모습에서 색이 그림에 고정된 옷이 사라지거나 회색·얼룩이 됨 | santa_crop, leopard_tee, black_onepiece, santa_dress, checker_mini, check_mini_winter 등 | 뒤에서는 옷 그림의 평균색으로 실루엣을 칠함(무늬는 빼고). 맨살 → 바탕색 → 털 장식 순서로 다시 깔아서 다리 비침도 막음 |
| 3 | 핑크 '리본'이 갈색 리본과 똑같이 갈색 | ribbon | 같은 그림을 고른 색으로 다시 칠함 |
| 4 | 리본 안쪽 가장자리에 머리 자른 조각(흰·갈색 부스러기) | acc_ribbons_fixed (ribbon·ribbon_brown) | 작은 조각 지움 |

※ 뒷모습 기본 티·쇼츠 삐져나옴은 코드로 못 고쳤어요. 앞 지우개를 뒤에도 써 봤는데(erase-cmp.jpg) 뒷몸 기본 티가 앞보다 넓어서 흰 띠가 그대로 남고 테두리만 깨져서 되돌렸어요 → 2-B 뒷모습 옷 그림으로 해결해요.

## 2. 그림이 필요한 것 (요청서 초안은 아래 3장)

| # | 증상 | 아이템 |
|---|---|---|
| A | 진짜 그림이 없어서 옛 코드 도형으로 그려짐. 실제 몸 위에서 깨짐(튜튜 밑으로 회색 쇼츠, 저지 아래로 회색 티) | jersey(라인 저지), tutu(프릴 튜튜) — NPC도 입음 |
| B | 뒷모습 옷 그림이 없음. 앞 그림을 쓰니 ① 팔 옆·밑단 아래로 기본 흰 티·회색 쇼츠가 띠처럼 보임(slip_dress·knit_crop·fur_coat 등) ② 앞 무늬(하트·리본·루돌프·단추)가 희미하게 비침 ③ 체크 무늬는 뒤에서 얼룩(checker_mini), 무늬 없는 단색(check_mini_winter) | 상의 20 · 하의 13 · 원피스 6 전부 |
| C | 뒷모습에서 안 보임(뒤 그림 없음) | big_ribbon, ribbon, ribbon_brown, flower, heart, tiara, ruby_tiara / 목 fur_scarf, fur_muffler, check_scarf / 가방 끈 전부 |
| D | 기본 부츠(boots) 뒷모습이 가로로 잘리고 갈색 조각이 남음 | boots (뒷모습) |
| E | 앞모습: 밑단·옆에 기본 티 선 조각이 남음(검은 짧은 선) | knit_crop, cardigan_ribbon, off_shoulder, lace_blouse, corset_top, black_onepiece(어깨 옆 흰 선) — 그림 다시 뽑기(1팀) 또는 요청 |
| F | 선글라스 테가 계단처럼 깨짐(작은 원본을 키움) | sunglasses |
| G | 귀마개 털 바깥에 흰 점 | fur_earmuff |

## 3. 그림 요청서 초안

### 3-1. 라인 저지 · 프릴 튜튜 진짜 그림 (가장 급함 — NPC가 입고 다님)
- 기본 몸 nana-base-blank-v1(B1) 위에 옷만 바꾼 편집본 1장씩이에요. 54종 옷과 같은 방식이에요.
- jersey: 짧은 크롭 저지, 가슴에 흰 줄 2개. 밑에 회색 티가 비치지 않게 몸통 전체를 덮어요(크롭이면 배는 맨살로).
- tutu: 허리부터 퍼지는 겹 튤 스커트. 기본 회색 쇼츠를 완전히 덮어요.
- 옷 색: 흰~밝은 회색으로 그려요(게임에서 염색). 고정 색 장식만 다른 색으로요.

### 3-2. 뒷모습 옷 그림 (39종, 나눠서)
- 기본 뒷몸(B2) 위에 같은 옷을 뒤에서 본 모습이에요. 앞 무늬(하트·리본·글자·단추)는 없어요. 지퍼·후드·끈처럼 뒤에 있는 디테일만 넣어요.
- 우선순위: 판매 중이고 앞 무늬가 큰 것부터 — heart_tee, sailor_top, rudolph_knit, cardigan_ribbon, santa_crop, santa_dress, velvet_party, leopard_tee, checker_mini, check_mini_winter.

### 3-3. 액세서리 뒷모습 + 부츠 뒤
- big_ribbon·ribbon·ribbon_brown·flower·tiara·ruby_tiara: 뒤에서 본 모습 1장씩(뒷머리 위).
- fur_scarf·fur_muffler·check_scarf: 목 뒤로 감긴 모습.
- 가방 7종: 등 뒤로 지나가는 끈만.
- boots: 뒷모습 1장.
- sunglasses: 원본 해상도 1696×2528 이상으로 다시 그리기.

## 4. 확인 안 된 것
- 실제 게임 화면(WebGL)은 이 PC 브라우저 창에서 안 켜져서, 시트는 renderDoll 캔버스로만 만들었어요. 3D 캐릭터 머리 위 아이콘·NPC 화면은 관리자팀 확인이 필요해요.
- hoop_big가 귀를 덮는 머리(hime·long)에서도 머리 위에 그려지는지는 C-faceacc-zoom에서 보면 귀걸이가 머리카락 위로 나와요. 의도(갸루 큰 링은 머리 밖으로 보이게)인지 기획 확인이 필요해요.

## 5. E 앞모습 밑단·옆 선 조각 (12/15 2차, 관리자 요청)
- 원인 ①: 옷 지우개가 옷 모양 딱 그만큼이라, 그보다 넓은 기본 흰 티의 테두리 선이 소매·어깨 옆에 남았어요 → 지우개를 기본 티 자리(맨살 아닌 곳)로만 20px 넓혔어요. 대상: knit_crop, cardigan_ribbon, off_shoulder, lace_blouse, corset_top, black_onepiece.
- 원인 ②: knit_crop·cardigan_ribbon 그림에 밑단 아래 허리선(맨배 테두리)이 같이 그려져 있어서, 치마가 덮어도 그 위에 검은 끈처럼 보였어요 → (2차, 관리자 재검수) 가로로 잘라 하의 아래로 보내던 방식은 소매까지 잘려서 버렸어요. 밑단 아래 몸통 띠(x 360~664)에서 폭 16px 이하 선 조각만 떼어 top-<id>_waist.png 로 옮기고, 맨살(topSkin) 층과 같이 하의 아래에 그려요. 소매·손 그림은 원래 그대로예요. 밑단 아래 분홍 조각(180px)도 지웠어요.
- 하의 허리 위 하늘색 띠: low_jeans·cargo_mini 그림의 옷 색 칸이 허리선 위로 넘쳐 있었어요 → 그 칸을 하의 맨살(skin)로 옮겨 살색으로 보여요.
- 시트: audit/E-before.jpg · E-after.jpg (밝음·태닝), E-before-after-tan.jpg (나란히), E-after-bottoms.jpg (크롭 2종 × 하의 3 × 밝음·태닝·다리 소품)
- 남은 것: 허리 양옆 작은 분홍 점(knit_crop, 예전부터 있음)
