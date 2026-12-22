import { isGyaruXmas } from './gyaruXmas.js';
// 🎀 리본룸 방 아이템 목록 — 기획 docs/plan/10-리본룸-전환.md 3번 표 (가격은 첫 제안값, 관리자팀 승인)
// 순수 데이터만 (three·DOM 없음): server/gen-catalog.mjs 가 import 해서 서버 가격표를 만든다.
// kind: furniture(바닥 칸) · prop(가구 배치 지점 위) · wall(벽 8×4칸) · floor · wallpaper
// furniture: w×d 칸, slots = 소품 놓는 지점 수, rug = 깔개 층(위에 가구 가능), sit = 앉기
// prop: size 's'(지점 1) | 'l'(지점 2)
// wall: w×h 칸 (벽 가로 8칸 × 세로 4칸)
// start: 처음 갖고 시작하는 개수 (시작 지급 세트), max: 최대 보유 개수
export const RESELL_RATE = 0.3; // 되팔기 = 산 값의 30%
export const MAX_FURNITURE = 4;
export const MAX_PROP = 10;

export const ROOM_ITEMS = {
  // 🪑 가구 12 (+화장대·뷰티 2)
  FUR_Bed_Heart_A: { kind: 'furniture', name: '하트 체크 침대', w: 2, d: 3, slots: 0, price: 400, colors: ['핑크', '크림'], sit: true, start: 1 },
  FUR_Nightstand_A: { kind: 'furniture', name: '하트 협탁', w: 1, d: 1, slots: 1, price: 120, colors: ['크림'], start: 1 },
  FUR_Desk_Pink_A: { kind: 'furniture', name: '하트 책상', w: 2, d: 1, slots: 3, price: 250, colors: ['핑크', '크림'], start: 1 },
  FUR_Chair_Heart_A: { kind: 'furniture', name: '하트 의자', w: 1, d: 1, slots: 0, price: 100, colors: ['핑크'], sit: true, start: 1 },
  FUR_Rug_Ribbon_A: { kind: 'furniture', name: '리본 러그', w: 2, d: 3, slots: 0, price: 150, colors: ['크림', '핑크'], rug: true, start: 1 },
  FUR_Vanity_Light_A: { kind: 'furniture', name: '조명 화장대', w: 2, d: 1, slots: 3, price: 450, colors: ['크림', '핑크'] },
  FUR_Shelf_Arch_A: { kind: 'furniture', name: '아치 선반장', w: 1, d: 1, slots: 3, price: 300, colors: ['핑크'] },
  FUR_Bookcase_Plant_A: { kind: 'furniture', name: '플랜트 책장', w: 2, d: 1, slots: 4, price: 350, colors: ['연두', '크림'] },
  FUR_Wardrobe_Heart_A: { kind: 'furniture', name: '하트 옷장', w: 2, d: 1, slots: 0, price: 400, colors: ['핑크'] },
  FUR_Table_Cloud_A: { kind: 'furniture', name: '구름 원형 테이블', w: 2, d: 2, slots: 2, price: 200, colors: ['크림'] },
  FUR_Cushion_Flower_A: { kind: 'furniture', name: '플라워 쿠션', w: 1, d: 1, slots: 0, price: 80, colors: ['연두'], sit: true },
  FUR_Lamp_Ribbon_A: { kind: 'furniture', name: '리본 스탠드 조명', w: 1, d: 1, slots: 0, price: 180, colors: ['크림', '갈색'] },
  // 💄 화장대·뷰티 v1 (기획 12번 5번) — tap: 방에서 앞에 서면 행동 버튼
  FUR_Vanity_Hollywood_A: { kind: 'furniture', name: '할리우드 조명 화장대', w: 2, d: 1, slots: 4, price: 600, colors: ['화이트', '핑크'], light: true, tap: 'makeup' },
  FUR_NailTable_A: { kind: 'furniture', name: '네일 테이블', w: 2, d: 1, slots: 3, price: 350, colors: ['핑크', '화이트'] },
  // 🎁 작은 소품 24 (+화장대·뷰티 3)
  PROP_Memo_Strawberry_A: { kind: 'prop', name: '딸기 메모지', size: 's', price: 20, colors: ['핑크'], start: 1 },
  PROP_Cup_Heart_A: { kind: 'prop', name: '하트 라떼컵', size: 's', price: 30, colors: ['크림'], start: 1 },
  PROP_PencilCup_Check_A: { kind: 'prop', name: '체크 연필꽂이', size: 's', price: 30, colors: ['핑크'], start: 1 },
  PROP_StickerSheet_A: { kind: 'prop', name: '스티커 시트', size: 's', price: 40, colors: ['파스텔'] },
  PROP_MaskingTape_A: { kind: 'prop', name: '마스킹테이프 세트', size: 's', price: 40, colors: ['파스텔'] },
  PROP_Keyring_Star_A: { kind: 'prop', name: '별 키링', size: 's', price: 60, colors: ['핑크'] },
  PROP_FlipPhone_A: { kind: 'prop', name: '폴더폰', size: 's', price: 80, colors: ['핑크'] },
  PROP_Perfume_Ribbon_A: { kind: 'prop', name: '리본 향수', size: 's', price: 70, colors: ['핑크'] },
  PROP_Bracelet_Beads_A: { kind: 'prop', name: '비즈 팔찌', size: 's', price: 50, colors: ['파스텔'] },
  PROP_CDPlayer_Mini_A: { kind: 'prop', name: '미니 CD 플레이어', size: 's', price: 120, colors: ['핑크'] },
  PROP_Frame_Photo_A: { kind: 'prop', name: '사진 액자', size: 's', price: 60, colors: ['핑크'] },
  PROP_Hairpin_Butterfly_A: { kind: 'prop', name: '나비 헤어핀', size: 's', price: 40, colors: ['핑크'] },
  PROP_Ribbon_Check_A: { kind: 'prop', name: '체크 리본', size: 's', price: 30, colors: ['갈색'] },
  PROP_Mirror_Desk_A: { kind: 'prop', name: '탁상 거울', size: 's', price: 60, colors: ['크림'] },
  PROP_Plant_Mini_A: { kind: 'prop', name: '미니 화분', size: 's', price: 40, colors: ['연두'] },
  PROP_Snowglobe_A: { kind: 'prop', name: '스노우볼', size: 's', price: 100, colors: ['하늘'] },
  PROP_Bear_Plush_A: { kind: 'prop', name: '곰돌이 인형', size: 'l', price: 90, colors: ['갈색'] },
  PROP_Candle_Heart_A: { kind: 'prop', name: '하트 캔들', size: 's', price: 50, colors: ['핑크'] },
  PROP_LipSet_A: { kind: 'prop', name: '립글로스 세트', size: 's', price: 60, colors: ['핑크'] },
  PROP_JellyJar_A: { kind: 'prop', name: '젤리 통', size: 's', price: 50, colors: ['파스텔'] },
  PROP_Radio_Cassette_A: { kind: 'prop', name: '카세트 라디오', size: 'l', price: 120, colors: ['핑크'] },
  PROP_Notebook_Deco_A: { kind: 'prop', name: '다꾸 노트', size: 's', price: 40, colors: ['연보라'] },
  PROP_Lamp_Desk_A: { kind: 'prop', name: '데스크 램프', size: 'l', price: 90, colors: ['핑크'] },
  PROP_CookieBox_Heart_A: { kind: 'prop', name: '하트 쿠키 상자', size: 's', price: 50, colors: ['크림'] },
  PROP_Cosme_Acrylic_A: { kind: 'prop', name: '아크릴 화장품 수납함', size: 'l', price: 120, colors: ['투명'] },
  PROP_HairIron_A: { kind: 'prop', name: '고데기 세트', size: 's', price: 70, colors: ['핑크'] },
  PROP_Perfume_Collection_A: { kind: 'prop', name: '향수 컬렉션', size: 'l', price: 110, colors: ['파스텔'] },
  // 🖼️ 벽 장식 8
  WALL_Poster_Heart_A: { kind: 'wall', name: '하트 포스터', w: 1, h: 2, price: 60, colors: ['핑크'], start: 1 },
  WALL_Board_Polaroid_A: { kind: 'wall', name: '폴라로이드 보드', w: 2, h: 2, price: 150, colors: ['크림'] },
  WALL_Neon_Heart_A: { kind: 'wall', name: '하트 네온', w: 2, h: 1, price: 200, colors: ['핑크'] },
  WALL_Ribbon_Big_A: { kind: 'wall', name: '큰 리본 장식', w: 2, h: 2, price: 120, colors: ['핑크'] },
  WALL_Stickers_Star_A: { kind: 'wall', name: '별 스티커 벽', w: 2, h: 2, price: 80, colors: ['노랑'] },
  WALL_Clock_Heart_A: { kind: 'wall', name: '하트 벽시계', w: 1, h: 1, price: 90, colors: ['핑크'] },
  WALL_Plant_Hanging_A: { kind: 'wall', name: '걸이 화분', w: 1, h: 2, price: 100, colors: ['연두'] },
  WALL_Keyring_Hook_A: { kind: 'wall', name: '키링 걸이', w: 2, h: 1, price: 120, colors: ['갈색'] },
  // 🧱 바닥 4 · 벽지 4 (기본은 무료)
  FLR_Tile_Pink: { kind: 'floor', name: '분홍 타일', price: 0, start: 1, a: '#ffd1e6', b: '#ffc2dd' },
  FLR_Wood: { kind: 'floor', name: '원목 마루', price: 200, a: '#f1dcc0', b: '#e6cba8' },
  FLR_Check_BW: { kind: 'floor', name: '흑백 체크', price: 250, a: '#ffffff', b: '#3a2a33' },
  FLR_Carpet_Cloud: { kind: 'floor', name: '구름 카펫', price: 300, a: '#f4f8ff', b: '#e6eefc' },
  WP_Pink_Plain: { kind: 'wallpaper', name: '분홍 기본', price: 0, start: 1, a: '#ffe3ef', b: '#ffe3ef' },
  WP_Mint_Stripe: { kind: 'wallpaper', name: '민트 스트라이프', price: 200, a: '#e6f6ec', b: '#cdebd9' },
  WP_Sky_Cloud: { kind: 'wallpaper', name: '하늘 구름', price: 250, a: '#d8ecff', b: '#ffffff', cloud: true },
  WP_Leopard_Point: { kind: 'wallpaper', name: '호피 포인트', price: 300, a: '#f3d3b0', b: '#5a3a2a', leopard: true },
};

