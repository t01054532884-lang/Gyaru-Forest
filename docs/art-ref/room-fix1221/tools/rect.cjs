// 방 그림 펴기(확인용): 바닥·왼벽·뒷벽(오른쪽)을 칸 좌표로 펴서 저장. node rect.cjs <shell.webp> <n> <ox> <outPrefix>
const sharp = require('sharp');
const [f, n, ox, out] = [process.argv[2], +process.argv[3], +process.argv[4], process.argv[5]];
const TW = 100.6, TH = 54.9, RH = 113, OY = 525, P = 64;
(async () => {
  const { data: d, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const W = info.width;
  const smp = (x, y) => { const xi = Math.round(x), yi = Math.round(y); if (xi < 0 || yi < 0 || xi >= W || yi >= info.height) return [0, 0, 0, 0]; const i = (yi * W + xi) * 4; return [d[i], d[i + 1], d[i + 2], d[i + 3]]; };
  const L = [-TW / 2, TH / 2], R = [TW / 2, TH / 2];
  const mk = async (w, h, fn, name) => { const o = Buffer.alloc(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [sx, sy] = fn(x / P, y / P); const c = smp(sx, sy); o.set(c, (y * w + x) * 4); } await sharp(o, { raw: { width: w, height: h, channels: 4 } }).png().toFile(out + name + '.png'); };
  // 바닥: x = a(왼벽 방향), y = b(뒷벽 방향)
  await mk(n * P, n * P, (a, b) => [ox + a * L[0] + b * R[0], OY + a * L[1] + b * R[1]], '-floor');
  // 왼벽: x = a (모서리에서 왼쪽으로), y = 위에서 아래 (h = 4.3 → 0)
  await mk(n * P, Math.round(4.4 * P), (a, y) => [ox + a * L[0], OY + a * L[1] - (4.4 - y) * RH], '-left');
  await mk(n * P, Math.round(4.4 * P), (a, y) => [ox + a * R[0], OY + a * R[1] - (4.4 - y) * RH], '-back');
})();
