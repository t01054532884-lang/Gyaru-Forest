// 상의 밑단 정리 (제작자 12/13 "분홍 상의와 흰 치마 사이 허리선에 들쭉날쭉한 흰 틈과 검은 점")
// 옷 그림을 레이어로 뽑을 때(wear-layer·extract-layer) 밑단이 들쭉날쭉해지고 밑단 선이 점으로 끊긴 것을 고침
//  1) 허리 아래(y ≥ 860)에 떨어져 있는 작은 조각(점)을 지움
//  2) smooth: 밑단 아래 끝을 열마다 찾아 부드러운 곡선으로 맞추고(그 아래는 지우고, 위의 빈틈은 위 픽셀로 메움)
//  3) line: 그 곡선을 따라 진한 밑단 선(fixed)을 다시 그림 — 옆선과 같은 색
// 사용: NODE_PATH=server/node_modules node server/tools/hem-clean.mjs --src <원본 폴더> [id ...]
//  원본 폴더 = 고치기 전 public/doll/<id>_{mask,skin,fixed}.png 복사본 (여러 번 돌려도 같은 결과)
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

// id: { smooth: 밑단 곡선 맞추기, line: 밑단 선 다시 그리기, byLine: 밑단 끝을 진한 선(fixed) 기준으로, fillHoles: 옷 안 구멍을 흰색으로 }
const ITEMS = {
  'top-basic-tee': { smooth: true, line: true, sides: true }, // 옆선이 밑단 40px 위에서 끊기고 아래가 좁아짐 → 옆선을 이어 그리고 그 안을 채움
  'top-leopard_tee': { smooth: true, line: true, fillHoles: true, skinToWhite: true }, // 호피 흰 점이 skin(피부색 곱하기)으로 뽑혀 살색으로 보임 → 흰 천(fixed)으로
  'top-sailor_top': { smooth: true, line: true },
  'top-heart-tee': { smooth: true, line: false },
  'top-fur_collar_jacket': { smooth: true, line: false, byLine: true, fillHoles: true, skinToWhite: 760 }, // 주머니·단추가 skin 으로 뽑힘 (목 맨살 y<760 은 그대로) // 밑단 선 아래 들쭉날쭉한 띠를 잘라냄
  'top-off_shoulder': { smooth: true, line: false },
};
const LAYERS = ['mask', 'skin', 'fixed'];
const Y0 = 860, LINE_W = 4.2, MIN_KEEP = 1500;

const argv = process.argv.slice(2);
const si = argv.indexOf('--src');
if (si < 0) { console.error('--src <원본 폴더> 필요'); process.exit(1); }
const SRC = argv[si + 1];
const ids = argv.filter((a, i) => i !== si && i !== si + 1);

