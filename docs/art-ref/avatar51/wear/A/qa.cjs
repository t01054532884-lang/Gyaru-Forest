// 기본 옷 층 검사: 바깥 선 굵기(수직에 가까운 옆 가장자리의 가로 선(최대 채널 < 100) 길이, 중앙값) · 피부색 점 수 · 치마가 티 밑으로 이어진 길이
//   node qa.cjs   (doll/ 의 층들)
const path = require('path'), sharp = require('sharp'); const D = path.join(__dirname, 'doll');
const load = async (n) => { const { data, info } = await sharp(path.join(D, n + '.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { d: data, W: info.width, H: info.height }; };
const lum = (d, j) => 0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2];
(async () => { const rep = {};
  for (const n of ['tee', 'back_tee', 'skirt', 'back_skirt', 'legwarmer', 'back_legwarmer', 'shoes', 'back_shoes']) { const { d, W, H } = await load(n + '_orig');
    const runs = []; const edgeL = new Int32Array(H).fill(-1), edgeR = new Int32Array(H).fill(-1);
    for (let y = 0; y < H; y++) { for (let x = 1; x < W; x++) if (d[(y * W + x) * 4 + 3] >= 128 && d[(y * W + x - 1) * 4 + 3] < 128) { edgeL[y] = x; break; } for (let x = W - 2; x >= 0; x--) if (d[(y * W + x) * 4 + 3] >= 128 && d[(y * W + x + 1) * 4 + 3] < 128) { edgeR[y] = x; break; } }
    for (let y = 2; y < H - 2; y++) for (const [E, dir] of [[edgeL, 1], [edgeR, -1]]) { const x0 = E[y]; if (x0 < 0 || E[y - 2] < 0 || E[y + 2] < 0 || Math.abs(E[y - 2] - x0) > 1 || Math.abs(E[y + 2] - x0) > 1) continue; let r = 0, x = x0; let rf = 0; while (x >= 0 && x < W && d[(y * W + x) * 4 + 3] > 0 && Math.max(d[(y * W + x) * 4], d[(y * W + x) * 4 + 1], d[(y * W + x) * 4 + 2]) < 100) { rf += d[(y * W + x) * 4 + 3] / 255; x += dir; } const sl = (E[y + 2] - E[y - 2]) / 4; r = rf / Math.sqrt(1 + sl * sl); if (r > 0 && r < 20) runs.push(r); } // 알파 가중 · 기울기 보정(가장자리에 수직인 굵기)
    runs.sort((a, b) => a - b); const med = runs.length ? +runs[runs.length >> 1].toFixed(2) : 0; const mean = runs.length ? +(runs.reduce((a, b) => a + b, 0) / runs.length).toFixed(2) : 0;
    let skin = 0; for (let j = 0; j < d.length; j += 4) { if (d[j + 3] < 128) continue; const r = d[j], g = d[j + 1], b = d[j + 2]; if (r > 150 && r > g && g > b && r - b > 70 && g - b > 15 && (g - b) / (r - b) > 0.25) skin++; }
    rep[n] = { line_px_median: med, line_px_mean: mean, samples: runs.length, p10: +runs[Math.floor(runs.length * 0.1)].toFixed(2), p90: +runs[Math.floor(runs.length * 0.9)].toFixed(2), skin_px: skin }; }
  // 치마가 티 밑으로: 허리띠 가운데 칸(x 430~594)에서 (티 아래 가장자리 − 치마 위 가장자리) 최솟값 · 티 밑단과 치마 사이에 몸이 보이는 틈 열 수
  for (const pre of ['', 'back_']) { const t = await load(pre + 'tee_orig'), s = await load(pre + 'skirt_orig'); let mn = 1e9, mnx = -1, gap = 0; for (let x = 0; x < t.W; x++) { let tb = -1, st = -1; for (let y = 760; y >= 640; y--) if (t.d[(y * t.W + x) * 4 + 3] >= 128) { tb = y; break; } for (let y = 640; y < 900; y++) if (s.d[(y * s.W + x) * 4 + 3] >= 128) { st = y; break; } if (tb < 0 || st < 0) continue; if (st > tb + 1) gap++; if (x >= 430 && x <= 594 && tb - st < mn) { mn = tb - st; mnx = x; } } rep[pre + 'skirt_under_tee'] = { min_px_center: mn, at_x: mnx, gap_columns: gap }; }
  console.log(JSON.stringify(rep, null, 1)); require('fs').writeFileSync(path.join(D, 'qa-report.json'), JSON.stringify(rep, null, 1)); })();
