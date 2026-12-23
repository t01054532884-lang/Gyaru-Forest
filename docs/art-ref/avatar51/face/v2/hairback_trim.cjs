// hair_back 정리: 기본 얼굴에서는 가려지는데 다른 얼굴형(slim · heart 등)에서 드러나는 점을 지움 → 5종 모두에서 안 보이게. 기본 얼굴에서 보이는 뒷머리는 그대로
// 원본은 hair_back_src_orig.png 로 한 번 보관(다시 돌려도 겹쳐 깎이지 않음)
const path = require('path'), fs = require('fs'); const sharp = require('sharp'); const { order } = require('./compose2.cjs');
const D2 = path.join(__dirname, '../doll2'), W = 1024, H = 1536, N = W * H;
(async () => {
  const src = path.join(D2, 'hair_back_src_orig.png'); if (!fs.existsSync(src)) fs.copyFileSync(path.join(D2, 'hair_back_orig.png'), src); const hb = await sharp(src).ensureAlpha().raw().toBuffer();
  const cover = async (shape) => { const c = new Float32Array(N); let past = false; for (const [d, n] of order({ shape })) { if (n === 'hair_back') { past = true; continue; } if (!past) continue; const f = path.join(d, n + '_orig.png'); if (!fs.existsSync(f)) continue; const b = await sharp(f).ensureAlpha().raw().toBuffer(); for (let j = 0; j < N; j++) { const a = b[j * 4 + 3] / 255; if (a) c[j] = 1 - (1 - c[j]) * (1 - a); } } return c; };
  const cd = await cover('default'); const rm = new Float32Array(N);
  for (const sh of ['slim', 'heart', 'square', 'baby']) { const cs = await cover(sh); for (let j = 0; j < N; j++) { const extra = Math.max(0, cd[j] - cs[j]); if (extra > rm[j]) rm[j] = extra; } }
  let n = 0; for (let j = 0; j < N; j++) { if (!hb[j * 4 + 3] || rm[j] < 0.05) continue; const a0 = hb[j * 4 + 3], a1 = Math.round(a0 * (1 - Math.min(1, rm[j] * 1.5))); if (a0 - a1 > 8) n++; hb[j * 4 + 3] = a1; }
  await sharp(hb, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D2, 'hair_back_orig.png')); console.log('hair_back px trimmed', n);
})();
