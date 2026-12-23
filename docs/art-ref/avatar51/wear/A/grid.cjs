// 좌표 격자 그림 — node grid.cjs <png> x0 y0 w h scale step out.png
const sharp = require('sharp');
(async () => { const [f, x0, y0, w, h, sc, st, out] = process.argv.slice(2); const X0 = +x0, Y0 = +y0, Wd = +w, Hd = +h, S = +sc, ST = +st;
  const base = await sharp({ create: { width: 4096, height: 4096, channels: 4, background: '#9ab' } }).composite([{ input: await sharp(f).ensureAlpha().png().toBuffer(), left: 0, top: 0 }]).png().toBuffer();
  const crop = await sharp(base).extract({ left: X0, top: Y0, width: Wd, height: Hd }).resize({ width: Math.round(Wd * S), kernel: S > 1 ? 'nearest' : 'lanczos3' }).png().toBuffer();
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(Wd * S)}" height="${Math.round(Hd * S)}">`;
  for (let x = Math.ceil(X0 / ST) * ST; x < X0 + Wd; x += ST) svg += `<line x1="${(x - X0) * S}" y1="0" x2="${(x - X0) * S}" y2="${Hd * S}" stroke="${x % (ST * 5) ? '#0f0' : '#f00'}" stroke-opacity="0.5" stroke-width="1"/><text x="${(x - X0) * S + 2}" y="12" font-size="11" fill="#000">${x}</text>`;
  for (let y = Math.ceil(Y0 / ST) * ST; y < Y0 + Hd; y += ST) svg += `<line x1="0" y1="${(y - Y0) * S}" x2="${Wd * S}" y2="${(y - Y0) * S}" stroke="${y % (ST * 5) ? '#0f0' : '#f00'}" stroke-opacity="0.5" stroke-width="1"/><text x="2" y="${(y - Y0) * S - 2}" font-size="11" fill="#000">${y}</text>`;
  svg += '</svg>'; await sharp(crop).composite([{ input: Buffer.from(svg) }]).png().toFile(out); })();
