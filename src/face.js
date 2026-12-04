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
export const LENS = [C('#3a2a33', '블랙'), C('#7a4a2a', '브라운'), C('#8d8f99', '그레이'), C('#4aa3ff', '블루'), C('#ff6fb5', '핑크'), C('#9b6bff', '바이올렛'), C('#3fbf9a', '에메랄드')];
const SHADOW = [C('#ff9ec4', '핑크'), C('#ffb38a', '피치'), C('#c98a5e', '브라운'), C('#c9a0ff', '라벤더'), C('#ffd54a', '골드'), C('#4a3a4a', '스모키'), C('#7fd0ff', '아쿠아')];
// 아이브로우 8색 (예전 4색 값은 그대로 남아 있어 옛 저장이 같은 색으로 보임)
const BROW = [C('#1f1a1d', '흑색'), C('#3a2a33', '흑갈'), C('#6b4a3a', '갈색'), C('#b0703f', '밝은 갈색'), C('#8d8a86', '애쉬'), C('#e8c070', '금발'), C('#ff8fb8', '핑크'), C('#f4efe8', '화이트')];
const BLUSH = [C('#ff9ec4', '핑크'), C('#ff8a7a', '코랄'), C('#ff5a7a', '레드'), C('#c9a0ff', '라벤더'), C('#ffb38a', '피치')];
const LIP = [C('#e0607e', '로즈'), C('#d9a08a', '누드'), C('#ff7a6a', '코랄'), C('#ff6fb5', '핑크'), C('#c4123a', '체리'), C('#e8202a', '레드'), C('#8a3a8a', '플럼')];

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
export const MAKEUP_CATS = [
  { id: 'lens', name: '렌즈', icon: '👁️', price: 30, shape: { basic: '기본', star: '별 반짝' }, colors: LENS },
  { id: 'shadow', name: '아이섀도', icon: '🎨', price: 25, shape: { none: '없음', soft: '은은하게', deep: '진하게' }, colors: SHADOW, amount: true },
  { id: 'liner', name: '아이라인', icon: '✒️', price: 20, shape: { none: '없음', basic: '기본', cat: '고양이 윙', gyaru: '갸루 풀라인' } },
  { id: 'lashes', name: '속눈썹', icon: '🦋', price: 30, shape: { basic: '기본', volume: '풍성', doll: '인형 속눈썹' } },
  {
    id: 'brow', name: '눈썹', icon: '〰️', price: 15, shape: opt(BROW_SHAPES), colors: BROW, amount: true,
    size: ['얇게', '보통', '두껍게'], pos: ['낮게', '보통', '높게'],
    texture: { pencil: '펜슬', powder: '파우더', mascara: '브로우 마스카라' }, fade: '앞머리 흐림',
    // 작은 얼굴(512, 방·피드 아바타)에서만 쓰는 보정 (기획 12번 3번): 두께 +1단계(두껍게는 ×1.3)·조금 아래로·모양 과장·최소 진하기
    // offsetY 12: 방 카메라(위에서 사선)로 보면 얼굴 그림 y≈125~170 줄만 앞머리 아래로 보임 → 눈썹 가운데를 ≈148 로 (눈 위 170 과 안 겹침)
    small: { thick: 1, offsetY: 12, exaggerate: 1.3, minAmount: 60 },
  },
  { id: 'blush', name: '블러셔', icon: '🌸', price: 20, shape: { none: '없음', round: '동글', slant: '사선', nose: '갸루 코블러셔' }, colors: BLUSH, amount: true },
  { id: 'lip', name: '립', icon: '💄', price: 25, shape: { basic: '기본', matte: '풀립 매트', gradient: '그라데이션', glossy: '글로시' }, colors: LIP, amount: true },
  { id: 'glitter', name: '글리터', icon: '✨', price: 40, shape: { none: '없음', on: '반짝반짝' } },
  { id: 'sticker', name: '페이스 스티커', icon: '💗', price: 15, shape: { none: '없음', heart: '하트', star: '별', tear: '눈물점', hearts: '하트 3개' } },
];
const CAT = Object.fromEntries(MAKEUP_CATS.map((c) => [c.id, c]));
// 특별 옵션 추가금 (서버 가격표 makeup:<카테고리>:<옵션>). v1 에는 없음 — v2부터 펄·글리터·붙임 속눈썹 등
export const MAKEUP_OPTION_PRICES = {};

