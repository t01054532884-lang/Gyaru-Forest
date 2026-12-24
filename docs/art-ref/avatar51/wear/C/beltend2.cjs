// 벨트 끝을 외곽선 밑까지 · 끝 가로 줄무늬 없애기(12/24 5차 관리자: knit_onepiece 벨트 양 끝과 옆 외곽선 사이에 아직 분홍 틈, 끝에 가로 줄무늬)
//   beltend 는 한 열을 베끼고 옆선이 25% 걸리면 멈춰 틈이 남았음 → 줄마다 따로 멈춤: XS 에서 바깥으로, 벨트 줄(기울기 따라)마다 외곽선(진한 자주 · 투명)을 만나면 그 줄만 멈춤.
//   칠하는 색 = XS 안쪽 2 ~ 12 열(기울기 따라 맞춘 줄) 평균 → 한 열 베낄 때 생기던 줄무늬 없음. XS 바깥 4px 는 원래 그림과 섞음 → mask · gloss · fixed 다시, 다음 trimsplit knit_onepiece
//   node beltend2.cjs knit_onepiece,back_knit_onepiece   (beltend · sleeveband · hipcurve 뒤에)
const sharp = require('sharp'), path = require('path'); const L = require('./line.cjs'); const D = path.join(__dirname, 'doll'); const W = 1024;
const lum = (b, k) => 0.3 * b[k] + 0.59 * b[k + 1] + 0.11 * b[k + 2]; const sat = (b, k) => Math.max(b[k], b[k + 1], b[k + 2]) - Math.min(b[k], b[k + 1], b[k + 2]); const I = (x, y) => (y * W + x) * 4;
const SIDES = [[466, -1], [554, 1]];
(async () => { for (const id of process.argv[2].split(',')) { const f = path.join(D, id + '_orig.png'); const b = await sharp(f).ensureAlpha().raw().toBuffer(); const src = Buffer.from(b); const log = [];
  const ext = (x) => { const isB = (y) => { const k = I(x, y); return src[k + 3] > 200 && sat(src, k) < 30 && lum(src, k) < 215; }; let y = 636; while (y < 704 && !isB(y)) y++; if (y >= 704) return null; const t = y; while (y < 704 && isB(y)) y++; return [t, y - 1]; };
  const isLine = (k) => src[k + 3] < 128 || (lum(src, k) < 90 && sat(src, k) >= 30 && src[k] > src[k + 2]);
  for (const [xs, dir] of SIDES) { const a = ext(xs - dir * 2), c = ext(xs - dir * 12); if (!a || !c) { log.push('no belt ' + xs); continue; } const sl = ((a[0] - c[0]) + (a[1] - c[1])) / 2 / 10; const t0 = a[0] - 1, b0 = a[1] + 1, H = b0 - t0 + 1;
    const prof = []; for (let r = 0; r < H; r++) { const s = [0, 0, 0, 0]; let m = 0; for (let d = 2; d <= 12; d++) { const x = xs - dir * d, y = Math.round(t0 + r - sl * (d - 2)), k = I(x, y); for (let j = 0; j < 4; j++) s[j] += src[k + j]; m++; } prof.push(s.map((v) => v / m)); }
    let n = 0; const stop = new Uint8Array(H); for (let d = -1; d < 50; d++) { const x = xs + dir * d, dy = sl * (d + 2); let alive = 0; for (let r = 0; r < H; r++) { if (stop[r]) continue; const y = Math.round(t0 + r + dy), k = I(x, y); if (d >= 3 && isLine(k)) { stop[r] = 1; continue; } alive++; const w = d < 3 ? (d + 2) / 5 : 1; const P = prof[r]; const edge = r === 0 || r === H - 1; if (edge && src[k + 3] > 200 && sat(src, k) >= 30) continue; for (let j = 0; j < 3; j++) b[k + j] = Math.round(P[j] * w + src[k + j] * (1 - w)); b[k + 3] = Math.max(src[k + 3], Math.round(P[3])); n++; } if (!alive) break; }
    log.push(`${xs}:${n} sl${sl.toFixed(2)} h${H}`); }
  await L.save(f, b); const { mask, gloss, fixed } = L.splitTone(b, L.baseColor(b)); for (const [s, o] of [['mask', mask], ['gloss', gloss], ['fixed', fixed]]) await L.save(path.join(D, id + '_' + s + '.png'), o); console.log(id, log.join(' ')); } })();