// 🏠 2D 방 소품 (관리자팀 그림 public/room2d/props.json · 저장 형식 승인 76691cc 다음, 공유 노트 dev-room2d-save-proposal.md)
// [그림 id, code, 2D 종류, 2D 칸, 이름, 가격, 시작 지급, 맞춤]
//   2D 종류: floor(바닥 가구) · rug(러그) · small(바닥 소품) → 저장 kind 'furniture' / top → 'prop' / wall → 'wall'
//   2D 칸: 바닥 [x칸(오른쪽 아래), z칸(왼쪽 아래)] · 벽 [가로 칸, 세로 줄] / 같은 물건은 3D code 를 그대로 (보유 수 유지)
//   맞춤: surfaceK = 그림 높이 중 윗면 비율(위에 올리기) · scale · shear:false(이미 비스듬히 그린 벽 그림) · overDecor(창문·문 위에도)
//   특수 동작(2팀 propFx.js): sit(앉기) · seats(앉을 자리 수, 기본 1) · fx: 'lava'(빛·색 바뀜, 눌러서 켜기/끄기) | 'sparkle'(눌러서 반짝)
//   · light(따뜻한 빛) · tapFx: 'claw'(뽑기 반짝·결과) | 'bgm'(홈피 배경음악 켜기/끄기) — 📦는 12/7 결정으로 '위에 올리기'만(surfaceK, 바닥 가구만)
// 신상 2차·3차 공개일 (기획 21번 7-1 "2주 뒤" — 1차 12/7 기준). 관리자팀이 날짜만 바꾸면 됨
const OPEN_2 = '2026-12-21T00:00:00+09:00';
const R2D = [
  ['bed_heart', 'FUR_Bed_Heart_A', 'floor', [3, 2], '하트 쿠션 침대', 400, 1, { surfaceK: 0.36 }],
  ['nightstand', 'FUR_Nightstand_A', 'floor', [1, 1], '협탁', 120, 1, { surfaceK: 0.88 }],
  ['vanity_hollywood', 'FUR_Vanity_Hollywood_A', 'floor', [2, 1], '할리우드 화장대 세트', 600, 0, { surfaceK: 0.4 }],
  ['shelf_cube', 'FUR_Shelf_Cube_A', 'floor', [1, 1], '큐브 선반', 250, 0, { surfaceK: 0.97 }],
  ['rack_clothes', 'FUR_Rack_Clothes_A', 'floor', [2, 1], '옷 행거', 300, 0, {}],
  ['mirror_full', 'FUR_Mirror_Full_A', 'floor', [1, 1], '전신 거울', 250, 0, { scale: 0.85 }],
  ['beanbag', 'FUR_Beanbag_A', 'floor', [1, 1], '빈백', 150, 0, { sit: true }],
  ['side_table_cake', 'FUR_Table_Cake_A', 'floor', [1, 1], '케이크 사이드 테이블', 180, 1, { surfaceK: 0.5 }],
  ['plant_monstera', 'FUR_Plant_Monstera_A', 'floor', [1, 1], '몬스테라 화분', 120, 0, { scale: 0.9 }],
  ['rug_heart', 'RUG_Heart_A', 'rug', [2, 2], '하트 러그', 150, 1, {}],
  ['rug_zebra', 'RUG_Zebra_A', 'rug', [2, 2], '지브라 원형 러그', 200, 0, {}],
  ['rug_fur', 'RUG_Fur_A', 'rug', [2, 2], '퍼 원형 러그', 180, 0, {}],
  ['rug_maze', 'RUG_Maze_A', 'rug', [3, 2], '핑크 미로 러그', 220, 0, {}],
  ['neon_heart', 'WALL_Neon_Heart_A', 'wall', [2, 2], '하트 네온', 200, 0, {}],
  ['polaroid_grid', 'WALL_Board_Polaroid_A', 'wall', [2, 2], '폴라로이드 4장', 150, 0, { scale: 0.9 }],
  ['poster_bobo', 'WALL_Poster_Bobo_A', 'wall', [1, 2], '보보 포스터', 60, 1, { scale: 1.8 }],
  ['poster_jelly', 'WALL_Poster_Jelly_A', 'wall', [1, 2], '젤리 포스터', 60, 0, { scale: 1.8 }],
  ['frame_leopard', 'WALL_Frame_Leopard_A', 'wall', [1, 2], '호피 액자', 90, 0, { shear: false, scale: 1.3 }],
  ['neon_star', 'WALL_Neon_Star_A', 'wall', [1, 1], '별 네온', 180, 0, { scale: 1.6 }],
  ['fairy_lights', 'WALL_FairyLights_A', 'wall', [4, 1], '줄전구', 150, 0, { overDecor: true }],
  ['wall_shelf', 'WALL_Shelf_A', 'wall', [2, 1], '벽 선반', 120, 0, { shear: false }],
  ['lamp_pendant', 'WALL_Lamp_Pendant_A', 'wall', [1, 2], '핑크 펜던트 조명', 160, 0, { shear: false, overDecor: true }],
  ['plush_bobo', 'PROP_Bear_Plush_A', 'top', [1, 1], '보보 인형', 90, 1, {}],
  ['straightener', 'PROP_HairIron_A', 'top', [1, 1], '고데기', 70, 0, {}],
  ['lipstick_trio', 'PROP_LipSet_A', 'top', [1, 1], '립스틱 3종', 60, 0, {}],
  ['hand_mirror', 'PROP_Mirror_Desk_A', 'top', [1, 1], '손거울', 60, 0, {}],
  ['perfume_tray', 'PROP_Perfume_Collection_A', 'top', [1, 1], '향수 트레이', 110, 0, {}],
  ['lamp_heart', 'PROP_Lamp_Heart_A', 'top', [1, 1], '하트 스탠드 조명', 90, 1, {}],
  ['brush_cup', 'PROP_BrushCup_A', 'top', [1, 1], '브러시 꽂이', 50, 0, {}],
  ['palette', 'PROP_Palette_A', 'top', [1, 1], '섀도 팔레트', 60, 0, {}],
  ['nail_trio', 'PROP_Nail_Trio_A', 'top', [1, 1], '네일 3종', 50, 0, {}],
  ['jewelry_box', 'PROP_JewelryBox_A', 'top', [1, 1], '보석함', 80, 0, {}],
  ['laptop', 'PROP_Laptop_Pink_A', 'top', [1, 1], '핑크 노트북', 150, 0, {}],
  ['plush_jelly', 'PROP_Jelly_Plush_A', 'top', [1, 1], '젤리 인형', 90, 0, {}],
  ['cushion_heart', 'SMALL_Cushion_Heart_A', 'small', [1, 1], '하트 방석', 60, 0, { sit: true }],
  ['headphones', 'SMALL_Headphones_A', 'small', [1, 1], '헤드폰', 80, 0, {}],
  ['heels', 'SMALL_Heels_A', 'small', [1, 1], '통굽 구두', 90, 0, {}],
  ['bag_leopard', 'SMALL_Bag_Leopard_A', 'small', [1, 1], '호피 핸드백', 100, 0, { scale: 1.05 }],
  ['bag_shopping', 'SMALL_Bag_Shopping_A', 'small', [1, 1], '쇼핑백', 40, 1, { scale: 1.05 }],
  ['lipstick_big', 'SMALL_Lipstick_Big_A', 'small', [1, 1], '대형 립스틱', 70, 0, { scale: 1.2 }],
  ['box_storage', 'SMALL_Box_Storage_A', 'small', [1, 1], '수납 박스', 60, 0, {}],
  // 출시 소품 9개 더 (관리자팀 3168549, 41 → 50) — 같은 물건은 3D code 재사용 (하트 책상·의자는 3D 시작 세트라 이미 가짐)
  ['chair_heart', 'FUR_Chair_Heart_A', 'floor', [1, 1], '하트 의자', 100, 0, { sit: true }],
  ['desk_pink', 'FUR_Desk_Pink_A', 'floor', [2, 1], '핑크 책상', 250, 0, { surfaceK: 0.55 }],
  ['bookshelf_plant', 'FUR_Bookcase_Plant_A', 'floor', [1, 1], '화분 책장', 350, 0, { surfaceK: 0.97 }],
  ['wardrobe_heart', 'FUR_Wardrobe_Heart_A', 'floor', [1, 1], '하트 옷장', 400, 0, {}],
  ['table_cloud', 'FUR_Table_Cloud_A', 'floor', [2, 2], '구름 원탁', 200, 0, { surfaceK: 0.62 }],
  ['bookshelf_cube', 'FUR_Bookshelf_Cube_A', 'floor', [1, 1], '큐브 책장', 260, 0, { surfaceK: 0.97 }],
  ['clock_heart', 'WALL_Clock_Heart_A', 'wall', [1, 1], '하트 벽시계', 90, 0, { scale: 1.4 }],
  ['plant_hanging', 'WALL_Plant_Hanging_A', 'wall', [1, 2], '행잉 화분', 100, 0, { shear: false, scale: 1.3 }],
  ['ribbon_wall', 'WALL_Ribbon_Big_A', 'wall', [1, 2], '큰 리본 벽장식', 120, 0, { scale: 1.5 }],
  // ✨ 신상 갸루 라인 1차 12개 (관리자팀 그림 57e38de · 기획 21번 1번 표 가격) — 상점에서 따로 칸 (newLine)
  ['bed_canopy', 'FUR_Bed_Canopy_A', 'floor', [3, 2], '레이스 캐노피 침대', 1200, 0, { newLine: true, sit: true }],
  ['bed_leopard', 'FUR_Bed_Leopard_A', 'floor', [3, 2], '호피 담요 침대', 900, 0, { newLine: true, sit: true }],
  ['sofa_heart', 'FUR_Sofa_Heart_A', 'floor', [2, 1], '하트 러브 소파', 700, 0, { newLine: true, sit: true, seats: 2 }],
  ['beanbag_fur', 'FUR_Beanbag_Fur_A', 'floor', [1, 1], '퍼 빈백', 300, 0, { newLine: true, sit: true }],
  ['window_curtain', 'WALL_Window_Curtain_A', 'wall', [2, 2], '커튼 창문', 250, 0, { newLine: true, shear: false, scale: 1.3, overDecor: true }],
  ['mirror_heart_wall', 'WALL_Mirror_Heart_A', 'wall', [1, 2], '하트 전신 벽거울', 250, 0, { newLine: true, shear: false, scale: 1.8 }],
  ['sticker_wall', 'WALL_Sticker_Photo_A', 'wall', [2, 2], '스티커 사진 벽', 200, 0, { newLine: true, shear: false, scale: 1.3 }],
  ['deco_phone', 'PROP_DecoPhone_A', 'top', [1, 1], '큐빅 데코폰', 200, 0, { newLine: true, fx: 'sparkle' }],
  ['lava_lamp', 'PROP_LavaLamp_A', 'top', [1, 1], '라바 램프', 220, 0, { newLine: true, fx: 'lava' }],
  ['cake_strawberry', 'PROP_Cake_Strawberry_A', 'top', [1, 1], '딸기 케이크', 170, 0, { newLine: true }],
  ['socks_basket', 'SMALL_Socks_Basket_A', 'small', [1, 1], '루즈삭스 바구니', 170, 0, { newLine: true }],
  ['rug_leopard', 'RUG_Leopard_A', 'rug', [3, 2], '호피 러그', 340, 0, { newLine: true }],
  // ✨ 신상 2차 가구 9 · 3차 벽 5 (관리자팀 그림 496fa2d · 기획 21번 1번 표 가격 · 7-1 '2주 뒤') — openAt 전엔 상점에 안 나옴
  // 특징 표시(기획 표 💡📦👆 — 동작은 2팀 propFx가 fx로 붙임): light 💡 · 📦 = surfaceK 위에 올리기 · tapFx 👆('claw' 뽑기 · 'bgm' 배경음악)
  ['bed_cloud', 'FUR_Bed_Cloud_A', 'floor', [3, 2], '구름 침대', 1000, 0, { newLine: 2, openAt: OPEN_2, sit: true }],
  ['bed_bunk', 'FUR_Bed_Bunk_A', 'floor', [3, 2], '핑크 이층 침대', 1300, 0, { newLine: 2, openAt: OPEN_2, sit: true, seats: 2 }],
  ['stool_vanity', 'FUR_Stool_Vanity_A', 'floor', [1, 1], '화장대 스툴', 180, 0, { newLine: 2, openAt: OPEN_2, sit: true }],
  ['chair_gaming', 'FUR_Chair_Gaming_A', 'floor', [1, 1], '핑크 게이밍 의자', 340, 0, { newLine: 2, openAt: OPEN_2, sit: true }],
  ['showcase_dessert', 'FUR_Showcase_Dessert_A', 'floor', [2, 1], '디저트 쇼케이스', 800, 0, { newLine: 2, openAt: OPEN_2, light: true }],
  ['fridge_retro', 'FUR_Fridge_Retro_A', 'floor', [1, 1], '레트로 미니 냉장고', 700, 0, { newLine: 2, openAt: OPEN_2, surfaceK: 0.66 }],
  ['claw_machine', 'FUR_ClawMachine_A', 'floor', [1, 1], '인형 뽑기 기계', 900, 0, { newLine: 2, openAt: OPEN_2, tapFx: 'claw' }],
  ['arch_flower', 'FUR_Arch_Flower_A', 'floor', [2, 1], '꽃 아치', 700, 0, { newLine: 2, openAt: OPEN_2 }],
  ['turntable', 'FUR_Turntable_A', 'floor', [1, 1], '턴테이블', 340, 0, { newLine: 2, openAt: OPEN_2, tapFx: 'bgm' }],
  ['poster_magazine', 'WALL_Poster_Magazine_A', 'wall', [1, 2], '갸루 잡지 포스터', 170, 0, { newLine: 3, openAt: OPEN_2, shear: false, scale: 1.8 }],
  ['frame_checker', 'WALL_Frame_Checker_A', 'wall', [1, 1], '체커 액자', 170, 0, { newLine: 3, openAt: OPEN_2, shear: false, scale: 1.4 }],
  ['shelf_ribbon', 'WALL_Shelf_Ribbon_A', 'wall', [2, 1], '리본 벽선반', 300, 0, { newLine: 3, openAt: OPEN_2, shear: false, scale: 1.3 }],
  ['clock_heart_gold', 'WALL_Clock_HeartGold_A', 'wall', [1, 1], '하트 벽시계 골드', 200, 0, { newLine: 3, openAt: OPEN_2, shear: false, scale: 1.4 }],
  ['butterfly_wall', 'WALL_Butterfly_Sticker_A', 'wall', [2, 2], '나비 스티커 벽', 200, 0, { newLine: 3, openAt: OPEN_2, shear: false, scale: 1.3 }],
  // ❄️ 13번 W 겨울 인테리어 20 (GPT 12/13, server/tools/winter-props.mjs · 가격 임시) — winter: 겨울 시즌(12/15~1/6)에만 상점에 나옴 (가진 건 언제나 놓음)
  ['xmas_tree_big', 'FUR_XmasTree_Big_A', 'floor', [2, 2], '큰 크리스마스 트리', 600, 0, { newLine: 4, winter: true, light: true, scale: 0.625 }], // 12/16 2팀: 그림이 1칸보다 커서 2×2 (그림 크기는 그대로 = scale 절반)
  ['fireplace', 'FUR_Fireplace_Ribbon_A', 'floor', [2, 1], '리본 벽난로', 900, 0, { newLine: 4, winter: true, light: true }],
  ['kotatsu', 'FUR_Kotatsu_Check_A', 'floor', [2, 2], '체크 코타츠', 700, 0, { newLine: 4, winter: true, sit: true, surfaceK: 0.6 }],
  ['cocoa_cart', 'FUR_CocoaCart_A', 'floor', [2, 1], '핫초코 카트', 650, 0, { newLine: 4, winter: true }],
  ['snowman', 'FUR_Snowman_A', 'floor', [1, 1], '털모자 눈사람', 350, 0, { newLine: 4, winter: true }],
  ['sleigh_chair', 'FUR_Sleigh_Chair_A', 'floor', [2, 1], '루돌프 썰매 의자', 600, 0, { newLine: 4, winter: true, sit: true }],
  ['lamp_star', 'FUR_Lamp_Star_A', 'floor', [1, 1], '별 스탠드 조명', 300, 0, { newLine: 4, winter: true, light: true }],
  ['rug_fur_white', 'RUG_Fur_White_A', 'rug', [3, 2], '흰 퍼 러그', 320, 0, { newLine: 4, winter: true }],
  ['xmas_tree_small', 'PROP_XmasTree_Small_A', 'top', [1, 1], '탁상 크리스마스 트리', 150, 0, { newLine: 4, winter: true }],
  ['snowglobe', 'PROP_Snowglobe_A', 'top', [1, 1], '스노우볼', 100, 0, { newLine: 4, winter: true }],
  ['candle_xmas', 'PROP_Candle_Xmas_A', 'top', [1, 1], '크리스마스 캔들', 80, 0, { newLine: 4, winter: true, light: true }],
  ['gingerbread_house', 'PROP_Gingerbread_House_A', 'top', [1, 1], '진저브레드 하우스', 150, 0, { newLine: 4, winter: true }],
  ['cocoa_mug', 'PROP_Cocoa_Mug_A', 'top', [1, 1], '핫초코 머그', 60, 0, { newLine: 4, winter: true }],
  ['mini_tree', 'PROP_MiniTree_Pot_A', 'top', [1, 1], '미니 트리 화분', 120, 0, { newLine: 4, winter: true }],
  ['gift_pile', 'SMALL_Gift_Pile_A', 'small', [1, 1], '선물 더미', 200, 0, { newLine: 4, winter: true }],
  ['ornament_basket', 'SMALL_Ornament_Basket_A', 'small', [1, 1], '오너먼트 바구니', 120, 0, { newLine: 4, winter: true }],
  ['poinsettia', 'SMALL_Poinsettia_A', 'small', [1, 1], '포인세티아 화분', 120, 0, { newLine: 4, winter: true }],
  ['xmas_stocking', 'WALL_Xmas_Stocking_A', 'wall', [1, 1], '크리스마스 양말', 90, 0, { newLine: 4, winter: true, shear: false, scale: 1.3 }],
  ['wall_neon_merry', 'WALL_Neon_Merry_A', 'wall', [2, 1], 'Merry Xmas 네온', 250, 0, { newLine: 4, winter: true, shear: false, scale: 1.7, light: true }],
  ['wall_winter_frame', 'WALL_Frame_Winter_A', 'wall', [1, 1], '겨울 풍경 액자', 150, 0, { newLine: 4, winter: true, shear: false, scale: 1.4 }],
  // ❄️ 13번 W 수정 4장 (12/13 'Merry Xmas' 글자 뺀 판)
  ['curtain_snow', 'WALL_Curtain_Snow_A', 'wall', [2, 2], '눈꽃 레이스 커튼', 220, 0, { newLine: 4, winter: true, shear: false, scale: 1.3, overDecor: true }],
  ['wall_garland_lights', 'WALL_Garland_Lights_A', 'wall', [2, 1], '전구 가랜드', 180, 0, { newLine: 4, winter: true, shear: false, scale: 1.7, light: true }],
  ['wall_snow_window', 'WALL_Snow_Window_A', 'wall', [2, 2], '눈 스프레이 창문', 250, 0, { newLine: 4, winter: true, shear: false, scale: 1.3, overDecor: true }],
  ['wall_wreath', 'WALL_Wreath_Ribbon_A', 'wall', [1, 1], '리본 리스', 120, 0, { newLine: 4, winter: true, shear: false, scale: 1.3 }],
  // 🖤 46번 갸루 크리스마스 소품 6 (관리자팀 그림 a28f205 · server/tools/xmas-props-46.mjs · 가격 = 기획 46 2-3) — gyaruXmas: 12/20~2/28 팬시숍 (가진 건 언제나 놓음) · 트리·선물 더미는 뒷모습 있음
  ['xmas_black_tree', 'FUR_XmasTree_Black_A', 'floor', [2, 2], '블랙 갸루 트리', 650, 0, { newLine: 4, gyaruXmas: true, light: true, scale: 0.625 }],
  ['xmas_gift_pile', 'SMALL_Gift_Pile_Leopard_A', 'small', [1, 1], '호피 선물 상자 더미', 250, 0, { newLine: 4, gyaruXmas: true }],
  ['xmas_neon_sign', 'WALL_Neon_MerryGyaru_A', 'wall', [2, 1], "'MERRY GYARU' 네온", 400, 0, { newLine: 4, gyaruXmas: true, shear: false, scale: 1.7, light: true }],
  ['xmas_silver_wreath', 'WALL_Wreath_Silver_A', 'wall', [1, 1], '실버 리스', 200, 0, { newLine: 4, gyaruXmas: true, shear: false, scale: 1.3 }],
  ['xmas_disco_ornament', 'PROP_Disco_Ornament_A', 'top', [1, 1], '미러볼 오너먼트', 120, 0, { newLine: 4, gyaruXmas: true }],
  ['xmas_santa_boot', 'PROP_Santa_Boot_A', 'top', [1, 1], '산타 부츠 화분', 150, 0, { newLine: 4, gyaruXmas: true }],
  // 🎁 테마 보너스 소품 (기획 30번 2·5번 표) — theme: 테마 id. 가격 0 · isOpen false (찜·추천에 안 나옴), 팬시숍엔 '🎁 ○○ 테마를 사면 받아요'로만 보임 (제작자 12/14)
  //   제작자 12/14 규칙: 고급 테마 = 4~5개 · 코인 테마 = 기본 0개 (주더라도 1~2개)
  ['neon_bed_leopard', 'FUR_Neon_Bed_Leopard_A', 'floor', [3, 2], '네온 호피 침대', 0, 0, { theme: 'neon_gyaru', sit: true }],
  ['neon_vanity', 'FUR_Neon_Vanity_A', 'floor', [2, 1], '네온 조명 화장대', 0, 0, { theme: 'neon_gyaru', surfaceK: 0.42, light: true }],
  ['neon_rack', 'FUR_Neon_Rack_A', 'floor', [2, 1], '네온 옷걸이 행거', 0, 0, { theme: 'neon_gyaru' }],
  ['neon_stool_fur', 'FUR_Neon_Stool_Fur_A', 'floor', [1, 1], '네온 퍼 스툴', 0, 0, { theme: 'neon_gyaru', sit: true }],
  ['neon_table_acrylic', 'FUR_Neon_Table_Acrylic_A', 'floor', [2, 1], '네온 아크릴 테이블', 0, 0, { theme: 'neon_gyaru', surfaceK: 0.55 }],
  // 🖤 블랙 갸루 (관리자팀 Higgsfield, 제작자 확정 12/14)
  ['bg_bed_leopard', 'FUR_BG_Bed_Leopard_A', 'floor', [3, 2], '블랙 호피 침대', 0, 0, { theme: 'black_gyaru', sit: true }],
  ['bg_vanity_black', 'FUR_BG_Vanity_Black_A', 'floor', [2, 1], '블랙 조명 화장대', 0, 0, { theme: 'black_gyaru', surfaceK: 0.42, light: true }],
  ['bg_rack_black', 'FUR_BG_Rack_Black_A', 'floor', [2, 1], '블랙 옷걸이 행거', 0, 0, { theme: 'black_gyaru' }],
  ['bg_stool_velvet', 'FUR_BG_Stool_Velvet_A', 'floor', [1, 1], '블랙 벨벳 스툴', 0, 0, { theme: 'black_gyaru', sit: true }],
  ['bg_table_lacquer', 'FUR_BG_Table_Lacquer_A', 'floor', [2, 1], '블랙 유광 테이블', 0, 0, { theme: 'black_gyaru', surfaceK: 0.55 }],
  // 🤍 화이트 크리스마스 (관리자팀 Higgsfield, 제작자 확정 12/14)
  ['wx_bed_ivory', 'FUR_WX_Bed_Ivory_A', 'floor', [3, 2], '아이보리 골드 침대', 0, 0, { theme: 'white_xmas', sit: true }],
  ['wx_tree_white', 'FUR_WX_Tree_White_A', 'floor', [2, 2], '화이트 트리와 선물', 0, 0, { theme: 'white_xmas', scale: 0.9, light: true }],
  ['wx_vanity_gold', 'FUR_WX_Vanity_Gold_A', 'floor', [2, 1], '골드 화장대', 0, 0, { theme: 'white_xmas', surfaceK: 0.45 }],
  ['wx_ottoman_fur', 'FUR_WX_Ottoman_Fur_A', 'floor', [1, 1], '화이트 퍼 스툴', 0, 0, { theme: 'white_xmas', sit: true }],
  ['wx_fireplace', 'FUR_WX_Fireplace_A', 'floor', [2, 1], '화이트 벽난로', 0, 0, { theme: 'white_xmas', light: true }],
  // 💎 루비 소품 (기획 50 · 1팀 그림 f84ec6d · 서버 schema-70 C) ruby_shop 'room:FUR_Vanity_Tri_A' 💎25 제안, 적용 전)
  //   ruby = 루비 값(코인으로 안 팖, 가격 0) — 제작자 💎25 확정 12/23 → 숨김 풂. 📱 iOS(RUBY_SHOWN=false)는 상점·찜·놓아 보기에서 뺌 (fancyShop · main)
  //   뒷모습 그림이 없어 앞·뒤집기 2방향만 (room2d canBack 이 back 그림 없으면 막음) · 진열할 땐 iOS(RUBY_SHOWN=false)에서 빼기
  ['vanity_tri', 'FUR_Vanity_Tri_A', 'floor', [2, 1], '라인스톤 3면 거울 화장대', 0, 0, { ruby: 25, surfaceK: 0.45, light: true, newUntil: '2027-01-23' }],
];
// 신상 공개일이 지났는지 (openAt 없으면 늘 공개) — 상점·꾸미기 '살 수 있는 것' 목록에서 씀. 이미 가진 건 언제든 놓을 수 있음
// ❄️ 겨울 시즌 (winter.js WINTER 와 같은 날짜 — three 를 안 부르려고 여기 따로): 12/15 ~ 1/6, 테스트 주소 ?winter=1 / ?winter=0
export function inWinter(now = Date.now()) {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('winter') : null;
  if (q === '1' || q === '0') return q === '1';
  const d = new Date(now), md = (d.getMonth() + 1) * 100 + d.getDate();
  return md >= 1215 || md <= 106;
}
// theme = 고급 테마 보너스 소품 · hidden = 아직 숨김(제작자 확인 전) → 상점·위시 목록엔 안 나옴 (가진 사람은 소품함에서 놓을 수 있음)
// 🆕 새 상품 딱지 (관리자팀 12/23: 1팀 꾸미기샵처럼 [신상] 탭 + 종류 탭 맨 앞 + NEW, newUntil 날짜까지 — 그날 포함)
export const isNewRoom = (d, now = new Date()) => !!d?.newUntil && now.toISOString().slice(0, 10) <= d.newUntil;
export const isOpen = (d, now = Date.now()) => !d?.theme && !d?.hidden && (!d?.openAt || now >= Date.parse(d.openAt)) && (!d?.winter || inWinter(now)) && (!d?.gyaruXmas || isGyaruXmas(new Date(now))); // 🖤 갸루 크리스마스 소품 12/20~2/28
const KIND3D = { floor: 'furniture', rug: 'furniture', small: 'furniture', top: 'prop', wall: 'wall' };
export const ART2CODE = {};
for (const [art, code, kind2d, size2d, name, price, start, fit] of R2D) {
  ART2CODE[art] = code;
  const cur = ROOM_ITEMS[code];
  const f2d = { art, kind2d, size2d, ...fit };
  if (cur) {
    // 같은 물건(3D code 재사용): 가격·이름은 그대로, 시작 지급은 2D 시작 세트면 1 보장
    Object.assign(cur, f2d);
    if (start) cur.start = Math.max(cur.start || 0, start);
  } else {
    const base = { kind: KIND3D[kind2d], name, price, colors: [], ...f2d };
    if (start) base.start = start;
    if (kind2d === 'wall') Object.assign(base, { w: size2d[0], h: size2d[1] });
    else if (kind2d === 'top') base.size = 's';
    else Object.assign(base, { w: size2d[0], d: size2d[1], slots: 0, rug: kind2d === 'rug' || undefined, small: kind2d === 'small' || undefined });
    ROOM_ITEMS[code] = base;
  }
}
// 2D 방 처음 배치 (저장 형식 v:2) — 침대 + 러그만 (13번 6장 '작은 기본 방'). 나머지 시작 지급은 🎁 선물 3개로 받아 직접 놓음
export function startLayout2D() {
  return {
    v: 2, floor: 'FLR_Tile_Pink', wallpaper: 'WP_Pink_Plain',
    items: [
      { uid: 1, id: 'RUG_Heart_A', kind: 'furniture', x: 3, z: 4, rot: 0, flip: false },
      { uid: 2, id: 'FUR_Bed_Heart_A', kind: 'furniture', x: 0, z: 0, rot: 0, flip: false },
    ],
  };
}

