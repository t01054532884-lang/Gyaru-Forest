// 왼쪽 반(보는 사람 기준)을 오른쪽으로 뒤집어 좌우 대칭 — node trace1.cjs → ../trace/head_sym.png
const sharp = require('sharp'), path = require('path');
const T = path.resolve(__dirname, '../trace'), AX = 511, K = process.argv[2] || 'head';
(async () => {
  const { data, info } = await sharp(path.join(T, K + '_raw.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, out = Buffer.alloc(data.length);
  const off = K === 'body' ? require('./seglib.cjs').bodyOff : () => 0; // 몸은 줄마다 가운데 선을 511 로 옮김
  const px = (x, y, c) => (x < 0 || x >= W) ? 0 : data[(y * W + x) * 4 + c];
  for (let y = 0; y < H; y++) { const o = off(y); for (let x = 0; x < W; x++) {
    const t = Math.min(1, Math.max(0, (x - (AX - 3)) / 6)); // 가운데 6px 섞기
    for (let c = 0; c < 4; c++) out[(y * W + x) * 4 + c] = Math.round(px(x + o, y, c) * (1 - t) + px(2 * AX - x + o, y, c) * t);
  } }
  await sharp(out, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(T, K + '_sym.png'));
})();
