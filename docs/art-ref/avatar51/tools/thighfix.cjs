// 허벅지 선 정리 (제작자 12/29): 높이 890 근처, 위아래 그림을 이은 자리가 1~2칸 어긋나 안쪽 선이 꺾이고 살에 가로 이음매 · 옛 선 자국이 남던 것
//  안쪽 선 둘 = 위아래 자리에 맞춘 매끈한 곡선으로 다시 그음 (바깥선 자리 · 다리 폭 · 다른 높이는 그대로). 살 = 이음매 없이 이어 줌
//  한 번만 돌림: NODE_PATH=server/node_modules node docs/art-ref/avatar51/tools/thighfix.cjs <고치기 전 그림 폴더>
const s = require('sharp'), path = require('path'), W = 1024, H = 1536, IN = process.argv[2], R = path.join(__dirname, '..');
const ld = (f) => s(f).ensureAlpha().raw().toBuffer(), LINE = [0x2e, 0x08, 0x13], sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const Y0 = 868, Y1 = 1032; // 이음매 둘: 890 근처(꺾임) · 1000(점)
const solve = (xs, ys, n) => { const A = Array.from({ length: n }, (_, i) => Array.from({ length: n + 1 }, (_, j) => xs.reduce((t, x, k) => t + x ** i * (j < n ? x ** j : ys[k]), 0))); for (let i = 0; i < n; i++) { let p = i; for (let r = i; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; [A[i], A[p]] = [A[p], A[i]]; for (let r = 0; r < n; r++) if (r !== i) { const f = A[r][i] / A[i][i]; for (let c = i; c <= n; c++) A[r][c] -= f * A[i][c]; } } return A.map((r, i) => r[n] / r[i]); };
const fix = async (o, others) => { // o = 다 합친 그림, others = 같은 자리에 같이 고칠 [버퍼, 'skin' | 'line']
  const L = (x, y) => { const i = (y * W + x) * 4; return o[i + 3] ? 0.3 * o[i] + 0.59 * o[i + 1] + 0.11 * o[i + 2] : 255; };
  // 줄마다 선 넷의 [왼쪽 끝, 오른쪽 끝] (소수점까지)
  const edges = (y) => { const r = []; let a = -1; for (let x = 360; x < 670; x++) { const q = o[(y * W + x) * 4 + 3] > 0 && L(x, y) < 80; if (q && a < 0) a = x; if (!q && a >= 0) { const c = (X) => o[(y * W + X) * 4 + 3] / 255; const mixed = (X, far) => c(X) === 1 ? Math.max(0, Math.min(1, (L(far, y) - L(X, y)) / (L(far, y) - 17))) : 0; // 살과 섞인 가장자리 칸도 셈
    const lf = c(a) < 1 ? a + 1 - c(a) : c(a - 1) ? (c(a - 1) < 1 ? a - c(a - 1) : a - mixed(a - 1, a - 3)) : a, rt = c(x - 1) < 1 ? x - 1 + c(x - 1) : c(x) ? (c(x) < 1 ? x + c(x) : x + mixed(x, x + 2)) : x; r.push([lf, rt]); a = -1; } } return r; };
  const E = {}; for (let y = 850; y <= 1042; y++) { E[y] = edges(y); if (E[y].length !== 4) throw new Error('선 4개가 아님 ' + y + ' ' + JSON.stringify(E[y])); }
  const N = {}; for (let y = Y0; y <= Y1; y++) N[y] = E[y].map((e) => e.slice());
  for (const n of [1, 2]) { const xs = [], c = []; for (let y = 850; y <= 1012; y++) if (y < 878 || y > 906) { xs.push((y - 930) / 80); c.push((E[y][n][0] + E[y][n][1]) / 2); } const k = solve(xs, c, 5); let w = 0, m = 0; for (let y = 850; y <= 1012; y++) { w += E[y][n][1] - E[y][n][0]; m++; } w /= m;
    let mx = 0; for (let y = Y0; y <= Y1; y++) { const t = (y - 930) / 80, C = k.reduce((q, v, i) => q + v * t ** i, 0), g = sm(Y0, Y0 + 10, y) * (1 - sm(1100, 1101, y)); mx = Math.max(mx, Math.abs(C - (E[y][n][0] + E[y][n][1]) / 2)); N[y][n] = [C - w / 2, C + w / 2].map((v, i) => E[y][n][i] * (1 - g) + v * g); } console.log('  안쪽 선', n, '굵기', w.toFixed(2), '옮긴 최대 칸', mx.toFixed(2)); }
  // 1000 이음매: 그 줄들은 위아래 줄을 이어서 셈
  const EE = {}; for (let y = 850; y <= 1042; y++) EE[y] = E[y].map((e, n) => e.map((v, i) => { if (y < 997 || y > 1003) return v; const t = (y - 996) / 8; return E[996][n][i] * (1 - t) + E[1004][n][i] * t; }));
  for (const n of [0, 1, 2, 3]) for (let y = Y0; y <= Y1; y++) { const g = sm(Y0, Y0 + 8, y) * (1 - sm(Y1 - 8, Y1, y)), k = n === 1 || n === 2 ? sm(940, 975, y) : 1; for (const e of [0, 1]) { let t = 0, w = 0; for (let q = -8; q <= 8; q++) { const z = 9 - Math.abs(q); t += EE[y + q][n][e] * z; w += z; } const v = E[y][n][e] * (1 - g) + (t / w) * g; N[y][n][e] = N[y][n][e] * (1 - k) + v * k; } }
  const src = [[o, 'all'], ...others].map(([b, k]) => [b, k, Buffer.from(b)]);
  const cov = (a, b, x) => Math.max(0, Math.min(b, x + 1) - Math.max(a, x));
  for (const [b, kind, p] of src) for (const [i0, i1] of [[0, 1], [2, 3]]) {
    const at = (x, y, c) => { const X = Math.floor(x), t = x - X, g = (q) => p[(y * W + q) * 4 + c]; return g(X) * (1 - t) + g(X + 1) * t; };
    const old = (y, u, c) => { const a = E[y][i0][1] + 3, z = E[y][i1][0] - 4; return at(a + (z - a) * u, y, c); }; // 선에서 3칸 안쪽의 살
    const mid = (y, c) => { let t = 0; for (let j = 0; j < 9; j++) t += old(y, 0.38 + j * 0.03, c); return t / 9; };
    const avg = (ys, f) => ys.reduce((t, y) => t + f(y), 0) / ys.length, top = [862, 864, 866, 868, 870];
    const m0 = [0, 1, 2].map((c) => avg(top, (y) => mid(y, c))), m1 = [0, 1, 2].map((c) => avg([960, 964, 968, 972], (y) => mid(y, c)));
    for (let y = Y0; y <= Y1; y++) { const a = N[y][i0], z = N[y][i1], f = (y - Y0) / (Y1 - Y0), keep = 1 - sm(Y0, Y0 + 8, y) * (1 - sm(962, 990, y));
      for (let x = Math.floor(Math.min(a[0], E[y][i0][0])) - 1; x <= Math.ceil(Math.max(z[1], E[y][i1][1])) + 1; x++) {
        const i = (y * W + x) * 4, l = Math.min(1, cov(a[0], a[1], x) + cov(z[0], z[1], x)), inn = cov(a[1], z[0], x), tot = Math.min(1, l + inn);
        const u = Math.max(0, Math.min(1, (x + 0.5 - a[1] - 3) / (z[0] - 4 - a[1] - 3))), skin = [0, 1, 2].map((c) => { const flat = m0[c] + (m1[c] - m0[c]) * sm(Y0, 960, y), sh = avg(top, (q) => old(q, u, c)) - m0[c]; return (flat + sh * (1 - sm(Y0, 965, y))) * (1 - keep) + old(y, u, c) * keep; });
        if (kind === 'all') { for (let c = 0; c < 3; c++) b[i + c] = tot ? Math.round((skin[c] * inn + LINE[c] * l) / (inn + l || 1)) : 0; b[i + 3] = Math.round(255 * tot); }
        else if (kind === 'skin') { for (let c = 0; c < 3; c++) b[i + c] = inn ? Math.round(skin[c]) : 0; b[i + 3] = inn ? 255 : 0; }
        else { for (let c = 0; c < 3; c++) b[i + c] = l ? LINE[c] : 0; b[i + 3] = Math.round(255 * l); }
      } } }
};
(async () => { const png = (b, f) => s(b, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(R, f));
  const o = await ld(IN + '/body_orig.png'), m = await ld(IN + '/body_mask.png'), x = await ld(IN + '/body_fixed.png'), k = await ld(IN + '/back_body_orig.png');
  console.log('앞'); await fix(o, [[m, 'skin'], [x, 'line']]); console.log('뒤'); await fix(k, []);
  await png(o, 'bun/doll/body_orig.png'); await png(m, 'bun/doll/body_mask.png'); await png(x, 'bun/doll/body_fixed.png'); await png(k, 'face/doll2/back_body_orig.png'); })();
