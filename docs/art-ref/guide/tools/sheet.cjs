// 길 안내 시트: 분홍 보도 · 검은 도로 · 흰 횡단보도 위에 48·72·110px (화살표 + 핀)
const sharp = require('sharp'), path = require('path'), P = path.resolve(__dirname, '../../../../public');
(async () => {
  const bgs = [['분홍 보도', 'city/city-sidewalk.webp'], ['검은 도로', 'city/city-asphalt.webp'], ['흰 횡단보도', 'city/city-crosswalk.webp']];
  const W = 560, H = 190, rows = [];
  for (const [i, [name, f]] of bgs.entries()) {
    const t = await sharp(path.join(P, f)).resize(f.includes('crosswalk') ? 380 : 190, 190).png().toBuffer();
    const tiles = []; for (let x = 0; x < W; x += f.includes('crosswalk') ? 380 : 190) tiles.push({ input: t, left: x, top: 0 });
    const items = []; let x = 16;
    for (const n of ['guide-arrow', 'guide-pin']) for (const s of [48, 72, 110]) { const b = await sharp(path.join(P, `ui/${n}.webp`)).resize(s).png().toBuffer(); items.push({ input: b, left: x, top: Math.round(H / 2 - s / 2) }); x += s + 10; }
    const lab = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="26"><rect width="110" height="24" rx="6" fill="#000" opacity=".55"/><text x="8" y="17" font-family="Malgun Gothic" font-size="14" font-weight="bold" fill="#fff">${name}</text></svg>`);
    rows.push({ input: await sharp({ create: { width: W, height: H, channels: 4, background: '#888' } }).composite([...tiles, ...items, { input: lab, left: 4, top: 4 }]).png().toBuffer(), left: 0, top: i * (H + 6) });
  }
  await sharp({ create: { width: W, height: 3 * H + 12, channels: 4, background: '#fff' } }).composite(rows).png().toFile(process.argv[2]); console.log('ok');
})();
