// 티아라 구멍 메우기(12/24): 가는 은 세공 사이 작은 구멍(바깥과 안 이어진 투명 칸, < MAXA px)을 밝은 은색으로 채움 — 게임 크기에서 구멍마다 바깥 선이 굵어져 검게 뭉치지 않게(구멍 둘레 선은 안쪽 선으로 남음)
//   node fillholes.cjs → gpt/hf/<원본>-filled.png
const path = require('path'), sharp = require('sharp'); const HF = path.join(__dirname, '../../gpt/hf'); const MAXA = 9000;
const SILVER = [214, 216, 226], PINK = [242, 158, 186];
const JOBS = [['B9-glasses-tiaras.png', [[184, 944, 1068, 1392], [1416, 984, 2328, 1392]], SILVER], ['B6-santahat-rubytiara-flower.png', [[244, 1084, 1012, 1508]], SILVER], ['B8-pins4.png', [[280, 104, 1124, 756], [1360, 136, 2236, 700]], PINK]]; /* 핀: 똑딱핀 구멍 · 눈꽃 사이 */
(async () => { for (const [f, boxes, FC] of JOBS) { const { data, info } = await sharp(path.join(HF, f)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const W = info.width; let n = 0;
  for (const [x0, y0, x1, y1] of boxes) { const w = x1 - x0 + 1, h = y1 - y0 + 1, seen = new Uint8Array(w * h); const tr = (x, y) => data[((y0 + y) * W + x0 + x) * 4 + 3] < 128;
    for (let s = 0; s < w * h; s++) { if (seen[s] || !tr(s % w, (s / w) | 0)) continue; const st = [s], comp = []; seen[s] = 1; let edge = false; while (st.length) { const q = st.pop(); comp.push(q); const x = q % w, y = (q / w) | 0; if (x === 0 || y === 0 || x === w - 1 || y === h - 1) edge = true; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const r = yy * w + xx; if (!seen[r] && tr(xx, yy)) { seen[r] = 1; st.push(r); } } }
      if (edge || comp.length > MAXA) continue; for (const q of comp) { const j = ((y0 + ((q / w) | 0)) * W + x0 + (q % w)) * 4; data[j] = FC[0]; data[j + 1] = FC[1]; data[j + 2] = FC[2]; data[j + 3] = 255; n++; } } }
  await sharp(data, { raw: { width: W, height: info.height, channels: 4 } }).png().toFile(path.join(HF, f.replace('.png', '-filled.png'))); console.log(f, 'filled', n); } })();
