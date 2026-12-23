// 51 싱크로율 측정 (3팀 12/23) — 기획 51 7-1 통과 기준을 자동으로 잼
// 개발 서버(브라우저) 콘솔:
//   const Y = await import('/docs/art-ref/avatar51/tools/synchro.js');
//   const r = await Y.run('/docs/art-ref/avatar51/<제작본>.png');          // 제작본 = 투명 배경 PNG (게임 1024×1536 등 아무 크기)
//   r.table  → 7-1 표 숫자 · 통과 여부,  그림은 docs/art-ref/avatar51/synchro/<이름>.png 로 저장 (저장 서버 5199 가 켜져 있을 때)
//   배경이 있는 그림은 Y.run(src, { rect: [x, y, w, h] }) 로 잘라서 (배경은 테두리 색에서 자동으로 지움)
// 원본 = ref-51/1-plan-v1.webp 4번 칸 번헤어 전신 (옆 3면도 · 표정 칸은 가림)
// 맞추는 법: 두 그림의 실루엣을 같은 높이(머리 맨 위 ~ 신발 밑 = 1400)로 늘리고, 가로는 허리 띠(높이 42~48%, 팔과 떨어진 곳)의 몸통 칸 가운데로 맞춤 → 같은 틀(1000×1500)에서 비교

const NW = 1000, NH = 1500, TOP = 50, SH = 1400, N = NW * NH;
export const REF = {
  src: '/docs/plan/ref-51/1-plan-v1.webp',
  rect: [262, 430, 270, 562],
  hide: [[225, 0, 999, 275], [206, 405, 999, 999]], // rect 안 좌표 [x0, y0, x1, y1] — 옆 3면도 · 기본 표정 칸
  holes: [[131, 333], [130, 433], [130, 505], [78, 140], [185, 140]], // 닫힌 배경 구멍 씨앗 (rect 안): 허벅지 사이 · 레그워머 사이 · 신발 사이 · 귀 옆 머리카락 사이
};
// 7-1 통과 기준
export const PASS = { iou: 98, maxDev: 0.5, line: 10, angle: 1.5 };

const img = (src) => new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => rej(new Error('그림을 못 읽음: ' + src)); i.src = src; });
const cvs = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function dist(src, w, h) { // 모따기 거리 (src 1 인 점까지)
  const d = new Float32Array(w * h).fill(1e6), R2 = Math.SQRT2;
  for (let i = 0; i < w * h; i++) if (src[i]) d[i] = 0;
  for (let y = 1; y < h; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (d[i]) d[i] = Math.min(d[i], d[i - 1] + 1, d[i - w] + 1, d[i - w - 1] + R2, d[i - w + 1] + R2); }
  for (let y = h - 2; y >= 0; y--) for (let x = w - 2; x >= 1; x--) { const i = y * w + x; if (d[i]) d[i] = Math.min(d[i], d[i + 1] + 1, d[i + w] + 1, d[i + w + 1] + R2, d[i + w - 1] + R2); }
  return d;
}

