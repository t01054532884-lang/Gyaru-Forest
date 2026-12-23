// 기본 옷 A1(티 · 치마) · A2(레그워머 · 통굽) → 01-a 몸 틀(1024×1536) 층, 앞 + 뒤
//   앞: 01-a 에서 화가가 이 몸에 그린 옛 층(bun/doll 커밋본)의 모양에 점 짝을 맞춰 TPS 로 옮김(옛 층의 피부 조각 · 띠 번짐은 안 가져옴)
//   뒤: 뒷몸(back_body) = 앞 몸 좌우 뒤집기 → 앞 점 짝의 틀 x 를 뒤집고(1023 − x), 원본 x 는 뒤 그림 안에서 같은 쪽 점(cb + cf − x)
//   점 짝: [틀x, 틀y, 원본x, 원본y] — 원본 = gpt/hf/A1-tee-skirt.webp · A2-legwarmer-shoes.webp (2048×1360, 투명)
//   신발 입구 안(어두운 자두색) · 레그워머 위 안쪽 면은 다리 뒤쪽이라 투명으로(다리는 옷 밑 층이라 그대로 보임)
//   진주 방울(레그워머 앞) · 버클(신발 앞)은 색 고정 층으로 따로: legwarmer_pearl · shoes_buckle
const path = require('path'), fs = require('fs'), sharp = require('sharp'); const { warp, W, H } = require('./warp.cjs');
const HF = path.join(__dirname, '../../gpt/hf'), OUT = path.join(__dirname, 'doll');
const back = (pairs, cf, cb) => pairs.map(([x, y, s, t]) => [1023 - x, y, cb + cf - s, t]);
const affine = (sc, tc, kx, ky, sy0, ty0, w, h) => { const P = []; for (const [u, v] of [[-1, 0], [1, 0], [-1, 1], [1, 1], [0, 0.5]]) P.push([tc + u * w * kx / 2, ty0 + v * h * ky, sc + u * w / 2, sy0 + v * h]); return P; }; // 원본 가운데 x sc, 위 sy0, 폭 w, 높이 h → 틀 가운데 tc, 위 ty0, 배율 kx · ky
const TEE = [
  [477, 471, 462, 28], [553, 471, 686, 28], [512, 490, 575, 100], [445, 478, 360, 50], [579, 478, 790, 50],
  [372, 562, 247, 222], [652, 562, 907, 222], [402, 584, 315, 262], [622, 584, 838, 262], [433, 604, 385, 300], [591, 604, 765, 300],
  [447, 620, 397, 332], [577, 620, 757, 332], [451, 634, 427, 418], [575, 634, 727, 418], [441, 659, 406, 460], [585, 659, 748, 460],
  [404, 711, 333, 600], [620, 711, 822, 600], [512, 734, 575, 658], [455, 729, 445, 645], [569, 729, 705, 645], [512, 600, 575, 330], [512, 680, 575, 520]];
const SKIRT = [ // 허리띠 위 끝은 티 밑으로 20px 넘게(티 밑단 옆 711 · 가운데 734)
  [424, 688, 350, 731], [600, 688, 800, 731], [512, 694, 575, 745], [397, 714, 308, 843], [627, 714, 843, 843], [512, 742, 575, 857],
  [325, 804, 132, 1115], [699, 804, 1007, 1115], [363, 846, 191, 1195], [661, 846, 951, 1195], [410, 864, 302, 1243], [610, 864, 847, 1243], [512, 882, 575, 1293], [512, 800, 575, 1040]];