for (const id of ids.length ? ids : Object.keys(ITEMS)) {
  const opt = ITEMS[id];
  if (!opt) { console.error('모르는 id', id); continue; }
  const L = {};
  let W = 0, H = 0;
  for (const l of LAYERS) {
    const f = path.join(SRC, `${id}_${l}.png`);
    if (!fs.existsSync(f)) continue;
    const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    L[l] = data;
    W = info.width; H = info.height;
  }
  const N = W * H;
  const A = new Uint8Array(N);
  for (const d of Object.values(L)) for (let p = 0; p < N; p++) if (d[p * 4 + 3] > A[p]) A[p] = d[p * 4 + 3];

  // 1) 작은 조각 지우기 (8방향 이웃, 허리 아래만)
  const comp = new Int32Array(N).fill(-1), sizes = [];
  const st = [];
  for (let p0 = 0; p0 < N; p0++) {
    if (A[p0] < 24 || comp[p0] >= 0) continue;
    const c = sizes.length;
    let n = 0;
    comp[p0] = c;
    st.push(p0);
    while (st.length) {
      const p = st.pop();
      n++;
      const x = p % W, y = (p / W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const q = yy * W + xx;
        if (A[q] >= 24 && comp[q] < 0) { comp[q] = c; st.push(q); }
      }
    }
    sizes.push(n);
  }
  let removed = 0;
  for (let p = Y0 * W; p < N; p++) {
    if (comp[p] >= 0 && sizes[comp[p]] < MIN_KEEP) {
      for (const d of Object.values(L)) d[p * 4 + 3] = 0;
      A[p] = 0;
      removed++;
    }
  }

  if (opt.sides && L.fixed && L.mask) {
    // 옆선 잇기: 옆선(진한 픽셀)이 있는 줄들로 직선을 맞추고, 끊긴 아래 줄에 이어 그림 + 선 안쪽 빈 곳을 옆 천 색으로
    const isDark = (p) => L.fixed[p * 4 + 3] > 150 && L.fixed[p * 4] + L.fixed[p * 4 + 1] + L.fixed[p * 4 + 2] < 270;
    const rows = [];
    for (let y = Y0; y < H; y++) {
      let dl = -1, dr = -1, ml = -1, mr = -1;
      for (let x = 0; x < W; x++) {
        const p = y * W + x;
        if (isDark(p)) { if (dl < 0) dl = x; dr = x; }
        if (L.mask[p * 4 + 3] > 128) { if (ml < 0) ml = x; mr = x; }
      }
      rows.push({ y, dl, dr, ml, mr });
    }
    const withLine = rows.filter((r) => r.dl >= 0 && r.ml >= 0 && r.ml - r.dl < 14 && r.dr - r.mr < 14 && r.dr - r.dl > 150);
    const lastY = Math.max(...withLine.map((r) => r.y));
    const fitRows = withLine.filter((r) => r.y > lastY - 50);
    const fit = (key) => {
      let n = 0, sy = 0, sx = 0, syy = 0, sxy = 0;
      for (const r of fitRows) { n++; sy += r.y; sx += r[key]; syy += r.y * r.y; sxy += r.y * r[key]; }
      const b = (n * sxy - sy * sx) / (n * syy - sy * sy || 1);
      return (y) => (sx - b * sy) / n + b * y;
    };
    const fl = fit('dl'), fr = fit('dr');
    const LW = 6;
    let ext = 0;
    for (const r of rows) {
      if (r.y <= lastY || r.ml < 0) continue;
      const y = r.y, xl = fl(y), xr = fr(y);
      for (const [x0, x1, edge, dir] of [[xl, xl + LW, r.ml, 1], [xr - LW, xr, r.mr, -1]]) {
        // 선 (가장자리 부드럽게)
        for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) {
          const cov = Math.max(0, Math.min(1, Math.min(x + 1, x1) - Math.max(x, x0)));
          const o = (y * W + x) * 4;
          if (cov <= 0) continue;
          for (let c = 0; c < 3; c++) L.fixed[o + c] = [86, 40, 48][c];
          L.fixed[o + 3] = Math.max(L.fixed[o + 3], Math.round(cov * 255));
          A[y * W + x] = Math.max(A[y * W + x], L.fixed[o + 3]);
        }
        // 선 안쪽 ~ 원래 천 사이를 천 색으로
        // 가장자리 픽셀은 반투명·그늘이라 8px 안쪽부터 불투명한 천 색을 찾음
        let sx = edge + 8 * dir;
        while (Math.abs(sx - edge) < 40 && L.mask[(y * W + sx) * 4 + 3] < 250) sx += dir;
        const src = (y * W + sx) * 4;
        const from = dir > 0 ? Math.ceil(x1) : Math.floor(x0);
        const to = edge + 4 * dir; // 원래 가장자리의 반투명 픽셀도 덮음 (안 덮으면 흰 실금)
        for (let x = from; dir > 0 ? x < to : x > to; x += dir) {
          const o = (y * W + x) * 4;
          for (let c = 0; c < 4; c++) L.mask[o + c] = L.mask[src + c];
          A[y * W + x] = 255;
          ext++;
        }
      }
    }
    // 옛 밑단 선 조각(곡선 밑단이 네모로 바뀌며 천 안에 남은 점선) 지우기 — 옆선 사이, 옆선 끊긴 줄 아래
    for (let y = lastY - 20; y < H; y++) {
      const xl = fl(y) + LW + 2, xr = fr(y) - LW - 2;
      for (let x = Math.ceil(xl); x <= Math.floor(xr); x++) { const o = (y * W + x) * 4; if (isDark(y * W + x)) L.fixed[o + 3] = 0; }
    }
    // 밑단 쪽 천 안의 반투명 줄(아래 흰 티·치마가 비치는 흰 실금)을 불투명하게
    let solid = 0;
    for (let y = lastY - 60; y < H; y++) {
      let x0 = -1, x1 = -1;
      for (let x = 0; x < W; x++) if (L.mask[(y * W + x) * 4 + 3] > 128) { if (x0 < 0) x0 = x; x1 = x; }
      if (x0 < 0) continue;
      for (let x = x0; x <= x1; x++) {
        const o = (y * W + x) * 4;
        if (L.mask[o + 3] === 255) continue;
        if (L.mask[o + 3] < 128) { const u = ((y - 1) * W + x) * 4; for (let c = 0; c < 3; c++) L.mask[o + c] = L.mask[u + c]; }
        L.mask[o + 3] = 255;
        solid++;
      }
    }
    console.log(id, '옆선 이음', lastY, '아래', ext, 'px · 반투명 메움', solid);
  }
  let hem = null;
  if (opt.smooth) {
    // 2) 열마다 밑단 아래 끝 (진한 픽셀 기준)
    const b = new Float64Array(W).fill(-1);
    const dark = (p) => L.fixed && L.fixed[p * 4 + 3] > 150 && L.fixed[p * 4] + L.fixed[p * 4 + 1] + L.fixed[p * 4 + 2] < 270;
    for (let x = 0; x < W; x++) for (let y = H - 1; y >= Y0; y--) {
      const p = y * W + x;
      if (opt.byLine ? dark(p) && dark(p - W) && dark(p - 2 * W) : A[p] >= 128) { b[x] = y; break; }
    }
    // 밑단 높이 = 열마다 아래 끝의 상위 15% 값 (맨 아래 몇 열만 튀어나온 조각에 안 끌려가게)
    const bs = [...b].filter((v) => v > 0).sort((p, q) => p - q);
    const maxB = bs[Math.floor(bs.length * 0.85)];
    // 밑단 = 아래 끝이 그 높이에서 40px 안쪽인 열 — 양쪽 가장 바깥 열까지
    let xL = 0, xR = W - 1;
    for (let x = 0; x < W; x++) if (b[x] > maxB - 40) { xL = x; break; }
    for (let x = W - 1; x >= 0; x--) if (b[x] > maxB - 40) { xR = x; break; }
    const med = (arr) => arr.slice().sort((a, c) => a - c)[arr.length >> 1];
    const m1 = new Float64Array(W), t = new Float64Array(W);
    for (let x = xL; x <= xR; x++) {
      const win = [];
      for (let k = -10; k <= 10; k++) { const xx = x + k; if (xx >= xL && xx <= xR && b[xx] > 0) win.push(b[xx]); }
      m1[x] = med(win);
    }
    // 2차 곡선으로 맞춤 (밑단은 완만한 곡선) — 가운데 위주 최소제곱
    let S = [0, 0, 0, 0, 0], R = [0, 0, 0];
    const cx = (xL + xR) / 2;
    for (let x = xL; x <= xR; x++) {
      const u = (x - cx) / 100, v = m1[x];
      S[0] += 1; S[1] += u; S[2] += u * u; S[3] += u * u * u; S[4] += u * u * u * u;
      R[0] += v; R[1] += v * u; R[2] += v * u * u;
    }
    const M = [[S[0], S[1], S[2]], [S[1], S[2], S[3]], [S[2], S[3], S[4]]];
    const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    const D = det(M);
    const co = [0, 1, 2].map((i) => det(M.map((row, r) => row.map((v, c) => (c === i ? R[r] : v)))) / D);
    for (let x = xL; x <= xR; x++) { const u = (x - cx) / 100; t[x] = co[0] + co[1] * u + co[2] * u * u; }
    // 끝 4px 는 원래 끝과 섞어 옆선과 이어지게
    for (let x = xL; x <= xR; x++) {
      const e = Math.min(x - xL, xR - x);
      if (e < 4) t[x] = t[x] * (e / 4) + m1[x] * (1 - e / 4);
    }
    // 아래는 지우고(가장자리 부드럽게), 위 빈틈(곡선 위 10px)은 바로 위 픽셀로 메움
    for (let x = xL; x <= xR; x++) {
      const ty = t[x];
      for (let y = Math.floor(ty - 10); y < H; y++) {
        const p = y * W + x;
        if (y > ty) {
          const k = Math.max(0, Math.min(1, ty + 1 - y));
          for (const d of Object.values(L)) d[p * 4 + 3] = Math.round(d[p * 4 + 3] * k);
        } else if (L.mask && L.mask[p * 4 + 3] < 200) {
          const q = (y - 1) * W + x;
          if (L.mask[q * 4 + 3] >= 200) for (let c = 0; c < 4; c++) L.mask[p * 4 + c] = L.mask[q * 4 + c];
          if (L.skin && L.skin[p * 4 + 3] < L.skin[q * 4 + 3]) for (let c = 0; c < 4; c++) L.skin[p * 4 + c] = L.skin[q * 4 + c];
        }
      }
    }
    hem = { xL, xR, t, maxB };
    if (process.env.HEM_DEBUG) console.log(id, "maxB", maxB, "t", [xL, (xL + xR) >> 1, xR].map((x) => t[x].toFixed(1)));
  }

  if (opt.line && hem && L.fixed) {
    // 3) 밑단 선: 옆선 색 (fixed 의 진한 픽셀 중앙값)
    const cs = [];
    for (let p = 0; p < N; p++) {
      const o = p * 4;
      if (L.fixed[o + 3] > 200 && L.fixed[o] + L.fixed[o + 1] + L.fixed[o + 2] < 270) cs.push([L.fixed[o], L.fixed[o + 1], L.fixed[o + 2]]);
    }
    cs.sort((a, c) => a[0] + a[1] + a[2] - (c[0] + c[1] + c[2]));
    const lc = cs[cs.length >> 1] || [90, 40, 50];
    for (let x = hem.xL; x <= hem.xR; x++) {
      const bot = hem.t[x] + 1, top = bot - LINE_W;
      for (let y = Math.floor(top); y <= Math.ceil(bot); y++) {
        const cov = Math.max(0, Math.min(1, Math.min(y + 1, bot) - Math.max(y, top)));
        if (cov <= 0) continue;
        const o = (y * W + x) * 4, a = Math.round(255 * cov);
        if (a < L.fixed[o + 3] && L.fixed[o] + L.fixed[o + 1] + L.fixed[o + 2] < 270) continue;
        const oa = L.fixed[o + 3] / 255, na = cov + oa * (1 - cov);
        for (let c = 0; c < 3; c++) L.fixed[o + c] = Math.round((lc[c] * cov + L.fixed[o + c] * oa * (1 - cov)) / (na || 1));
        L.fixed[o + 3] = Math.round(na * 255);
      }
    }
  }

  if (opt.skinToWhite && L.skin && L.fixed) {
    // skin 레이어 = 흰 무늬였던 곳 → fixed 아래에 흰 천으로 깔고 skin 은 비움
    let moved = 0;
    for (let p = 0; p < N; p++) {
      const o = p * 4, sa = L.skin[o + 3] / 255;
      if (!sa || (typeof opt.skinToWhite === 'number' && p < opt.skinToWhite * W)) continue;
      const fa = L.fixed[o + 3] / 255, na = fa + sa * (1 - fa);
      const W3 = [252, 248, 244];
      for (let c = 0; c < 3; c++) L.fixed[o + c] = Math.round((L.fixed[o + c] * fa + W3[c] * sa * (1 - fa)) / (na || 1));
      L.fixed[o + 3] = Math.round(na * 255);
      L.skin[o + 3] = 0;
      moved++;
    }
    console.log(id, 'skin → 흰 천', moved);
  }
  if (opt.fillHoles && L.fixed) {
    // 바깥과 이어지지 않은 투명 칸 = 구멍 → fixed 에 연한 흰색
    const A2 = new Uint8Array(N);
    for (const d of Object.values(L)) for (let p = 0; p < N; p++) if (d[p * 4 + 3] > A2[p]) A2[p] = d[p * 4 + 3];
    const out = new Uint8Array(N), q = [];
    for (let x = 0; x < W; x++) { q.push(x, (H - 1) * W + x); }
    for (let y = 0; y < H; y++) { q.push(y * W, y * W + W - 1); }
    for (const p of q) out[p] = 1;
    while (q.length) {
      const p = q.pop(), x = p % W, y = (p / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const r = yy * W + xx;
        if (!out[r] && A2[r] < 200) { out[r] = 1; q.push(r); }
      }
    }
    let filled = 0;
    for (let p = 0; p < N; p++) {
      if (out[p] || A2[p] >= 200) continue;
      const o = p * 4, a = L.fixed[o + 3] / 255;
      L.fixed[o] = Math.round(L.fixed[o] * a + 252 * (1 - a));
      L.fixed[o + 1] = Math.round(L.fixed[o + 1] * a + 248 * (1 - a));
      L.fixed[o + 2] = Math.round(L.fixed[o + 2] * a + 244 * (1 - a));
      L.fixed[o + 3] = 255;
      filled++;
    }
    console.log(id, '구멍 메움', filled);
  }
  for (const [l, d] of Object.entries(L)) await sharp(Buffer.from(d.buffer), { raw: { width: W, height: H, channels: 4 } }).png().toFile(`public/doll/${id}_${l}.png`);
  console.log(id, '조각 지움', removed, hem ? `밑단 x ${hem.xL}~${hem.xR}` : '');
}
