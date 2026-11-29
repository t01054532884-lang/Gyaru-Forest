// 맵 확장으로 늘어난 아이템 (과일·광물·바베큐).
// 숫자는 기획팀 docs/plan/04-새-맵-경제.md 값 (2026-11-30 제작자 확정) — 바뀌면 여기만 고치면 된다.

// 농장 과일나무: 묘목을 사서 심고 START_DAYS일 뒤부터 매일 1개 (나무에 최대 FRUIT_MAX개까지 쌓임)
export const FRUITS = {
  apple: { name: '사과', emoji: '🍎', sell: 30, sapling: 250, color: '#ff4d4d', leaf: '#6cc957' },
  peach: { name: '복숭아', emoji: '🍑', sell: 40, sapling: 300, color: '#ffb38a', leaf: '#8fd694' },
};
export const FRUIT_START_DAYS = 5;
export const FRUIT_MAX = 3; // (개발 임시) 며칠 안 와도 3개까지는 모아 둠

// 농장 밭: 처음 12칸 무료 → +12칸 500 → +12칸 1,200
export const FIELD_COLS = 6, FIELD_ROWS = 6, FIELD_FREE_ROWS = 2;
export const FIELD_EXPAND = [500, 1200]; // 2줄(12칸)씩

// 광산 광물·원석: hp = 곡괭이질 횟수, w = 바위가 그 광물일 확률 가중치
//   sell = NPC 매입가 (광산 수레·상인이 사 주는 값). null이면 팔 수 없음
//   gem = 원석 (나중에 갸루 액세서리 재료로 씀 — 기획팀 값 나오면 sell만 고치면 됨)
// (기획은 1~10층으로 나뉘지만 층 시스템 전까지는 한 층에 섞어서 나옴)
export const ORES = {
  ore_stone: { name: '돌', emoji: '🪨', sell: 2, hp: 1, w: 40, color: '#bdb6c9' },
  ore_copper: { name: '구리 광석', emoji: '🥉', sell: 10, hp: 2, w: 24, color: '#e08a4a' },
  ore_silver: { name: '은 광석', emoji: '🥈', sell: 20, hp: 3, w: 12, color: '#e8eef8' },
  ore_gold: { name: '금 광석', emoji: '🥇', sell: 35, hp: 4, w: 7, color: '#ffd54a' },
  ore_pink: { name: '분홍 수정', emoji: '💗', sell: 30, hp: 3, w: 8, color: '#ff8fd8', glow: true, gem: true },
  ore_cubic: { name: '하늘 큐빅', emoji: '💎', sell: 50, hp: 4, w: 6, color: '#8fe8ff', glow: true, gem: true },
  ore_ruby: { name: '루비', emoji: '❤️', sell: 120, hp: 5, w: 3, color: '#ff2d55', glow: true, gem: true },
};

// 힐링캠프 바베큐: 가방 속 작물·과일 → 구운 요리 (기력 시스템 전까지는 먹으면 하트만)
// 기획 9종(마시멜로·소시지·감자·옥수수·생선…)은 재료가 생기면 추가
export const GRILL = {
  strawberry: { name: '딸기 구이', emoji: '🍓' },
  carrot: { name: '구운 당근', emoji: '🥕' },
  apple: { name: '구운 사과', emoji: '🍎' },
  peach: { name: '구운 복숭아', emoji: '🍑' },
  potato: { name: '감자 버터구이', emoji: '🥔' },
  corn: { name: '옥수수 구이', emoji: '🌽' },
};
export const GRILL_SEC = 15; // 실제 15초 굽기
export const BURN_SEC = 12; // 다 구운 뒤 이만큼 더 두면 탐

// 💗 기력 (제작자 확정, 기획 04 1번). 체력(HP)은 없음. 밭일은 기력 안 씀.
export const ENERGY = {
  max: 100,
  mine: 2, // 곡괭이질 1번
  // 잠든 시각(게임 분)별 아침 회복량: 22시 전 +70 · 22~24시 +60 · 24~02시 +45 · 쓰러짐 +30
  sleep: [[22 * 60, 70], [24 * 60, 60], [26 * 60 + 1, 45]],
  passOut: 30,
  morningMin: 40, // 아침 기력이 이보다 낮으면 여기까지 올려 줌
  restPer10Min: 2, // 캠프 의자에 앉아 쉬면 게임 10분에 +2
};
// 날것으로 먹을 수 있는 것 (튤립은 못 먹음)
export const FOOD = { carrot: 5, strawberry: 10, apple: 12, peach: 15, paprika: 8 }; // 감자·옥수수는 구워야 먹음
// 바베큐 회복량 (기획팀 임시 메뉴 값), 탄 음식은 +5
export const GRILL_ENERGY = { carrot: 12, strawberry: 18, apple: 22, peach: 25, potato: 20, corn: 25 };
export const BURNT_ENERGY = 5;

// 🐔 닭장 (기획 04 2번, 제작자 확정): 닭 300, 최대 4마리, 매일 달걀 1개, 그날 쓰다듬으면 가끔 큰 달걀
export const EGGS = {
  egg: { name: '달걀', emoji: '🥚', sell: 25, color: '#fff6ea' },
  egg_big: { name: '큰 달걀', emoji: '🥚', sell: 40, color: '#ffe9c2' },
};
export const CHICKEN = { price: 300, max: 4, bigChance: 0.4, names: ['꼬꼬', '삐약', '몽글', '뽀송'] };
GRILL.egg = { name: '달걀 구이', emoji: '🍳' };
GRILL.egg_big = { name: '큰 달걀 구이', emoji: '🍳' };
GRILL_ENERGY.egg = 15;
GRILL_ENERGY.egg_big = 15;

