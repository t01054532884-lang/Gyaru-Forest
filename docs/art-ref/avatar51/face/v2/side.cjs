// 왼쪽 01-a(bun/work/clean.png), 오른쪽 v2 를 같은 자리 · 같은 배율로 나란히 → 인자: 출력 파일, 옵션 JSON 목록
const path = require('path'); const { sharp } = require('../tools/flib.cjs'); const { compose } = require('./compose2.cjs');
(async () => { const out = process.argv[2], opts = JSON.parse(process.argv[3] || '[{}]'), Z = +(process.argv[4] || 2); const CR = { left: 300, top: 220, width: 424, height: 290 };
  const bg = (b) => sharp({ create: { width: 1024, height: 1536, channels: 4, background: '#c9d3dc' } }).composite([{ input: b }]).png().toBuffer();
  const ref = await sharp(await bg(path.resolve(__dirname, '../../bun/work/clean.png'))).extract(CR).resize({ width: CR.width * Z, kernel: 'lanczos3' }).png().toBuffer(); const parts = []; let y = 0;
  for (const o of opts) { const r = await compose(o); const b = await sharp(r, { raw: { width: 1024, height: 1536, channels: 4 } }).png().toBuffer(); const v = await sharp(await bg(b)).extract(CR).resize({ width: CR.width * Z, kernel: 'lanczos3' }).png().toBuffer(); parts.push({ input: ref, left: 0, top: y }, { input: v, left: CR.width * Z + 10, top: y }); y += CR.height * Z + 10; }
  await sharp({ create: { width: CR.width * Z * 2 + 10, height: y, channels: 4, background: '#fff' } }).composite(parts).png().toFile(out); })();
