// 몸 원본(body_sym, 최종 좌표) → body · corset · skirt · legwear · shoes · choker · bracelet 레이어 (../doll2/)
// 분홍 옷 = mask(밝기 비율 회색, 옷 색 곱하기) / 검정·레이스·망사·금속 = fixed(원래 색) / 피부 = body_mask
// 옆 사람과 잡은 손은 버리고 손을 새로 그림
const path = require('path'), fs = require('fs'); const L = require('./seglib.cjs'); const sharp = require('sharp');
const { smooth, svg, LN } = require('./lib.cjs');
const T = path.resolve(__dirname, '../trace'), OUT = path.resolve(__dirname, '../trace/wear') /* 따 온 옷(옛 몸 좌표) — warpwear.cjs 가 새 몸으로 옮겨 ../doll2 에 */, AX = 511;
const KEEP = [[511, 408], [446, 410], [392, 456], [356, 540], [334, 640], [314, 720], [300, 758], [298, 792], [354, 800], [340, 805], [334, 830], [348, 858], [375, 863], [378, 940], [375, 1000], [365, 1040], [351, 1100], [346, 1160], [334, 1196], [326, 1210], [322, 1300], [318, 1500], [511, 1500]];
// 치마 검정 단 (배경과 색이 비슷해 강제로 남김) / 다리 사이 (강제로 배경)
const SKB = [[338, 798], [333, 820], [342, 845], [360, 860], [400, 866], [450, 868], [511, 866], [511, 798]];
const GAP = [[511, 862], [506, 862], [502, 887], [500, 900], [496, 940], [487, 1000], [477, 1040], [464, 1100], [454, 1160], [468, 1200], [511, 1200]];
// 맨몸 몸통 윤곽 (새 좌표, 왼쪽 반): 목 → 어깨 → 겨드랑이 → 허리(700, 반폭 75) → 골반 → 가랑이
const TORSO = [[511, 440], [470, 440], [467, 478], [440, 486], [410, 492], [392, 502], [380, 522], [376, 548], [384, 578], [400, 606], [418, 640], [432, 672], [436, 700], [428, 742], [404, 788], [376, 826], [358, 852], [352, 868], [511, 868]];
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
  for (let y = 446; y < 472; y++) for (let x = AX - 40; x <= AX + 40; x++) sil[y * W + x] = 1; // 목·초커는 통째로 남김
  for (let y = 0; y < 452; y++) for (let x = 0; x < W; x++) if (Math.abs(x - AX) > 40 || y < 440) sil[y * W + x] = 0; // 몸 그림 쪽 턱 옆 배경 조각
  // 팔과 몸통 사이 갇힌 배경
  const inner = []; for (const [x, y] of [[412, 640], [409, 668], [416, 615], [400, 690]]) { inner.push(y * W + x, y * W + 2 * AX - x); }
  const bg2 = L.flood(W, H, inner, (i) => keep[i] && G[i] < 11); let nb = 0; for (let i = 0; i < N; i++) if (bg2[i]) { sil[i] = 0; nb++; } console.log('armpit bg px', nb); // 큰 덩어리 여럿 (치마 검정 단에서 끊겨도 위·아래 다 남김)
  const HS = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const [h, s, v] = L.hsv(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); HS[i * 3] = h; HS[i * 3 + 1] = s; HS[i * 3 + 2] = v; }
  const h = (i) => HS[i * 3], s = (i) => HS[i * 3 + 1], v = (i) => HS[i * 3 + 2];
  // 외곽 배경 테 벗기기: 바깥에 닿은 배경색 픽셀을 몇 번 깎음 (선은 더 어두워 남음)
  const bgLike = (i) => v(i) > 62 && v(i) < 150 && (h(i) > 300 || h(i) < 5) && s(i) > 0.35 && (i / W | 0) > 440 && !((i / W | 0) < 470 && Math.abs((i % W) - AX) < 60);
  for (let k = 0; k < 6; k++) { const rm = []; for (let i = W; i < N - W; i++) if (sil[i] && bgLike(i) && (!sil[i - 1] || !sil[i + 1] || !sil[i - W] || !sil[i + W])) rm.push(i); for (const i of rm) sil[i] = 0; }
  for (let i = 1460 * W; i < N; i++) if (sil[i] && s(i) < 0.3 && v(i) > 120) sil[i] = 0; // 바닥 반사
  for (let i = 1484 * W; i < N; i++) sil[i] = 0; // 통굽 바닥 아래 비친 그림자
  const isSkin = (i) => (h(i) >= 350 || h(i) <= 34) && s(i) > 0.16 && s(i) < 0.62 && v(i) > 140;
  const isPink = (i) => h(i) >= 318 && h(i) <= 352 && s(i) > 0.55 && v(i) > 95;
  const isGold = (i) => h(i) > 12 && h(i) < 60 && s(i) > 0.2 && v(i) > 120;
  const pct = (sel, q) => { const a = []; for (let i = 0; i < N; i += 3) if (sel(i)) a.push(v(i)); a.sort((x, y) => x - y); return a[Math.floor(a.length * q)] || 220; };
  const Vs = pct((i) => sil[i] && isSkin(i), 0.92), Vp = pct((i) => sil[i] && isPink(i) && (i / W | 0) < 900, 0.9), Vsh = pct((i) => sil[i] && isPink(i) && (i / W | 0) > 1250, 0.9);
  const B = {}; for (const n of ['body_mask', 'body_fixed', 'corset_mask', 'corset_fixed', 'skirt_mask', 'skirt_fixed', 'legwear_fixed', 'shoes_mask', 'shoes_fixed', 'choker_fixed', 'bracelet_fixed', 'hands_mask', 'hands_fixed']) B[n] = Buffer.alloc(N * 4);
  const put = (n, i, r, g, b, a) => { const o = i * 4; B[n][o] = r; B[n][o + 1] = g; B[n][o + 2] = b; B[n][o + 3] = Math.round(Math.max(0, Math.min(1, a)) * 255); };
  const gray = (n, i, ref) => { const g = Math.min(255, 255 * v(i) / ref); put(n, i, g, g, g, 1); };
  const lineA = (i) => Math.max(0, Math.min(1, (112 - v(i)) / 26));
  const skinHole = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    if (!sil[i]) continue; const x = i % W, y = i / W | 0, r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
    const dx = Math.abs(x - AX);
    if (y < 458 && dx < 46 && !(y > 450 && v(i) < 90)) { gray('body_mask', i, Vs); continue; } // 목 (그늘이 짙어도 살)
    // 피부(맨살)는 어디든 body
    if (isSkin(i) && !(y < 505 && dx < 42 && y > 458)) { gray('body_mask', i, Vs); continue; }
    skinHole[i] = 1; // 옷 밑 피부 = 나중에 메움
    const orig = (n, a = 1) => put(n, i, r, g, b, a);
    if (y < 506 && dx < 60 && (y < 484 || (dx < 16 && !isSkin(i) && (v(i) < 150 || isPink(i) || s(i) < 0.25)))) { orig('choker_fixed'); continue; }
    if (y < 506 && dx < 60) { gray('body_mask', i, Vs); skinHole[i] = 0; continue; }
    if (y > 752 && y < 800 && dx > 150 && (isGold(i) || v(i) < 140)) { orig('bracelet_fixed'); continue; }
    if (y < 714 || (y < 610 && dx > 60)) { if (isPink(i)) { gray('corset_mask', i, Vp); const la = lineA(i); if (la) put('corset_fixed', i, r * 0.7, g * 0.5, b * 0.6, la); } else orig('corset_fixed'); continue; }
    if (y < 882 && dx < 165) { if (isPink(i)) { gray('skirt_mask', i, Vp); const la = lineA(i); if (la) put('skirt_fixed', i, r * 0.7, g * 0.5, b * 0.6, la); } else orig('skirt_fixed'); continue; }
    if (y < 1196) { orig('legwear_fixed'); continue; }
    if (isPink(i)) { gray('shoes_mask', i, Vsh); const la = lineA(i); if (la) put('shoes_fixed', i, r * 0.7, g * 0.5, b * 0.6, la); } else orig('shoes_fixed');
  }
  // 피부 선 (외곽·관절)
  for (let i = 0; i < N; i++) if (B.body_mask[i * 4 + 3]) { const la = lineA(i); if (la) put('body_fixed', i, d[i * 4] * 0.7, d[i * 4 + 1] * 0.5, d[i * 4 + 2] * 0.6, la); }
  // 옷 밑 몸통·다리 피부 메우기 (발은 신발 속이라 굽 위까지만)
  // 옷 밑 맨몸 메우기: 몸통은 손으로 잡은 맨몸 윤곽(TORSO, 새 좌표 그대로) 안만, 다리는 실루엣 안, 부츠 속은 발목까지 가늘게
  const torso = L.polyMask(W, H, [L.symP(TORSO)]);
  const under = new Uint8Array(N); for (let i = 0; i < N; i++) { const y = i / W | 0; if (y >= 440 && y < 868 && torso[i] && !B.body_mask[i * 4 + 3]) under[i] = 1; else if (y >= 555 && y < 640 && Math.abs((i % W) - AX) > 100 && skinHole[i]) under[i] = 1; else if (y >= 868 && y < 1196 && skinHole[i] && Math.abs((i % W) - AX) < 150 && !gap[i]) under[i] = 1; }
  { const runs = []; let st = -1; const y0 = 1150; for (let x = 0; x <= AX; x++) { const v2 = x < AX && (B.body_mask[(y0 * W + x) * 4 + 3] || under[y0 * W + x] || B.legwear_fixed[(y0 * W + x) * 4 + 3]); if (v2 && st < 0) st = x; if (!v2 && st >= 0) { runs.push([st, x - 1]); st = -1; } }
    const leg = runs.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]))[0]; if (leg) { const c0 = (leg[0] + leg[1]) / 2, w0 = leg[1] - leg[0]; for (let y = y0; y < 1336; y++) { const t = (y - y0) / (1336 - y0), w = w0 * (1 - 0.3 * t) * (y > 1316 ? Math.sqrt(Math.max(0, 1 - ((y - 1316) / 20) ** 2)) : 1), c = c0; for (let x = Math.round(c - w / 2); x <= Math.round(c + w / 2); x++) { if (!B.body_mask[(y * W + x) * 4 + 3]) under[y * W + x] = 1; const xm = 2 * AX - x; if (!B.body_mask[(y * W + xm) * 4 + 3]) under[y * W + xm] = 1; } } } }
  fillGray(B.body_mask, under, W, H);
  { const a = new Uint8Array(N); for (let i = 0; i < N; i++) a[i] = B.body_mask[i * 4 + 3] > 100 ? 1 : 0; const cl = L.fillHoles(W, H, L.erode(W, H, L.dilate(W, H, a, 3), 3)); const add = new Uint8Array(N); for (let i = 0; i < N; i++) if (cl[i] && !a[i] && !gap[i]) add[i] = 1; fillGray(B.body_mask, add, W, H); }
  { // 윤곽 매끈하게 (망사·프릴 자리 톱니): 알파를 흐려 다시 자름
    const a = Buffer.alloc(N); for (let i = 0; i < N; i++) a[i] = B.body_mask[i * 4 + 3] > 100 ? 255 : 0;
    const box = (src, R) => { const t = new Float32Array(N), o = new Float32Array(N); for (let y = 0; y < H; y++) { let acc = 0; for (let x = -R; x < W + R; x++) { const xa = x + R, xr = x - R - 1; if (xa < W && xa >= 0) acc += src[y * W + xa]; if (xr >= 0 && xr < W) acc -= src[y * W + xr]; if (x >= 0 && x < W) t[y * W + x] = acc / (2 * R + 1); } } for (let x = 0; x < W; x++) { let acc = 0; for (let y = -R; y < H + R; y++) { const ya = y + R, yr = y - R - 1; if (ya < H && ya >= 0) acc += t[ya * W + x]; if (yr >= 0 && yr < H) acc -= t[yr * W + x]; if (y >= 0 && y < H) o[y * W + x] = acc / (2 * R + 1); } } return o; };
    const bl = box(box(a, 2), 2); const add = new Uint8Array(N);
    for (let i = 0; i < N; i++) { const y = i / W | 0; if (y < 540) continue; const ch = bl[i] >= 128; if (ch && !a[i] && !gap[i]) add[i] = 1; else if (!ch && a[i] && !B.body_fixed[i * 4 + 3]) B.body_mask[i * 4 + 3] = 0; }
    fillGray(B.body_mask, add, W, H); }
  { // 맨몸에 옷 자국(망사·가터·초커·팔 프릴·팔찌 그늘)이 남지 않게: 그 자리는 원통 그늘로 새로 칠함 + 몸 외곽선
    const reg = (x, y) => { const dx = Math.abs(x - AX); return y >= 866 || (y >= 446 && y < 506 && dx < 48) || (y >= 746 && y < 804 && dx > 150); };
    const A = (x, y) => x >= 0 && x < W && y >= 0 && y < H && B.body_mask[(y * W + x) * 4 + 3] > 100;
    for (let y = 0; y < H; y++) { let x = 0; while (x < W) { if (!A(x, y)) { x++; continue; } let e = x; while (e < W && A(e, y)) e++; const w = e - x; const armRun = y >= 540 && y < 806 && !(x <= AX && AX < e); for (let k = x; k < e; k++) { if (!reg(k, y) && !armRun) continue; const d = Math.min(k - x, e - 1 - k) / Math.max(1, w / 2); const g = Math.round(206 + 46 * Math.sqrt(Math.min(1, d * 1.6))); const o = (y * W + k) * 4; B.body_mask[o] = B.body_mask[o + 1] = B.body_mask[o + 2] = g; if (y >= 866) B.body_fixed[o + 3] = 0; } x = e; } }
    const lnc = [0x4a, 0x1d, 0x3a]; for (let y = 440; y < H; y++) for (let x = 1; x < W - 1; x++) { if (!A(x, y)) continue; let edge = 0; for (let r = 1; r <= 2; r++) if (!A(x - r, y) || !A(x + r, y) || !A(x, y - r) || !A(x, y + r)) { edge = r === 1 ? 1 : 0.55; break; } if (edge) { const o = (y * W + x) * 4; B.body_fixed[o] = lnc[0]; B.body_fixed[o + 1] = lnc[1]; B.body_fixed[o + 2] = lnc[2]; B.body_fixed[o + 3] = Math.max(B.body_fixed[o + 3], Math.round(255 * edge)); } } }
  // 새 손: 손가락이 나뉜 작은 손 (손등이 보이게 늘어뜨림, 네일 자리 nails_clip) — 예전 좌표로 그리고 adj·거울
  const fx = (x, y) => { const p = L.adj([[x, y]])[0]; return [p[0] - 5, p[1]]; }; // 치마 옆으로 5px 비켜 둠
  const P = (pts) => pts.map(([x, y]) => fx(x, y));
  const cap = ([x1, y1], [x2, y2], w) => { const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy), nx = -dy / l * w / 2, ny = dx / l * w / 2; return `M${x1 + nx},${y1 + ny} L${x2 + nx},${y2 + ny} A${w / 2},${w / 2} 0 0 0 ${x2 - nx},${y2 - ny} L${x1 - nx},${y1 - ny} Z`; };
  const F = [[[305, 822], [303.5, 842], 7.2], [[314, 825], [313.5, 851], 7.8], [[323, 826], [323.5, 854], 8.2], [[332, 825], [333.5, 850], 7.8]]; // 새끼·약지·중지·검지
  const TH = [[338, 806], [347, 830], 8.2]; // 엄지 (몸 쪽)
  const PALM = [[303, 790], [300, 806], [301, 822], [306, 829], [322, 831], [338, 829], [344, 816], [343, 798], [341, 790]];
  const mir = (d) => d.replace(/(-?\d+\.?\d*),(-?\d+\.?\d*)/g, (m, x, y) => `${(2 * AX - +x).toFixed(1)},${y}`);
  const tr = (pts) => P(pts);
  const fingerD = F.map(([p, q, w]) => cap(...tr([p, q]), w)); const thumbD = cap(...tr([TH[0], TH[1]]), TH[2]);
  const palmD = smooth(tr(PALM), true, 0.4);
  const nails = F.map(([p, q, w]) => { const [qx, qy] = tr([q])[0], [px, py] = tr([p])[0]; const l = Math.hypot(qx - px, qy - py), ux = (qx - px) / l, uy = (qy - py) / l; return { cx: qx - ux * 4.2, cy: qy - uy * 4.2, rx: w * 0.3, ry: w * 0.45, deg: Math.atan2(uy, ux) * 180 / Math.PI - 90 }; });
  { const [qx, qy] = tr([TH[1]])[0], [px, py] = tr([TH[0]])[0]; const l = Math.hypot(qx - px, qy - py), ux = (qx - px) / l, uy = (qy - py) / l; nails.push({ cx: qx - ux * 3.6, cy: qy - uy * 3.6, rx: TH[2] * 0.36, ry: TH[2] * 0.5, deg: Math.atan2(uy, ux) * 180 / Math.PI - 90 }); }
  const nailSvg = (fill, extra = '') => nails.map((n) => `<ellipse cx="${n.cx.toFixed(1)}" cy="${n.cy.toFixed(1)}" rx="${n.rx.toFixed(1)}" ry="${n.ry.toFixed(1)}" transform="rotate(${n.deg.toFixed(1)} ${n.cx.toFixed(1)} ${n.cy.toFixed(1)})" fill="${fill}" ${extra}/>`).join('');
  const one = (k) => { const m = k ? mir : (d) => d; const st = `stroke="${LN}" stroke-width="2.1" stroke-linejoin="round"`;
    const [a0] = tr([[PALM[0][0] + 1.6, 787]]), [a3] = tr([[PALM[8][0] - 1.6, 795]]); const top = m(`M${a0[0]},${a0[1]} L${a3[0]},${a0[1]} L${a3[0]},${a3[1]} L${a0[0]},${a3[1]} Z`);
    const [a1] = tr([[F[0][0][0] - F[0][2] / 2 + 1.8, 812]]), [a2] = tr([[F[3][0][0] + F[3][2] / 2 - 1.8, 827.5]]); const cover = m(`M${a1[0]},${a1[1]} L${a2[0]},${a1[1]} L${a2[0]},${a2[1]} L${a1[0]},${a2[1]} Z`);
    return `<path d="${m(thumbD)}" fill="#fff" ${st}/><path d="${m(palmD)}" fill="#fff" ${st}/>${fingerD.map((d) => `<path d="${m(d)}" fill="#fff" ${st}/>`).join('')}<path d="${cover}" fill="#fff"/><path d="${top}" fill="#fff"/>`; };
  const handSvg = one(0) + one(1);
  const nailAll = nailSvg('#fff') + mir(nailSvg('#fff'));
  const hd = await sharp(Buffer.from(svg(handSvg))).raw().toBuffer();
  const nl = await sharp(Buffer.from(svg(`<g>${nailSvg('none', `stroke="${LN}" stroke-width="0.9" opacity=".3"`)}</g><g>${mir(nailSvg('none', `stroke="${LN}" stroke-width="0.9" opacity=".3"`))}</g>`))).raw().toBuffer();
  await sharp(Buffer.from(svg(nailAll))).png().toFile(path.join(OUT, 'nails_clip.png'));
  const lnc = [0x4a, 0x1d, 0x3a];
  for (let i = 0; i < N; i++) { const a = hd[i * 4 + 3]; if (!a) continue; const o = i * 4, lum = (hd[o] + hd[o + 1] + hd[o + 2]) / 3, la = Math.max(0, Math.min(1, (250 - lum) / 170)) * a / 255;
    B.hands_mask[o] = B.hands_mask[o + 1] = B.hands_mask[o + 2] = 244; B.hands_mask[o + 3] = a;
    if (la > 0.02) { B.hands_fixed[o] = lnc[0]; B.hands_fixed[o + 1] = lnc[1]; B.hands_fixed[o + 2] = lnc[2]; B.hands_fixed[o + 3] = Math.round(la * 255); } }
  for (let i = 0; i < N; i++) { const a = nl[i * 4 + 3]; if (a) { const o = i * 4, t = a / 255; for (let c = 0; c < 3; c++) B.hands_fixed[o + c] = Math.round(B.hands_fixed[o + c] * (1 - t) + lnc[c] * t); B.hands_fixed[o + 3] = Math.max(B.hands_fixed[o + 3], a); } }
  await Promise.all(Object.entries(B).map(([n, buf]) => L.save(path.join(OUT, n + '.png'), W, H, buf)));
  const avg = (sel) => { let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < N; i += 2) if (sel(i)) { r += d[i * 4]; g += d[i * 4 + 1]; b += d[i * 4 + 2]; n++; } const hx = (q) => Math.round(q / n).toString(16).padStart(2, '0'); return '#' + hx(r) + hx(g) + hx(b); };
  const IJ = path.resolve(__dirname, '../doll2/iris.json'); const I = JSON.parse(fs.readFileSync(IJ, 'utf8'));
  I.base.cloth = avg((i) => sil[i] && isPink(i) && Math.abs(v(i) - Vp) < 10 && (i / W | 0) < 900); I.base.shoes = avg((i) => sil[i] && isPink(i) && Math.abs(v(i) - Vsh) < 10 && (i / W | 0) > 1250); I.base.bodySkin = avg((i) => sil[i] && isSkin(i) && Math.abs(v(i) - Vs) < 8);
  fs.writeFileSync(IJ, JSON.stringify(I, null, 1));
  console.log('body layers ok', I.base, { Vs, Vp, Vsh });
}
function fillGray(Bm, hole, W, H) { const v = new Float32Array(W * H), known = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) if (Bm[i * 4 + 3] && !hole[i]) { v[i] = Bm[i * 4]; known[i] = 1; } const idx = []; for (let i = 0; i < W * H; i++) if (hole[i]) idx.push(i); for (let k = 0; k < 200; k++) for (const i of (k % 2 ? idx.slice().reverse() : idx)) { let s = 0, n = 0; for (const j of [i - 1, i + 1, i - W, i + W]) if (known[j] || (hole[j] && v[j] > 0)) { s += v[j]; n++; } if (n) v[i] = s / n; } for (const i of idx) { const g = Math.round(v[i] || 225); Bm[i * 4] = Bm[i * 4 + 1] = Bm[i * 4 + 2] = g; Bm[i * 4 + 3] = 255; } }
run();
