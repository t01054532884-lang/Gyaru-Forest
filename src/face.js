// 얼굴 = 머리 앞쪽에 씌우는 캔버스 텍스처. 메이크업을 "실제 화장 순서" 단계로 겹쳐 그린다.
// 기획 docs/plan/12-화장품·소품-확장.md 1번 (레이어 화장) · 2번 D (아이브로우)
//
// 저장 모양 (v2): 카테고리마다 값 묶음
//   makeup = { brow: { shape, color, amount 0~100, size 0~2, pos 0~2, texture, fade }, blush: { shape, color, amount }, ... }
//   예전 평평한 저장(brow:'natural', browColor:'#6b4a3a' …)은 normalizeMakeup()이 자동으로 새 모양으로 바꿈 (다시 결제 없음)
// 캔버스 크기: 기본 512×448 (걸어다니는 아바타). 확대 화면은 같은 좌표로 2배(1024×896) 캔버스에 그림.
// 이 파일은 순수 함수만 (three 없음) → server/gen-catalog.mjs 가 가격·허용 값(스키마)을 읽어 감.
export const FW = 512, FH = 448;
const EYE_Y = 220, EYE_L = 142, EYE_R = 370, MOUTH_Y = 329, BROW_Y = 136, CHEEK_Y = 300;

// ── 색 팔레트 ─────────────────────────────
const C = (c, n) => ({ c, n });
// 👁️ 렌즈 색 20 (기획 24 5-3, 실제 컬러렌즈 색 이름). 예전 12색 값은 그대로 두고 이름만 실제 렌즈 이름으로 → 옛 저장도 같은 색
export const LENS = [C('#3a2a33', '블랙'), C('#5a3424', '초코'), C('#7a4a2a', '모카'), C('#a8742a', '헤이즐'), C('#b0713a', '카라멜'), C('#c08a3a', '꿀브라운'),
  C('#a8998a', '그레이지'), C('#8d8f99', '애쉬그레이'), C('#5f6068', '스모키그레이'), C('#7a8a3a', '올리브'), C('#6f8fb0', '애쉬블루'), C('#4aa3ff', '스카이블루'),
  C('#3fd0d0', '아쿠아'), C('#3fbf9a', '에메랄드'), C('#b49ae0', '라벤더'), C('#c8a2ff', '라일락'), C('#9b6bff', '바이올렛'), C('#d9a090', '핑크베이지'),
  C('#ff6fb5', '로즈핑크'), C('#d0303a', '체리레드')];
// 👁️ 렌즈 디자인 22 (기획서 23 '추가 4', 그림 public/doll/lens/lens-design-<id>.png 흑백 256 × 렌즈 색 곱하기)
//   예전 '렌즈 모양(기본/별 반짝)'·'무늬(방사/2색)'는 디자인 하나로 합침 → 칸 이름은 shape 그대로 (예전 star = 새 star 디자인, 방사 → 선버스트, 2색 → 투톤)
export const LENS_DESIGNS = {
  nudy_ring: ['누디 링', 'daily'], dark_ring: ['다크 링', 'daily'], glow: ['글로우', 'daily'], tear: ['티어(물광)', 'daily'], real: ['리얼 홍채', 'daily'],
  mood_blur: ['무드 블러', 'daily'], smoky: ['스모키', 'daily'], two_tone: ['투톤', 'daily'], three_tone: ['쓰리톤', 'daily'], shine: ['샤인', 'daily'],
  gal_circle: ['갸루 서클', 'gal'], gal_halo: ['갸루 헤일로', 'gal'], dot_ring: ['도트 링', 'gal'], double_ring: ['더블 링', 'gal'], sunburst: ['선버스트', 'gal'],
  crystal: ['크리스탈', 'gal'], big_glow: ['빅 글로우', 'gal'],
  star: ['스타', 'point'], heart: ['하트', 'point'], flower: ['플라워', 'point'], art_ring: ['아트 링', 'point'], glitter: ['글리터', 'point'],
};
export const LENS_DESIGN_FREE = ['nudy_ring', 'dark_ring', 'glow', 'real', 'tear']; // 처음부터 열림 (나머지 데일리·왕눈 100 · 포인트 150)
export const lensDesignUrl = (id) => (LENS_DESIGNS[id] ? `/doll/lens/lens-design-${id}.png` : null);
const SHADOW = [C('#ff9ec4', '핑크'), C('#ffb38a', '피치'), C('#c98a5e', '브라운'), C('#c9a0ff', '라벤더'), C('#ffd54a', '골드'), C('#4a3a4a', '스모키'), C('#7fd0ff', '아쿠아'),
  C('#ff8a6a', '코랄'), C('#8a2a3a', '버건디'), C('#8a8a4a', '카키'), C('#2a3a6a', '네이비'), C('#c8ccd4', '실버'), C('#1f1a1d', '블랙'), C('#ff9a3a', '오렌지'), C('#8ae0c0', '민트'), C('#e0a090', '로즈골드')];
const LINER = [C('#2b2230', '블랙'), C('#6b4a3a', '브라운'), C('#2a3a6a', '네이비'), C('#ffffff', '화이트'), C('#ff6fb5', '핑크'), C('#d8c8ff', '글리터')];
const GLIT = [C('#ffe58a', '골드'), C('#e8eef8', '실버'), C('#ffc4ec', '핑크')];
// 아이브로우 8색 (예전 4색 값은 그대로 남아 있어 옛 저장이 같은 색으로 보임)
const BROW = [C('#1f1a1d', '흑색'), C('#3a2a33', '흑갈'), C('#6b4a3a', '갈색'), C('#b0703f', '밝은 갈색'), C('#8d8a86', '애쉬'), C('#e8c070', '금발'), C('#ff8fb8', '핑크'), C('#f4efe8', '화이트')];
const BLUSH = [C('#ff9ec4', '핑크'), C('#ff8a7a', '코랄'), C('#ff5a7a', '레드'), C('#c9a0ff', '라벤더'), C('#ffb38a', '피치'), C('#ff9a4a', '오렌지'), C('#e0708a', '로즈'), C('#c08a6a', '브라운')];
const LIP = [C('#e0607e', '로즈'), C('#d9a08a', '누드'), C('#ff7a6a', '코랄'), C('#ff6fb5', '핑크'), C('#c4123a', '체리'), C('#e8202a', '레드'), C('#8a3a8a', '플럼'),
  C('#c87a6a', '말린 장미'), C('#ff9aa8', '베이비 핑크'), C('#a04a2a', '브릭'), C('#6a1a2a', '와인'), C('#ff5a3a', '오렌지 레드')];

// ── 아이브로우 모양 8 (t = 0 안쪽 → 1 바깥쪽, y = 기준선에서 아래로 +, w = 두께 비율) ──
const bump = (t, p) => (t < p ? Math.sin((t / p) * (Math.PI / 2)) : Math.cos(((t - p) / (1 - p)) * (Math.PI / 2)));
export const BROW_SHAPES = {
  natural: { name: '자연', len: 1, y: (t) => 6 - 12 * Math.sin(Math.PI * t * 0.95), w: (t) => 1 - 0.45 * t },
  straight: { name: '일자', len: 1, y: (t) => 5 - 3 * t, w: (t) => 1.05 - 0.35 * t },
  arch: { name: '아치', len: 1.02, y: (t) => 8 - 22 * bump(t, 0.62), w: (t) => 1 - 0.5 * t },
  thin_arch: { name: '얇은 아치', len: 1.06, y: (t) => 9 - 26 * bump(t, 0.6), w: (t) => 0.58 - 0.26 * t },
  gyaru: { name: '갸루 각진 아치', len: 1.04, y: (t) => (t < 0.6 ? 9 - 31 * (t / 0.6) : -22 + 30 * ((t - 0.6) / 0.4)), w: (t) => 0.9 - 0.5 * t },
  short: { name: '짧고 둥근', len: 0.42, y: (t) => 3 - 5 * Math.sin(Math.PI * t), w: (t) => 1.35 * (0.75 + 0.25 * Math.sin(Math.PI * t)) },
  droop: { name: '처진', len: 1, y: (t) => 1 - 9 * Math.sin(Math.PI * t * 0.7) + 17 * t * t, w: (t) => 1 - 0.4 * t },
  up: { name: '올라간', len: 1, y: (t) => 12 - 30 * t + 5 * t * t, w: (t) => 1 - 0.45 * t },
};
const BROW_SIZE = [0.6, 1, 1.45];
const BROW_POS = [9, 0, -9]; // 낮게(눈과 가깝게) · 보통 · 높게

