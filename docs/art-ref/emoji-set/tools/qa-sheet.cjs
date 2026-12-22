// 검수 시트: 16·20·32px(줄임) + 원본, 밝은 배경 / 핫핑크 버튼 배경  — node qa-sheet.cjs <out.png> <title> <file...>
const sharp = require('sharp'), path = require('path');
const [OUT, TITLE, ...FILES] = process.argv.slice(2);
(async () => {
  const sizes = [16, 20, 32], big = FILES.length > 12 ? 64 : 96, colW = 200, rowH = big + 54, top = 44;
  const W = 150 + colW * 2, H = top + FILES.length * rowH + 10, c = [];
  const txt = (t, x, y, s = 13, col = '#333', b = 'normal') => ({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${Math.min(W - x - 2, Math.max(10, t.length * s))}" height="${s + 8}"><text x="0" y="${s}" font-family="Malgun Gothic" font-size="${s}" font-weight="${b}" fill="${col}">${t.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text></svg>`), left: x, top: y });
  c.push(txt(TITLE, 8, 8, 18, '#222', 'bold'), txt('밝은 배경', 160, 28, 12, '#666'), txt('핫핑크 버튼', 160 + colW, 28, 12, '#666'));
  let y = top;
  for (const f of FILES) {
    c.push(txt(path.basename(f).replace(/\.webp$/, ''), 8, y + big / 2, 13, '#c0136a', 'bold'));
    for (let k = 0; k < 2; k++) {
      const x0 = 150 + k * colW;
      c.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${colW - 10}" height="${rowH - 8}"><rect width="${colW - 10}" height="${rowH - 8}" rx="${k ? 22 : 8}" fill="${k ? '#ff2d8a' : '#fff6fa'}" stroke="${k ? '#c4126a' : '#f0d4e2'}" stroke-width="2"/></svg>`), left: x0, top: y });
      let x = x0 + 10;
      for (const s of sizes) { c.push({ input: await sharp(f).resize(s, s, { kernel: 'lanczos3' }).png().toBuffer(), left: x, top: y + 10 + (32 - s) }); x += s + 10; }
      c.push({ input: await sharp(f).resize(big, big).png().toBuffer(), left: x0 + (colW - 10 - big) / 2 | 0, top: y + 46 });
    }
    y += rowH;
  }
  await sharp({ create: { width: W, height: H, channels: 4, background: '#ffffff' } }).composite(c).png().toFile(OUT); console.log('ok', OUT);
})();
