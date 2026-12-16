# 🏠 방 꾸미기 소품 점검 12/16 (개발 2팀)

제작자 12/16 아이폰(토스) 피드백 `docs/art-ref/feedback-1216/01-탁상크리스마스-침대위.webp`에 대한 답과 소품 전체 점검이에요.
점검 방법: 로컬 `?room2d=1` 시험 방에서 그림이 있는 소품 115개를 하나씩 자동으로 놓았어요. 시트 그림은 그 화면을 잘라 만든 거예요.
- 가구·러그·바닥 소품: 빈 방에 자동으로 놓고 ↻ 4방향(앞 · 앞 뒤집기 · 뒷모습 · 뒷모습 뒤집기)을 차례로 돌려 봤어요.
- 위에 올리기: 침대·책상·협탁·케이크 테이블이 있는 방에서 각 가구 위에 올려 봤어요.
- 벽: 자동 자리, 다른 쪽 벽, ↔ 뒤집기를 봤어요.

## 1. 탁상 소품이 침대 위에만 놓이는 것

- **설계는 '윗면이 있는 가구 어디든'이에요.** 침대도 그중 하나예요. 위에 올리기 소품 21개 모두 침대·책상·협탁·케이크 테이블 4곳에 다 올라가요(아래 표 '올릴 수 있는 가구'). 끌어서 다른 가구로 옮길 수도 있어요.
- **침대 위에만 놓인 이유:** 체험(놓아 보기)은 방에 이미 놓인 가구 중 첫 번째 빈 칸을 골라요. 제작자 방에는 윗면 있는 가구가 침대뿐이어서 침대 맨 뒤 칸(머리판 쪽)에 놓였어요. 케이크 테이블은 가방에만 있고 방에 놓여 있지 않았어요.
- **고친 것:**
  - 자동 자리에서 침대를 맨 나중으로 돌렸어요. 책상·협탁·테이블·선반·화장대가 하나라도 있으면 그쪽이 먼저예요.
  - 침대밖에 없을 때는 아래 안내를 띄워요: "🛏️ 지금은 침대 위예요 — 책상·협탁·테이블을 놓으면 그 위로 끌어 옮길 수 있어요"
- 고친 뒤 그림: `trial-after.webp` (왼쪽 침대만 있는 방, 오른쪽 침대+책상 방)

## 2. 체험 소품이 너무 연한 것

- 전: 불투명도 0.48~0.72로 숨쉬기. 제작자 캡처 `trial-before-제작자.webp`처럼 거의 안 보였어요.
- 후: 0.86~1.0. 거의 원래 색이에요. 구분은 위의 '✨ 체험 중' 분홍 리본과 맨 위 '체험 중 2:09' 표시로 해요.

## 3. 소품 전체 점검 결과

자동 점검(놓을 자리 · 겹침 · 돌리기)은 115개 모두 통과했어요. 칸을 벗어나거나 놓을 자리를 못 찾는 소품은 없었어요. 눈으로 본 문제는 아래와 같아요.

| # | 무엇 | 어떤 문제 | 제안 |
|---|---|---|---|
| A | 위에 올리기 21개 × 침대 | 침대에 올리면 자동 칸(0,0)이 머리판 쪽이라 머리판 위에 떠 있는 것처럼 보여요(`sheet-2-*` 첫 칸) | 침대는 머리판 줄을 빼고 이불 쪽 칸만 쓰게 하기, 또는 침대는 올리기 대상에서 빼기 — **제작자 결정 필요** |
| B | 큰 크리스마스 트리 (1×1) | 그림이 약 1.6칸 넓이라 옆 칸 가구와 겹쳐 보일 수 있어요 | 칸을 2×2로 바꾸거나 scale 줄이기 (1팀 roomItems.js) |
| C | Merry Xmas 네온 (벽) | ↔ 뒤집으면 글자가 거울처럼 뒤집혀요(`sheet-5-벽-2` 셋째 칸) | 글자 있는 벽 소품은 ↔ 막기(noFlip) |
| D | 벽 소품 자동 자리 | 뒷벽 자동 자리가 배경에 그려진 하트 네온·액자 그림 위에 겹쳐요(`sheet-5-*` 첫 칸) | 배경 그림 자리를 벽 막힘(wallBlock)에 넣기, 또는 그 위도 허용(지금처럼) — 결정 필요 |
| E | ↻ 뒷모습 | 가구 50개 중 뒷모습 그림이 있는 건 25개예요. 나머지·러그 6·바닥 소품 11은 ↔만 돼요(시트의 회색 '뒷모습 그림 없음' 칸) | 러그는 납작해서 둥근 것(지브라·퍼 원형)부터 대칭(SYM)으로 넣으면 그림 없이 4방향 가능 |

