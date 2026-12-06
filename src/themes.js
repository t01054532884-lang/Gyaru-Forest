// 🎨 방 테마 목록 (기획 21번 3장 · 12/6 제작자 결정 안 1) — 화면(themeShop.js·homeNet THEMES)과 가격표(server/gen-catalog.mjs)가 같이 씀
// tier: free = 기본 3종 무료 · coin = 게임 코인 2,000 · premium = 고급 테마(현금, 앱 단계 — 지금은 미리보기·찜만) · season = 시즌 주제상·출석판 보상(받은 테마)
// 테마 = 홈피 스킨 색 + 방 벽지·바닥 그림. 새 4종·고급 테마는 그림이 아직 없어서 ⚠️ 임시: 색(--hp-*) + 리본 핑크 빈 방 그림에 filter 를 입혀 배경만 (room2d.setThemeTint)
//   → 그림이 오면 public/room2d 의 themes 에 같은 id 로 넣으면 room2d.setTheme 이 그 그림을 씀 (필터는 그림 있는 테마엔 안 걸리게 art: true 로)
export const THEME_PRICE = 2000;

export const THEME_LIST = [
  { id: 'ribbon_pink', name: '리본 핑크', emoji: '🎀', tier: 'free', art: true, colors: ['#ff4fa0', '#fff8fb', '#ffd1e6', '#3a2a33'] },
  { id: 'black_gyaru', name: '블랙 갸루', emoji: '🖤', tier: 'free', art: true, colors: ['#ff2d8a', '#1f1a22', '#3a2a33', '#ffe6f2'] },
  { id: 'y2k_glitter', name: 'Y2K 반짝이', emoji: '💿', tier: 'free', art: true, colors: ['#6aa8ff', '#f2f8ff', '#c9e2ff', '#2a3550'] },
  { id: 'summer_tan', art: true, name: '썸머 태닝', emoji: '🌺', tier: 'coin', price: THEME_PRICE, colors: ['#ff8a3d', '#fff4e6', '#ffd2a8', '#5a3218'], filter: 'sepia(0.35) saturate(1.35) hue-rotate(-12deg)' },
  { id: 'cherry_retro', art: true, name: '체리 레트로', emoji: '🍒', tier: 'coin', price: THEME_PRICE, colors: ['#e0243b', '#fff3f1', '#ffc1c7', '#4a1620'], filter: 'saturate(1.45) hue-rotate(-18deg) contrast(1.05)' },
  { id: 'pastel_dream', art: true, name: '파스텔 드림', emoji: '🦄', tier: 'coin', price: THEME_PRICE, colors: ['#b58cff', '#fbf7ff', '#e3d4ff', '#3d2d5c'], filter: 'saturate(0.7) brightness(1.08) hue-rotate(35deg)' },
  { id: 'starry_night', art: true, name: '별밤', emoji: '🌙', tier: 'coin', price: THEME_PRICE, colors: ['#ffd54a', '#1c1f3a', '#2f3566', '#eef0ff'], filter: 'brightness(0.62) saturate(1.2) hue-rotate(200deg)' },
  { id: 'neon_club', name: '네온 클럽', emoji: '🪩', tier: 'premium', colors: ['#39ffe0', '#120c1f', '#3a1f5c', '#f4eaff'], filter: 'brightness(0.55) saturate(1.8) hue-rotate(250deg) contrast(1.2)', desc: '반짝이는 네온 · DJ 부스' },
  { id: 'cherry_blossom', name: '벚꽃 갸루', emoji: '🌸', tier: 'premium', colors: ['#ff7fae', '#fff5f8', '#ffd6e5', '#4a2433'], filter: 'saturate(0.85) brightness(1.06) hue-rotate(-8deg)', desc: '꽃잎 날림 · 벚꽃 침대' },
  { id: 'xmas_gyaru', name: '크리스마스 갸루', emoji: '🎄', tier: 'premium', colors: ['#e23b4b', '#f6fff7', '#c8ecd0', '#1d3a26'], filter: 'saturate(1.2) hue-rotate(95deg) brightness(0.95)', desc: '눈 내림 · 트리' },
  { id: 'gold_ribbon', name: '골드 리본', emoji: '🏆', tier: 'season', colors: ['#d4a017', '#fffaf0', '#f3e2a8', '#4a3a10'], filter: 'sepia(0.55) saturate(1.5) brightness(1.04)', desc: '시즌 주제상 한정' },
];
export const themeOf = (id) => THEME_LIST.find((t) => t.id === id) || THEME_LIST[0];
export const FREE_THEMES = THEME_LIST.filter((t) => t.tier === 'free').map((t) => t.id);
