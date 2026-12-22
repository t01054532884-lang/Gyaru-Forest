// 🕶 머리 위 선글라스 — 기존 acc-sunglasses 그림의 렌즈만 핑크로 (새 그림 없음, 50번 4-3)
// node sunglasses-pink.cjs <dollDir> <outDir>  → acc-sunglasses_pink_{fixed,back_fixed,mask,back_mask,skin}.png
const sharp = require('sharp'), path = require('path'), fs = require('fs');
const [DOLL, OUT] = process.argv.slice(2), W = 1024, H = 1536;
const lum = (d, i) => 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
async function recolor(file, seeds) {
  const { data: d } = await sharp(path.join(DOLL, file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const lens = new Uint8Array(W * H), q = [];
  const ok = (p) => { const i = p * 4; return d[i + 3] > 200 && (lum(d, i) > 30 || d[i + 2] - d[i] > 24); };
  for (const [x, y] of seeds) { const p = y * W + x; if (ok(p)) { lens[p] = 1; q.push(p); } else console.warn('seed not lens', file, x, y, [...d.slice(p * 4, p * 4 + 4)]); }
  while (q.length) { const p = q.pop(), x = p % W; for (const n of [p - 1, p + 1, p - W, p + W]) { if (n < 0 || n >= W * H || lens[n] || Math.abs((n % W) - x) > 1) continue; if (ok(n)) { lens[n] = 1; q.push(n); } } }
  let cnt = 0;
  for (let p = 0; p < W * H; p++) if (lens[p]) { cnt++; const i = p * 4, L = lum(d, i) / 255; // 어두운 렌즈 → 진한 핑크, 밝은 반사 → 연핑크·흰색
    const t = Math.min(1, Math.max(0, (L - 0.12) / 0.8)), a = [176, 24, 95], b = [255, 222, 238];
    const k = Math.pow(t, 0.8); for (let c = 0; c < 3; c++) d[i + c] = Math.round(a[c] + (b[c] - a[c]) * k); }
  // 렌즈 가장자리 1px 섞임 (검정 테 → 핑크 경계 부드럽게)
  console.log(file, 'lens px', cnt);
  return sharp(d, { raw: { width: W, height: H, channels: 4 } }).png();
}
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  await (await recolor('acc-sunglasses_fixed.png', [[470, 310], [553, 310]])).toFile(path.join(OUT, 'acc-sunglasses_pink_fixed.png'));
  await (await recolor('acc-sunglasses_back_fixed.png', [[465, 290], [558, 290], [480, 300], [543, 300]])).toFile(path.join(OUT, 'acc-sunglasses_pink_back_fixed.png'));
  for (const k of ['mask', 'back_mask', 'skin']) fs.copyFileSync(path.join(DOLL, `acc-sunglasses_${k}.png`), path.join(OUT, `acc-sunglasses_pink_${k}.png`));
})();
