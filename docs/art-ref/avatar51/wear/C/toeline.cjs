// 발가락 아래 틈 메우기(12/24 관리자: clear_heels 앞 발가락 아래 외곽선 지저분한 점) — 트임 아래 끝에서 몸 발(알파 64~96)과 신발 선 시작(알파 30~148)이 둘 다 반투명이라 배경이 끊긴 밝은 줄로 비침 → 칸마다 트임 마지막 줄 ±2px 를 신발 선 색 불투명으로(몸 발가락 선 5px 위에 겹쳐 안 보임)
//   node toeline.cjs clear_heels   (앞만, fitC 뒤에 — mask · gloss · fixed 다시)
const sharp = require('sharp'), path = require('path'), fs = require('fs'); const L = require('./line.cjs'); const D = path.join(__dirname, 'doll'); const W = 1024;
const SPEC = { clear_heels: { xs: [[404, 498], [526, 622]], y0: 1390, y1: 1435 } };
const lum = (o, k) => 0.299 * o[k * 4] + 0.587 * o[k * 4 + 1] + 0.114 * o[k * 4 + 2];
(async () => { const rep = JSON.parse(fs.readFileSync(path.join(D, 'fit-report.json'), 'utf8')); for (const id of process.argv[2].split(',')) { const S = SPEC[id], f = path.join(D, id + '_orig.png'); const o = await sharp(f).ensureAlpha().raw().toBuffer(); let n = 0; const LC = (rep[id] && rep[id].line_rgb ? rep[id].line_rgb.split(',').map(Number) : [56, 9, 27]);
  for (const [x0, x1] of S.xs) for (let x = x0; x <= x1; x++) { let hb = -1; for (let y = S.y0; y < S.y1; y++) if (o[(y * W + x) * 4 + 3] < 100) hb = y; if (hb < 0) continue;
    
    for (let y = hb - 2; y <= hb + 2; y++) { const k = y * W + x; if (o[k * 4 + 3] < 255) { for (let i = 0; i < 3; i++) o[k * 4 + i] = LC[i]; o[k * 4 + 3] = 255; n++; } } }
  await L.save(f, o); const base = L.baseColor(o); const { mask, gloss, fixed: fx, mid } = L.splitTone(o, base); for (const [s, b] of [['mask', mask], ['gloss', gloss], ['fixed', fx]]) await L.save(path.join(D, id + '_' + s + '.png'), b); if (rep[id]) { rep[id].toeline = n; rep[id].mid = mid; } console.log(id, 'toeline px', n); }
  fs.writeFileSync(path.join(D, 'fit-report.json'), JSON.stringify(rep, null, 1)); })();