export const DEFAULT_FLOOR = 'FLR_Tile_Pink';
export const DEFAULT_WALLPAPER = 'WP_Pink_Plain';

// 시작 지급 세트가 놓인 처음 방 (메모지는 소품함에 — 튜토리얼에서 직접 놓기)
// uid: 1 침대 · 2 협탁 · 3 책상 · 4 의자 · 5 러그 · 6 라떼컵 · 7 연필꽂이 · 8 포스터
export function startLayout() {
  return {
    floor: DEFAULT_FLOOR,
    wallpaper: DEFAULT_WALLPAPER,
    items: [
      { uid: 1, id: 'FUR_Bed_Heart_A', kind: 'furniture', x: 0, z: 0, rot: 0 },
      { uid: 2, id: 'FUR_Nightstand_A', kind: 'furniture', x: 2, z: 0, rot: 0 },
      { uid: 3, id: 'FUR_Desk_Pink_A', kind: 'furniture', x: 4, z: 0, rot: 0 },
      { uid: 4, id: 'FUR_Chair_Heart_A', kind: 'furniture', x: 4, z: 1, rot: 2 },
      { uid: 5, id: 'FUR_Rug_Ribbon_A', kind: 'furniture', x: 3, z: 3, rot: 0 },
      { uid: 6, id: 'PROP_Cup_Heart_A', kind: 'prop', on: 3, slot: 2 },
      { uid: 7, id: 'PROP_PencilCup_Check_A', kind: 'prop', on: 3, slot: 0 },
      { uid: 8, id: 'WALL_Poster_Heart_A', kind: 'wall', wall: 'back', u: 6, v: 1 },
    ],
  };
}
// 처음 가진 개수 (start 필드)
export function startOwned() {
  return Object.fromEntries(Object.entries(ROOM_ITEMS).filter(([, it]) => it.start).map(([id, it]) => [id, it.start]));
}
