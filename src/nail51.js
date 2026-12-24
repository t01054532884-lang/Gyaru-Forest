// 💅 51 네일 화면 손 (3팀 12/24 · 관리자팀 요청 · 제작자가 고른 손) — A51 일 때만 nailShop 이 import (꺼지면 이 파일도 그림도 안 내려받음)
// 그림: public/doll51/nail (docs/art-ref/avatar51/tools/nail51-build.cjs 로 만듦) — 두 손 1125×707
// 쌓기: hands_skin(회색 × 피부색, 그늘은 피부보다 조금 붉게) → hands_fixed(선 · 손등 빛) → 손톱 10개
//   손톱 = face.js nailPiece (지금 파는 모양 마스크 · 색 · 아트 · 광택 · 자기 테두리) 를 손톱마다 뿌리에 붙여 손끝 쪽으로만 늘림
//   네일 없음(shape none) = 그림의 분홍 맨손톱(nails_bare). 네일이 있으면 맨손톱은 안 그림 (가장자리로 분홍이 비치지 않게)
import { nailPiece, BARE_MAKEUP } from './face.js';

const BASE = '/doll51/nail/';
// 손톱 순서 (tips · nailAt51 번호): 그림 왼손 새끼 → 엄지, 오른손 엄지 → 새끼
export const NAIL51_ORDER = ['L-pinky', 'L-ring', 'L-middle', 'L-index', 'L-thumb', 'R-thumb', 'R-index', 'R-middle', 'R-ring', 'R-pinky'];
let META = null, IMG = null, P = null;
// nail51.json 은 no-cache 로, 그림은 json 의 판 번호(v)를 ?v= 로 붙여 부름 (배포 직후 옛 그림 섞임 막기)
const img = (f, v) => new Promise((ok, no) => { const a = new Image(); a.decoding = 'async'; a.onload = () => ok(a); a.onerror = () => no(new Error('nail51 ' + f)); a.src = BASE + f + (v?.[f] ? '?v=' + v[f] : ''); });
export function nail51Ready() {
  return (P ||= (async () => {
    const m = await fetch(BASE + 'nail51.json', { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error('nail51.json ' + r.status); return r.json(); });
    const [skin, fixed, bare] = await Promise.all([img('hands_skin.webp', m.v), img('hands_fixed.webp', m.v), img('nails_bare.webp', m.v)]);
    const by = Object.fromEntries(m.nails.map((n) => [n.name, n]));
    META = { ...m, list: NAIL51_ORDER.map((k) => by[k]) };
    IMG = { skin, fixed, bare };
    return true;
  })().catch((e) => { P = null; throw e; }));
}
export const nail51Loaded = () => !!(META && IMG);