// 실루엣: 투명 PNG 는 알파, 아니면 테두리 색과 비슷한 곳을 바깥에서 채워 들어가 배경으로 (닫힌 구멍도 배경색이면 배경)
async function silhouette(src, { rect, hide, holes } = {}) {
  const im = typeof src === 'string' ? await img(src) : src;
  const [rx, ry, rw, rh] = rect || [0, 0, im.width, im.height];
  const c = cvs(rw, rh), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, rx, ry, rw, rh, 0, 0, rw, rh);
  const p = g.getImageData(0, 0, rw, rh).data, M = rw * rh, m = new Uint8Array(M);
  let transparent = 0; for (let j = 0; j < M; j += 97) if (p[j * 4 + 3] < 200) transparent++;
  if (transparent > M / 97 * 0.05) { for (let j = 0; j < M; j++) m[j] = p[j * 4 + 3] >= 128 ? 1 : 0; }
  else {
    // 밝은 곳(밝기 140 넘음)만 지나가며 바깥에서 채움 — 그림의 어두운 외곽선이 벽. 원본 배경은 연분홍 + 모눈선이고 흰 티도 배경과 거의 같은 색이라 색으로는 못 나눔
    const lum = (j) => 0.3 * p[j * 4] + 0.59 * p[j * 4 + 1] + 0.11 * p[j * 4 + 2];
    const pass = new Uint8Array(M); for (let j = 0; j < M; j++) pass[j] = lum(j) > 140 && Math.max(p[j * 4], p[j * 4 + 1], p[j * 4 + 2]) - Math.min(p[j * 4], p[j * 4 + 1], p[j * 4 + 2]) < 60 ? 1 : 0; // 밝고 색이 옅은 곳만 (살색 · 분홍 레그워머는 벽)
    for (const [x0, y0, x1, y1] of hide || []) for (let y = Math.max(0, y0); y <= Math.min(rh - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(rw - 1, x1); x++) pass[y * rw + x] = 2;
    // 모눈 자리: 모눈 색 점이 많은 열 · 줄 (배경의 곧은 선) — 닫힌 구멍이 배경인지는 이 자리에 모눈선이 실제로 지나가는지로 (티 · 치마 주름은 곧은 격자가 아님)
    const isGrid = (j) => { const L = lum(j), sat = Math.max(p[j * 4], p[j * 4 + 1], p[j * 4 + 2]) - Math.min(p[j * 4], p[j * 4 + 1], p[j * 4 + 2]); return L > 150 && L < 215 && sat < 50; };
    const colN = new Float32Array(rw), rowN = new Float32Array(rh); for (let j = 0; j < M; j++) if (isGrid(j)) { colN[j % rw]++; rowN[(j / rw) | 0]++; }
    const peak = (a, n) => { const s1 = [...a].sort((u, v) => u - v), thr = s1[Math.floor(n * 0.85)]; return Uint8Array.from(a, (v) => (v >= thr && v > 0 ? 1 : 0)); };
    const gx = peak(colN, rw), gy = peak(rowN, rh);
    const bg = new Uint8Array(M), seen = new Uint8Array(M);
    for (let s0 = 0; s0 < M; s0++) { // 밝은 덩어리마다: 테두리 · 가린 칸에 닿으면 배경, 닫힌 구멍은 모눈선(밝기 150~205 · 색 옅음)이 3% 넘게 보이면 배경 (다리 사이 · 팔 안쪽)
      if (seen[s0] || !pass[s0]) continue; const st = [s0], mem = []; seen[s0] = 1; let edge = false, grid = 0, gridAt = 0;
      while (st.length) { const j = st.pop(); mem.push(j); const x = j % rw, y = (j / rw) | 0; if (x === 0 || y === 0 || x === rw - 1 || y === rh - 1 || pass[j] === 2) edge = true;
        const L = lum(j), sat = Math.max(p[j * 4], p[j * 4 + 1], p[j * 4 + 2]) - Math.min(p[j * 4], p[j * 4 + 1], p[j * 4 + 2]); if (gx[x] || gy[y]) { gridAt++; if (L > 150 && L < 215 && sat < 50) grid++; }
        for (const k of [j - 1, j + 1, j - rw, j + rw]) if (k >= 0 && k < M && !seen[k] && pass[k] && Math.abs((k % rw) - x) <= 1) { seen[k] = 1; st.push(k); } }
      if (edge || (holes || []).some(([hx, hy]) => mem.includes(hy * rw + hx))) for (const j of mem) bg[j] = 1;
    }
    // 배경 옆 반쯤 밝은 테(외곽선 바깥 흐림) 1px 정리: 배경 3이웃 이상이면 배경
    for (let it = 0; it < 1; it++) { const add = []; for (let j = rw; j < M - rw; j++) if (!bg[j] && bg[j - 1] + bg[j + 1] + bg[j - rw] + bg[j + rw] >= 3) add.push(j); for (const j of add) bg[j] = 1; }
    for (let j = 0; j < M; j++) m[j] = bg[j] ? 0 : 1;
    // 가장 큰 덩어리만 (글자 · 부스러기 빼기)
    const lab = new Int32Array(M); let best = 0, bestN = 0, n = 0;
    for (let s = 0; s < M; s++) { if (!m[s] || lab[s]) continue; n++; const st = [s]; lab[s] = n; let A = 0; while (st.length) { const j = st.pop(); A++; const x = j % rw; for (const k of [j - 1, j + 1, j - rw, j + rw]) if (k >= 0 && k < M && m[k] && !lab[k] && Math.abs((k % rw) - x) <= 1) { lab[k] = n; st.push(k); } } if (A > bestN) { bestN = A; best = n; } }
    for (let j = 0; j < M; j++) m[j] = lab[j] === best ? 1 : 0;
  }
  return { c, m, w: rw, h: rh };
}

