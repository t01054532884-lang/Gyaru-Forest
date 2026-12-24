// 옆선 넓혀 몸 선 덮기(12/24 관리자: knit_onepiece 밑단 바로 위 양옆에 엉덩이 외곽선이 검은 쐐기로 옷 밖에 비침, 앞 · 뒤)
//   줄마다 옷 몸판 바깥 끝 e(가운데에서 바깥으로) 와 몸 바깥 끝(옷 끝에서 이어지는 몸 알파) 비교 → 몸이 더 나오면 s = e − (몸 끝 − 2) 만큼 옆선을 바깥으로 옮김
//   s 는 위아래 ±4줄 최대 → ±3줄 평균(매끈한 옆선), 옮긴 선(굵기 T = 그 줄 선 두께) 안쪽 틈은 선 안쪽 천 픽셀 색으로
//   node sidewiden.cjs knit_onepiece   (mask · gloss · fixed 다시)
const sharp = require('sharp'), path = require('path'); const L = require('./line.cjs'); const D = path.join(__dirname, 'doll'); const W = 1024;
const lum = (b, k) => 0.3 * b[k] + 0.59 * b[k + 1] + 0.11 * b[k + 2]; const I = (x, y) => (y * W + x) * 4; const Y0 = 766, Y1 = 834; /* 소매가 끝난 줄부터(옷 몸판 끝은 가운데에서 바깥으로 찾음) */
const BODY = { '': '../../bun/doll/body_orig.png', back_: '../../face/doll2/back_body_orig.png' };
(async () => { for (const id of process.argv[2].split(',')) for (const p of ['', 'back_']) { const f = path.join(D, p + id + '_orig.png'); const b = await sharp(f).ensureAlpha().raw().toBuffer(); const bd = await sharp(path.join(__dirname, BODY[p])).ensureAlpha().raw().toBuffer(); const src = Buffer.from(b); const log = [];
    for (const dir of [-1, 1]) { const raw = {}; for (let y = Y0 - 6; y <= Y1 + 6; y++) { let e = 512; while (e > 250 && e < 774 && src[I(e + dir, y) + 3] >= 128) e += dir; let be = e; while (be > 250 && be < 774 && bd[I(be + dir, y) + 3] >= 128) be += dir; raw[y] = y > Y1 ? 0 : Math.max(0, (be - e) * dir + 2) * (be !== e ? 1 : 0); }
      const mx = {}; for (let y = Y0; y <= Y1; y++) { let m = 0; for (let d = -4; d <= 4; d++) m = Math.max(m, raw[y + d] || 0); mx[y] = m; } for (let y = Y0; y <= Y1; y++) { let s = 0, c = 0; for (let d = -3; d <= 3; d++) if (mx[y + d] !== undefined) { s += mx[y + d]; c++; } const sh = Math.round(s / c); if (!sh) continue;
        let e = 512; while (e > 250 && e < 774 && src[I(e + dir, y) + 3] >= 128) e += dir; let T = 0; while (T < 20 && src[I(e - dir * T, y) + 3] > 100 && lum(src, I(e - dir * T, y)) < 80) T++; T = Math.max(T, 4); const fill = I(e - dir * (T + 2), y);
        for (let i = 0; i < sh + T; i++) { const x = e + dir * sh - dir * i, k = I(x, y); if (i < T) { const s0 = I(e - dir * i, y); for (let j = 0; j < 4; j++) b[k + j] = src[s0 + j]; } else for (let j = 0; j < 4; j++) b[k + j] = src[fill + j]; } log.push(y + ':' + sh); } }
    await L.save(f, b); const { mask, gloss, fixed } = L.splitTone(b, L.baseColor(b)); for (const [s, o] of [['mask', mask], ['gloss', gloss], ['fixed', fixed]]) await L.save(path.join(D, p + id + '_' + s + '.png'), o); console.log(p + id, log.filter((_, i) => i % 6 === 0).join(' ')); } })();
