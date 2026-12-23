// 머리 윤곽(선 안쪽 피부 면)을 각도별 반지름 r(θ) 로: 가운데에서 어두운 선(v<110)을 넘지 않고 퍼진 면 → 구멍 메움 → 각도마다 가장 먼 점
const { L, sharp } = require('../tools/flib.cjs');
async function headContour(file, box, seed, { dark = 110, n = 720 } = {}) {
  const { data: d, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const SW = info.width;
  const [x0, y0, x1, y1] = box, w = x1 - x0, h = y1 - y0; const m = new Uint8Array(w * h), v = (x, y) => { const j = ((y0 + y) * SW + x0 + x) * 4; return Math.max(d[j], d[j + 1], d[j + 2]); };
  const st = [(seed[1] - y0) * w + seed[0] - x0]; m[st[0]] = 1;
  for (let i = 0; i < st.length; i++) { const j = st[i], x = j % w, y = (j / w) | 0; for (const [xx, yy] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) if (xx >= 0 && yy >= 0 && xx < w && yy < h && !m[yy * w + xx] && v(xx, yy) >= dark) { m[yy * w + xx] = 1; st.push(yy * w + xx); } }
  // 눈 · 눈썹 같은 안쪽 어두운 것 때문에 생긴 구멍 메우기
  const f0 = L.fillHoles(m, w, h);
  // 볼록 껍질로(눈꼬리가 선에 닿아 생긴 홈 메우기): 행마다 좌우 끝점 → 껍질 → 다시 칠함
  const pts = []; for (let y = 0; y < h; y++) { let l = -1, r = -1; for (let x = 0; x < w; x++) if (f0[y * w + x]) { if (l < 0) l = x; r = x; } if (l >= 0) { pts.push([l, y]); pts.push([r + 1, y]); } }
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const lo = [], up = [];
  for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); } for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], pts[i]) <= 0) up.pop(); up.push(p); }
  const hull = lo.slice(0, -1).concat(up.slice(0, -1)); const f = L.polyMask(w, h, [hull.map(([x, y]) => [x, y])]);
  // 가운데(면의 무게중심)
  let cx = 0, cy = 0, c = 0; for (let j = 0; j < w * h; j++) if (f[j]) { cx += j % w; cy += (j / w) | 0; c++; } cx /= c; cy /= c;
  const r = new Float32Array(n); for (let k = 0; k < n; k++) { const t = (k / n) * 2 * Math.PI, dx = Math.cos(t), dy = Math.sin(t); let best = 0; for (let s = 0; s < Math.max(w, h); s += 0.5) { const x = Math.round(cx + dx * s), y = Math.round(cy + dy * s); if (x < 0 || y < 0 || x >= w || y >= h) break; if (f[y * w + x]) best = s; } r[k] = best; }
  return { cx: cx + x0, cy: cy + y0, r, mask: f, box, area: c };
}
// 원형 평활(가우스, 각도 칸 단위 sigma)
function smoothR(r, sigma) { const n = r.length, o = new Float32Array(n), R = Math.ceil(sigma * 3); for (let k = 0; k < n; k++) { let a = 0, ws = 0; for (let i = -R; i <= R; i++) { const w = Math.exp(-(i * i) / (2 * sigma * sigma)); a += r[(k + i + n) % n] * w; ws += w; } o[k] = a / ws; } return o; }
module.exports = { headContour, smoothR };
