// 초록(#00ff00) 배경 → 투명 + 초록 번짐 빼기 → 둘레 잘라 정사각 256 (세트 C 상점 카드, 12/18)
// 사용: node chroma-icon.cjs <원본.png> <투명 png> <게임 webp> [크기=256]
const sharp = require('sharp');
const [src, outPng, outWebp, S = 256] = process.argv.slice(2);
(async () => {
  const { data: d, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  for (let p = 0; p < W * H; p++) {
    const i = p * 4, r = d[i], g = d[i + 1], b = d[i + 2];
    const k = g - Math.max(r, b); // 초록 정도
    if (k > 90) d[i + 3] = 0;
    else if (k > 20) { d[i + 3] = Math.round(255 * (1 - (k - 20) / 70)); d[i + 1] = Math.max(r, b); }
  }
  let x0 = W, x1 = -1, y0 = H, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 16) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const side = Math.max(x1 - x0, y1 - y0) + 8, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const L = Math.round(cx - side / 2), T = Math.round(cy - side / 2);
  const full = await sharp(d, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();
  const sq = await sharp({ create: { width: side, height: side, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: full, left: -L, top: -T }]).png().toBuffer().catch(async () => sharp(full).extract({ left: Math.max(0, L), top: Math.max(0, T), width: Math.min(side, W - Math.max(0, L)), height: Math.min(side, H - Math.max(0, T)) }).png().toBuffer());
  await sharp(sq).png().toFile(outPng);
  await sharp(sq).resize(+S, +S, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 92, alphaQuality: 100 }).toFile(outWebp);
  console.log('crop', x0, y0, x1, y1, 'side', side);
})();
