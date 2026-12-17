// 🎨 방 테마 목록 (기획 21번 3장 · 12/6 제작자 결정 안 1) — 화면(themeShop.js·homeNet THEMES)과 가격표(server/gen-catalog.mjs)가 같이 씀
// tier: free = 무료 · coin = 게임 코인 2,000 · premium = 고급 테마(💎49 / 💰20,000 + 보너스 소품 5개, 기획 30번) · season = 시즌 주제상·출석판 보상(받은 테마) · hidden = 숨김 · soon = 곧 나와요
// 테마 = 홈피 스킨 색 + 방 벽지·바닥 그림. 새 4종·고급 테마는 그림이 아직 없어서 ⚠️ 임시: 색(--hp-*) + 리본 핑크 빈 방 그림에 filter 를 입혀 배경만 (room2d.setThemeTint)
//   → 그림이 오면 public/room2d 의 themes 에 같은 id 로 넣으면 room2d.setTheme 이 그 그림을 씀 (필터는 그림 있는 테마엔 안 걸리게 art: true 로)
export const THEME_PRICE = 2000;
// 💎 고급 테마 (기획 30번 · 13번 3-2): 💎49 또는 💰20,000 (12/18 💎20 → 💎49) — 사면 테마 + 보너스 소품 5개(bonus, 서버 eco_buy_theme 이 같은 거래 안에 지급)
//   demo = 상점 카드 사진 3장 [데모(소품 다 놓은 방) · 빈 방 · 보너스 소품 5개] (public/room2d/demo/) — 소품·사진이 다 있어야 구매 버튼이 열림
export const PREMIUM_PRICE = 20000;
export const PREMIUM_RUBY = 49; // 제작자 확정 12/14·12/18: 고급 테마 💎49 / 💰20,000 (기획 47번 7-1 · 💎1 = 100원 = 💰1,000)
const demo = (id) => [`/room2d/demo/demo-${id}.webp`, `/room2d/demo/room-${id}.webp`, `/room2d/demo/props-${id}.webp`];

