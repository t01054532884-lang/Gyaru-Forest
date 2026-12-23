// 6) 겹쳐 재기 (node 판) — 원본(frame.png)과 다시 쌓은 그림(compose.png)을 같은 좌표에서 비교 → ../work/measure.json · diff.png
// 잼: 실루엣 겹침(IoU) · 가장 많이 벗어난 곳(키 대비 %) · 부위별 외곽선 굵기(가로로 잰 어두운 줄 폭의 가운데값) · 색 차이
// 각도 · 관절점은 3팀 synchro.js (브라우저) 로 같이 잼 — README 참고
const path = require('path'), fs = require('fs'); const L = require('./lib.cjs'); const sharp = L.sharp;
const ROOT = path.resolve(__dirname, '..'), W = 1024, H = 1536, N = W * H;
const BANDS = { 머리: [0, 460], '몸 · 팔': [460, 880], 다리: [880, 1335], 신발: [1335, 1536] };
function dist(src) { const d = new Float32Array(N).fill(1e6), R2 = Math.SQRT2; for (let i = 0; i < N; i++) if (src[i]) d[i] = 0;
  for (let y = 1; y < H; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (d[i]) d[i] = Math.min(d[i], d[i - 1] + 1, d[i - W] + 1, d[i - W - 1] + R2, d[i - W + 1] + R2); }
  for (let y = H - 2; y >= 0; y--) for (let x = W - 2; x >= 1; x--) { const i = y * W + x; if (d[i]) d[i] = Math.min(d[i], d[i + 1] + 1, d[i + W] + 1, d[i + W + 1] + R2, d[i + W - 1] + R2); } return d; }
const edge = (m) => { const e = new Uint8Array(N); for (let j = W; j < N - W; j++) if (m[j] && (!m[j - 1] || !m[j + 1] || !m[j - W] || !m[j + W])) e[j] = 1; return e; };
function lineWidths(p, m) { const o = {}; for (const [k, [y0, y1]] of Object.entries(BANDS)) { const runs = [];
    for (let y = y0; y < y1; y++) { let r = 0; for (let x = 0; x < W; x++) { const j = y * W + x; const dark = m[j] && Math.max(p[j * 4], p[j * 4 + 1], p[j * 4 + 2]) < 95 && p[j * 4 + 3] > 128; if (dark) r++; else { if (r >= 2 && r <= 14) runs.push(r); r = 0; } } }
    runs.sort((a, b) => a - b); o[k] = runs.length ? runs[runs.length >> 1] : 0; } return o; }
(async () => {
  const a = await sharp(process.argv[2] || path.join(ROOT, 'work/clean.png')).ensureAlpha().raw().toBuffer();
  const b = await sharp(process.argv[3] || path.join(ROOT, 'work/compose.png')).ensureAlpha().raw().toBuffer();
  const ma = new Uint8Array(N), mb = new Uint8Array(N); for (let j = 0; j < N; j++) { ma[j] = a[j * 4 + 3] >= 128 ? 1 : 0; mb[j] = b[j * 4 + 3] >= 128 ? 1 : 0; }
  let I = 0, U = 0; for (let j = 0; j < N; j++) { if (ma[j] && mb[j]) I++; if (ma[j] || mb[j]) U++; }
  const ba = L.bbox(ma, W, H), hgt = ba.y1 - ba.y0 + 1;
  const ea = edge(ma), eb = edge(mb), da = dist(ea), db = dist(eb); let dev = 0, at = null;
  for (let j = 0; j < N; j++) { if (eb[j] && da[j] > dev) { dev = da[j]; at = [j % W, (j / W) | 0]; } if (ea[j] && db[j] > dev) { dev = db[j]; at = [j % W, (j / W) | 0]; } }
  // 색 차이 지도: 회색 = 같음, 빨강 = 원본에만, 파랑 = 다시 쌓은 것에만, 주황 = 색이 24 넘게 다름
  const map = Buffer.alloc(N * 4); let cd = 0, cn = 0, c24 = 0;
  for (let j = 0; j < N; j++) { const o = j * 4; if (ma[j] && !mb[j]) { map[o] = 230; map[o + 1] = 30; map[o + 2] = 40; map[o + 3] = 255; continue; } if (mb[j] && !ma[j]) { map[o] = 30; map[o + 1] = 90; map[o + 2] = 230; map[o + 3] = 255; continue; } if (!ma[j]) continue;
    let d = 0; for (let c = 0; c < 3; c++) d += Math.abs(a[o + c] - b[o + c]); d /= 3; cd += d; cn++; if (d > 24) { c24++; map[o] = 255; map[o + 1] = 150; map[o + 2] = 0; } else { const g = 225 - Math.round(d * 3); map[o] = map[o + 1] = map[o + 2] = g; } map[o + 3] = 255; }
  await L.save(path.join(ROOT, 'work/diff.png'), map, W, H);
  const r = { iou: +(100 * I / U).toFixed(2), maxDevPx: +dev.toFixed(1), maxDevPct: +(100 * dev / hgt).toFixed(2), maxDevAt: at, height: hgt, line: { 원본: lineWidths(a, ma), 제작: lineWidths(b, mb) }, color: { meanAbs: +(cd / cn).toFixed(2), over24Pct: +(100 * c24 / cn).toFixed(2) } };
  fs.writeFileSync(path.join(ROOT, 'work/measure.json'), JSON.stringify(r, null, 1)); console.log(JSON.stringify(r));
})();
