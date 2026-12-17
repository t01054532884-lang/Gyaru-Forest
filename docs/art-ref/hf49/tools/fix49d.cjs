// fix49c 다음: 발 선·흰 양말이 1~3px 어긋나 '기본 몸과 같은 곳'으로 안 잡혀 남은 것 지우기 (12/18)
//  발 자리 = 기본 몸에서 y≥1400(1024 틀)이고 흰 양말(밝음) 또는 발 선(어두움)인 곳 → 5px 넓힘
//  W1 퍼 레그워머: 발 자리 안 y≥1446 은 전부 지움 (퍼 끝은 1442 위에서 끝남, 바깥 옆 퍼 끝은 발 자리 밖이라 남음)
//  W2 롱 퍼 럭스: 발 자리 안 y≥1420 의 흰(mask)·채도 낮은 선(fixed) 지움, 주황 호피는 남김
const sharp = require('sharp');
const G = process.argv[2] || 'C:/Users/t0105/garu-app', D = G + '/public/doll/';
const W = 1024, H = 1536, N = W * H;
const rd = async (f) => sharp(f).ensureAlpha().raw().toBuffer();
const wr = (buf, f) => sharp(buf, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(f);
(async () => {
  const bi = await sharp(G + '/docs/art-ref/nana-base-blank-v1.png').removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const BW = bi.info.width, BH = bi.info.height, b = bi.data;
  let by0 = BH, by1 = -1, bx0 = BW, bx1 = -1;
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) { const i = (y * BW + x) * 3; if (!(b[i] > 232 && b[i + 1] > 232 && b[i + 2] > 232)) { if (y < by0) by0 = y; if (y > by1) by1 = y; if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; } }
  const st = (1480 - 196) / (by1 - by0), ox = 512 - (bx0 + bx1) / 2 * st, oy = 1480 - by1 * st;
  // 기본 몸 발: 바깥 흰 배경과 이어지지 않은 흰 곳(양말) + 어두운 선, 1024 틀 y≥1400
  const foot0 = new Uint8Array(N);
  const bg = new Uint8Array(BW * BH), q = new Int32Array(BW * BH); let h = 0, t = 0;
  const white = (i) => b[i * 3] > 232 && b[i * 3 + 1] > 232 && b[i * 3 + 2] > 232;
  for (let x = 0; x < BW; x++) for (const y of [0, BH - 1]) { const i = y * BW + x; if (white(i) && !bg[i]) { bg[i] = 1; q[t++] = i; } }
  for (let y = 0; y < BH; y++) for (const x of [0, BW - 1]) { const i = y * BW + x; if (white(i) && !bg[i]) { bg[i] = 1; q[t++] = i; } }
  while (h < t) { const i = q[h++], x = i % BW; for (const n of [x > 0 ? i - 1 : -1, x < BW - 1 ? i + 1 : -1, i - BW, i + BW]) if (n >= 0 && n < BW * BH && !bg[n] && white(n)) { bg[n] = 1; q[t++] = n; } }
  for (let p = 1400 * W; p < N; p++) { const x = Math.round((p % W - ox) / st), y = Math.round(((p / W | 0) - oy) / st); if (x < 0 || y < 0 || x >= BW || y >= BH) continue; const i = y * BW + x; if (bg[i]) continue; const mx = Math.max(b[i * 3], b[i * 3 + 1], b[i * 3 + 2]); if (mx > 200 || mx < 120) foot0[p] = 1; }
  const foot = new Uint8Array(N); const R = 5;
  for (let p = 0; p < N; p++) if (foot0[p]) { const x = p % W, y = p / W | 0; for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const yy = y + dy, xx = x + dx; if (yy >= 0 && yy < H && xx >= 0 && xx < W) foot[yy * W + xx] = 1; } }
  for (const [file, y0, all] of [['legs-fur_warmer', 1446, true], ['legs-fur_warmer_lux', 1420, false]]) {
    const L = {}; for (const k of ['mask', 'skin', 'fixed', 'erase']) L[k] = await rd(D + file + '_' + k + '.png'); let n = 0;
    for (let p = y0 * W; p < N; p++) { if (!foot[p]) continue;
      if (all) { for (const k in L) if (L[k][p * 4 + 3]) { L[k][p * 4 + 3] = 0; n++; } continue; }
      if (L.mask[p * 4 + 3]) { L.mask[p * 4 + 3] = 0; n++; } if (L.skin[p * 4 + 3]) { L.skin[p * 4 + 3] = 0; n++; } if (L.erase[p * 4 + 3]) L.erase[p * 4 + 3] = 0;
      const F = L.fixed; if (F[p * 4 + 3]) { const r = F[p * 4], g = F[p * 4 + 1], bb = F[p * 4 + 2]; if (Math.max(r, g, bb) - Math.min(r, g, bb) < 45 || (r > 200 && g > 200 && bb > 200)) { F[p * 4 + 3] = 0; n++; } } }
    for (const k in L) await wr(L[k], D + file + '_' + k + '.png'); console.log(file, '발 자리 지움', n);
  }
})();
// 덧붙임: 럭스 맨 아래(y≥1440) 어두운 발 선 끝(max<130)과 작은 조각(≤150px) 지움
(async () => {
  await new Promise((r) => setTimeout(r, 3000));
  const f = D + 'legs-fur_warmer_lux_fixed.png', F = await rd(f), M = await rd(D + 'legs-fur_warmer_lux_mask.png'); let n = 0;
  for (let p = 1440 * W; p < N; p++) if (F[p * 4 + 3] && Math.max(F[p * 4], F[p * 4 + 1], F[p * 4 + 2]) < 130) { F[p * 4 + 3] = 0; n++; }
  const on = (p) => F[p * 4 + 3] > 20 || M[p * 4 + 3] > 20, seen = new Uint8Array(N), q = new Int32Array(N);
  for (let s = 1380 * W; s < N; s++) { if (seen[s] || !on(s)) continue; let h = 0, t = 0; q[t++] = s; seen[s] = 1; while (h < t) { const p = q[h++], x = p % W; for (const m of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) if (m >= 0 && m < N && !seen[m] && on(m)) { seen[m] = 1; q[t++] = m; } }
    if (t <= 150) for (let k = 0; k < t; k++) { F[q[k] * 4 + 3] = 0; M[q[k] * 4 + 3] = 0; n++; } }
  await wr(F, f); await wr(M, D + 'legs-fur_warmer_lux_mask.png'); console.log('럭스 맨 아래 선·조각', n);
})();