// 레그워머: 원본 통 가운데(왼 408 · 오른 700, 뒤 1313 · 1615), 폭 237(뒤 243), 위 10 · 아래 668 → 틀 가운데 436 · 586, 위 1015 · 아래 1310
const LWK = 0.506, LWY = (1310 - 1015) / 658;
const SHK = 0.495, SHY = 0.41; // 신발: 원본 가운데 401 · 716(뒤 1305 · 1618), 밑 1329 → 틀 가운데 434 · 590, 밑 1523
const PIECES = {
  tee: { src: 'A1-tee-skirt.webp', clip: [230, 10, 925, 665], box: [355, 455, 670, 745], pairs: TEE },
  back_tee: { src: 'A1-tee-skirt.webp', clip: [1123, 10, 1818, 665], box: [353, 455, 668, 745], pairs: back(TEE, 576.5, 1469.5) },
  skirt: { src: 'A1-tee-skirt.webp', clip: [120, 712, 1020, 1300], box: [310, 676, 715, 895], pairs: SKIRT },
  back_skirt: { src: 'A1-tee-skirt.webp', clip: [1025, 712, 1925, 1300], box: [308, 676, 713, 895], pairs: back(SKIRT, 570, 1475.5) },
  legwarmer: { src: 'A2-legwarmer-shoes.webp', parts: [{ clip: [215, 0, 552, 675], pairs: affine(408, 436, LWK, LWY, 10, 1015, 237, 658) }, { clip: [557, 0, 895, 675], pairs: affine(700, 586, LWK, LWY, 10, 1015, 237, 658) }], box: [300, 1005, 724, 1330],
    holes: [[410, 30], [700, 30]], sub: { name: 'legwarmer_pearl', zone: [[215, 100, 330, 360], [775, 100, 895, 360]] } },
  back_legwarmer: { src: 'A2-legwarmer-shoes.webp', parts: [{ clip: [1165, 0, 1462, 675], pairs: affine(1313, 1023 - 586, LWK * 237 / 243, LWY, 10, 1015, 243, 658) }, { clip: [1468, 0, 1765, 675], pairs: affine(1615, 1023 - 436, LWK * 237 / 243, LWY, 10, 1015, 243, 658) }], box: [300, 1005, 724, 1330], holes: [[1313, 30], [1615, 30]] },
  shoes: { src: 'A2-legwarmer-shoes.webp', parts: [{ clip: [236, 700, 559, 1335], pairs: affine(401, 434, SHK, SHY, 709, 1523 - 620 * SHY, 311, 620) }, { clip: [560, 700, 882, 1335], pairs: affine(716, 590, SHK, SHY, 709, 1523 - 620 * SHY, 311, 620) }], box: [330, 1240, 694, 1530],
    holes: 'shoe', sub: { name: 'shoes_buckle', zone: [[280, 770, 400, 950], [720, 770, 840, 950]] } },
  back_shoes: { src: 'A2-legwarmer-shoes.webp', parts: [{ clip: [1140, 700, 1462, 1335], pairs: affine(1305, 1023 - 590, SHK * 311 / 307, SHY, 709, 1523 - 620 * SHY, 307, 620) }, { clip: [1463, 700, 1785, 1335], pairs: affine(1618, 1023 - 434, SHK * 311 / 307, SHY, 709, 1523 - 620 * SHY, 307, 620) }], box: [330, 1240, 694, 1530], holes: 'shoe' },
};
// 원본에서 구멍(다리 뒤쪽 면) 지우기: 씨앗 색과 가까운 점을 이어 채움 / 'shoe' = 신발 입구 안 어두운 자두색(R 64~95, G ≤ 22, B ≤ 40) 덩어리 중 위쪽(y 715~830) 큰 것
function holes(src, P, report) { const { data: d, width: SW, height: SH } = src; const kill = new Uint8Array(SW * SH);
  const grow = (seed, ok, lim) => { const st = [seed], seen = new Set([seed]), mem = []; while (st.length && mem.length < lim) { const k = st.pop(); mem.push(k); const x = k % SW; for (const q of [k - 1, k + 1, k - SW, k + SW]) { if (q < 0 || q >= SW * SH || seen.has(q)) continue; if (Math.abs((q % SW) - x) > 1) continue; seen.add(q); if (ok(q)) st.push(q); } } return mem; };
  if (P.holes === 'shoe') { const ok = (q) => { const r = d[q * 4], g = d[q * 4 + 1], b = d[q * 4 + 2]; return d[q * 4 + 3] > 200 && r >= 64 && r <= 95 && g <= 22 && b <= 40; };
    for (const pt of P.parts) { const [x0, , x1] = pt.clip; let best = []; const done = new Uint8Array(SW * SH); for (let y = 715; y < 830; y += 3) for (let x = x0; x < x1; x += 3) { const k = y * SW + x; if (done[k] || !ok(k)) continue; const m = grow(k, ok, 200000); for (const q of m) done[q] = 1; if (m.length > best.length) best = m; } for (const q of best) kill[q] = 1; report.push(best.length); } }
  else if (Array.isArray(P.holes)) for (const [sx, sy] of P.holes) { let seed = -1; for (let y = sy; y < sy + 40 && seed < 0; y++) { const k = y * SW + sx; const l = 0.299 * d[k * 4] + 0.587 * d[k * 4 + 1] + 0.114 * d[k * 4 + 2]; if (d[k * 4 + 3] > 200 && l > 70) seed = k; } if (seed < 0) { report.push(0); continue; }
    const c0 = [d[seed * 4], d[seed * 4 + 1], d[seed * 4 + 2]]; const ok = (q) => d[q * 4 + 3] > 200 && Math.abs(d[q * 4] - c0[0]) + Math.abs(d[q * 4 + 1] - c0[1]) + Math.abs(d[q * 4 + 2] - c0[2]) < 75; const m = grow(seed, ok, 60000); for (const q of m) kill[q] = 1; report.push(m.length); }
  if (P.holes === 'shoe') for (let it = 0; it < 3; it++) { const e = Uint8Array.from(kill); for (let k = SW; k < SW * SH - SW; k++) if (kill[k] && (!kill[k - 1] || !kill[k + 1] || !kill[k - SW] || !kill[k + SW])) e[k] = 0; kill.set(e); } // 입구 안 가장자리 3px 는 남겨 안쪽 선으로
  // 구멍 가장자리 1px(섞인 점)도 같이(레그워머)
  const k2 = Uint8Array.from(kill); if (P.holes !== 'shoe') for (let k = SW; k < SW * SH - SW; k++) if (!kill[k] && (kill[k - 1] || kill[k + 1] || kill[k - SW] || kill[k + SW])) { const l = 0.299 * d[k * 4] + 0.587 * d[k * 4 + 1] + 0.114 * d[k * 4 + 2]; if (l > 40) k2[k] = 1; }
  const out = Buffer.from(d); for (let k = 0; k < SW * SH; k++) if (k2[k]) out[k * 4 + 3] = 0; return { data: out, width: SW, height: SH }; }