### 시트 (종류별)
- `sheet-1-가구-1~4.webp` — 가구 50 (4방향)
- `sheet-2-위에올리기-1~2.webp` — 위에 올리기 21 (침대 · 책상 · 협탁 · 케이크 테이블 위)
- `sheet-3-러그.webp` — 러그 6
- `sheet-4-바닥소품.webp` — 바닥 소품 11
- `sheet-5-벽-1~2.webp` — 벽 27 (자동 자리 · 다른 쪽 벽 · ↔)

## 표 (115개)

### 가구 50개

| 이름 | 코드 | 칸 | ↻ | 되는 방향 | 비고 |
|---|---|---|---|---|---|
| 하트 체크 침대 | FUR_Bed_Heart_A | 3×2 | 4방향 | 4 | OK |
| 하트 협탁 | FUR_Nightstand_A | 1×1 | 4방향 | 4 | OK |
| 하트 책상 | FUR_Desk_Pink_A | 2×1 | 4방향 | 4 | OK |
| 하트 의자 | FUR_Chair_Heart_A | 1×1 | 4방향 | 4 | OK |
| 플랜트 책장 | FUR_Bookcase_Plant_A | 1×1 | ↔만 | 2 | OK |
| 하트 옷장 | FUR_Wardrobe_Heart_A | 1×1 | ↔만 | 2 | OK |
| 구름 원형 테이블 | FUR_Table_Cloud_A | 2×2 | 4방향 | 4 | OK |
| 할리우드 조명 화장대 | FUR_Vanity_Hollywood_A | 2×1 | 4방향 | 4 | OK |
| 큐브 선반 | FUR_Shelf_Cube_A | 1×1 | ↔만 | 2 | OK |
| 옷 행거 | FUR_Rack_Clothes_A | 2×1 | ↔만 | 2 | OK |
| 전신 거울 | FUR_Mirror_Full_A | 1×1 | ↔만 | 2 | OK |
| 빈백 | FUR_Beanbag_A | 1×1 | 4방향 | 4 | OK |
| 케이크 사이드 테이블 | FUR_Table_Cake_A | 1×1 | 4방향 | 4 | OK |
| 몬스테라 화분 | FUR_Plant_Monstera_A | 1×1 | 4방향 | 4 | OK |
| 큐브 책장 | FUR_Bookshelf_Cube_A | 1×1 | ↔만 | 2 | OK |
| 레이스 캐노피 침대 | FUR_Bed_Canopy_A | 3×2 | 4방향 | 4 | OK |
| 호피 담요 침대 | FUR_Bed_Leopard_A | 3×2 | 4방향 | 4 | OK |
| 하트 러브 소파 | FUR_Sofa_Heart_A | 2×1 | 4방향 | 4 | OK |
| 퍼 빈백 | FUR_Beanbag_Fur_A | 1×1 | 4방향 | 4 | OK |
| 구름 침대 | FUR_Bed_Cloud_A | 3×2 | 4방향 | 4 | OK |
| 핑크 이층 침대 | FUR_Bed_Bunk_A | 3×2 | 4방향 | 4 | OK |
| 화장대 스툴 | FUR_Stool_Vanity_A | 1×1 | 4방향 | 4 | OK |
| 핑크 게이밍 의자 | FUR_Chair_Gaming_A | 1×1 | 4방향 | 4 | OK |
| 디저트 쇼케이스 | FUR_Showcase_Dessert_A | 2×1 | ↔만 | 2 | OK |
| 레트로 미니 냉장고 | FUR_Fridge_Retro_A | 1×1 | ↔만 | 2 | OK |
| 인형 뽑기 기계 | FUR_ClawMachine_A | 1×1 | ↔만 | 2 | OK |
| 꽃 아치 | FUR_Arch_Flower_A | 2×1 | 4방향 | 4 | OK |
| 턴테이블 | FUR_Turntable_A | 1×1 | ↔만 | 2 | OK |
| 큰 크리스마스 트리 | FUR_XmasTree_Big_A | 1×1 | ↔만 | 2 | ⚠ 그림이 1×1 칸보다 넓음(약 1.6칸) — 옆 칸 가구와 겹쳐 보일 수 있음 |
| 리본 벽난로 | FUR_Fireplace_Ribbon_A | 2×1 | ↔만 | 2 | OK |
| 체크 코타츠 | FUR_Kotatsu_Check_A | 2×2 | ↔만 | 2 | OK |
| 핫초코 카트 | FUR_CocoaCart_A | 2×1 | ↔만 | 2 | OK |
| 털모자 눈사람 | FUR_Snowman_A | 1×1 | ↔만 | 2 | OK |
| 루돌프 썰매 의자 | FUR_Sleigh_Chair_A | 2×1 | 4방향 | 4 | OK |
| 별 스탠드 조명 | FUR_Lamp_Star_A | 1×1 | ↔만 | 2 | OK |
| 네온 호피 침대 | FUR_Neon_Bed_Leopard_A | 3×2 | 4방향 | 4 | OK |
| 네온 조명 화장대 | FUR_Neon_Vanity_A | 2×1 | ↔만 | 2 | OK |
| 네온 옷걸이 행거 | FUR_Neon_Rack_A | 2×1 | ↔만 | 2 | OK |
| 네온 퍼 스툴 | FUR_Neon_Stool_Fur_A | 1×1 | 4방향 | 4 | OK |
| 네온 아크릴 테이블 | FUR_Neon_Table_Acrylic_A | 2×1 | ↔만 | 2 | OK |
| 블랙 호피 침대 | FUR_BG_Bed_Leopard_A | 3×2 | 4방향 | 4 | OK |
| 블랙 조명 화장대 | FUR_BG_Vanity_Black_A | 2×1 | ↔만 | 2 | OK |
| 블랙 옷걸이 행거 | FUR_BG_Rack_Black_A | 2×1 | ↔만 | 2 | OK |
| 블랙 벨벳 스툴 | FUR_BG_Stool_Velvet_A | 1×1 | 4방향 | 4 | OK |
| 블랙 유광 테이블 | FUR_BG_Table_Lacquer_A | 2×1 | ↔만 | 2 | OK |
| 아이보리 골드 침대 | FUR_WX_Bed_Ivory_A | 3×2 | 4방향 | 4 | OK |
| 화이트 트리와 선물 | FUR_WX_Tree_White_A | 2×2 | ↔만 | 2 | OK |
| 골드 화장대 | FUR_WX_Vanity_Gold_A | 2×1 | ↔만 | 2 | OK |
| 화이트 퍼 스툴 | FUR_WX_Ottoman_Fur_A | 1×1 | 4방향 | 4 | OK |
| 화이트 벽난로 | FUR_WX_Fireplace_A | 2×1 | ↔만 | 2 | OK |

