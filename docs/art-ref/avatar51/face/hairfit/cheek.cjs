// 볼 옆 3배 확대 시트(12/24 검수용) — node cheek.cjs <style,...> [out.png] → 줄 = 머리, 칸 = 왼쪽 볼(x 250~400) · 오른쪽 볼(x 620~775), y 180~440, 3배(최근접)
//   맞춘 판(face/hairfit/doll2)과 원본(face/doll2)을 나란히: [원본 왼 | 맞춤 왼 | 맞춤 오 | 원본 오]
const fs = require('fs'), path = require('path'), sharp = require('sharp'); const { head } = require('../../wear/B/head.cjs');
const HD = path.join(__dirname, 'doll2'); const Z = 3, Y0 = 180, Y1 = 440, BOX = [[250, 400], [620, 775]];
(async () => { const ids = process.argv[2].split(','), out = process.argv[3] || path.join(__dirname, '../../sheets/hairfit-cheek3x.png'); const cells = []; let r = 0; const ch = (Y1 - Y0) * Z;
  for (const id of ids) { const st = id === 'bun' ? '' : id; const fit = await head(st, { hairDir: HD }), org = await head(st, {}); let x = 130;
    for (const [b, [x0, x1]] of [[org, BOX[0]], [fit, BOX[0]], [fit, BOX[1]], [org, BOX[1]]]) { const w = (x1 - x0) * Z; cells.push({ input: await sharp(b, { raw: { width: 1024, height: 1536, channels: 4 } }).extract({ left: x0, top: Y0, width: x1 - x0, height: Y1 - Y0 }).flatten({ background: '#ffffff' }).resize(w, ch, { kernel: 'nearest' }).png().toBuffer(), left: x, top: 30 + r * (ch + 6) }); x += w + 6; }
    cells.push({ input: Buffer.from(`<svg width="130" height="${ch}"><text x="4" y="${ch / 2}" font-size="20" font-family="sans-serif">${id}</text></svg>`), left: 0, top: 30 + r * (ch + 6) }); r++; }
  const Wd = 130 + (150 + 150 + 155 + 155) * Z + 24; cells.push({ input: Buffer.from(`<svg width="${Wd}" height="28">${['원본 왼쪽', '맞춤 왼쪽', '맞춤 오른쪽', '원본 오른쪽'].map((t, i) => `<text x="${130 + [0, 456, 912, 1383][i]}" y="20" font-size="18" font-family="sans-serif">${t}</text>`).join('')}</svg>`), left: 0, top: 0 });
  await sharp({ create: { width: Wd, height: 30 + r * (ch + 6), channels: 3, background: '#ddd' } }).composite(cells).png().toFile(out); console.log(out); })();
