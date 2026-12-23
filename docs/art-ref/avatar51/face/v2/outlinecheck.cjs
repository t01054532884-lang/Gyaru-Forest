// 바깥 윤곽 검사(12/24 관리자 기준) — node outlinecheck.cjs <png...> [--back=<hair_back.png> --front=<hair_front.png>]
//   꺾임: 알파 128 등고선(마칭 스퀘어, 점 사이 보간)을 1px 간격으로 다시 찍고, 2차 차분 |p[i+2] − 2p[i] + p[i−2]| 의 최대 · 99.9% 값,
//         톱니 수 = 2px 안에서 40° 넘게 꺾였다가 반대로 40° 넘게 꺾이는 곳(뾰족한 끝은 한쪽으로만 꺾여서 안 셈), 가시 수 = 4px 안에서 150° 넘게 되돌아가는 곳 중 폭 < 3px
//   흐린 점: 알파 1~127 인데 둘레 2px 안에 알파 ≥ 128 이 없는 점
//   안쪽 면 밖: hair_back 점 중 앞머리 · 맨몸 · 목 · 얼굴(알파 > 128)에 안 가리고, 틀 가장자리에서 그것들을 안 지나 닿는 곳
const path = require('path'), sharp = require('sharp'); const W = 1024, H = 1536, N = W * H;
const D2 = path.join(__dirname, '../doll2'), A = path.resolve(__dirname, '../..');
const raw = (f) => sharp(f).ensureAlpha().raw().toBuffer();
function contours(al) { // 마칭 스퀘어 → 닫힌 선들
  const v = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : al[y * W + x]); const T = 128; const segs = new Map(); const key = (p) => p[0].toFixed(3) + ',' + p[1].toFixed(3); const edges = [];
  const ip = (x0, y0, x1, y1) => { const a = v(x0, y0), b = v(x1, y1); const t = (T - a) / (b - a); return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]; };
  for (let y = -1; y < H; y++) for (let x = -1; x < W; x++) { const a = v(x, y) >= T, b = v(x + 1, y) >= T, c = v(x + 1, y + 1) >= T, d = v(x, y + 1) >= T; const idx = (a ? 8 : 0) | (b ? 4 : 0) | (c ? 2 : 0) | (d ? 1 : 0); if (idx === 0 || idx === 15) continue;
    const top = () => ip(x, y, x + 1, y), rgt = () => ip(x + 1, y, x + 1, y + 1), bot = () => ip(x, y + 1, x + 1, y + 1), lft = () => ip(x, y, x, y + 1);
    const S = { 1: [[lft, bot]], 2: [[bot, rgt]], 3: [[lft, rgt]], 4: [[top, rgt]], 5: [[lft, top], [bot, rgt]], 6: [[top, bot]], 7: [[lft, top]], 8: [[lft, top]], 9: [[top, bot]], 10: [[lft, bot], [top, rgt]], 11: [[top, rgt]], 12: [[lft, rgt]], 13: [[bot, rgt]], 14: [[lft, bot]] }[idx];
    for (const [f, g] of S) edges.push([f(), g()]); }
  const adj = new Map(); const add = (k, i) => { if (!adj.has(k)) adj.set(k, []); adj.get(k).push(i); }; edges.forEach((e, i) => { add(key(e[0]), i); add(key(e[1]), i); });
  const used = new Uint8Array(edges.length); const out = [];
  for (let i = 0; i < edges.length; i++) { if (used[i]) continue; used[i] = 1; const pts = [edges[i][0], edges[i][1]]; let cur = edges[i][1]; for (;;) { const nx = (adj.get(key(cur)) || []).find((j) => !used[j]); if (nx === undefined) break; used[nx] = 1; const e = edges[nx]; cur = key(e[0]) === key(cur) ? e[1] : e[0]; pts.push(cur); } if (pts.length > 12) out.push(pts); }
  return out; }