### 위에 올리기 21개

| 이름 | 코드 | 자동(책상 있음) | 자동(침대만) | 올릴 수 있는 가구 | 비고 |
|---|---|---|---|---|---|
| 탁상 거울 | PROP_Mirror_Desk_A | 하트 책상 | 하트 체크 침대 | 하트 체크 침대, 하트 책상, 하트 협탁, 케이크 사이드 테이블 | OK |
| 스노우볼 | PROP_Snowglobe_A | 하트 책상 | 하트 체크 침대 | 하트 체크 침대, 하트 책상, 하트 협탁, 케이크 사이드 테이블 | OK |
| 곰돌이 인형 | PROP_Bear_Plush_A | 하트 책상 | 하트 체크 침대 | 하트 체크 침대, 하트 책상, 하트 협탁, 케이크 사이드 테이블 | OK |
| 립글로스 세트 | PROP_LipSet_A | 하트 책상 | 하트 체크 침대 | 하트 체크 침대, 하트 책상, 하트 협탁, 케이크 사이드 테이블 | OK |
| 고데기 세트 | PROP_HairIron_A | 하트 책상 | 하트 체크 침대 | 하트 체크 침대, 하트 책상, 하트 협탁, 케이크 사이드 테이블 | OK |
| 향수 컬렉션 | PROP_Perfume_Collection_A | 하트 책상 | 하트 체크 침대 | 하트 체크 침대, 하트 책상, 하트 협탁, 케이크 사이드 테이블 | OK |
| 하트 스탠드 조명 | PROP_Lamp_Heart_A | 하트 책상 | 하트 체크 침대 | 하트 체크 침대, 하트 책상, 하트 협탁, 케이크 사이드 테이블 | OK |
| 브러시 꽂이 | PROP_BrushCup_A | 하트 책상 | 하트 체크 침대 | 하트 체크 침대, 하트 책상, 하트 협탁, 케이크 사이드 테이블 | OK |
| 섀도 팔레트 | PROP_Palette_A | 하트 책상 | 하트 체크 침대 | 하트 체크 침대, 하트 책상, 하트 협탁, 케이크 사이드 테이블 | OK |
| 네일 3종 | PROP_Nail_Trio_A | 하트 책상 | 하트 체크 침대 | 하트 체크 침대, 하트 책상, 하트 협탁, 케이크 사이드 테이블 | OK |
| 보석함 | PROP_JewelryBox_A | 하트 책상 | 하트 체크 침대 | 하트 체크 침대, 하트 책상, 하트 협탁, 케이크 사이드 테이블 | OK |
| 핑크 노트북 | PROP_Laptop_Pink_A | 하트 책상 | 하트 체크 침대 | 하트 체크 침대, 하트 책상, 하트 협탁, 케이크 사이드 테이블 | OK |
| 젤리 인형 | PROP_Jelly_Plush_A | 하트 책상 | 하트 체크 침대 | 하트 체크 침대, 하트 책상, 하트 협탁, 케이크 사이드 테이블 | OK |
| 큐빅 데코폰 | PROP_DecoPhone_A | 하트 책상 | 하트 체크 침대 | 하트 체크 침대, 하트 책상, 하트 협탁, 케이크 사이드 테이블 | OK |
| 라바 램프 | PROP_LavaLamp_A | 하트 책상 | 하트 체크 침대 | 하트 체크 침대, 하트 책상, 하트 협탁, 케이크 사이드 테이블 | OK |
| 딸기 케이크 | PROP_Cake_Strawberry_A | 하트 책상 | 하트 체크 침대 | 하트 체크 침대, 하트 책상, 하트 협탁, 케이크 사이드 테이블 | OK |
| 탁상 크리스마스 트리 | PROP_XmasTree_Small_A | 하트 책상 | 하트 체크 침대 | 하트 체크 침대, 하트 책상, 하트 협탁, 케이크 사이드 테이블 | OK |
| 크리스마스 캔들 | PROP_Candle_Xmas_A | 하트 책상 | 하트 체크 침대 | 하트 체크 침대, 하트 책상, 하트 협탁, 케이크 사이드 테이블 | OK |
| 진저브레드 하우스 | PROP_Gingerbread_House_A | 하트 책상 | 하트 체크 침대 | 하트 체크 침대, 하트 책상, 하트 협탁, 케이크 사이드 테이블 | OK |
| 핫초코 머그 | PROP_Cocoa_Mug_A | 하트 책상 | 하트 체크 침대 | 하트 체크 침대, 하트 책상, 하트 협탁, 케이크 사이드 테이블 | OK |
| 미니 트리 화분 | PROP_MiniTree_Pot_A | 하트 책상 | 하트 체크 침대 | 하트 체크 침대, 하트 책상, 하트 협탁, 케이크 사이드 테이블 | OK |

