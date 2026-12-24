// 덩어리 옮기기(12/24 검수 twin: 양갈래는 묶은 자리부터 끝까지 한 덩어리로 — 늘이거나 비틀지 않게)
//   PIECE = { poly: [[x,y]...] (원본 좌표), a: [묶은 자리 x, y], s: 배율(같은 비율로 줄임), fe: 가장자리 폭 }
//   덩어리 안: (x,y) → 기본 워프가 묶은 자리를 보내는 곳 + s·((x,y) − 묶은 자리)  ← 닮은꼴(모양 그대로)
//   경계 fe px 안에서만 기본 워프와 섞음 → 가중치 지도는 다각형까지 거리로 미리 만듦
const W = 1024, H = 1536;
function inPoly(p, x, y) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
function segD(px, py, [ax, ay], [bx, by]) { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(px - ax - t * dx, py - ay - t * dy); }
const cache = new Map();
function weightMap(pc) { const key = JSON.stringify(pc.poly) + pc.fe; if (cache.has(key)) return cache.get(key); const S = 2, gw = W / S + 1, gh = H / S + 1, m = new Float32Array(gw * gh), p = pc.poly, fe = pc.fe;
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const x = i * S, y = j * S; let d = 1e9; for (let k = 0, l = p.length - 1; k < p.length; l = k++) d = Math.min(d, segD(x, y, p[l], p[k])); const sd = inPoly(p, x, y) ? d : -d; const t = Math.min(1, Math.max(0, (sd + fe / 2) / fe)); m[j * gw + i] = t * t * (3 - 2 * t); }
  const f = (x, y) => { x = Math.min(W - 0.01, Math.max(0, x)) / S; y = Math.min(H - 0.01, Math.max(0, y)) / S; const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j; return (m[j * gw + i] * (1 - u) + m[j * gw + i + 1] * u) * (1 - v) + (m[(j + 1) * gw + i] * (1 - u) + m[(j + 1) * gw + i + 1] * u) * v; };
  cache.set(key, f); return f; }
function applyPieces(o, x, y, X, Y, base) { for (const pc of o.PIECE || []) { const w = weightMap(pc)(x, y); if (!w) continue; const ck = o.T0 + '/' + o.SC + '/' + o.SB; if (!pc._t || pc._k !== ck) { pc._t = base(pc.a[0], pc.a[1]); pc._k = ck; } const [tx, ty] = pc._t; const px = tx + pc.s * (x - pc.a[0]), py = ty + pc.s * (y - pc.a[1]); X += (px - X) * w; Y += (py - Y) * w; } return [X, Y]; }
module.exports = { applyPieces };
