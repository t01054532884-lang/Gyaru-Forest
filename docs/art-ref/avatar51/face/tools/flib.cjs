// 얼굴 부품 공용 도구 (bun/tools/lib.cjs 위에)
const path = require('path'), fs = require('fs'); const L = require('../../bun/tools/lib.cjs'); const sharp = L.sharp;
const FACE = path.resolve(__dirname, '..'), BUN = path.resolve(FACE, '../bun'), REPO = path.resolve(FACE, '../../../..');
const W = 1024, H = 1536, N = W * H;
const med = (a) => { const b = a.slice().sort((x, y) => x - y); return b[b.length >> 1]; };
const read = async (f) => { const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { b: data, w: info.width, h: info.height }; };
const hsvAt = (b, j) => L.hsv(b[j * 4], b[j * 4 + 1], b[j * 4 + 2]);
// 비우기(onion peel): mask 칸을 바깥 아는 점의 평균으로 한 겹씩 채움 (피부 메우기)
function inpaint(buf, mask, w = W, h = H) { const known = new Uint8Array(w * h); for (let j = 0; j < w * h; j++) known[j] = !mask[j] && buf[j * 4 + 3] > 200 ? 1 : 0;
  let front = []; for (let j = 0; j < w * h; j++) if (mask[j]) front.push(j);
  for (let it = 0; it < 400 && front.length; it++) { const next = [], set = [];
    for (const j of front) { const x = j % w; let r = 0, g = 0, b = 0, n = 0; for (let d = -1; d <= 1; d++) for (let e = -1; e <= 1; e++) { if (!d && !e) continue; const xx = x + e; if (xx < 0 || xx >= w) continue; const k = j + d * w + e; if (k < 0 || k >= w * h || !known[k]) continue; r += buf[k * 4]; g += buf[k * 4 + 1]; b += buf[k * 4 + 2]; n++; }
      if (n >= 2) set.push([j, r / n, g / n, b / n]); else next.push(j); }
    if (!set.length) break; for (const [j, r, g, b] of set) { buf[j * 4] = Math.round(r); buf[j * 4 + 1] = Math.round(g); buf[j * 4 + 2] = Math.round(b); buf[j * 4 + 3] = 255; known[j] = 1; } front = next; }
  return buf; }
// 메운 칸만 흐리게 (얼룩 줄무늬 없애기): r 반경 상자 흐림을 n 번
function smoothIn(buf, mask, r = 4, n = 3, w = W, h = H) { for (let it = 0; it < n; it++) { const src = Buffer.from(buf); for (let j = 0; j < w * h; j++) { if (!mask[j]) continue; const x = j % w, y = (j / w) | 0; let s0 = 0, s1 = 0, s2 = 0, k = 0; for (let d = -r; d <= r; d++) for (let e = -r; e <= r; e++) { const xx = x + e, yy = y + d; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const q = yy * w + xx; if (src[q * 4 + 3] < 200) continue; s0 += src[q * 4]; s1 += src[q * 4 + 1]; s2 += src[q * 4 + 2]; k++; } if (k) { buf[j * 4] = Math.round(s0 / k); buf[j * 4 + 1] = Math.round(s1 / k); buf[j * 4 + 2] = Math.round(s2 / k); } } } return buf; }
// 그림 한 조각을 1024×1536 틀로 옮기기: dst = (src − c0) × s + c1 (가로 · 세로 배율 따로), 쌍선형
function place(src, sw, sh, { sx, sy, cx0, cy0, cx1, cy1 }, out = Buffer.alloc(N * 4)) {
  for (let y = 0; y < H; y++) { const fy = (y - cy1) / sy + cy0; if (fy < 0 || fy > sh - 1) continue; for (let x = 0; x < W; x++) { const fx = (x - cx1) / sx + cx0; if (fx < 0 || fx > sw - 1) continue;
    const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(sw - 1, x0 + 1), y1 = Math.min(sh - 1, y0 + 1), ax = fx - x0, ay = fy - y0, j = (y * W + x) * 4;
    const ws = [(1 - ax) * (1 - ay), ax * (1 - ay), (1 - ax) * ay, ax * ay], ks = [(y0 * sw + x0) * 4, (y0 * sw + x1) * 4, (y1 * sw + x0) * 4, (y1 * sw + x1) * 4];
    let A = 0; for (let i = 0; i < 4; i++) A += src[ks[i] + 3] * ws[i]; if (A < 0.5) continue;
    for (let c = 0; c < 3; c++) { let v = 0; for (let i = 0; i < 4; i++) v += src[ks[i] + c] * src[ks[i] + 3] * ws[i]; out[j + c] = Math.round(v / A); } out[j + 3] = Math.round(A); } }
  return out; }
