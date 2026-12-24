// 긴 소매를 팔에 맞추기 + 검사(12/24 관리자 검수: 소매가 팔보다 가늘거나 비켜나 팔선 · 살이 소매 밖으로 나옴)
//   snapArm(pairs, spec, body) — 소매 바깥(o) · 안쪽(i) 틀 점을 몸 팔 가장자리에서 M px 바깥으로 옮김(이미 바깥이면 그대로, 원본 점은 그대로 → 소매가 늘어남)
//     가장자리 = 그 점에서 팔 방향에 수직(바깥 n)으로 걸어가 몸 알파 < 128 이 되는 곳. 소매 끝 모서리(c)는 옮긴 바깥 · 안쪽 마지막 두 점의 선을 소매 끝 높이까지 늘림
//     오른팔은 x 를 뒤집어 같은 규칙. 앞 · 뒤 틀 점이 좌우 대칭(mir)이라 뒤판도 같은 spec
//   spec.m = 여유 px(기본 3)
//   exposed(body, garment) — 소매 끝(손목) 위쪽에서 몸 점(알파 ≥ 128)인데 옷 알파 < 128 인 곳 수(왼팔 · 오른팔). 0 이어야 함
//     팔 방향 t = d·p (d = 어깨→손목), 수직 u. 옷 점의 u 칸마다 가장 먼 t(소매 끝, 그 칸에 옷이 없으면 12px 안 가장 가까운 칸) 보다 t 가 작은 몸 점만 셈(손은 안 셈)
const W = 1024, H = 1536, M = 3;
const D = [-0.377, 0.926], NO = [-0.926, -0.377]; // 왼팔: 손목 쪽 방향, 바깥(몸에서 먼 쪽) 수직
const inside = (a, x, y) => { const xi = Math.round(x), yi = Math.round(y); return xi >= 0 && yi >= 0 && xi < W && yi < H && a[(yi * W + xi) * 4 + 3] >= 128; };
function edgeAlong(a, x, y, n) { // 점에서 -n 으로 25px 들어간 곳부터 n 으로 걸어 처음 밖이 되는 곳(30px 넘으면 null)
  let sx = x, sy = y; for (let k = 0; k <= 25; k++) { if (inside(a, x - n[0] * k, y - n[1] * k)) { sx = x - n[0] * k; sy = y - n[1] * k; if (k > 2) break; } }
  if (!inside(a, sx, sy)) return null; for (let s = 0; s < 60; s += 0.5) { const px = sx + n[0] * s, py = sy + n[1] * s; if (!inside(a, px, py)) return [px, py]; } return null; }
