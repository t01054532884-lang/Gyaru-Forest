// 신발 · 레그워머 · 맨발 · 발톱 층 고침 (관리자팀 12/24). 전에는 y 1320 가로 직선으로 나뉘어, 레그워머를 벗으면 신발 끈 윗선이 잘렸음
// 실행 (garu-app 에서): NODE_PATH=server/node_modules node docs/art-ref/avatar51/tools/shoesplit.cjs [고치기 전 층 폴더] → 그 뒤 doll51-build.cjs
const path = require('path'), fs = require('fs'), sharp = require('sharp');
const OUT = path.resolve(__dirname, '../bun/doll'), GPT = path.resolve(__dirname, '../gpt'), SRC = process.argv[2] || OUT, W = 1024, H = 1536;
const raw = async (f) => (await sharp(f).ensureAlpha().raw().toBuffer()), at = (x, y) => (y * W + x) * 4, lum = (d, j) => 0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2];
const save = (d, n) => sharp(d, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(OUT, n));
const svg = async (s) => raw(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${s}</svg>`));
// 신발 윗선(선의 위 끝): 끈 겉 → 버클 → 끈
const SL = [[359, 1340], [359.5, 1337], [361.5, 1334], [365, 1331], [370, 1329], [375, 1327.5], [379, 1326], [379.5, 1321], [382, 1317.5], [390, 1313], [400, 1309.5], [410, 1307], [418, 1306], [423, 1306.5], [427, 1309.5], [440, 1308.3], [450, 1308], [460, 1309], [470, 1311], [480, 1314.5], [486, 1318], [489, 1321]];
const SR = [[535, 1321], [538, 1317.8], [545, 1314], [552, 1311], [560, 1309], [570, 1308], [580, 1308], [590, 1309], [597, 1309.8], [600, 1307], [603, 1306], [608, 1306.5], [615, 1308], [625, 1311.5], [635, 1315], [641, 1318.5], [644, 1323], [644.5, 1326], [650, 1327.5], [655, 1328.5], [659, 1330.5], [662.5, 1334], [664.5, 1338]];
// 레그워머 밑단(선의 위 끝): 신발 윗선과 겹치게
const CL = [[368, 1325], [372, 1326], [376, 1325], [379.5, 1321], [382, 1318], [385, 1315], [390, 1312], [400, 1308.5], [410, 1306], [420, 1305.5], [430, 1307.5], [440, 1308], [450, 1308], [460, 1309], [470, 1311], [480, 1314.5], [486, 1317.5], [489, 1318]];
const CR = [[535, 1318], [538, 1317.3], [545, 1314], [552, 1311], [560, 1309], [570, 1308], [580, 1308], [590, 1307.5], [600, 1305.5], [610, 1305.5], [620, 1308.5], [630, 1312.5], [638, 1315], [641.5, 1318], [644, 1321], [648, 1325], [652, 1326], [656, 1325]];
const pts = (a, dy = 0) => a.map(([x, y]) => `${x},${y + dy}`).join(' '), INK = '#300818', LW = 4;
const line = (a) => `<polyline points="${pts(a, LW / 2)}" fill="none" stroke="${INK}" stroke-width="${LW}" stroke-linejoin="round" stroke-linecap="round"/>`;
function over(dst, src, j) { const a = src[j + 3] / 255; if (!a) return; const b = dst[j + 3] / 255, o = a + b * (1 - a); for (let c = 0; c < 3; c++) dst[j + c] = Math.round((src[j + c] * a + dst[j + c] * b * (1 - a)) / o); dst[j + 3] = Math.round(o * 255); }
function comps(on, box) { const id = new Int32Array(W * H), out = []; for (let y = box[1]; y < box[3]; y++) for (let x = box[0]; x < box[2]; x++) { const p = y * W + x; if (!on(p) || id[p]) continue; const c = [], st = [p]; id[p] = 1; while (st.length) { const q = st.pop(); c.push(q); for (const r of [q - 1, q + 1, q - W, q + W]) if (!id[r] && on(r)) { id[r] = 1; st.push(r); } } out.push(c); } return out; }
(async () => {
  const KS = ['orig', 'mask', 'gloss', 'fixed'], S = {}, L = {}; for (const k of KS) { S[k] = await raw(path.join(SRC, `shoes_${k}.png`)); L[k] = await raw(path.join(SRC, `legwarmer_${k}.png`)); }
  const A = await raw(path.join(GPT, '01-a.webp'));
  const shoeIn = await svg(`<polygon points="${pts(SL)} 512,1322 512,1536 0,1536 0,1339"/><polygon points="${pts(SR)} 1024,1338 1024,1536 512,1536 512,1323"/>`);
  const cuffIn = await svg(`<polygon points="${pts(CL, LW)} 512,1322 512,0 0,0 0,1329"/><polygon points="${pts(CR, LW)} 1024,1329 1024,0 512,0 512,1322"/>`);
  const sLine = await svg(line(SL) + line(SR)), cLine = await svg(line(CL) + line(CR));
  const N = {}, M = {}; for (const k of KS) { N[k] = Buffer.alloc(S.orig.length); M[k] = Buffer.alloc(S.orig.length); }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const j = at(x, y), cs = shoeIn[j + 3] / 255, cc = cuffIn[j + 3] / 255;
    for (const k of KS) { const from = L[k][j + 3] ? L[k] : S[k], own = y > 1345 ? S[k] : from; for (let c = 0; c < 3; c++) { N[k][j + c] = own[j + c]; M[k][j + c] = (y < 1290 ? L[k] : from)[j + c]; } if (y > 1290) N[k][j + 3] = Math.round(own[j + 3] * cs); if (y < 1332) M[k][j + 3] = Math.round((y < 1290 ? L[k] : from)[j + 3] * cc); } }
  // 옛 밑단 선(새 선 위에 남은 것) → 위쪽 천 색
  for (const [a, b, P] of [[385, 482, CL], [542, 638, CR]]) for (let x = a; x <= b; x++) { let i = 0; while (P[i + 1][0] < x) i++; const top = P[i][1] + ((P[i + 1][1] - P[i][1]) * (x - P[i][0])) / (P[i + 1][0] - P[i][0]); let y = Math.floor(top) - 10; const src = at(x, y);
    if (!M.mask[src + 3]) continue; for (y++; y < top + 2; y++) { const j = at(x, y); for (const k of ['orig', 'mask']) { for (let c = 0; c < 3; c++) { let v = 0, n = 0; for (let q = -14; q <= 14; q++) if (M.mask[src + q * 4 + 3] > 250) { v += M[k][src + q * 4 + c]; n++; } M[k][j + c] = Math.round((v / n) * (0.97 - 0.012 * (y - Math.floor(top) + 10))); } M[k][j + 3] = 255; } M.fixed[j + 3] = 0; M.gloss[j + 3] = 0; } }
  for (let j = 0; j < sLine.length; j += 4) { for (const k of ['orig', 'fixed']) { over(N[k], sLine, j); over(M[k], cLine, j); } }
  // 신발 안 구멍(반짝이 자리) 메움
  for (let y = 1335; y < 1525; y++) for (let x = 350; x < 675; x++) { const j = at(x, y); if (A[j + 3] < 235 || shoeIn[j + 3] < 255) continue; if (N.orig[j + 3] < 255) for (let c = 0; c < 4; c++) N.orig[j + c] = A[j + c]; if (N.mask[j + 3] < 255 && N.fixed[j + 3] < 255) { if (!N.mask[j + 3]) N.mask[j] = N.mask[j + 1] = N.mask[j + 2] = N.fixed[j + 3] ? 100 : 250; N.mask[j + 3] = 255; } }
  for (const k of KS) { await save(N[k], `shoes_${k}.png`); await save(M[k], `legwarmer_${k}.png`); }
  // 버클: 은색 고리 전체 (전에는 아래만 있어 신발 색으로 물들었음) + 끈 구멍
  const Q = await svg('<polygon points="380,1319 421,1306 436,1353 393,1367"/><polygon points="600,1306 644,1319 632,1367 589,1353"/>'), B = await raw(path.join(SRC, 'shoes_buckle_orig.png')); // 앞코 반짝이는 그대로 두고 버클만 새로
  for (let y = 1300; y < 1370; y++) for (let x = 340; x < 690; x++) B[at(x, y) + 3] = 0;
  for (let j = at(0, 1370); j < B.length; j += 4) if (B[j + 3]) B[j] = B[j + 1] = B[j + 2] = 255;
  const silver = (p) => { const j = p * 4, mx = Math.max(A[j], A[j + 1], A[j + 2]), mn = Math.min(A[j], A[j + 1], A[j + 2]); return Q[j + 3] > 128 && mx > 105 && (mx - mn) / mx < 0.24; };
  for (const c of comps(silver, [375, 1300, 650, 1370])) if (c.length > 60) for (const p of c) for (let q = 0; q < 4; q++) B[p * 4 + q] = A[p * 4 + q];
  for (const [x0, x1] of [[372, 379], [645, 652]]) for (let y = 1346; y < 1354; y++) for (let x = x0; x < x1; x++) { const j = at(x, y); if (A[j + 1] > 170) for (let q = 0; q < 4; q++) B[j + q] = A[j + q]; }
  await save(B, 'shoes_buckle_orig.png');
  // 맨발: y 1330 아래를 03-body-fit 그대로, 발톱은 따로
  const F = await raw(path.join(GPT, '03-body-fit.webp')), base = [0xf9, 0x9d, 0x7c], L0 = 0.299 * base[0] + 0.587 * base[1] + 0.114 * base[2], BD = {}; for (const k of KS) BD[k] = await raw(path.join(SRC, `body_${k}.png`));
  const nail = new Uint8Array(W * H), nailish = (p) => { const j = p * 4; return F[j + 3] > 200 && F[j + 2] >= F[j + 1] - 10 && F[j] > 110 && lum(F, j) > 60; };
  let nn = 0; for (const c of comps(nailish, [385, 1384, 640, 1407])) if (c.length > 20) { nn++; for (const p of c) nail[p] = 1; }
  let grow = new Uint8Array(nail); for (let t = 0; t < 2; t++) { const nail = new Uint8Array(grow); for (let y = 1380; y < 1416; y++) for (let x = 380; x < 645; x++) { const p = y * W + x; if (!nail[p]) for (const r of [p - 1, p + 1, p - W, p + W, p - W - 1, p - W + 1, p + W - 1, p + W + 1]) if (nail[r]) grow[p] = 1; } }
  const TN = Buffer.alloc(F.length), TM = Buffer.alloc(F.length), FF = Buffer.from(F);
  for (let p = 0; p < W * H; p++) if (nail[p]) { const j = p * 4; for (let q = 0; q < 4; q++) TN[j + q] = F[j + q]; const g = Math.min(255, Math.round(200 * lum(F, j) / 231)); TM[j] = TM[j + 1] = TM[j + 2] = g; TM[j + 3] = F[j + 3]; }
  let todo = []; for (let p = 0; p < W * H; p++) if (grow[p] && lum(F, p * 4) > 60) todo.push(p); const open = new Set(todo);
  while (open.size) { const done = []; for (const p of open) { let n = 0; const s = [0, 0, 0]; for (const r of [p - 1, p + 1, p - W, p + W]) if (!open.has(r) && lum(FF, r * 4) > L0 * 0.75) { n++; for (let c = 0; c < 3; c++) s[c] += FF[r * 4 + c]; } if (n) done.push([p, s.map((v) => v / n)]); } if (!done.length) break; for (const [p, s] of done) { for (let c = 0; c < 3; c++) FF[p * 4 + c] = s[c]; FF[p * 4 + 3] = 255; open.delete(p); } }
  // 발목 톤 맞춤 (옛 몸과 03 의 회색 비)
  let so = 0, sn = 0; for (let y = 1318; y < 1330; y++) for (let x = 425; x < 470; x++) { so += BD.mask[at(x, y)]; sn += Math.min(255, (200 * lum(FF, at(x, y))) / L0); } const G = so / sn; console.log('톤 비', G.toFixed(3));
  // 신발 밖으로 나오는 발 가장자리는 발톱 층으로 (신발을 신으면 안 그려짐)
  for (let y = 1340; y < H; y++) for (let x = 0; x < W; x++) { const j = at(x, y); if (!FF[j + 3] || N.orig[j + 3] > 250 || lum(FF, j) >= 100) continue; const dk = lum(FF, j) < 60; TN[j] = dk ? FF[j] : 48; TN[j + 1] = dk ? FF[j + 1] : 8; TN[j + 2] = dk ? FF[j + 2] : 24; TN[j + 3] = FF[j + 3]; FF[j + 3] = 0; }
  for (let y = 1330; y < H; y++) for (let x = 0; x < W; x++) { const j = at(x, y); for (const k of KS) BD[k][j + 3] = 0; if (!FF[j + 3]) continue; for (let q = 0; q < 4; q++) BD.orig[j + q] = q < 3 ? Math.min(255, FF[j + q] * (lum(FF, j) > 100 ? G : 1)) : FF[j + q]; const l = lum(FF, j), t = l < L0 * 0.45 ? BD.fixed : BD.mask; if (t === BD.fixed) for (let q = 0; q < 4; q++) t[j + q] = FF[j + q]; else { t[j] = t[j + 1] = t[j + 2] = Math.min(255, Math.round((200 * l * G) / L0)); t[j + 3] = FF[j + 3]; } }
  for (const k of KS) await save(BD[k], `body_${k}.png`); await save(TN, 'toenail_orig.png'); await save(TM, 'toenail_mask.png'); console.log('발톱', nn, '개');
})();
