// C9~C16 점 짝 자동 만들기(12/24) → pairs-auto.json (fitC.cjs 가 읽음). 왼쪽 반만, 오른쪽은 fitC 의 mir 로
//   원본 기준점 = marks.cjs. 틀 자리:
//   상의: 배율 k = (겨드랑이 604 − 목 옆 471) / (원본 겨드랑이 y − 목 옆 y). 목 옆 → (477, 471), 어깨는 k 로 옮김
//         소매(끝 바깥 · 끝 안쪽)는 겨드랑이(429, 604) 둘레로 돌림 — 겨드랑이 → 소매 끝 바깥 방향을 하트 티 틀(−57, −42)에 맞춤, 길이는 k 배
//         옆선 · 밑단 끝 x = 몸 옆선(x 450 이 든 몸 칸 왼끝) − 4 (원피스 허리 밑은 k 로 옮긴 자리와 몸 − 5 중 바깥)
//   치마: 허리 끝 → (424, 690), 배율 = 88 / (가운데 − 원본 허리 끝 x). 옆선 · 밑단 x = k 로 옮긴 자리와 몸 옆선 − 5 중 바깥
//   바지: 허리는 치마와 같음(로우라이즈 705), 세로 배율은 밑단을 1398 에. 다리 바깥 · 안쪽 = k 자리와 몸 다리 가장자리 ∓ 5 중 바깥
//   원피스(끈 없음): 허리(가장 좁은 줄) → 645, 배율 = 허리 반폭 비, 허리 위는 몸에 붙임, 풍선 밑단은 그림 모양대로
//   node auto.cjs → pairs-auto.json + 점 찍은 그림(scratch)
const path = require('path'), fs = require('fs'), sharp = require('sharp'); const M = require('./marks.cjs'); const HF = path.join(__dirname, '../../gpt/hf'); const W = 1024;
const SPEC = {
  leopard_tee: { kind: 'top', src: 'C9-leopardtee-sailor', f: [228, 80, 1099, 783], b: [1400, 84, 2271, 783] },
  sailor_top: { kind: 'top', src: 'C9-leopardtee-sailor', f: [176, 884, 1147, 1587], b: [1348, 884, 2323, 1587] },
  lace_blouse: { kind: 'top', src: 'C10-laceblouse-cardigan', f: [256, 64, 1087, 787], b: [1408, 64, 2243, 787] },
  cardigan_ribbon: { kind: 'top', src: 'C10-laceblouse-cardigan', f: [224, 892, 1119, 1603], b: [1380, 892, 2271, 1603] },
  cargo_mini: { kind: 'skirt', src: 'C11-cargo-flare', f: [364, 88, 1043, 563], b: [1452, 84, 2139, 559] },
  low_jeans: { kind: 'pants', src: 'C11-cargo-flare', f: [348, 612, 1059, 1587], b: [1440, 612, 2151, 1591] },
  tennis_skirt: { kind: 'skirt', hemY: 932, src: 'C12-tennis-ruffle', f: [256, 84, 1151, 799], b: [1348, 84, 2239, 799] },
  frill_tiered: { kind: 'skirt', src: 'C12-tennis-ruffle', f: [184, 888, 1223, 1583], b: [1276, 888, 2315, 1583] },
  tutu: { kind: 'skirt', hemY: 932, src: 'C13-tutu-furskirt', f: [200, 84, 1207, 795], b: [1292, 104, 2299, 791] },
  fur_mini: { kind: 'skirt', src: 'C13-tutu-furskirt', f: [240, 884, 1163, 1583], b: [1336, 884, 2259, 1583] },
  checker_mini: { kind: 'skirt', hemY: 932, src: 'C14-plaid-stripe', f: [244, 84, 1163, 795], b: [1336, 84, 2255, 795] },
  pleats: { kind: 'skirt', src: 'C14-plaid-stripe', f: [160, 884, 1231, 1587], b: [1264, 884, 2335, 1583] },
  lace_babydoll: { kind: 'puffdress', src: 'C15-puffdress-partydress', f: [364, 56, 999, 835], b: [1500, 56, 2135, 835] },
  // 12/24 need-art 크리스마스(gyaruXmas, 고정색)
  xmas_silver_crop: { kind: 'top', src: 'C22a-silvertop', f: [76, 405, 1214, 1255], b: [1279, 404, 2417, 1256], mk: { sleeve_in: [290, 988], armpit: [348, 958] } }, /* 털 커프가 겨드랑이보다 아래로 처져 자동 점이 소매 끝에 몰림 → 손으로 */
  xmas_black_santa: { kind: 'puffdress', src: 'C24-knitdress-blacksanta', f: [314, 860, 1025, 1639], b: [1470, 860, 2181, 1639] },
  check_mini_winter: { kind: 'skirt', hemY: 905, src: 'C23-winterplaid-shorts', f: [166, 85, 1227, 800], b: [1268, 84, 2328, 796] }, /* 겨울 체크 미니(고정색, 하트 벨트) */
  // 남은 옷 9(12/24 관리자 3단계)
  crop: { kind: 'top', src: 'C29-reindeerknit-browntop', f: [240, 1004, 1011, 1611], b: [1488, 1008, 2259, 1607] }, /* 나나 크롭탑(브라운, 호피 테) */
  shorts: { kind: 'pants', wy: 692, uni: 1, src: 'C23-winterplaid-shorts', f: [236, 892, 1167, 1579], b: [1332, 892, 2263, 1579] }, /* 나나 반바지(호피 벨트) */
  santa_dress: { kind: 'puffdress', src: 'C30-santadress', f: [140, 144, 1231, 1559], b: [1268, 144, 2359, 1559] },
  santa_crop: { kind: 'top', src: 'C28-santatop-cape', f: [228, 92, 1023, 683], b: [1476, 88, 2271, 687] },
  velvet_party: { kind: 'tube', src: 'C15-puffdress-partydress', f: [324, 916, 1039, 1623], b: [1460, 916, 2175, 1619] },
};
let BODY; const legRun = (y, xin) => { let l = xin, r = xin; if (BODY[(y * W + xin) * 4 + 3] < 128) return null; while (l > 0 && BODY[(y * W + l - 1) * 4 + 3] >= 128) l--; while (r < W - 1 && BODY[(y * W + r + 1) * 4 + 3] >= 128) r++; return [l, r]; };
const bodyL = (y) => { y = Math.round(y); if (y < 810) { const r = legRun(y, 512); return r ? Math.min(r[0], W - 1 - r[1]) : 512; } const l = legRun(y, 450), rr = legRun(y, 574); return Math.min(l ? l[0] : 512, rr ? W - 1 - rr[1] : 512); }; // 왼쪽과 뒤집은 오른쪽 중 바깥(몸이 좌우로 1~3px 다름) // 허리 위 = 몸통 칸(팔 빼고), 다리 = 왼다리 칸
const midOf = (g, box) => { const y = box[1] + 18; let l = -1, r = -1; for (let x = box[0]; x <= box[2]; x++) if (g.d[(y * g.w + x) * 4 + 3] >= 128) { if (l < 0) l = x; r = x; } return (l + r) / 2; };
const R1 = (v) => Math.round(v * 2) / 2; const P = (fx, fy, sx, sy) => [Math.round(fx), Math.round(fy), R1(sx), R1(sy)];
// 하트 티(C1, 손으로 맞춘 HTEE) 원본 → 틀 TPS: 새 상의의 목 옆 · 어깨 · 소매 끝 · 겨드랑이를 하트 티에서 같은 이름 점이 놓인 틀 자리로
const HTEE = [[477, 471, 430, 825], [512, 490, 512, 895], [445, 478, 330, 850], [372, 562, 208, 1048], [402, 584, 292, 1100], [429, 604, 330, 1085], [438, 620, 340, 1112], [441, 634, 355, 1180], [437, 659, 350, 1215], [404, 711, 345, 1290], [455, 729, 420, 1305], [512, 734, 512, 1312], [512, 600, 512, 1080], [512, 680, 512, 1230]];
function tpsFit(P) { const pts = []; for (const p of P) { pts.push(p); if (p[0] !== 512) pts.push([1024 - p[0], p[1], 1024 - p[2], p[3]]); } const n = pts.length, U = (r2) => (r2 ? r2 * Math.log(r2) / 2 : 0); const A = []; for (let i = 0; i < n + 3; i++) A.push(new Float64Array(n + 3));
  for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) A[i][j] = U((pts[i][2] - pts[j][2]) ** 2 + (pts[i][3] - pts[j][3]) ** 2); A[i][n] = 1; A[i][n + 1] = pts[i][2]; A[i][n + 2] = pts[i][3]; A[n][i] = 1; A[n + 1][i] = pts[i][2]; A[n + 2][i] = pts[i][3]; }
  const sol = (bi) => { const M = A.map((r) => Array.from(r)), b = new Array(n + 3).fill(0); for (let i = 0; i < n; i++) b[i] = pts[i][bi]; for (let c = 0; c < n + 3; c++) { let p = c; for (let r = c + 1; r < n + 3; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; [M[c], M[p]] = [M[p], M[c]]; [b[c], b[p]] = [b[p], b[c]]; for (let r = 0; r < n + 3; r++) { if (r === c) continue; const f = M[r][c] / M[c][c]; if (!f) continue; for (let k = c; k < n + 3; k++) M[r][k] -= f * M[c][k]; b[r] -= f * b[c]; } } return b.map((v, i) => v / M[i][i]); };
  const wx = sol(0), wy = sol(1); return (x, y) => { let fx = wx[n] + wx[n + 1] * x + wx[n + 2] * y, fy = wy[n] + wy[n + 1] * x + wy[n + 2] * y; for (let i = 0; i < n; i++) { const u = U((x - pts[i][2]) ** 2 + (y - pts[i][3]) ** 2); fx += wx[i] * u; fy += wy[i] * u; } return [fx, fy]; }; }
