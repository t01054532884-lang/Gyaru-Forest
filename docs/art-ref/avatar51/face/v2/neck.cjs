// 목: 얼굴형마다 턱이 달라 01-a 몸의 목(460 부터) 위로 틈이 생김 → 목을 위로(V.top 까지) 늘린 neck 레이어(맨얼굴 밑). 옆선은 01-a 목 옆선 굵기 그대로 이어 그림
const path = require('path'); const { sharp, W, H, N } = require('../tools/flib.cjs'); const { LN, save, CF } = require('./build.cjs');
(async () => { const V = CF.v2Neck, b = await sharp(path.resolve(__dirname, '../../bun/doll/body_orig.png')).ensureAlpha().raw().toBuffer(); const o = Buffer.alloc(N * 4); const y0 = V.from;
  const row = []; for (let x = 0; x < W; x++) if (b[(y0 * W + x) * 4 + 3] > 128 && x > 430 && x < 600) row.push(x); const l = row[0], r = row[row.length - 1];
  for (let y = V.top; y < y0; y++) for (let x = l; x <= r; x++) { const j = (y * W + x) * 4, s = (y0 * W + x) * 4; for (let c = 0; c < 4; c++) o[j + c] = b[s + c]; const t = (y0 - y) / (y0 - V.top); for (let c = 0; c < 3; c++) o[j + c] = Math.round(o[j + c] * (1 - V.shade * (1 - t))); }
  await save('neck', o); console.log('neck', l, r); })();
