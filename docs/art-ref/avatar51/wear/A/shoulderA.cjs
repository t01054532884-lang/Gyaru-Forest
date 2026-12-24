// 기본 티 A 어깨 덮기(12/24 2차 검수: 어깨 바깥 x 385~430 · y 480~520 에 몸 선이 옷 선 밖으로 나와 검은 쐐기) — fitA.cjs 다음에 돌림
//   tee · back_tee 의 _orig 에 ../C/line.cjs shoulderCover(어깨 가장자리 띠를 몸 끝 2px 바깥까지 늘리고 선 6px 로 다시) → mask · gloss · fixed 를 같은 규칙(baseColor · splitTone)으로 다시 나눔
//   한 번만: fitA.cjs 로 새로 만든 tee 에만 돌림(이미 덮은 층에 또 돌리면 더 늘어남)
//   몸: 앞 = bun/doll/body_orig, 뒤 = face/doll2/back_body_orig. 어깨 몸 비침(../C/arm.cjs shoulderExposed) 숫자를 찍음
const path = require('path'), sharp = require('sharp'); const L = require('../C/line.cjs'), A = require('../C/arm.cjs'); const D = path.join(__dirname, 'doll'), R = path.join(__dirname, '../..');
(async () => { for (const [n, b] of [['tee', 'bun/doll/body_orig.png'], ['back_tee', 'face/doll2/back_body_orig.png']]) { const o = await sharp(path.join(D, n + '_orig.png')).ensureAlpha().raw().toBuffer(); const bd = await sharp(path.join(R, b)).ensureAlpha().raw().toBuffer();
    const before = A.shoulderExposed(bd, o).map((r) => r.n).join('/'); const r = await L.shoulderCover(o, bd); const after = A.shoulderExposed(bd, o).map((q) => q.n).join('/');
    await L.save(path.join(D, n + '_orig.png'), o); const base = L.baseColor(o); const { mask, gloss, fixed, mid } = L.splitTone(o, base);
    await L.save(path.join(D, n + '_mask.png'), mask); await L.save(path.join(D, n + '_gloss.png'), gloss); await L.save(path.join(D, n + '_fixed.png'), fixed);
    console.log(n, '어깨 몸 비침', before, '→', after, JSON.stringify(r), 'base #' + base.map((v) => v.toString(16).padStart(2, '0')).join(''), 'mid', mid); } })();
