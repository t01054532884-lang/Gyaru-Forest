// 가방 미리보기(12/24): node bagprev.cjs id,id … out.png [x0,y0,w,h] [scale] — under_ → 몸 → 앞 순서(게임 제안 쌓기), 뒤는 back_under_ → 뒤 몸 → back_
const sharp = require('sharp'), path = require('path'), fs = require('fs'); const D = path.join(__dirname, 'doll'), R = path.join(__dirname, '../..');
const W = 1024;
(async () => { const ids = process.argv[2].split(','), out = process.argv[3], box = (process.argv[4] || '130,440,420,580').split(',').map(Number), sc = +(process.argv[5] || 1);
  const cells = []; for (const id of ids) for (const back of [false, true]) { const L = []; const f = (n) => path.join(D, n + '_orig.png'); const cut = async (p) => fs.existsSync(p) ? (await sharp(p).metadata()).height === 1686 ? sharp(p).extract({ left: 0, top: 150, width: W, height: 1536 }).png().toBuffer() : sharp(p).png().toBuffer() : null;
      const bx = back ? [W - box[0] - box[2], box[1], box[2], box[3]] : box;
      const u = await cut(f((back ? 'back_under_' : 'under_') + id)), b = back ? path.join(R, 'face/doll2/back_body_orig.png') : path.join(R, 'bun/doll/body_orig.png'), fr = await cut(f((back ? 'back_' : '') + id));
      const comp = [u, await sharp(b).png().toBuffer(), fr].filter(Boolean).map((input) => ({ input }));
      const im = await sharp({ create: { width: W, height: 1536, channels: 4, background: '#f6f2f6' } }).composite(comp).png().toBuffer();
      cells.push(await sharp(im).extract({ left: bx[0], top: bx[1], width: bx[2], height: bx[3] }).resize(Math.round(bx[2] * sc), Math.round(bx[3] * sc)).png().toBuffer()); }
  const cw = Math.round(box[2] * sc), ch = Math.round(box[3] * sc); await sharp({ create: { width: cells.length * (cw + 4), height: ch, channels: 3, background: '#fff' } }).composite(cells.map((input, i) => ({ input, left: i * (cw + 4), top: 0 }))).png().toFile(out); console.log(out); })();