// ── 카테고리 정의 (화면·결제·서버 허용 값이 모두 이걸 씀) ──
// shape: 모양 칩 / colors: 색 칩 / amount: 진하기 슬라이더 / size·pos: 3단계 / texture: 질감 / fade: 앞머리 흐림
const opt = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? v : v.name]));
// groups: 그 밖의 고르기 칸 [{ key, name, opts:{값:이름} }] — 화면 칩·서버 허용 목록(makeupSchema)·저장 모두 같은 규칙
// ⚠️ 한 종류 안에서 값 이름이 겹치면 안 됨 (서버 eco_makeup 이 '값'으로 특별 옵션 추가금을 찾음)
const G = (key, name, opts) => ({ key, name, opts });
const NAIL = [C('#ff9ec4', '베이비 핑크'), C('#ff3d7f', '핫핑크'), C('#ffffff', '화이트'), C('#1f1a1d', '블랙'), C('#e8202a', '레드'), C('#c8a2ff', '라벤더'), C('#9ad8ff', '하늘'), C('#ffe58a', '골드')];
// 💅 네일 아트 (기획 23 N-2 텍스처: public/makeup/nail/art/nail-art-<그림>.png 128×128 — 손톱 모양과 따로, 모양으로 잘라 얹음)
//   흰 무늬 = 색 바꿈(아트 색, '원래 색'이면 ART_ORIG) · 글리터·크롬·큐빅 = 은색 고정(아트 색 고르면 그 색으로 물듦)
const NAIL_ART = { noart: '없음', french: '프렌치', glitter: '글리터', leopard: '호피', heart_charm: '하트 파츠', rhinestone: '큐빅', marble: '마블', ribbon: '리본', checker: '체커', chrome: '크롬', zebra: '지브라', star: '별', flower: '꽃' };
const ART_FILE = { heart_charm: 'heart' }; // 게임 키 → 그림 이름 (나머지는 같음)
const ART_FIXED = new Set(['glitter', 'chrome', 'rhinestone']);
const ART_WHOLE = new Set(['french', 'chrome']); // 손톱 한 개에 그대로 늘림 (나머지는 무늬 반복)
const ART_ORIG = { french: '#ffffff', leopard: '#3a2620', checker: '#1f1a1d', heart_charm: '#ff3d7f', marble: '#ffffff', ribbon: '#ffffff', zebra: '#1f1a1d', star: '#ffe58a', flower: '#ffffff' };
const nailMaskKey = (len, shape) => `nail/mask/nail-mask-${len}-${shape}`; // 기획 23 N-1: 길이 3 × 모양 4, 흰 실루엣 128×128 (아래 가운데 = 손끝)
const nailArtKey = (a) => `nail/art/nail-art-${ART_FILE[a] || a}`;
// 💅 길이·아트 색 (제작자 12/11 "손톱 길이 선택, 아트 색 조합(검정 + 호피 등)") — 둘 다 무료 옵션
const NAIL_LEN = { mid: '보통', short: '짧게', long: '길게' };
const NAIL_ARTC = { orig: '원래 색', black: '블랙', white: '화이트', gold: '골드', silver: '실버', hotpink: '핫핑크', red: '레드' };
const ARTC_HEX = { black: '#1f1a1d', white: '#ffffff', gold: '#e8b830', silver: '#c8ccd4', hotpink: '#ff3d7f', red: '#e8202a' };
const PIERCE_EAR = { none: '없음', ear_ball: '볼 귀걸이', ear_hoop_silver: '실버 링', ear_heart: '하트 귀걸이', ear_hoop_gold: '골드 링', ear_star: '별 귀걸이', ear_triple: '귀 3연 피어싱' };
const PIERCE_FACE = { noface: '없음', nose_stud: '코 스터드', lip_stud: '입술 스터드', nose_ring: '코 링', lip_ring: '입술 링', brow_bar: '눈썹 바', brow_ring: '눈썹 링' };
export const MAKEUP_CATS = [
  { id: 'lens', name: '렌즈', icon: '👁️', price: 30, shape: { basic: '기본', ...Object.fromEntries(Object.entries(LENS_DESIGNS).map(([k, [n]]) => [k, n])) }, shapeLabel: '디자인', colors: LENS,
    groups: [G('big', '📏 크기', { n: '자연', l: '크게', xl: '왕눈' }), G('ring', '⭕ 테두리', { noring: '없음', thin: '얇은 링', dark: '진한 링' })] },
  { id: 'shadow', name: '아이섀도', icon: '🎨', price: 25, shape: { none: '없음', soft: '은은하게', deep: '진하게', grad3: '3색 그라데이션' }, colors: SHADOW, amount: true,
    groups: [G('dir', '↔️ 방향', { lid: '아이홀', wide: '가로', up: '세로', tail: '꼬리' }), G('pearl', '✨ 펄', { nopearl: '없음', pearl: '은은 펄', sparkle: '글리터' }), G('low', '⬇️ 눈 밑', { nolow: '눈 위만', low: '눈 밑도' })] }, // 눈 밑 = 같은 색·진하기 (기획 48 확정: 따로 값 없음)
  { id: 'liner', name: '아이라인', icon: '✒️', price: 20, shape: { none: '없음', basic: '기본', cat: '고양이 윙', gyaru: '갸루 풀라인', tight: '점막 채우기', puppy: '처진 강아지', double: '투 윙', graphic: '그래픽(빈 윙)' }, colors: LINER,
    groups: [G('weight', '📏 굵기', { thin: '얇게', mid: '보통', bold: '두껍게' })] },
  { id: 'lashes', name: '속눈썹', icon: '🦋', price: 30, shape: { basic: '기본', volume: '풍성', doll: '인형 속눈썹', fox: '여우(끝 강조)', cluster: '다발(만화)', zigzag: '지그재그', gyarufull: '갸루 풀', colortip: '컬러 끝(핑크)' },
    groups: [G('lower', '⬇️ 아래 속눈썹', { nolower: '없음', natural: '자연', single: '한 올', dolllow: '인형', drawn: '그린 아래' })] },
  {
    id: 'brow', name: '눈썹', icon: '〰️', price: 15, shape: opt(BROW_SHAPES), colors: BROW, amount: true,
    size: ['얇게', '보통', '두껍게'], pos: ['낮게', '보통', '높게'],
    texture: { pencil: '펜슬', powder: '파우더', mascara: '브로우 마스카라' }, fade: '앞머리 흐림',
    // 작은 얼굴(512, 방·피드 아바타)에서만 쓰는 보정 (기획 12번 3번): 두께 +1단계(두껍게는 ×1.3)·조금 아래로·모양 과장·최소 진하기
    // offsetY 12: 방 카메라(위에서 사선)로 보면 얼굴 그림 y≈125~170 줄만 앞머리 아래로 보임 → 눈썹 가운데를 ≈148 로 (눈 위 170 과 안 겹침)
    small: { thick: 1, offsetY: 12, exaggerate: 1.3, minAmount: 60 },
  },
  { id: 'blush', name: '블러셔', icon: '🌸', price: 20, shape: { none: '없음', round: '동글', slant: '사선', nose: '갸루 코블러셔', yopparai: '요파라이(눈밑 가로)', czone: '관자 C존', heartblush: '하트' }, colors: BLUSH, amount: true,
    groups: [G('area', '📏 크기', { s: '작게', m: '보통', lg: '크게' })] },
  { id: 'lip', name: '립', icon: '💄', price: 25, shape: { basic: '기본', matte: '풀립 매트', gradient: '그라데이션', glossy: '글로시', tint: '틴트', cream: '크림', nude: '누드' }, colors: LIP, amount: true,
    groups: [G('over', '👄 오버립', { o0: '0', o1: '1', o2: '2', o3: '3' }), G('inner', '🍒 이너', { same: '같은 색', deep: '진한 안쪽' }), G('gloss', '💧 글로스', { nogloss: '없음', clear: '투명', pearlgloss: '펄', gglitter: '글리터' })] },
  // 💄 새 종류 (기획 21번 2-2) — 그림 0장, 코드로 그림
  { id: 'aegyo', name: '애교살', icon: '🥹', price: 15, shape: { none: '없음', soft: '은은하게', line: '애교살 + 눈밑 라인', deep: '진하게' }, amount: true,
    groups: [G('tone', '🎨 색', { beige: '베이지핑크', champ: '샴페인', pink: '핑크' }), G('glow', '✨ 펄', { pearl: '펄', nopearl: '펄 없음' })] }, // 기획 48 4-3
  { id: 'highlight', name: '하이라이터', icon: '🌟', price: 20, shape: { none: '없음', cheek: '광대', forehead: '미간', chin: '턱', browbone: '눈썹뼈', all: '전부' }, amount: true },
  { id: 'nose', name: '코', icon: '👃', price: 15, shape: { none: '없음', hl: '코 하이라이트', shade: '코 쉐딩', both: '하이라이트 + 쉐딩', gyarunose: '갸루 코' }, amount: true },
  { id: 'contour', name: '쉐딩', icon: '🌗', price: 20, shape: { none: '없음', side: '얼굴 옆선', jaw: '턱선', both: '옆선 + 턱' }, amount: true },
  { id: 'foundation', name: '파데 질감', icon: '🧴', price: 20, shape: { none: '기본', matte: '매트', semi: '세미 매트', dewy: '물광' } },
  { id: 'mole', name: '점', icon: '•', price: 10, shape: { none: '없음', under: '눈밑', lipside: '입가', cheekdot: '볼', two: '2개', three: '3개' } },
  { id: 'glitter', name: '글리터', icon: '✨', price: 40, shape: { none: '없음', on: '반짝반짝' }, colors: GLIT,
    groups: [G('where', '📍 위치', { undereye: '눈밑', bridge: '콧등', cheekbone: '광대', brow: '이마' })] },
  { id: 'sticker', name: '페이스 스티커', icon: '💗', price: 15, shape: { none: '없음', heart: '하트', star: '별', tear: '눈물점', hearts: '하트 3개',
    butterfly: '나비', ribbon: '리본', moon: '달', cherry: '체리', clover: '클로버', bolt: '번개', crown: '왕관', flame: '불꽃' } },
  // 기획 21번 2-2 (그림 a670d72) — 주얼은 다 열림, 네일은 아트 8종 🔒
  { id: 'jewel', name: '페이스 주얼', icon: '💠', price: 30, shape: { none: '없음', rhinestone_line: '눈밑 라인스톤', pearl_line: '눈꼬리 진주', heart_gem: '하트 큐빅', star_gem: '별 큐빅', forehead: '이마 보석' } },
  { id: 'nail', name: '네일', icon: '💅', price: 40, shape: { none: '없음', round: '라운드', almond: '아몬드', square: '스퀘어', stiletto: '스틸레토' }, colors: NAIL,
    groups: [G('art', '🎨 아트', NAIL_ART), G('len', '📏 길이', NAIL_LEN), G('artc', '🖌️ 아트 색', NAIL_ARTC)], hand: true },
  // 👂 피어싱 (기획 21번 2-2 · 그림 496fa2d) — 귀 1개 + 코·입술·눈썹 1개 같이 가능. 시술비 30, 5개 열림 · 7개 🔒
  // 귀는 얼굴 그림 밖(귓불)이라 2D 인형(paperdoll)이 그림, 코·입술·눈썹은 얼굴 그림(3D 얼굴에도 보임)
  { id: 'piercing', name: '피어싱', icon: '👂', price: 30, shape: PIERCE_EAR, groups: [G('face', '😛 코·입술·눈썹', PIERCE_FACE)] },
];
const CAT = Object.fromEntries(MAKEUP_CATS.map((c) => [c.id, c]));
// 특별 옵션 추가금 (서버 가격표 makeup:<카테고리>:<옵션>). v1 에는 없음 — v2부터 펄·글리터·붙임 속눈썹 등
// 특별 옵션 추가금은 12/6 없앰 (기획 21번 2-3) — 해금 100으로 대신
export const MAKEUP_OPTION_PRICES = {};
// 🔒 해금 (기획 21번 2-3 · 제작자 ③ 12/6: "기존으로 한 5종씩은 열려 있고, 처음 한 번에만 100코인 내고 열면 계속 쓰고, 쓸 때마다 시술비")
// 지금까지 있던 모양·색은 그대로 열림 + 새 종류는 기본 약 5개 열림 → 나머지(아래 표)는 처음 한 번 100💰 해금 → 계속 사용, 쓸 때마다 시술비
// 키 = '<종류>:<칸>:<값>' (서버 가격표 makeup_unlock:<종류>:<칸>:<값> = 100, 표 makeup_unlocks)
export const UNLOCK_PRICE = 100;
// 해금 값이 100이 아닌 것 (서버 가격표 makeup_unlock:<키>, 없으면 makeup_unlock 100) — 렌즈 포인트 디자인 150 (기획 24 5-3)
export const UNLOCK_PRICES = Object.fromEntries(Object.entries(LENS_DESIGNS).filter(([, [, g]]) => g === 'point').map(([k]) => [`lens:shape:${k}`, 150]));
export const unlockPrice = (key) => UNLOCK_PRICES[key] ?? UNLOCK_PRICE;
export const MAKEUP_LOCKED = {
  // 기획 21번 2-1 표 '🔒 해금 100' 칸 그대로 (크기·굵기·진하기·이너 색 같은 조절값과 2-2 새 종류는 전부 열림)
  // 렌즈: 디자인 22 중 5개 열림 · 색 20 중 8개 열림(예전 열린 7색 + 초코) · 진한 링
  lens: { ring: ['dark'], shape: Object.keys(LENS_DESIGNS).filter((k) => !LENS_DESIGN_FREE.includes(k)),
    color: ['#a8742a', '#b0713a', '#c08a3a', '#a8998a', '#5f6068', '#7a8a3a', '#6f8fb0', '#3fd0d0', '#b49ae0', '#c8a2ff', '#d9a090', '#d0303a'] },
  shadow: { dir: ['wide', 'up'], pearl: ['pearl', 'sparkle'], color: ['#ff8a6a', '#8a2a3a', '#8a8a4a', '#2a3a6a', '#c8ccd4', '#1f1a1d', '#ff9a3a', '#8ae0c0', '#e0a090'] }, // 13
  liner: { shape: ['double', 'graphic'], color: ['#d8c8ff'] }, // 3
  lashes: { shape: ['zigzag', 'gyarufull', 'colortip'], lower: ['single', 'dolllow', 'drawn'] }, // 6
  blush: { shape: ['heartblush'], color: ['#ff9a4a', '#e0708a', '#c08a6a'] }, // 4
  lip: { shape: ['cream', 'nude'], over: ['o1', 'o2', 'o3'], gloss: ['clear', 'pearlgloss', 'gglitter'], color: ['#c87a6a', '#ff9aa8', '#a04a2a', '#6a1a2a', '#ff5a3a'] }, // 11 (오버립 1~3 = 해금 1개)
  glitter: { color: ['#e8eef8', '#ffc4ec'] },
  sticker: { shape: ['ribbon', 'moon', 'cherry', 'clover', 'bolt', 'crown', 'flame'] }, // 7 (나비 = 기본 열림)
  piercing: { shape: ['ear_hoop_gold', 'ear_star', 'ear_triple'], face: ['nose_ring', 'lip_ring', 'brow_bar', 'brow_ring'] }, // 7 (볼·실버 링·하트·코 스터드·입술 스터드 = 열림)
  nail: { art: ['glitter', 'leopard', 'heart_charm', 'rhinestone', 'marble', 'ribbon', 'checker', 'chrome', 'zebra', 'star', 'flower'] }, // 11 (프렌치 = 열림) // 2 (골드 = 원래 반짝 색이라 열림)
};
// 해금 키 — 오버립 1~3단계는 한 번 열면 다 (lip:over:on)
export const lockKey = (cat, field, val) => (cat === 'lip' && field === 'over' ? 'lip:over:on' : `${cat}:${field}:${val}`);
export const UNLOCK_KEYS = [...new Set(Object.entries(MAKEUP_LOCKED).flatMap(([c, fs]) => Object.entries(fs).flatMap(([k, vs]) => vs.map((v) => lockKey(c, k, v)))))];
export const isLocked = (cat, field, val) => !!MAKEUP_LOCKED[cat]?.[field]?.includes(val);
// 화장에서 쓰는 잠긴 옵션 중 아직 해금 안 한 것 [{ key, cat, field, val, name }]
// base 를 주면 안 바뀐 종류는 건너뜀 (서버 eco_makeup 과 같은 규칙 — 예전에 열려 있던 값(예: 별 렌즈)을 이미 쓰는 사람은 다른 화장만 바꿀 때 안 막힘)
export function lockedInUse(makeup, unlocks = new Set(), base = null) {
  const m = normalizeMakeup(makeup), b = base ? normalizeMakeup(base) : null;
  const out = [];
  for (const cat of MAKEUP_CATS) {
    const L = MAKEUP_LOCKED[cat.id];
    if (!L) continue;
    if (b && JSON.stringify(b[cat.id]) === JSON.stringify(m[cat.id])) continue;
    for (const [field, vals] of Object.entries(L)) {
      const v = m[cat.id][field];
      if (!vals.includes(v) || unlocks.has(lockKey(cat.id, field, v))) continue;
      const name = field === 'shape' ? cat.shape[v] : field === 'color' ? cat.colors.find((o) => o.c === v)?.n : cat.groups?.find((g) => g.key === field)?.opts[v];
      out.push({ key: lockKey(cat.id, field, v), cat, field, val: v, name: name || v });
    }
  }
  // 🖌️ 그린 선의 색도 잠긴 색이면 해금 필요 (그림이 바뀐 때만 — 서버 eco_makeup 과 같음)
  if (m.draw && (!b || b.draw !== m.draw)) for (const st of decodeDraw(m.draw)) {
    const cat = MAKEUP_CATS.find((c) => c.id === (st.t === 'l' ? 'liner' : st.t === 'b' ? 'brow' : 'shadow'));
    if (st.t === 'e' || !isLocked(cat.id, 'color', st.c) || unlocks.has(lockKey(cat.id, 'color', st.c)) || out.some((o) => o.key === lockKey(cat.id, 'color', st.c))) continue;
    out.push({ key: lockKey(cat.id, 'color', st.c), cat, field: 'color', val: st.c, name: cat.colors.find((o) => o.c === st.c)?.n || st.c });
  }
  return out;
}

// 맨얼굴 (클렌징 = 무료)
export const BARE_MAKEUP = {
  lens: { shape: 'basic', color: '#3a2a33', big: 'n', ring: 'noring' },
  shadow: { shape: 'none', color: '#ff9ec4', amount: 100, dir: 'lid', pearl: 'nopearl', low: 'nolow' },
  liner: { shape: 'none', color: '#2b2230', weight: 'mid' },
  lashes: { shape: 'basic', lower: 'nolower' },
  brow: { shape: 'natural', color: '#6b4a3a', amount: 100, size: 1, pos: 1, texture: 'powder', fade: false },
  blush: { shape: 'none', color: '#ff9ec4', amount: 100, area: 'm' },
  lip: { shape: 'basic', color: '#e0607e', amount: 100, over: 'o0', inner: 'same', gloss: 'nogloss' },
  aegyo: { shape: 'none', amount: 100, tone: 'beige', glow: 'pearl' },
  highlight: { shape: 'none', amount: 100 },
  nose: { shape: 'none', amount: 100 },
  contour: { shape: 'none', amount: 100 },
  foundation: { shape: 'none' },
  mole: { shape: 'none' },
  glitter: { shape: 'none', color: '#ffe58a', where: 'undereye' },
  sticker: { shape: 'none' },
  jewel: { shape: 'none' },
  nail: { shape: 'none', color: '#ff9ec4', art: 'noart', len: 'mid', artc: 'orig' },
  piercing: { shape: 'none', face: 'noface' },
};
export const DEFAULT_MAKEUP = { ...BARE_MAKEUP, liner: { shape: 'basic' }, blush: { ...BARE_MAKEUP.blush, shape: 'round' } };
// 이 모양으로 바꾸는 건 "지우기"라서 무료
export const REMOVE_VALUES = { shadow: { shape: 'none' }, liner: { shape: 'none' }, blush: { shape: 'none' }, glitter: { shape: 'none' }, sticker: { shape: 'none' },
  aegyo: { shape: 'none' }, highlight: { shape: 'none' }, nose: { shape: 'none' }, contour: { shape: 'none' }, foundation: { shape: 'none' }, mole: { shape: 'none' }, jewel: { shape: 'none' }, nail: { shape: 'none' } };

// ── 저장 변환·검사 ───────────────────────────
// 예전 평평한 값 → 카테고리 값
function fromFlat(id, m) {
  switch (id) {
    case 'lens': return { color: m.lens };
    case 'shadow': return { shape: m.shadow, color: m.shadowColor };
    case 'brow': return { shape: m.brow === 'thin' ? 'thin_arch' : m.brow, color: m.browColor };
    case 'blush': return { shape: m.blush, color: m.blushColor };
    case 'lip': return { shape: m.lip, color: m.lipColor };
    default: return { shape: m[id] };
  }
}
const clampInt = (v, lo, hi, d) => (Number.isFinite(+v) ? Math.max(lo, Math.min(hi, Math.round(+v))) : d);
// 카테고리 값 하나를 허용 범위로 (서버 eco_makeup 도 같은 규칙으로 자름)
function cleanCat(id, v) {
  const cat = CAT[id], b = BARE_MAKEUP[id], out = {};
  // 예전 렌즈 무늬 → 디자인 (기획 24 5-3에서 합침)
  if (id === 'lens' && (!v.shape || v.shape === 'basic') && v.pattern) v = { ...v, shape: { radial: 'sunburst', duo: 'two_tone' }[v.pattern] || v.shape };
  // Object.hasOwn: 'toString' 같은 값이 통과하지 않게 (서버 mk_norm 과 같은 규칙)
  if (cat.shape) out.shape = typeof v.shape === 'string' && Object.hasOwn(cat.shape, v.shape) ? v.shape : b.shape;
  if (cat.colors) out.color = typeof v.color === 'string' && /^#[0-9a-f]{6}$/i.test(v.color) ? v.color.toLowerCase() : b.color;
  if (cat.amount) out.amount = clampInt(v.amount, 0, 100, b.amount);
  if (cat.size) out.size = clampInt(v.size, 0, 2, b.size);
  if (cat.pos) out.pos = clampInt(v.pos, 0, 2, b.pos);
  if (cat.texture) out.texture = typeof v.texture === 'string' && Object.hasOwn(cat.texture, v.texture) ? v.texture : b.texture;
  if (cat.fade) out.fade = v.fade === true;
  for (const g of cat.groups || []) out[g.key] = typeof v[g.key] === 'string' && Object.hasOwn(g.opts, v[g.key]) ? v[g.key] : b[g.key];
  return out;
}
// 어떤 모양(새·예전·섞인 것)이 와도 새 모양으로. 이미 새 모양이면 그대로 (값만 허용 범위로)
export function normalizeMakeup(m) {
  const src = m && typeof m === 'object' ? m : {};
  const out = {};
  for (const { id } of MAKEUP_CATS) {
    const v = src[id] && typeof src[id] === 'object' ? src[id] : src[id] !== undefined || src[id + 'Color'] !== undefined ? fromFlat(id, src) : {};
    const known = Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined));
    out[id] = cleanCat(id, { ...BARE_MAKEUP[id], ...known });
  }
  const dr = cleanDraw(src.draw); // 🖌️ 직접 그리기 (기획 42)
  if (dr) out.draw = dr;
  const sa = cleanStickerAt(src.stickerAt); // 💗 스티커 자리 (12/17)
  if (sa && out.sticker.shape !== 'none') out.stickerAt = sa;
  const sz = src.stickerSize; // 💗 스티커 크기 1 = 크게, 2 = 아주 크게 (없으면 보통 · 무료 · 12/17)
  if ((sz === 1 || sz === 2) && out.sticker.shape !== 'none') out.stickerSize = sz;
  return out;
}
// 기본 화장 위에 저장된 화장 얹기 (카테고리 단위)
// (예전 평평한 값이 섞여 와도 normalizeMakeup 이 카테고리별로 알아서 읽음)
export const withDefault = (m) => normalizeMakeup({ ...DEFAULT_MAKEUP, ...(m && typeof m === 'object' ? m : {}) });

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// 고른 값의 이름 (영수증용)
export function valueName(cat, v) {
  const parts = [];
  if (cat.shape && !(cat.id === 'piercing' && v.shape === 'none')) parts.push(cat.shape[v.shape]);
  if (cat.colors && !(REMOVE_VALUES[cat.id] && v.shape === REMOVE_VALUES[cat.id].shape)) parts.push(cat.colors.find((o) => o.c === v.color)?.n || '');
  if (cat.texture) parts.push(cat.texture[v.texture]);
  for (const g of cat.groups || []) if (v[g.key] !== BARE_MAKEUP[cat.id][g.key]) parts.push(g.opts[v[g.key]]);
  return parts.filter(Boolean).join(' ');
}

