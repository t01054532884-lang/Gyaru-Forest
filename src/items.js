// 맵 확장으로 늘어난 아이템 (과일·광물·바베큐).
// ⚠️ 가격·확률·재생 일수는 모두 임시값 — 기획팀 확인 필요 (dev.json에 기록)

// 농장 과일나무 열매
export const FRUITS = {
  apple: { name: '사과', emoji: '🍎', sell: 40, color: '#ff4d4d' },
  peach: { name: '복숭아', emoji: '🍑', sell: 55, color: '#ffb38a' },
  orange: { name: '귤', emoji: '🍊', sell: 35, color: '#ff9a3c' },
};
export const FRUIT_PER_TREE = 3; // 한 번 흔들면 나오는 개수
export const FRUIT_REGROW_DAYS = 2; // 다 딴 뒤 다시 열리기까지

// 광산 광물: w = 바위가 그 광물일 확률 가중치
export const ORES = {
  ore_stone: { name: '돌', emoji: '🪨', sell: 5, w: 50, color: '#bdb6c9' },
  ore_copper: { name: '구리', emoji: '🥉', sell: 15, w: 25, color: '#e08a4a' },
  ore_silver: { name: '은', emoji: '🥈', sell: 40, w: 13, color: '#e8eef8' },
  ore_gold: { name: '금', emoji: '🥇', sell: 90, w: 9, color: '#ffd54a' },
  ore_pinkdia: { name: '핑크 다이아', emoji: '💎', sell: 300, w: 3, color: '#ff6fd0' },
};
export const ROCK_HP = 2; // 곡괭이 몇 번에 깨지나

// 힐링캠프 바베큐: 가방 속 작물·과일 → 구운 요리
export const GRILL = {
  strawberry: { name: '딸기 마시멜로 꼬치', emoji: '🍡' },
  carrot: { name: '구운 당근', emoji: '🥕' },
  apple: { name: '구운 사과', emoji: '🍎' },
  peach: { name: '구운 복숭아', emoji: '🍑' },
  orange: { name: '구운 귤', emoji: '🍊' },
};
export const GRILL_SEC = 3;
