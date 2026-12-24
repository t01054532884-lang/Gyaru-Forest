// 두꺼운 외곽선 줄이기(12/24 4차 관리자: santa_dress 어깨 위 틈 메운 자리가 검은 덩어리, 앞 · 뒤 깃 옆)
//   칸 안 열마다(선 윗변은 좌우 5열 평균으로 매끈하게, 선 아래 반쯤 진한 줄(r · g · b 최대 < 125, 빨강 천은 빼고)까지 포함) 위에서 첫 진한 줄(알파 > 200 · 밝기 < 70)의 길이를 재어 T(다른 외곽선 굵기)보다 길면, 위 T px 만 선으로 두고
//   아래는 그 열 선 바로 밑 천 색(+2~4px 평균, 빨강 · 흰 털)으로 채움, 경계 1px 는 반반 섞음 → mask · gloss · fixed 다시
//   node thinline.cjs santa_dress,back_santa_dress
const sharp = require('sharp'), path = require('path'); const L = require('./line.cjs'); const D = path.join(__dirname, 'doll'); const W = 1024;
const Z = { santa_dress: [[412, 470, 466, 512], [558, 470, 612, 512]], back_santa_dress: [[412, 470, 472, 512], [552, 470, 612, 512]] }, T = 5;
(async () => { for (const id of process.argv[2].split(',')) { const f = path.join(D, id + '_orig.png'); const o = await sharp(f).ensureAlpha().raw().toBuffer(); let n = 0;
  const dk = (x, y) => { const k = (y * W + x) * 4; return o[k + 3] > 200 && L.lum(o, k) < 70; };
  for (const [x0, y0, x1, y1] of Z[id]) { const A = [], B = [], C = []; for (let x = x0; x < x1; x++) { let a = -1; for (let y = y0; y < y1; y++) if (dk(x, y)) { a = y; break; } A.push(a); if (a < 0) { B.push(-1); C.push(null); continue; } let b = a; while (b + 1 < y1 + 10 && o[((b + 1) * W + x) * 4 + 3] > 200 && Math.max(o[((b + 1) * W + x) * 4], o[((b + 1) * W + x) * 4 + 1], o[((b + 1) * W + x) * 4 + 2]) < 125) b++; B.push(b); const c = [0, 0, 0]; for (let d = 2; d <= 4; d++) { const k = ((b + d) * W + x) * 4; for (let q = 0; q < 3; q++) c[q] += o[k + q] / 3; } C.push(c); }
    const As = A.map((a, i) => { if (a < 0) return a; let s = 0, m = 0; for (let j = i - 2; j <= i + 2; j++) if (A[j] >= 0) { s += A[j]; m++; } return s / m; });
    for (let i = 0; i < A.length; i++) { if (A[i] < 0 || B[i] - A[i] + 1 <= T) continue; const x = x0 + i, cs = [0, 0, 0]; let m = 0; for (let j = i - 3; j <= i + 3; j++) if (C[j] && C[i] && Math.abs(B[j] - B[i]) < 6 && Math.hypot(C[j][0] - C[i][0], C[j][1] - C[i][1], C[j][2] - C[i][2]) < 50) { for (let q = 0; q < 3; q++) cs[q] += C[j][q]; m++; } for (let q = 0; q < 3; q++) cs[q] /= m; const e = As[i] + T;
      for (let y = Math.floor(e); y <= B[i] + 1; y++) { const k = (y * W + x) * 4, mm = Math.max(0, Math.min(1, y + 0.5 - e)); for (let q = 0; q < 3; q++) o[k + q] = Math.round(cs[q] * mm + o[k + q] * (1 - mm)); o[k + 3] = 255; n++; } } }
  await L.save(f, o); const { mask, gloss, fixed } = L.splitTone(o, L.baseColor(o)); for (const [s, b] of [['mask', mask], ['gloss', gloss], ['fixed', fixed]]) await L.save(path.join(D, id + '_' + s + '.png'), b); console.log(id, 'thinned', n); } })();
