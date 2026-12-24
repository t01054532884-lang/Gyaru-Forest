// 4배 워프(12/24 관리자 검수: 1배 최근접 · min 방식은 선 안쪽에 1px 점선 톱니) — warp4(src1x, o, fwd, inv) → 1x RGBA
//   ① 층 그림 칸만 잘라 lanczos 4배 ② 4배에서 선 넓히기(줄어드는 비율만큼, 가장 가까운 선 색) + 넓힌 칸 가장자리 흐림(1배 0.7px = 4배 σ 2.8)
//   ③ 4배 출력 칸마다 역사상 → bicubic(Catmull-Rom, 알파 곱셈) ④ sharp 로 1/4 줄임(lanczos3) ⑤ 1024×1536 에 붙임
const sharp = require('sharp'); const W = 1024, H = 1536, Q = 4, LINEV = 100, LW = 6;
function bbox(b, th = 0) { let x0 = W, y0 = H, x1 = -1, y1 = -1; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (b[(y * W + x) * 4 + 3] > th) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return x1 < 0 ? null : [x0, y0, x1, y1]; }
const cr = (t) => { t = Math.abs(t); return t < 1 ? 1.5 * t * t * t - 2.5 * t * t + 1 : t < 2 ? -0.5 * t * t * t + 2.5 * t * t - 4 * t + 2 : 0; };
async function warp4(src, o, fwd, inv, opt = {}) {
  const bb = bbox(src); if (!bb) return Buffer.alloc(W * H * 4); const M = 24;
  const sx0 = Math.max(0, bb[0] - M), sy0 = Math.max(0, bb[1] - M), sx1 = Math.min(W - 1, bb[2] + M), sy1 = Math.min(H - 1, bb[3] + M), sw = sx1 - sx0 + 1, sh = sy1 - sy0 + 1;
  // 출력 칸: 원본 칸 테두리를 앞으로 사상
  let ox0 = W, oy0 = H, ox1 = 0, oy1 = 0; const acc = (x, y) => { const [X, Y] = fwd(o, x, y); ox0 = Math.min(ox0, X); oy0 = Math.min(oy0, Y); ox1 = Math.max(ox1, X); oy1 = Math.max(oy1, Y); };
  for (let x = sx0; x <= sx1; x += 4) { acc(x, sy0); acc(x, sy1); } for (let y = sy0; y <= sy1; y += 4) { acc(sx0, y); acc(sx1, y); }
  ox0 = Math.max(0, Math.floor(ox0) - M); oy0 = Math.max(0, Math.floor(oy0) - M); ox1 = Math.min(W - 1, Math.ceil(ox1) + M); oy1 = Math.min(H - 1, Math.ceil(oy1) + M); const ow = ox1 - ox0 + 1, oh = oy1 - oy0 + 1;
  // ① 4배
  const SW = sw * Q, SH = sh * Q; const S = await sharp(src, { raw: { width: W, height: H, channels: 4 } }).extract({ left: sx0, top: sy0, width: sw, height: sh }).resize(SW, SH, { kernel: 'lanczos3' }).raw().toBuffer();
  // ② 선 넓히기(4배): 1배 칸마다 가로 · 세로 반지름(4배 px)
  let nAdd = 0; if (!opt.noWiden) { const RX = new Float32Array(sw * sh), RY = new Float32Array(sw * sh); for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) { const gx = sx0 + x, gy = sy0 + y; const [p0, q0] = fwd(o, gx, gy), [p] = fwd(o, gx + 1, gy), [, q] = fwd(o, gx, gy + 1); const a = Math.abs(p - p0), b = q - q0; RX[y * sw + x] = a < 0.95 ? LW * (1 - a) / a / 2 * Q : 0; RY[y * sw + x] = b < 0.95 ? LW * (1 - b) / b / 2 * Q : 0; }
    const NS = SW * SH, dark = (k) => S[k * 4 + 3] > 160 && Math.max(S[k * 4], S[k * 4 + 1], S[k * 4 + 2]) < LINEV; const Wd = Buffer.from(S), mask = Buffer.alloc(NS);
    for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) { const k = y * SW + x; if (S[k * 4 + 3] < 128 || dark(k)) continue; const g = ((y / Q) | 0) * sw + ((x / Q) | 0); const rx = Math.round(RX[g]), ry = Math.round(RY[g]); if (!rx && !ry) continue; let hit = -1, best = 1e9;
      for (let t = 1; t <= rx && t < best; t++) { if (x - t >= 0 && dark(k - t)) { best = t; hit = k - t; break; } if (x + t < SW && dark(k + t)) { best = t; hit = k + t; break; } }
      for (let t = 1; t <= ry && t < best; t++) { if (y - t >= 0 && dark(k - t * SW)) { best = t; hit = k - t * SW; break; } if (y + t < SH && dark(k + t * SW)) { best = t; hit = k + t * SW; break; } }
      if (hit >= 0) { for (let c = 0; c < 3; c++) Wd[k * 4 + c] = S[hit * 4 + c]; mask[k] = 255; nAdd++; } }
    const mb = await sharp(mask, { raw: { width: SW, height: SH, channels: 1 } }).blur(2.8).extractChannel(0).raw().toBuffer();
    for (let k = 0; k < NS; k++) { const m = mb[k] / 255; if (!m) continue; for (let c = 0; c < 3; c++) S[k * 4 + c] = Math.round(S[k * 4 + c] * (1 - m) + Wd[k * 4 + c] * m); } }
  // ③ 4배 워프 · bicubic
  const OW = ow * Q, OH = oh * Q, O = Buffer.alloc(OW * OH * 4);
  for (let Y = 0; Y < OH; Y++) { const gy = oy0 + (Y + 0.5) / Q - 0.5; for (let X = 0; X < OW; X++) { const gx = ox0 + (X + 0.5) / Q - 0.5; const [ax, ay] = inv(gx, gy); const fx = (ax - sx0 + 0.5) * Q - 0.5, fy = (ay - sy0 + 0.5) * Q - 0.5; if (fx < -2 || fy < -2 || fx > SW + 1 || fy > SH + 1) continue;
      const ix = Math.floor(fx), iy = Math.floor(fy), u = fx - ix, v = fy - iy; let r = 0, g = 0, b = 0, a = 0; const wx = [cr(u + 1), cr(u), cr(1 - u), cr(2 - u)], wy = [cr(v + 1), cr(v), cr(1 - v), cr(2 - v)];
      for (let j = 0; j < 4; j++) { const yy = iy - 1 + j; if (yy < 0 || yy >= SH) continue; for (let i = 0; i < 4; i++) { const xx = ix - 1 + i; if (xx < 0 || xx >= SW) continue; const w = wx[i] * wy[j]; if (!w) continue; const p = (yy * SW + xx) * 4, al = S[p + 3] * w; r += S[p] * al; g += S[p + 1] * al; b += S[p + 2] * al; a += al; } }
      if (a <= 0.5) continue; const p = (Y * OW + X) * 4; O[p] = Math.max(0, Math.min(255, r / a)); O[p + 1] = Math.max(0, Math.min(255, g / a)); O[p + 2] = Math.max(0, Math.min(255, b / a)); O[p + 3] = Math.max(0, Math.min(255, a)); } }
  // ④ 1/4 · ⑤ 붙이기
  const D = await sharp(O, { raw: { width: OW, height: OH, channels: 4 } }).resize(ow, oh, { kernel: 'lanczos3' }).raw().toBuffer(); const out = Buffer.alloc(W * H * 4);
  for (let y = 0; y < oh; y++) D.copy(out, ((oy0 + y) * W + ox0) * 4, y * ow * 4, (y + 1) * ow * 4); return { out, nAdd };
}
module.exports = { warp4, bbox };
