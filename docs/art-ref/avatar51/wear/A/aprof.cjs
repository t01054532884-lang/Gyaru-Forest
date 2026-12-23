// 알파만 줄별 칸 — node aprof.cjs <png> x0 y0 x1 y1 step
const sharp = require('sharp');
(async () => { const [f, x0, y0, x1, y1, st] = process.argv.slice(2); const { data: b, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const W = info.width;
  for (let y = +y0; y <= +y1; y += +st) { let segs = [], s = -1; for (let x = +x0; x <= +x1 + 1; x++) { const o = x <= +x1 && b[(y * W + x) * 4 + 3] >= 128; if (o && s < 0) s = x; if (!o && s >= 0) { if (x - s > 2) segs.push(s + '-' + (x - 1)); s = -1; } } console.log(y, segs.join(' ')); } })();