// 체크무늬 · 단색 배경 떼기: ink(선 · 색) 을 닫고, 칸 테두리에서 배경처럼 보이는 점을 따라 채워 바깥 = 배경. 경계는 배경 밝기에서 풀어 알파로
function cutout(b, w, h, { isBg, close = 2, inkV = 60 }) {
  const N2 = w * h, bgm = new Uint8Array(N2); for (let j = 0; j < N2; j++) bgm[j] = isBg(j) ? 1 : 0;
  let ink = new Uint8Array(N2); for (let j = 0; j < N2; j++) ink[j] = bgm[j] ? 0 : 1; ink = L.erode(L.dilate(ink, w, h, close), w, h, close);
  const out = new Uint8Array(N2), q = []; for (let x = 0; x < w; x++) for (const y of [0, h - 1]) { const j = y * w + x; if (!ink[j]) { out[j] = 1; q.push(j); } } for (let y = 0; y < h; y++) for (const x of [0, w - 1]) { const j = y * w + x; if (!ink[j] && !out[j]) { out[j] = 1; q.push(j); } }
  for (let i = 0; i < q.length; i++) { const j = q[i], x = j % w; for (const k of [x > 0 ? j - 1 : -1, x < w - 1 ? j + 1 : -1, j - w, j + w]) if (k >= 0 && k < N2 && !out[k] && !ink[k]) { out[k] = 1; q.push(k); } }
  // 배경 밝기 (근처 바깥 점 평균) 로 경계 점 풀기
  const r = Buffer.alloc(N2 * 4); let bgV = []; for (let j = 0; j < N2; j++) if (out[j]) bgV.push(Math.max(b[j * 4], b[j * 4 + 1], b[j * 4 + 2])); const BV = med(bgV) || 240;
  const near = L.dilate(out, w, h, 2);
  for (let j = 0; j < N2; j++) { if (out[j] && !ink[j]) { if (bgm[j]) continue; }
    if (out[j]) continue; const v = Math.max(b[j * 4], b[j * 4 + 1], b[j * 4 + 2]); let a = 1;
    if (near[j]) { const [, s] = hsvAt(b, j); if (s < 0.2) a = Math.max(0, Math.min(1, (BV - v) / Math.max(20, BV - inkV))); }
    if (a <= 0.02) continue; for (let c = 0; c < 3; c++) r[j * 4 + c] = a < 1 ? Math.max(0, Math.min(255, Math.round((b[j * 4 + c] - BV * (1 - a)) / a))) : b[j * 4 + c]; r[j * 4 + 3] = Math.round(255 * a); }
  return r; }
// 레이어 저장: orig(그대로) · mask(톤, 바탕 200) · gloss(윤기) · fixed(선) — bun body.cjs 와 같은 꼴
async function saveLayer(dir, name, src, base = null) { const o = Buffer.alloc(N * 4), m = Buffer.alloc(N * 4), g = Buffer.alloc(N * 4), f = Buffer.alloc(N * 4); let no = 0, nm = 0, ng = 0, nf = 0; const bl = base ? L.lum(...base) : 0;
  for (let j = 0; j < N; j++) { const a0 = src[j * 4 + 3]; if (a0 < 1) continue; for (let c = 0; c < 4; c++) o[j * 4 + c] = src[j * 4 + c]; no++; if (!base) continue;
    const v = Math.max(src[j * 4], src[j * 4 + 1], src[j * 4 + 2]), la = v <= 72 ? 1 : v >= 128 ? 0 : (128 - v) / 56; const r = L.lum(src[j * 4], src[j * 4 + 1], src[j * 4 + 2]) / bl;
    const am = la >= 0.999 ? 0 : a0 * (1 - la) / (1 - (a0 / 255) * la); if (am >= 1) { m[j * 4] = m[j * 4 + 1] = m[j * 4 + 2] = Math.max(0, Math.min(255, Math.round(r * 200))); m[j * 4 + 3] = Math.round(am); nm++; const ga = Math.min(1, (r - 1.12) / 0.45); if (ga > 0.03) { g[j * 4] = g[j * 4 + 1] = g[j * 4 + 2] = 255; g[j * 4 + 3] = Math.round(ga * am); ng++; } }
    const af = a0 * la; if (af >= 1) { for (let c = 0; c < 3; c++) f[j * 4 + c] = src[j * 4 + c]; f[j * 4 + 3] = Math.round(af); nf++; } }
  fs.mkdirSync(dir, { recursive: true }); for (const k of ['orig', 'mask', 'gloss', 'fixed']) { const p = path.join(dir, `${name}_${k}.png`); if (fs.existsSync(p)) fs.unlinkSync(p); }
  if (no) await L.save(path.join(dir, name + '_orig.png'), o, W, H); if (base) { if (nm) await L.save(path.join(dir, name + '_mask.png'), m, W, H); if (ng) await L.save(path.join(dir, name + '_gloss.png'), g, W, H); if (nf) await L.save(path.join(dir, name + '_fixed.png'), f, W, H); }
  return { name, orig: no, base: base ? '#' + base.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('') : null }; }
const baseHi = (src, pr = () => true) => { const l = []; for (let j = 0; j < N; j++) if (src[j * 4 + 3] > 240 && pr(j)) { const v = Math.max(src[j * 4], src[j * 4 + 1], src[j * 4 + 2]); if (v > 110) l.push([L.lum(src[j * 4], src[j * 4 + 1], src[j * 4 + 2]), j]); } l.sort((a, b) => a[0] - b[0]); const s = l.slice(Math.floor(l.length * 0.6), Math.floor(l.length * 0.8)); return [0, 1, 2].map((c) => med(s.map(([, j]) => src[j * 4 + c]))); };
module.exports = { L, sharp, FACE, BUN, REPO, W, H, N, med, read, hsvAt, inpaint, smoothIn, place, cutout, saveLayer, baseHi };
