// 구멍·흰 점 찾기 (읽기만 함). fix.cjs 와 sheet.cjs 가 같이 써요.
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const sharp = require(path.join(ROOT, 'server/node_modules/sharp'));
const NAMES = ['tree-sakura', 'tree-sakura-snow', 'flowerbed', 'flowerbed-snow'];
const A = 200; // docs/tools/holes.cjs 와 같은 기준: 알파 200 미만이면 비어 있는 칸
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

const load = async (src) => {
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { d: data, w: info.width, h: info.height };
};
// 이어진 칸끼리 묶기
function comps(mask, w, h) {
  const seen = new Uint8Array(w * h), out = [];
  for (let s = 0; s < w * h; s++) {
    if (!mask[s] || seen[s]) continue;
    const px = [s]; seen[s] = 1; let edge = false;
    for (let k = 0; k < px.length; k++) {
      const x = px[k] % w, y = (px[k] / w) | 0;
      if (!x || !y || x === w - 1 || y === h - 1) edge = true;
      for (const [a, b] of N4) {
        const X = x + a, Y = y + b, j = Y * w + X;
        if (X >= 0 && Y >= 0 && X < w && Y < h && mask[j] && !seen[j]) { seen[j] = 1; px.push(j); }
      }
    }
    out.push({ px, edge });
  }
  return out;
}
const disk = (r) => { const o = []; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + 0.5) o.push([x, y]); return o; };
// 반지름 r 원이 들어가는 넓은 빈 곳
function open(mask, w, h, r) {
  const D = disk(r), o = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!mask[y * w + x]) continue;
    if (D.every(([a, b]) => { const X = x + a, Y = y + b; return X < 0 || Y < 0 || X >= w || Y >= h || mask[Y * w + X]; }))
      for (const [a, b] of D) { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < w && Y < h) o[Y * w + X] = 1; }
  }
  return o;
}
function analyse({ d, w, h }, name) {
  const tree = name.startsWith('tree'), n = w * h;
  const empty = new Uint8Array(n); for (let i = 0; i < n; i++) empty[i] = d[i * 4 + 3] < A ? 1 : 0;
  const all = comps(empty, w, h), wide = open(empty, w, h, 3);
  const fill = new Uint8Array(n), keep = new Uint8Array(n);
  for (const c of all) {
    // 진짜 빈 곳: 바깥, 그리고 나무의 가지 사이 넓은 틈. 꽃밭 안쪽의 넓은 구멍은 히비스커스 속이라 메움
    const real = c.edge || (tree && c.px.some((i) => wide[i]));
    if (!real) { for (const i of c.px) fill[i] = 1; continue; }
    // 넓은 빈 곳에서 얇은 틈으로 들어간 깊이. 깊은 것만 지워진 외곽선으로 봄(얕은 것은 원래 모양의 홈)
    const depth = new Int32Array(n).fill(-1), q = [];
    for (const i of c.px) if (wide[i]) { depth[i] = 0; q.push(i); }
    for (let k = 0; k < q.length; k++) {
      const x = q[k] % w, y = (q[k] / w) | 0;
      for (const [a, b] of N4) { const X = x + a, Y = y + b, j = Y * w + X; if (X >= 0 && Y >= 0 && X < w && Y < h && empty[j] && depth[j] < 0) { depth[j] = depth[q[k]] + 1; q.push(j); } }
    }
    const thin = new Uint8Array(n); for (const i of c.px) if (!wide[i]) thin[i] = 1;
    for (const t of comps(thin, w, h)) {
      const deep = t.px.some((i) => depth[i] >= 7 || depth[i] < 0);
      for (const i of t.px) if (deep && (depth[i] > 1 || depth[i] < 0)) fill[i] = 1; else keep[i] = 1;
    }
    for (const i of c.px) if (wide[i]) keep[i] = 1;
  }
  return { empty, fill, keep, all };
}
module.exports = { ROOT, sharp, NAMES, A, N4, load, comps, disk, analyse };
