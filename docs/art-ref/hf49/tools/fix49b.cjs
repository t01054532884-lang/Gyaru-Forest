// fix49.cjs 4) 5) — 헌팅캡 정수리 구멍 메우기 · 클러치 다리 옆 선 지우기 (12/18)
// 사용: node fix49b.cjs <garu-app 경로>
const sharp = require('sharp');
const G = process.argv[2] || 'C:/Users/t0105/garu-app', D = G + '/public/doll/', E = G + '/docs/art-ref/hf49/';
const W = 1024, H = 1536, N = W * H;
const rd = async (f) => sharp(f).ensureAlpha().raw().toBuffer();
const wr = (buf, f) => sharp(buf, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(f);
(async () => {
  const bi = await sharp(G + '/docs/art-ref/nana-base-blank-v1.png').removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const BW = bi.info.width, BH = bi.info.height, b = bi.data;
  let by0 = BH, by1 = -1, bx0 = BW, bx1 = -1;
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) { const i = (y * BW + x) * 3; if (!(b[i] > 232 && b[i + 1] > 232 && b[i + 2] > 232)) { if (y < by0) by0 = y; if (y > by1) by1 = y; if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; } }
  const st = (1480 - 196) / (by1 - by0), ox = 512 - (bx0 + bx1) / 2 * st, oy = 1480 - by1 * st;
  const e = await sharp(E + 'edit-wear-leopard_trapper.png').ensureAlpha().resize(BW, BH, { fit: 'fill' }).raw().toBuffer();
  const f = 'acc-leopard_trapper', M = await rd(D + f + '_mask.png'), F = await rd(D + f + '_fixed.png'), S = await rd(D + f + '_skin.png');
  const on = (p) => M[p * 4 + 3] > 20 || F[p * 4 + 3] > 20 || S[p * 4 + 3] > 20;
  const out = new Uint8Array(N), q = new Int32Array(N); let h = 0, t = 0;
  for (let x = 0; x < W; x++) for (const y of [0, H - 1]) { const p = y * W + x; if (!on(p) && !out[p]) { out[p] = 1; q[t++] = p; } }
  for (let y = 0; y < H; y++) for (const x of [0, W - 1]) { const p = y * W + x; if (!on(p) && !out[p]) { out[p] = 1; q[t++] = p; } }
  while (h < t) { const p = q[h++], x = p % W; for (const n of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) { if (n < 0 || n >= N || out[n] || on(n)) continue; out[n] = 1; q[t++] = n; } }
  let n = 0;
  for (let p = 0; p < N; p++) { if (out[p] || on(p)) continue; const x = Math.round((p % W - ox) / st), y = Math.round(((p / W | 0) - oy) / st); if (x < 0 || y < 0 || x >= BW || y >= BH) continue; const i = (y * BW + x) * 4; if (e[i + 3] < 128) continue; F[p * 4] = e[i]; F[p * 4 + 1] = e[i + 1]; F[p * 4 + 2] = e[i + 2]; F[p * 4 + 3] = 255; n++; }
  await wr(F, D + f + '_fixed.png'); console.log(f, '구멍 메움', n);
  for (const k of ['mask', 'skin', 'fixed', 'erase']) { const fn = D + 'hand-fur_clutch_' + k + '.png', B = await rd(fn); let c = 0; for (let p = 1171 * W; p < N; p++) if (B[p * 4 + 3]) { B[p * 4 + 3] = 0; c++; } await wr(B, fn); console.log('clutch', k, c); }
})();