// 같은 틀로: 높이 맞추고 몸통 띠 가운데로
function normalize(s) {
  let y0 = s.h, y1 = -1; for (let j = 0; j < s.w * s.h; j++) if (s.m[j]) { const y = (j / s.w) | 0; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const k = SH / (y1 - y0 + 1); let sx = 0, n = 0;
  for (let y = Math.round(y0 + 0.42 * (y1 - y0)); y <= y0 + 0.48 * (y1 - y0); y++) { let bx0 = s.w, bx1 = 0; for (let j = 0; j < s.w * s.h; j++) if (s.m[j]) { const x = j % s.w; if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; } const mid = Math.round((bx0 + bx1) / 2); if (!s.m[y * s.w + mid]) continue; let a = mid, b = mid; while (a > 0 && s.m[y * s.w + a - 1]) a--; while (b < s.w - 1 && s.m[y * s.w + b + 1]) b++; sx += (a + b) / 2; n++; } // 줄마다 몸통 칸(가운데를 지나는 칸)의 가운데 — 팔 · 손이 달라도 흔들리지 않게
  const cx = sx / n, ox = NW / 2 - cx * k, oy = TOP - y0 * k;
  const mc = cvs(s.w, s.h), mg = mc.getContext('2d'), md = mg.createImageData(s.w, s.h); for (let j = 0; j < s.w * s.h; j++) { md.data[j * 4] = md.data[j * 4 + 1] = md.data[j * 4 + 2] = 255; md.data[j * 4 + 3] = s.m[j] ? 255 : 0; } mg.putImageData(md, 0, 0);
  const out = cvs(NW, NH), og = out.getContext('2d', { willReadFrequently: true }); og.imageSmoothingQuality = 'high'; og.drawImage(mc, ox, oy, s.w * k, s.h * k);
  const a = og.getImageData(0, 0, NW, NH).data, m = new Uint8Array(N); for (let j = 0; j < N; j++) m[j] = a[j * 4 + 3] >= 128 ? 1 : 0;
  const col = cvs(NW, NH), cg = col.getContext('2d', { willReadFrequently: true }); cg.fillStyle = '#fff'; cg.fillRect(0, 0, NW, NH); cg.imageSmoothingQuality = 'high'; cg.drawImage(s.c, ox, oy, s.w * k, s.h * k);
  return { m, rgb: cg.getImageData(0, 0, NW, NH).data, col, k };
}

// 부위 (틀 좌표 — 원본에서 정함. 높이 비율 f = (y − 50) / 1400). side: L = 그림 왼쪽, R = 오른쪽
// 각도는 '세로에서 바깥으로 기운 각' (어깨선 · 발은 '가로에서 기운 각')
export const PARTS = {
  어깨선: { kind: 'top', from: 0.30, L: [395, 450], R: [550, 605] }, // 높이 0.30 아래에서 (늘어진 머리카락 밑) 처음 만나는 윗선 y(x)
  위팔: { kind: 'edge', y: [0.40, 0.45] }, // 바깥선 x(y)
  아래팔: { kind: 'edge', y: [0.465, 0.505] },
  손: { kind: 'blob', y: [0.50, 0.58], x: 315 }, // 바깥 x 315 (오른쪽은 685) 밖 덩어리의 긴 축
  골반: { kind: 'edge', y: [0.49, 0.565], after: true }, // 치마 옆선 (가운데 칸의 끝 — 팔 · 손 칸은 건너뜀)
  허벅지: { kind: 'edge', y: [0.60, 0.68], after: true },
  종아리: { kind: 'edge', y: [0.72, 0.85], after: true },
  발: { kind: 'bottom', L: [365, 495], R: [505, 635] }, // 신발 밑선 y(x)
};
const fit = (pts0) => { // 최소제곱 직선 v = a·u + b → a (한 번 맞춘 뒤 4px 넘게 벗어난 점은 빼고 다시 — 머리카락 끝 · 리본 같은 튀는 점)
  let pts = pts0; for (let it = 0; it < 2; it++) { const a = fit1(pts); if (!isFinite(a)) return a; const n = pts.length; let su = 0, sv = 0; for (const [u, v] of pts) { su += u; sv += v; } const b = (sv - a * su) / n; const keep = pts.filter(([u, v]) => Math.abs(v - (a * u + b)) <= 4); if (keep.length < n * 0.6 || keep.length === n) break; pts = keep; }
  return fit1(pts);
};
const fit1 = (pts) => {
  const n = pts.length; if (n < 5) return NaN; let su = 0, sv = 0, suu = 0, suv = 0; for (const [u, v] of pts) { su += u; sv += v; suu += u * u; suv += u * v; }
  return (n * suv - su * sv) / (n * suu - su * su);
};
const deg = (r) => (Math.atan(r) * 180) / Math.PI;
function angles(m) {
  const row = (y) => { const xs = []; let inn = false; for (let x = 0; x < NW; x++) { const v = m[y * NW + x]; if (v && !inn) xs.push(x); if (!v && inn) xs.push(x - 1); inn = !!v; } return xs; }; // 줄의 칸 경계들
  const Y = (f) => Math.round(TOP + f * SH), out = {}, lines = [];
  for (const [name, P] of Object.entries(PARTS)) {
    for (const side of ['L', 'R']) {
      let a = NaN, seg = null;
      if (P.kind === 'top') { const [x0, x1] = side === 'L' ? P.L : P.R, pts = []; for (let x = x0; x <= x1; x++) { let y = Y(P.from); while (y < NH && m[y * NW + x]) y++; while (y < NH && !m[y * NW + x]) y++; if (y < NH) pts.push([x, y]); } a = -deg(fit(pts)) * (side === 'L' ? 1 : -1); seg = pts.length ? [pts[0], pts[pts.length - 1]] : null; } // 바깥이 내려가면 +
      else if (P.kind === 'edge') {
        const pts = []; for (let y = Y(P.y[0]); y <= Y(P.y[1]); y++) { const xs = row(y); let x;
          if (P.after === undefined) x = side === 'L' ? xs[0] : xs[xs.length - 1];
          else { const st = xs.filter((_, i) => i % 2 === 0), en = xs.filter((_, i) => i % 2 === 1); x = side === 'L' ? Math.max(...st.filter((v) => v < NW / 2)) : Math.min(...en.filter((v) => v > NW / 2)); if (!isFinite(x)) x = undefined; } // 가운데에 가장 가까운 칸의 바깥 끝 (치마 · 다리)
          if (x !== undefined && x < NW) pts.push([y, x]); }
        a = deg(fit(pts)) * (side === 'L' ? -1 : 1); seg = pts.length ? [[pts[0][1], pts[0][0]], [pts[pts.length - 1][1], pts[pts.length - 1][0]]] : null; // 아래로 갈수록 바깥이면 +
      } else if (P.kind === 'blob') { // 손: 가로에서 기운 각 (손끝이 내려가면 +)
        let sx = 0, sy = 0, n = 0; const ps = []; for (let y = Y(P.y[0]); y <= Y(P.y[1]); y++) for (let x = side === 'L' ? 0 : NW - P.x; x < (side === 'L' ? P.x : NW); x++) if (m[y * NW + x]) { ps.push([x, y]); sx += x; sy += y; n++; }
        if (n > 50) { const mx = sx / n, my = sy / n; let cxx = 0, cyy = 0, cxy = 0; for (const [x, y] of ps) { cxx += (x - mx) ** 2; cyy += (y - my) ** 2; cxy += (x - mx) * (y - my); } const th = 0.5 * Math.atan2(2 * cxy, cxx - cyy); a = ((th * 180) / Math.PI) * (side === 'L' ? -1 : 1); const L = 60; seg = [[mx - L * Math.cos(th), my - L * Math.sin(th)], [mx + L * Math.cos(th), my + L * Math.sin(th)]]; }
      } else if (P.kind === 'bottom') { const pts = [], [x0, x1] = side === 'L' ? P.L : P.R; for (let x = x0; x <= x1; x++) { let y = NH - 1; while (y > 0 && !m[y * NW + x]) y--; if (y > NH * 0.8) pts.push([x, y]); } const ys = pts.map((q) => q[1]).sort((u, v) => u - v), lim = ys[Math.floor(ys.length * 0.6)] - 6; const flat = pts.filter((q) => q[1] >= lim); a = -deg(fit(flat)) * (side === 'L' ? 1 : -1); seg = flat.length ? [flat[0], flat[flat.length - 1]] : null; }
      out[`${name} ${side === 'L' ? '왼' : '오'}`] = a; if (seg) lines.push([name, side, seg]);
    }
  }
  return { out, lines };
}

// 외곽선 굵기: 실루엣 테두리 점마다 안쪽으로 어두운 점이 몇 px 이어지는지 (틀 1400 높이 기준 px)
const DARK = (p, i) => 0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2] < 120;
const BANDS = { 머리: [0, 0.36], '몸 · 팔': [0.36, 0.62], 다리: [0.62, 0.79], 신발: [0.79, 1] };
function lineWidth(nm) {
  const { m, rgb } = nm, out = new Uint8Array(N); for (let j = 0; j < N; j++) out[j] = m[j] ? 0 : 1;
  const dIn = dist(out, NW, NH), res = {}, perPt = [];
  for (const [b, [f0, f1]] of Object.entries(BANDS)) {
    const ws = []; let gaps = 0;
    for (let y = Math.round(TOP + f0 * SH) + 1; y < TOP + f1 * SH && y < NH - 1; y++) for (let x = 1; x < NW - 1; x++) {
      const j = y * NW + x; if (!m[j] || !(out[j - 1] || out[j + 1] || out[j - NW] || out[j + NW])) continue; // 테두리 점
      if ((x + y) % 3) continue; // 1/3 만 (속도)
      const gx = dIn[j + 1] - dIn[j - 1], gy = dIn[j + NW] - dIn[j - NW], L = Math.hypot(gx, gy) || 1; let w = 0, started = false;
      for (let t = 0; t < 30; t += 0.5) { const xx = Math.round(x + (gx / L) * t), yy = Math.round(y + (gy / L) * t); if (xx < 0 || yy < 0 || xx >= NW || yy >= NH) break; const k = (yy * NW + xx) * 4; if (DARK(rgb, k)) { started = true; w += 0.5; } else if (started || t > 4) break; }
      ws.push(w); if (w === 0) gaps++; perPt.push([x, y, w]);
    }
    ws.sort((a, b) => a - b); const med = ws[ws.length >> 1] || 0;
    let jag = 0; { const nz = ws.filter((v) => v > 0); const mean = nz.reduce((a, b) => a + b, 0) / (nz.length || 1); jag = Math.sqrt(nz.reduce((a, v) => a + (v - mean) ** 2, 0) / (nz.length || 1)) / (mean || 1); }
    res[b] = { med, gap: ws.length ? (gaps / ws.length) * 100 : 0, jag: jag * 100 };
  }
  return { res, perPt };
}

