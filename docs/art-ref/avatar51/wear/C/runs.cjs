// 원본 그림 줄마다 불투명 구간(알파 ≥ 128) — node runs.cjs <그림> x0 x1 y1,y2,...  → 점 짝 잡을 때 가장자리 x 확인용
const sharp = require('sharp'), path = require('path');
(async () => { const [f, x0, x1, ys] = process.argv.slice(2); const { data: d, info } = await sharp(path.join(__dirname, '../../gpt/hf', f)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const W = info.width;
  for (const y of ys.split(',').map(Number)) { const r = []; let st = -1; for (let x = +x0; x <= +x1 + 1; x++) { const o = x <= +x1 && d[(y * W + x) * 4 + 3] >= 128; if (o && st < 0) st = x; if (!o && st >= 0) { r.push(st + '-' + (x - 1)); st = -1; } } console.log(y, r.join(' ')); } })();
