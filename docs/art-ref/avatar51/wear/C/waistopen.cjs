// shorts 앞 허리 안쪽 비우기(12/24 관리자: 짧은 상의와 입으면 벌어진 허리 안쪽 갈색 안감 · 뒤 허리 단이 배 앞을 덮어 몸이 바지 뒤에 있는 것처럼 보임 — 목 트임 때와 같은 문제)
//   열마다(x X0 ~ X1) 위에서: 첫 진한 선(뒤 허리 단 윗선)을 지나 안감을 지나서 만나는 두 번째 진한 선(밝기 < 50, 2px 이상) = 앞 허리 단 윗선 yf.
//   yf 를 둘레 9열 중간값으로 고른 뒤 x 405 ~ 625 에서 2차 곡선으로 맞춰 모든 열에 씀(양 끝은 곡선을 이어 옆선 쪽으로 올라가며 닫힘), yf 위는 모두 투명, yf − 1 은 선 색 반투명(가장자리 부드럽게).
//   양 끝은 옆 외곽선이 yf 아래에서 그대로 이어져 허리 단 끝이 몸 옆선 가까이에서 닫힘. 뒤 그림은 안 건드림.
//   node waistopen.cjs   (pocketfix · edgesmooth 뒤, 다음 trimsplit shorts → shadefix shorts,back_shorts → printgrow shorts ; printgrow back_shorts)
const sharp = require('sharp'), path = require('path'); const L = require('./line.cjs'); const D = path.join(__dirname, 'doll'); const W = 1024;
const X0 = 376, X1 = 656, Y0 = 670, Y1 = 760;
(async () => { const f = path.join(D, 'shorts_orig.png'); const o = await sharp(f).ensureAlpha().raw().toBuffer(); const I = (x, y) => (y * W + x) * 4; const dark = (k) => o[k + 3] > 100 && 0.3 * o[k] + 0.59 * o[k + 1] + 0.11 * o[k + 2] < 50;
  const yf = new Array(W).fill(-1), top = new Array(W).fill(-1);
  for (let x = X0; x <= X1; x++) { let y = Y0; while (y < Y1 && o[I(x, y) + 3] <= 100) y++; if (y >= Y1) continue; top[x] = y; while (y < Y1 && dark(I(x, y))) y++; let gap = 0; while (y < Y1 && !dark(I(x, y))) { y++; gap++; } if (gap >= 3 && y < Y1 - 2 && dark(I(x, y + 1))) yf[x] = y; }
  const v = []; for (let x = X0; x <= X1; x++) { const a = []; for (let j = x - 4; j <= x + 4; j++) if (yf[j] > 0) a.push(yf[j]); a.sort((p, q) => p - q); v[x] = a.length >= 3 ? a[a.length >> 1] : -1; }
  const pts = []; for (let x = 405; x <= 625; x++) if (v[x] > 0) pts.push([x - 512, v[x]]); const fit = (() => { let s0 = 0, s1 = 0, s2 = 0, s3 = 0, s4 = 0, t0 = 0, t1 = 0, t2 = 0; for (const [x, y] of pts) { const x2 = x * x; s0++; s1 += x; s2 += x2; s3 += x2 * x; s4 += x2 * x2; t0 += y; t1 += x * y; t2 += x2 * y; } const M = [[s4, s3, s2, t2], [s3, s2, s1, t1], [s2, s1, s0, t0]]; for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) { const f = M[j][i] / M[i][i]; for (let k = i; k < 4; k++) M[j][k] -= f * M[i][k]; } const c = [0, 0, 0]; for (let i = 2; i >= 0; i--) { let t = M[i][3]; for (let k = i + 1; k < 3; k++) t -= M[i][k] * c[k]; c[i] = t / M[i][i]; } return (x) => c[0] * (x - 512) ** 2 + c[1] * (x - 512) + c[2]; })();
  let res = 0; for (const [x, y] of pts) res = Math.max(res, Math.abs(fit(x + 512) - y)); const xl = X0, xr = X1; for (let x = X0; x <= X1; x++) v[x] = Math.round(fit(x));
  let n = 0; for (let x = X0; x <= X1; x++) { if (top[x] < 0) continue; for (let y = Y0; y < v[x] - 1; y++) { if (o[I(x, y) + 3]) n++; o[I(x, y) + 3] = 0; } const k = I(x, v[x] - 1); if (o[k + 3]) { o[k] = 56; o[k + 1] = 16; o[k + 2] = 32; o[k + 3] = 110; } }
  await L.save(f, o); const { mask, gloss, fixed } = L.splitTone(o, L.baseColor(o)); for (const [s, b] of [['mask', mask], ['gloss', gloss], ['fixed', fixed]]) await L.save(path.join(D, 'shorts_' + s + '.png'), b);
  console.log('fit max err', res.toFixed(1), 'cleared', n, 'cols', xl, xr, 'yf mid', v[512], 'ends', v[X0], v[X1]); })();