// ── 피부색 입힌 손 (피부색마다 캔버스 하나, 3개까지 — 지울 때는 Map 에서만 빼고 크기는 안 건드림: 쓰는 중일 수 있음) ──
const SKINS = new Map();
const hex = (h) => { const s = /^#?([0-9a-f]{6})$/i.exec(h || ''); const v = s ? parseInt(s[1], 16) : 0xf6c7a8; return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
// 그늘 (회색 g < 1): 채널마다 어두워지는 정도를 다르게 — 빨강은 덜, 파랑은 조금 더 → 회색으로 탁해지지 않고 붉은 쪽 그늘
const SHADE = [0.74, 1.0, 1.06];
export function skinHand(skin) {
  const key = (skin || '').toLowerCase();
  if (SKINS.has(key)) return SKINS.get(key);
  const { skin: s } = IMG, c = document.createElement('canvas');
  c.width = s.naturalWidth;
  c.height = s.naturalHeight;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(s, 0, 0);
  const id = g.getImageData(0, 0, c.width, c.height), d = id.data, k = hex(skin);
  for (let j = 0; j < d.length; j += 4) {
    if (!d[j + 3]) continue;
    const v = d[j] / 255;
    if (v >= 1) ((d[j] = k[0]), (d[j + 1] = k[1]), (d[j + 2] = k[2]));
    else { const t = 1 - v; for (let q = 0; q < 3; q++) d[j + q] = Math.max(0, Math.round(k[q] * (1 - t * SHADE[q]))); }
  }
  g.putImageData(id, 0, 0);
  if (SKINS.size >= 3) SKINS.delete(SKINS.keys().next().value);
  SKINS.set(key, c);
  return c;
}
// 네일 화면 닫을 때: 피부 캔버스 · 누르는 자리를 놓아줌 (Map 에서만 빼서 GC 에 맡김 — 크기를 0 으로 만들지 않음)
export function release51() {
  SKINS.clear();
}

// 길이 (뿌리부터, 그림 px): 짧게 = 손끝 윤곽을 살짝 넘게 · 길게 = 맨손톱의 2.1배 (손끝 밖으로) · 보통 = 그 사이
const tipLen = (n, k) => { const s = n.tip + 2, l = n.len * 2.1; return k === 'short' ? s : k === 'long' ? l : (s + l) / 2; };
const SLIM = 0.95; // 손톱 폭 = 맨손톱의 90% → 손끝에서 보이는 피부 너비의 약 83% (제작자 12/24: 75~85%)
// ── 손톱 하나 다듬기 (제작자 12/24 "스티커처럼 보여"): 무늬를 곡면으로 휘고 · 옆면 그늘 · 세로 젤 광택 · 둥근 뿌리 · 손과 어울리는 테두리 ──
const TQ = 3, PADT = 5, SURF = new WeakMap(), TIPS = new WeakMap(), INK = '#5a1530';
const mkc = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
const skinShade = (skin, a) => { const k = hex(skin); return `rgba(${Math.round(k[0] * 0.66)},${Math.round(k[1] * 0.42)},${Math.round(k[2] * 0.42)},${a})`; };
// 뿌리 곡선 (가운데 = 0,0 · 위가 손끝). open = 큐티클 주름만 (아래 곡선 · dy 만큼 아래)
function rootPath(c, w, L, dy = 0, open = false) {
  const h = w / 2 + (open ? 0 : 1), T = Math.min(L * 0.8, w * 1.25); // 옆면에서 뿌리까지 한 번에 이어지는 곡선 (짧은 손톱도 잘록해지지 않게)
  if (open) { c.moveTo(-h * 0.86, dy - w * 0.4); c.bezierCurveTo(-h * 0.72, dy - w * 0.1, -h * 0.42, dy, 0, dy); c.bezierCurveTo(h * 0.42, dy, h * 0.72, dy - w * 0.1, h * 0.86, dy - w * 0.4); return; }
  c.moveTo(-h - 1, -T); c.bezierCurveTo(-h, -T * 0.42, -h * 0.84, 0, 0, 0); c.bezierCurveTo(h * 0.84, 0, h, -T * 0.42, h + 1, -T);
}
function surface(pc, shape) {
  if (SURF.has(pc)) return SURF.get(pc);
  const { one: pic } = pc, W = pic.width, H = pic.height;
  let a = pic;
  if (shape === 'almond') { // 끝이 너무 뾰족하지 않게: 끝 35% 를 위로 당겨 둥글게
    a = mkc(W, H); const g = a.getContext('2d'), n = 60, q = (v) => (v < 0.35 ? 0.35 * Math.pow(v / 0.35, 0.97) : v);
    // 위(손끝) 여백은 남기고
    for (let i = 0; i < n; i++) { const y0 = i / n, y1 = (i + 1) / n, s0 = q(y0) * H, s1 = q(y1) * H; g.drawImage(pic, 0, s0, W, Math.max(0.5, s1 - s0), 0, y0 * H, W, H / n + 0.6); }
  }
  const c = mkc(W, H), g = c.getContext('2d'), K = 0.9, n = 72, m = (v) => (Math.asin(v * K) / Math.asin(K) + 1) / 2; // 원통처럼: 가장자리로 갈수록 무늬가 좁게
  for (let i = 0; i < n; i++) { const x0 = i / n, x1 = (i + 1) / n, s0 = m(x0 * 2 - 1) * W, s1 = m(x1 * 2 - 1) * W; g.drawImage(a, s0, 0, Math.max(0.5, s1 - s0), H, x0 * W, 0, W / n + 0.6, H); }
  const lay = (stops, vert) => { const t = mkc(W, H), z = t.getContext('2d'); let l = z.createLinearGradient(0, 0, W, 0); for (const [p, v] of stops) l.addColorStop(p, v); z.fillStyle = l; z.fillRect(0, 0, W, H); if (vert) { z.globalCompositeOperation = 'destination-in'; l = z.createLinearGradient(0, 0, 0, H); for (const [p, v] of vert) l.addColorStop(p, `rgba(0,0,0,${v})`); z.fillStyle = l; z.fillRect(0, 0, W, H); } g.drawImage(t, 0, 0); };
  g.globalCompositeOperation = 'source-atop';
  const D = (v) => `rgba(58,10,36,${v})`, L = (v) => `rgba(255,255,255,${v})`;
  lay([[0, D(0.34)], [0.14, D(0.16)], [0.34, D(0)], [0.52, D(0)], [0.8, D(0.2)], [1, D(0.42)]]); // 양옆 = 손가락을 감싸는 그늘
  lay([[0, D(0.3)], [1, D(0.3)]], [[0, 0], [0.84, 0], [1, 1]]); // 큐티클 쪽 그늘
  lay([[0.14, L(0)], [0.32, L(0.2)], [0.52, L(0)]], [[0, 0], [0.25, 0.8], [0.55, 1], [0.95, 0]]); // 은은한 바탕 광택 (또렷한 빛 줄기는 tipOf)
  lay([[0.7, L(0)], [0.84, L(0.16)], [0.94, L(0)]], [[0, 0], [0.3, 0.6], [0.65, 1], [0.95, 0]]); // 반대쪽 반사광
  SURF.set(pc, c);
  return c;
}
function tipOf(pc, shape, nw, L, i) {
  let by = TIPS.get(pc); if (!by) TIPS.set(pc, (by = [])); if (by[i]) return by[i];
  const { W, H, o } = pc, s = surface(pc, shape), w = nw + PADT * 2, n = mkc(w * TQ, (L + PADT * 2) * TQ), g = n.getContext('2d'), fx = nw / W, fy = L / H;
  g.setTransform(TQ, 0, 0, TQ, n.width / 2, (L + PADT) * TQ);
  g.imageSmoothingQuality = 'high';
  g.beginPath(); rootPath(g, nw, L); g.lineTo(nw / 2 + 5, -L - PADT); g.lineTo(-nw / 2 - 5, -L - PADT); g.closePath(); g.clip();
  // 끝으로 갈수록 살짝 좁게 (스퀘어), 뿌리는 rootPath 가 둥글게
  for (let q = 0, N = 48; q < N; q++) { const v = (q + 0.5) / N, wf = shape === 'square' ? 1 - 0.13 * Math.pow(1 - Math.min(1, v / 0.6), 1.5) : 1, sh = s.height / N, dh = (s.height * fy) / N; g.drawImage(s, 0, q * sh, s.width, sh, (-W / 2 - o) * fx * wf, (-H - o) * fy + q * dh, s.width * fx * wf, dh + 0.35); }
  // 젤 광택: 위는 또렷하고 아래로 가늘게 빠지는 빛 줄기 (네모 광택 대신)
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#fff';
  const y0 = -L * ({ square: 0.93, round: 0.87, almond: 0.8, stiletto: 0.72 }[shape] || 0.86), y1 = -L * 0.3, gx = -nw * ({ stiletto: 0.13, almond: 0.16 }[shape] || 0.22);
  for (const [k, a] of [[1.5, 0.1], [1.25, 0.13], [1, 0.2], [0.75, 0.24], [0.5, 0.26]]) { const hw = nw * 0.075 * k, yy = y0 - (k - 1) * nw * 0.05; g.globalAlpha = a; g.beginPath(); g.moveTo(gx - hw, yy + hw); g.quadraticCurveTo(gx - hw, yy, gx, yy); g.quadraticCurveTo(gx + hw, yy, gx + hw, yy + hw); g.quadraticCurveTo(gx + hw * 0.9, (y0 + y1) / 2, gx + nw * 0.02, y1 + (k - 1) * nw * 0.2); g.quadraticCurveTo(gx - hw * 0.7, (y0 + y1) / 2, gx - hw, yy + hw); g.fill(); }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  const q = g.getImageData(0, 0, n.width, n.height), qd = q.data; // 모양 마스크 가장자리에 남은 아주 옅은 점 지움 (테두리로 번져 얼룩이 됐음)
  for (let p = 3; p < qd.length; p += 4) qd[p] = qd[p] < 90 ? 0 : Math.min(255, Math.round((qd[p] - 90) * 1.7));
  g.putImageData(q, 0, 0);
  const t = mkc(n.width, n.height), tg = t.getContext('2d');
  tg.drawImage(n, 0, 0); tg.globalCompositeOperation = 'source-in'; tg.fillStyle = INK; tg.fillRect(0, 0, t.width, t.height);
  const out = mkc(n.width, n.height), og = out.getContext('2d'), r = 1.05 * TQ;
  for (let a = 0; a < 16; a++) og.drawImage(t, Math.cos((a * Math.PI) / 8) * r, Math.sin((a * Math.PI) / 8) * r);
  og.drawImage(n, 0, 0);
  return (by[i] = out);
}
const ROOT_BACK = 2; // 뿌리를 손가락 쪽으로 조금 당겨 큐티클 자리까지 덮음

// 보이는 칸 [x0, y0, x1, y1] — 손 전체(두 손) / 손끝 확대 = 그림 왼손 하나의 손끝 (제작자 12/13 "네일은 손가락만 크게" — 두 손을 한 칸에 넣으면 폰에서 손톱이 지금의 1/3 크기)
//  긴 손톱(길게 · 스틸레토) 끝까지 들어가게 손톱 길이 2.2배 자리까지 넣음
function viewBox(zoom) {
  const [w, h] = META.size;
  if (!zoom) return [0, 0, w, h];
  let x0 = w, x1 = 0, y1 = 0;
  for (const n of META.list) {
    if (!n.name.startsWith('L-')) continue;
    const e = [n.root[0] + n.u[0] * n.len * 2.2, n.root[1] + n.u[1] * n.len * 2.2];
    x0 = Math.min(x0, n.root[0], e[0]);
    x1 = Math.max(x1, n.root[0], e[0]);
    y1 = Math.max(y1, n.root[1] + 70); // 엄지 손톱 아래까지
  }
  return [Math.max(0, x0 - 24), -8, Math.min(w, x1 + 24), Math.min(h, y1)];
}
export const nail51Aspect = (zoom) => { const [x0, y0, x1, y1] = viewBox(zoom); return (x1 - x0) / (y1 - y0); };

// 💎 큐빅 네일(gem_nail, 관리자팀 12/24): opts.gem = true 면 고른 손톱 위에 큐빅(손가락 엄지 t · 검지 a · 중지 b · 약지 c · 새끼 a), 손톱 none 이면 기본 모양. 그리기 전에 nail51GemReady(nail) 를 기다림
let PD51 = null;
export async function nail51GemReady(nail) { PD51 ||= await import('./paperdoll51.js'); const n = { ...BARE_MAKEUP.nail, ...(nail || {}) }; return PD51.nailGem51Ready(n.shape === 'none' ? PD51.GEM51_BASE : n); }
const gemOf = (m, one) => { if (!PD51) return null; const f = m.name.split('-')[1]; return PD51.nailGem51(one, PD51.GEM51_FINGER[f] || 'a'); };
const LAST = new WeakMap(); // 캔버스 → 마지막 그린 변환 · 손톱 자리 (누르는 자리)
// nail = 저장 값 { shape, color, art, len, artc }, opts = { zoom, skin: '#rrggbb', tips: [10개 { color?, art?, artc? } | null], sel: 고른 손톱 번호 }
export function drawHand51(canvas, nail, { zoom = false, skin, tips = null, sel = -1, gem = false } = {}) {
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!nail51Loaded()) return;
  const [x0, y0, x1, y1] = viewBox(zoom), k = Math.min(canvas.width / (x1 - x0), canvas.height / (y1 - y0));
  const tx = (canvas.width - (x1 - x0) * k) / 2 - x0 * k, ty = (canvas.height - (y1 - y0) * k) / 2 - y0 * k;
  ctx.setTransform(k, 0, 0, k, tx, ty);
  // 손끝 확대 = 그림 왼손만 (관리자팀 12/24: 오른손 엄지 네일 끝이 가장자리에 비쳤음) — 피부 · 선 · 맨손톱은 두 손 사이 빈 틈(x 528~595)에서 자르고, 오른손 손톱은 안 그림
  const leftOnly = (draw) => { if (!zoom) return draw(); ctx.save(); ctx.beginPath(); ctx.rect(0, 0, META.size[0] / 2, META.size[1]); ctx.clip(); draw(); ctx.restore(); };
  const shown = (m) => !zoom || m.name.startsWith('L-');
  leftOnly(() => { ctx.drawImage(skinHand(skin), 0, 0); ctx.drawImage(IMG.fixed, 0, 0); });
  let n0 = { ...BARE_MAKEUP.nail, ...(nail || {}) }; const spots = [];
  if (gem && n0.shape === 'none' && PD51) n0 = { ...n0, ...PD51.GEM51_BASE };
  META.list.forEach((m, i) => {
    if (!shown(m)) return;
    const one = tips?.[i] ? { ...n0, ...tips[i] } : n0;
    const pc = one.shape !== 'none' ? nailPiece(one, true, gem ? gemOf(m, one) : null) : null;
    const L = pc ? tipLen(m, one.len) + ROOT_BACK : m.tip;
    spots.push({ i, root: m.root, u: m.u, len: L, w: m.width + 6 });
    if (!pc) return;
    const nw = m.width * SLIM, tip = tipOf(pc, one.shape, nw, L, i), ang = Math.atan2(m.u[0], -m.u[1]);
    ctx.save();
    ctx.translate(m.root[0] - m.u[0] * ROOT_BACK, m.root[1] - m.u[1] * ROOT_BACK);
    ctx.rotate(ang); // 그림의 위(손톱 끝) → 손끝 방향
    // 손가락에 닿는 그늘 · 큐티클 주름 (손가락 위에만)
    ctx.globalCompositeOperation = 'source-atop';
    ctx.save();
    ctx.shadowColor = skinShade(skin, 0.7); ctx.shadowBlur = 6 * k; ctx.shadowOffsetX = -m.u[0] * 2.2 * k; ctx.shadowOffsetY = -m.u[1] * 2.2 * k;
    ctx.drawImage(tip, -tip.width / 2 / TQ, -L - PADT, tip.width / TQ, tip.height / TQ);
    ctx.restore();
    ctx.lineCap = 'round'; for (const [dy, lw, a] of [[2.4, 9, 0.07], [2.2, 6, 0.1], [2, 3.4, 0.14], [2.6, 1.4, 0.16]]) { ctx.beginPath(); rootPath(ctx, nw + dy * 2, L, dy, true); ctx.lineWidth = lw; ctx.strokeStyle = skinShade(skin, a); ctx.stroke(); } // 큐티클: 선이 아니라 번지는 그늘
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(tip, -tip.width / 2 / TQ, -L - PADT, tip.width / TQ, tip.height / TQ);
    ctx.restore();
  });
  // 네일 없는 손톱만 분홍 맨손톱 (있는 손톱 자리는 nails_bare 를 빼고)
  if (META.list.some((m, i) => ({ ...n0, ...(tips?.[i] || {}) }).shape === 'none')) {
    if (n0.shape === 'none' && !tips) leftOnly(() => ctx.drawImage(IMG.bare, 0, 0));
    else META.list.forEach((m, i) => {
      if (!shown(m) || ({ ...n0, ...(tips?.[i] || {}) }).shape !== 'none') return;
      const r = m.tip + 6;
      ctx.save();
      ctx.beginPath();
      ctx.arc(m.root[0] + m.u[0] * m.len * 0.5, m.root[1] + m.u[1] * m.len * 0.5, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(IMG.bare, 0, 0);
      ctx.restore();
    });
  }
  const ss = spots.find((q) => q.i === sel);
  if (ss) { // 고른 손톱 표시 (흰 테 + 핫핑크)
    const s = ss, cx = s.root[0] + s.u[0] * s.len * 0.5, cy = s.root[1] + s.u[1] * s.len * 0.5;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.atan2(s.u[0], -s.u[1]));
    ctx.beginPath();
    ctx.ellipse(0, 0, s.w / 2 + 5, s.len / 2 + 6, 0, 0, Math.PI * 2);
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ff2f92';
    ctx.stroke();
    ctx.restore();
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  LAST.set(canvas, { k, tx, ty, spots });
}

// 누르는 자리: 캔버스 픽셀 (x, y) → 손톱 번호 (NAIL51_ORDER) 또는 -1. 손톱 긴 축을 따라 뿌리~끝, 폭 안 (손가락 굵기만큼 여유)
export function nailAt51(canvas, x, y) {
  const L = LAST.get(canvas);
  if (!L) return -1;
  const px = (x - L.tx) / L.k, py = (y - L.ty) / L.k;
  let best = -1, bd = Infinity;
  for (const s of L.spots) {
    const dx = px - s.root[0], dy = py - s.root[1], a = dx * s.u[0] + dy * s.u[1], b = Math.abs(-dx * s.u[1] + dy * s.u[0]);
    if (a < -s.len * 0.35 || a > s.len + 8 || b > s.w * 0.75 + 4) continue;
    const d = b + Math.abs(a - s.len / 2) * 0.3;
    if (d < bd) ((bd = d), (best = s.i));
  }
  return best;
}
// 눌린 이벤트 → 손톱 번호 (CSS 크기와 캔버스 크기가 달라도)
export function nailAtEvent51(canvas, e) {
  const r = canvas.getBoundingClientRect();
  return nailAt51(canvas, ((e.clientX - r.left) * canvas.width) / r.width, ((e.clientY - r.top) * canvas.height) / r.height);
}
