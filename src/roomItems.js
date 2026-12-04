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