// 바뀐 카테고리 = 쓴 화장품. 한 카테고리 안에서 몇 번을 바꿔도 1번. 지우기·맨얼굴로 되돌리기는 무료
// freeBrow: 첫 눈썹 바꾸기 1회 무료 (서버 claims['free:brow'] 가 없을 때, 서버가 같은 규칙으로 0원 처리)
export function usedCosmetics(base, draft, { freeBrow = false } = {}) {
  const b = normalizeMakeup(base), d = normalizeMakeup(draft);
  const used = [];
  for (const cat of MAKEUP_CATS) {
    const v = d[cat.id];
    if (same(b[cat.id], v)) continue;
    if (REMOVE_VALUES[cat.id] && v.shape === REMOVE_VALUES[cat.id].shape) continue;
    if (same(v, BARE_MAKEUP[cat.id])) continue;
    const extra = Object.entries(MAKEUP_OPTION_PRICES[cat.id] || {}).reduce((a, [k, p]) => a + (Object.values(v).includes(k) ? p : 0), 0);
    if (freeBrow && cat.id === 'brow') used.push({ cat, label: valueName(cat, v) + ' · 🎁 첫 눈썹 무료', price: 0, free: true });
    else used.push({ cat, label: valueName(cat, v), price: cat.price + extra });
  }
  // 🖌️ 그린 눈매: 그림이 바뀐 완료 1번 = 250 (섀도·라인 같이 그려도 1번 · 다 지우기는 무료)
  if (d.draw && d.draw !== (b.draw || '')) used.push({ cat: DRAW_CAT, label: '나만의 눈매', price: DRAW_PRICE });
  return used;
}

