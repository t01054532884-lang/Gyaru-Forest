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
const SLIM = 0.86, EDGE = 'rgba(84,26,56,0.85)'; // 손톱 폭 = 맨손톱의 86% · 테두리 색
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
  return [Math.max(0, x0 - 24), 0, Math.min(w, x1 + 24), Math.min(h, y1)];
}
export const nail51Aspect = (zoom) => { const [x0, y0, x1, y1] = viewBox(zoom); return (x1 - x0) / (y1 - y0); };

const LAST = new WeakMap(); // 캔버스 → 마지막 그린 변환 · 손톱 자리 (누르는 자리)
// nail = 저장 값 { shape, color, art, len, artc }, opts = { zoom, skin: '#rrggbb', tips: [10개 { color?, art?, artc? } | null], sel: 고른 손톱 번호 }
export function drawHand51(canvas, nail, { zoom = false, skin, tips = null, sel = -1 } = {}) {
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
  const n0 = { ...BARE_MAKEUP.nail, ...(nail || {}) }, spots = [];
  META.list.forEach((m, i) => {
    if (!shown(m)) return;
    const one = tips?.[i] ? { ...n0, ...tips[i] } : n0;
    const pc = one.shape !== 'none' ? nailPiece(one) : null;
    const L = pc ? tipLen(m, one.len) + ROOT_BACK : m.tip;
    spots.push({ i, root: m.root, u: m.u, len: L, w: m.width + 6 });
    if (!pc) return;
    const { one: pic, W, H, o } = pc, nw = m.width * SLIM, fx = nw / W, fy = L / H;
    ctx.save();
    ctx.translate(m.root[0] - m.u[0] * ROOT_BACK, m.root[1] - m.u[1] * ROOT_BACK);
    ctx.rotate(Math.atan2(m.u[0], -m.u[1])); // 그림의 위(손톱 끝) → 손끝 방향
    // 큐티클: 뿌리를 둥글게, 옆선은 뿌리로 갈수록 살짝 좁게 (제작자 12/24 "일자로 떨어져 어색하고 커 보여") — 밖은 잘라내고 테두리를 다시 그림
    const hw = nw / 2, rw = hw * 0.86, d = nw * 0.46, e = 1.2;
    const cut = () => { ctx.moveTo(-hw - e, -L * 0.5); ctx.quadraticCurveTo(-hw, -L * 0.34, -rw, -d); ctx.bezierCurveTo(-rw * 0.96, -d * 0.3, -rw * 0.5, 0, 0, 0); ctx.bezierCurveTo(rw * 0.5, 0, rw * 0.96, -d * 0.3, rw, -d); ctx.quadraticCurveTo(hw, -L * 0.34, hw + e, -L * 0.5); };
    ctx.save(); ctx.beginPath(); cut(); ctx.lineTo(hw + 6, -L - 12); ctx.lineTo(-hw - 6, -L - 12); ctx.closePath(); ctx.clip();
    ctx.drawImage(pic, (-W / 2 - o) * fx, (-H - o) * fy, pic.width * fx, pic.height * fy);
    ctx.restore();
    ctx.beginPath(); cut(); ctx.lineWidth = 1.5; ctx.lineJoin = 'round'; ctx.strokeStyle = EDGE; ctx.stroke();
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
