// 👗 기획 23 W 옷·잡화 편집본 → 2D 종이인형 레이어 (저장소 맨 위에서)
//   NODE_PATH=server/node_modules node server/tools/wear-layer.mjs --kind <top|bottom|dress|shoes|legs|acc|neck|hand> --edit <edit-wear-*.png|webp> --name <파일 이름> [--base docs/art-ref/nana-base-blank-v1.png] [--out public/doll]
// 편집본 = 기본 몸(B1, 흰 티·회색 쇼츠)에 그 옷을 입힌 그림 (크기가 달라도 기본 몸 크기로 늘림 — 같은 그림을 줄인 것)
//
// 두 가지 방식
//  · 옷(top·bottom·dress): 기본 몸도 흰 티·회색 쇼츠를 입고 있어 '기본 몸과 다른 곳'만 뽑으면 흰 옷에 구멍이 남
//    → 칸 범위 안의 '천' 픽셀은 바뀌지 않았어도 후보, 선으로 나뉜 천 덩어리 중 이 칸 옷이 아닌 것(기본 티·쇼츠)을 위치로 버림
//  · 잡화(shoes·legs·acc·neck·hand): 기본 몸과 다른 곳만 후보, 아주 작은 조각(업스케일 잡티)은 버림
// 나누기: 맨살(기본 피부 색 비율) → skin · 아주 어두운 선(max<120) → fixed · 흰~회색 천 → mask(밝기 회색, 옷 색 곱하기) · 그 밖의 색 → fixed
// 지우개(_erase): 기본 몸의 티·쇼츠가 이 옷 밖으로 삐져나오는 곳(편집본에선 배경) → 몸 그릴 때 지움
// 템플릿 1024×1536 (extract-layer 와 같은 배율·자리) → <out>/<name>_{mask,skin,fixed[,erase]}.png + <name>.json
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1]]] : a), []));
const BASE = args.base || 'docs/art-ref/nana-base-blank-v1.png', EDIT = args.edit, NAME = args.name, OUT = args.out || 'public/doll', KIND = args.kind || 'top';
// 칸마다: y 범위(기본 몸 1696×2528 좌표), 옷/잡화, 남길 덩어리, 지우개 범위
// 기본 몸: 흰 티 y≈1000~1590 · 회색 쇼츠 y≈1580~1800 · 무릎 아래 맨다리 · 발 y≥2170
const KINDS = {
  // sameSkip: 안 바뀐 기본 천을 후보에서 빼는 곳 — 상의는 티 밑단 아래(쇼츠), 하의는 티 밑단 위(티)
  // split: 한 덩어리가 위(A: y<a)와 아래(B: y≥b) 둘 다에 걸치면(크롭 옆선이 쇼츠에 닿는 등) 색 경계를 넘기 어렵게 한 최단거리로 둘로 나눔, keepA = 위쪽을 남김
  top: { y: [900, 1760], garment: true, keep: (c) => c.top < 1350, erase: [900, 1640], sameSkip: (y) => y >= 1575, split: { a: 1300, b: 1640, keepA: true }, belly: [1300, 1580] },
  // belly: 편집본이 쇼츠를 높게 그린 크롭 — 버린 쇼츠 자리 중 기본 몸에선 티였던 곳(y 범위)은 맨살(배)로 채움 (안 채우면 몸의 회색 티가 보임)
  bottom: { y: [1250, 2528], garment: true, keep: (c) => c.top >= 1450 || c.bot >= 1620, dropSame: 1560, erase: [1560, 2528], sameSkip: (y) => y < 1560, split: { a: 1330, b: 1700, keepA: false } },
  dress: { y: [900, 2000], garment: true, keep: () => true, dropSame: 1560, erase: [900, 2000] }, // 원피스 밑단은 무릎 위 (아래 다리·발은 몸 그림)
  // 신발·양말: 기본 몸 발에 흰 양말 모양이 있어서 발(y≥2150)은 안 바뀐 천도 후보 (흰 신발 속이 비지 않게)
  shoes: { y: [1820, 2528], minPx: 150, clothFrom: 2150 },
  legs: { y: [1790, 2528], minPx: 150, clothFrom: 2150 },
  acc: { y: [0, 1050], minPx: 150, lineDrop: true },
  neck: { y: [600, 1500], minPx: 60, lineDrop: true },
  hand: { y: [700, 2528], minPx: 150, lineDrop: true }, // lineDrop: 선만 있는 조각 버림 (망사 스타킹은 선뿐이라 양말 칸은 안 함)
};
const K = KINDS[KIND];
if (!EDIT || !NAME || !K) { console.error('사용법: --kind ' + Object.keys(KINDS).join('|') + ' --edit 편집본 --name 이름'); process.exit(1); }
const T = { w: 1024, h: 1536, foot: [512, 1480], headTop: 196 };
const [Y0, Y1] = K.y;