// ── 🏕️ 힐링캠프 (기획 04 4번) ───────────────────────────
// 🎣 낚시: 던지기 기력 1, 찌가 흔들릴 때 당기기. w = 확률(%)
export const FISH = {
  fish_minnow: { name: '피라미', emoji: '🐟', sell: 15, w: 45, color: '#c9d6e0' },
  fish_carp: { name: '붕어', emoji: '🐟', sell: 25, w: 30, color: '#d9b36a' },
  fish_trout: { name: '무지개송어', emoji: '🐠', sell: 45, w: 15, color: '#ff9ec4', rare: true },
  fish_gold: { name: '황금 금붕어', emoji: '🐡', sell: 80, w: 3, color: '#ffd54a', rare: true },
  can: { name: '빈 깡통', emoji: '🥫', sell: 1, w: 7, color: '#b0b0c0' },
};
export const FISHING = { energy: 1, waitMin: 4, waitMax: 11, window: 1.3 }; // 초
// 소라 매점에서 파는 바베큐 재료 (날것으로도 먹을 수 있음)
export const CAMP_SHOP = {
  marshmallow: { name: '마시멜로', emoji: '🍡', price: 10, color: '#fff6f0' },
  sausage: { name: '소시지', emoji: '🌭', price: 20, color: '#c9603f' },
};
FOOD.marshmallow = 3;
// 별보기 (21시 이후 언덕에서 별똥별 누르기)
export const STAR = { name: '별조각', emoji: '⭐', fromHour: 21, everyMin: 7, everyMax: 14, show: 2.4 };
// 생선 아무거나 1개 = 재료 'fish'
export const FISH_IDS = Object.keys(FISH).filter((id) => id !== 'can');

// 🔥 바베큐 레시피: need = 재료와 개수. 기력은 💗 회복량(full = 가득), buff = 그날 하루 특별 효과 (하루 1개, 새로 먹으면 바뀜)
export const RECIPES = {
  marsh: { name: '마시멜로 구이', emoji: '🍡', need: { marshmallow: 1 }, energy: 10 },
  sausage: { name: '소시지 구이', emoji: '🌭', need: { sausage: 1 }, energy: 20 },
  egg: { name: '달걀 구이', emoji: '🍳', need: { egg: 1 }, energy: 15 },
  egg_big: { name: '큰 달걀 구이', emoji: '🍳', need: { egg_big: 1 }, energy: 15 },
  potato: { name: '감자 버터구이', emoji: '🥔', need: { potato: 1 }, energy: 20 },
  corn: { name: '옥수수 구이', emoji: '🌽', need: { corn: 1 }, energy: 25 },
  fish: { name: '생선 구이', emoji: '🐟', need: { fish: 1 }, energy: 30 },
  smore: { name: '딸기 스모어', emoji: '🍓', need: { strawberry: 1, marshmallow: 1 }, energy: 35, buff: 'sweet' },
  skewer: { name: '채소 꼬치', emoji: '🌈', need: { paprika: 1, potato: 1, carrot: 1 }, energy: 60, buff: 'sparkle' },
  platter: { name: '바베큐 플래터', emoji: '👑', need: { fish: 1, sausage: 1, corn: 1, paprika: 1 }, energy: 'full', buff: 'master' },
  // 정식 재료 전 임시 메뉴 (기획팀: 남겨도 됨)
  carrot: { name: '당근 구이', emoji: '🥕', need: { carrot: 1 }, energy: 12 },
  strawberry: { name: '딸기 구이', emoji: '🍓', need: { strawberry: 1 }, energy: 18 },
  apple: { name: '구운 사과', emoji: '🍎', need: { apple: 1 }, energy: 22 },
  peach: { name: '구운 복숭아', emoji: '🍑', need: { peach: 1 }, energy: 25 },
};
export const BUFFS = {
  sweet: { name: '달달', icon: '🍬', desc: '낚시 희귀 물고기 확률 ×1.5' },
  sparkle: { name: '반짝 컨디션', icon: '✨', desc: '광산 원석 나올 확률 ×1.5' },
  master: { name: '캠프 마스터', icon: '👑', desc: '걷기 속도 +15%' },
};
// 재료 하나짜리 요리 안내 (가방 정보용)
for (const r of Object.values(RECIPES)) {
  const ks = Object.keys(r.need);
  if (ks.length === 1 && ks[0] !== 'fish') { GRILL[ks[0]] = { name: r.name, emoji: r.emoji }; GRILL_ENERGY[ks[0]] = r.energy; }
}

// ⛏️ 곡괭이 업그레이드 (기획 04 3번, 제작자 확정): 단계마다 곡괭이질 1번 줄어듦 (최소 1번)
export const PICKS = [
  { name: '기본 곡괭이', color: '#c8cfe0' },
  { name: '구리 곡괭이', color: '#e08a4a', need: { ore_copper: 15 }, fee: 300 },
  { name: '은 곡괭이', color: '#f4f8ff', need: { ore_silver: 15 }, fee: 800 },
];
// 💅 미나 데코 공방 (기획 04 3번): 광산 원석으로만 만드는 소품. 공방비는 확정값, sellBack(미나 매입가)은 임시값(150~700, 기획팀 값 대기)
// 그림은 아직 임시 모양 (Higgsfield 승인 후 교체)
export const CRAFTS = {
  gem_earring: { need: { ore_pink: 3, ore_silver: 2 }, fee: 150, sellBack: 250 },
  gem_nail: { need: { ore_cubic: 2, ore_pink: 2 }, fee: 200, sellBack: 350 },
  gem_strap: { need: { ore_cubic: 1, ore_copper: 5 }, fee: 120, sellBack: 150 },
  ruby_tiara: { need: { ore_ruby: 2, ore_gold: 5 }, fee: 600, sellBack: 700 },
};