function snapArm(pairs, spec, body) {
  const out = pairs.map((p) => p.slice()); const log = [];
  // 바깥 · 안쪽 이웃 점 사이에 가운데 점(틀 · 원본 모두 가운데)을 넣어 그 사이 소매선이 처지지 않게(spec.mid)
  if (spec.mid) { const sp = { o: [], i: [] }; for (const kind of ['o', 'i']) { const L = spec[kind] || []; for (let q = 0; q < L.length; q++) { sp[kind].push(L[q]); if (q + 1 < L.length) sp[kind].push([(L[q][0] + L[q + 1][0]) / 2, (L[q][1] + L[q + 1][1]) / 2]); } }
    for (const side of [0, 1]) { const fx = (x) => side ? 1024 - x : x; for (const kind of ['o', 'i']) { const L = spec[kind] || []; for (let q = 0; q + 1 < L.length; q++) { const A = out.find((p) => Math.abs(p[0] - fx(L[q][0])) < 0.01 && Math.abs(p[1] - L[q][1]) < 0.01), B = out.find((p) => Math.abs(p[0] - fx(L[q + 1][0])) < 0.01 && Math.abs(p[1] - L[q + 1][1]) < 0.01); if (A && B) out.push([(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2, (A[3] + B[3]) / 2]); } } }
    spec = { ...spec, o: sp.o, i: sp.i }; }
  for (const side of [0, 1]) { const fx = (x) => side ? 1024 - x : x, nv = (n) => side ? [-n[0], n[1]] : n, dv = side ? [-D[0], D[1]] : D;
    const find = (pt) => out.findIndex((p) => Math.abs(p[0] - fx(pt[0])) < 0.01 && Math.abs(p[1] - pt[1]) < 0.01);
    const moved = { o: [], i: [] };
    for (const kind of ['o', 'i']) for (const pt of spec[kind] || []) { const k = find(pt); if (k < 0) { log.push('없음 ' + kind + pt); continue; } const n = nv(kind === 'o' ? NO : [-NO[0], -NO[1]]); const p = out[k];
      const e = edgeAlong(body, p[0], p[1], n); if (!e) { moved[kind].push([p[0], p[1]]); continue; } const mm = spec.m || M; const tx = e[0] + n[0] * mm, ty = e[1] + n[1] * mm;
      const cur = (p[0] - e[0]) * n[0] + (p[1] - e[1]) * n[1]; if (cur < mm) { log.push(kind + ' ' + p[0] + ',' + p[1] + ' → ' + tx.toFixed(1) + ',' + ty.toFixed(1)); p[0] = tx; p[1] = ty; } moved[kind].push([p[0], p[1]]); }
    // 소매 끝 모서리: 같은 쪽(o/i) 마지막 두 점 선을 모서리의 t 까지 늘림(원래보다 바깥일 때만)
    for (const c of spec.c || []) { const k = find(c.p); if (k < 0) continue; const L = moved[c.kind]; if (L.length < 2) continue; const a = L[L.length - 2], b = L[L.length - 1]; const p = out[k];
      const tdir = [b[0] - a[0], b[1] - a[1]]; const tl = tdir[0] * dv[0] + tdir[1] * dv[1]; if (Math.abs(tl) < 1e-3) continue; const need = ((p[0] - b[0]) * dv[0] + (p[1] - b[1]) * dv[1]) / tl; const q = [b[0] + tdir[0] * need, b[1] + tdir[1] * need];
      const n = nv(c.kind === 'o' ? NO : [-NO[0], -NO[1]]); const ex = c.extra || 0; q[0] += n[0] * ex; q[1] += n[1] * ex; /* 소매 끝 모서리는 손목 둘레가 굵어지는 곳이라 extra px 더 */ const gain = (q[0] - p[0]) * n[0] + (q[1] - p[1]) * n[1]; if (gain > 0) { log.push('c ' + p[0] + ',' + p[1] + ' → ' + q[0].toFixed(1) + ',' + q[1].toFixed(1)); p[0] = q[0]; p[1] = q[1]; } } }
  return { pairs: out, log }; }
function exposed(body, g, opt = {}) {
  const y0 = opt.y0 || 560, y1 = opt.y1 || 900, res = [];
  for (const side of [0, 1]) { const dv = side ? [-D[0], D[1]] : D, uv = side ? [D[1], -D[0]] : [D[1], D[0]]; const inArm = (x) => side ? x > 1024 - 445 : x < 445;
    const tmax = new Map(); for (let y = y0; y < y1; y++) for (let x = 0; x < W; x++) { if (!inArm(x) || g[(y * W + x) * 4 + 3] < 128) continue; const t = x * dv[0] + y * dv[1], u = Math.round(x * uv[0] + y * uv[1]); if (!(tmax.get(u) >= t)) tmax.set(u, t); }
    const lim = (u) => { for (let d = 0; d <= 12; d++) { let m = -1e9; for (const e of d ? [u - d, u + d] : [u]) { const v = tmax.get(e); if (v !== undefined && v > m) m = v; } if (m > -1e9) return m; } return -1e9; }; /* 그 u 칸의 소매 끝(없으면 가장 가까운 칸) — 소매 끝이 비스듬해도 끝 너머 손은 안 셈 */
    /* 팔 = 바깥에서 처음 만나는 몸 조각(y ≥ 600 에선 몸통과 떨어짐) */ const armRun = (y) => { let st = -1; if (!side) { for (let x = 0; x < 445; x++) { const o = body[(y * W + x) * 4 + 3] >= 128; if (o && st < 0) st = x; if (!o && st >= 0) return [st, x - 1]; } return st < 0 ? null : [st, 444]; } for (let x = W - 1; x > W - 446; x--) { const o = body[(y * W + x) * 4 + 3] >= 128; if (o && st < 0) st = x; if (!o && st >= 0) return [x + 1, st]; } return st < 0 ? null : [W - 445, st]; };
    let n = 0; const pts = []; for (let y = y0; y < y1; y++) { const rr = armRun(y); if (!rr) continue; for (let x = rr[0]; x <= rr[1]; x++) { const j = (y * W + x) * 4; if (body[j + 3] < 128 || g[j + 3] >= 128) continue; const t = x * dv[0] + y * dv[1], u = Math.round(x * uv[0] + y * uv[1]); if (t < lim(u) - 1) { n++; if (pts.length < 400) pts.push([x, y]); } } }
    res.push({ n, pts }); }
  return res; }
// 붙여 본 옷(g)으로 다시 맞춤: spec 점(가운데 점 포함)마다 같은 수직선 위에서 옷 가장자리와 팔 가장자리를 재서, 옷이 팔 가장자리 + M 보다 안쪽이면 그만큼 틀 점을 밈
function refineArm(pairs, spec, body, g) { const out = pairs.map((p) => p.slice()); let worst = 0, n = 0;
  const L = { o: [], i: [] }; for (const kind of ['o', 'i']) { const S = spec[kind] || []; for (let q = 0; q < S.length; q++) { L[kind].push(S[q]); if (spec.mid && q + 1 < S.length) L[kind].push([(S[q][0] + S[q + 1][0]) / 2, (S[q][1] + S[q + 1][1]) / 2]); } }
  for (const side of [0, 1]) { const nv = (v) => side ? [-v[0], v[1]] : v;
    for (const kind of ['o', 'i']) for (const pt of L[kind]) { // 원래 틀 자리(spec)에서 가장 가까운 현재 점(snap 으로 옮겨졌을 수 있음)
      const fx0 = side ? 1024 - pt[0] : pt[0]; let k = -1, bd = 1e9; out.forEach((p, idx) => { const d = Math.hypot(p[0] - fx0, p[1] - pt[1]); if (d < bd) { bd = d; k = idx; } }); if (k < 0 || bd > 40) continue;
      const nn = nv(kind === 'o' ? NO : [-NO[0], -NO[1]]); const p = out[k]; const ge = edgeAlong(g, p[0], p[1], nn), be = edgeAlong(body, p[0], p[1], nn); if (!ge || !be) continue;
      const gd = (ge[0] - be[0]) * nn[0] + (ge[1] - be[1]) * nn[1]; const def = (spec.m || M) - gd; if (def > 0.5) { p[0] += nn[0] * (def + 0.5); p[1] += nn[1] * (def + 0.5); n++; worst = Math.max(worst, def); } } }
  return { pairs: out, worst, n }; }
// 어깨 몸 비침(12/24 2차 검수: 어깨 바깥에 몸 선이 옷 선 밖으로 나와 검은 쐐기) — 줄 y0~y1(기본 455~545 = 어깨, 그 밑 팔은 exposed)에서 그 줄 옷 가장 바깥 점보다 더 바깥(왼쪽은 x 가 작은 쪽)인 몸 점(알파 ≥ 128) 수. 목(가운데 ±42px)은 뺌
function shoulderExposed(body, g, y0 = 455, y1 = 545) { const res = []; for (const side of [0, 1]) { let n = 0; const pts = []; for (let y = y0; y < y1; y++) { let ge = -1; if (!side) { for (let x = 0; x < 470; x++) if (g[(y * W + x) * 4 + 3] >= 128) { ge = x; break; } } else { for (let x = W - 1; x > W - 471; x--) if (g[(y * W + x) * 4 + 3] >= 128) { ge = x; break; } } if (ge < 0) continue;
      if (!side) { for (let x = 0; x < ge; x++) if (body[(y * W + x) * 4 + 3] >= 128) { n++; if (pts.length < 300) pts.push([x, y]); } } else { for (let x = W - 1; x > ge; x--) if (body[(y * W + x) * 4 + 3] >= 128) { n++; if (pts.length < 300) pts.push([x, y]); } } } res.push({ n, pts }); } return res; }
module.exports = { snapArm, refineArm, exposed, shoulderExposed };
