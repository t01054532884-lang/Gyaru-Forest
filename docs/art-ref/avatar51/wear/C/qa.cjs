// 옷 C1~C8 층 검사(숫자) — node qa.cjs → doll/qa-report.json
//   선 굵기: 수직에 가까운 옆 가장자리에서 가로로 잰 선(최대 채널 < 100) 길이, 알파 가중 · 기울기 보정(wear/A/qa.cjs 와 같음) — 중앙값 · p10 · p90
//   피부색 점: 알파 ≥ 128 인데 피부 색 범위(r > 150, r > g > b, r − b > 70, g − b > 15, (g − b)/(r − b) > 0.25) — 가장자리 2px 안 · 전체 따로
//   몸 비침(12/24): 긴 소매 = 소매 끝(손목) 위에서 몸 점이 소매 밖(arm.cjs exposed) · 치마 = 기본 티와 같이 입었을 때 허리 옆(waist.cjs) — 왼/오른, 0 이어야 함
//   어깨 몸 비침(12/24 2차): 어깨를 덮는 옷 · 기본 티 A — 줄 455~545 에서 옷 가장 바깥 점보다 바깥인 몸 점(arm.cjs shoulderExposed)
//   조각 · 바깥 선 · 꺾임 · 톱니 · 흐린 점은 ../../face/v2/edgecheck.cjs · outlinecheck.cjs 로(같이 돌려 합침)
const path = require('path'), fs = require('fs'), sharp = require('sharp'), { execFileSync } = require('child_process'); const D = path.join(__dirname, 'doll'); const { PIECES } = require('./fitC.cjs');
const skinC = (r, g, b) => r > 150 && r > g && g > b && r - b > 70 && g - b > 15 && (g - b) / (r - b) > 0.25;
(async () => { const rep = {}; const names = Object.keys(PIECES);
  for (const n of names) { const { data: d, info } = await sharp(path.join(D, n + '_orig.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const W = info.width, H = info.height;
    const runs = []; const eL = new Int32Array(H).fill(-1), eR = new Int32Array(H).fill(-1);
    for (let y = 0; y < H; y++) { for (let x = 1; x < W; x++) if (d[(y * W + x) * 4 + 3] >= 128 && d[(y * W + x - 1) * 4 + 3] < 128) { eL[y] = x; break; } for (let x = W - 2; x >= 0; x--) if (d[(y * W + x) * 4 + 3] >= 128 && d[(y * W + x + 1) * 4 + 3] < 128) { eR[y] = x; break; } }
    for (let y = 2; y < H - 2; y++) for (const [E, dir] of [[eL, 1], [eR, -1]]) { const x0 = E[y]; if (x0 < 0 || E[y - 2] < 0 || E[y + 2] < 0 || Math.abs(E[y - 2] - x0) > 1 || Math.abs(E[y + 2] - x0) > 1) continue; let x = x0, rf = 0; while (x >= 0 && x < W && d[(y * W + x) * 4 + 3] > 0 && Math.max(d[(y * W + x) * 4], d[(y * W + x) * 4 + 1], d[(y * W + x) * 4 + 2]) < 100) { rf += d[(y * W + x) * 4 + 3] / 255; x += dir; } const sl = (E[y + 2] - E[y - 2]) / 4; const r = rf / Math.sqrt(1 + sl * sl); if (r > 0 && r < 20) runs.push(r); }
    runs.sort((a, b) => a - b); const q = (p) => (runs.length ? +runs[Math.min(runs.length - 1, Math.floor(runs.length * p))].toFixed(2) : 0);
    let skin = 0, skinEdge = 0; for (let k = 0; k < W * H; k++) { const j = k * 4; if (d[j + 3] < 128 || !skinC(d[j], d[j + 1], d[j + 2])) continue; skin++; const x = k % W, y = (k / W) | 0; let e = false; for (let dy = -2; dy <= 2 && !e; dy++) for (let dx = -2; dx <= 2; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H || d[(yy * W + xx) * 4 + 3] < 128) { e = true; break; } } if (e) skinEdge++; }
    rep[n] = { line_px_median: q(0.5), p10: q(0.1), p90: q(0.9), samples: runs.length, skin_px: skin, skin_px_edge: skinEdge }; }
  { const A = require('./arm.cjs'), WS = require('./waist.cjs'); const { ARM, BODY, SHOULDER } = require('./fitC.cjs'); const rd = async (f) => sharp(f).ensureAlpha().raw().toBuffer(); const bf = await rd(BODY.front), bb = await rd(BODY.back);
    for (const k of SHOULDER) for (const p of ['', 'back_']) rep[p + k].shoulder_exposed = A.shoulderExposed(p ? bb : bf, await rd(path.join(D, p + k + '_orig.png'))).map((r) => r.n).join('/');
    rep._tee_A_shoulder_exposed = []; for (const p of ['', 'back_']) rep._tee_A_shoulder_exposed.push(A.shoulderExposed(p ? bb : bf, await rd(path.join(__dirname, '../A/doll/' + p + 'tee_orig.png'))).map((r) => r.n).join('/'));
    for (const k of Object.keys(ARM)) for (const p of ['', 'back_']) rep[p + k].arm_exposed = A.exposed(p ? bb : bf, await rd(path.join(D, p + k + '_orig.png'))).map((r) => r.n).join('/');
    for (const k of ['slip_dress', 'black_onepiece']) for (const p of ['', 'back_']) rep[p + k].waist_exposed_alone = (await WS.waistExposed(p ? BODY.back : BODY.front, [path.join(D, p + k + '_orig.png')], 620, 860)).map((r) => r.n).join('/');
    for (const k of ['denim_mini', 'leather_pleats', 'slip_dress', 'black_onepiece']) for (const p of ['', 'back_']) rep[p + k].waist_exposed_with_tee = (await WS.waistExposed(p ? BODY.back : BODY.front, [path.join(__dirname, '../A/doll/' + p + 'tee_orig.png'), path.join(D, p + k + '_orig.png')])).map((r) => r.n).join('/'); }
  const files = names.map((n) => path.join(D, n + '_orig.png')); const ec = execFileSync(process.execPath, [path.join(__dirname, '../../face/v2/edgecheck.cjs'), ...files], { encoding: 'utf8' });
  const oc = JSON.parse(execFileSync(process.execPath, [path.join(__dirname, '../../face/v2/outlinecheck.cjs'), ...files], { encoding: 'utf8', maxBuffer: 1 << 26 }).trim().split('\n').pop());
  fs.writeFileSync(path.join(D, 'edgecheck.txt'), ec); rep._edgecheck = 'edgecheck.txt'; rep._outline = oc;
  fs.writeFileSync(path.join(D, 'qa-report.json'), JSON.stringify(rep, null, 1)); for (const n of names) console.log(n.padEnd(24), JSON.stringify(rep[n])); console.log(ec); })();
