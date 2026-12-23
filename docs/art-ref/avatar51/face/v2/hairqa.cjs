// 새 머리 층 검사(숫자) → hairqa-report.json
//   line: 옆 가장자리(수직에 가까운 곳)에서 바깥 선 굵기(밝기 < 01-a 머리색 밝기 × 0.45, 알파 가중, 기울기 보정) 중앙값 · 평균
//   peek: 얼굴형마다 귀 · 볼 바깥 칸(x < 380 · x > 644)에서 얼굴 구멍(눈 줄 가운데에서 이어진 투명 칸) 밖인데 머리에 안 가려진 맨얼굴 점(귀 · 볼이 가닥 사이로 보이는 것) — y 150~460
//   node hairqa.cjs [ids]
const path = require('path'), fs = require('fs'), sharp = require('sharp');
const D2 = path.join(__dirname, '../doll2'), W = 1024, H = 1536;
const ids = (process.argv[2] || 'hime,high_pony,side_wave,two_side_up,wolf,mori_curl').split(',');
const ref = JSON.parse(fs.readFileSync(path.join(__dirname, '../config.json'), 'utf8')).hf0.hairRef, LL = (0.299 * ref[0] + 0.587 * ref[1] + 0.114 * ref[2]) * 0.45;
const load = async (f) => (await sharp(f).ensureAlpha().raw().toBuffer());
const lum = (d, j) => 0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2];
const FR = JSON.parse(fs.readFileSync(path.join(__dirname, 'hairfit-report.json'), 'utf8')); let LLx = LL;
function lineW(d) { const LL = LLx; const eL = new Int32Array(H).fill(-1), eR = new Int32Array(H).fill(-1); for (let y = 0; y < H; y++) { for (let x = 1; x < W; x++) if (d[(y * W + x) * 4 + 3] >= 128 && d[(y * W + x - 1) * 4 + 3] < 128) { eL[y] = x; break; } for (let x = W - 2; x >= 0; x--) if (d[(y * W + x) * 4 + 3] >= 128 && d[(y * W + x + 1) * 4 + 3] < 128) { eR[y] = x; break; } }
  const runs = []; for (let y = 2; y < H - 2; y++) for (const [E, dir] of [[eL, 1], [eR, -1]]) { const x0 = E[y]; if (x0 < 0 || E[y - 2] < 0 || E[y + 2] < 0 || Math.abs(E[y - 2] - x0) > 1 || Math.abs(E[y + 2] - x0) > 1) continue; let x = x0, rf = 0; while (x > 0 && x < W && d[(y * W + x) * 4 + 3] > 0 && (lum(d, (y * W + x) * 4) < LL || d[(y * W + x) * 4 + 3] < 250)) { rf += d[(y * W + x) * 4 + 3] / 255; x += dir; } const sl = (E[y + 2] - E[y - 2]) / 4, r = rf / Math.sqrt(1 + sl * sl); if (r > 0 && r < 20) runs.push(r); }
  runs.sort((a, b) => a - b); return { median: +runs[runs.length >> 1].toFixed(2), mean: +(runs.reduce((a, b) => a + b, 0) / runs.length).toFixed(2), samples: runs.length }; }
(async () => { const shapes = fs.readdirSync(D2).filter((n) => /^face_base_[a-z]+_orig\.png$/.test(n)).map((n) => n.replace(/^face_base_|_orig\.png$/g, '')); const faces = {}; for (const s of shapes) faces[s] = await load(path.join(D2, `face_base_${s}_orig.png`));
  const rep = {}; for (const id of ids) { const f = await load(path.join(D2, `hair_front_${id}_orig.png`)), b = await load(path.join(D2, `back_hair_${id}_orig.png`)); LLx = (Object.values(FR).find((v) => v.id === id) || {}).line_lum || LL; const r = { line_front: lineW(f), line_back: lineW(b), peek: {} };
    const hole = new Uint8Array(W * H); for (let y = 150; y <= 460; y++) { let l = 512, rr = 512; if (f[(y * W + 512) * 4 + 3] >= 128) continue; while (l > 0 && f[(y * W + l - 1) * 4 + 3] < 128) l--; while (rr < W - 1 && f[(y * W + rr + 1) * 4 + 3] < 128) rr++; for (let x = l; x <= rr; x++) hole[y * W + x] = 1; }
    for (const s of shapes) { const fc = faces[s]; let n = 0; for (let y = 150; y <= 460; y++) for (let x = 0; x < W; x++) { const j = y * W + x; if (fc[j * 4 + 3] >= 128 && f[j * 4 + 3] < 128 && !hole[j] && (x < 380 || x > 644)) n++; } r.peek[s] = n; } rep[id] = r; console.log(id, JSON.stringify(r)); }
  fs.writeFileSync(path.join(__dirname, 'hairqa-report.json'), JSON.stringify(rep, null, 1)); })();
