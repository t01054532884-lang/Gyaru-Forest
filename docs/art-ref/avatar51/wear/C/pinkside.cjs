// 옆선 안 분홍 조각 지우기(12/24 4차 관리자: shorts 앞 벨트 바로 아래 양 옆선에 분홍 조각, 오른쪽이 더 큼)
//   줄마다 바깥 가장자리(알파 > 128) e 와 외곽선 굵기 T(진한 줄 밝기 < 75)를 재고, 선 안쪽 띠 T ~ T+BAND 를
//   그 줄 안쪽 천(T+BAND+2 ~ +10, 분홍 · 바느질 빼고) 평균색(위아래 ±3줄 평균)으로 다시 칠함, 안쪽 끝 4px 는 원래 그림과 섞음 → mask · gloss · fixed 다시
//   node pinkside.cjs shorts
const sharp = require('sharp'), path = require('path'); const L = require('./line.cjs'); const D = path.join(__dirname, 'doll'); const W = 1024;
const Z = { shorts: { y0: 748, y1: 808, BAND: 13, Y1L: 784 } }; /* 왼쪽은 주머니 선 · 리벳(y 788~) 앞에서 멈춤 */
(async () => { for (const id of process.argv[2].split(',')) { const f = path.join(D, id + '_orig.png'); const o = await sharp(f).ensureAlpha().raw().toBuffer(); const src = Buffer.from(o); const { y0, BAND } = Z[id]; let n = 0;
  const pk = (k) => { const r = src[k], g = src[k + 1], b = src[k + 2]; return r > 100 && b >= g - 18 && r - g > 16; };
  for (const dir of [1, -1]) { const y1 = dir > 0 && Z[id].Y1L ? Z[id].Y1L : Z[id].y1; const rows = []; for (let y = y0 - 3; y < y1 + 3; y++) { let e = dir > 0 ? 300 : 723; while (src[(y * W + e) * 4 + 3] <= 128) e += dir; let T = 0; while (T < 12 && L.lum(src, (y * W + e + T * dir) * 4) < 75) T++; T = Math.max(T, 4); const c = [0, 0, 0]; let m = 0; for (let d = T + BAND + 2; d <= T + BAND + 10; d++) { const k = (y * W + e + d * dir) * 4; if (src[k + 3] < 200 || pk(k) || L.lum(src, k) < 60) continue; for (let q = 0; q < 3; q++) c[q] += src[k + q]; m++; } rows.push({ y, e, T, c: m ? c.map((v) => v / m) : null }); }
    for (let i = 3; i < rows.length - 3; i++) { const { y, e, T } = rows[i]; const cs = [0, 0, 0]; let m = 0; for (let j = i - 3; j <= i + 3; j++) if (rows[j].c) { for (let q = 0; q < 3; q++) cs[q] += rows[j].c[q]; m++; } if (!m) continue; for (let q = 0; q < 3; q++) cs[q] /= m;
      const fy = Math.min(1, Math.min(y - y0 + 1, y1 - y) / 4); for (let d = T; d < T + BAND + 4; d++) { const k = (y * W + e + d * dir) * 4, a = (d < T + BAND ? 1 : 1 - (d - T - BAND + 1) / 5) * fy; for (let q = 0; q < 3; q++) o[k + q] = Math.round(cs[q] * a + src[k + q] * (1 - a)); n++; } } }
  await L.save(f, o); const { mask, gloss, fixed } = L.splitTone(o, L.baseColor(o)); for (const [s, b] of [['mask', mask], ['gloss', gloss], ['fixed', fixed]]) await L.save(path.join(D, id + '_' + s + '.png'), b); console.log(id, 'repaint', n); } })();
