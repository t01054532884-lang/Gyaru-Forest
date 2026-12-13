// 아이템 데이터 (힐링캠프 바베큐·낚시·별조각 + 예전 재료 이름). 농장·광산·공방은 기획 13번대로 지움
// 숫자는 기획팀 docs/plan/04-새-맵-경제.md 값 (2026-11-30 제작자 확정) — 바뀌면 여기만 고치면 된다.

// 예전 섬 버전 작물·과일·달걀 — 밭·과일나무·닭장은 기획 13번대로 지움. 이름·색은 캠프 바베큐 재료·가방 표시에만 씀
export const CROPS = {
  strawberry: { name: '딸기', emoji: '🍓', days: 3, seed: 20, sell: 60 },
  carrot: { name: '당근', emoji: '🥕', days: 2, seed: 10, sell: 30 },
  tulip: { name: '튤립', emoji: '🌷', days: 2, seed: 15, sell: 45 },
  // 새 작물 (기획 04 2번, 제작자 확정 가격) — 바베큐 재료
  potato: { name: '감자', emoji: '🥔', days: 2, seed: 10, sell: 32 },
  corn: { name: '옥수수', emoji: '🌽', days: 3, seed: 15, sell: 55 },
  paprika: { name: '파프리카', emoji: '🫑', days: 4, seed: 25, sell: 90 },
};

