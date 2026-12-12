// 👚 기획 23 W-1 상의 편집본 → 상의 레이어 (저장소 맨 위에서)
//   node server/tools/top-wear.mjs --edit <edit-wear-top-xxx.(png|webp)> --name top-<id> [--base docs/art-ref/nana-base-blank-v1.png] [--out public/doll]
// extract-layer(--kind item)의 '기본 몸과 다른 곳' 방식은 흰 상의에서 안 맞음: 기본 몸도 흰 티를 입고 있어 흰 천이 '같은 곳'으로 빠져 구멍이 남
// 그래서 여기선
//  1) 편집본을 기본 몸 크기로 늘림 (편집본 = 기본 몸을 그대로 줄인 크기 — 겹쳐 보고 확인)
//  2) 후보 = 목~엉덩이 줄(y 900~1760)의 그림 픽셀 중 '기본 몸과 같고 기본 몸에서 천(흰 티·회색 쇼츠)이 아닌 곳'(팔·다리·선)을 뺀 것
//  3) 나누기: 맨살(기본 피부 색 비율) → skin · 아주 어두운 선(max<120) → fixed · 흰~회색 천 → mask(밝기 회색, 옷 색 곱하기) · 그 밖의 색(빨강·호피) → fixed
//  4) 쇼츠 빼기: 천 덩어리(선으로 나뉜) 중 가슴 높이(y 1350)까지 안 올라오는 것 = 기본 몸 쇼츠 → 버림, 그 옆 선도 (상의보다 쇼츠에 가까우면) 버림
//  5) 템플릿 1024×1536 (extract-layer 와 같은 배율·자리) → <out>/<name>_{mask,skin,fixed}.png + <name>.json
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1]]] : a), []));
const BASE = args.base || 'docs/art-ref/nana-base-blank-v1.png', EDIT = args.edit, NAME = args.name, OUT = args.out || 'public/doll';
if (!EDIT || !NAME) { console.error('사용법: --edit 편집본 --name top-<id>'); process.exit(1); }
const T = { w: 1024, h: 1536, foot: [512, 1480], headTop: 196 };
const Y0 = 900, Y1 = 1760, CHEST = 1350;

const bi = await sharp(BASE).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = bi.info.width, H = bi.info.height, b = bi.data;
const e = await sharp(EDIT).resize(W, H, { fit: 'fill' }).ensureAlpha().raw().toBuffer();
// 기본 몸 → 템플릿 (extract-layer 와 같은 계산)
let by0 = H, by1 = -1, bx0 = W, bx1 = -1;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 3; if (!(b[i] > 232 && b[i + 1] > 232 && b[i + 2] > 232)) { if (y < by0) by0 = y; if (y > by1) by1 = y; if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; } }
const st = (T.foot[1] - T.headTop) / (by1 - by0), bcx = (bx0 + bx1) / 2;

