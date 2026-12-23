// 기본 이마 그늘(doll2/hair_shade_orig.png)을 반투명 어두운 자두색으로(12/24 관리자 · 제작자: 어두운 피부에서 얼룩)
//   모양 그대로, 색 (196,96,92) → (58,14,26), 알파 × K: 밝은 피부(밝기 177)에서 어두워지는 정도가 전과 같게 — hf0.cjs · hairfit.cjs 와 같은 식
//   node shadedark.cjs [파일] (이미 어두운 색이면 건너뜀)
const path = require('path'), sharp = require('sharp');
const F = process.argv[2] || path.join(__dirname, '../doll2/hair_shade_orig.png');
const SD = [58, 14, 26], L = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
(async () => { const { data: d, info } = await sharp(F).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); let n = 0, skip = 0, a0 = 0, a1 = 0;
  for (let j = 0; j < d.length; j += 4) { if (!d[j + 3]) continue; const c = [d[j], d[j + 1], d[j + 2]]; if (L(c) < 60) { skip++; continue; } const K = (177 - L(c)) / (177 - L(SD)); a0 = Math.max(a0, d[j + 3]); d[j] = SD[0]; d[j + 1] = SD[1]; d[j + 2] = SD[2]; d[j + 3] = Math.max(1, Math.round(d[j + 3] * K)); a1 = Math.max(a1, d[j + 3]); n++; }
  await sharp(d, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toFile(F + '.tmp.png'); require('fs').renameSync(F + '.tmp.png', F); console.log(path.basename(F), '바꾼 점', n, '건너뜀', skip, '알파 최대', a0, '→', a1); })();
