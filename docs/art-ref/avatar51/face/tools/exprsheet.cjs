// 표정 5종 확대 시트(앞머리 켬) → ../../sheets/face-expr.png
const path = require('path'), fs = require('fs'); const { sharp, FACE } = require('./flib.cjs'); const { compose } = require('./compose.cjs');
const C = JSON.parse(fs.readFileSync(path.join(FACE, 'config.json'), 'utf8'));
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const txt = (s, size = 24, color = '#3a1830', w = 1200) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${size + 14}"><text x="4" y="${size}" font-family="Malgun Gothic" font-size="${size}" font-weight="bold" fill="${color}">${esc(s)}</text></svg>`);
(async () => { const parts = []; let y = 20; const CROP = { left: 372, top: 250, width: 280, height: 230 }, SC = 2, CW = CROP.width * SC, GAP = 14, W = 20 + 3 * (CW + GAP);
  parts.push({ input: txt('아바타 51 — 표정 5종 (앞머리 켬, 2배 확대)', 30, '#3a1830', W - 40), left: 20, top: y }); y += 46;
  parts.push({ input: txt('05-06-12 시트 얼굴에서 눈 · 눈썹 · 입만 떼어 01-a 눈 · 입 자리에 붙임. 기본 = 01-a. 켜면 눈매 · 눈썹 · 입술 레이어 대신 expr_<이름> 한 장. 윙크는 화면 오른쪽 눈만 감음', 17, '#6a5060', W - 40), left: 20, top: y }); y += 30;
  parts.push({ input: txt('배율: 시트 1.53배(당황 · 심쿵 1.43배) × 0.92 — 그대로면 01-a 눈보다 커 보임. 시트 얼굴은 두 눈 사이가 넓어서 눈은 한쪽씩 01-a 동공 자리로', 17, '#6a5060', W - 40), left: 20, top: y }); y += 40;
  const items = C.expr.cells.map((c) => [c.ko + (c.name === 'default' ? ' (01-a)' : ''), { expr: c.name }]);
  items.push(['웃음 · 하트형 · 금발', { expr: 'laugh', shape: 'heart', colors: { hair: '#f2c46a' } }]);
  for (const [i, [label, o]] of items.entries()) { const r = await compose(null, o); const b = await sharp(r, { raw: { width: 1024, height: 1536, channels: 4 } }).png().toBuffer(); const f = await sharp({ create: { width: 1024, height: 1536, channels: 4, background: '#c9d3dc' } }).composite([{ input: b }]).png().toBuffer();
    const x = 20 + (i % 3) * (CW + GAP), yy = y + Math.floor(i / 3) * (CROP.height * SC + 50); parts.push({ input: await sharp(f).extract(CROP).resize({ width: CW, kernel: 'lanczos3' }).png().toBuffer(), left: x, top: yy }); parts.push({ input: txt(label, 22, '#3a1830', CW), left: x, top: yy + CROP.height * SC + 6 }); }
  y += 2 * (CROP.height * SC + 50);
  const out = path.resolve(FACE, '../sheets/face-expr.png'); await sharp({ create: { width: W, height: y + 10, channels: 4, background: '#fff' } }).composite(parts).png().toFile(out); console.log(out); })();
