// 가죽 끈 색 따라가게(12/24 관리자: enamel_mini_shoulder · fur_bag 색 바꿔도 끈이 보라로 남음 — sheet face51/bag51-recolor2.png)
//   _metal_orig 안 끈 픽셀(채도 > 40 이거나 밝기 < 80 = 분홍 면 · 외곽선, 또는 채도 > 16 인 붉은 기 = 바늘땀 점)을 metal 에서 빼고, 그 자리를 _orig 로 splitTone → mask(면) · gloss(밝은 점) · fixed(선)에 덮어씀
//   은 고리 · 버클(무채색 밝은 픽셀)은 metal 에 남음.  node strapmask.cjs enamel_mini_shoulder,fur_bag   (앞 · 뒤, pad.cjs 다음)
const sharp = require('sharp'), path = require('path'); const L = require('../C/line.cjs'); const D = path.join(__dirname, 'doll');
const rd = async (f) => { const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { d: data, w: info.width, h: info.height }; };
const sv = (f, d, w, h) => sharp(d, { raw: { width: w, height: h, channels: 4 } }).png().toFile(f);
(async () => { for (const id of process.argv[2].split(',')) for (const p of ['', 'back_']) { const F = (s) => path.join(D, p + id + '_' + s + '.png'); const o = await rd(F('orig')), mt = await rd(F('metal_orig')), mk = await rd(F('mask')), gl = await rd(F('gloss')), fx = await rd(F('fixed')); const { w, h } = o;
    const sel = []; for (let k = 0; k < w * h; k++) { const j = k * 4; if (mt.d[j + 3] < 8) continue; const mx = Math.max(mt.d[j], mt.d[j + 1], mt.d[j + 2]), mn = Math.min(mt.d[j], mt.d[j + 1], mt.d[j + 2]), l = L.lum(mt.d, j); if (mx - mn > 40 || l < 80 || (mx - mn > 16 && mt.d[j] > mt.d[j + 1] && mt.d[j] > mt.d[j + 2])) sel.push(j); }
    const sub = Buffer.alloc(w * h * 4); for (const j of sel) { for (let c = 0; c < 4; c++) sub[j + c] = o.d[j + c] || mt.d[j + c]; if (!o.d[j + 3]) for (let c = 0; c < 4; c++) sub[j + c] = mt.d[j + c]; }
    const { mask, gloss, fixed } = L.splitTone(sub, L.baseColor(o.d));
    for (const j of sel) { mt.d[j + 3] = 0; for (let c = 0; c < 4; c++) { mk.d[j + c] = mask[j + c]; gl.d[j + c] = gloss[j + c]; fx.d[j + c] = fixed[j + c]; } }
    await sv(F('metal_orig'), mt.d, w, h); await sv(F('mask'), mk.d, w, h); await sv(F('gloss'), gl.d, w, h); await sv(F('fixed'), fx.d, w, h); console.log(p + id, 'strap px', sel.length); } })();
