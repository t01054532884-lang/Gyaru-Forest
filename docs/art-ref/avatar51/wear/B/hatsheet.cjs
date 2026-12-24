// 모자 × 머리 위 묶음 확인(12/24): node hatsheet.cjs [out] — 비니 · 산타 × bun · updo · high_pony(+ long 기준), 앞 · 뒤, 1686 틀 y −60 ~ 480
const { head } = require('./head.cjs'); const sharp = require('sharp'), path = require('path'), fs = require('fs'); const D = path.join(__dirname, 'doll'), HD = path.join(__dirname, '../../face/hairfit/doll2');
const out = process.argv[2] || path.join(__dirname, '../../sheets/wear-B-hats-updo.png'); const HATS = ['', 'knit_beanie', 'santa_hat', 'leopard_trapper', 'bandana'], ST = ['', 'updo', 'high_pony', 'long'];
(async () => { const c = []; let r = 0; for (const bk of [false, true]) for (const st of ST) { let i = 0; const b = await head(st, { back: bk, hairDir: HD }); const hb = await sharp(b, { raw: { width: 1024, height: 1536, channels: 4 } }).png().toBuffer();
  for (const h of HATS) { const id = h && (bk ? 'back_' + h : h); const fl = h ? [id + '_orig.png', id + '_metal_orig.png'].map((f) => path.join(D, f)).filter((f) => fs.existsSync(f)) : [];
    const im0 = await sharp({ create: { width: 1024, height: 1686, channels: 4, background: '#f6f2f6' } }).composite([{ input: hb, left: 0, top: 150 }, ...fl.map((f) => ({ input: f, left: 0, top: 0 }))]).png().toBuffer();
    c.push({ input: await sharp(im0).extract({ left: 232, top: 90, width: 560, height: 540 }).resize(280, 270).png().toBuffer(), left: i * 284, top: r * 274 }); i++; } r++; }
  await sharp({ create: { width: 284 * HATS.length, height: 274 * r, channels: 3, background: '#fff' } }).composite(c).png().toFile(out); console.log(out); })();
