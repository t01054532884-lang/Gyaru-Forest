// 🚶 마을 길찾기 (제작자 12/14 "건물을 뚫고 지나감"): 맵 바닥을 0.5칸 격자로 나눠 걸을 수 있는 칸만 8방향 A*
//  - 막힌 칸 = 충돌(원 c.r · 네모 c.box)에 캐릭터 반지름만큼 닿는 칸, 또는 맵 밖(clamp 가 옮기는 자리)
//  - 대각선은 양옆 두 칸이 다 비었을 때만 (건물 모서리를 안 자름) · 찾은 길은 직선으로 이을 수 있는 만큼 다듬음
//  - 누른 곳이 건물 안이면 가장 가까운 걸을 수 있는 칸으로
//  - 격자는 맵마다 한 번 만들고, 충돌 목록이 바뀌면(나무 베기 등) 다시 만듦
const CELL = 0.5;
const cache = new WeakMap();

// 충돌 하나와 점(x,z) 사이 거리가 pad 안인지
export function hitCollider(c, x, z, pad = 0) {
  if (c.box) {
    const [x0, x1, z0, z1] = c.box;
    const dx = Math.max(x0 - x, 0, x - x1), dz = Math.max(z0 - z, 0, z - z1);
    return dx * dx + dz * dz < pad * pad || (dx === 0 && dz === 0);
  }
  return c.r > 0 && Math.hypot(x - c.x, z - c.z) < c.r + pad;
}
// 네모 충돌 밖으로 밀어내기 (원은 main.js pushOut)
export function pushOutBox(pos, box, rad) {
  const [x0, x1, z0, z1] = box;
  const cx = Math.max(x0, Math.min(x1, pos.x)), cz = Math.max(z0, Math.min(z1, pos.z));
  const dx = pos.x - cx, dz = pos.z - cz, d = Math.hypot(dx, dz);
  if (d >= rad) return;
  if (d > 1e-4) {
    pos.x = cx + (dx / d) * rad;
    pos.z = cz + (dz / d) * rad;
    return;
  }
  // 네모 안에 들어와 버림 → 가장 가까운 변 밖으로
  const opts = [[pos.x - x0, -1, 0], [x1 - pos.x, 1, 0], [pos.z - z0, 0, -1], [z1 - pos.z, 0, 1]].sort((a, b) => a[0] - b[0]);
  const [, sx, sz] = opts[0];
  if (sx) pos.x = sx < 0 ? x0 - rad : x1 + rad;
  else pos.z = sz < 0 ? z0 - rad : z1 + rad;
}

function sig(map) {
  let n = 0;
  for (const c of map.colliders) if (c.box || c.r > 0) n++;
  return `${map.colliders.length}:${n}`;
}

function build(map, rad) {
  // 걷는 범위: clamp 로 안 옮겨지는 곳. 대략 ±40 안을 훑어 범위를 잡음
  const P = { x: 0, y: 0, z: 0 };
  const inside = (x, z) => {
    P.x = x; P.z = z;
    map.clamp(P);
    return Math.abs(P.x - x) < 1e-6 && Math.abs(P.z - z) < 1e-6;
  };
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let x = -40; x <= 40; x += 1) for (let z = -40; z <= 40; z += 1) if (inside(x, z)) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
  }
  if (x0 > x1) return null;
  x0 -= 1; z0 -= 1; x1 += 1; z1 += 1;
  const W = Math.ceil((x1 - x0) / CELL) + 1, H = Math.ceil((z1 - z0) / CELL) + 1;
  const free = new Uint8Array(W * H);
  const cols = map.colliders.filter((c) => c.box || c.r > 0);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = x0 + i * CELL, z = z0 + j * CELL;
    if (!inside(x, z)) continue;
    let ok = true;
    for (const c of cols) if (hitCollider(c, x, z, rad)) { ok = false; break; }
    free[j * W + i] = ok ? 1 : 0;
  }
  return { x0, z0, W, H, free, sig: sig(map) };
}

function grid(map, rad) {
  let g = cache.get(map);
  if (!g || g.sig !== sig(map)) {
    g = build(map, rad);
    if (g) cache.set(map, g);
  }
  return g;
}

const cellOf = (g, x, z) => [Math.round((x - g.x0) / CELL), Math.round((z - g.z0) / CELL)];
const ok = (g, i, j) => i >= 0 && j >= 0 && i < g.W && j < g.H && g.free[j * g.W + i] === 1;