function resample(pts, step = 1) { const o = [pts[0]]; let acc = 0; for (let i = 1; i < pts.length; i++) { let [ax, ay] = pts[i - 1]; const [bx, by] = pts[i]; let seg = Math.hypot(bx - ax, by - ay); while (acc + seg >= step) { const t = (step - acc) / seg; ax = ax + (bx - ax) * t; ay = ay + (by - ay) * t; o.push([ax, ay]); seg = Math.hypot(bx - ax, by - ay); acc = 0; } acc += seg; } return o; }
function bend(al) { const cs = contours(al); const d2 = []; let zig = 0, spike = 0; const where = [];
  for (const c of cs) { const p = resample(c); const n = p.length; if (n < 10) continue; const ang = new Float32Array(n);
    for (let i = 0; i < n; i++) { const a = p[(i - 2 + n) % n], b = p[i], q = p[(i + 2) % n]; d2.push([Math.hypot(q[0] - 2 * b[0] + a[0], q[1] - 2 * b[1] + a[1]), b]); const v1 = [b[0] - a[0], b[1] - a[1]], v2 = [q[0] - b[0], q[1] - b[1]]; ang[i] = Math.atan2(v1[0] * v2[1] - v1[1] * v2[0], v1[0] * v2[0] + v1[1] * v2[1]) * 180 / Math.PI; }
    for (let i = 0; i < n; i++) { if (Math.abs(ang[i]) < 40) continue; for (let k = 1; k <= 2; k++) { const j = (i + k) % n; if (Math.abs(ang[j]) >= 40 && Math.sign(ang[j]) !== Math.sign(ang[i])) { zig++; where.push(p[i].map(Math.round)); break; } } }
    for (let i = 0; i < n; i++) { const a = p[(i - 4 + n) % n], q = p[(i + 4) % n]; if (Math.hypot(q[0] - a[0], q[1] - a[1]) < 3) { let t = 0; for (let k = -2; k <= 2; k++) t += ang[(i + k + n) % n]; if (Math.abs(t) > 150) { spike++; where.push(p[i].map(Math.round)); i += 4; } } } }
  d2.sort((a, b) => a[0] - b[0]); return { contours: cs.length, d2_max: +d2[d2.length - 1][0].toFixed(2), d2_max_at: d2[d2.length - 1][1].map(Math.round), d2_p999: +d2[Math.floor(d2.length * 0.999)][0].toFixed(2), zigzag: zig, spike, where: where.slice(0, 12) }; }
function faint(al) { let n = 0; const at = []; for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { const a = al[y * W + x]; if (!a || a >= 128) continue; let ok = false; for (let dy = -2; dy <= 2 && !ok; dy++) for (let dx = -2; dx <= 2; dx++) if (al[(y + dy) * W + x + dx] >= 128) { ok = true; break; } if (!ok) { n++; if (at.length < 6) at.push([x, y]); } } return { faint: n, faint_at: at }; }
async function backOutside(backF, frontF) { const [hb, fr, bo, ne, fa] = await Promise.all([raw(backF), raw(frontF), raw(path.join(A, 'bun/doll/body_orig.png')), raw(path.join(D2, 'neck_default_orig.png')), raw(path.join(D2, 'face_base_default_orig.png'))]);
  const blk = (k) => fr[k * 4 + 3] > 128 || bo[k * 4 + 3] > 128 || ne[k * 4 + 3] > 128 || fa[k * 4 + 3] > 128; const o = new Uint8Array(N), st = []; for (let k = 0; k < N; k++) { const x = k % W, y = (k / W) | 0; if ((x === 0 || y === 0 || x === W - 1 || y === H - 1) && !blk(k)) { o[k] = 1; st.push(k); } }
  while (st.length) { const q = st.pop(), x = q % W; for (const r of [x > 0 ? q - 1 : -1, x < W - 1 ? q + 1 : -1, q - W, q + W]) if (r >= 0 && r < N && !o[r] && !blk(r)) { o[r] = 1; st.push(r); } }
  let n = 0; for (let k = 0; k < N; k++) if (o[k] && hb[k * 4 + 3] > 0) n++; return n; }
(async () => { const args = process.argv.slice(2); const res = {};
  for (const f of args.filter((a) => !a.startsWith('--'))) { const d = await raw(f); const al = new Uint8Array(N); for (let k = 0; k < N; k++) al[k] = d[k * 4 + 3]; res[path.basename(f)] = { ...bend(al), ...faint(al) }; }
  const b = args.find((a) => a.startsWith('--back=')), fr = args.find((a) => a.startsWith('--front=')); if (b && fr) res.back_inner_outside_px = await backOutside(b.slice(7), fr.slice(8));
  console.log(JSON.stringify(res)); })();