export const THEME_LIST = [
  { id: 'ribbon_pink', name: '리본 핑크', emoji: '🎀', tier: 'free', art: true, colors: ['#ff4fa0', '#fff8fb', '#ffd1e6', '#3a2a33'] },
  { id: 'y2k_glitter', name: 'Y2K 반짝이', emoji: '💿', tier: 'free', art: true, colors: ['#6aa8ff', '#f2f8ff', '#c9e2ff', '#2a3550'] },
  // 🎄 기획 30번: 초록 필터라 고급 → 무료 (1/6 시즌이 끝나면 무료 탭 맨 뒤 — themeShop 이 정렬)
  { id: 'xmas_gyaru', name: '크리스마스 갸루', emoji: '🎄', tier: 'free', colors: ['#e23b4b', '#f6fff7', '#c8ecd0', '#1d3a26'], filter: 'saturate(1.2) hue-rotate(95deg) brightness(0.95)', desc: '레드·그린 벽지', seasonEnd: '01-06' }, // 12/15 제작자: 무료 테마는 색·벽지만 (눈 내림·광장 트리는 테마가 아니라 겨울 시즌 기능 — 설정에서 끔)
  { id: 'summer_tan', art: true, name: '썸머 태닝', emoji: '🌺', tier: 'coin', price: THEME_PRICE, colors: ['#ff8a3d', '#fff4e6', '#ffd2a8', '#5a3218'], filter: 'sepia(0.35) saturate(1.35) hue-rotate(-12deg)' },
  { id: 'cherry_retro', art: true, name: '체리 레트로', emoji: '🍒', tier: 'coin', price: THEME_PRICE, colors: ['#e0243b', '#fff3f1', '#ffc1c7', '#4a1620'], filter: 'saturate(1.45) hue-rotate(-18deg) contrast(1.05)' },
  { id: 'pastel_dream', art: true, name: '파스텔 드림', emoji: '🦄', tier: 'coin', price: THEME_PRICE, colors: ['#b58cff', '#fbf7ff', '#e3d4ff', '#3d2d5c'], filter: 'saturate(0.7) brightness(1.08) hue-rotate(35deg)' },
  { id: 'starry_night', art: true, name: '별밤', emoji: '🌙', tier: 'coin', price: THEME_PRICE, colors: ['#ffd54a', '#1c1f3a', '#2f3566', '#eef0ff'], filter: 'brightness(0.62) saturate(1.2) hue-rotate(200deg)' },
  // 💎 고급 3종 (기획 30번) — 블랙 갸루는 무료 → 고급 (예전부터 쓰던 사람은 서버 legacy_free 로 계속)
  { id: 'black_gyaru', name: '블랙 갸루', emoji: '🖤', tier: 'premium', art: true, price: PREMIUM_PRICE, ruby: PREMIUM_RUBY, colors: ['#ff2d8a', '#1f1a22', '#3a2a33', '#ffe6f2'], desc: '호피 벽 · 블랙 유광 가구',
    bonus: ['FUR_BG_Bed_Leopard_A', 'FUR_BG_Vanity_Black_A', 'FUR_BG_Rack_Black_A', 'FUR_BG_Stool_Velvet_A', 'FUR_BG_Table_Lacquer_A'], demo: demo('black_gyaru') },
  { id: 'white_xmas', name: '화이트 크리스마스', emoji: '🤍', tier: 'premium', art: true, price: PREMIUM_PRICE, ruby: PREMIUM_RUBY, colors: ['#c9a227', '#fffdf8', '#f3ead6', '#4a3a20'], desc: '화이트 퍼 · 골드 벽난로',
    bonus: ['FUR_WX_Bed_Ivory_A', 'FUR_WX_Tree_White_A', 'FUR_WX_Vanity_Gold_A', 'FUR_WX_Ottoman_Fur_A', 'FUR_WX_Fireplace_A'], demo: demo('white_xmas') },
  { id: 'neon_gyaru', name: '네온 갸루', emoji: '💗', tier: 'premium', art: true, price: PREMIUM_PRICE, ruby: PREMIUM_RUBY, colors: ['#ff2fb3', '#1a0f1f', '#4a1f4a', '#ffe6f6'], desc: '네온 사인 · 호피 침대',
    bonus: ['FUR_Neon_Bed_Leopard_A', 'FUR_Neon_Vanity_A', 'FUR_Neon_Rack_A', 'FUR_Neon_Stool_Fur_A', 'FUR_Neon_Table_Acrylic_A'], demo: demo('neon_gyaru') },
  // 🪩 그림이 없어 숨김 (hidden — 상점·홈피 줄에 안 나옴, 지우지 않음). DJ 부스 그림이 생기면 다시 열어요
  { id: 'neon_club', hidden: true, name: '네온 클럽', emoji: '🪩', tier: 'premium', colors: ['#39ffe0', '#120c1f', '#3a1f5c', '#f4eaff'], filter: 'brightness(0.55) saturate(1.8) hue-rotate(250deg) contrast(1.2)', desc: '반짝이는 네온 · DJ 부스' },
  // 🌸 코인 2,000 (기획 30번) — 12/14 방 그림(8·10·12칸) 와서 판매 시작. 보너스 소품 없음 (제작자 12/14: 코인 테마는 기본 0개)
  { id: 'cherry_blossom', art: true, price: THEME_PRICE, name: '벚꽃 갸루', emoji: '🌸', tier: 'coin', colors: ['#ff6fae', '#1f1a22', '#3a2a33', '#ffe6f2'], filter: 'saturate(0.85) brightness(1.06) hue-rotate(-8deg)', desc: '블랙 벽 · 네온 벚꽃' },
  { id: 'gold_ribbon', name: '골드 리본', emoji: '🏆', tier: 'season', colors: ['#d4a017', '#fffaf0', '#f3e2a8', '#4a3a10'], filter: 'sepia(0.55) saturate(1.5) brightness(1.04)', desc: '시즌 주제상 한정' },
];
export const themeOf = (id) => THEME_LIST.find((t) => t.id === id) || THEME_LIST[0];
export const FREE_THEMES = THEME_LIST.filter((t) => t.tier === 'free').map((t) => t.id);
