// 몸 원본(body_sym, 최종 좌표) → body · corset · skirt · legwear · shoes · choker · bracelet 레이어 (../doll2/)
// 분홍 옷 = mask(밝기 비율 회색, 옷 색 곱하기) / 검정·레이스·망사·금속 = fixed(원래 색) / 피부 = body_mask
// 옆 사람과 잡은 손은 버리고 손을 새로 그림
const path = require('path'), fs = require('fs'); const L = require('./seglib.cjs'); const sharp = require('sharp');
const { smooth, svg, LN } = require('./lib.cjs');
const T = path.resolve(__dirname, '../trace'), OUT = path.resolve(__dirname, '../doll2'), AX = 511;
const KEEP = [[511, 408], [446, 410], [392, 456], [356, 540], [334, 640], [314, 720], [300, 758], [298, 792], [354, 800], [340, 805], [334, 830], [348, 858], [375, 863], [378, 940], [375, 1000], [365, 1040], [351, 1100], [346, 1160], [334, 1196], [326, 1210], [322, 1300], [318, 1500], [511, 1500]];
// 치마 검정 단 (배경과 색이 비슷해 강제로 남김) / 다리 사이 (강제로 배경)
const SKB = [[338, 798], [333, 820], [342, 845], [360, 860], [400, 866], [450, 868], [511, 866], [511, 798]];
const GAP = [[511, 887], [502, 887], [500, 900], [496, 940], [487, 1000], [477, 1040], [464, 1100], [454, 1160], [468, 1200], [511, 1200]];
const GAP2 = JSON.parse(process.env.GAP2 || '[[511,1200],[470,1200],[481,1240],[493,1280],[501,1310],[507,1326],[508,1500],[511,1500]]'); // 새 좌표 그대로 (부츠·통굽 사이)
async function run() {
  const src = await sharp(path.join(T, 'body_sym.png')).sharpen({ sigma: 1, m1: 0.5, m2: 2 }).raw().toBuffer({ resolveWithObject: true });
  const d = src.data, W = src.info.width, H = src.info.height, N = W * H;
  const keep = L.polyMask(W, H, [L.symP(L.adj(KEEP))]), G = L.grad(W, H, d);
  const seeds = []; for (let i = 0; i < N; i++) if (!keep[i] || d[i * 4 + 3] < 128) seeds.push(i);
  for (const [x, y] of (process.env.SEEDS ? JSON.parse(process.env.SEEDS) : [[511, 1000], [511, 1100], [511, 1180]])) { seeds.push(y * W + x); seeds.push(y * W + 2 * AX - x); }
  const bg = L.flood(W, H, seeds, (i) => !keep[i] || d[i * 4 + 3] < 128 || G[i] < 11);
  const sil0 = new Uint8Array(N); for (let i = 0; i < N; i++) sil0[i] = bg[i] ? 0 : 1;
  const skb = L.polyMask(W, H, [L.symP(L.adj(SKB))]), gap = L.polyMask(W, H, [L.symP(L.adj(GAP)), L.symP(GAP2)]);
  for (let i = 0; i < N; i++) { if (skb[i] && keep[i]) sil0[i] = 1; if (gap[i]) sil0[i] = 0; }
  for (let i = 1196 * W; i < N; i++) sil0[i] = keep[i] && !gap[i] && d[i * 4 + 3] > 128 ? 1 : 0; // 신발: 안쪽은 전부 남김 (검정 코가 배경색과 비슷)
  const sil = L.fillHoles(W, H, sil0); for (let i = 0; i < N; i++) if (gap[i]) sil[i] = 0;
  // 팔과 몸통 사이 갇힌 배경
  const inner = []; for (const [x, y] of [[412, 640], [409, 668], [416, 615], [400, 690]]) { inner.push(y * W + x, y * W + 2 * AX - x); }
  const bg2 = L.flood(W, H, inner, (i) => keep[i] && G[i] < 11); let nb = 0; for (let i = 0; i < N; i++) if (bg2[i]) { sil[i] = 0; nb++; } console.log('armpit bg px', nb); // 큰 덩어리 여럿 (치마 검정 단에서 끊겨도 위·아래 다 남김)
  const HS = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const [h, s, v] = L.hsv(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); HS[i * 3] = h; HS[i * 3 + 1] = s; HS[i * 3 + 2] = v; }
  const h = (i) => HS[i * 3], s = (i) => HS[i * 3 + 1], v = (i) => HS[i * 3 + 2];
  // 외곽 배경 테 벗기기: 바깥에 닿은 배경색 픽셀을 몇 번 깎음 (선은 더 어두워 남음)
  const bgLike = (i) => v(i) > 62 && v(i) < 150 && (h(i) > 300 || h(i) < 5) && s(i) > 0.35 && (i / W | 0) > 440;
  for (let k = 0; k < 6; k++) { const rm = []; for (let i = W; i < N - W; i++) if (sil[i] && bgLike(i) && (!sil[i - 1] || !sil[i + 1] || !sil[i - W] || !sil[i + W])) rm.push(i); for (const i of rm) sil[i] = 0; }
  for (let i = 1460 * W; i < N; i++) if (sil[i] && s(i) < 0.3 && v(i) > 120) sil[i] = 0; // 바닥 반사
  const isSkin = (i) => (h(i) >= 350 || h(i) <= 34) && s(i) > 0.16 && s(i) < 0.62 && v(i) > 140;
  const isPink = (i) => h(i) >= 318 && h(i) <= 352 && s(i) > 0.55 && v(i) > 95;
  const isGold = (i) => h(i) > 12 && h(i) < 60 && s(i) > 0.2 && v(i) > 120;
  const pct = (sel, q) => { const a = []; for (let i = 0; i < N; i += 3) if (sel(i)) a.push(v(i)); a.sort((x, y) => x - y); return a[Math.floor(a.length * q)] || 220; };
  const Vs = pct((i) => sil[i] && isSkin(i), 0.92), Vp = pct((i) => sil[i] && isPink(i) && (i / W | 0) < 900, 0.9), Vsh = pct((i) => sil[i] && isPink(i) && (i / W | 0) > 1250, 0.9);
  const B = {}; for (const n of ['body_mask', 'body_fixed', 'corset_mask', 'corset_fixed', 'skirt_mask', 'skirt_fixed', 'legwear_fixed', 'shoes_mask', 'shoes_fixed', 'choker_fixed', 'bracelet_fixed']) B[n] = Buffer.alloc(N * 4);
  const put = (n, i, r, g, b, a) => { const o = i * 4; B[n][o] = r; B[n][o + 1] = g; B[n][o + 2] = b; B[n][o + 3] = Math.round(Math.max(0, Math.min(1, a)) * 255); };
  const gray = (n, i, ref) => { const g = Math.min(255, 255 * v(i) / ref); put(n, i, g, g, g, 1); };
  const lineA = (i) => Math.max(0, Math.min(1, (112 - v(i)) / 26));
  const skinHole = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    if (!sil[i]) continue; const x = i % W, y = i / W | 0, r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
    const dx = Math.abs(x - AX);
    // 피부(맨살)는 어디든 body
    if (isSkin(i) && !(y < 505 && dx < 42 && y > 458)) { gray('body_mask', i, Vs); continue; }
    skinHole[i] = 1; // 옷 밑 피부 = 나중에 메움
    const orig = (n, a = 1) => put(n, i, r, g, b, a);
    if (y < 506 && dx < 60) { orig('choker_fixed'); continue; }
    if (y > 752 && y < 800 && dx > 150 && (isGold(i) || v(i) < 140)) { orig('bracelet_fixed'); continue; }
    if (y < 714 || (y < 610 && dx > 60)) { if (isPink(i)) { gray('corset_mask', i, Vp); const la = lineA(i); if (la) put('corset_fixed', i, r * 0.7, g * 0.5, b * 0.6, la); } else orig('corset_fixed'); continue; }
    if (y < 882 && dx < 165) { if (isPink(i)) { gray('skirt_mask', i, Vp); const la = lineA(i); if (la) put('skirt_fixed', i, r * 0.7, g * 0.5, b * 0.6, la); } else orig('skirt_fixed'); continue; }
    if (y < 1196) { orig('legwear_fixed'); continue; }
    if (isPink(i)) { gray('shoes_mask', i, Vsh); const la = lineA(i); if (la) put('shoes_fixed', i, r * 0.7, g * 0.5, b * 0.6, la); } else orig('shoes_fixed');
  }
  // 피부 선 (외곽·관절)
  for (let i = 0; i < N; i++) if (B.body_mask[i * 4 + 3]) { const la = lineA(i); if (la) put('body_fixed', i, d[i * 4] * 0.7, d[i * 4 + 1] * 0.5, d[i * 4 + 2] * 0.6, la); }
  // 옷 밑 몸통·다리 피부 메우기 (발은 신발 속이라 굽 위까지만)
  const under = new Uint8Array(N); for (let i = 0; i < N; i++) { const y = i / W | 0; if (skinHole[i] && y > 470 && y < 1330 && Math.abs((i % W) - AX) < 150) under[i] = 1; }
  fillGray(B.body_mask, under, W, H);
  // 새 손 (손목: 팔찌 아래, 아래·바깥으로 늘어뜨림) — 왼쪽 그리고 거울
  const hand = smooth(L.adj([[300, 790], [292, 808], [284, 832], [282, 850], [288, 864], [296, 866], [300, 852], [306, 868], [316, 872], [320, 858], [326, 870], [336, 868], [338, 852], [344, 860], [352, 852], [350, 830], [346, 808], [344, 792]]), true, 0.45);
  const handR = hand.replace(/(-?\d+\.?\d*),(-?\d+\.?\d*)/g, (m, x, y) => `${2 * AX - +x},${y}`);
  const fing = (p) => smooth(p);
  const lines = [fing(L.adj([[300, 852], [303, 838]])), fing(L.adj([[320, 858], [321, 842]])), fing(L.adj([[338, 852], [336, 838]]))];
  const linesR = lines.map((l) => l.replace(/(-?\d+\.?\d*),(-?\d+\.?\d*)/g, (m, x, y) => `${2 * AX - +x},${y}`));
  const hm = await sharp(Buffer.from(svg(`<path d="${hand}" fill="#f4f4f4"/><path d="${handR}" fill="#f4f4f4"/>`))).raw().toBuffer();
  const hf = await sharp(Buffer.from(svg(`<g stroke="${LN}" fill="none" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="${hand}"/><path d="${handR}"/>${[...lines, ...linesR].map((l) => `<path d="${l}" stroke-width="1.8" opacity=".7"/>`).join('')}</g>`))).raw().toBuffer();
  for (let i = 0; i < N; i++) { const a = hm[i * 4 + 3]; if (a) { const o = i * 4; B.body_mask[o] = B.body_mask[o + 1] = B.body_mask[o + 2] = 244; B.body_mask[o + 3] = Math.max(B.body_mask[o + 3], a); } const fa = hf[i * 4 + 3]; if (fa) { const o = i * 4, t = fa / 255; for (let c = 0; c < 3; c++) B.body_fixed[o + c] = Math.round(B.body_fixed[o + c] * (1 - t) + hf[o + c] * t); B.body_fixed[o + 3] = Math.max(B.body_fixed[o + 3], fa); } }
  await Promise.all(Object.entries(B).map(([n, buf]) => L.save(path.join(OUT, n + '.png'), W, H, buf)));
  const avg = (sel) => { let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < N; i += 2) if (sel(i)) { r += d[i * 4]; g += d[i * 4 + 1]; b += d[i * 4 + 2]; n++; } const hx = (q) => Math.round(q / n).toString(16).padStart(2, '0'); return '#' + hx(r) + hx(g) + hx(b); };
  const I = JSON.parse(fs.readFileSync(path.join(OUT, 'iris.json'), 'utf8'));
  I.base.cloth = avg((i) => sil[i] && isPink(i) && Math.abs(v(i) - Vp) < 10 && (i / W | 0) < 900); I.base.shoes = avg((i) => sil[i] && isPink(i) && Math.abs(v(i) - Vsh) < 10 && (i / W | 0) > 1250); I.base.bodySkin = avg((i) => sil[i] && isSkin(i) && Math.abs(v(i) - Vs) < 8);
  fs.writeFileSync(path.join(OUT, 'iris.json'), JSON.stringify(I, null, 1));
  console.log('body layers ok', I.base, { Vs, Vp, Vsh });
}
function fillGray(Bm, hole, W, H) { const v = new Float32Array(W * H), known = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) if (Bm[i * 4 + 3] && !hole[i]) { v[i] = Bm[i * 4]; known[i] = 1; } const idx = []; for (let i = 0; i < W * H; i++) if (hole[i]) idx.push(i); for (let k = 0; k < 200; k++) for (const i of (k % 2 ? idx.slice().reverse() : idx)) { let s = 0, n = 0; for (const j of [i - 1, i + 1, i - W, i + W]) if (known[j] || (hole[j] && v[j] > 0)) { s += v[j]; n++; } if (n) v[i] = s / n; } for (const i of idx) { const g = Math.round(v[i] || 225); Bm[i * 4] = Bm[i * 4 + 1] = Bm[i * 4 + 2] = g; Bm[i * 4 + 3] = 255; } }
run();