### 러그 6개

| 이름 | 코드 | 칸 | ↻ | 되는 방향 | 비고 |
|---|---|---|---|---|---|
| 하트 러그 | RUG_Heart_A | 2×2 | ↔만 | 2 | OK |
| 지브라 원형 러그 | RUG_Zebra_A | 2×2 | ↔만 | 2 | OK |
| 퍼 원형 러그 | RUG_Fur_A | 2×2 | ↔만 | 2 | OK |
| 핑크 미로 러그 | RUG_Maze_A | 3×2 | ↔만 | 2 | OK |
| 호피 러그 | RUG_Leopard_A | 3×2 | ↔만 | 2 | OK |
| 흰 퍼 러그 | RUG_Fur_White_A | 3×2 | ↔만 | 2 | OK |

### 바닥 소품 11개

| 이름 | 코드 | 칸 | ↻ | 되는 방향 | 비고 |
|---|---|---|---|---|---|
| 하트 방석 | SMALL_Cushion_Heart_A | 1×1 | ↔만 | 2 | OK |
| 헤드폰 | SMALL_Headphones_A | 1×1 | ↔만 | 2 | OK |
| 통굽 구두 | SMALL_Heels_A | 1×1 | ↔만 | 2 | OK |
| 호피 핸드백 | SMALL_Bag_Leopard_A | 1×1 | ↔만 | 2 | OK |
| 쇼핑백 | SMALL_Bag_Shopping_A | 1×1 | ↔만 | 2 | OK |
| 대형 립스틱 | SMALL_Lipstick_Big_A | 1×1 | ↔만 | 2 | OK |
| 수납 박스 | SMALL_Box_Storage_A | 1×1 | ↔만 | 2 | OK |
| 루즈삭스 바구니 | SMALL_Socks_Basket_A | 1×1 | ↔만 | 2 | OK |
| 선물 더미 | SMALL_Gift_Pile_A | 1×1 | ↔만 | 2 | OK |
| 오너먼트 바구니 | SMALL_Ornament_Basket_A | 1×1 | ↔만 | 2 | OK |
| 포인세티아 화분 | SMALL_Poinsettia_A | 1×1 | ↔만 | 2 | OK |

