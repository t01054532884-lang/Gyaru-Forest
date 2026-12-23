// 실루엣 줄별 왼 · 오른 끝(피부색 점은 뺌) — node prof.cjs <png> x0 y0 x1 y1 step
const sharp = require('sharp');
(async () => { const [f, x0, y0, x1, y1, st] = process.argv.slice(2); const { data: b, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const W = info.width;
  const ok = (j) => { if (b[j * 4 + 3] < 128) return false; const r = b[j * 4], g = b[j * 4 + 1], bl = b[j * 4 + 2]; const skin = r > 190 && g > 100 && g < 185 && bl < 150 && r - bl > 70; return !skin; };
  for (let y = +y0; y <= +y1; y += +st) { let segs = [], s = -1; for (let x = +x0; x <= +x1 + 1; x++) { const o = x <= +x1 && ok(y * W + x); if (o && s < 0) s = x; if (!o && s >= 0) { if (x - s > 2) segs.push(s + '-' + (x - 1)); s = -1; } } console.log(y, segs.join(' ')); } })();