let HT = null; // 하트 티 기준점의 틀 자리
async function htee() { if (HT) return HT; const f = tpsFit(HTEE), g = await M.load(path.join(HF, 'C1-jersey-hearttee.webp')); const mk = M.top(g, [180, 800, 845, 1330], 512); HT = {}; for (const k of ['neck_side', 'shoulder', 'sleeve_out', 'sleeve_in', 'armpit']) HT[k] = f(...mk[k]); return HT; }
// 틀 줄(y0 ~ y1, 20px 마다)마다 옆선 점: 원본 y = yF 거꾸로, x = k 자리와 몸 옆선 − M 중 바깥(허리 밑 엉덩이에서 몸이 옆으로 안 나오게)
function rows(m, yF, xF, y0, y1, M = 5) { const out = [], k = (yF(1000) - yF(0)) / 1000, y00 = yF(0); for (let fy = Math.ceil(y0 / 20) * 20; fy <= y1; fy += 20) { const sy = Math.round((fy - y00) / k); if (m.L[sy] === undefined) continue; out.push(P(Math.min(xF(m.L[sy]), bodyL(fy) - M), fy, m.L[sy], sy)); } return out; }
function topPairs(m, cx, dress) { const k = (HT.armpit[1] - HT.neck_side[1]) / (m.armpit[1] - m.neck_side[1]); const yF = (y) => HT.neck_side[1] + (y - m.neck_side[1]) * k, xF = (x) => HT.neck_side[0] + (x - m.neck_side[0]) * k; const out = [];
  for (const k of ['neck_side', 'shoulder', 'sleeve_out', 'sleeve_in', 'armpit']) out.push(P(HT[k][0], HT[k][1], ...m[k]));
  const hy = m.hem_corner[1]; const fr = dress ? [0.12, 0.25, 0.38] : [0.25, 0.5, 0.75]; /* 원피스 허리 밑은 아래 틀 줄 점으로 */
  for (const t of fr) { const sy = Math.round(m.armpit[1] + (hy - m.armpit[1]) * t); const sx = m.L[sy]; const fy = yF(sy); const fx = dress && fy > 700 ? Math.min(xF(sx), bodyL(fy) - 5) : bodyL(fy) - 4; out.push(P(fx, fy, sx, sy)); }
  { const fy = yF(hy); const fx = dress ? Math.min(xF(m.hem_corner[0]), bodyL(fy) - 5) : bodyL(fy) - 4; out.push(P(fx, fy, ...m.hem_corner)); }
  if (dress) out.push(...rows(m, yF, xF, Math.max(650, yF(m.armpit[1] + (hy - m.armpit[1]) * 0.45)), yF(hy) - 12, 5));
  out.push(P(512, yF(m.neck_c[1]), cx, m.neck_c[1]), P(512, yF(m.armpit[1]), cx, m.armpit[1]), P(512, yF(m.hem_c[1]), cx, m.hem_c[1]));
  return { pairs: out, k: +k.toFixed(4) }; }
