// 벚꽃나무·꽃밭 4장의 구멍 메우기.  실행(저장소 루트): node docs/art-ref/nature-fix/fix.cjs [저장 폴더]
// 항상 고치기 전 커밋(BASE)의 그림에서 시작하므로 여러 번 돌려도 결과가 같아요. 저장 폴더를 안 주면 public/nature 에 써요.
const path = require('path'), { execFileSync } = require('child_process');
const { ROOT, sharp, NAMES, A, N4, load, comps, analyse } = require('./lib.cjs');
const BASE = 'd154e6dc';
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'public/nature'));
// 원래 뚫려 있어야 하는 틈(그 안의 한 점). 나무의 넓은 틈은 lib.cjs 가 저절로 남겨요
const KEEP = { flowerbed: [[166, 36]] };
// 잎·꽃·줄기 사이에 남은 흰 배경 조각(그 안의 한 점, 필요하면 번질 거리 — 기본 6). 여기서 번져 나가며 흰 칸만 찾음
const WHITE = {
  'tree-sakura': [[244, 285]],
  'tree-sakura-snow': [[247, 292]],
  flowerbed: [[217, 39], [324, 44], [316, 46], [305, 48], [314, 64]],
  'flowerbed-snow': [[120, 53], [158, 25, 4.5], [172, 40, 3.2], [324, 48], [303, 53], [385, 102]],
};
// 주변에 진한 선이 남아 있지 않을 때 섞는 선 색
const LINE = { tree: [146, 74, 84], bed: [112, 66, 54], throat: [132, 50, 62] }; // throat = 히비스커스 속
const luma = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;