// 맨얼굴 (클렌징 = 무료)
export const BARE_MAKEUP = {
  lens: { shape: 'basic', color: '#3a2a33' },
  shadow: { shape: 'none', color: '#ff9ec4', amount: 100 },
  liner: { shape: 'none' },
  lashes: { shape: 'basic' },
  brow: { shape: 'natural', color: '#6b4a3a', amount: 100, size: 1, pos: 1, texture: 'powder', fade: false },
  blush: { shape: 'none', color: '#ff9ec4', amount: 100 },
  lip: { shape: 'basic', color: '#e0607e', amount: 100 },
  glitter: { shape: 'none' },
  sticker: { shape: 'none' },
};
export const DEFAULT_MAKEUP = { ...BARE_MAKEUP, liner: { shape: 'basic' }, blush: { ...BARE_MAKEUP.blush, shape: 'round' } };
// 이 모양으로 바꾸는 건 "지우기"라서 무료
export const REMOVE_VALUES = { shadow: { shape: 'none' }, liner: { shape: 'none' }, blush: { shape: 'none' }, glitter: { shape: 'none' }, sticker: { shape: 'none' } };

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
  // Object.hasOwn: 'toString' 같은 값이 통과하지 않게 (서버 mk_norm 과 같은 규칙)
  if (cat.shape) out.shape = typeof v.shape === 'string' && Object.hasOwn(cat.shape, v.shape) ? v.shape : b.shape;
  if (cat.colors) out.color = typeof v.color === 'string' && /^#[0-9a-f]{6}$/i.test(v.color) ? v.color.toLowerCase() : b.color;
  if (cat.amount) out.amount = clampInt(v.amount, 0, 100, b.amount);
  if (cat.size) out.size = clampInt(v.size, 0, 2, b.size);
  if (cat.pos) out.pos = clampInt(v.pos, 0, 2, b.pos);
  if (cat.texture) out.texture = typeof v.texture === 'string' && Object.hasOwn(cat.texture, v.texture) ? v.texture : b.texture;
  if (cat.fade) out.fade = v.fade === true;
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
  return out;
}
// 기본 화장 위에 저장된 화장 얹기 (카테고리 단위)
// (예전 평평한 값이 섞여 와도 normalizeMakeup 이 카테고리별로 알아서 읽음)
export const withDefault = (m) => normalizeMakeup({ ...DEFAULT_MAKEUP, ...(m && typeof m === 'object' ? m : {}) });

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// 고른 값의 이름 (영수증용)
export function valueName(cat, v) {
  const parts = [];
  if (cat.shape) parts.push(cat.shape[v.shape]);
  if (cat.colors && !(REMOVE_VALUES[cat.id] && v.shape === REMOVE_VALUES[cat.id].shape)) parts.push(cat.colors.find((o) => o.c === v.color)?.n || '');
  if (cat.texture) parts.push(cat.texture[v.texture]);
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
const STAGES = [
  ['base', (ctx) => {
    // 코 (피부 질감·베이스 화장품은 v2+)
    ctx.fillStyle = 'rgba(120,60,60,0.25)';
    ctx.beginPath();
    ctx.ellipse(FW / 2, 280, 4, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }],
  ['concealer', () => {}],
  ['shading', () => {}],
  ['highlight', () => {}],
  ['blush', (ctx, m) => {
    const { shape, color } = m.blush, a = m.blush.amount / 100;
    if (shape === 'round') {
      softBlob(ctx, 82, CHEEK_Y, 54, 38, color, 0.75 * a);
      softBlob(ctx, FW - 82, CHEEK_Y, 54, 38, color, 0.75 * a);
    } else if (shape === 'slant') {
      softBlob(ctx, 74, CHEEK_Y - 12, 64, 28, color, 0.7 * a, 0.5);
      softBlob(ctx, FW - 74, CHEEK_Y - 12, 64, 28, color, 0.7 * a, -0.5);
    } else if (shape === 'nose') {
      softBlob(ctx, FW / 2, 284, 230, 42, color, 0.6 * a);
      softBlob(ctx, FW / 2, 282, 60, 26, color, 0.55 * a);
    }
  }],
  ['brow', (ctx, m, small) => {
    for (const [cx, out] of EYES) drawBrow(ctx, cx, out, m.brow, BROW_Y, small ? CAT.brow.small : null);
  }],
  ['shadow', (ctx, m) => {
    const { shape, color } = m.shadow, a = m.shadow.amount / 100;
    if (shape === 'none') return;
    for (const [cx, out] of EYES) {
      softBlob(ctx, cx + out * 8, EYE_Y - 28, 66, 44, color, (shape === 'deep' ? 0.85 : 0.5) * a);
      if (shape === 'deep') softBlob(ctx, cx + out * 30, EYE_Y - 10, 36, 30, color, 0.7 * a);
    }
  }],
  ['eyeBase', (ctx) => {
    ctx.fillStyle = '#ffffff';
    for (const [cx] of EYES) {
      ctx.beginPath();
      ctx.ellipse(cx, EYE_Y, 40, 50, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }],
  ['aegyo', () => {}],
  ['liner', (ctx, m) => {
    const s = m.liner.shape;
    const lw = { none: 5, basic: 8, cat: 9, gyaru: 11 }[s];
    ctx.strokeStyle = INK;
    ctx.fillStyle = INK;
    ctx.lineCap = 'round';
    for (const [cx, out] of EYES) {
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.ellipse(cx, EYE_Y + 2, 42, 52, 0, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
      if (s === 'cat' || s === 'gyaru') {
        ctx.beginPath();
        ctx.moveTo(cx + out * 34, EYE_Y - 30);
        ctx.lineTo(cx + out * (s === 'gyaru' ? 70 : 64), EYE_Y - (s === 'gyaru' ? 30 : 42));
        ctx.lineTo(cx + out * 40, EYE_Y - 12);
        ctx.fill();
      }
      if (s === 'gyaru') {
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(cx, EYE_Y, 41, 51, 0, Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();
      }
    }
  }],
  ['lashes', (ctx, m) => {
    const s = m.lashes.shape;
    const n = { basic: 3, volume: 6, doll: 8 }[s];
    const len = { basic: 14, volume: 18, doll: 22 }[s];
    ctx.strokeStyle = INK;
    ctx.lineCap = 'round';
    for (const [cx, out] of EYES) {
      const cy = EYE_Y;
      ctx.lineWidth = s === 'basic' ? 4 : 3.5;
      for (let i = 0; i < n; i++) {
        const t = s === 'basic' ? 0.72 + i * 0.1 : 0.35 + (i / (n - 1)) * 0.6;
        const a = Math.PI * 1.5 + out * (t - 0.5) * Math.PI * 0.85;
        const x0 = cx + Math.cos(a) * 42, y0 = cy + 2 + Math.sin(a) * 52;
        const dx = Math.cos(a) + out * 0.5 * t, dy = Math.sin(a) - 0.2;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(x0 + dx * len * 0.6, y0 + dy * len * 0.6, x0 + dx * len + out * 4, y0 + dy * len);
        ctx.stroke();
      }
      if (s === 'doll') {
        ctx.lineWidth = 2.5;
        for (let i = 0; i < 5; i++) {
          const a = Math.PI * 0.5 + out * (i / 4 - 0.3) * Math.PI * 0.6;
          const x0 = cx + Math.cos(a) * 40, y0 = cy + Math.sin(a) * 50;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x0 + Math.cos(a) * 9, y0 + Math.sin(a) * 11);
          ctx.stroke();
        }
      }
    }
  }],
  ['lens', (ctx, m) => {
    const lens = m.lens.color;
    for (const [cx, out] of EYES) {
      const cy = EYE_Y;
      const g = ctx.createLinearGradient(0, cy - 44, 0, cy + 48);
      g.addColorStop(0, '#1d1620');
      g.addColorStop(0.45, lens);
      g.addColorStop(1, hexA(lens, 0.85));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4, 33, 45, 0, 0, Math.PI * 2);
      ctx.fill();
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
  ['lip', (ctx, m) => {
    const { shape } = m.lip, lc = m.lip.color, a = m.lip.amount / 100;
    if (shape === 'basic') {
      ctx.strokeStyle = hexA(lc, a);
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(FW / 2 - 16, MOUTH_Y - 2);
      ctx.quadraticCurveTo(FW / 2, MOUTH_Y + 9, FW / 2 + 16, MOUTH_Y - 2);
      ctx.stroke();
      return;
    }
    if (shape === 'gradient') softBlob(ctx, FW / 2, MOUTH_Y, 30, 16, lc, a);
    else {
      ctx.fillStyle = hexA(lc, a);
      ctx.beginPath(); // 윗입술 (하트 모양 큐피드 활)
      ctx.moveTo(FW / 2 - 26, MOUTH_Y);
      ctx.quadraticCurveTo(FW / 2 - 14, MOUTH_Y - 14, FW / 2, MOUTH_Y - 7);
      ctx.quadraticCurveTo(FW / 2 + 14, MOUTH_Y - 14, FW / 2 + 26, MOUTH_Y);
      ctx.quadraticCurveTo(FW / 2, MOUTH_Y + 20, FW / 2 - 26, MOUTH_Y);
      ctx.fill();
      ctx.strokeStyle = hexA('#000000', 0.18);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(FW / 2 - 22, MOUTH_Y);
      ctx.quadraticCurveTo(FW / 2, MOUTH_Y + 3, FW / 2 + 22, MOUTH_Y);
      ctx.stroke();
    }
    if (shape === 'glossy') {
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.ellipse(FW / 2 - 5, MOUTH_Y + 7, 7, 2.5, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }],
  ['mole', () => {}],
  ['point', (ctx, m) => {
    // 글리터 (애교살·코끝 반짝이)
    if (m.glitter.shape === 'on') {
      softBlob(ctx, FW / 2, 262, 14, 26, '#ffffff', 0.7);
      const r = rngOf(7);
      for (const cx of [EYE_L, EYE_R]) {
        softBlob(ctx, cx, EYE_Y + 58, 40, 12, '#fff4c4', 0.8);
        for (let i = 0; i < 9; i++) {
          const x = cx - 34 + r() * 68, y = EYE_Y + 52 + r() * 14;
          if (i % 3 === 0) star(ctx, x, y, 6, '#ffe58a');
          else {
            ctx.fillStyle = i % 2 ? '#ffffff' : '#ffd1f0';
            ctx.beginPath();
            ctx.arc(x, y, 2.4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
    // 페이스 스티커
    const st = m.sticker.shape;
    if (st === 'heart') heart(ctx, EYE_R + 46, EYE_Y + 66, 22, '#ff3d7f');
    else if (st === 'star') star(ctx, EYE_R + 44, EYE_Y + 64, 13, '#ffd54a');
    else if (st === 'tear') {
      ctx.fillStyle = '#3a2a33';
      ctx.beginPath();
      ctx.arc(EYE_R + 26, EYE_Y + 66, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (st === 'hearts') {
      heart(ctx, EYE_L - 40, EYE_Y + 62, 16, '#ff3d7f');
      heart(ctx, EYE_L - 58, EYE_Y + 80, 11, '#ff7fbf');
      heart(ctx, EYE_L - 26, EYE_Y + 84, 9, '#ff9ec4');
    }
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
  for (const [id, draw] of STAGES) {
    if (opts.only && !opts.only.includes(id)) continue;
    ctx.save();
    draw(ctx, m, s < 1.5); // 512 캔버스 = 작은 얼굴 보정
    ctx.restore();
  }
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
  }]));
}
