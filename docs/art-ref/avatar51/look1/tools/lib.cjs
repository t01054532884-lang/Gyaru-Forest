// 시범 한 벌 그림 도구 공통 — 옛 1024×1536 캔버스 좌표, 얼굴 가운데 x = 511
const sharp = require('sharp');
const W = 1024, H = 1536, AX = 511;
const LN = '#3d1224'; // 진한 자두색 선
const f = (n) => Math.round(n * 10) / 10;
const P = ([x, y]) => `${f(x)},${f(y)}`;
const mir = ([x, y]) => [2 * AX - x, y];

// Catmull-Rom → 베지어 (부드러운 곡선)
function smooth(pts, closed = false, t = 0.5) {
  const n = pts.length, g = (i) => pts[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  let d = `M${P(pts[0])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
    const c1 = [p1[0] + (p2[0] - p0[0]) * t / 3, p1[1] + (p2[1] - p0[1]) * t / 3];
    const c2 = [p2[0] - (p3[0] - p1[0]) * t / 3, p2[1] - (p3[1] - p1[1]) * t / 3];
    d += ` C${P(c1)} ${P(c2)} ${P(p2)}`;
  }
  return closed ? d + ' Z' : d;
}
// 가운데 선을 따라 굵기가 바뀌는 붓 획 (w0 → w1 → w2)
function stroke(pts, widths) {
  const n = pts.length, L = [], R = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const t = i / (n - 1), w = widths.length === 2 ? widths[0] + (widths[1] - widths[0]) * t : (t < 0.5 ? widths[0] + (widths[1] - widths[0]) * t * 2 : widths[1] + (widths[2] - widths[1]) * (t - 0.5) * 2);
    L.push([pts[i][0] - dy * w / 2, pts[i][1] + dx * w / 2]); R.push([pts[i][0] + dy * w / 2, pts[i][1] - dx * w / 2]);
  }
  return smooth([...L, ...R.reverse()], true, 0.4);
}
// 곡선 위 점들 (베지어 한 토막 샘플)
function bez(p0, p1, p2, p3, n = 12) {
  const out = [];
  for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; out.push([u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]); }
  return out;
}
const svg = (body, defs = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${defs}</defs>${body}</svg>`;
const png = (s, out) => sharp(Buffer.from(s)).png().toFile(out);
const blur = (id, sd) => `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${sd}"/></filter>`;
module.exports = { sharp, W, H, AX, LN, P, mir, smooth, stroke, bez, svg, png, blur, f };
