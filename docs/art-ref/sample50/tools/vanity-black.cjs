// 💄 전구 거울 화장대 (검정 × 핫핑크) 견본 — 기존 neon_vanity 그림(353×442)을 영역별로 다시 칠하고 화장품 더미를 SVG 로 얹음. 생성 0
// node vanity-black.cjs <neon_vanity.webp> <out.webp> [--debug prefix]
const sharp = require('sharp');
const [inp, out] = process.argv.slice(2); const DBG = process.argv.includes('--debug') ? process.argv[process.argv.indexOf('--debug') + 1] : null;
const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
// 영역 (그림 좌표)
const PANEL = [[36, 50], [252, 0], [262, 8], [262, 150], [36, 232]];             // 거울 판 전체
const GLASS = [[72, 64], [236, 24], [238, 150], [72, 214]];                      // 거울 유리
const TOP = [[0, 230], [36, 216], [268, 158], [352, 188], [352, 196], [80, 272], [0, 236]]; // 책상 윗면
const KEEP = [[[50, 165], [152, 165], [152, 242], [50, 242]], [[160, 135], [292, 135], [292, 212], [160, 212]]]; // 기존 화장품
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
(async () => {
  const { data: d, info } = await sharp(inp).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, o = Buffer.from(d);
  const bulb = new Float32Array(W * H);
  // 화장품 찾기: 상자 밖 배경(거울·윗면)에서 진한 선을 넘지 않고 번져 닿는 곳 = 배경, 상자 안에서 안 닿은 곳 = 화장품
  const Lm = (i) => (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / 255, inK = (x, y) => KEEP.some((P) => inPoly(x, y, P));
  const bg = new Uint8Array(W * H), st = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (d[i + 3] > 8 && !inK(x, y) && (inPoly(x, y, GLASS) || inPoly(x, y, TOP)) && Lm(i) >= 0.42) { bg[y * W + x] = 1; st.push(y * W + x); } }
  while (st.length) { const p = st.pop(), x = p % W, y = (p - x) / W; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const q = Y * W + X; if (bg[q] || !inK(X, Y)) continue; const i = q * 4; if (d[i + 3] < 8 || Lm(i) < 0.42) continue; bg[q] = 1; st.push(q); } }
  const cos = (x, y) => inK(x, y) && !bg[y * W + x];
  // 화장품 덩어리 (연결 요소)
  const lab = new Int32Array(W * H).fill(-1), comps = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (lab[y * W + x] >= 0 || !cos(x, y) || d[(y * W + x) * 4 + 3] < 8) continue; const id = comps.length, c = { id, x0: x, y0: y, x1: x, y1: y, n: 0 }, q = [y * W + x]; lab[y * W + x] = id;
    while (q.length) { const p = q.pop(), px = p % W, py = (p - px) / W; c.n++; c.x0 = Math.min(c.x0, px); c.x1 = Math.max(c.x1, px); c.y0 = Math.min(c.y0, py); c.y1 = Math.max(c.y1, py);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = px + dx, Y = py + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const r = Y * W + X; if (lab[r] >= 0 || !cos(X, Y) || d[r * 4 + 3] < 8) continue; lab[r] = id; q.push(r); } }
    comps.push(c); }
  if (process.env.COMPS) console.log(JSON.stringify(comps.filter((c) => c.n > 40)));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4; if (d[i + 3] < 8) continue;
    const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), L = (0.3 * r + 0.59 * g + 0.11 * b) / 255, sat = mx ? (mx - mn) / mx : 0;
    if (L < 0.36) continue; // 선은 그대로
    if (cos(x, y)) { // 화장품: 핫핑크 쪽으로 채도 올림
      const hp = [255, 40, 140]; const t = 0.25; for (let k = 0; k < 3; k++) o[i + k] = Math.round(d[i + k] * (1 - t) + hp[k] * t * L); continue; }
    const inPanel = inPoly(x, y, PANEL), inGlass = inPoly(x, y, GLASS);
    if (inPanel && L > 0.9 && sat < 0.22) { bulb[y * W + x] = 1; continue; } // 전구
    if (inGlass) { // 거울: 은색 + 핫핑크 비침
      const c = lerp(hex('#3a2434'), hex('#f3c6dc'), Math.min(1, Math.max(0, (L - 0.45) / 0.5)) ** 1.2); for (let k = 0; k < 3; k++) o[i + k] = Math.round(c[k]); continue; }
    const t = Math.min(1, Math.max(0, (L - 0.58) / 0.36));
    let c;
    if (!inPanel && inPoly(x, y, TOP)) { c = lerp(hex('#a10c55'), hex('#ff4aa2'), t); if (t > 0.86) c = lerp(c, [255, 232, 244], (t - 0.86) / 0.14 * 0.85); } // 윗면 = 핫핑크 에나멜
    else { c = lerp(hex('#180d14'), hex('#6a3f58'), t ** 1.15); if (t > 0.9) c = lerp(c, hex('#ffd3e8'), (t - 0.9) / 0.1 * 0.8); } // 몸통·거울 틀 = 검정 래커
    if (sat < 0.1 && L > 0.86 && !inPanel) c = lerp(hex('#c9cdd6'), hex('#ffffff'), (L - 0.86) / 0.14); // 손잡이 = 은색
    for (let k = 0; k < 3; k++) o[i + k] = Math.round(c[k]);
  }
  // 윗면 반사 얼룩 정리: 윗면(화장품 제외) 5×5 평균
  { const src = Buffer.from(o); for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { if (!inPoly(x, y, TOP) || inPoly(x, y, PANEL) || cos(x, y)) continue; const i = (y * W + x) * 4; if (Lm(i) < 0.36) continue; let r = 0, g = 0, b = 0, n = 0;
    for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) { const q = ((y + j) * W + x + k) * 4; if (src[q + 3] < 8 || !inPoly(x + k, y + j, TOP) || Lm(q) < 0.36) continue; r += src[q]; g += src[q + 1]; b += src[q + 2]; n++; }
    if (n) { o[i] = r / n; o[i + 1] = g / n; o[i + 2] = b / n; } } }
  // 전구 둘레 핑크 빛 (거울 판 위에만)
  const R = 9, glow = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!bulb[y * W + x]) continue; for (let j = -R; j <= R; j++) for (let k = -R; k <= R; k++) { const X = x + k, Y = y + j; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const dd = Math.hypot(j, k); if (dd <= R) glow[Y * W + X] += (1 - dd / R) / 30; } }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, gv = Math.min(0.75, glow[y * W + x]); if (!gv || bulb[y * W + x] || d[i + 3] < 8 || !inPoly(x, y, PANEL)) continue; const pk = [255, 70, 160]; for (let k = 0; k < 3; k++) o[i + k] = Math.round(o[i + k] + (pk[k] - o[i + k]) * gv * 0.8); }
  // 화장품 더미 = 기존 소품 그림(팔레트·매니큐어·립스틱·향수 트레이)을 줄여 윗면에 얹음 (그린 붓 터치 그대로, 뒤→앞 순서)
  const PROPS = require('path').join(require('path').dirname(inp));
  const PILE = [['nail_trio', 330, 194, 48], ['palette', 298, 208, 58], ['lipstick_trio', 246, 221, 44], ['perfume_tray', 124, 256, 46]];
  const comp = [];
  for (const [id, x, y, w] of PILE) { const im = await sharp(require('path').join(PROPS, id + '.webp')).resize(w).png().toBuffer(); const m = await sharp(im).metadata();
    const sh = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '"><defs><filter id="f"><feGaussianBlur stdDeviation="2.2"/></filter></defs><ellipse cx="' + (x + 3) + '" cy="' + (y - 3) + '" rx="' + w * 0.46 + '" ry="' + w * 0.12 + '" fill="#4a0428" opacity=".5" filter="url(#f)"/></svg>');
    comp.push({ input: sh, left: 0, top: 0 }, { input: im, left: Math.round(x - m.width / 2), top: Math.round(y - m.height) }); }
  let img = sharp(o, { raw: { width: W, height: H, channels: 4 } }).composite(comp);
  await img.webp({ quality: 92, alphaQuality: 100 }).toFile(out);
  if (DBG) { const dbg = Buffer.from(d); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (inPoly(x, y, GLASS)) dbg[i + 2] = 255; else if (inPoly(x, y, PANEL)) dbg[i] = 255; else if (inPoly(x, y, TOP)) dbg[i + 1] = 255; if (KEEP.some((P) => inPoly(x, y, P))) dbg[i] = dbg[i + 1] = 0; } await sharp(dbg, { raw: { width: W, height: H, channels: 4 } }).png().toFile(DBG + '-regions.png'); }
})();
