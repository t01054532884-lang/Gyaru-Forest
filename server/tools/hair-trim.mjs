// 💇 머리색 테두리 깎기 마스크 (3팀 12/18, 제작자 "헤어살롱 머리색이 머리 선 밖으로 튐" · 기획 48 #8)
//   hair_<id>_{front,back,backview}_mask.png(색) 가 선(_fixed) 바깥으로 1~2px 삐져나옴 → 깎을 자리를 미리 뽑아 _trim.png 로 저장
//   깎는 자리 = 색 마스크 중 '바깥'(그림 테두리에서 이어지는 빈 곳, 다른 머리 층 밑은 바깥 아님)에서 2px 이내 + 머리 선에서 3px 이내
//   (선이 없는 머리끝·머리 안쪽 작은 구멍은 안 깎음). 화면에서는 paperdoll.js tintHair 가 이 그림으로 색을 지움
// 실행: cd server && node tools/hair-trim.mjs   (머리 그림이 바뀌면 다시)
import sharp from 'sharp';
import fs from 'fs';
import { fileURLToPath } from 'url';
const D = fileURLToPath(new URL('../../public/doll/', import.meta.url));
const W = 1024, H = 1536, N = W * H, R = 2, NEAR = 3;
const alpha = async (f) => {
  if (!fs.existsSync(D + f)) return null;
  const { data } = await sharp(D + f).ensureAlpha().resize(W, H, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true });
  const a = new Uint8Array(N);
  for (let p = 0; p < N; p++) a[p] = data[p * 4 + 3];
  return a;
};
const bfs = (dist, q, t, limit, ok) => {
  for (let h = 0; h < t; ) {
    const p = q[h++], x = p % W, d = dist[p] + 1;
    if (d > limit) continue;
    for (const n of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) if (n >= 0 && n < N && dist[n] > d && ok(n)) { dist[n] = d; q[t++] = n; }
  }
};
async function trim(name, others) {
  const m = await alpha(`${name}_mask.png`), l = await alpha(`${name}_fixed.png`);
  if (!m || !l) return null;
  const ot = (await Promise.all(others.map(alpha))).filter(Boolean);
  const sol = new Uint8Array(N);
  for (let p = 0; p < N; p++) sol[p] = m[p] > 40 || l[p] > 100 || ot.some((o) => o[p] > 40) ? 1 : 0;
  const dOut = new Uint8Array(N).fill(255), q = new Int32Array(N);
  let t = 0;
  const seed = (p) => { if (dOut[p] === 255 && !sol[p]) { dOut[p] = 0; q[t++] = p; } };
  for (let x = 0; x < W; x++) { seed(x); seed((H - 1) * W + x); }
  for (let y = 0; y < H; y++) { seed(y * W); seed(y * W + W - 1); }
  // 바깥 빈 곳 전부 (거리 0) → 그다음 R 까지
  for (let h = 0; h < t; ) { const p = q[h++], x = p % W; for (const n of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) if (n >= 0 && n < N && dOut[n] === 255 && !sol[n]) { dOut[n] = 0; q[t++] = n; } }
  bfs(dOut, q, t, R, () => true);
  const dLine = new Uint8Array(N).fill(255);
  t = 0;
  for (let p = 0; p < N; p++) if (l[p] > 100) { dLine[p] = 0; q[t++] = p; }
  bfs(dLine, q, t, NEAR, () => true);
  const out = Buffer.alloc(N * 4);
  let n = 0;
  for (let p = 0; p < N; p++) if (m[p] > 0 && dOut[p] >= 1 && dOut[p] <= R && dLine[p] <= NEAR) { out[p * 4 + 3] = 255; n++; }
  await sharp(out, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9, palette: true, colours: 2 }).toFile(`${D}${name}_trim.png`);
  return n;
}
const ids = [...new Set(fs.readdirSync(D).map((f) => f.match(/^hair_(.+?)_(front|back|backview)_mask\.png$/)?.[1]).filter(Boolean))];
for (const id of ids) {
  const r = [
    ['front', await trim(`hair_${id}_front`, [`hair_${id}_back_mask.png`, `hair_${id}_back_fixed.png`])],
    ['back', await trim(`hair_${id}_back`, [`hair_${id}_front_mask.png`, `hair_${id}_front_fixed.png`])],
    ['backview', await trim(`hair_${id}_backview`, [])],
  ];
  console.log(id, r.map(([k, v]) => `${k}=${v ?? '-'}`).join(' '));
}