// 흰 · 은색(채도 낮고 밝음) 점 → 따로(진주 · 버클)
function split(buf, zoneT, round) { const inZ = (x, y) => zoneT.some(([x0, y0, x1, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1); const L = (j) => 0.299 * buf[j] + 0.587 * buf[j + 1] + 0.114 * buf[j + 2]; const sat = (j) => { const mx = Math.max(buf[j], buf[j + 1], buf[j + 2]), mn = Math.min(buf[j], buf[j + 1], buf[j + 2]); return mx ? (mx - mn) / mx : 0; }; const isW = (j) => { const r = buf[j], g = buf[j + 1], b = buf[j + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b); return buf[j + 3] && mx > 150 && (mx - mn) / mx < 0.2; };
  const grown = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y * W + x; if (grown[k] || !inZ(x, y) || !isW(k * 4)) continue; const st = [k], mem = [], seen = new Set([k]); while (st.length && mem.length <= 700) { const q = st.pop(); mem.push(q); const qx = q % W; for (const r of [q - 1, q + 1, q - W, q + W]) { const rx = r % W, ry = (r / W) | 0; if (seen.has(r) || Math.abs(rx - qx) > 1 || !inZ(rx, ry)) continue; seen.add(r); if (buf[r * 4 + 3] && L(r * 4) >= 105 && sat(r * 4) < 0.42) st.push(r); } } let ok = mem.length <= 700; if (ok && round) { let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; for (const q of mem) { const qx = q % W, qy = (q / W) | 0; x0 = Math.min(x0, qx); x1 = Math.max(x1, qx); y0 = Math.min(y0, qy); y1 = Math.max(y1, qy); } const bw = x1 - x0 + 1, bh = y1 - y0 + 1; ok = mem.length >= 60 && mem.length / (bw * bh) >= 0.5 && Math.max(bw, bh) / Math.min(bw, bh) < 1.6; } if (ok) for (const q of mem) grown[q] = 1; else for (const q of mem) grown[q] = !round && isW(q * 4) ? 1 : 2; } for (let k = 0; k < W * H; k++) if (grown[k] === 2) grown[k] = 0;
  return splitG(buf, grown); }
function splitG(buf, grown) { const sub = Buffer.alloc(W * H * 4); let n = 0; for (let k = 0; k < W * H; k++) if (grown[k]) { buf.copy(sub, k * 4, k * 4, k * 4 + 4); buf[k * 4 + 3] = 0; n++; } return { sub, n }; }
function splitOld(buf, zoneT) { const sub = Buffer.alloc(W * H * 4); let n = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!zoneT.some(([x0, y0, x1, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1)) continue; const j = (y * W + x) * 4; if (!buf[j + 3]) continue; const r = buf[j], g = buf[j + 1], b = buf[j + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (mx > 150 && (mx - mn) / mx < 0.2) { buf.copy(sub, j, j, j + 4); buf[j + 3] = 0; n++; } } return { sub, n }; }
const mapZone = (z, pairs) => z; // (구역은 틀 좌표로 줌)
const lum = (d, j) => 0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2];
function baseColor(d) { const m = new Map(); for (let j = 0; j < d.length; j += 4) { if (d[j + 3] < 250 || lum(d, j) < 60) continue; const k = ((d[j] >> 3) << 10) | ((d[j + 1] >> 3) << 5) | (d[j + 2] >> 3); m.set(k, (m.get(k) || 0) + 1); } const k = [...m].sort((a, b) => b[1] - a[1])[0][0]; return [((k >> 10) & 31) * 8 + 4, ((k >> 5) & 31) * 8 + 4, (k & 31) * 8 + 4]; }
// 층 나누기 = 3팀 bun/tools/body.cjs layer() 와 같은 규칙: 선 비율 la = 최대 채널 v ≤ 72 → 1, ≥ 128 → 0, 사이는 (128 − v)/56
//   mask = 회색 t = 200·lum/lum(base), 알파 = 선 아닌 몫 · gloss = 흰색, 알파 (lum/lum(base) − 1.12)/0.45 · fixed = 원본 색, 알파 × la
function splitTone(d, base) { const bl = lum(base, 0); const mask = Buffer.alloc(d.length), gloss = Buffer.alloc(d.length), fixed = Buffer.alloc(d.length); const ts = [];
  for (let j = 0; j < d.length; j += 4) { const a0 = d[j + 3]; if (!a0) continue; const v = Math.max(d[j], d[j + 1], d[j + 2]), la = v <= 72 ? 1 : v >= 128 ? 0 : (128 - v) / 56; const r = lum(d, j) / bl, t = Math.max(0, Math.min(255, Math.round(r * 200)));
    const am = la >= 0.999 ? 0 : (a0 * (1 - la)) / (1 - (a0 / 255) * la); if (am >= 1) { mask[j] = mask[j + 1] = mask[j + 2] = t; mask[j + 3] = Math.round(am); ts.push(t); const ga = Math.min(1, (r - 1.12) / 0.45); if (ga > 0.03) { gloss[j] = gloss[j + 1] = gloss[j + 2] = 255; gloss[j + 3] = Math.round(ga * am); } }
    const af = a0 * la; if (af >= 1) { d.copy(fixed, j, j, j + 3); fixed[j + 3] = Math.round(af); } }
  ts.sort((a, b) => a - b); return { mask, gloss, fixed, mid: +(ts[ts.length >> 1] / 200).toFixed(3) }; }
// 틀 좌표 구역(진주 · 버클): 앞 레그워머 방울은 바깥쪽, 버클은 바깥쪽 띠
const ZONES = { legwarmer_pearl: [[300, 1040, 420, 1180], [604, 1040, 724, 1180]], shoes_buckle: [[368, 1278, 442, 1356], [582, 1278, 656, 1356]] };
// 작은 떨어진 조각(30px 미만, 알파 > 0 8-이웃) 지우기
function dropSmall(b, min = 30) { const N = W * H, lab = new Int32Array(N).fill(-1); let id = 0; for (let k = 0; k < N; k++) { if (!b[k * 4 + 3] || lab[k] >= 0) continue; const st = [k], mem = []; lab[k] = id; while (st.length) { const q = st.pop(); mem.push(q); const x = q % W, y = (q / W) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const r = yy * W + xx; if (b[r * 4 + 3] && lab[r] < 0) { lab[r] = id; st.push(r); } } } if (mem.length < min) for (const q of mem) b[q * 4 + 3] = 0; id++; } }
// 작은 떨어진 조각(30px 미만, 알파 > 0 8-이웃) 지우기
function dropSmall(b, min = 30) { const N = W * H, lab = new Int32Array(N).fill(-1); for (let k = 0; k < N; k++) { if (!b[k * 4 + 3] || lab[k] >= 0) continue; const st = [k], mem = []; lab[k] = 1; while (st.length) { const q = st.pop(); mem.push(q); const x = q % W, y = (q / W) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const r = yy * W + xx; if (b[r * 4 + 3] && lab[r] < 0) { lab[r] = 1; st.push(r); } } } if (mem.length < min) for (const q of mem) b[q * 4 + 3] = 0; } }
// 바깥 선 굵기 맞추기: 투명과 닿은 선(최대 채널 < 100)에 이어진 선 점 중, 가장 가까운 천(불투명 · 최대 채널 ≥ 100)까지 거리 d 가 6 넘는 점을 바깥쪽부터 깎음(알파 × clamp(LWT + 0.5 − d), 반 픽셀 부드럽게)
//   (투명까지 거리 > 천까지 거리인 점은 그대로: 바깥 선만 깎임)
//   원본 선이 2048 그림에서 ~20px 라 0.42~0.5 배로 줄이면 7~10px → 6px 로. 12px 안에 천이 없는 넓은 어두운 면은 그대로
const LWT = 6.6;
function thinOuter(b) { const N = W * H, a = (k) => b[k * 4 + 3], L = (k) => 0.299 * b[k * 4] + 0.587 * b[k * 4 + 1] + 0.114 * b[k * 4 + 2]; const V = (k) => Math.max(b[k * 4], b[k * 4 + 1], b[k * 4 + 2]); const isLine = (k) => a(k) > 0 && V(k) < 100, isFill = (k) => a(k) >= 128 && V(k) >= 100; /* 선 = 최대 채널 < 100 (3팀 선 규칙 72~128 의 가운데) — 밑창 자두색(최대 ~130)은 천 */
  const seen = new Uint8Array(N), st = []; for (let k = W; k < N - W; k++) if (isLine(k) && (a(k - 1) === 0 || a(k + 1) === 0 || a(k - W) === 0 || a(k + W) === 0 || a(k) < 128)) { seen[k] = 1; st.push(k); }
  while (st.length) { const k = st.pop(); for (const q of [k - 1, k + 1, k - W, k + W]) if (q >= 0 && q < N && !seen[q] && isLine(q)) { seen[q] = 1; st.push(q); } }
  const R = 12; let cut = 0; const fac = new Float32Array(N).fill(1); for (let k = 0; k < N; k++) { if (!seen[k]) continue; const x = k % W, y = (k / W) | 0; let best = 1e9, bo = 1e9; for (let dy = -R; dy <= R; dy++) { const yy = y + dy; if (yy < 0 || yy >= H) continue; for (let dx = -R; dx <= R; dx++) { const xx = x + dx; if (xx < 0 || xx >= W) continue; const d2 = dx * dx + dy * dy, q = yy * W + xx; if (d2 < best && isFill(q)) best = d2; if (d2 < bo && a(q) < 128) bo = d2; } } if (best > R * R) continue; const d = Math.sqrt(best); if (Math.sqrt(bo) > d) continue; /* 바깥(투명)보다 천에 더 가까운 점은 안 깎음 → 두 천 사이 어두운 띠(신발 밑창 등)가 끊기지 않게 */ const f = Math.max(0, Math.min(1, LWT + 0.5 - d)); if (f < 1) { fac[k] = f; cut++; } }
  for (let k = 0; k < N; k++) if (fac[k] < 1) b[k * 4 + 3] = Math.round(b[k * 4 + 3] * fac[k]); return cut; }