// hemY: 밑단 틀 y 를 정해 k 를 거기서(12/24 관리자: 테니스 · 튀튀 · 체크 — 허리가 티 밑단보다 넓고 무릎까지 → 허리는 몸에 맞게, 밑단은 허벅지 가운데). 가로 · 세로 같은 k 라 무늬가 안 찌그러짐, 허리 끝은 k 자리 그대로
function skirtPairs(m, cx, wy = 690, hemY) { const k = hemY ? (hemY - wy) / (m.hem_c[1] - m.waist_side[1]) : 88 / (cx - m.waist_side[0]); const yF = (y) => wy + (y - m.waist_side[1]) * k, xF = (x) => 512 - (cx - x) * k; const out = [P(hemY ? xF(m.waist_side[0]) : 424, wy, ...m.waist_side)];
  out.push(...rows(m, yF, xF, wy + 10, yF(m.hem_corner[1]) - 12));
  { const fy = yF(m.hem_corner[1]); out.push(P(Math.min(xF(m.hem_corner[0]), bodyL(fy) - 5), fy, ...m.hem_corner)); }
  out.push(P(512, yF(m.waist_c[1]), cx, m.waist_c[1]), P(512, yF(m.hem_c[1]), cx, m.hem_c[1]), P(512, yF((m.waist_c[1] + m.hem_c[1]) / 2), cx, (m.waist_c[1] + m.hem_c[1]) / 2));
  return { pairs: out, k: +k.toFixed(4) }; }
