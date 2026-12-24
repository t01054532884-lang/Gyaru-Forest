// 손 · 가방(12/24, B2 · B10 · B11 · B12 · B17 · B18) — 받아 둔 gpt/hf 그림만
//   node bags.cjs id,id …  → doll/<id>_* (앞 = 맨 위) · under_<id>_* (몸보다 아래: 팔 · 손가락에 가려지는 끈 · 손잡이) · back_<id> · back_under_<id> (뒤 = 좌우 거울)
//   층: _orig · _mask · _gloss · _fixed (+ _metal_orig 은 · 진주 · 큐빅이 실제로 있을 때만, 조각이면 파일 없음) — 1536(틀 y + 150) 로 쓰고 pad.cjs 로 1686
//   종류: shoulder = 몸통은 닮은꼴, 끈은 원본 끈 한 토막을 어깨(SH)까지 이어 그림(사슬이 늘어나지 않게) / warp = 점 짝 TPS(가죽 손잡이처럼 늘려도 되는 것)
//   가려짐: 왼팔 · 왼손(겨드랑이 아래, ARM 다각형 ∩ 몸) 과 겹치는 칸은 under_ 로 → 팔 · 손가락이 앞(어깨끈은 팔 안쪽으로, 손잡이는 손가락 뒤로)
const fs = require('fs'), path = require('path'), sharp = require('sharp');
const { warp } = require('../A/warp.cjs'); const L = require('../C/line.cjs');
const HF = path.join(__dirname, '../../gpt/hf'), D = path.join(__dirname, 'doll'), RP = path.join(__dirname, '../C/doll/fit-report.json'), BODY = path.join(__dirname, '../../bun/doll/body_orig.png');
const W = 1024, H = 1536, N = W * H, OY = 150; const SH = [428, 498]; // 왼어깨 꼭대기(틀)
const ARM = [[452, 588], [437, 603], [410, 660], [385, 700], [370, 745], [335, 795], [306, 850], [262, 872], [150, 880], [150, 770], [250, 700], [330, 588]];
const G = [222, 826]; // 왼손 쥔 자리(위 두 손가락 사이)
const ITEMS = {
  chain_bag: { src: 'B2-bags4.png', kind: 'shoulder', body: [416, 450, 947, 815], k: 0.2, at: [370, 792], attach: [[512, 466], [873, 466]], seg: [[518, 440], [534, 330]], hw: 27, sub: true },
  enamel_mini_shoulder: { src: 'B2-bags4.png', kind: 'warp', clip: [1492, 52, 2079, 803], sub: true,
    pairs: (m) => [[...m(1492, 520)], [...m(2079, 520)], [...m(1600, 803)], [...m(1971, 803)], [...m(1785, 660)], [SH[0] - 6, SH[1] + 2, 1690, 62], [SH[0] + 6, SH[1] + 2, 1840, 62], [...m(1520, 430)], [...m(2052, 430)]], k: 0.155, at: [440, 625], c: [1785, 660] },
  leopard_tote: { src: 'B2-bags4.png', kind: 'sim', clip: [332, 856, 1031, 1627], k: 0.14, grip: [680, 886], fixedColor: true },
  stud_box: { src: 'B2-bags4.png', kind: 'sim', clip: [1464, 860, 2107, 1627], k: 0.14, grip: [1785, 898], sub: true },
  fur_bag: { src: 'B10-bags-heartchain-fur.png', kind: 'warp', clip: [1468, 30, 2083, 803], sub: true, k: 0.15, at: [440, 632], c: [1775, 590],
    pairs: (m) => [[...m(1468, 420)], [...m(2083, 420)], [...m(1480, 795)], [...m(2070, 795)], [...m(1775, 600)], [SH[0] - 6, SH[1] + 2, 1700, 52], [SH[0] + 6, SH[1] + 2, 1850, 52], [...m(1575, 357)], [...m(1970, 370)]] },
  fur_clutch: { src: 'B10-bags-heartchain-fur.png', kind: 'sim', clip: [412, 890, 980, 1600], k: 0.17, grip: [700, 925], to: [300, 800], sub: true, noUnder: true }, // 손목 고리(팔찌처럼 손목 위)
  zebra_bowling: { src: 'B11-bags-zebra-plush-gift.png', kind: 'sim', clip: [392, 80, 1060, 780], k: 0.15, grip: [775, 112], sub: true },
  plush_bag_bunny: { src: 'B11-bags-zebra-plush-gift.png', kind: 'shoulder', body: [1440, 330, 2042, 855], k: 0.17, at: [372, 795], attach: [[1565, 330], [1932, 330]], keepOut: [1600, 1900], seg: [[1543, 330], [1563, 200]], hw: 15, sub: true },
  bear_bag: { src: 'B11-bags-zebra-plush-gift.png', kind: 'shoulder', body: [470, 1100, 1000, 1639], k: 0.19, at: [372, 800], attach: [[527, 1100], [937, 1100]], keepOut: [560, 905], seg: [[506, 1250], [530, 1080]], hw: 15, sub: true },
  gift_box_bag: { src: 'B11-bags-zebra-plush-gift.png', kind: 'sim', clip: [1496, 940, 2003, 1600], k: 0.15, grip: [1750, 985], sub: true },
  mini_bag_heart: { src: 'B17-heartchain-redo.png', kind: 'shoulder', body: [200, 830, 1047, 1583], k: 0.12, at: [372, 800], attach: [[392, 835], [852, 835]], seg: [[402, 805], [440, 530]], hw: 28, sub: true },
  hotpack: { src: 'B12-hand4.png', kind: 'sim', clip: [328, 120, 1027, 743], k: 0.1, grip: [677, 431], to: [226, 832], sub: true },
  phone_pouch: { src: 'B12-hand4.png', kind: 'sim', clip: [1444, 985, 2215, 1605], k: 0.13, grip: [1700, 1070], to: [232, 828], sub: true },
  phone_deco: { src: 'B18-decophone-redo.png', kind: 'sim', clip: [320, 168, 995, 1587], k: 0.068, grip: [700, 640], to: [222, 830], sub: true },
  mittens: { src: 'B12-hand4.png', kind: 'mitten', k: 0.2, clip: [1410, 95, 1785, 668], c: [1600, 400], at: [239, 824], ka: 0.21, kp: 0.2, thumb: [1764, 227], thumbTo: [246, 866], noUnder: true, both: true },
};
const rd = (f) => sharp(f).ensureAlpha().raw().toBuffer();
const over = (o, q) => { for (let i = 0; i < N; i++) { const a = q[i * 4 + 3] / 255; if (!a) continue; const b0 = o[i * 4 + 3] / 255, oa = a + b0 * (1 - a); for (let c = 0; c < 3; c++) o[i * 4 + c] = Math.round((q[i * 4 + c] * a + o[i * 4 + c] * b0 * (1 - a)) / oa); o[i * 4 + 3] = Math.round(oa * 255); } };
// 원본 칸을 목표 크기의 4배로 먼저 줄이고(진한 선 1px 넓힘) 돌려줌: { data, width, height, f, x0, y0 }
async function shrink(src, clip, k) { const [x0, y0, x1, y1] = clip, f = Math.min(1, 4 * k), cw = x1 - x0 + 1, ch = y1 - y0 + 1, nw = Math.round(cw * f), nh = Math.round(ch * f);
  const c = await sharp(path.join(HF, src)).ensureAlpha().extract({ left: x0, top: y0, width: cw, height: ch }).resize(nw, nh, { kernel: 'lanczos3' }).raw().toBuffer(); const d = Buffer.from(c);
  for (let y = 1; y < nh - 1; y++) for (let x = 1; x < nw - 1; x++) { const j = (y * nw + x) * 4; if (c[j + 3] < 60 || Math.max(c[j], c[j + 1], c[j + 2]) < 100) continue; let best = -1, bm = 999; for (const q of [j - 4, j + 4, j - nw * 4, j + nw * 4]) { if (c[q + 3] < 200) continue; const m = Math.max(c[q], c[q + 1], c[q + 2]); if (m < 100 && m < bm) { bm = m; best = q; } } if (best >= 0) for (let t = 0; t < 3; t++) d[j + t] = Math.round(c[j + t] * 0.25 + c[best + t] * 0.75); }
  return { data: d, width: nw, height: nh, f, x0, y0 }; }
