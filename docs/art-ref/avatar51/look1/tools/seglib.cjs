// 따오기 공통: 배경 번짐 지우기 · 색 분류 · 연결 덩어리 · 구멍 메우기 · 다각형
const sharp = require('sharp');
async function load(p) { const { data, info } = await sharp(p).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { d: data, W: info.width, H: info.height }; }
function hsv(r, g, b) { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), dd = mx - mn; let h = 0; if (dd) { if (mx === r) h = ((g - b) / dd) % 6; else if (mx === g) h = (b - r) / dd + 2; else h = (r - g) / dd + 4; h *= 60; if (h < 0) h += 360; } return [h, mx ? dd / mx : 0, mx]; }
function polyMask(W, H, polys) { // 다각형 안 = 1 (짝홀 규칙)
  const m = new Uint8Array(W * H);
  for (const P of polys) for (let y = 0; y < H; y++) { const xs = []; for (let i = 0; i < P.length; i++) { const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length]; if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) xs.push(x1 + (y - y1) * (x2 - x1) / (y2 - y1)); } xs.sort((a, b) => a - b); for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.max(0, Math.ceil(xs[k])); x <= Math.min(W - 1, Math.floor(xs[k + 1])); x++) m[y * W + x] ^= 1; }
  return m;
}
const mirP = (P, AX = 511) => P.map(([x, y]) => [2 * AX - x, y]).reverse();
const symP = (P, AX = 511) => [...P, ...mirP(P, AX)]; // 왼쪽 반 다각형(가운데에서 시작·끝) → 전체
function flood(W, H, seed, ok) { const out = new Uint8Array(W * H), q = new Int32Array(W * H); let h = 0, t = 0; for (const i of seed) if (ok(i) && !out[i]) { out[i] = 1; q[t++] = i; } while (h < t) { const i = q[h++], x = i % W; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < W * H && !out[j] && ok(j)) { out[j] = 1; q[t++] = j; } } return out; }
function fillHoles(W, H, m) { const bg = flood(W, H, [...Array(W).keys(), ...Array(W).keys()].map((x, k) => (k < W ? x : (H - 1) * W + x)).concat([...Array(H).keys()].flatMap((y) => [y * W, y * W + W - 1])), (i) => !m[i]); const o = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) o[i] = bg[i] ? 0 : 1; return o; }
function grad(W, H, d, D = 3) { const L = new Float32Array(W * H), G = new Float32Array(W * H); for (let i = 0; i < W * H; i++) L[i] = 0.3 * d[i * 4] + 0.55 * d[i * 4 + 1] + 0.15 * d[i * 4 + 2]; for (let y = D; y < H - D; y++) for (let x = D; x < W - D; x++) { const i = y * W + x; G[i] = Math.hypot(L[i + D] - L[i - D], L[i + D * W] - L[i - D * W]) / 2; } return G; }
function dilate(W, H, m, r) { let a = m; for (let k = 0; k < r; k++) { const b = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) if (a[i]) { b[i] = 1; const x = i % W; if (x > 0) b[i - 1] = 1; if (x < W - 1) b[i + 1] = 1; if (i >= W) b[i - W] = 1; if (i < W * H - W) b[i + W] = 1; } a = b; } return a; }
function erode(W, H, m, r) { const inv = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) inv[i] = m[i] ? 0 : 1; const d = dilate(W, H, inv, r); for (let i = 0; i < W * H; i++) inv[i] = d[i] ? 0 : 1; return inv; }
function largest(W, H, m, near) { const lab = new Int32Array(W * H).fill(-1); let best = null; for (let i = 0; i < W * H; i++) if (m[i] && lab[i] < 0) { const c = flood(W, H, [i], (j) => m[j] && lab[j] < 0); let n = 0, has = false; for (let j = 0; j < W * H; j++) if (c[j]) { lab[j] = i; n++; if (near && j === near) has = true; } if (near ? has : (!best || n > best.n)) best = { n, c }; if (near && has) break; } return best ? best.c : new Uint8Array(W * H); }
async function save(p, W, H, rgba) { await sharp(Buffer.from(rgba), { raw: { width: W, height: H, channels: 4 } }).png().toFile(p); }
// 몸 원본은 살짝 오른쪽을 향해 있어 줄마다 가운데 선이 다름 (초커 516 · 코르셋 끈 538 · 허벅지 사이 511 · 통굽 사이 532, 최종 좌표)
const OFFK = [[0, 5], [500, 5], [590, 27], [760, 27], [800, 23], [860, 30], [940, 29], [1000, 23], [1040, 13], [1100, 0], [1160, -8], [1200, -6], [1300, 21], [1536, 21]]; // 다리: 왼다리 가운데 선을 x 412 로 곧게 (예전 좌표 다리 가운데 442→404 로 바깥으로 벌어지던 것)
function bodyOff(y) { for (let k = 1; k < OFFK.length; k++) if (y <= OFFK[k][0]) { const [y0, a] = OFFK[k - 1], [y1, b] = OFFK[k]; return Math.round(a + (b - a) * (y - y0) / (y1 - y0)); } return OFFK[OFFK.length - 1][1]; }
const adj = (P, AX = 511) => P.map(([x, y]) => [x === AX ? x : x - bodyOff(y), y]); // 예전(가운데 511 고정) 좌표로 잰 점 → 새 좌표
module.exports = { bodyOff, adj, load, hsv, polyMask, mirP, symP, flood, fillHoles, grad, dilate, erode, largest, save };
