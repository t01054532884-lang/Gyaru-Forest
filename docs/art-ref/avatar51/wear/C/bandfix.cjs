// 옆선 밝은 띠 지우기(12/24, 반바지): 선을 넓힐 때 원본 가장자리 밝은 테가 선 바로 안에 띠로 남음 → 2D 로(줄무늬 없이)
//   바깥에서 거리 d 가 선 굵기−1 ~ +6px 이고 둘레(7×7)의 d +6 ~ +10px 천 평균보다 밝기 10 이상 밝은 점 → 그 평균 색. mask · gloss · fixed 다시
//   node bandfix.cjs shorts  (앞 · 뒤, fitC 뒤에)
const sharp = require('sharp'), path = require('path'), fs = require('fs'); const L = require('./line.cjs'); const D = path.join(__dirname, 'doll'); const W = 1024, H = 1536, N = W * H;
const lum = (o, k) => 0.299 * o[k * 4] + 0.587 * o[k * 4 + 1] + 0.114 * o[k * 4 + 2];
(async () => { const rep = JSON.parse(fs.readFileSync(path.join(D, 'fit-report.json'), 'utf8')); for (const id of process.argv[2].split(',')) for (const p of ['', 'back_']) { const nm = p + id, f = path.join(D, nm + '_orig.png'); const o = await sharp(f).ensureAlpha().raw().toBuffer(); const lw = 6.2;
  const d = new Float32Array(N).fill(1e9); for (let k = 0; k < N; k++) if (o[k * 4 + 3] < 128) d[k] = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const k = y * W + x; if (d[k]) d[k] = Math.min(d[k], d[k - 1] + 1, d[k - W] + 1, d[k - W - 1] + 1.4, d[k - W + 1] + 1.4); }
  for (let y = H - 2; y > 0; y--) for (let x = W - 2; x > 0; x--) { const k = y * W + x; if (d[k]) d[k] = Math.min(d[k], d[k + 1] + 1, d[k + W] + 1, d[k + W + 1] + 1.4, d[k + W - 1] + 1.4); }
  const upd = []; for (let y = 4; y < H - 4; y++) for (let x = 4; x < W - 4; x++) { const k = y * W + x; if (!(d[k] > lw - 1 && d[k] <= lw + 6)) continue; let s = [0, 0, 0], n = 0, sl = 0;
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const q = k + dy * W + dx; if (d[q] >= lw + 6 && d[q] <= lw + 11 && o[q * 4 + 3] > 250) { n++; sl += lum(o, q); for (let c = 0; c < 3; c++) s[c] += o[q * 4 + c]; } }
    if (n >= 4 && lum(o, k) > sl / n + 10) upd.push([k, s.map((v) => Math.round(v / n))]); }
  for (const [k, c] of upd) for (let i = 0; i < 3; i++) o[k * 4 + i] = c[i];
  await L.save(f, o); const base = L.baseColor(o); const { mask, gloss, fixed: fx, mid } = L.splitTone(o, base); for (const [s, b] of [['mask', mask], ['gloss', gloss], ['fixed', fx]]) await L.save(path.join(D, nm + '_' + s + '.png'), b); if (rep[nm]) { rep[nm].bandfix = upd.length; rep[nm].mid = mid; } console.log(nm, 'band px', upd.length); }
  fs.writeFileSync(path.join(D, 'fit-report.json'), JSON.stringify(rep, null, 1)); })();