### 벽 27개

| 이름 | 코드 | 칸 | 자동 자리 | 양쪽 벽 | 비고 |
|---|---|---|---|---|---|
| 폴라로이드 보드 | WALL_Board_Polaroid_A | 2×2 | 뒷벽 | O | OK |
| 하트 네온 | WALL_Neon_Heart_A | 2×2 | 뒷벽 | O | OK |
| 큰 리본 장식 | WALL_Ribbon_Big_A | 1×2 | 뒷벽 | O | OK |
| 하트 벽시계 | WALL_Clock_Heart_A | 1×1 | 뒷벽 | O | OK |
| 걸이 화분 | WALL_Plant_Hanging_A | 1×2 | 뒷벽 | O | OK |
| 보보 포스터 | WALL_Poster_Bobo_A | 1×2 | 뒷벽 | O | OK |
| 젤리 포스터 | WALL_Poster_Jelly_A | 1×2 | 뒷벽 | O | OK |
| 호피 액자 | WALL_Frame_Leopard_A | 1×2 | 뒷벽 | O | OK |
| 별 네온 | WALL_Neon_Star_A | 1×1 | 뒷벽 | O | OK |
| 줄전구 | WALL_FairyLights_A | 4×1 | 뒷벽 | O | OK |
| 벽 선반 | WALL_Shelf_A | 2×1 | 뒷벽 | O | OK |
| 핑크 펜던트 조명 | WALL_Lamp_Pendant_A | 1×2 | 뒷벽 | O | OK |
| 커튼 창문 | WALL_Window_Curtain_A | 2×2 | 뒷벽 | O | OK |
| 하트 전신 벽거울 | WALL_Mirror_Heart_A | 1×2 | 뒷벽 | O | OK |
| 스티커 사진 벽 | WALL_Sticker_Photo_A | 2×2 | 뒷벽 | O | OK |
| 갸루 잡지 포스터 | WALL_Poster_Magazine_A | 1×2 | 뒷벽 | O | OK |
| 체커 액자 | WALL_Frame_Checker_A | 1×1 | 뒷벽 | O | OK |
| 리본 벽선반 | WALL_Shelf_Ribbon_A | 2×1 | 뒷벽 | O | OK |
| 하트 벽시계 골드 | WALL_Clock_HeartGold_A | 1×1 | 뒷벽 | O | OK |
| 나비 스티커 벽 | WALL_Butterfly_Sticker_A | 2×2 | 뒷벽 | O | OK |
| 크리스마스 양말 | WALL_Xmas_Stocking_A | 1×1 | 뒷벽 | O | OK |
| Merry Xmas 네온 | WALL_Neon_Merry_A | 2×1 | 뒷벽 | O | ⚠ ↔ 뒤집으면 글자가 거울처럼 뒤집힘 |
| 겨울 풍경 액자 | WALL_Frame_Winter_A | 1×1 | 뒷벽 | O | OK |
| 눈꽃 레이스 커튼 | WALL_Curtain_Snow_A | 2×2 | 뒷벽 | O | OK |
| 전구 가랜드 | WALL_Garland_Lights_A | 2×1 | 뒷벽 | O | OK |
| 눈 스프레이 창문 | WALL_Snow_Window_A | 2×2 | 뒷벽 | O | OK |
| 리본 리스 | WALL_Wreath_Ribbon_A | 1×1 | 뒷벽 | O | OK |
