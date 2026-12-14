// 🌷 가든 게임 데이터 (기획 13번 3장). 서버 가격·시간은 server/gen-catalog.mjs 가 이 파일에서 만든다.
// 숫자를 바꾸면: node server/gen-catalog.mjs > docs/supabase-catalog.sql 다시 실행 → Supabase 적용 (관리자팀)
// min = 자라는 시간(분) · seed = 씨앗값 · sell = 납품가 · unlock = 누적 수확 몇 번에 열리는지 (0 = 처음부터)
export const GARDEN_CROPS = {
  daisy:      { name: '데이지',   icon: '🌼', type: 'flower', min: 30,  seed: 4,  sell: 6,  unlock: 0,  use: '토너' },
  mint:       { name: '민트',     icon: '🌿', type: 'herb',   min: 30,  seed: 5,  sell: 7,  unlock: 0,  use: '쿨링 미스트' },
  rose:       { name: '장미',     icon: '🌹', type: 'flower', min: 120, seed: 10, sell: 20, unlock: 0,  use: '장미 립' },
  strawberry: { name: '딸기',     icon: '🍓', type: 'fruit',  min: 120, seed: 10, sell: 20, unlock: 0,  use: '딸기 틴트' },
  lavender:   { name: '라벤더',   icon: '💜', type: 'flower', min: 120, seed: 12, sell: 22, unlock: 10, use: '향수' },
  aloe:       { name: '알로에',   icon: '🌵', type: 'herb',   min: 120, seed: 11, sell: 21, unlock: 10, use: '수분 젤' },
  sakura:     { name: '벚꽃',     icon: '🌸', type: 'flower', min: 180, seed: 15, sell: 31, unlock: 30, use: '블러셔' },
  cherry:     { name: '체리',     icon: '🍒', type: 'fruit',  min: 180, seed: 16, sell: 32, unlock: 30, use: '체리 립' },
  sunflower:  { name: '해바라기', icon: '🌻', type: 'flower', min: 180, seed: 14, sell: 30, unlock: 30, use: '하이라이터 펄' },
  greentea:   { name: '녹차',     icon: '🍵', type: 'herb',   min: 180, seed: 15, sell: 31, unlock: 30, use: '진정 팩' },
  hydrangea:  { name: '수국',     icon: '💙', type: 'flower', min: 480, seed: 20, sell: 44, unlock: 60, use: '블루 섀도' },
  peach:      { name: '복숭아',   icon: '🍑', type: 'fruit',  min: 480, seed: 22, sell: 46, unlock: 60, use: '피치 블러셔' },
  // 가든 테마 전용 씨앗 (기획 34 · schema-51): tier = 이 단계 이상 테마를 산 사람만 (1 트로피컬 · 2 네온). 돈은 같은 급 작물과 같음
  hibiscus:   { name: '히비스커스', icon: '🌺', type: 'flower', min: 120, seed: 10, sell: 20, unlock: 0, tier: 1, use: '트로피컬 틴트' },
  neon_rose:  { name: '네온 로즈', icon: '💗', type: 'flower', min: 180, seed: 15, sell: 31, unlock: 0, tier: 2, use: '네온 글로스' },
};

// 정원 규칙 (서버도 같은 값을 catalog_meta 'garden' 으로 받음)
export const GARDEN_RULES = {
  slots: [6, 10, 15, 20],  // 단계별 칸 수: 처음 6칸 → 10 → 15 → 20 (제작자 12/6: 20개까지)
  expand: [100, 200, 200], // 넓히기 비용 (1·2·3번) — 제작자 12/6: 100~200으로 낮춤
  slotsPerLevel: 6,        // (옛 값, 서버 g_slots 가 slots 없을 때만 씀)
  shinyRate: 0.05,         // 반짝 꽃 (납품가 같음, 수집용)
  water: 0.7,              // 물 주기: 남은 시간 × 0.7 (심을 때마다 칸당 1번, 무료)
  boostMin: 60,            // 영양제: 남은 시간 −60분
  boostPerPlot: 2,         // 칸당 영양제 2번까지
  boostPerDay: 10,         // 하루 쓰기 10개까지
  boostPrice: 40,          // 코스메 공방 영양제 40💰 (현금 판매 없음)
  boostBuyPerDay: 5,       // 하루 구매 5개까지
  boostEveryHarvest: 10,   // 수확 10번마다 영양제 1개
  sellCapPerDay: 500,      // (옛 값) 정원 납품 하루 상한 — schema-38 적용 전 서버가 씀. 화면은 서버가 준 sell_cap·sell_left 를 먼저 믿음
  sellCaps: [450, 550, 650, 750], // 칸 단계별 하루 '제값' 납품 기준 C: 6칸 450 → 10칸 550 → 15칸 650 → 20칸 750 (제작자 12/14, 기획 26번 9장, 서버 schema-38)
  // 체감 구간 (제작자 12/14 "상한이 높아야 매일 열심히 하지", 26번 10장, 서버 schema-39): [C의 몇 배까지, 받는 비율]
  // 판매 기준값(작물 납품가 합)이 C 까지는 100%, C~1.3C 는 65%, 1.3C 를 넘으면 오늘은 끝 (20칸: 750까지 제값 + 225어치 더 → 최대 약 896💰)
  sellTiers: [[1, 1], [1.3, 0.65]],
  tutorialCrop: 'daisy',   // 튜토리얼 첫 씨앗
  tutorialMin: 1,          // 튜토리얼 씨앗은 1분
};