const toS = (s, x, y) => [(x - s.x0) * s.f, (y - s.y0) * s.f];
const boxOf = (pairs) => { const xs = pairs.map((p) => p[0]), ys = pairs.map((p) => p[1]); return [Math.max(0, Math.floor(Math.min(...xs) - 90)), Math.max(0, Math.floor(Math.min(...ys) - 90)), Math.min(W - 1, Math.ceil(Math.max(...xs) + 90)), Math.min(H - 1, Math.ceil(Math.max(...ys) + 90))]; };
// 닮은꼴(원본 c → 틀 at, 비 k) 점 짝
const simPairs = (c, at, k, clip) => { const [x0, y0, x1, y1] = clip; return [[x0, y0], [x1, y0], [x0, y1], [x1, y1], [(x0 + x1) / 2, (y0 + y1) / 2]].map(([x, y]) => [at[0] + (x - c[0]) * k, at[1] + (y - c[1]) * k, x, y]); };
// 끈 한 토막(원본 a→b, 반폭 hw)을 틀 길 p→q 로 되풀이해 그림: 되풀이 길이 = 원본 밝기 자기상관으로 찾은 고리 간격의 배수
async function strap(srcFile, a, b, hw, p, q, k) { const img = await sharp(path.join(HF, srcFile)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const d = img.data, SW = img.info.width;
  const ux = (b[0] - a[0]) / Math.hypot(b[0] - a[0], b[1] - a[1]), uy = (b[1] - a[1]) / Math.hypot(b[0] - a[0], b[1] - a[1]), Ls = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const samp = (s, t) => { const x = a[0] + ux * s - uy * t, y = a[1] + uy * s + ux * t, xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const acc = [0, 0, 0, 0]; for (const [xx, yy, w] of [[xi, yi, (1 - fx) * (1 - fy)], [xi + 1, yi, fx * (1 - fy)], [xi, yi + 1, (1 - fx) * fy], [xi + 1, yi + 1, fx * fy]]) { const j = (yy * SW + xx) * 4, al = d[j + 3] * w; for (let c = 0; c < 3; c++) acc[c] += d[j + c] * al; acc[3] += al; } return acc; };
  const prof = []; for (let s = 0; s < Ls; s++) { let v = 0; for (let t = -hw * 0.5; t <= hw * 0.5; t += 2) { const r = samp(s, t); v += r[3] ? (r[0] + r[1] + r[2]) / r[3] : 0; } prof.push(v); }
  let P = 0, bc = -1e18; const mean = prof.reduce((x, y) => x + y, 0) / prof.length; for (let lag = 20; lag < Math.min(70, Ls * 0.7); lag++) { let c = 0; for (let i = 0; i + lag < prof.length; i++) c += (prof[i] - mean) * (prof[i + lag] - mean); c /= prof.length - lag; if (c > bc) { bc = c; P = lag; } } const per = P; /* 고리 한 간격만 되풀이(곧은 토막 안에서) */
  const o = Buffer.alloc(N * 4); const pts = [p, ...(Array.isArray(q[0]) ? q : [q])]; let s0 = 0; const SS = 4, R = hw * k + 1; /* 길 = 꺾은선(어깨 → 겨드랑이 옆 → 몸통), 고리는 이어서 */
  for (let g = 0; g + 1 < pts.length; g++) { const P0 = pts[g], Q0 = pts[g + 1], vx = Q0[0] - P0[0], vy = Q0[1] - P0[1], Lt = Math.hypot(vx, vy), tx = vx / Lt, ty = vy / Lt; const last = g + 2 === pts.length;
  for (let y = Math.floor(Math.min(P0[1], Q0[1]) - R); y <= Math.max(P0[1], Q0[1]) + R; y++) for (let x = Math.floor(Math.min(P0[0], Q0[0]) - R); x <= Math.max(P0[0], Q0[0]) + R; x++) { const acc = [0, 0, 0, 0]; for (let i = 0; i < SS; i++) for (let j = 0; j < SS; j++) { const X = x + (j + 0.5) / SS - P0[0], Y = y + (i + 0.5) / SS - P0[1]; const s = X * tx + Y * ty, t = -X * ty + Y * tx; if (s < (g ? -hw * k * 0.5 : 0) || s > (last ? Lt : Lt + hw * k * 0.5) || Math.abs(t) > hw * k) continue; const ss = (((s0 + s) / k) % per + per) % per, r = samp(ss, t / k); for (let c = 0; c < 4; c++) acc[c] += r[c]; } if (acc[3] < 1) continue; const jj = (y * W + x) * 4; if (o[jj + 3] >= 250) continue; for (let c = 0; c < 3; c++) o[jj + c] = Math.round(acc[c] / acc[3]); o[jj + 3] = Math.min(255, Math.round(acc[3] / (SS * SS))); } s0 += Lt; }
  return { o, per }; }
(async () => { const rep = fs.existsSync(RP) ? JSON.parse(fs.readFileSync(RP, 'utf8')) : {}; const body = await rd(BODY);
  // 팔 · 손 가림 칸(몸 알파 ∩ ARM 다각형)
  const arm = new Uint8Array(N); { const ys = ARM.map((p) => p[1]); for (let y = Math.min(...ys); y <= Math.max(...ys); y++) { const xs = []; for (let i = 0; i < ARM.length; i++) { const [x0, y0] = ARM[i], [x1, y1] = ARM[(i + 1) % ARM.length]; if ((y0 <= y + 0.5) !== (y1 <= y + 0.5)) xs.push(x0 + ((y + 0.5 - y0) / (y1 - y0)) * (x1 - x0)); } xs.sort((p, q) => p - q); for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.ceil(xs[i]); x <= Math.floor(xs[i + 1]); x++) arm[y * W + x] = body[(y * W + x) * 4 + 3]; } }
  let smk = null; for (const id of process.argv[2].split(',')) { smk = null; const e = ITEMS[id]; const o = Buffer.alloc(N * 4); const r = { tool: 'bags.cjs', kind: e.kind };
    if (e.kind === 'shoulder') { const s = await shrink(e.src, e.body, e.k); const c = [(e.body[0] + e.body[2]) / 2, (e.body[1] + e.body[3]) / 2]; const pr = simPairs(c, e.at, e.k, e.body).map(([tx, ty, x, y]) => [tx, ty, ...toS(s, x, y)]);
      over(o, warp(s, pr, boxOf(pr), [0, 0, s.width - 1, s.height - 1]));
      const m = (x, y) => [e.at[0] + (x - c[0]) * e.k, e.at[1] + (y - c[1]) * e.k]; smk = new Uint8Array(N); const ends = [[[442, 604], [SH[0] - 5, SH[1] + 1]], [[452, 610], [SH[0] + 5, SH[1] + 1]]]; /* 끈은 겨드랑이 옆(몸통 쪽)을 지나 어깨로 — 팔 위를 가로지르지 않게 */ r.per = [];
      for (let i = 0; i < 2; i++) { const st = await strap(e.src, e.seg[0], e.seg[1], e.hw, m(...e.attach[i]), ends[i], e.k); r.per.push(st.per); for (let q = 0; q < N; q++) if (st.o[q * 4 + 3] > 30) smk[q] = 1; over(st.o, Buffer.from(o)); /* 끈은 몸통 아래로 들어가게: 몸통을 끈 위에 */ o.set(st.o); } }
    else { const c = e.kind === 'sim' ? e.grip : e.c, at = e.kind === 'sim' ? e.to || G : e.at; const s = await shrink(e.src, e.clip, e.k); const mm = (x, y) => [at[0] + (x - c[0]) * e.k, at[1] + (y - c[1]) * e.k];
      let P0; if (e.kind === 'sim') P0 = simPairs(c, at, e.k, e.clip); else if (e.kind === 'mitten') { /* 벙어리장갑: 원본 위(손끝) → 손가락 쪽(d), 원본 +x(엄지) → 손 아래(-n), 엄지 끝은 아래 손가락 끝에 */ const d = [-0.99, 0.13], nn = [0.13, 0.99]; const A = (x, y) => [at[0] + (c[1] - y) * e.ka * d[0] + (x - c[0]) * e.kp * nn[0], at[1] + (c[1] - y) * e.ka * d[1] + (x - c[0]) * e.kp * nn[1]]; const [x0, y0, x1, y1] = e.clip; P0 = [[x0, y0], [x1, y0], [x0, y1], [x1, y1], [(x0 + x1) / 2, y0], [(x0 + x1) / 2, y1], [x0, (y0 + y1) / 2]].map(([x, y]) => [...A(x, y), x, y]); P0.push([...e.thumbTo, ...e.thumb]); e.k = e.ka; } else P0 = e.pairs((x, y) => [...mm(x, y), x, y]); const pr = P0.map(([tx, ty, x, y]) => [tx, ty, ...toS(s, x, y)]); over(o, warp(s, pr, boxOf(pr), [0, 0, s.width - 1, s.height - 1])); }
    for (let i = 0; i < N; i++) if (o[i * 4 + 3] < 24) o[i * 4 + 3] = 0;
    if (e.both) { /* 오른손 = 512 거울 */ const m2 = Buffer.alloc(N * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) o.copy(m2, (y * W + (W - 1 - x)) * 4, (y * W + x) * 4, (y * W + x) * 4 + 4); over(o, m2); }
    // 앞 / under 나누기(팔 · 손 칸)
    const fr = Buffer.from(o), un = Buffer.alloc(N * 4); let nu = 0; for (let i = 0; i < N; i++) { if (e.noUnder || !o[i * 4 + 3] || !arm[i]) continue; const t = arm[i] / 255; o.copy(un, i * 4, i * 4, i * 4 + 4); un[i * 4 + 3] = Math.round(o[i * 4 + 3] * t); fr[i * 4 + 3] = Math.round(o[i * 4 + 3] * (1 - t)); nu++; } r.under_px = nu;
    const mir = (b) => { const m = Buffer.alloc(N * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) b.copy(m, (y * W + (W - 1 - x)) * 4, (y * W + x) * 4, (y * W + x) * 4 + 4); return m; };
    const shift = (b) => { const m = Buffer.alloc(N * 4); b.copy(m, OY * W * 4, 0, (H - OY) * W * 4); return m; }; // 틀 → B 1536(줄 = 틀 y + 150)
    let base; try { base = L.baseColor(o); } catch { base = [200, 120, 150]; }
    for (const [nm, buf] of [[id, fr], ['under_' + id, un], ['back_' + id, mir(fr)], ['back_under_' + id, mir(un)]]) { for (const f of fs.readdirSync(D)) if (f.startsWith(nm + '_') && /_(orig|mask|gloss|fixed|metal_orig)\.png$/.test(f) && !f.slice(nm.length + 1).startsWith('under')) fs.unlinkSync(path.join(D, f));
      let any = false; for (let i = 3; i < buf.length; i += 4) if (buf[i]) { any = true; break; } if (!any) continue; const b = shift(buf); const sv = (f, x) => sharp(x, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D, f));
      await sv(nm + '_orig.png', b); let met = 0; if (e.sub && smk) { /* 사슬 끈: 그려 넣은 끈 칸 전부 + 원본 몸통 칸 중 무채색(사슬 · 고리), 인형 가운데 띠는 빼고 */ const back = nm.startsWith('back_'), c0 = (e.body[0] + e.body[2]) / 2; let xa = 1e9, xb = -1e9; if (e.keepOut) { xa = e.at[0] + (e.keepOut[0] - c0) * e.k; xb = e.at[0] + (e.keepOut[1] - c0) * e.k; } const sub = Buffer.alloc(N * 4); let n = 0; for (let y = 0; y < H - OY; y++) for (let x = 0; x < W; x++) { const fx = back ? W - 1 - x : x, q = y * W + fx, j = ((y + OY) * W + x) * 4; if (!b[j + 3]) continue; const mx = Math.max(b[j], b[j + 1], b[j + 2]), mn = Math.min(b[j], b[j + 1], b[j + 2]); const grey = mx - mn < 26 && !(fx >= xa && fx <= xb); if (smk[q] || grey) { b.copy(sub, j, j, j + 4); n++; } } met = n; if (n >= 30) await sv(nm + '_metal_orig.png', sub); } else if (e.sub) { const { sub, n } = L.splitMetal(b, [[0, 0, W - 1, H - 1]], 'all'); met = n; if (e.keepOut) { /* 인형 얼굴 · 털의 흰 칸은 금속 아님: 인형 가운데 띠는 지움(사슬만) */ const c0 = (e.body[0] + e.body[2]) / 2; let xa = e.at[0] + (e.keepOut[0] - c0) * e.k, xb = e.at[0] + (e.keepOut[1] - c0) * e.k; if (nm.startsWith('back_')) [xa, xb] = [W - 1 - xb, W - 1 - xa]; met = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const j = (y * W + x) * 4; if (x >= xa && x <= xb) sub[j + 3] = 0; if (sub[j + 3] > 40) met++; } } if (met >= 30) await sv(nm + '_metal_orig.png', sub); }
      const { mask, gloss, fixed, mid } = L.splitTone(b, base); await sv(nm + '_mask.png', mask); await sv(nm + '_gloss.png', gloss); await sv(nm + '_fixed.png', fixed);
      rep[nm] = { ...r, base: '#' + base.map((v) => v.toString(16).padStart(2, '0')).join(''), mid: isFinite(mid) ? mid : 1, metal: met, line_rgb: '62,17,36', ...(e.fixedColor ? { fixedColor: true } : {}) }; }
    console.log(id, JSON.stringify(r)); }
  fs.writeFileSync(RP, JSON.stringify(rep, null, 1)); })();
module.exports = { ITEMS };
