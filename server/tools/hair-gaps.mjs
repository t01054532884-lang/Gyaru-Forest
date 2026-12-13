// 💇 머리 빈틈 메우기 (테스터 12/14): 머리 외곽선 안인데 머리색이 없어 배경·두피가 보이는 곳
//   NODE_PATH=server/node_modules node server/tools/hair-gaps.mjs [long bob twin bun updo]
// ① 뒷머리(_back_mask): 외곽선 안쪽(배경에서 선을 안 넘고 닿는 곳 = 밖)만, 5px 안의 빈칸을 가까운 머리 밝기로 채움
//    → 롱 웨이브 귀 아래·턱선 옆 틈 (뒷머리는 몸 뒤라 몸이 있는 곳은 어차피 안 보임)
// ② 앞머리(_front_mask): 정수리처럼 머리에 둘러싸인 작은 맨살 조각(y<480, 3000px 미만) → 머리(그늘 밝기)로
//    → 똥머리 경단 사이 정수리
// ③ 올림머리 관자놀이: 머리 외곽선과 옆머리 가닥 사이로 맨살이 보임
//    → 줄마다 외곽선에서 안쪽으로 맨살을 따라가다 머리 가닥을 만나면 그 사이를 머리(그늘 밝기)로 (가닥을 못 만나면 안 칠함)
import sharp from 'sharp';

const W = 1024, H = 1536, N = W * H, D = 'public/doll';
const ld = async (f) => { try { return await sharp(`${D}/${f}`).ensureAlpha().raw().toBuffer(); } catch { return null; } };
const save = (buf, f) => sharp(buf, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(`${D}/${f}`);
const a = (B, p, t = 60) => !!B && B[p * 4 + 3] > t;
const dark = (B, p) => a(B, p, 40) && Math.max(B[p * 4], B[p * 4 + 1], B[p * 4 + 2]) < 150;
const SHADE = 150; // 머리 그늘 밝기 (mask 히스토그램 128~153 칸)
const TEMPLE = { updo: { y0: 300, y1: 520, reach: 90 } }; // 줄 범위, 외곽선에서 가닥까지 최대 거리

const bf = await ld('body_fixed.png'), bm = await ld('body_mask.png');
const styles = process.argv.slice(2).length ? process.argv.slice(2) : ['long', 'bob', 'twin', 'bun', 'updo'];
for (const h of styles) {
  const fm = await ld(`hair_${h}_front_mask.png`), ff = await ld(`hair_${h}_front_fixed.png`);
  const km = await ld(`hair_${h}_back_mask.png`), kf = await ld(`hair_${h}_back_fixed.png`);
  const put = (B, p, v, al = 255) => { const j = p * 4; B[j] = B[j + 1] = B[j + 2] = v; B[j + 3] = al; };
  // 밖 = 테두리에서 선(앞·뒷머리·몸)을 안 넘고 닿는 곳
  const line = new Uint8Array(N);
  for (let p = 0; p < N; p++) if (dark(ff, p) || dark(kf, p) || dark(bf, p)) line[p] = 1;
  const out = new Uint8Array(N), st = [];
  for (let x = 0; x < W; x++) st.push(x, (H - 1) * W + x);
  for (let y = 0; y < H; y++) st.push(y * W, y * W + W - 1);
  while (st.length) { const p = st.pop(); if (out[p] || line[p]) continue; out[p] = 1; const x = p % W, y = (p / W) | 0; if (x > 0) st.push(p - 1); if (x < W - 1) st.push(p + 1); if (y > 0) st.push(p - W); if (y < H - 1) st.push(p + W); }
  let n1 = 0, n2 = 0, n3 = 0;
  // ① 뒷머리 5번 넓히기 (한 번에 1px, 이웃 머리 밝기 평균)
  if (km) for (let it = 0; it < 5; it++) {
    const add = [];
    for (let p = W; p < N - W; p++) {
      if (a(km, p, 8) || a(kf, p, 8) || out[p] || line[p]) continue;
      let s = 0, c = 0;
      for (const r of [p - 1, p + 1, p - W, p + W]) if (a(km, r, 128)) { s += km[r * 4]; c++; }
      if (c) add.push([p, Math.round(s / c)]);
    }
    for (const [p, v] of add) put(km, p, v);
    n1 += add.length;
  }
  // ② 앞머리에 둘러싸인 작은 맨살 조각
  const cov = (p) => a(fm, p, 30) || a(ff, p, 30);
  const skin = (p) => (a(bm, p) || a(bf, p)) && !dark(bf, p) && !cov(p) && !dark(ff, p);
  const lab = new Int32Array(N).fill(-1);
  for (let p = 0; p < 480 * W; p++) {
    if (lab[p] >= 0 || !skin(p)) continue;
    const comp = [p], q = [p];
    lab[p] = 1;
    let touch = 0, leak = false;
    while (q.length) {
      const c = q.pop();
      for (const r of [c - 1, c + 1, c - W, c + W]) {
        if (r < 0 || r >= N) continue;
        if (((r / W) | 0) >= 480) { leak = true; continue; }
        if (cov(r)) { touch++; continue; }
        if (lab[r] < 0 && skin(r)) { lab[r] = 1; q.push(r); comp.push(r); }
      }
      if (comp.length > 3000) { leak = true; break; }
    }
    if (!leak && touch > comp.length * 0.05) { for (const c of comp) put(fm, c, SHADE); n2 += comp.length; }
  }
  // ③ 관자놀이 상자
  const T = TEMPLE[h];
  if (T) for (let y = T.y0; y <= T.y1; y++) for (const dir of [1, -1]) {
    // 바깥(배경)에서 들어와 첫 외곽선을 지난 곳부터
    let x = dir > 0 ? 0 : W - 1;
    while (x > 0 && x < W - 1 && !line[y * W + x]) x += dir;
    while (x > 0 && x < W - 1 && line[y * W + x]) x += dir;
    const run = [];
    let hit = false;
    for (let k = 0; k < T.reach && x > 0 && x < W - 1; k++, x += dir) {
      const p = y * W + x;
      if (cov(p) || dark(ff, p)) { hit = true; break; }
      if (!skin(p)) break;
      run.push(p);
    }
    if (hit && run.length) { for (const p of run) put(fm, p, SHADE); n3 += run.length; }
  }
  if (n1) await save(km, `hair_${h}_back_mask.png`);
  if (n2 || n3) await save(fm, `hair_${h}_front_mask.png`);
  console.log(h, '뒷머리 틈', n1, '정수리 조각', n2, '관자놀이', n3);
}