const save = (n, b) => sharp(b, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(OUT, n + '.png'));
(async () => { fs.mkdirSync(OUT, { recursive: true }); const cache = {}; const only = process.argv[2] ? process.argv[2].split(',') : null; const rep = {};
  for (const [name, P] of Object.entries(PIECES)) { if (only && !only.includes(name)) continue;
    if (!cache[P.src]) { const { data, info } = await sharp(path.join(HF, P.src)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); cache[P.src] = { data, width: info.width, height: info.height }; }
    const hr = []; const src = P.holes ? holes(cache[P.src], P, hr) : cache[P.src];
    let o; if (P.parts) { o = Buffer.alloc(W * H * 4); for (const pt of P.parts) { const q = warp(src, pt.pairs, P.box, pt.clip); for (let j = 0; j < W * H; j++) { const a = q[j * 4 + 3]; if (!a) continue; const ba = o[j * 4 + 3] / 255, aa = a / 255, oa = aa + ba * (1 - aa); for (let c = 0; c < 3; c++) o[j * 4 + c] = Math.round((q[j * 4 + c] * aa + o[j * 4 + c] * ba * (1 - aa)) / oa); o[j * 4 + 3] = Math.round(oa * 255); } } } else o = warp(src, P.pairs, P.box, P.clip);
    dropSmall(o); const cut = thinOuter(o); dropSmall(o); const r = { holes: hr, thinned_px: cut }; if (P.sub) { const { sub, n } = split(o, ZONES[P.sub.name], P.sub.name === 'legwarmer_pearl'); dropSmall(sub); dropSmall(sub); await save(P.sub.name + '_orig', sub); r[P.sub.name] = n; }
    await save(name + '_orig', o); const base = baseColor(o); const { mask, gloss, fixed, mid } = splitTone(o, base); await save(name + '_mask', mask); await save(name + '_gloss', gloss); await save(name + '_fixed', fixed); r.base = '#' + base.map((v) => v.toString(16).padStart(2, '0')).join(''); r.mid = mid; rep[name] = r; console.log(name, JSON.stringify(r)); }
  const old = fs.existsSync(path.join(OUT, 'fit-report.json')) ? JSON.parse(fs.readFileSync(path.join(OUT, 'fit-report.json'), 'utf8')) : {}; fs.writeFileSync(path.join(OUT, 'fit-report.json'), JSON.stringify({ ...old, ...rep }, null, 1)); })();