const bi = await sharp(BASE).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = bi.info.width, H = bi.info.height, b = bi.data;
const e = await sharp(EDIT).resize(W, H, { fit: 'fill' }).ensureAlpha().raw().toBuffer();
// 기본 몸 → 템플릿 (extract-layer 와 같은 계산)
let by0 = H, by1 = -1, bx0 = W, bx1 = -1;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 3; if (!(b[i] > 232 && b[i + 1] > 232 && b[i + 2] > 232)) { if (y < by0) by0 = y; if (y > by1) by1 = y; if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; } }
const st = (T.foot[1] - T.headTop) / (by1 - by0), bcx = (bx0 + bx1) / 2;

const lum = (r, g, bl) => 0.3 * r + 0.59 * g + 0.11 * bl;
// 맨살: 기본 피부 색 비율 근처만 (넓히면 호피 황갈색이 살로 잡힘)
const isSkin = (r, g, bl) => r > 120 && Math.abs(g / r - 0.69) < 0.09 && Math.abs(bl / r - 0.585) < 0.09;
const isCloth = (r, g, bl) => Math.max(r, g, bl) - Math.min(r, g, bl) < 34 && lum(r, g, bl) >= 110;
const isBg = (i) => b[i] > 232 && b[i + 1] > 232 && b[i + 2] > 232;
const N = W * H, cls = new Uint8Array(N), same = new Uint8Array(N), thick = new Uint8Array(N); // cls 0 없음 · 1 skin · 2 line(fixed) · 3 cloth(mask) · 4 color(fixed)
for (let y = Y0; y < Y1; y++) for (let x = 0; x < W; x++) {
  const p = y * W + x, j = p * 4, i = p * 3;
  if (e[j + 3] < 128) continue;
  const r = e[j], g = e[j + 1], bl = e[j + 2];
  let sm = Math.abs(r - b[i]) + Math.abs(g - b[i + 1]) + Math.abs(bl - b[i + 2]) < 40;
  // 잡화: 업스케일로 기본 몸 선이 1~2px 어긋난 것도 '안 바뀜' (둘레 2px 안에 같은 색이 있으면)
  if (!sm && !K.garment) for (let dy = -2; dy <= 2 && !sm; dy++) for (let dx = -2; dx <= 2 && !sm; dx++) {
    const ii = ((y + dy) * W + x + dx) * 3;
    if (ii >= 0 && ii < b.length) sm = Math.abs(r - b[ii]) + Math.abs(g - b[ii + 1]) + Math.abs(bl - b[ii + 2]) < 40;
  }
  const baseCloth = isCloth(b[i], b[i + 1], b[i + 2]) && !(isBg(i) && y > 1700);
  // 발: 기본 몸 흰 양말은 배경색과 거의 같아 baseCloth 로 못 잡음 → 편집본 쪽이 천이면(편집본은 배경이 투명) 후보
  const footCloth = K.clothFrom && y >= K.clothFrom && isCloth(r, g, bl);
  if (sm && (!(K.garment && baseCloth) || K.sameSkip?.(y)) && !footCloth) continue; // 안 바뀐 팔·다리·선 (옷 칸은 기본 천도 후보)
  same[p] = sm ? 1 : 0;
  cls[p] = isSkin(r, g, bl) ? 1 : Math.max(r, g, bl) < 120 ? 2 : isCloth(r, g, bl) ? 3 : 4; // 선 = 아주 어두운 곳만 (짙은 빨강 같은 고정 색은 4)
  if (cls[p] === 1 && isSkin(b[i], b[i + 1], b[i + 2])) cls[p] = 0; // 원래 맨살 = 몸이 그림
}
// 두꺼운 어두운 곳 = 검정 천(블랙 원피스·레더) → 선이 아니라 고정 색(4). 반지름 R 로 깎아도 남는 곳을 다시 R 만큼 키움
{
  const R = 4, D = new Uint8Array(N), tmp = new Uint8Array(N), E = new Uint8Array(N);
  for (let p = 0; p < N; p++) D[p] = cls[p] === 2 ? 1 : 0;
  const box = (src, dst, horiz, op) => { // op 0 = 깎기(min) · 1 = 키우기(max), 가로/세로 따로
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let v = op ? 0 : 1;
      for (let d = -R; d <= R; d++) {
        const xx = horiz ? x + d : x, yy = horiz ? y : y + d;
        const a = xx < 0 || yy < 0 || xx >= W || yy >= H ? 0 : src[yy * W + xx];
        if (op ? a : !a) { v = op ? 1 : 0; break; }
      }
      dst[y * W + x] = v;
    }
  };
  box(D, tmp, true, 0); box(tmp, E, false, 0); box(E, tmp, true, 1); box(tmp, E, false, 1);
  let n = 0; for (let p = 0; p < N; p++) if (D[p] && E[p]) { cls[p] = 4; thick[p] = 1; n++; }
  console.error('두꺼운 검정 →고정 색', n);
}
let cut = 0, nComp = 0, nKeep = 0;
if (K.garment) {
  // 천 덩어리 (선·맨살로 나뉨) — 칸 규칙으로 이 옷인지 가름
  // 덩어리 = 천(3) · 밝은 고정 색 · 두꺼운 검정. 선 둘레의 중간 밝기 갈색(4)은 이음매가 되면 쇼츠가 상의에 붙어 버려서 뺌
  const member0 = (p) => cls[p] === 3 || (cls[p] === 4 && (thick[p] || Math.max(e[p * 4], e[p * 4 + 1], e[p * 4 + 2]) >= 170));
  // 2px 깎은 것으로 덩어리를 나눔 — 선 둘레 밝은 테두리 한두 줄이 소매 끝과 쇼츠를 잇는 다리가 되지 않게 (나머지는 아래 BFS 가 가까운 덩어리에 붙임)
  const M = new Uint8Array(N);
  for (let p = 0; p < N; p++) if (member0(p)) M[p] = 1;
  const ME = new Uint8Array(N);
  for (let p = 2 * W; p < N - 2 * W; p++) if (M[p] && M[p - 1] && M[p + 1] && M[p - 2] && M[p + 2] && M[p - W] && M[p + W] && M[p - 2 * W] && M[p + 2 * W]) ME[p] = 1;
  const member = (p) => ME[p] === 1;
  const comp = new Int32Array(N).fill(-1), keep = [];
  for (let p = 0; p < N; p++) if (member(p) && comp[p] < 0) {
    const id = keep.length, q = [p]; comp[p] = id; let top = H, bot = 0, n = 0, ns = 0;
    while (q.length) {
      const c = q.pop(), cy = (c / W) | 0; if (cy < top) top = cy; if (cy > bot) bot = cy; n++; ns += same[c];
      for (const m of [c - 1, c + 1, c - W, c + W]) if (member(m) && comp[m] < 0) { comp[m] = id; q.push(m); }
    }
    let k = K.keep({ top, bot });
    if (k && K.dropSame && top >= K.dropSame && ns > n * 0.85) k = false; // 안 바뀐 쇼츠 조각
    keep.push(k);
  }
  nComp = keep.length; nKeep = keep.filter(Boolean).length;
  // 픽셀마다 남길지 (기본 = 덩어리 규칙). 위·아래에 다 걸친 덩어리는 나눔
  const pk = new Int8Array(N).fill(-1);
  for (let p = 0; p < N; p++) if (comp[p] >= 0) pk[p] = keep[comp[p]] ? 1 : 0;
  if (K.split) {
    const { a, b, keepA } = K.split;
    const span = new Map(); // comp → [top, bot]
    for (let p = 0; p < N; p++) if (comp[p] >= 0) { const y = (p / W) | 0, t = span.get(comp[p]); if (!t) span.set(comp[p], [y, y]); else { if (y < t[0]) t[0] = y; if (y > t[1]) t[1] = y; } }
    const mixed = new Set([...span].filter(([, [t, bt]]) => t < a && bt >= b).map(([id]) => id));
    if (mixed.size) {
      // 다익스트라 (이진 힙): 한 걸음 1, 이웃과 색 차이가 크면(선·경계) 80 더
      const cost = new Float32Array(N).fill(Infinity), side = new Uint8Array(N);
      const heap = [], push = (c, p) => { heap.push([c, p]); let i = heap.length - 1; while (i) { const j = (i - 1) >> 1; if (heap[j][0] <= heap[i][0]) break; [heap[i], heap[j]] = [heap[j], heap[i]]; i = j; } };
      const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } } return top; };
      for (let p = 0; p < N; p++) if (mixed.has(comp[p])) { const y = (p / W) | 0; if (y < a || y >= b) { cost[p] = 0; side[p] = y < a ? 1 : 2; push(0, p); } }
      while (heap.length) {
        const [c, p] = pop(); if (c > cost[p]) continue;
        for (const m of [p - 1, p + 1, p - W, p + W]) {
          if (comp[m] !== comp[p]) continue;
          const d = Math.abs(e[p * 4] - e[m * 4]) + Math.abs(e[p * 4 + 1] - e[m * 4 + 1]) + Math.abs(e[p * 4 + 2] - e[m * 4 + 2]);
          const nc = c + 1 + (d > 30 ? 80 : 0);
          if (nc < cost[m]) { cost[m] = nc; side[m] = side[p]; push(nc, m); }
        }
      }
      for (let p = 0; p < N; p++) if (mixed.has(comp[p]) && side[p]) pk[p] = (side[p] === 1) === keepA ? 1 : 0;
    }
  }
  // 선·맨살: 가까운 천 픽셀이 이 옷이면 남김 (BFS 거리)
  const near = new Int32Array(N).fill(-1), dist = new Uint16Array(N).fill(65535), q = [];
  for (let p = 0; p < N; p++) if (pk[p] >= 0) { near[p] = pk[p]; dist[p] = 0; q.push(p); }
  for (let h = 0; h < q.length; h++) {
    const c = q[h]; if (dist[c] >= 40) continue;
    for (const m of [c - 1, c + 1, c - W, c + W]) if (m >= 0 && m < N && dist[m] === 65535 && cls[m]) { dist[m] = dist[c] + 1; near[m] = near[c]; q.push(m); }
  }
  for (let p = 0; p < N; p++) if (cls[p]) {
    const k = near[p];
    if (k < 0 ? cls[p] !== 1 : !k) {
      const y = (p / W) | 0, i = p * 3;
      cls[p] = K.belly && y >= K.belly[0] && y < K.belly[1] && isCloth(b[i], b[i + 1], b[i + 2]) && !isBg(i) ? 5 : 0; // 5 = 배 맨살 채움
      cut++;
    }
  }
} else {
  // 잡화: 바뀐 픽셀 덩어리(8방향) 중 작은 잡티 버림
  const seen = new Uint8Array(N);
  for (let p = 0; p < N; p++) if (cls[p] && !seen[p]) {
    const q = [p], all = [p]; seen[p] = 1;
    while (q.length) {
      const c = q.pop();
      for (const m of [c - 1, c + 1, c - W, c + W, c - W - 1, c - W + 1, c + W - 1, c + W + 1]) if (m >= 0 && m < N && cls[m] && !seen[m]) { seen[m] = 1; q.push(m); all.push(m); }
    }
    nComp++;
    const lines = all.reduce((a, c) => a + (cls[c] === 2), 0);
    // 작은 잡티 · 선만 있는 조각(옷깃·목선이 살짝 어긋난 것)은 버림
    if (all.length < K.minPx || (K.lineDrop && lines > all.length * 0.7)) { for (const c of all) cls[c] = 0; cut += all.length; } else nKeep++;
  }
}
// 지우개: 기본 몸의 티·쇼츠(천)·그 테두리 선인데 편집본에선 배경인 곳
const baseCloth = new Uint8Array(N);
const [E0, E1] = K.erase || K.y;
for (let y = E0; y < E1; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 3; if (isCloth(b[i], b[i + 1], b[i + 2]) && !(isBg(i) && x < 200)) baseCloth[y * W + x] = 1; }
const erase = new Uint8Array(N);
for (let y = E0; y < E1; y++) for (let x = 6; x < W - 6; x++) {
  const p = y * W + x, i = p * 3;
  if (e[p * 4 + 3] >= 128) continue;
  if (isBg(i)) continue; // 기본 몸도 배경
  let nearCloth = baseCloth[p];
  if (!nearCloth && lum(b[i], b[i + 1], b[i + 2]) < 110) for (let d = -6; d <= 6 && !nearCloth; d++) nearCloth = baseCloth[p + d] || baseCloth[p + d * W];
  if (nearCloth || !K.garment) erase[p] = 1; // 잡화: 기본 몸이 있던 곳이 비면(발·손 가림 등) 그대로 지움
}
// 밝기 기준 (extract-layer 와 같음): 맨살 = 기본 피부 밝기 0.902 → 흰색, 천 = 천 밝기 92% → 흰색
const vOf = (j) => Math.max(e[j], e[j + 1], e[j + 2]) / 255;
const cv = []; for (let p = 0; p < N; p += 3) if (cls[p] === 3) cv.push(vOf(p * 4));
cv.sort((a, b) => a - b);
const clothRef = cv[Math.floor(cv.length * 0.92)] || 1, skinRef = 0.902;
// 템플릿으로
const layers = { mask: new Uint8Array(T.w * T.h * 4), skin: new Uint8Array(T.w * T.h * 4), fixed: new Uint8Array(T.w * T.h * 4), erase: new Uint8Array(T.w * T.h * 4) };
const used = { mask: 0, skin: 0, fixed: 0, erase: 0 };
for (let ty = 0; ty < T.h; ty++) for (let tx = 0; tx < T.w; tx++) {
  const x = Math.round(bcx + (tx - T.foot[0]) / st), y = Math.round(by1 + (ty - T.foot[1]) / st);
  if (x < 0 || y < 0 || x >= W || y >= H) continue;
  const p = y * W + x, c = cls[p];
  if (erase[p]) { const o = (ty * T.w + tx) * 4; layers.erase[o + 3] = 255; used.erase++; }
  if (!c) continue;
  const j = p * 4, o = (ty * T.w + tx) * 4, r = e[j], g = e[j + 1], bl = e[j + 2];
  const a = e[j + 3];
  if (c === 5) { const t = layers.skin; t[o] = t[o + 1] = t[o + 2] = 248; t[o + 3] = 255; used.skin++; continue; }
  if (c === 3 || c === 1) { const gr = Math.round(255 * Math.min(1, vOf(j) / (c === 1 ? skinRef : clothRef))); const k = c === 1 ? 'skin' : 'mask', t = layers[k]; t[o] = t[o + 1] = t[o + 2] = gr; t[o + 3] = a; used[k]++; }
  else { const t = layers.fixed; t[o] = r; t[o + 1] = g; t[o + 2] = bl; t[o + 3] = a; used.fixed++; }
}
// mask·skin·fixed 는 늘 만듦(빈 그림도 — 불러오는 쪽이 3장을 기대), erase 는 있을 때만
for (const k of ['mask', 'skin', 'fixed', ...(used.erase ? ['erase'] : [])]) await sharp(Buffer.from(layers[k]), { raw: { width: T.w, height: T.h, channels: 4 } }).png({ compressionLevel: 9 }).toFile(path.join(OUT, `${NAME}_${k}.png`));
if (!used.erase) fs.rmSync(path.join(OUT, `${NAME}_erase.png`), { force: true });
fs.writeFileSync(path.join(OUT, `${NAME}.json`), JSON.stringify({ name: NAME, kind: KIND, tool: 'server/tools/wear-layer.mjs', base: BASE, edit: EDIT, template: { scale: +st.toFixed(4), headTop: T.headTop, foot: T.foot }, px: used }, null, 2));
console.log(NAME, KIND, JSON.stringify(used), '덩어리', nComp, '남김', nKeep, '지움', cut);
