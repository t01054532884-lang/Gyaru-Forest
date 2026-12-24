// 벨트 끝을 옆 외곽선까지(12/24 관리자: knit_onepiece 벨트 양 끝이 옆선 전에 울퉁불퉁 끊겨 분홍 면이 보임, 앞 · 뒤 네 곳)
//   벨트 칸(무채색, 채도 < 30 · 밝기 < 215)의 위 · 아래 끝을 XS 와 XS±8 두 칸에서 재어 기울기를 내고, XS 부터 바깥으로 옆 외곽선(자주 진한 선) 전까지
//   같은 기울기로 XS 칸 벨트 줄을 베낌 → mask · gloss · fixed 다시, 다음 trimsplit knit_onepiece(print 층)
//   node beltend.cjs knit_onepiece
const sharp = require('sharp'), path = require('path'); const L = require('./line.cjs'); const D = path.join(__dirname, 'doll'); const W = 1024;
const lum = (b, k) => 0.3 * b[k] + 0.59 * b[k + 1] + 0.11 * b[k + 2]; const sat = (b, k) => Math.max(b[k], b[k + 1], b[k + 2]) - Math.min(b[k], b[k + 1], b[k + 2]); const I = (x, y) => (y * W + x) * 4;
const SIDES = { knit_onepiece: [[466, -1], [554, 1]] };
(async () => { for (const id of process.argv[2].split(',')) for (const p of ['', 'back_']) { const f = path.join(D, p + id + '_orig.png'); const b = await sharp(f).ensureAlpha().raw().toBuffer(); const src = Buffer.from(b); const log = [];
    const ext = (x) => { const isB = (y) => { const k = I(x, y); return src[k + 3] > 200 && sat(src, k) < 30 && lum(src, k) < 215; }; let y = 640; while (y < 700 && !isB(y)) y++; if (y >= 700) return null; const t = y; while (y < 700 && isB(y)) y++; return [t, y - 1]; };
    for (const [xs, dir] of SIDES[id]) { const a = ext(xs), c = ext(xs - dir * 8); if (!a || !c) { log.push('no belt ' + xs); continue; } const sl = ((a[0] - c[0]) + (a[1] - c[1])) / 2 / 8; let n = 0;
      for (let x = xs + dir; Math.abs(x - xs) < 50; x += dir) { const dy = sl * Math.abs(x - xs), t = Math.round(a[0] + dy), bt = Math.round(a[1] + dy); let hit = 0; for (let y = t; y <= bt; y++) { const k = I(x, y); if (src[k + 3] < 128 || (lum(src, k) < 80 && sat(src, k) >= 30)) hit++; } if (hit > (bt - t + 1) * 0.25) break; for (let y = t; y <= bt; y++) { const k = I(x, y); if (src[k + 3] < 128 || (lum(src, k) < 80 && sat(src, k) >= 30 && src[k] > src[k + 2])) continue; const s = I(xs, y - Math.round(dy)); for (let j = 0; j < 4; j++) b[k + j] = src[s + j]; n++; } } log.push(xs + ':' + n + ' sl' + sl.toFixed(2)); }
    await L.save(f, b); const { mask, gloss, fixed } = L.splitTone(b, L.baseColor(b)); for (const [s, o] of [['mask', mask], ['gloss', gloss], ['fixed', fixed]]) await L.save(path.join(D, p + id + '_' + s + '.png'), o); console.log(p + id, log.join(' ')); } })();