async function fix(name) {
  const src = execFileSync('git', ['-C', ROOT, 'cat-file', 'blob', `${BASE}:public/nature/${name}.webp`], { maxBuffer: 1e8 });
  const im = await load(src), { d, w, h } = im, n = w * h, o = Buffer.from(d);
  const a = analyse(im, name), tree = name.startsWith('tree'), line = tree ? LINE.tree : LINE.bed;
  // 바깥과 이어진 칸은 건드리지 않음
  for (const c of a.all) if (c.edge) for (const i of c.px) a.fill[i] = 0;
  for (const [x, y] of KEEP[name] || []) {
    const c = a.all.find((q) => q.px.includes(y * w + x));
    if (!c || c.edge) throw new Error(`${name}: 남길 틈을 못 찾음 ${x},${y}`);
    for (const i of c.px) a.fill[i] = 0;
  }
  const throat = new Uint8Array(n);
  if (!tree) for (const c of a.all) if (!c.edge && c.px.length > 150) for (const i of c.px) throat[i] = 1;
  const white = new Float32Array(n), whiteLine = new Map();
  const lum = (i) => luma(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
  for (const [sx, sy, reach = 6] of WHITE[name] || []) {
    // 푸른 눈·보라 꽃(B>R), 초록 잎(R-B 큼)은 흰 조각이 아님
    const pale = (i) => !a.empty[i] && !a.fill[i] && d[i * 4 + 2] <= d[i * 4] + 8 && d[i * 4 + 2] - d[i * 4 + 1] < 27 && d[i * 4] - d[i * 4 + 2] < 80 && !(d[i * 4 + 1] > d[i * 4] - 20 && d[i * 4] - d[i * 4 + 2] > 45);
    const box = (r) => { const q = []; for (let y = sy - r; y <= sy + r; y++) for (let x = sx - r; x <= sx + r; x++) if (x >= 0 && y >= 0 && x < w && y < h) q.push(y * w + x); return q; };
    const seed = box(1).filter(pale).sort((p, q) => lum(q) - lum(p))[0];
    if (seed === undefined) throw new Error(`${name}: 흰 조각을 못 찾음 ${sx},${sy}`);
    const dark = box(5).filter((i) => !a.empty[i] && !a.fill[i]).sort((p, q) => lum(p) - lum(q)).slice(0, 10);
    const c = [0, 1, 2].map((k) => dark.reduce((t, i) => t + d[i * 4 + k], 0) / dark.length), L0 = luma(...c), cutL = L0 + (lum(seed) - L0) * 0.45;
    const q = [seed], hit = new Set(q);
    for (let k = 0; k < q.length; k++) for (const [p, r] of N4) {
      const j = q[k] + p + r * w, x = j % w, y = (j / w) | 0;
      if (!hit.has(j) && Math.hypot(x - sx, y - sy) <= reach && pale(j) && lum(j) > cutL) { hit.add(j); q.push(j); }
    }
    for (const i of q) { white[i] = 1; whiteLine.set(i, c); }
    // 둘레 한 칸은 흰빛이 번진 만큼만 어둡게
    for (const i of q) for (const [p, r] of N4) { const j = i + p + r * w; if (!hit.has(j) && pale(j) && !white[j]) { white[j] = Math.min(0.8, Math.max(0.01, (lum(j) - L0) / (lum(seed) - L0))); whiteLine.set(j, c); } }
  }
  const todo = Uint8Array.from(a.fill, (v, i) => (v || white[i] ? 1 : 0));
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : y * w + x);
  for (let i = 0; i < n; i++) {
    if (!todo[i]) continue;
    if (white[i]) { const c = whiteLine.get(i); for (let k = 0; k < 3; k++) o[i * 4 + k] = Math.round(d[i * 4 + k] * (1 - white[i]) + c[k] * white[i]); continue; }
    const x = i % w, y = (i / w) | 0, near = [];
    for (let r = 7; near.length < 12 && r <= 15; r += 4) { near.length = 0;
      for (let b = -r; b <= r; b++) for (let e = -r; e <= r; e++) { const j = at(x + e, y + b); if (j >= 0 && !todo[j] && !a.empty[j]) near.push(j); } }
    // 가까운 곳에서 가장 진한 칸들 = 살아 있는 선
    near.sort((p, q) => luma(d[p * 4], d[p * 4 + 1], d[p * 4 + 2]) - luma(d[q * 4], d[q * 4 + 1], d[q * 4 + 2]));
    const top = near.slice(0, Math.max(4, Math.round(near.length * 0.1))), c = [0, 1, 2].map((k) => top.reduce((s, j) => s + d[j * 4 + k], 0) / top.length);
    const m = Math.min(0.75, Math.max(0, (luma(...c) - 95) / 60)); // 밝을수록 선 색을 더 섞음
    let v = c.map((q, k) => q * (1 - m) + (throat[i] ? LINE.throat : line)[k] * m);
    if (throat[i]) v = v.map((q, k) => q * 0.4 + LINE.throat[k] * 0.6);
    // 그림과 맞닿은 칸은 이웃 색을 조금 섞어 계단을 줄임
    const nb = N4.map(([p, q]) => at(x + p, y + q)).filter((j) => j >= 0 && !todo[j] && !a.empty[j]);
    if (nb.length) v = v.map((q, k) => q * 0.72 + (nb.reduce((s, j) => s + d[j * 4 + k], 0) / nb.length) * 0.28);
    // 반투명하게 남은 칸은 남은 색을 살림
    const al = d[i * 4 + 3] / 255;
    for (let k = 0; k < 3; k++) o[i * 4 + k] = Math.round(d[i * 4 + k] * al + v[k] * (1 - al));
    o[i * 4 + 3] = 255;
  }
  // 바깥에 떨어진 점: 거의 안 보이는 티끌(알파 8 이하)과 본체에서 떨어진 8칸 이하 조각. 색은 두고 알파만 0
  const dust = new Uint8Array(n), outside = new Uint8Array(n);
  for (const c of a.all) if (c.edge) for (const i of c.px) outside[i] = 1;
  for (const c of comps(Uint8Array.from({ length: n }, (_, i) => d[i * 4 + 3] > 0), w, h).sort((p, q) => q.px.length - p.px.length).slice(1))
    if (c.px.every((i) => outside[i] && d[i * 4 + 3] <= 8)) for (const i of c.px) dust[i] = 1;
  for (const c of comps(Uint8Array.from(a.empty, (v) => 1 - v), w, h))
    if (c.px.length <= 8 && c.px.every((i) => N4.every(([p, q]) => { const j = at((i % w) + p, ((i / w) | 0) + q); return j < 0 || outside[j] || !a.empty[j]; }))) for (const i of c.px) dust[i] = 1;
  for (let i = 0; i < n; i++) if (dust[i]) o[i * 4 + 3] = 0;

  const file = path.join(OUT, name + '.webp');
  await sharp(o, { raw: { width: w, height: h, channels: 4 } }).webp({ lossless: true, exact: true, effort: 6 }).toFile(file);
  // 다시 읽어 확인: 의도한 칸 말고는 한 칸도 바뀌면 안 됨
  const re = await load(file); let bad = 0, filled = 0, wh = 0, du = 0, rgb0 = 0;
  for (let i = 0; i < n; i++) {
    const diff = [0, 1, 2, 3].some((k) => re.d[i * 4 + k] !== d[i * 4 + k]);
    if (a.fill[i]) filled++; else if (white[i]) wh++; else if (dust[i]) du++; else if (diff) bad++;
    if (d[i * 4 + 3] === 0 && !todo[i] && [0, 1, 2].some((k) => re.d[i * 4 + k] !== d[i * 4 + k])) rgb0++;
  }
  const count = (q, t) => { const e = new Uint8Array(n); for (let i = 0; i < n; i++) e[i] = q.d[i * 4 + 3] < t ? 1 : 0; const c = comps(e, w, h).filter((z) => !z.edge); return [c.reduce((s, z) => s + z.px.length, 0), c.length]; };
  const r = { name, size: `${re.w}x${re.h}`, sameSize: re.w === w && re.h === h, before128: count(im, 128), after128: count(re, 128), before200: count(im, A), after200: count(re, A), filled, whiteFixed: wh, dust: du, unintendedChanged: bad, transparentRgbChanged: rgb0 };
  console.log(JSON.stringify(r));
  if (bad || rgb0 || !r.sameSize) throw new Error(name + ': 의도하지 않은 변경');
}
module.exports = { BASE };
if (require.main === module) (async () => { const t = Date.now(); await Promise.all(NAMES.map(fix)); console.log('초', (Date.now() - t) / 1000); })().catch((e) => { console.error(e.message); process.exit(1); });
