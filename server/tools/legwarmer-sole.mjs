// 🥾 나나 레그워머: 갈색 통굽(fixed 의 갈색, 발 쪽)을 mask2(밝기 회색)로 옮김 → paperdoll color2 로 색 바꾸기 (기본 #8a5533)
//   NODE_PATH=server/node_modules node server/tools/legwarmer-sole.mjs   (basic-wear-20.sh 가 부름)
//   GPT 20번 그림은 털만 무채색이라 split-mask(무채색 덩어리 나누기)로는 통굽이 안 잡힘
import sharp from 'sharp';
const n = 'public/doll/shoes-nana-legwarmer';
const f = await sharp(`${n}_fixed.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = f.info.width, H = f.info.height, d = f.data;
const m2 = Buffer.alloc(W * H * 4), vs = [], pick = [];
for (let p = 0; p < W * H; p++) {
  const j = p * 4;
  if (d[j + 3] < 8) continue;
  const r = d[j], g = d[j + 1], b = d[j + 2];
  if (Math.max(r, g, b) >= 95 && r > g && g >= b - 4 && r - b > 25 && ((p / W) | 0) > 1250) { pick.push(p); vs.push(Math.max(r, g, b)); }
}
vs.sort((a, b) => a - b);
const ref = vs[Math.floor(vs.length * 0.92)] || 255;
for (const p of pick) { const j = p * 4, v = Math.round(255 * Math.min(1, Math.max(d[j], d[j + 1], d[j + 2]) / ref)); m2[j] = m2[j + 1] = m2[j + 2] = v; m2[j + 3] = d[j + 3]; d[j + 3] = 0; }
await sharp(m2, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(`${n}_mask2.png`);
await sharp(d, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(`${n}_fixed.png`);
console.log('통굽 → mask2', pick.length, 'px, 밝기 기준', ref);
