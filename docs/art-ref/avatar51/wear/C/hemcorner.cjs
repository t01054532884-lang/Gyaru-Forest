// 밑단 바깥 모서리 선 다시 그리기(12/24 4차 관리자: shorts 앞 밑단 양쪽 바깥 모서리 선이 계단지고 울퉁불퉁 → 매끈한 곡선)
//   칸(BOX) 안에서 바깥 가장자리를 Catmull-Rom 곡선(P)으로 정하고: 곡선 밖은 투명(1px 안티에일리어싱), 곡선 안쪽 T px 는 선 색(안쪽 끝 섞음)
//   node hemcorner.cjs shorts   (앞만, pinkside 뒤에)
const sharp = require('sharp'), path = require('path'), fs = require('fs'); const L = require('./line.cjs'); const D = path.join(__dirname, 'doll'); const W = 1024;
const SPEC = { shorts: [
  { BOX: [336, 852, 399, 913], P: [[348, 852], [347, 866], [346, 878], [350, 888], [360, 896], [372, 902], [384, 907], [395, 913]], IN: [[430, 913], [430, 852]], T: 5.5 },
  { BOX: [626, 852, 690, 913], P: [[680, 852], [681, 866], [682, 878], [677, 888], [667, 896], [655, 902], [643, 907], [631, 913]], IN: [[595, 913], [595, 852]], T: 5.5 }] };
const cr = (P, n) => { const o = []; for (let i = 0; i < P.length - 1; i++) { const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)]; for (let s = 0; s < n; s++) { const t = s / n, t2 = t * t, t3 = t2 * t; o.push([0, 1].map((j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3))); } } o.push(P[P.length - 1]); return o; };
const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
(async () => { const rep = JSON.parse(fs.readFileSync(path.join(D, 'fit-report.json'), 'utf8')); for (const id of process.argv[2].split(',')) { const f = path.join(D, id + '_orig.png'); const o = await sharp(f).ensureAlpha().raw().toBuffer(); const lc = rep[id] && rep[id].line_rgb ? rep[id].line_rgb.split(',').map(Number) : [60, 24, 30]; let n = 0;
  for (const S of SPEC[id]) { const R = cr(S.P, 16), poly = [...R, ...S.IN]; const [x0, y0, x1, y1] = S.BOX;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const px = x + 0.5, py = y + 0.5; let d = 1e9; for (let i = 0; i < R.length - 1; i++) { const [ax, ay] = R[i], [bx, by] = R[i + 1], vx = bx - ax, vy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy))); d = Math.min(d, Math.hypot(px - ax - vx * t, py - ay - vy * t)); } const ins = inPoly(px, py, poly), k = (y * W + x) * 4;
      if (!ins) { const a = Math.max(0, 0.5 - d); o[k + 3] = Math.round(255 * a); for (let c = 0; c < 3; c++) o[k + c] = lc[c]; n++; continue; }
      if (d > S.T + 1) continue; const m = Math.max(0, Math.min(1, S.T + 0.5 - d)); for (let c = 0; c < 3; c++) o[k + c] = Math.round(lc[c] * m + o[k + c] * (1 - m)); o[k + 3] = d < 0.5 ? Math.round(255 * (0.5 + d)) : 255; n++; } }
  await L.save(f, o); const { mask, gloss, fixed } = L.splitTone(o, L.baseColor(o)); for (const [s, b] of [['mask', mask], ['gloss', gloss], ['fixed', fixed]]) await L.save(path.join(D, id + '_' + s + '.png'), b); console.log(id, 'hem corner px', n); } })();