export const FRUITS = {
  apple: { name: '사과', emoji: '🍎', sell: 30, sapling: 250, color: '#ff4d4d', leaf: '#6cc957' },
  peach: { name: '복숭아', emoji: '🍑', sell: 40, sapling: 300, color: '#ffb38a', leaf: '#8fd694' },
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
  restPer10Min: 2, // 캠프 해먹에서 쉬면 게임 10분에 +2
  onsenPer10Min: 6, // ♨️ 온천 게임 10분에 +6 (기획 24-4)
  firePer10Min: 4, // 🔥 불멍(통나무에 앉기)은 게임 10분에 +4 (기획 24-4-1: +2 → +4)
};
// 💤 꿀잠 보너스 (기획 24-4-2) — ⚠️ 제작자 결정 전 제안값. 값은 여기서만 바꾸면 됨. 코인은 서버 eco_sleep_bonus 가 줌(docs/supabase-schema-33-sleep-bonus.sql, 적용 전)
export const SLEEP_BONUS = {
  on: true,
  before: 22 * 60, // 이 시각(게임 분) 전에 텐트·내 방 침대에서 자면
  coins: 30, // 다음 날 아침 코인 (서버 값과 같게)
  gardenBoost: 0.1, // '☀️ 상쾌한 아침' — 그날 리본 가든 판매(납품) 코인 +10% (서버 garden_sell, schema-33 적용됨 12/13)
  stamps: { 3: '🌙 꿀잠 3일', 7: '🎁 꿀잠 7일 — 잠옷 세트' }, // 이어서 잔 날 수 도장 (7일 잠옷은 그림 C-5 오면 지급)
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
// ── 🏕️ 힐링캠프 (기획 04 4번) ───────────────────────────
// 🎣 낚시: 던지기 기력 1, 찌가 흔들릴 때 당기기. w = 확률(%)
// 제작자 12/14 (기획 26번 9장): 하루 300💰 상한은 그대로, 2~3분에 채우던 걸 기본 낚싯대 약 16분으로 → 한 마리 값 약 1/5 (옛: 15·25·45·80)
// 값 바꾸면 node server/gen-catalog.mjs > docs/supabase-catalog.sql (서버 매입가 fish:*)
export const FISH = {
  fish_minnow: { name: '피라미', emoji: '🐟', sell: 3, w: 45, color: '#c9d6e0' },
  fish_carp: { name: '붕어', emoji: '🐟', sell: 5, w: 30, color: '#d9b36a' },
  fish_trout: { name: '무지개송어', emoji: '🐠', sell: 10, w: 15, color: '#ff9ec4', rare: true },
  fish_gold: { name: '황금 금붕어', emoji: '🐡', sell: 25, w: 3, color: '#ffd54a', rare: true },
  can: { name: '빈 깡통', emoji: '🥫', sell: 1, w: 7, color: '#b0b0c0' },
};
// energy = 한 번 던질 때 기력 (12/14: 1 → 0.5, 1시간 낚시가 되게 — 생선 구이 +30 으로도 채움)
// waitMin·waitMax = 기본 낚싯대의 찌 기다리는 시간(초). 낚싯대마다 FISH_RODS 값으로 바뀜
export const FISHING = { energy: 0.5, waitMin: 8, waitMax: 16, window: 1.3, dayCap: 300 }; // 초 (dayCap = 옛 서버 하루 상한, schema-39 전)
// 🐟 생선 판매 체감 구간 (제작자 12/14 "10분 하고 안 함" → 오래 낚을수록 계속 벌되 조금씩 덜, 26번 10장, 서버 schema-39)
// [오늘 판 물고기 값 합(기준값)이 여기까지, 받는 비율] — 150까지 100% · 600까지 45% · 1,500까지 20% · 3,000까지 10% · 그 뒤로는 오늘 끝 (최대 약 682💰)
export const FISH_SELL_TIERS = [[150, 1], [600, 0.45], [1500, 0.2], [3000, 0.1]];
// 구간 계산: pos = 오늘 이미 판 기준값, base = 이번에 팔 기준값, unit = 구간 단위(가든은 칸 단계 C, 낚시는 1) → { pay, sold }
export function tierPay(pos, base, tiers, unit = 1) {
  let pay = 0, p = pos, left = base, from = 0;
  for (const [upTo, rate] of tiers) {
    const end = upTo * unit;
    if (p < end && left > 0) { const take = Math.min(left, end - Math.max(p, from)); pay += take * rate; left -= take; p += take; }
    from = end;
  }
  return { pay, sold: base - left };
}
export const tierRate = (pos, tiers, unit = 1) => { for (const [upTo, rate] of tiers) if (pos < upTo * unit) return rate; return 0; };
// 🎣 낚싯대 (소라 매점, 제작자 12/14): 확률형 뽑기 없음 — 산 단계의 정해진 숫자대로. 더 좋은 걸 사면 그걸 씀(단계만 기록)
// wait = 찌 기다리는 시간(초) [최소, 최대] · rare = 희귀 물고기(송어·금붕어) 확률 배수 · price = 💰 (현금 판매 없음)
// 서버: eco_buy_rod (docs/supabase-schema-38-garden-cap-fishing.sql) 가 claims.rod 에 단계 기록 · 가격표 sku rod:<id> kind 'rod'
// img = 아이콘 이름 (public/icons/<img>.webp, 26번 문서 그림 요청). src/icons.js NAMES 에 이름을 넣기 전엔 그림 칸 없이 글자만 (도형·이모지 임시 그림 안 씀)
export const FISH_RODS = [
  { id: 'basic', lv: 0, name: '기본 낚싯대', price: 0, wait: [8, 16], rare: 1, img: 'item-rod-basic' },
  { id: 'pink', lv: 1, name: '핑크 릴 낚싯대', price: 1500, wait: [6, 12], rare: 1.25, img: 'item-rod-pink' },
  { id: 'ribbon', lv: 2, name: '리본 카본 낚싯대', price: 4000, wait: [4, 9], rare: 1.5, img: 'item-rod-ribbon' },
  { id: 'gold', lv: 3, name: '골드 리본 낚싯대', price: 9000, wait: [3, 6], rare: 2, img: 'item-rod-gold' },
];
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
  fresh: { name: '상쾌한 아침', icon: '☀️', desc: '꿀잠 보너스 — 오늘 리본 가든 납품 코인 +10%' },
};
// 재료 하나짜리 요리 안내 (가방 정보용)
for (const r of Object.values(RECIPES)) {
  const ks = Object.keys(r.need);
  if (ks.length === 1 && ks[0] !== 'fish') { GRILL[ks[0]] = { name: r.name, emoji: r.emoji }; GRILL_ENERGY[ks[0]] = r.energy; }
}