// 바지: 원본 왼쪽 다리 칸(가운데 왼쪽 첫 덩어리)의 바깥 · 안쪽 가장자리
function pantsPairs(g, box, cx, S = {}) { const { d, w } = g, op = (x, y) => d[(y * w + x) * 4 + 3] >= 128; let yT = -1, yB = -1; for (let y = box[1]; y <= box[3]; y++) for (let x = box[0]; x <= cx; x++) if (op(x, y)) { if (yT < 0) yT = y; yB = y; break; }
  const wl = (() => { const y = yT + 6; for (let x = box[0]; x <= cx; x++) if (op(x, y)) return [x, y]; })(); let crotch = -1; for (let y = yT; y <= yB; y++) if (!op(Math.round(cx), y)) { crotch = y; break; }
  const kx = 88 / (cx - wl[0]), WY = S.wy || 705, HEM = 1398, ky = S.uni ? kx * S.uni : (HEM - WY) / (yB - wl[1]); /* 반바지: uni = 세로 배율 ÷ 가로 배율 */ const yF = (y) => WY + (y - wl[1]) * ky, xF = (x) => 512 - (cx - x) * kx; const out = [P(424, WY, ...wl)];
  const legOuter = (fy) => { const r = legRun(Math.round(fy), 450); return r ? r[0] : 440; }, legInner = (fy) => { const r = legRun(Math.round(fy), 450); return r ? r[1] : 500; };
  for (const t of [0.08, 0.18, 0.3, 0.42, 0.54, 0.66, 0.78, 0.9, 1]) { const sy = Math.min(yB - 2, Math.round(wl[1] + (yB - wl[1]) * t)); let lo = -1; for (let x = box[0]; x <= cx; x++) if (op(x, sy)) { lo = x; break; } const fy = yF(sy); out.push(P(S.uni ? Math.min(xF(lo), legOuter(fy) + 6) : Math.min(xF(lo), legOuter(fy) - 5), fy, lo, sy)); /* 반바지는 그림 폭 그대로(다리보다 6px 안까지만 허용) */
    if (sy > crotch + 8) { let li = lo; while (li < cx && op(li + 1, sy)) li++; out.push(P(Math.max(Math.min(xF(li), 511), legInner(fy) + 5), fy, li, sy)); } }
  out.push(P(512, WY + 4, cx, wl[1] + 4), P(512, Math.max(818, yF(crotch)), cx, crotch)); return { pairs: out, kx: +kx.toFixed(4), ky: +ky.toFixed(4), crotch }; }
