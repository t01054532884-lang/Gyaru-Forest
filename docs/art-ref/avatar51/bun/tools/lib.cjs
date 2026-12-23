// 번헤어 따기 공용 함수 (그림만 바꿔 다시 돌릴 수 있게) — sharp 는 garu-forest/server 의 것을 NODE_PATH 로
const sharp = require('sharp');
function hsv(r, g, b) { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d) { if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h *= 60; if (h < 0) h += 360; } return [h, mx ? d / mx : 0, mx]; }
const lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;
// 실루엣: synchro.js 와 같은 방법 (밝고 색 옅은 곳만 지나며 바깥에서 채움 · 닫힌 구멍은 씨앗 · 가장 큰 덩어리)
function silhouette(p, w, h, { hide = [], holes = [] } = {}) {
  const M = w * h, pass = new Uint8Array(M);
  for (let j = 0; j < M; j++) { const r = p[j * 4], g = p[j * 4 + 1], b = p[j * 4 + 2]; pass[j] = lum(r, g, b) > 140 && Math.max(r, g, b) - Math.min(r, g, b) < 60 ? 1 : 0; }
  for (const [x0, y0, x1, y1] of hide) for (let y = Math.max(0, y0); y <= Math.min(h - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(w - 1, x1); x++) pass[y * w + x] = 2;
  const bg = new Uint8Array(M), seen = new Uint8Array(M), holeSet = new Set(holes.map(([x, y]) => y * w + x));
  for (let s0 = 0; s0 < M; s0++) { if (seen[s0] || !pass[s0]) continue; const st = [s0], mem = []; seen[s0] = 1; let edge = false, hole = false;
    while (st.length) { const j = st.pop(); mem.push(j); if (holeSet.has(j)) hole = true; const x = j % w, y = (j / w) | 0; if (x === 0 || y === 0 || x === w - 1 || y === h - 1 || pass[j] === 2) edge = true;
      for (const k of [j - 1, j + 1, j - w, j + w]) if (k >= 0 && k < M && !seen[k] && pass[k] && Math.abs((k % w) - x) <= 1) { seen[k] = 1; st.push(k); } }
    if (edge || hole) for (const j of mem) bg[j] = 1; }
  { const add = []; for (let j = w; j < M - w; j++) if (!bg[j] && bg[j - 1] + bg[j + 1] + bg[j - w] + bg[j + w] >= 3) add.push(j); for (const j of add) bg[j] = 1; }
  const m = new Uint8Array(M); for (let j = 0; j < M; j++) m[j] = bg[j] ? 0 : 1;
  return largest(m, w, h);
}
function largest(m, w, h) { const M = w * h, lab = new Int32Array(M); let best = 0, bestN = 0, n = 0;
  for (let s = 0; s < M; s++) { if (!m[s] || lab[s]) continue; n++; const st = [s]; lab[s] = n; let A = 0; while (st.length) { const j = st.pop(); A++; const x = j % w; for (const k of [j - 1, j + 1, j - w, j + w]) if (k >= 0 && k < M && m[k] && !lab[k] && Math.abs((k % w) - x) <= 1) { lab[k] = n; st.push(k); } } if (A > bestN) { bestN = A; best = n; } }
  const o = new Uint8Array(M); for (let j = 0; j < M; j++) o[j] = lab[j] === best ? 1 : 0; return o; }
function bbox(m, w, h) { let x0 = w, x1 = -1, y0 = h, y1 = -1; for (let j = 0; j < w * h; j++) if (m[j]) { const x = j % w, y = (j / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { x0, x1, y0, y1 }; }
// 허리 띠(높이 42~48%) 몸통 칸 가운데 — synchro.js normalize 와 같음
function waistCenter(m, w, h) { const b = bbox(m, w, h); let sx = 0, n = 0; const mid = Math.round((b.x0 + b.x1) / 2);
  for (let y = Math.round(b.y0 + 0.42 * (b.y1 - b.y0)); y <= b.y0 + 0.48 * (b.y1 - b.y0); y++) { if (!m[y * w + mid]) continue; let a = mid, c = mid; while (a > 0 && m[y * w + a - 1]) a--; while (c < w - 1 && m[y * w + c + 1]) c++; sx += (a + c) / 2; n++; }
  return n ? sx / n : mid; }
function polyMask(w, h, polys) { const m = new Uint8Array(w * h); for (const P of polys) { const n = P.length; let ymin = 1e9, ymax = -1e9; for (const [, y] of P) { ymin = Math.min(ymin, y); ymax = Math.max(ymax, y); }
  for (let y = Math.max(0, Math.floor(ymin)); y <= Math.min(h - 1, Math.ceil(ymax)); y++) { const xs = []; for (let i = 0; i < n; i++) { const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % n]; if ((y1 <= y + 0.5 && y2 > y + 0.5) || (y2 <= y + 0.5 && y1 > y + 0.5)) xs.push(x1 + (y + 0.5 - y1) * (x2 - x1) / (y2 - y1)); } xs.sort((a, b) => a - b); for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.max(0, Math.ceil(xs[k] - 0.5)); x <= Math.min(w - 1, Math.floor(xs[k + 1] - 0.5)); x++) m[y * w + x] = 1; } } return m; }
function dilate(m, w, h, r = 1) { let a = m; for (let k = 0; k < r; k++) { const b = a.slice(); for (let j = 0; j < w * h; j++) if (!a[j]) { const x = j % w; if ((x > 0 && a[j - 1]) || (x < w - 1 && a[j + 1]) || (j >= w && a[j - w]) || (j < w * h - w && a[j + w])) b[j] = 1; } a = b; } return a; }
function erode(m, w, h, r = 1) { const inv = new Uint8Array(w * h); for (let j = 0; j < w * h; j++) inv[j] = m[j] ? 0 : 1; const d = dilate(inv, w, h, r); const o = new Uint8Array(w * h); for (let j = 0; j < w * h; j++) o[j] = d[j] ? 0 : 1; return o; }
function fillHoles(m, w, h) { const M = w * h, out = new Uint8Array(M), st = []; for (let x = 0; x < w; x++) { st.push(x, (h - 1) * w + x); } for (let y = 0; y < h; y++) { st.push(y * w, y * w + w - 1); }
  while (st.length) { const j = st.pop(); if (out[j] || m[j]) continue; out[j] = 1; const x = j % w; if (x > 0) st.push(j - 1); if (x < w - 1) st.push(j + 1); if (j >= w) st.push(j - w); if (j < M - w) st.push(j + w); }
  const o = new Uint8Array(M); for (let j = 0; j < M; j++) o[j] = out[j] ? 0 : 1; return o; }
const save = (file, buf, w, h, ch = 4) => sharp(buf, { raw: { width: w, height: h, channels: ch } }).png().toFile(file);
module.exports = { sharp, hsv, lum, silhouette, largest, bbox, waistCenter, polyMask, dilate, erode, fillHoles, save };