// (i,j) 에서 가장 가까운 걸을 수 있는 칸 (넓혀 가며 찾기)
function nearestFree(g, i, j) {
  if (ok(g, i, j)) return [i, j];
  for (let r = 1; r < 60; r++) {
    let best = null, bd = Infinity;
    for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) !== r || !ok(g, i + di, j + dj)) continue;
      const d = di * di + dj * dj;
      if (d < bd) { bd = d; best = [i + di, j + dj]; }
    }
    if (best) return best;
  }
  return null;
}

// 두 점 사이 직선이 걸을 수 있는 칸만 지나는지 (칸 크기의 1/3 간격으로 확인)
function lineFree(g, ax, az, bx, bz) {
  const d = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(d / (CELL / 3)));
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const [i, j] = cellOf(g, ax + (bx - ax) * t, az + (bz - az) * t);
    if (!ok(g, i, j)) return false;
  }
  return true;
}

// 길 찾기: 돌려줌 = 경유지 [[x,z], ...] (마지막 = 도착점, 막힌 곳이면 가장 가까운 걸을 수 있는 자리) · 못 가면 null
export function findWalkPath(map, from, to, rad = 0.4) {
  const g = grid(map, rad);
  if (!g) return null;
  const [si0, sj0] = cellOf(g, from.x, from.z);
  const s = nearestFree(g, si0, sj0);
  const [ti0, tj0] = cellOf(g, to.x, to.z);
  const t = nearestFree(g, ti0, tj0);
  if (!s || !t) return null;
  const tx = ok(g, ti0, tj0) ? to.x : g.x0 + t[0] * CELL, tz = ok(g, ti0, tj0) ? to.z : g.z0 + t[1] * CELL;
  if (lineFree(g, from.x, from.z, tx, tz)) return [[tx, tz]];
  // A* (8방향, 대각선은 양옆이 비었을 때만)
  const { W, H } = g, N = W * H;
  const gs = new Float32Array(N).fill(Infinity), came = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  const start = s[1] * W + s[0], goal = t[1] * W + t[0];
  const hx = (p) => { const dx = Math.abs((p % W) - t[0]), dz = Math.abs(((p / W) | 0) - t[1]); return Math.max(dx, dz) + 0.4142 * Math.min(dx, dz); };
  const heap = [];
  const pushH = (p, f) => {
    heap.push([f, p]);
    let k = heap.length - 1;
    while (k > 0) { const up = (k - 1) >> 1; if (heap[up][0] <= heap[k][0]) break; [heap[up], heap[k]] = [heap[k], heap[up]]; k = up; }
  };
  const popH = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      let k = 0;
      for (;;) {
        const l = 2 * k + 1, r = l + 1;
        let m = k;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === k) break;
        [heap[m], heap[k]] = [heap[k], heap[m]];
        k = m;
      }
    }
    return top;
  };
  gs[start] = 0;
  pushH(start, hx(start));
  const D = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
  let found = false, guard = 0;
  while (heap.length && guard++ < 60000) {
    const [, p] = popH();
    if (closed[p]) continue;
    if (p === goal) { found = true; break; }
    closed[p] = 1;
    const i = p % W, j = (p / W) | 0;
    for (const [di, dj, c] of D) {
      const ni = i + di, nj = j + dj;
      if (!ok(g, ni, nj)) continue;
      if (di && dj && (!ok(g, i + di, j) || !ok(g, i, j + dj))) continue;
      const q = nj * W + ni, ng = gs[p] + c;
      if (ng < gs[q]) { gs[q] = ng; came[q] = p; pushH(q, ng + hx(q)); }
    }
  }
  if (!found) return null;
  const cells = [];
  for (let p = goal; p !== -1 && p !== start; p = came[p]) cells.push([g.x0 + (p % W) * CELL, g.z0 + ((p / W) | 0) * CELL]);
  cells.reverse();
  cells[cells.length - 1] = [tx, tz];
  // 다듬기: 지금 자리에서 직선으로 갈 수 있는 가장 먼 점만 남김
  const out = [];
  let ax = from.x, az = from.z, k = 0;
  while (k < cells.length) {
    let far = k;
    for (let m = cells.length - 1; m > k; m--) if (lineFree(g, ax, az, cells[m][0], cells[m][1])) { far = m; break; }
    out.push(cells[far]);
    [ax, az] = cells[far];
    k = far + 1;
  }
  return out;
}