// 끈 없는 원피스: 윗선 끝 · 가장 좁은 줄(허리) · 옆선 · 밑단
function tubePairs(g, box, cx) { const m = M.skirt(g, box, cx); m.L = profL(g, box, cx); const ys = Object.keys(m.L).map(Number); const yT = Math.min(...ys); let wy = -1, wx = -1; for (let y = yT + 20; y < yT + (Math.max(...ys) - yT) * 0.6; y++) if (m.L[y] > wx) { wx = m.L[y]; wy = y; }
  // 배율 = 허리 반폭 비(틀 허리 645 의 몸 옆선 − 4), 세로도 같은 배율 · 허리 645 기준. 윗선 끝은 k 자리(팔 붙은 줄이라 몸 옆선 안 씀), 허리 위는 몸에 붙임
  const WX = bodyL(645) - 4, k = (512 - WX) / (cx - wx); const yF = (y) => 645 + (y - wy) * k, xF = (x) => 512 - (cx - x) * k; const top = [m.L[yT + 6], yT + 6]; const out = [P(xF(top[0]), yF(top[1]), ...top), P(WX, 645, wx, wy)];
  { const sy = Math.round((top[1] + wy) / 2), fy = yF(sy); out.push(P(fy >= 600 ? bodyL(fy) - 4 : xF(m.L[sy]), fy, m.L[sy], sy)); }
  out.push(...rows(m, yF, xF, 655, yF(wy + (m.hem_corner[1] - wy) * 0.6))); for (const t of [0.8]) { const sy = Math.round(wy + (m.hem_corner[1] - wy) * t); out.push(P(xF(m.L[sy]), yF(sy), m.L[sy], sy)); }
  out.push(P(xF(m.hem_corner[0]), yF(m.hem_corner[1]), ...m.hem_corner)); /* 풍선 밑단은 그림 모양대로 */
  out.push(P(512, yF(m.waist_c[1]), cx, m.waist_c[1]), P(512, 645, cx, wy), P(512, yF(m.hem_c[1]), cx, m.hem_c[1])); return { pairs: out, k: +k.toFixed(4) }; }
(async () => { await htee(); BODY = await sharp(path.join(__dirname, '../../bun/doll/body_orig.png')).ensureAlpha().raw().toBuffer(); const res = {}; const only = process.argv[2] ? process.argv[2].split(',') : null; const dbg = process.env.DBG;
  for (const [id, S] of Object.entries(SPEC)) { if (only && !only.includes(id)) continue; const file = path.join(HF, S.src + '.webp'); const g = await M.load(file); const cf = midOf(g, S.f), cb = midOf(g, S.b); let r, marks;
    if (S.kind === 'top' || S.kind === 'puffdress') { marks = M.top(g, S.f, cf, S.kind === 'puffdress' ? { sleeveMaxFrac: 0.42 } : {}); if (S.mk) Object.assign(marks, S.mk); marks.L = profL(g, S.f, cf); r = topPairs(marks, cf, S.kind === 'puffdress'); }
    else if (S.kind === 'skirt') { marks = M.skirt(g, S.f, cf); marks.L = profL(g, S.f, cf, cf - 0.6 * (cf - marks.waist_side[0])); for (const k of ['side1', 'side2']) marks[k] = [marks.L[marks[k][1]], marks[k][1]]; r = skirtPairs(marks, cf, 690, S.hemY); }
    else if (S.kind === 'pants') r = pantsPairs(g, S.f, cf, S); else if (S.kind === 'tube') r = tubePairs(g, S.f, cf);
    res[id] = { src: S.src + '.webp', clip: [S.f[0] - 8, S.f[1] - 8, S.f[2] + 8, S.f[3] + 8], clip_back: [S.b[0] - 8, S.b[1] - 8, S.b[2] + 8, S.b[3] + 8], cf: R1(cf), cb: R1(cb), ...r };
    if (dbg && marks) { const mm = { ...marks }; delete mm.L; await M.draw(file, S.f, mm, path.join(dbg, id + '.png')); } console.log(id, JSON.stringify({ cf: R1(cf), cb: R1(cb), k: r.k || r.kx || r.ky, n: r.pairs.length })); }
  const fp = path.join(__dirname, 'pairs-auto.json'); const old = fs.existsSync(fp) ? JSON.parse(fs.readFileSync(fp, 'utf8')) : {}; fs.writeFileSync(fp, JSON.stringify({ ...old, ...res }, null, 1)); })();
// 왼쪽 가장자리: xin 을 주면 그 점이 든 칸의 왼끝(옆에 늘어진 체인 등 무시), 없으면 줄의 첫 불투명 점
function profL(g, box, cx, xin) { const { d, w } = g, L = {}, op = (x, y) => d[(y * w + x) * 4 + 3] >= 128; for (let y = box[1]; y <= box[3]; y++) { if (xin !== undefined) { let x = Math.round(xin); if (!op(x, y)) continue; while (x > box[0] && op(x - 1, y)) x--; L[y] = x; continue; } for (let x = box[0]; x <= cx; x++) if (op(x, y)) { L[y] = x; break; } } return L; }