let REFN = null;
export async function refNorm() { if (!REFN) REFN = normalize(await silhouette(REF.src, REF)); return REFN; }

// 비교 실행. src: 제작본 경로 또는 Image/Canvas. opt: { rect, hide, name, save = true }
export async function run(src, opt = {}) {
  const t0 = performance.now(), A = await refNorm(), B = opt.norm || normalize(await silhouette(src, opt));
  let inter = 0, uni = 0; for (let j = 0; j < N; j++) { const a = A.m[j], b = B.m[j]; if (a && b) inter++; if (a || b) uni++; }
  const iou = (inter / uni) * 100;
  const edge = (m) => { const e = new Uint8Array(N); for (let y = 1; y < NH - 1; y++) for (let x = 1; x < NW - 1; x++) { const j = y * NW + x; if (m[j] && (!m[j - 1] || !m[j + 1] || !m[j - NW] || !m[j + NW])) e[j] = 1; } return e; };
  const eA = edge(A.m), eB = edge(B.m), dA = dist(eA, NW, NH), dB = dist(eB, NW, NH);
  // 벗어남 = 어긋난 칸(원본만 · 제작본만)의 가장 두꺼운 폭. 테두리끼리 거리로 재면 붙어 있던 두 신발 사이가 3px 만 벌어져도 틈 깊이가 다 잡혀서 폭으로 잼
  const same = new Uint8Array(N); for (let j = 0; j < N; j++) same[j] = A.m[j] === B.m[j] ? 1 : 0;
  const dX = dist(same, NW, NH); let dev = 0, at = [0, 0]; for (let j = 0; j < N; j++) if (!same[j] && dX[j] > dev) { dev = dX[j]; at = [j % NW, (j / NW) | 0]; }
  dev = dev * 2 - 1; if (dev < 0) dev = 0;
  const devPct = (dev / SH) * 100;
  const angA = angles(A.m), angB = angles(B.m), lwA = lineWidth(A), lwB = lineWidth(B);
  const table = [
    ['전체 윤곽 겹침(IoU)', iou.toFixed(2) + '%', `≥ ${PASS.iou}%`, iou >= PASS.iou],
    ['가장 많이 벗어난 곳', `${devPct.toFixed(2)}% (${dev.toFixed(1)}px / 1400, 틀 (${at[0]}, ${at[1]}))`, `≤ ${PASS.maxDev}%`, devPct <= PASS.maxDev],
  ];
  for (const b of Object.keys(BANDS)) { const r = lwA.res[b].med, s = lwB.res[b].med, d = r ? (Math.abs(s - r) / r) * 100 : 0; table.push([`선 굵기 ${b}`, `원본 ${r.toFixed(1)} · 제작 ${s.toFixed(1)}px (${d.toFixed(0)}%), 끊김 ${lwB.res[b].gap.toFixed(1)}% · 들쭉 ${lwB.res[b].jag.toFixed(0)}% (원본 ${lwA.res[b].gap.toFixed(1)}% · ${lwA.res[b].jag.toFixed(0)}%)`, `≤ ${PASS.line}%`, d <= PASS.line && lwB.res[b].gap <= lwA.res[b].gap + 2]); }
  for (const k of Object.keys(angA.out)) { const r = angA.out[k], s = angB.out[k], d = Math.abs(s - r); table.push([`각도 ${k}`, `원본 ${r.toFixed(1)}° · 제작 ${isNaN(s) ? '—' : s.toFixed(1) + '°'} (차 ${isNaN(d) ? '—' : d.toFixed(1)}°)`, `≤ ${PASS.angle}°`, d <= PASS.angle]); }
  const pass = table.every((r) => r[3]);
  // 그림: 회색 = 겹침, 빨강 = 원본만, 파랑 = 제작본만, 선 = 각도 (초록 원본 · 자홍 제작), 원 = 가장 많이 벗어난 곳
  const out = cvs(NW * 2 + 20, NH), g = out.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, out.width, NH);
  const id = g.createImageData(NW, NH); for (let j = 0; j < N; j++) { const a = A.m[j], b = B.m[j], q = j * 4; const c = a && b ? [205, 205, 210] : a ? [235, 40, 40] : b ? [40, 90, 235] : [255, 255, 255]; id.data[q] = c[0]; id.data[q + 1] = c[1]; id.data[q + 2] = c[2]; id.data[q + 3] = 255; if (eA[j]) { id.data[q] = 120; id.data[q + 1] = 120; id.data[q + 2] = 130; } } g.putImageData(id, 0, 0);
  const seg = (lines, color) => { g.strokeStyle = color; g.lineWidth = 3; for (const [, , [[x0, y0], [x1, y1]]] of lines) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); } };
  seg(angA.lines, '#0a0'); seg(angB.lines, '#d0d');
  g.strokeStyle = '#f80'; g.lineWidth = 4; g.beginPath(); g.arc(at[0], at[1], Math.max(14, dev * 2), 0, 7); g.stroke();
  // 오른쪽: 제작본 위에 선 굵기 차 (빨강 = 원본보다 굵음, 파랑 = 가늚, 노랑 = 끊김)
  g.globalAlpha = 0.45; g.drawImage(B.col, NW + 20, 0); g.globalAlpha = 1;
  const refW = {}; for (const b of Object.keys(BANDS)) refW[b] = lwA.res[b].med;
  const bandOf = (y) => Object.entries(BANDS).find(([, [f0, f1]]) => y >= TOP + f0 * SH && y < TOP + f1 * SH)?.[0];
  // 점마다 원본의 가까운 테두리 점(8px 안) 굵기와 비교 — 원본 선도 자리마다 굵기가 달라서 부위 평균이 아니라 같은 자리끼리
  const cell = new Map(), key = (x, y) => ((x >> 3) << 12) | (y >> 3); for (const q of lwA.perPt) { const k = key(q[0], q[1]); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(q); }
  const near = (x, y) => { let best = null, bd = 64; for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const q of cell.get(key(x + dx * 8, y + dy * 8)) || []) { const d = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (d < bd) { bd = d; best = q; } } return best; };
  for (const [x, y, w] of lwB.perPt) { const q = near(x, y), r = q ? q[2] : refW[bandOf(y)] || 1, d = r ? (w - r) / r : w ? 1 : 0; g.fillStyle = w === 0 && r > 0 ? '#fc0' : Math.abs(w - r) <= 1 || Math.abs(d) <= 0.1 ? '#3b3' : d > 0 ? '#e22' : '#26e'; g.fillRect(NW + 20 + x - 2, y - 2, 4, 4); }
  g.font = 'bold 26px sans-serif'; g.fillStyle = pass ? '#080' : '#c00'; g.fillText(`${opt.name || '제작본'} — ${pass ? '통과' : '미통과'}  IoU ${iou.toFixed(1)}%  벗어남 ${devPct.toFixed(2)}%`, 20, 34);
  g.font = '18px sans-serif'; g.fillStyle = '#333'; g.fillText('회색 겹침 · 빨강 원본만 · 파랑 제작본만 · 초록/자홍 각도선 · 주황 원 최대 벗어남', 20, 60);
  g.fillText('선 굵기: 초록 ±10% · 빨강 굵음 · 파랑 가늚 · 노랑 끊김', NW + 40, 60);
  let ty = 90; g.font = '16px sans-serif'; for (const [k, v, , ok] of table) { if (!ok) { g.fillStyle = '#c00'; g.fillText(`✗ ${k}: ${v}`, 20, ty); ty += 20; } }
  if (opt.save !== false) await fetch(`http://127.0.0.1:5199/?p=avatar51/synchro/${opt.name || 'result'}.png&b64=1`, { method: 'POST', body: out.toDataURL('image/png').split(',')[1] }).catch(() => {});
  return { pass, table, iou, devPct, angles: { ref: angA.out, made: angB.out }, line: { ref: lwA.res, made: lwB.res }, ms: Math.round(performance.now() - t0), canvas: out };
}