// ── 그리기 도구 ────────────────────────────────
function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a))})`;
}
function mix(hex, to, k) {
  const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16);
  const ch = (s) => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k);
  return '#' + [16, 8, 0].map((s) => ch(s).toString(16).padStart(2, '0')).join('');
}
function softBlob(ctx, x, y, rx, ry, color, a, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, hexA(color, a));
  g.addColorStop(1, hexA(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
function heart(ctx, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 20, s / 20);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.bezierCurveTo(-14, -4, -8, -16, 0, -8);
  ctx.bezierCurveTo(8, -16, 14, -4, 0, 6);
  ctx.fill();
  ctx.restore();
}
function star(ctx, x, y, r, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.45 : r;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.fill();
  ctx.restore();
}
const rngOf = (seed) => () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
const EYES = [[EYE_L, -1], [EYE_R, 1]];
const INK = '#2b2230';
// 👁️ 실제 그림 눈(아몬드형) 자리: drawFace opts.eye = [[cx, cy, rx, ry], [..]] (얼굴 좌표, 흰자 기준). 없으면 코드 눈(둥근 42×52)
//   관리자팀 12/14 "속눈썹·아이라인이 눈 모양을 안 따라가고 따로 놂" → 라인·속눈썹·애교살을 실제 눈 자리에 맞춤
let EYE_GEO = null;
// 👁️ 눈꺼풀 곡선 (3팀 12/18, 기획 48 R4): 실제 그림 눈이면 EYE_GEO[i].lids (눈 모양 그림에서 뽑은 윗·아랫 눈꺼풀 점, 눈 앞머리 → 눈꼬리),
//   없으면 코드 눈 타원에서 만든 같은 모양 곡선 — 라인·속눈썹·애교살·언더 섀도가 모두 이 곡선을 따라가서 눈 모양을 바꾸면 같이 움직임
const lidCache = new WeakMap();
const smooth3 = (p) => p.map((q, i) => (i === 0 || i === p.length - 1 ? q : [q[0], (p[i - 1][1] + q[1] * 2 + p[i + 1][1]) / 4]));
function lidsOf(i) {
  const g = EYE_GEO?.[i];
  if (g?.lids) {
    if (!lidCache.has(g.lids)) lidCache.set(g.lids, { up: smooth3(g.lids.up), lo: smooth3(g.lids.lo) });
    return lidCache.get(g.lids);
  }
  const { x: cx, y: cy, sx, sy } = eyeG(i), out = EYES[i][1], up = [], lo = [];
  for (let k = 0; k <= 14; k++) {
    const a = Math.PI * (k / 14), x = cx - out * Math.cos(a) * 42 * sx;
    up.push([x, cy + 2 * sy - Math.sin(a) * 52 * sy]);
    lo.push([x, cy + Math.sin(a) * 50 * sy]);
  }
  return { up, lo };
}
// 곡선 위 t(0 앞머리 ~ 1 꼬리) 자리와 바깥쪽 법선 (side -1 = 위로, +1 = 아래로)
function lidAt(pts, t, side) {
  const f = Math.max(0, Math.min(1, t)) * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(f)), u = f - k;
  const a = pts[k], b = pts[k + 1], p = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  const A = pts[Math.max(0, k - 1)], B = pts[Math.min(pts.length - 1, k + 2)];
  let tx = B[0] - A[0], ty = B[1] - A[1];
  const L = Math.hypot(tx, ty) || 1;
  tx /= L; ty /= L;
  let nx = ty, ny = -tx;
  if (Math.sign(ny || side) !== Math.sign(side)) { nx = -nx; ny = -ny; }
  return [p, [nx, ny]];
}
// 곡선을 따라가는 띠 (굵기 w(t), 곡선에서 inset 만큼 안쪽부터) — 끝이 가늘어지는 선(테이퍼)·애굣살 띠·언더 섀도에 같이 씀
function lidBand(ctx, pts, side, t0, t1, w, inset = 0, off = 0) {
  const N = 28, A = [], B = [];
  for (let k = 0; k <= N; k++) {
    const t = t0 + ((t1 - t0) * k) / N, [p, n] = lidAt(pts, t, side), ww = Math.max(0, w(t));
    A.push([p[0] + n[0] * (off - inset), p[1] + n[1] * (off - inset)]);
    B.push([p[0] + n[0] * (off - inset + ww), p[1] + n[1] * (off - inset + ww)]);
  }
  ctx.beginPath();
  A.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  for (let k = B.length - 1; k >= 0; k--) ctx.lineTo(B[k][0], B[k][1]);
  ctx.closePath();
  ctx.fill();
}
// 번짐 한 겹 + 부드러운 가장자리 (기획 48 R4: 같은 색 20% 번짐, 가장자리 흐림) — shadowBlur 는 기기 픽셀이라 캔버스 배율을 곱함
function smudged(ctx, color, blur, fn) {
  const k = ctx.getTransform().a || 1;
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = blur * k;
  fn();
  ctx.restore();
}
// 🎯 기획 48 3장 공통 규칙 (3팀 12/18)
//   R1 자리 마스크: 화장마다 자기 자리(눈 위 · 눈 아래 · 애굣살 · 볼 · 코) 안에서만 보임 — 자리는 눈꺼풀 곡선·코 자리로 계산(그림 아님), 가장자리는 흐리게
//   R3 섞기: 색 화장은 곱하기 70% + 일반 30% (피부색이 비침) — 얼굴 캔버스는 피부와 따로 그려서 피부색을 받아 미리 곱한 색으로 칠함
//   R5 크기: 볼·옆선 자리는 얼굴형마다 잰 볼 높이 얼굴 반폭(opts.faceHalf) 비율 — 둥근 얼굴(HALF0)이 예전 자리
let SKIN = null, FACE_HALF = null, BASE_T = null, zoneCanvas = null;
const HALF0 = 180; // 둥근 얼굴 CHEEK_Y 줄 반폭 (얼굴 좌표, 12/18 잼: 둥근 180 · 계란 174 · 브이 171 · 각진 181 · 긴 171)
const fk = () => (FACE_HALF || HALF0) / HALF0;
const fx = (x) => FW / 2 + (x - FW / 2) * fk();
function mulHex(c, sk) {
  const a = parseInt(c.slice(1), 16), b = parseInt(sk.slice(1), 16);
  return '#' + [16, 8, 0].map((k) => Math.round((((a >> k) & 255) * ((b >> k) & 255)) / 255).toString(16).padStart(2, '0')).join('');
}
const tone = (c) => (SKIN && /^#[0-9a-f]{6}$/i.test(c) ? mix(mulHex(c, SKIN), c, 0.3) : c);
// 눈꺼풀 곡선을 바깥 법선(side: -1 위 · +1 아래) 쪽으로 off0 ~ off1 만큼 민 띠 + 눈꼬리 쪽 연장 (자리 마스크 모양, 음수 = 눈 안쪽)
function lidZone(P, i, pts, side, off0, off1, tail = 0) {
  const out = EYES[i][1], N = 20, A = [], B = [];
  for (let k = 0; k <= N; k++) {
    const [p, n] = lidAt(pts, k / N, side), o1 = typeof off1 === 'function' ? off1(p) : off1;
    A.push([p[0] + n[0] * off0, p[1] + n[1] * off0]);
    B.push([p[0] + n[0] * o1, p[1] + n[1] * o1]);
  }
  const [tp] = lidAt(pts, 1, side);
  P.moveTo(A[0][0] - out * 6, A[0][1]);
  A.forEach(([x, y]) => P.lineTo(x, y));
  if (tail) P.lineTo(tp[0] + out * tail, tp[1] + side * tail * 0.45);
  for (let k = B.length - 1; k >= 0; k--) P.lineTo(B[k][0], B[k][1]);
  P.closePath();
}
const ZONE = {
  // 눈 위(아이홀): 윗눈꺼풀 ~ 눈썹 아래 (큰 눈은 눈꺼풀 위 24 이상 확보)
  lid: () => { const P = new Path2D(); for (const i of [0, 1]) { const { up } = lidsOf(i); lidZone(P, i, up, -1, -3, (p) => Math.max(24, p[1] - (BROW_Y + 18)), 30); } return P; },
  // 눈 아래 · 애굣살: 아랫눈꺼풀 바로 밑 띠
  under: () => { const P = new Path2D(); for (const i of [0, 1]) { const { lo } = lidsOf(i), { sy } = eyeG(i); lidZone(P, i, lo, 1, -2, 26 * Math.max(0.8, sy), 16); } return P; },
  aegyo: () => { const P = new Path2D(); for (const i of [0, 1]) { const { lo } = lidsOf(i), { sy } = eyeG(i); lidZone(P, i, lo, 1, -2, 22 * Math.max(0.8, sy), 8); } return P; },
  // 볼: 얼굴 아래쪽 전체에서 눈(눈 위 ~ 아랫눈꺼풀 밑 8)만 빼고 — 얼굴 밖은 paperdoll 얼굴 윤곽 마스크가 자름
  cheek: () => { const P = new Path2D(); P.rect(0, EYE_Y - 60, FW, FH); return P; },
  cheekCut: () => { const P = new Path2D(); for (const i of [0, 1]) { const { up, lo } = lidsOf(i); const N = 16; for (let k = 0; k <= N; k++) { const [p, n] = lidAt(up, k / N, -1); k ? P.lineTo(p[0] + n[0] * 4, p[1] + n[1] * 4) : P.moveTo(p[0] + n[0] * 4, p[1] + n[1] * 4); } for (let k = N; k >= 0; k--) { const [p, n] = lidAt(lo, k / N, 1); P.lineTo(p[0] + n[0] * 8, p[1] + n[1] * 8); } P.closePath(); } return P; },
  nose: (nz) => { const P = new Path2D(); P.rect(nz.x - 30, EYE_Y - 30, 60, nz.tip + 12 - (EYE_Y - 30)); return P; },
};
// 자리 안에서만 그림: fn 을 따로 그린 뒤 자리 마스크(가장자리 feather 흐림)로 자르고 얹음 — 자리 계산이 안 되면(BASE_T 없음) 그냥 그림
//   자리 마스크(흐림 포함)는 눈 모양·코 모양·캔버스 크기마다 한 번만 만들어 둠 (흐림을 매번 하면 큰 그림이 15 → 80ms)
const zoneMasks = new Map(), eyeKeys = new WeakMap(), noseKeys = new WeakMap();
let keySeq = 0;
const objKey = (map, o) => (o ? map.get(o) ?? (map.set(o, ++keySeq), keySeq) : 0);
function zoneMask(name, arg, feather, cutName, w, h) {
  const key = `${name}|${cutName || ''}|${w}x${h}|${objKey(eyeKeys, EYE_GEO)}|${objKey(noseKeys, arg)}|${feather}|${BASE_T.a}`;
  let m = zoneMasks.get(key);
  if (m) return m;
  if (zoneMasks.size > 64) zoneMasks.clear();
  m = document.createElement('canvas');
  m.width = w; m.height = h;
  const g = m.getContext('2d');
  g.setTransform(BASE_T);
  g.filter = `blur(${feather * BASE_T.a}px)`;
  g.fillStyle = '#000';
  g.fill(ZONE[name](arg));
  if (cutName) { g.globalCompositeOperation = 'destination-out'; g.fill(ZONE[cutName](arg)); }
  zoneMasks.set(key, m);
  return m;
}
function zoned(ctx, name, arg, fn, feather = 4, cutName = null) {
  if (!BASE_T || typeof document === 'undefined') return fn(ctx);
  const c = ctx.canvas, t = (zoneCanvas ||= document.createElement('canvas'));
  if (t.width !== c.width || t.height !== c.height) { t.width = c.width; t.height = c.height; }
  const g = t.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, t.width, t.height);
  g.save();
  g.setTransform(ctx.getTransform());
  fn(g);
  g.restore();
  g.save();
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(zoneMask(name, arg, feather, cutName, c.width, c.height), 0, 0);
  g.restore();
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(t, 0, 0);
  ctx.restore();
}
// 흰 언더라인: 아랫눈꺼풀 곡선 바로 안쪽 (눈이 커 보임)
function waterline(ctx, i) {
  const { lo } = lidsOf(i);
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  lidBand(ctx, lo, -1, 0.14, 0.86, (t) => 3.2 * Math.sin(Math.PI * Math.min(1, (t - 0.14) / 0.72)), 0, 1);
  ctx.restore();
}
// 한 가닥 (뿌리 굵고 끝 뾰족, 갸루 인조 속눈썹) — 선 대신 채운 모양
// 🦋 51 속눈썹 (3팀 12/24, 관리자팀 "눈동자 위로 회색 줄 · 종류가 다 똑같아 보임"):
//  뿌리 = 그림 속 굵은 윗선의 바깥 가장자리(lids.ln, 빌드가 뽑음) → 바깥 · 위로만 자람 (눈동자 · 흰자 위에는 안 그림). 색 = 눈선 색
//  종류마다 가닥 수 · 길이 · 눈꼬리 각도 · 굵기를 확실히 다르게 (코인으로 고르는 것이라 게임 크기에서도 달라 보여야 함)
const LASH51 = {
  //          n   len  tail(꼬리 쪽 길이 배)  fan(바깥으로 눕힘)  w(뿌리 굵기)  t0(시작)
  basic:     { n: 5, len: 9, tail: 1.3, fan: 0.6, w: 3.4, t0: 0.55 },
  volume:    { n: 15, len: 14, tail: 1.15, fan: 0.55, w: 4.2, t0: 0.12 },
  doll:      { n: 13, len: 19, tail: 1.05, fan: 0.25, w: 3.6, t0: 0.1 }, // 위로 곧게 · 길게 (인형)
  fox:       { n: 9, len: 10, tail: 2.6, fan: 1.25, w: 4, t0: 0.4 }, // 눈꼬리만 길게 옆으로
  cluster:   { n: 6, len: 18, tail: 1.2, fan: 0.6, w: 5.5, t0: 0.18, bundle: 3 }, // 다발 (만화)
  zigzag:    { n: 16, len: 16, tail: 1.2, fan: 0.6, w: 3.4, t0: 0.12, zig: true },
  gyarufull: { n: 17, len: 21, tail: 1.6, fan: 0.85, w: 4.6, t0: 0.08 }, // 숱 많고 길고 꼬리 쪽 크게
  colortip:  { n: 11, len: 17, tail: 1.35, fan: 0.65, w: 3.8, t0: 0.15, tip: '#ff6fb5' },
};
const LASH51_INK = 'rgb(34,4,17)';
function lashes51(ctx, m) {
  const P = LASH51[m.lashes.shape] || LASH51.basic, LA = EYE_GEO?.lashArt || {}; // lashArt = paperdoll51 이 그림 속눈썹(12/24 a1788ff)으로 그린 부분 — 코드는 건너뜀 (colortip · 아래 single 만 코드)
  for (const [i, [, out]] of EYES.entries()) {
    const g = EYE_GEO[i], ln = g?.lids?.ln ? smooth3(g.lids.ln) : lidsOf(i).up;
    for (let j = 0; j < (LA.up ? 0 : P.n); j++) {
      const t = P.n === 1 ? 0.8 : P.t0 + (j / (P.n - 1)) * (0.98 - P.t0);
      const [rp, rn] = lidAt(ln, t, -1); // rn = 바깥(위) 법선
      let L = P.len * (1 + (P.tail - 1) * Math.pow(t, 1.6));
      if (P.zig) L *= j % 2 ? 0.55 : 1.1;
      const fan = out * P.fan * (0.25 + t), dx0 = rn[0] + fan, dy0 = Math.min(rn[1], -0.25), DL = Math.hypot(dx0, dy0), dx = dx0 / DL, dy = dy0 / DL;
      const x0 = rp[0] - rn[0] * 0.8, y0 = rp[1] - rn[1] * 0.8; // 선 안으로 0.8 묻어서 뿌리 이음새가 안 보이게
      const strand = (ox, oy, Lk, wk) => {
        const ex = x0 + dx * L * Lk + ox, ey = y0 + dy * L * Lk + oy, qx = x0 + dx * L * Lk * 0.5 + out * L * 0.08, qy = y0 + dy * L * Lk * 0.55;
        if (P.tip) { const gr = ctx.createLinearGradient(x0, y0, ex, ey); gr.addColorStop(0, LASH51_INK); gr.addColorStop(0.5, LASH51_INK); gr.addColorStop(1, P.tip); ctx.fillStyle = gr; } else ctx.fillStyle = LASH51_INK;
        taper(ctx, x0, y0, qx, qy, ex, ey, P.w * wk);
      };
      if (P.bundle) { strand(0, 0, 1, 1); strand(out * 4, 3, 0.75, 0.7); strand(-out * 3, 2, 0.7, 0.6); } else strand(0, 0, 1, 1);
    }
    // 아래 속눈썹은 옛 그리기 그대로 (아랫눈꺼풀 곡선 lo 에서 아래로)
    const low = m.lashes.lower, lowN = { natural: 4, single: 1, dolllow: 6, drawn: 5 }[low] || (m.lashes.shape === 'doll' ? 5 : 0);
    if (!lowN || LA.low) continue;
    const { lo } = lidsOf(i);
    ctx.fillStyle = low === 'drawn' ? hexA('#6b4a3a', 0.85) : LASH51_INK;
    for (let j = 0; j < lowN; j++) {
      const t = lowN === 1 ? 0.75 : 0.22 + (j / (lowN - 1)) * 0.7, [lp, n0] = lidAt(lo, t, 1), c = [n0[0] + out * 0.3, Math.max(0.3, n0[1])], cl = Math.hypot(c[0], c[1]);
      const L = (low === 'dolllow' || m.lashes.shape === 'doll' ? 12 : low === 'drawn' ? 13 : 8) * (0.8 + t * 0.4), bx = lp[0] + (c[0] / cl) * 1.5, by = lp[1] + (c[1] / cl) * 1.5;
      taper(ctx, bx, by, bx + (c[0] / cl) * L * 0.5, by + (c[1] / cl) * L * 0.5, bx + (c[0] / cl) * L + out * 2, by + (c[1] / cl) * L, low === 'drawn' ? 2.6 : 3.2);
    }
  }
}
function taper(ctx, x0, y0, qx, qy, tx, ty, w) {
  const dx = tx - x0, dy = ty - y0, L = Math.hypot(dx, dy) || 1, nx = (-dy / L) * w * 0.5, ny = (dx / L) * w * 0.5;
  ctx.beginPath();
  ctx.moveTo(x0 + nx, y0 + ny);
  ctx.quadraticCurveTo(qx + nx * 0.45, qy + ny * 0.45, tx, ty);
  ctx.quadraticCurveTo(qx - nx * 0.45, qy - ny * 0.45, x0 - nx, y0 - ny);
  ctx.closePath();
  ctx.fill();
}
const eyeG = (i) => {
  const g = EYE_GEO?.[i];
  return g ? { x: g[0], y: g[1], sx: g[2] / 42, sy: g[3] / 52 } : { x: EYES[i][0], y: EYE_Y, sx: 1, sy: 1 };
};

// ── 🖌️ 아이섀도·아이라인 직접 그리기 (기획 42, 제작자 12/16 확정) ──────────────
// 저장: makeup.draw = 글자 하나 (2KB 이하) — 선마다 '도구 크기 진하기 눈 색6' + 점(눈 칸 0~1 좌표, 36진수 2글자씩) · 선끼리 ','
//   도구 l=아이라인 s=아이섀도 e=지우개 · 크기 0~4 · 진하기 0~2(섀도만) · 눈 L/R(한쪽)·B(대칭 = 두 눈) · 색 hex 6자리(지우개 000000)
//   점 u = 눈 앞머리 쪽 0 → 꼬리 쪽 1 (왼눈·오른눈 거울), v = 위 0 → 아래 1  → 대칭은 같은 점을 두 눈 칸에 그대로
// 서버 eco_makeup(schema-54)이 같은 모양 검사 · 바뀐 그림 완료 1번 = makeup_draw 250
export const DRAW_MAX = 2000;
export const DRAW_PRICE = 250;
export const DRAW_SIZES = { l: [0.006, 0.01, 0.016, 0.024, 0.034], s: [0.04, 0.07, 0.11, 0.16, 0.23], e: [0.04, 0.07, 0.11, 0.16, 0.23], b: [0.012, 0.02, 0.03, 0.045, 0.065] }; // 칸 너비 = 1 기준 지름 (b = 눈썹 펜, 눈썹 칸 기준 · 12/17)
export const DRAW_BROW_ALPHA = [0.5, 0.75, 0.95]; // 눈썹 펜 진하기
export const DRAW_ALPHA = [0.35, 0.6, 0.85]; // 섀도 진하기 연하게·보통·진하게
export const DRAW_CAT = { id: 'draw', icon: '🖌️', name: '직접 그리기', price: DRAW_PRICE };
// 선 하나 = 도구 크기 진하기 칸 색 점들 · 칸: 대문자 LRB = 눈 칸(왼·오른·둘 다), 소문자 lrb = 눈썹 칸 (12/17 눈썹 그리기)
//   l 아이라인·s 아이섀도 = 눈 칸만 · b 눈썹 펜 = 눈썹 칸만 · e 지우개 = 둘 다
const DRAW_RE = /^(?:[ls][0-4][0-2][LRB]|b[0-4][0-2][lrb]|e[0-4][0-2][LRBlrb])[0-9a-f]{6}(?:[0-9a-z]{4})+$/;
export const cleanDraw = (s) => (typeof s === 'string' && s && s.length <= DRAW_MAX && s.split(',').every((p) => DRAW_RE.test(p)) ? s : '');
export function decodeDraw(s) {
  if (!cleanDraw(s)) return [];
  return s.split(',').map((p) => ({ t: p[0], z: +p[1], a: +p[2], m: p[3], c: '#' + p.slice(4, 10), pts: Array.from({ length: (p.length - 10) / 4 }, (_, i) => [parseInt(p.slice(10 + i * 4, 12 + i * 4), 36) / 1295, parseInt(p.slice(12 + i * 4, 14 + i * 4), 36) / 1295]) }));
}
const q36 = (v) => Math.round(Math.max(0, Math.min(1, v)) * 1295).toString(36).padStart(2, '0');
export const encodeStroke = (st) => st.t + st.z + st.a + st.m + (st.t === 'e' ? '000000' : st.c.slice(1).toLowerCase()) + st.pts.map(([u, v]) => q36(u) + q36(v)).join('');
// 눈 칸 (얼굴 좌표): 눈 앞머리 안쪽 1.25R ~ 꼬리 바깥 1.9R, 눈썹 아래(위 1.5R) ~ 광대 위(아래 1.0R) · R = 눈 가로 반지름
//   eye = 실제 그림 눈 자리(paperdoll eyeGeo), 없으면 코드 눈
export function drawBox(i, eye = EYE_GEO) {
  const g0 = eye?.[i];
  const g = g0 ? { x: g0[0], y: g0[1], sx: g0[2] / 42 } : { x: EYES[i][0], y: EYE_Y, sx: 1 };
  const out = EYES[i][1], R = 42 * g.sx, BW = 3.15 * R, BH = 2.5 * R;
  const x0 = g.x - out * 1.25 * R, y0 = g.y - 1.5 * R;
  return { out, R, BW, BH, rect: [out > 0 ? x0 : x0 - BW, y0, BW, BH],
    toFace: (u, v) => [x0 + out * u * BW, y0 + v * BH], fromFace: (x, y) => [(out * (x - x0)) / BW, (y - y0) / BH] };
}
// 눈썹 칸 (얼굴 좌표): 눈썹은 코드로 그려서 늘 같은 자리 (drawBrow: 눈 가운데 x, BROW_Y) — 눈썹 앞 55 ~ 꼬리 80, 위 42 ~ 아래 24 (눈 칸과 안 겹치게)
export function drawBrowBox(i) {
  const [cx, out] = EYES[i], BW = 135, BH = 66, R = 42;
  const x0 = cx - out * 55, y0 = BROW_Y - 42;
  return { out, R, BW, BH, rect: [out > 0 ? x0 : x0 - BW, y0, BW, BH],
    toFace: (u, v) => [x0 + out * u * BW, y0 + v * BH], fromFace: (x, y) => [(out * (x - x0)) / BW, (y - y0) / BH] };
}
// 붓 한 번 (임시 캔버스 t 에): 섀도·지우개는 가장자리 부드럽게(굵기 다르게 4번 겹침 — Safari 도 되게 filter 안 씀)
function drawStroke(t, st, b) {
  const d = DRAW_SIZES[st.t][st.z] * b.BW;
  const pts = st.pts.map(([u, v]) => b.toFace(u, v));
  t.strokeStyle = t.fillStyle = st.t === 'e' ? '#000000' : st.c;
  t.lineCap = t.lineJoin = 'round';
  const passes = st.t === 'l' ? [[1, 1]] : st.t === 'b' ? [[1.25, 0.3], [1, 0.45], [0.75, 0.6]] /* 눈썹 = 살짝 파우더 */ : [1.4, 1.27, 1.14, 1.01, 0.88, 0.75, 0.62, 0.5].map((k) => [k, 0.17]);
  for (const [k, a] of passes) {
    t.globalAlpha = a;
    t.lineWidth = d * k;
    t.beginPath();
    if (pts.length === 1) { t.arc(pts[0][0], pts[0][1], (d * k) / 2, 0, Math.PI * 2); t.fill(); continue; }
    pts.forEach(([x, y], j) => (j ? t.lineTo(x, y) : t.moveTo(x, y)));
    t.stroke();
  }
  t.globalAlpha = 1;
  t.globalCompositeOperation = 'destination-in'; // 눈 칸 밖은 안 칠해짐
  t.fillRect(...b.rect);
  t.globalCompositeOperation = 'source-over';
}
const drawScratch = {};
const scratchOf = (k, W, H) => { const c = (drawScratch[k] ||= document.createElement('canvas')); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H); return x; };
// kind 's' = 섀도 층(눈 그림 밑), 'l' = 라인 층(눈 그림 위). 지우개는 그 앞에 그린 내 선만 지움 (정해진 화장은 그대로)
export function drawStrokes(ctx, draw, kind, eye = EYE_GEO) {
  const brow = kind === 'b';
  const list = decodeDraw(draw).filter((st) => st.t === kind || (st.t === 'e' && (st.m === st.m.toLowerCase()) === brow)); // 지우개는 같은 칸 종류만
  if (!list.some((st) => st.t === kind)) return;
  const T = ctx.getTransform(), W = ctx.canvas.width, H = ctx.canvas.height;
  const layer = scratchOf('layer', W, H), t = scratchOf('stroke', W, H);
  const boxes = brow ? [drawBrowBox(0), drawBrowBox(1)] : [drawBox(0, eye), drawBox(1, eye)];
  for (const st of list) {
    const M = st.m.toUpperCase();
    for (const i of M === 'B' ? [0, 1] : [M === 'L' ? 0 : 1]) {
      t.setTransform(1, 0, 0, 1, 0, 0);
      t.clearRect(0, 0, W, H);
      t.setTransform(T);
      drawStroke(t, st, boxes[i]);
      layer.globalAlpha = st.t === 's' ? DRAW_ALPHA[st.a] : st.t === 'b' ? DRAW_BROW_ALPHA[st.a] : 1;
      layer.globalCompositeOperation = st.t === 'e' ? 'destination-out' : 'source-over';
      layer.drawImage(t.canvas, 0, 0);
    }
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(layer.canvas, 0, 0);
  ctx.restore();
}

// ── 아이브로우 (모양·두께·높이·진하기·질감·앞머리 흐림) ──
// cx: 눈 가운데, out: -1 왼쪽 눈 / 1 오른쪽 눈, by: 눈썹 기준 높이
// small: 작은 얼굴 보정값 (CAT.brow.small) — 512 캔버스일 때만 넘어옴. 1024 확대 화면은 그대로
export function drawBrow(ctx, cx, out, b, by = BROW_Y, small = null) {
  const sh = BROW_SHAPES[b.shape] || BROW_SHAPES.natural;
  const a = (small ? Math.max(b.amount, small.minAmount) : b.amount) / 100;
  if (a <= 0) return;
  const L = 74 * sh.len, x0 = cx - out * 30;
  const si = small ? b.size + small.thick : b.size;
  const base = 11 * (si > 2 ? BROW_SIZE[2] * 1.3 : BROW_SIZE[si]);
  const y0 = by + BROW_POS[b.pos] + (small ? small.offsetY : 0);
  const ex = small ? small.exaggerate : 1;
  const shapeY = (t) => sh.y(0) + (sh.y(t) - sh.y(0)) * ex; // 아치 높이·꼬리 각도 과장
  const N = 24;
  const P = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    P.push({ t, x: x0 + out * L * t, y: y0 + shapeY(t), hw: (base * sh.w(t)) / 2 });
  }
  const fadeK = (t) => (b.fade ? 0.22 + 0.78 * Math.min(1, t / 0.42) : 1);
  const outline = () => {
    ctx.beginPath();
    P.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y - p.hw) : ctx.moveTo(p.x, p.y - p.hw)));
    const e = P[N];
    ctx.arc(e.x, e.y, e.hw, -Math.PI / 2, Math.PI / 2, out < 0);
    for (let i = N; i >= 0; i--) ctx.lineTo(P[i].x, P[i].y + P[i].hw);
    ctx.arc(P[0].x, P[0].y, P[0].hw, Math.PI / 2, -Math.PI / 2, out < 0);
    ctx.closePath();
  };
  const fillA = (alpha, color = b.color) => {
    const g = ctx.createLinearGradient(x0, 0, x0 + out * L, 0);
    for (const t of [0, 0.2, 0.42, 1]) g.addColorStop(t, hexA(color, alpha * fadeK(t)));
    return g;
  };
  ctx.save();
  if (b.texture === 'powder') {
    // 파우더: 흐린 면 (가장자리 번짐)
    ctx.shadowColor = hexA(b.color, a * 0.8);
    ctx.shadowBlur = 5;
    ctx.fillStyle = fillA(a * 0.92);
    outline();
    ctx.fill();
  } else {
    // 펜슬·브로우 마스카라: 연한 면 + 짧은 결
    const mascara = b.texture === 'mascara';
    ctx.fillStyle = fillA(a * (mascara ? 0.55 : 0.42));
    outline();
    ctx.fill();
    const rnd = rngOf(cx === EYE_L ? 11 : 29);
    const hair = mascara ? mix(b.color, '#ffffff', 0.35) : b.color;
    const n = Math.round(30 * sh.len * BROW_SIZE[b.size]);
    ctx.lineCap = 'round';
    ctx.lineWidth = mascara ? 2.4 : 1.7;
    for (let i = 0; i < n; i++) {
      const t = Math.min(1, (i + rnd() * 0.8) / n);
      const k = Math.min(N - 1, Math.floor(t * N));
      const p = P[k], q = P[k + 1];
      const slope = Math.atan2(q.y - p.y, (q.x - p.x) * out);
      const ang = slope - (0.55 - 0.35 * t); // 앞쪽은 위로 서고 바깥쪽은 눕는 결
      const off = (rnd() * 2 - 1) * p.hw * 0.8;
      const len = (mascara ? 6 : 7.5) * (0.8 + rnd() * 0.4);
      const sx = p.x, sy = p.y + off;
      ctx.strokeStyle = hexA(hair, a * (mascara ? 0.85 : 0.95) * fadeK(t));
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + out * Math.cos(ang) * len, sy + Math.sin(ang) * len);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ── 그리는 단계 (기획 12번 1번 표 = 실제 화장 순서) ──
// 1 베이스 → 2 컨실러 → 3 쉐딩 → 4 하이라이터 → 5 블러셔 → 6 아이브로우 → 7 아이섀도 (→ 눈 흰자)
// → 8 애교살 → 9 아이라이너 → 10 속눈썹 → 11 컬러렌즈 → 12 립 → 13 점 → 14 스티커·반짝이
// 아직 화장품이 없는 단계(베이스·컨실러·쉐딩·하이라이터·애교살·점)는 다음 버전에서 채움
// 🖼️ 화장 그림 (관리자팀 public/makeup/…) — drawFace 는 동기라 미리 불러 둠. 안 불러졌으면 그 그림만 건너뜀
const ART = new Map();
const artPath = (p) => (p[0] === '/' ? p : `/makeup/${p}.png`); // '/'로 시작 = public 경로 그대로 (펄 타일 등)
// ✨ 애굣살 펄 = 그림 세션 펄 타일 (256 투명 · 관리자팀 12/18) — 점 3개 대신 패턴으로 깔아 은은한 펄 입자
const PEARL_TILE = '/icons/fx-pearl-tile.webp', PEARL_S = 0.42; // 얼굴 512 틀에서 타일 108px = 입자 2~3px · 애굣살 띠가 좁아 3겹(자리 밀어서)으로 눈마다 입자 6~8개
function artImg(p) {
  const a = ART.get(p);
  return a && a.complete && a.naturalWidth ? a : null;
}
function loadArt(p) {
  if (typeof Image === 'undefined') return Promise.resolve(null);
  let a = ART.get(p);
  if (!a) {
    a = new Image();
    a.decoding = 'async';
    a.src = artPath(p);
    ART.set(p, a);
  }
  return a.complete ? Promise.resolve(a) : new Promise((ok) => ((a.onload = () => ok(a)), (a.onerror = () => ok(null))));
}
// 💗 페이스 스티커 자리 (제작자 12/17 "옆머리에 가려서 안 보임 → 직접 위치를") — makeup.stickerAt = [x, y] 얼굴 좌표(512×448), 옮기기는 무료
//   없으면 모양마다 처음 자리. 범위 = 얼굴 안쪽(볼·눈 밑·콧등·입가) — 서버 schema-55 도 같은 범위
export const STICKER_BOX = [96, 236, 416, 360]; // x0, y0, x1, y1 (얼굴 윤곽 안 — 12/17 격자로 잼)
// 처음 자리: 예전(볼 바깥 끝)보다 조금 안쪽 = 긴 옆머리에도 볼 위에 보이게 (12/17)
const STICKER_HOME = { heart: [EYE_R + 24, EYE_Y + 68], star: [EYE_R + 22, EYE_Y + 66], tear: [EYE_R + 26, EYE_Y + 66], hearts: [EYE_L - 14, EYE_Y + 62] };
export const stickerHome = (shape) => STICKER_HOME[shape] || [EYE_R + 28, EYE_Y + 74];
export function cleanStickerAt(a) {
  if (!Array.isArray(a) || a.length !== 2 || !a.every((n) => typeof n === 'number' && isFinite(n))) return null;
  const [x0, y0, x1, y1] = STICKER_BOX;
  return [Math.round(Math.max(x0, Math.min(x1, a[0]))), Math.round(Math.max(y0, Math.min(y1, a[1])))];
}
export const STICKER_SIZES = [[0, '보통', 1], [1, '크게', 1.4], [2, '아주 크게', 1.8]];
export const stickerAt = (m) => m.stickerAt || stickerHome(m.sticker.shape);
const IMG_STICKERS = ['butterfly', 'ribbon', 'moon', 'cherry', 'clover', 'bolt', 'crown', 'flame'];
// 쓰는 그림만 불러 두기 (화면이 그리기 전에 await) — makeup 없으면 전부
export function faceArtReady(makeup) {
  const m = makeup ? normalizeMakeup(makeup) : null;
  const want = [];
  if (!m || IMG_STICKERS.includes(m.sticker.shape)) want.push(...(m ? [`sticker/${m.sticker.shape}`] : IMG_STICKERS.map((k) => `sticker/${k}`)));
  if (!m || m.jewel.shape !== 'none') want.push(...(m ? [`jewel/${m.jewel.shape}`] : Object.keys(CAT.jewel.shape).filter((k) => k !== 'none').map((k) => `jewel/${k}`)));
  if (!m || m.piercing.shape !== 'none') want.push(...(m ? [`piercing/${m.piercing.shape}`] : Object.keys(PIERCE_EAR).filter((k) => k !== 'none').map((k) => `piercing/${k}`)));
  if (!m || (m.aegyo.shape !== 'none' && m.aegyo.glow !== 'nopearl')) want.push(PEARL_TILE);
  if (!m || m.piercing.face !== 'noface') want.push(...(m ? [`piercing/${m.piercing.face}`] : Object.keys(PIERCE_FACE).filter((k) => k !== 'noface').map((k) => `piercing/${k}`)));
  return Promise.all(want.map(loadArt));
}
export function nailArtReady() {
  return Promise.all(['nail/hand-bare', ...Object.keys(CAT.nail.shape).filter((k) => k !== 'none').flatMap((k) => Object.keys(NAIL_LEN).map((l) => nailMaskKey(l, k))), ...Object.keys(NAIL_ART).filter((k) => k !== 'noart').map(nailArtKey)].map(loadArt));
}
// 얼굴 피어싱 자리 [x, y, 너비, 기울기] (얼굴 512×448 좌표)
export const PIERCE_AT = { nose_stud: [270, 283, 13, 0], nose_ring: [266, 291, 17, 0], lip_stud: [280, 350, 9, 0], lip_ring: [272, 337, 18, 0], brow_bar: [EYE_R + 46, BROW_Y - 8, 36, -0.7], brow_ring: [EYE_R + 52, BROW_Y + 4, 24, 0.2] };
// 귀 피어싱 (paperdoll이 인형 귓불에 그림) — 그림 키
export const piercingEar = (makeup) => { const s = makeup?.piercing?.shape; return s && s !== 'none' && PIERCE_EAR[s] ? `piercing/${s}` : null; };
export { putArt, artImg };
function putArt(ctx, p, x, y, w, rot = 0, flip = false) {
  const im = artImg(p);
  if (!im) return;
  const h = (w * im.naturalHeight) / im.naturalWidth;
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(im, -w / 2, -h / 2, w, h);
  ctx.restore();
}

const STAGES = [
  ['base', (ctx, m) => {
    // 파데 질감: 매트 = 살짝 보송한 막, 세미 = 광대만 은은, 물광 = 볼·이마·콧등 윤기
    const f = m.foundation.shape;
    if (f === 'matte') softBlob(ctx, FW / 2, 250, 240, 200, '#fff6ee', 0.18);
    if (f === 'semi') for (const x of [96, FW - 96]) softBlob(ctx, x, 262, 46, 26, '#ffffff', 0.22);
    if (f === 'dewy') {
      for (const x of [92, FW - 92]) softBlob(ctx, x, 258, 52, 30, '#ffffff', 0.38);
      softBlob(ctx, FW / 2, 92, 90, 30, '#ffffff', 0.3);
      softBlob(ctx, FW / 2, 248, 3.5, 22, '#ffffff', 0.35); // 물광 콧대도 가늘게 (12/14)
    }
  }],
  // 코 (점 하나) — 2D 실제 그림은 코가 그려져 있어 이 단계는 안 씀
  ['nosedot', (ctx) => {
    ctx.fillStyle = 'rgba(120,60,60,0.25)';
    ctx.beginPath();
    ctx.ellipse(FW / 2, 280, 4, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }],
  ['concealer', () => {}],
  ['shading', (ctx, m) => {
    // 쉐딩: 얼굴 옆선·턱선 (갈색 그림자)
    const c = m.contour.shape, a = m.contour.amount / 100, col = tone('#8a5a4a'), k = fk();
    if (c === 'side' || c === 'both') for (const [x, rot] of [[fx(22), 0.2], [fx(FW - 22), -0.2]]) softBlob(ctx, x, 230, 40 * k, 120, col, 0.32 * a, rot); // R5: 얼굴 옆선 자리 = 얼굴 반폭 비율 · R3 곱하기 색
    if (c === 'jaw' || c === 'both') softBlob(ctx, FW / 2, 410, 200 * k, 34, col, 0.28 * a);
  }],
  ['highlight', (ctx, m) => {
    const h = m.highlight.shape, a = m.highlight.amount / 100, W = '#ffffff';
    if (h === 'cheek' || h === 'all') for (const x of [88, FW - 88]) softBlob(ctx, x, 262, 40, 20, W, 0.55 * a, x < FW / 2 ? -0.3 : 0.3);
    // 미간 (관리자팀 12/18: '이마'는 긴 앞머리에 다 가려 안 보였음 → 앞머리 밑 미간으로, 저장 키는 forehead 그대로 — 서버·예전 저장값 호환)
    if (h === 'forehead' || h === 'all') softBlob(ctx, FW / 2, EYE_Y - 18, 14, 22, W, 0.75 * a);
    if (h === 'chin' || h === 'all') softBlob(ctx, FW / 2, 392, 26, 14, W, 0.5 * a);
    if (h === 'browbone' || h === 'all') for (const [cx, out] of EYES) softBlob(ctx, cx + out * 34, BROW_Y + 26, 28, 13, W, 0.8 * a); // 앞머리에 가려 안 보였음 → 조금 아래·진하게 (3팀 12/18)
  }],
  ['noseFx', (ctx, m, small, opts) => {
    // 👃 코 화장 (제작자 12/18 "코 하이라이트·쉐딩·갸루 코가 코 자리와 안 맞음"): 코 모양 그림 자리(opts.nose: 가운데 x · 코끝 tip)에 맞춤
    //   실제 그림에선 코 그림 위(7층)에 그려서 코 그림 피부에 덮이지 않음. 코드 얼굴은 예전 자리 그대로 (tip 286)
    const n = m.nose.shape, na = m.nose.amount / 100;
    if (n === 'none') return;
    const nz = opts?.nose || { x: FW / 2, tip: 286 }, { x, tip } = nz, W = '#ffffff', col = tone('#8a5a4a');
    const top = EYE_Y - 14, mid = (top + tip - 18) / 2, half = (tip - 18 - top) / 2;
    zoned(ctx, 'nose', nz, (ctx) => { // R1: 코 자리
    if (n === 'shade' || n === 'both' || n === 'gyarunose') {
      for (const d of [-1, 1]) softBlob(ctx, x + d * 13, mid + 4, 6, half, col, 0.2 * na); // 콧대 양옆 (위는 눈썹 쪽으로 옅게)
      softBlob(ctx, x, tip + 3, 16, 4, col, 0.18 * na); // 코끝 밑 그늘
    }
    if (n === 'hl' || n === 'both' || n === 'gyarunose') {
      softBlob(ctx, x, mid, 3.2, half, W, 0.55 * na); // 콧대: 가는 한 줄
      softBlob(ctx, x, tip - 12, 4.5, 4, W, (n === 'gyarunose' ? 0.85 : 0.65) * na); // 코끝
    }
    if (n === 'gyarunose') { softBlob(ctx, x, tip - 9, 24, 12, '#ff8fb8', 0.65 * na); softBlob(ctx, x, tip - 12, 6, 4.5, W, 0.9 * na); } // 갸루 코: 코끝 핑크·반짝
    }, 3);
  }],
  ['blush', (ctx, m) => {
    const { shape } = m.blush, color = tone(m.blush.color), a = m.blush.amount / 100;
    const k = { s: 0.8, m: 1, lg: 1.25 }[m.blush.area] || 1;
    zoned(ctx, 'cheek', null, (ctx) => { // R1: 볼 자리(눈 빼고) · R5: 가로는 얼굴 너비 비율 · R3 곱하기 색
    ctx.translate(FW / 2, CHEEK_Y);
    ctx.scale(k * fk(), k);
    ctx.translate(-FW / 2, -CHEEK_Y);
    if (shape === 'yopparai') {
      softBlob(ctx, FW / 2, EYE_Y + 72, 230, 26, color, 0.6 * a); // 눈밑 가로 (취한 듯)
    } else if (shape === 'czone') {
      for (const [x, rot] of [[44, -0.9], [FW - 44, 0.9]]) softBlob(ctx, x, EYE_Y + 10, 60, 24, color, 0.6 * a, rot);
    } else if (shape === 'heartblush') {
      for (const x of [86, FW - 86]) {
        ctx.globalAlpha = 0.55 * a;
        heart(ctx, x, CHEEK_Y - 4, 64, color);
        ctx.globalAlpha = 1;
      }
    } else if (shape === 'round') {
      softBlob(ctx, 82, CHEEK_Y, 54, 38, color, 0.75 * a);
      softBlob(ctx, FW - 82, CHEEK_Y, 54, 38, color, 0.75 * a);
    } else if (shape === 'slant') {
      softBlob(ctx, 74, CHEEK_Y - 12, 64, 28, color, 0.7 * a, 0.5);
      softBlob(ctx, FW - 74, CHEEK_Y - 12, 64, 28, color, 0.7 * a, -0.5);
    } else if (shape === 'nose') {
      softBlob(ctx, FW / 2, 284, 230, 42, color, 0.6 * a);
      softBlob(ctx, FW / 2, 282, 60, 26, color, 0.55 * a);
    }
    }, 6, 'cheekCut');
  }],
  ['brow', (ctx, m, small) => {
    for (const [cx, out] of EYES) drawBrow(ctx, cx, out, m.brow, BROW_Y, small ? CAT.brow.small : null);
  }],
  ['shadow', (ctx, m) => {
    // 💄 제작자 12/16 "발라도 차이가 거의 안 보임" → 진하기 ×1.45 · 크기 ×1.3 (실제 그림 눈꺼풀·앞머리에 가려지는 몫까지)
    const { shape, dir, pearl } = m.shadow, color = tone(m.shadow.color), a = Math.min(1.45, (m.shadow.amount / 100) * 1.45);
    // ⬇️ 눈 밑 섀도 (제작자 12/18 "눈 위 / 눈 밑 두 칸" · 기획 48 #4): 아랫눈꺼풀 곡선 바로 밑, 눈꼬리 쪽이 진하게 번짐
    // shadow.low = 'low' (눈 밑도): 같은 색·진하기로 아랫눈꺼풀 밑 — 기획 48 확정 '따로 값 없음'
    if (m.shadow.low === 'low' && shape !== 'none') zoned(ctx, 'under', null, (ctx) => { // R1: 눈 아래 자리
      const ua = Math.min(1, a / 1.45), uc = shape === 'deep' ? mix(color, '#000000', 0.15) : color;
      for (const i of [0, 1]) {
        const { lo } = lidsOf(i);
        ctx.fillStyle = hexA(uc, 0.55 * ua);
        smudged(ctx, hexA(uc, 0.7 * ua), 7, () => lidBand(ctx, lo, 1, 0.12, 1, (t) => 11 * (0.35 + 0.65 * t) * Math.min(1, (1 - t) * 6 + 0.3), 0, 1));
      }
    }, 3);
    if (shape === 'none') return;
    zoned(ctx, 'lid', null, (ctx) => { // R1: 눈 위(아이홀) 자리 — 펄도 이 안
    const D = ({ lid: [8, -28, 66, 44], wide: [18, -22, 86, 34], up: [4, -40, 54, 58], tail: [30, -22, 60, 40] }[dir] || [8, -28, 66, 44]).map((v, i) => (i >= 2 ? v * 1.3 : v));
    for (const [ei, [, out]] of EYES.entries()) {
      const { x: cx, y: EYE_Y } = eyeG(ei); // 눈 모양마다 눈 자리 따라감 (3팀 12/18)
      const [dx, dy, rx, ry] = D;
      if (shape === 'grad3') {
        softBlob(ctx, cx + out * dx, EYE_Y + dy - 10, rx * 1.15, ry * 1.2, mix(color, '#ffffff', 0.55), Math.min(1, 0.55 * a)); // 베이스
        softBlob(ctx, cx + out * dx, EYE_Y + dy, rx * 0.85, ry * 0.8, color, Math.min(1, 0.7 * a)); // 메인
        softBlob(ctx, cx + out * (dx + 26), EYE_Y - 8, 39, 31, mix(color, '#000000', 0.35), Math.min(1, 0.75 * a)); // 포인트 (꼬리 쪽)
      } else {
        softBlob(ctx, cx + out * dx, EYE_Y + dy, rx, ry, shape === 'deep' ? mix(color, '#000000', 0.22) : color, Math.min(1, (shape === 'deep' ? 0.85 : 0.65) * a)); // 진하게 = 한 톤 어둡게 (앞머리 아래 보이는 띠에서 은은하게와 구별) // 💄 12/16 2차: 은은 0.5 → 0.65
        if (shape === 'soft') softBlob(ctx, cx + out * (dx + 6), EYE_Y + dy + 10, rx * 0.7, ry * 0.55, color, Math.min(1, 0.4 * a)); // 눈꺼풀 가까이 한 겹 더 (앞머리에 덜 가려지게)
        if (shape === 'deep') {
          softBlob(ctx, cx + out * 30, EYE_Y - 10, 47, 39, color, Math.min(1, 0.7 * a));
          // 진하게 = 눈 바로 위·꼬리까지 더 어둡게 — 앞머리에 가려 은은하게와 똑같아 보였음 (3팀 12/18 버튼 전수 검사)
          softBlob(ctx, cx + out * (dx + 14), EYE_Y - 4, rx * 0.9, 22, mix(color, '#000000', 0.3), Math.min(1, 0.75 * a));
        }
      }
      if (pearl !== 'nopearl') {
        const rnd = rngOf(ei ? 5 : 3);
        for (let i = 0; i < (pearl === 'sparkle' ? 14 : 22); i++) {
          const x = cx + out * dx + (rnd() * 2 - 1) * rx * 0.7, y = EYE_Y + dy + (rnd() * 2 - 1) * ry * 0.6;
          if (pearl === 'sparkle' && i % 3 === 0) star(ctx, x, y, 4.5, '#fff6c4');
          else {
            ctx.fillStyle = `rgba(255,255,255,${pearl === 'sparkle' ? 0.9 : 0.55})`;
            ctx.beginPath();
            ctx.arc(x, y, pearl === 'sparkle' ? 2.2 : 1.6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
    }, 5);
  }],
  ['drawBrow', (ctx, m) => drawStrokes(ctx, m.draw, 'b')], // ✏️ 내가 그린 눈썹 (12/17)
  ['drawShadow', (ctx, m) => drawStrokes(ctx, m.draw, 's')], // 🖌️ 내가 그린 섀도 (기획 42)
  ['eyeBase', (ctx) => {
    ctx.fillStyle = '#ffffff';
    for (const [cx] of EYES) {
      ctx.beginPath();
      ctx.ellipse(cx, EYE_Y, 40, 50, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }],
  ['aegyo', (ctx, m) => {
    // 💗 애굣살 (제작자 12/18 "눈 밑 선이 부자연스러움" · 기획 48 #5): 아랫눈꺼풀 곡선을 따라 휘는 띠 (가운데 두껍고 양끝 얇게)
    //   밝은 베이지핑크 펄 + 위쪽 반짝 한 줄 + (라인·진하게) 아래 옅은 브라운 그림자 선 — 볼록해 보이게
    const sh = m.aegyo.shape, a = m.aegyo.amount / 100;
    if (sh === 'none') return;
    const deep = sh === 'deep';
    // 색 3개 (기획 48 4-3: 베이지핑크 · 샴페인 · 핑크) — 진하게는 한 톤 진하게 · 펄 켜기/끄기
    const col = { beige: deep ? '#ffc4cc' : '#ffd8cf', champ: deep ? '#efc9a2' : '#f6dcc0', pink: deep ? '#ff9ec2' : '#ffbad0' }[m.aegyo.tone] || (deep ? '#ffc4cc' : '#ffd8cf');
    const glow = m.aegyo.glow !== 'nopearl';
    zoned(ctx, 'aegyo', null, (ctx) => { // R1: 애굣살 자리
    for (const i of [0, 1]) {
      const { lo } = lidsOf(i), { sy } = eyeG(i);
      const H = (deep ? 15 : 12) * Math.max(0.8, sy), bell = (t) => Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.1) / 0.8)));
      ctx.fillStyle = hexA(col, Math.min(1, (deep ? 0.95 : 0.75) * a));
      smudged(ctx, hexA(col, 0.8 * a), 6, () => lidBand(ctx, lo, 1, 0.1, 0.9, (t) => H * (0.35 + 0.65 * bell(t)), 0, 0.5));
      if (glow) { ctx.fillStyle = hexA('#ffffff', 0.55 * a); // 펄 띠 (위쪽 반짝)
      smudged(ctx, 'rgba(255,255,255,0.6)', 3, () => lidBand(ctx, lo, 1, 0.22, 0.78, (t) => 2.6 * bell(t), 0, 3)); }
      const tile = glow && artImg(PEARL_TILE);
      if (tile) { // 펄 입자 = 애굣살 띠 모양 그대로 타일을 깔음 (눈마다 타일 자리를 밀어 좌우가 똑같지 않게)
        ctx.save(); ctx.globalAlpha = Math.min(1, (deep ? 1 : 0.9) * a);
        for (const [dx, dy] of [[0, 0], [37, 23], [71, 52]]) {
          const pat = ctx.createPattern(tile, 'repeat');
          if (!pat) break;
          if (typeof DOMMatrix !== 'undefined') pat.setTransform(new DOMMatrix().translateSelf(i * 41 + dx, i * 17 + dy).scaleSelf(PEARL_S));
          ctx.fillStyle = pat;
          lidBand(ctx, lo, 1, 0.12, 0.88, (t) => H * (0.3 + 0.7 * bell(t)), 0, 0.5);
        }
        ctx.restore();
      } else if (EYE_GEO && glow) for (const t of [0.3, 0.52, 0.72]) { /* 타일을 못 불러왔을 때만 예전 점 */ const [p, n] = lidAt(lo, t, 1); star(ctx, p[0] + n[0] * 6, p[1] + n[1] * 6, 2.6, '#ffffff'); }
      if (sh === 'line' || deep) {
        ctx.fillStyle = hexA('#a86e5e', (deep ? 0.6 : 0.42) * a);
        smudged(ctx, hexA('#a86e5e', 0.35 * a), 3, () => lidBand(ctx, lo, 1, 0.16, 0.84, (t) => (deep ? 2.8 : 2.1) * bell(t), 0, 0.5 + H * 0.92));
      }
    }
    }, 3);
  }],
  ['liner', (ctx, m) => {
    // ✒️ 아이라인 (제작자 12/18 "눈과 싱크 안 맞음 · 같은 굵기 선이라 부자연스러움" · 기획 48 R4)
    //   윗눈꺼풀 곡선 위에 붙는 띠: 앞머리 30% → 가운데 100% → 꼬리 120% → 끝 0 (꼬리 있는 모양은 꼬리로 이어짐) + 같은 색 번짐 한 겹
    const s = m.liner.shape;
    const k = { thin: 0.7, mid: 1, bold: 1.4 }[m.liner.weight] || 1;
    const lw = ({ none: 4, basic: 4.5, cat: 6.5, gyaru: 7.5, tight: 6, puppy: 6.5, double: 6.5, graphic: 5.5 }[s] || 6) * (s === 'none' ? 1 : k) * (EYE_GEO ? (EYE_GEO.v51 && s === 'graphic' ? 1.5 : 1) : 1.3);
    const ink = s === 'none' ? INK : m.liner.color;
    const glitter = s !== 'none' && ink === '#d8c8ff';
    // 꼬리 방향 (눈 크기 기준 길이 dx·높이 dy, 위 = -) — 갸루: 수평 길게 · 고양이: 위로 · 강아지: 아래로
    const WING = { cat: [30, -14], graphic: [30, -14], double: [30, -14], gyaru: [36, -3], puppy: [30, 12], basic: [12, -4] }[s];
    for (const [i, [, out]] of EYES.entries()) {
      const { lo } = lidsOf(i), { sx, sy } = eyeG(i), lnI = EYE_GEO?.v51 && EYE_GEO[i]?.lids?.ln, up = lnI ? smooth3(lnI) : lidsOf(i).up; // 51 눈: 그림 속 굵은 윗선 바깥에서 (dolly 눈동자 위로 줄이 지나가지 않게, 관리자팀 12/24)
      const tailW = WING ? 0.95 : 0;
      const w = (t) => lw * (t < 0.5 ? 0.3 + 1.4 * t : t < 0.85 ? 1 + ((t - 0.5) / 0.35) * 0.2 : 1.2 - ((t - 0.85) / 0.15) * (1.2 - tailW));
      ctx.fillStyle = ink;
      const draw = () => {
        lidBand(ctx, up, -1, 0.02, 1, w, lw * 0.25);
        if (s === 'tight') lidBand(ctx, up, 1, 0.08, 0.96, (t) => lw * 0.5 * Math.sin(Math.PI * Math.min(1, (t - 0.08) / 0.88)) + 0.6, 0); // 점막 채우기: 눈꺼풀 안쪽
        if (WING) {
          const [P] = lidAt(up, 1, -1), [Q, nq] = lidAt(up, 0.8, -1), wq = w(0.8) - lw * 0.25;
          const T = [P[0] + out * WING[0] * sx * 1.15, P[1] + WING[1] * Math.max(0.8, sy) * 1.15];
          const top = [Q[0] + nq[0] * wq, Q[1] + nq[1] * wq];
          ctx.beginPath();
          ctx.moveTo(top[0], top[1]);
          ctx.quadraticCurveTo((top[0] + T[0]) / 2, Math.min(top[1], T[1]) - 1, T[0], T[1]);
          ctx.quadraticCurveTo((P[0] + T[0]) / 2, (P[1] + T[1]) / 2 + 1.5, P[0], P[1] + 1);
          ctx.lineTo(Q[0], Q[1]);
          ctx.closePath();
          if (s === 'graphic') {
            ctx.strokeStyle = ink;
            ctx.lineWidth = (EYE_GEO?.v51 ? 5.2 : 2.6) * k; // 51: 굵고 진하게 (게임 크기에서도 빈 윙이 보이게)
            ctx.lineJoin = 'round';
            ctx.stroke();
          } else ctx.fill();
          if (s === 'double') {
            // 투 윙: 아래 꼬리 한 줄 더 (아랫눈꺼풀 꼬리 쪽에서)
            const [R, nr] = lidAt(lo, 0.9, 1);
            ctx.beginPath();
            ctx.moveTo(R[0] + nr[0] * 1, R[1] + nr[1] * 1);
            ctx.lineTo(R[0] + out * 22 * sx, R[1] + 8);
            ctx.lineTo(R[0] + nr[0] * 3.2 * k, R[1] + nr[1] * 3.2 * k);
            ctx.closePath();
            ctx.fill();
          }
          if (s === 'gyaru') {
            // 갸루 아래: 눈꼬리 1/3 만 (점점 굵게) + 위 꼬리 끝과 삼각형으로 이음 (기획 48 2-3)
            lidBand(ctx, lo, 1, 0.6, 1, (t) => lw * 0.55 * ((t - 0.6) / 0.4), 0.5);
            const [R] = lidAt(lo, 1, 1);
            ctx.beginPath();
            ctx.moveTo(R[0], R[1]);
            ctx.lineTo(T[0], T[1]);
            ctx.lineTo(R[0] + out * 2, R[1] + lw * 0.45);
            ctx.closePath();
            ctx.fill();
          }
        }
      };
      smudged(ctx, hexA(ink, 0.35), 2.2, draw); // 번짐 한 겹 + 부드러운 가장자리
      draw();
      if (s === 'gyaru' && EYE_GEO) {
        waterline(ctx, i);
        ctx.fillStyle = ink;
      }
      if (glitter) {
        const rnd = rngOf(i ? 13 : 9);
        for (let j = 0; j < 10; j++) {
          const t = 0.1 + rnd() * 0.85, [p, n] = lidAt(up, t, -1);
          star(ctx, p[0] + n[0] * w(t) * 0.5, p[1] + n[1] * w(t) * 0.5, 3.2, '#ffffff');
        }
      }
    }
  }],
  ['drawLiner', (ctx, m) => drawStrokes(ctx, m.draw, 'l')], // 🖌️ 내가 그린 아이라인 (기획 42)
  ['lashes', (ctx, m) => {
    if (EYE_GEO?.v51) return lashes51(ctx, m); // 51 새 아바타 눈 (paperdoll51 eyeGeo51) — 옛 그림 눈은 아래 그대로
    const s = m.lashes.shape;
    const n = (EYE_GEO ? { basic: 3, volume: 6, doll: 7, fox: 6, cluster: 5, zigzag: 8, gyarufull: 8, colortip: 7 } : { basic: 3, volume: 6, doll: 8, fox: 6, cluster: 5, zigzag: 9, gyarufull: 11, colortip: 8 })[s] || 3;
    const len = ({ basic: 14, volume: 18, doll: 22, fox: 16, cluster: 22, zigzag: 18, gyarufull: 26, colortip: 22 }[s] || 14) * (EYE_GEO ? 0.8 : 1);
    ctx.lineCap = 'round';
    for (const [i, [, out]] of EYES.entries()) {
      const { up, lo } = lidsOf(i); // 🦋 뿌리 = 윗눈꺼풀 곡선 위 (3팀 12/18 "속눈썹이 눈과 싱크 안 맞음")
      const lk = EYE_GEO ? 0.75 : 1; // 실제 그림 눈 위에선 가늘게 (굵은 검은 띠 방지)
      ctx.lineWidth = (s === 'basic' ? 4 : s === 'cluster' ? 5.5 : 3.5) * lk;
      for (let j = 0; j < n; j++) {
        const t = s === 'basic' ? 0.72 + j * 0.1 : 0.35 + (j / (n - 1)) * 0.6;
        const [rp, rn] = lidAt(up, 0.15 + t * 0.82, -1);
        const fan = EYE_GEO ? out * (0.35 + t * 1.1) : out * 0.5 * t; // 실제 눈: 부채처럼 바깥으로 눕힘
        const x0 = rp[0] + rn[0] * 1.5, y0 = rp[1] + rn[1] * 1.5;
        let L = len;
        if (s === 'fox') L = len * (0.5 + t * 1.1); // 끝으로 갈수록 길게
        if (s === 'zigzag') L = len * (j % 2 ? 0.65 : 1.1);
        if (EYE_GEO && (s === 'gyarufull' || s === 'doll' || s === 'volume')) L = len * (0.8 + t * 0.7); // 눈꼬리 쪽이 길게
        const dx = rn[0] + fan, dy = rn[1] - 0.2;
        const tip = [x0 + dx * L + out * 4, y0 + dy * L];
        if (s === 'colortip') {
          const g = ctx.createLinearGradient(x0, y0, tip[0], tip[1]);
          g.addColorStop(0, INK);
          g.addColorStop(0.55, INK);
          g.addColorStop(1, '#ff6fb5');
          ctx.strokeStyle = g;
        } else ctx.strokeStyle = INK;
        if (EYE_GEO) {
          // 실제 그림 눈: 가닥 + 끝 뾰족 (부채처럼 바깥으로)
          ctx.fillStyle = ctx.strokeStyle;
          { const DL = Math.hypot(dx, dy); taper(ctx, x0, y0, x0 + (dx / DL) * L * 0.5, y0 + (dy / DL) * L * 0.75, x0 + (dx / DL) * L + out * 3, y0 + (dy / DL) * L, ctx.lineWidth * 2.8); }
        } else {
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.quadraticCurveTo(x0 + dx * L * 0.6, y0 + dy * L * 0.6, tip[0], tip[1]);
          ctx.stroke();
        }
        if (s === 'cluster') {
          // 다발: 끝을 2갈래로
          ctx.lineWidth = 2.5 * lk;
          ctx.beginPath();
          ctx.moveTo(x0 + dx * L * 0.6, y0 + dy * L * 0.6);
          ctx.lineTo(tip[0] - out * 6, tip[1] + 4);
          ctx.stroke();
          ctx.lineWidth = 5.5 * lk;
        }
      }
      const low = m.lashes.lower;
      const lowN = { natural: 4, single: 1, dolllow: 6, drawn: 5 }[low] || (s === 'doll' ? 5 : 0);
      ctx.strokeStyle = low === 'drawn' ? hexA('#6b4a3a', 0.8) : INK;
      ctx.lineWidth = (low === 'drawn' ? 1.6 : 2.5) * lk;
      ctx.fillStyle = ctx.strokeStyle;
      if (EYE_GEO && lowN > 1 && m.liner.shape !== 'gyaru') { waterline(ctx, i); ctx.fillStyle = ctx.strokeStyle; } // 아래 속눈썹 + 흰 언더라인
      for (let j = 0; j < lowN; j++) {
        const t = lowN === 1 ? 0.75 : 0.22 + (j / (lowN - 1)) * 0.7;
        const [lp, ln] = lidAt(lo, t, 1), c = [ln[0] + out * 0.25, ln[1]], cl = Math.hypot(c[0], c[1]);
        const ca = c[0] / cl, sa = c[1] / cl, x0 = lp[0], y0 = lp[1]; // 뿌리 = 아랫눈꺼풀 곡선 위
        const L = (low === 'dolllow' || s === 'doll' ? 11 : low === 'drawn' ? 14 : 8) * (EYE_GEO ? 0.8 : 1);
        if (EYE_GEO) {
          const bx = x0 + ca * 1, by = y0 + sa * 1, ex = x0 + ca * L + out * 2, ey = y0 + sa * (L + 2);
          taper(ctx, bx, by, (bx + ex) / 2, (by + ey) / 2, ex, ey, ctx.lineWidth * 1.5);
          continue;
        }
        ctx.beginPath();
        ctx.moveTo(low === 'drawn' ? x0 + ca * 4 : x0, low === 'drawn' ? y0 + sa * 4 : y0);
        ctx.lineTo(x0 + ca * L, y0 + sa * (L + 2));
        ctx.stroke();
      }
    }
  }],
  // 👁️ 기획 50 3장 기본 눈 (3팀 12/22): 아래 속눈썹 화장이 없을 때만 — 눈꼬리 쪽 아랫눈꺼풀 라인(끝이 가늘어지는 갈색 선) + 그 밑 옅은 그늘
  //   눈 모양·크기·홍채는 그대로(저장된 얼굴이 딴사람 안 됨). 아래 속눈썹을 사면 그 화장이 대신 그려서 겹치지 않음
  ['baseEye', (ctx, m) => {
    if (!EYE_GEO || m.lashes.lower !== 'nolower') return;
    const ink = SKIN ? mix(mulHex('#6b4038', SKIN), '#4a2a2a', 0.5) : '#5a3530';
    for (const i of [0, 1]) {
      const { lo } = lidsOf(i);
      ctx.fillStyle = hexA(ink, 0.13); // 그늘: 라인 밑 4px 번짐
      smudged(ctx, hexA(ink, 0.16), 3, () => lidBand(ctx, lo, 1, 0.3, 0.97, (t) => 5 * Math.sin(Math.PI * Math.min(1, (t - 0.3) / 0.67)), 0, 3));
      ctx.fillStyle = hexA(ink, 0.92); // 라인: 눈 가운데쯤에서 시작해 눈꼬리로 굵어졌다 끝에서 다시 가늘게
      lidBand(ctx, lo, 1, 0.36, 1, (t) => 3 * Math.pow(Math.sin(Math.PI * Math.min(1, (t - 0.36) / 0.68)), 0.6), 0, 2.2);
    }
  }],
  ['lens', (ctx, m) => {
    const lens = m.lens.color;
    const K = { n: 1, l: 1.08, xl: 1.17 }[m.lens.big] || 1;
    for (const [cx, out] of EYES) {
      const cy = EYE_Y;
      const g = ctx.createLinearGradient(0, cy - 44, 0, cy + 48);
      g.addColorStop(0, '#1d1620');
      g.addColorStop(0.45, lens);
      g.addColorStop(1, m.lens.shape === 'two_tone' ? mix(lens, '#ffffff', 0.55) : hexA(lens, 0.85));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4, 33 * K, 45 * K, 0, 0, Math.PI * 2);
      ctx.fill();
      if (m.lens.shape === 'sunburst') { // 3D 코드 얼굴: 디자인 그림 대신 비슷한 무늬
        ctx.strokeStyle = hexA(mix(lens, '#ffffff', 0.5), 0.7);
        ctx.lineWidth = 1.6;
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * 16, cy + 6 + Math.sin(a) * 22);
          ctx.lineTo(cx + Math.cos(a) * 29 * K, cy + 4 + Math.sin(a) * 41 * K);
          ctx.stroke();
        }
      }
      if (m.lens.ring !== 'noring') {
        ctx.strokeStyle = m.lens.ring === 'dark' ? '#140e16' : hexA('#140e16', 0.6);
        ctx.lineWidth = m.lens.ring === 'dark' ? 5 : 2.5;
        ctx.beginPath();
        ctx.ellipse(cx, cy + 4, 32 * K, 44 * K, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#140e16';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 6, 14, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      if (m.lens.shape === 'star') {
        // 별 반짝: 위 하이라이트를 4갈래 별로 (참고 그림의 별 하이라이트)
        const x0 = cx - out * 11, y0 = cy - 14;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? 6 : 17;
          ctx.lineTo(x0 + Math.cos(a) * rr, y0 + Math.sin(a) * rr);
        }
        ctx.closePath();
      } else ctx.arc(cx - out * 11, cy - 14, 10, 0, Math.PI * 2);
      ctx.moveTo(cx + out * 10 + 4.5, cy + 20);
      ctx.arc(cx + out * 10, cy + 20, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }],
  // 렌즈 덧그림 (2D 실제 눈 그림 위에만: 테두리·방사 무늬·왕눈 링) — 코드 얼굴은 위 'lens' 가 다 그림
  ['lensfx', (ctx, m, small, opts) => {
    if (!opts?.only) return;
    const lens = m.lens.color, K = { n: 1, l: 1.08, xl: 1.17 }[m.lens.big] || 1;
    const ir = opts.iris || { dx: 0, dy: 0, k: 1 }; // 눈 모양(avatar FACE_PARTS.eyes)의 홍채 자리 — 렌즈 덧그림도 같이 옮김
    for (const [i, [cx]] of EYES.entries()) {
      ctx.save();
      ctx.translate(cx + ir.dx + (ir.mx || 0) * (i ? -1 : 1), EYE_Y + ir.dy);
      ctx.scale(ir.k, ir.k);
      ctx.translate(-cx, -EYE_Y);
      // 방사·2색 무늬는 렌즈 디자인 그림이 그림 (paperdoll lensDesign)
      if (m.lens.ring !== 'noring' || m.lens.big === 'xl') {
        if (EYE_GEO) { ctx.restore(); ctx.save(); const g = eyeG(i); ctx.beginPath(); ctx.ellipse(g.x, g.y, g.sx * 42, g.sy * 52, 0, 0, Math.PI * 2); ctx.clip(); ctx.translate(cx + ir.dx + (ir.mx || 0) * (i ? -1 : 1), EYE_Y + ir.dy); ctx.scale(ir.k, ir.k); ctx.translate(-cx, -EYE_Y); } // 테두리가 눈 밖(눈꺼풀 위)으로 안 나가게
        ctx.strokeStyle = m.lens.ring === 'dark' ? '#140e16' : hexA('#140e16', 0.55);
        ctx.lineWidth = m.lens.ring === 'dark' ? 5 : 2.5;
        ctx.beginPath();
        if (EYE_GEO) ctx.ellipse(cx + 2 * (i ? -1 : 1), EYE_Y + 6, 33 * K, 37 * K, 0, 0, Math.PI * 2); // 실제 눈: 동그란 서클렌즈 링
        else ctx.ellipse(cx, EYE_Y + 4, 30 * K, 41 * K, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }],
  ['lip', (ctx, m) => {
    const { shape } = m.lip, a = m.lip.amount / 100;
    const lc = shape === 'nude' ? mix(m.lip.color, '#e0a890', 0.6) : m.lip.color;
    const over = { o0: 1, o1: 1.08, o2: 1.16, o3: 1.25 }[m.lip.over] || 1;
    ctx.translate(FW / 2, MOUTH_Y);
    ctx.scale(over, over);
    ctx.translate(-FW / 2, -MOUTH_Y);
    // 💄 기본 립(입선)도 오버립·이너·글로스가 보이게 (3팀 12/18 버튼 전수 검사: 기본 립에서 이 7개 버튼이 아무 변화 없었음)
    if (shape === 'basic') {
      ctx.strokeStyle = hexA(lc, a);
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(FW / 2 - 16, MOUTH_Y - 2);
      ctx.quadraticCurveTo(FW / 2, MOUTH_Y + 9, FW / 2 + 16, MOUTH_Y - 2);
      ctx.stroke();
      if (m.lip.inner === 'deep') softBlob(ctx, FW / 2, MOUTH_Y + 3, 9, 4, mix(lc, '#5a0a1a', 0.5), 0.95 * a);
      const g0 = m.lip.gloss;
      if (g0 !== 'nogloss') {
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath();
        ctx.ellipse(FW / 2 - 4, MOUTH_Y + 2, 7, 2.4, -0.15, 0, Math.PI * 2);
        ctx.fill();
      }
      if (g0 === 'pearlgloss' || g0 === 'gglitter') {
        const rnd = rngOf(17);
        for (let i = 0; i < 6; i++) {
          const x = FW / 2 - 14 + rnd() * 28, y = MOUTH_Y - 1 + rnd() * 7;
          if (g0 === 'gglitter' && i % 2 === 0) star(ctx, x, y, 2.6, '#fff6c4');
          else { ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.arc(x, y, 1.3, 0, Math.PI * 2); ctx.fill(); }
        }
      }
      return;
    }
    const full = (fill) => {
      ctx.fillStyle = fill;
      ctx.beginPath(); // 윗입술 (하트 모양 큐피드 활)
      ctx.moveTo(FW / 2 - 26, MOUTH_Y);
      ctx.quadraticCurveTo(FW / 2 - 14, MOUTH_Y - 14, FW / 2, MOUTH_Y - 7);
      ctx.quadraticCurveTo(FW / 2 + 14, MOUTH_Y - 14, FW / 2 + 26, MOUTH_Y);
      ctx.quadraticCurveTo(FW / 2, MOUTH_Y + 20, FW / 2 - 26, MOUTH_Y);
      ctx.fill();
    };
    if (shape === 'gradient') softBlob(ctx, FW / 2, MOUTH_Y, 30, 16, lc, a);
    else if (shape === 'tint') {
      full(hexA(lc, 0.35 * a));
      softBlob(ctx, FW / 2, MOUTH_Y + 1, 18, 9, lc, 0.95 * a); // 틴트: 안쪽 진하게
    } else {
      full(hexA(lc, shape === 'cream' ? 0.82 * a : a));
      if (shape === 'cream') softBlob(ctx, FW / 2, MOUTH_Y + 2, 20, 8, mix(lc, '#ffffff', 0.35), 0.5 * a); // 🧁 크림: 매트와 똑같이 보였음(진하기 100에서 같은 값) → 조금 옅고 가운데 부드러운 광 (3팀 12/18)
      ctx.strokeStyle = hexA('#000000', 0.18);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(FW / 2 - 22, MOUTH_Y);
      ctx.quadraticCurveTo(FW / 2, MOUTH_Y + 3, FW / 2 + 22, MOUTH_Y);
      ctx.stroke();
    }
    if (m.lip.inner === 'deep') softBlob(ctx, FW / 2, MOUTH_Y + 1, 14, 7, mix(lc, '#5a0a1a', 0.45), 0.85 * a);
    const gloss = m.lip.gloss;
    if (shape === 'glossy' || gloss !== 'nogloss') {
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.ellipse(FW / 2 - 5, MOUTH_Y + 7, 7, 2.5, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    if (gloss === 'pearlgloss' || gloss === 'gglitter') {
      const rnd = rngOf(17);
      for (let i = 0; i < 10; i++) {
        const x = FW / 2 - 20 + rnd() * 40, y = MOUTH_Y - 4 + rnd() * 14;
        if (gloss === 'gglitter' && i % 2 === 0) star(ctx, x, y, 3, '#fff6c4');
        else {
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.beginPath();
          ctx.arc(x, y, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }],
  // 💧 기획 50 3장 기본 입술 윤기 (3팀 12/22): 글로스 화장이 없을 때만 — 아랫입술 위 부드러운 빛 + 윗입술 작은 빛점
  //   opts.lips = 입술 그림 자리 [x0, y0, x1, y1] (얼굴 좌표, paperdoll LIP_GEO). 기본 입(선)은 선 위 작은 빛만. 웃는 입(이 보임)은 안 그림
  ['baseLip', (ctx, m, _small, opts) => {
    if (m.lip.gloss !== 'nogloss' || m.lip.shape === 'glossy' || m.lip.shape === 'matte') return;
    const b = opts?.lips;
    if (!b) return;
    const [x0, y0, x1, y1] = b, w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2;
    const k = m.lip.shape === 'basic' ? 1 : 0.75; // 립 화장(크림·틴트 등)이 있으면 조금 옅게
    if (h < 8) { softBlob(ctx, cx - 3, y0 + h * 0.55, 6, 1.6, '#ffffff', 0.55 * k); return; } // 기본 입선
    softBlob(ctx, cx - w * 0.1, y0 + h * 0.74, w * 0.2, h * 0.1, '#ffffff', 0.62 * k, -0.08);
    ctx.fillStyle = `rgba(255,255,255,${0.75 * k})`;
    ctx.beginPath(); ctx.ellipse(cx - w * 0.13, y0 + h * 0.73, w * 0.06, h * 0.035 + 0.5, -0.1, 0, Math.PI * 2); ctx.fill();
    softBlob(ctx, cx + w * 0.17, y0 + h * 0.27, w * 0.05, h * 0.05, '#ffffff', 0.5 * k);
  }],
  ['mole', (ctx, m) => {
    const sh = m.mole.shape;
    if (sh === 'none') return;
    const spots = { under: [[EYE_R + 18, EYE_Y + 70]], lipside: [[FW / 2 + 36, MOUTH_Y - 6]], cheekdot: [[EYE_L - 10, EYE_Y + 96]],
      two: [[EYE_R + 18, EYE_Y + 70], [FW / 2 + 36, MOUTH_Y - 6]], three: [[EYE_R + 18, EYE_Y + 70], [FW / 2 + 36, MOUTH_Y - 6], [EYE_L - 10, EYE_Y + 96]] }[sh] || [];
    ctx.fillStyle = '#3a2a33';
    for (const [x, y] of spots) {
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2); // 3.6 → 5: 인형에서 너무 작아 안 보였음 (3팀 12/18)
      ctx.fill();
    }
  }],
  ['point', (ctx, m) => {
    // 글리터 (애교살·코끝 반짝이)
    if (m.glitter.shape === 'on') {
      const gc = m.glitter.color, w = m.glitter.where;
      const spots = { undereye: [[EYE_L, EYE_Y + 58, 40, 12], [EYE_R, EYE_Y + 58, 40, 12]], bridge: [[FW / 2, 240, 12, 34]],
        cheekbone: [[92, 258, 40, 18], [FW - 92, 258, 40, 18]], brow: [[FW / 2, 96, 70, 22]] }[w] || [];
      if (w === 'undereye') softBlob(ctx, FW / 2, 262, 14, 26, '#ffffff', 0.7);
      const r = rngOf(7);
      for (const [cx, cy, rx, ry] of spots) {
        softBlob(ctx, cx, cy, rx, ry, mix(gc, '#ffffff', 0.5), 0.8);
        for (let i = 0; i < 9; i++) {
          const x = cx - rx * 0.85 + r() * rx * 1.7, y = cy - ry * 0.5 + r() * ry;
          if (i % 3 === 0) star(ctx, x, y, 6, gc);
          else {
            ctx.fillStyle = i % 2 ? '#ffffff' : '#ffd1f0';
            ctx.beginPath();
            ctx.arc(x, y, 2.4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
    // 💎 페이스 주얼 (그림)
    const j = m.jewel.shape;
    if (j === 'rhinestone_line') for (const [x, f] of [[EYE_L, true], [EYE_R, false]]) putArt(ctx, 'jewel/rhinestone_line', x + (f ? -4 : 4), EYE_Y + 62, 84, 0, f);
    else if (j === 'pearl_line') for (const [x, f] of [[EYE_L - 58, true], [EYE_R + 58, false]]) putArt(ctx, 'jewel/pearl_line', x, EYE_Y + 10, 58, f ? 0.5 : -0.5, f);
    else if (j === 'heart_gem' || j === 'star_gem') putArt(ctx, `jewel/${j}`, EYE_L - 40, EYE_Y + 70, 48);
    else if (j === 'forehead') putArt(ctx, 'jewel/forehead', FW / 2, EYE_Y - 52, 50); // 앞머리 밑 미간 위 (이마는 앞머리에 가려서)
    // 👂 피어싱 (코·입술·눈썹 — 귀는 paperdoll drawEars)
    const pf = m.piercing.face;
    if (pf !== 'noface') {
      const [x, y, w, r] = PIERCE_AT[pf] || [];
      if (x) putArt(ctx, `piercing/${pf}`, x, y, w, r);
    }
  }],
  // 💗 페이스 스티커 — 따로 단계 (실제 그림 몸은 옆머리 위에 그림, paperdoll 8번 뒤 · 12/17)
  ['sticker', (ctx, m) => {
    const st = m.sticker.shape;
    const [x, y] = stickerAt(m);
    const k = STICKER_SIZES[m.stickerSize || 0][2];
    if (k !== 1) { ctx.translate(x, y); ctx.scale(k, k); ctx.translate(-x, -y); } // 자리(가운데)는 그대로 크기만
    if (st === 'heart') heart(ctx, x, y, 22, '#ff3d7f');
    else if (st === 'star') star(ctx, x, y, 13, '#ffd54a');
    else if (st === 'tear') {
      ctx.fillStyle = '#3a2a33';
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (st === 'hearts') {
      heart(ctx, x, y, 16, '#ff3d7f');
      heart(ctx, x - 18, y + 18, 11, '#ff7fbf');
      heart(ctx, x + 14, y + 22, 9, '#ff9ec4');
    } else if (IMG_STICKERS.includes(st)) putArt(ctx, `sticker/${st}`, x, y, 60, -0.12);
  }],
];
export const STAGE_ORDER = STAGES.map(([id]) => id);

// 캔버스 크기가 512×448의 몇 배든 같은 좌표로 그림 (확대 화면 = 2배)
// opts.only: 그릴 단계만 (예: 실제 그림 몸처럼 눈이 이미 그려져 있으면 ['blush','lip','point'])
export function drawFace(canvas, makeup, opts = {}) {
  const ctx = canvas.getContext('2d');
  const s = canvas.width / FW;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(s, 0, 0, s, 0, 0);
  const m = normalizeMakeup(makeup);
  EYE_GEO = opts.eye || null;
  SKIN = typeof opts.skin === 'string' && /^#[0-9a-f]{6}$/i.test(opts.skin) ? opts.skin : null; // R3 곱하기 색
  FACE_HALF = opts.faceHalf || null; // R5 얼굴 너비
  BASE_T = ctx.getTransform(); // R1 자리 마스크 좌표
  for (const [id, draw] of STAGES) {
    if (opts.only && !opts.only.includes(id)) continue;
    ctx.save();
    draw(ctx, m, s < 1.5, opts); // 512 캔버스 = 작은 얼굴 보정
    ctx.restore();
  }
  EYE_GEO = null;
  SKIN = FACE_HALF = BASE_T = null;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

// 모양 칩 그림 (눈썹 한쪽만)
export function drawBrowIcon(canvas, shape, color = '#3a2a33') {
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const k = canvas.width / 110;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  drawBrow(ctx, 48, 1, { shape, color, amount: 100, size: 1, pos: 1, texture: 'powder', fade: false }, 30);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

// 서버 가격표(gen-catalog)용: 카테고리마다 허용 값
export function makeupSchema() {
  return Object.fromEntries(MAKEUP_CATS.map((c) => [c.id, {
    ...(c.shape ? { shape: Object.keys(c.shape) } : {}),
    ...(c.colors ? { color: 'hex' } : {}),
    ...(c.amount ? { amount: [0, 100] } : {}),
    ...(c.size ? { size: [0, 2] } : {}),
    ...(c.pos ? { pos: [0, 2] } : {}),
    ...(c.texture ? { texture: Object.keys(c.texture) } : {}),
    ...(c.fade ? { fade: 'bool' } : {}),
    ...Object.fromEntries((c.groups || []).map((g) => [g.key, Object.keys(g.opts)])),
  }]));
}

// 💅 네일 손 미리보기 (그림 hand.png 281×512 좌표) — 손톱 자리에 모양(색 입힘) + 아트를 얹음. 먼저 await nailArtReady()
// [가운데 x, y, 기울기, 길이, 폭, 손끝] 새끼·약지·중지·검지·엄지 — hand.png 에 원래 그려진 (긴) 손톱을 픽셀로 잰 값 (12/14)
//  손끝 = 손톱 뿌리에서 손가락 방향으로 손가락 끝까지 거리 — 맨손 그림 hand-bare.png (GPT 22번, 손 윤곽·손톱 뿌리는 hand.png 와 같고 손톱만 짧음)
//  (손톱 색 g-b<16 덩어리의 무게중심·주축 방향·주축 길이·폭. 예전 값은 각도 부호가 틀리고 폭이 커서 손톱이 손가락 밖으로 나갔음)
const NAIL_TIPS = [
  [20.2, 129.6, -0.12, 45.3, 18.9, 35], [82.6, 67.5, 0.06, 52.4, 21.7, 40], [138.7, 40.8, 0.09, 55.5, 23.5, 33], [202.8, 68.3, 0.24, 53.6, 22.8, 37], [252.3, 206.3, 0.5, 61.3, 23.4, 53],
];
// 아트 텍스처 → 손톱 크기 W×H 무늬 한 장 (색 바꾸는 무늬는 고른 색으로 칠함)
function artLayer(art, id, W, H, tint) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  if (ART_WHOLE.has(id)) g.drawImage(art, 0, 0, W, id === 'french' ? H * 1.8 : H); // 프렌치: 끝 흰 띠를 길게 (뾰족한 손톱에서도 보이게)
  else {
    const t = W * 1.15 / art.naturalWidth; // 무늬 한 칸 = 손톱 폭쯤
    const p = g.createPattern(art, 'repeat');
    p.setTransform(new DOMMatrix([t, 0, 0, t, (W - art.naturalWidth * t) / 2, 0]));
    g.fillStyle = p;
    g.fillRect(0, 0, W, H);
  }
  const col = ART_FIXED.has(id) ? tint : tint || ART_ORIG[id] || '#ffffff';
  if (col) {
    g.globalCompositeOperation = ART_FIXED.has(id) ? 'multiply' : 'source-in';
    g.fillStyle = col;
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'destination-in'; // multiply가 투명한 곳까지 칠하지 않게
    if (ART_WHOLE.has(id)) g.drawImage(art, 0, 0, W, id === 'french' ? H * 1.8 : H); // 프렌치: 끝 흰 띠를 길게 (뾰족한 손톱에서도 보이게)
    else {
      const t = W * 1.15 / art.naturalWidth, p = g.createPattern(art, 'repeat');
      p.setTransform(new DOMMatrix([t, 0, 0, t, (W - art.naturalWidth * t) / 2, 0]));
      g.fillStyle = p;
      g.fillRect(0, 0, W, H);
    }
  }
  return c;
}
// 길이 (뿌리부터): 짧게 = 손끝을 살짝 넘는 정도 (맨손 위라 진짜 짧은 손톱), 길게 = 예전 긴 손 그림 손톱의 1.42배, 보통 = 그 사이
//  (12/14 전엔 손 그림 자체에 긴 손톱이 있어서 '짧게'도 그걸 덮느라 길었음)
const nailLen = (len, tip, k) => { const s = tip + 4, l = (len + 6) * 1.42; return k === 'short' ? s : k === 'long' ? l : (s + l) / 2; };
// 마스크(128×128 안의 흰 실루엣)에서 손톱이 있는 칸만 [x, y, w, h]
const MASK_BOX = new Map();
function maskBox(m) {
  if (MASK_BOX.has(m.src)) return MASK_BOX.get(m.src);
  const c = document.createElement('canvas');
  c.width = m.naturalWidth;
  c.height = m.naturalHeight;
  const g = c.getContext('2d');
  g.drawImage(m, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 60) ((x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y)));
  const box = x1 < 0 ? [0, 0, c.width, c.height] : [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
  MASK_BOX.set(m.src, box);
  return box;
}
// box: [x0, y0, x1, y1] 손 그림 좌표로 이 부분만 크게 (네일숍 '손끝 확대' — 제작자 12/13 "네일은 손가락만 크게")
export const HAND_TIPS_BOX = [-10, -44, 300, 266];
export function drawHand(canvas, nail, box = null) {
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const hand = artImg('nail/hand-bare'); // 맨손(짧은 손톱) — 네일 없음도 이 그림 그대로
  if (!hand) return;
  const TOP = 44; // 긴 손톱 끝이 캔버스 위로 잘리지 않게 손 위 여백 (손 그림 좌표)
  const [x0, y0, x1, y1] = box || [0, -TOP, hand.naturalWidth, hand.naturalHeight];
  const k = Math.min(canvas.width / (x1 - x0), canvas.height / (y1 - y0));
  ctx.setTransform(k, 0, 0, k, (canvas.width - (x1 - x0) * k) / 2 - x0 * k, (canvas.height - (y1 - y0) * k) / 2 - y0 * k);
  ctx.drawImage(hand, 0, 0);
  const pc = nailPiece(nail);
  if (!pc) return ctx.setTransform(1, 0, 0, 1, 0, 0);
  const { one, W, H, o } = pc, n = { ...BARE_MAKEUP.nail, ...(nail || {}) };
  for (const [x, y, r, len, w, tip] of NAIL_TIPS) {
    // 손톱 뿌리(큐티클) = 원래 손톱 아래 끝 (가운데에서 손가락 방향 반대로 길이/2), 거기서 손가락 방향으로 위로
    //  폭 = 원래 손톱 + 테두리 덮을 만큼, 길이 = nailLen (짧게 = 손끝 살짝 넘게)
    const fx = (w + 4) / W, fy = nailLen(len, tip, n.len) / H;
    ctx.save();
    ctx.translate(x - Math.sin(r) * (len / 2 + 1.5), y + Math.cos(r) * (len / 2 + 1.5));
    ctx.rotate(r);
    ctx.drawImage(one, (-W / 2 - o) * fx, (-H - o) * fy, one.width * fx, one.height * fy);
    ctx.restore();
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
// 손톱 한 개 그림 (마스크 모양·길이 + 색 + 아트 + 광택 + 테두리) — 손 미리보기와 인형 손(paperdoll)이 같이 씀. 먼저 await nailArtReady()
// → { one: 캔버스(테두리 여백 o 포함), W, H: 손톱 본체 크기, o } 또는 null. 손톱 끝 = 위, 뿌리 = 아래 가운데
const PIECE = new Map();
export function nailPiece(nail, plain = false, gem = null) { // plain = 광택 없이 (51 손: nail51.js 가 젤 광택을 따로 그림) · gem = 큐빅 얹기 그림(51 전용, 마스크 4배 틀 512 — 없으면 지금 그대로)
  if (typeof document === 'undefined') return null;
  const n = { ...BARE_MAKEUP.nail, ...(nail || {}) };
  const mask = n.shape !== 'none' && artImg(nailMaskKey(NAIL_LEN[n.len] ? n.len : 'mid', n.shape));
  if (!mask) return null;
  const pkey = JSON.stringify([n.shape, n.len, n.color, n.art, n.artc, plain ? 1 : 0, gem ? gem.src || 1 : 0]);
  if (PIECE.has(pkey)) return PIECE.get(pkey);
  const art = n.art && n.art !== 'noart' ? artImg(nailArtKey(n.art)) : null;
  // 손톱 하나 그림 (한 번 만들어 5개에 씀): 마스크에 바탕색 → 양옆 그늘 → 아트 → 광택 → 테두리
  const [bx, by, bw, bh] = maskBox(mask), S = 4; // 4배로 그려 가장자리 매끈하게
  const W = bw * S, H = bh * S;
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const clip = mk();
  clip.getContext('2d').drawImage(mask, bx, by, bw, bh, 0, 0, W, H);
  const body = mk(), g = body.getContext('2d');
  g.drawImage(clip, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = n.color;
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-atop';
  const sh = g.createLinearGradient(0, 0, W, 0); // 둥근 손톱처럼 양옆 살짝 그늘
  sh.addColorStop(0, 'rgba(90,30,60,0.28)');
  sh.addColorStop(0.22, 'rgba(90,30,60,0)');
  sh.addColorStop(0.78, 'rgba(90,30,60,0)');
  sh.addColorStop(1, 'rgba(90,30,60,0.32)');
  g.fillStyle = sh;
  g.fillRect(0, 0, W, H);
  if (art) {
    const pat = artLayer(art, n.art, W, H, ARTC_HEX[n.artc]);
    if (n.art === 'glitter' || n.art === 'rhinestone') {
      // 반짝이는 '더하기'(screen)로 — 바탕색 위에서 탁해지지 않게, 손톱 모양 밖은 잘라 냄
      const pg = pat.getContext('2d');
      pg.globalCompositeOperation = 'destination-in';
      pg.drawImage(clip, 0, 0);
      g.globalCompositeOperation = 'screen';
    } else g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = n.art === 'chrome' ? 0.9 : 1;
    g.drawImage(pat, 0, 0);
    g.globalAlpha = 1;
  }
  // 💎 큐빅 얹기 (51 · 관리자팀 12/24): 바탕색 · 그늘 · 아트 다음, 광택 · 테두리 전 — 마스크와 같은 칸(4배 틀)을 손톱 크기로
  if (gem) { const z = gem.naturalWidth ? gem.naturalWidth / mask.naturalWidth : gem.width / mask.naturalWidth; g.globalCompositeOperation = 'source-over'; g.drawImage(gem, bx * z, by * z, bw * z, bh * z, 0, 0, W, H); }
  // 반짝 (젤 광택) — 스티커처럼 납작해 보이지 않게
  g.globalCompositeOperation = 'source-atop';
  const gl = g.createLinearGradient(0, 0, W, 0);
  gl.addColorStop(0.18, 'rgba(255,255,255,0)');
  gl.addColorStop(0.3, 'rgba(255,255,255,0.45)');
  gl.addColorStop(0.42, 'rgba(255,255,255,0)');
  g.fillStyle = gl;
  if (!plain) g.fillRect(0, H * 0.1, W, H * 0.62);
  // 테두리: 실루엣을 진한 색으로 8방향 살짝 밀어 뒤에 깔고 그 위에 손톱
  const o = Math.round(S * 1.6), one = document.createElement('canvas');
  one.width = W + o * 2;
  one.height = H + o * 2;
  const og = one.getContext('2d');
  const line = mk(), lg = line.getContext('2d');
  lg.drawImage(clip, 0, 0);
  lg.globalCompositeOperation = 'source-in';
  lg.fillStyle = '#5a2a3e';
  lg.fillRect(0, 0, W, H);
  for (let i = 0; i < 8; i++) og.drawImage(line, o + Math.round(Math.cos((i * Math.PI) / 4) * o), o + Math.round(Math.sin((i * Math.PI) / 4) * o));
  og.drawImage(body, o, o);
  const pc = { one, W, H, o };
  if (PIECE.size > 40) PIECE.clear();
  PIECE.set(pkey, pc);
  return pc;
}

// 브라우저에선 시작할 때 스티커·주얼 그림을 미리 불러 둠 (작은 PNG 13장)
if (typeof window !== 'undefined') setTimeout(() => faceArtReady(), 0);