const lum = (r, g, bl) => 0.3 * r + 0.59 * g + 0.11 * bl;
const isSkin = (r, g, bl) => r > 120 && Math.abs(g / r - 0.69) < 0.09 && Math.abs(bl / r - 0.585) < 0.09;
const isCloth = (r, g, bl) => Math.max(r, g, bl) - Math.min(r, g, bl) < 34 && lum(r, g, bl) >= 110;
const N = W * H, cls = new Uint8Array(N); // 0 없음 · 1 skin · 2 line(fixed) · 3 cloth(mask) · 4 color(fixed)
for (let y = Y0; y < Y1; y++) for (let x = 0; x < W; x++) {
  const p = y * W + x, j = p * 4, i = p * 3;
  if (e[j + 3] < 128) continue;
  const r = e[j], g = e[j + 1], bl = e[j + 2];
  const same = Math.abs(r - b[i]) + Math.abs(g - b[i + 1]) + Math.abs(bl - b[i + 2]) < 40;
  const baseCloth = isCloth(b[i], b[i + 1], b[i + 2]) && !(b[i] > 232 && b[i + 1] > 232 && b[i + 2] > 232 && y > 1700);
  if (same && !baseCloth) continue; // 안 바뀐 팔·다리·선
  cls[p] = isSkin(r, g, bl) ? 1 : Math.max(r, g, bl) < 120 ? 2 : isCloth(r, g, bl) ? 3 : 4; // 선 = 아주 어두운 곳만 (짙은 빨강 같은 고정 색은 4)
  if (cls[p] === 1 && isSkin(b[i], b[i + 1], b[i + 2])) cls[p] = 0; // 원래 맨살 = 몸이 그림
}
// 천 덩어리 (선·맨살로 나뉨) — 가슴 높이까지 안 올라오면 쇼츠
const comp = new Int32Array(N).fill(-1), keep = [];
for (let p = 0; p < N; p++) if ((cls[p] === 3 || cls[p] === 4) && comp[p] < 0) {
  const id = keep.length, q = [p]; comp[p] = id; let top = H;
  while (q.length) {
    const c = q.pop(), cy = (c / W) | 0; if (cy < top) top = cy;
    for (const n of [c - 1, c + 1, c - W, c + W]) if ((cls[n] === 3 || cls[n] === 4) && comp[n] < 0) { comp[n] = id; q.push(n); }
  }
  keep.push(top < CHEST);
}
// 선·맨살: 가까운 천 덩어리가 상의면 남김 (BFS 거리)
const near = new Int32Array(N).fill(-1), dist = new Uint16Array(N).fill(65535), q = [];
for (let p = 0; p < N; p++) if (comp[p] >= 0) { near[p] = comp[p]; dist[p] = 0; q.push(p); }
for (let h = 0; h < q.length; h++) {
  const c = q[h]; if (dist[c] >= 40) continue;
  for (const n of [c - 1, c + 1, c - W, c + W]) if (n >= 0 && n < N && dist[n] === 65535 && cls[n]) { dist[n] = dist[c] + 1; near[n] = near[c]; q.push(n); }
}
let cut = 0;
for (let p = 0; p < N; p++) if (cls[p]) {
  const k = near[p];
  if (k < 0 ? cls[p] !== 1 : !keep[k]) { cls[p] = 0; cut++; }
}
// 지우개: 기본 몸의 흰 티(천)·그 테두리 선인데 편집본에선 배경인 곳 → 몸 레이어에서 지움 (상의가 기본 티보다 좁을 때 티가 삐져나오지 않게)
const baseCloth = new Uint8Array(N);
for (let y = Y0; y < 1640; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 3; if (isCloth(b[i], b[i + 1], b[i + 2]) && !(b[i] > 232 && b[i + 1] > 232 && b[i + 2] > 232 && x < 200)) baseCloth[y * W + x] = 1; }
const erase = new Uint8Array(N);
for (let y = Y0; y < 1640; y++) for (let x = 6; x < W - 6; x++) {
  const p = y * W + x, i = p * 3;
  if (e[p * 4 + 3] >= 128) continue;
  if (b[i] > 232 && b[i + 1] > 232 && b[i + 2] > 232) continue; // 기본 몸도 배경
  let nearCloth = baseCloth[p];
  if (!nearCloth && lum(b[i], b[i + 1], b[i + 2]) < 110) for (let d = -6; d <= 6 && !nearCloth; d++) nearCloth = baseCloth[p + d] || baseCloth[p + d * W];
  if (nearCloth) erase[p] = 1;
}
// 밝기 기준 (extract-layer 와 같음): 맨살 = 기본 피부 밝기 0.902 → 흰색, 천 = 천 밝기 92% → 흰색
const vOf = (j) => Math.max(e[j], e[j + 1], e[j + 2]) / 255;
const cv = []; for (let p = 0; p < N; p += 3) if (cls[p] === 3) cv.push(vOf(p * 4));
cv.sort((a, b) => a - b);
const clothRef = cv[Math.floor(cv.length * 0.92)] || 1, skinRef = 0.902;
// 템플릿으로
const layers = { mask: new Uint8Array(T.w * T.h * 4), skin: new Uint8Array(T.w * T.h * 4), fixed: new Uint8Array(T.w * T.h * 4), erase: new Uint8Array(T.w * T.h * 4) };
let nErase = 0;
for (let ty = 0; ty < T.h; ty++) for (let tx = 0; tx < T.w; tx++) {
  const x = Math.round(bcx + (tx - T.foot[0]) / st), y = Math.round(by1 + (ty - T.foot[1]) / st);
  if (x < 0 || y < 0 || x >= W || y >= H) continue;
  const p = y * W + x, c = cls[p];
  if (erase[p]) { const o = (ty * T.w + tx) * 4; layers.erase[o + 3] = 255; nErase++; }
  if (!c) continue;
  const j = p * 4, o = (ty * T.w + tx) * 4, r = e[j], g = e[j + 1], bl = e[j + 2];
  const a = e[j + 3];
  if (c === 3 || c === 1) { const gr = Math.round(255 * Math.min(1, vOf(j) / (c === 1 ? skinRef : clothRef))); const t = c === 1 ? layers.skin : layers.mask; t[o] = t[o + 1] = t[o + 2] = gr; t[o + 3] = a; }
  else { const t = layers.fixed; t[o] = r; t[o + 1] = g; t[o + 2] = bl; t[o + 3] = a; }
}
for (const k of ['mask', 'skin', 'fixed', ...(nErase ? ['erase'] : [])]) await sharp(Buffer.from(layers[k]), { raw: { width: T.w, height: T.h, channels: 4 } }).png().toFile(path.join(OUT, `${NAME}_${k}.png`));
fs.writeFileSync(path.join(OUT, `${NAME}.json`), JSON.stringify({ name: NAME, kind: 'item', tool: 'server/tools/top-wear.mjs', base: BASE, edit: EDIT, template: { scale: +st.toFixed(4), headTop: T.headTop, foot: T.foot } }, null, 2));
if (!nErase) fs.rmSync(path.join(OUT, `${NAME}_erase.png`), { force: true });
console.log(NAME, '지우개', nErase, 'st', st.toFixed(4), '쇼츠·잔조각 지움', cut, '천 덩어리', keep.length, '상의', keep.filter(Boolean).length);