// 원본 몸 좌표 · 각도 표 (그림 세션용). 게임 틀(1024×1536, 머리 맨 위 90 · 신발 밑 1480, 가운데 512)로도 바꿔 줌
export async function refTable() {
  const A = await refNorm(), { out } = angles(A.m), g = (x, y) => [Math.round(512 + (x - NW / 2) * (1390 / SH)), Math.round(90 + (y - TOP) * (1390 / SH))];
  const rows = {}; const row = (y) => { const xs = []; let inn = false; for (let x = 0; x < NW; x++) { const v = A.m[y * NW + x]; if (v && !inn) xs.push(x); if (!v && inn) xs.push(x - 1); inn = !!v; } return xs; };
  for (let f = 0; f <= 1.0001; f += 0.02) { const y = Math.round(TOP + f * SH); rows[f.toFixed(2)] = { 틀y: y, 게임y: g(0, y)[1], 칸: row(Math.min(NH - 1, y)).map((x) => g(x, y)[0]) }; }
  return { angles: out, rows, line: lineWidth(A).res };
}

// 도구 확인용: 원본을 일부러 틀리게. arm: 왼팔을 어깨 기준 deg 도 내림, leg: 오른다리를 px 만큼 바깥으로, shift: 그림 전체를 px 옮김(통과해야 함)
export async function tamper({ deg: dg = 0, px = 0, shift = 0 } = {}) {
  const s = await silhouette(REF.src, REF), W = s.w, H = s.h;
  const src = cvs(W, H), sg = src.getContext('2d'); sg.drawImage(s.c, 0, 0); { const d = sg.getImageData(0, 0, W, H); for (let j = 0; j < W * H; j++) d.data[j * 4 + 3] = s.m[j] ? 255 : 0; sg.putImageData(d, 0, 0); }
  const o = cvs(W + 20, H), og = o.getContext('2d'); og.translate(shift, 0);
  // 원본 좌표 (rect 안): 왼팔 = 아래 다각형 / 오른다리 = 다리 사이(x 131) 오른쪽 · 치마 밑(y 335) 아래
  const arm = (c) => { c.moveTo(0, 195); c.lineTo(96, 195); c.lineTo(92, 270); c.lineTo(62, 275); c.lineTo(60, 330); c.lineTo(0, 330); c.closePath(); }; // 왼팔 (어깨 관절 ≈ (90, 205), 치마 옆선 x 62 바깥)
  og.save(); og.beginPath(); og.rect(-50, -50, W + 100, H + 100); arm(og); og.clip('evenodd'); og.drawImage(src, 0, 0); og.restore();
  og.save(); og.beginPath(); arm(og); og.clip(); og.translate(90, 205); og.rotate((-dg * Math.PI) / 180); og.translate(-90, -205); og.drawImage(src, 0, 0); og.restore();
  if (px) { const leg = cvs(W + 20, H), lg = leg.getContext('2d'); lg.drawImage(o, 0, 0); og.clearRect(131, 335, W, H); og.drawImage(leg, 131, 335, W - 131, H - 335, 131 + px, 335, W - 131, H - 335); }
  return o;
}
