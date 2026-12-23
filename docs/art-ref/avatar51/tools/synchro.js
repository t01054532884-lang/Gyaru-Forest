// 51 싱크로율 측정 (3팀 12/23) — 기획 51 7-1 통과 기준을 자동으로 잼
// 개발 서버(브라우저) 콘솔:
//   const Y = await import('/docs/art-ref/avatar51/tools/synchro.js');
//   const r = await Y.run('/docs/art-ref/avatar51/<제작본>.png');          // 제작본 = 투명 배경 PNG (게임 1024×1536 등 아무 크기)
//   r.table  → 7-1 표 숫자 · 통과 여부,  그림은 docs/art-ref/avatar51/synchro/<이름>.png 로 저장 (저장 서버 5199 가 켜져 있을 때)
//   배경이 있는 그림은 Y.run(src, { rect: [x, y, w, h] }) 로 잘라서 (배경은 테두리 색에서 자동으로 지움)
// 원본 = gpt/01-a.webp (확정 원본, 7-2). 기획서 4번 칸과 비교는 { ref: 'plan' }
// 각도는 그림마다 따로 찾은 관절점(목 · 어깨 끝 · 겨드랑이 · 팔꿈치 · 손목 · 손끝 · 허리 · 치마 끝 · 무릎) 사이에서 잼 — 머리 크기가 달라도 흔들리지 않게
// 맞추는 법: 두 그림의 실루엣을 같은 높이(머리 맨 위 ~ 신발 밑 = 1400)로 늘리고, 가로는 허리 띠(높이 42~48%, 팔과 떨어진 곳)의 몸통 칸 가운데로 맞춤 → 같은 틀(1000×1500)에서 비교

const NW = 1000, NH = 1500, TOP = 50, SH = 1400, N = NW * NH;
export const REF = { src: '/docs/art-ref/avatar51/gpt/01-a.webp' }; // 확정 원본 (기획 51 7-2, 1024×1536 투명)
export const PLAN_REF = { // 선택: 기획서 4번 칸 (run(src, { ref: 'plan' }))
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
  return { m, rgb: cg.getImageData(0, 0, NW, NH).data, col, k, ox, oy };
}

const fit = (pts0) => { // 최소제곱 직선 v = a·u + b → a (한 번 맞춘 뒤 4px 넘게 벗어난 점은 빼고 다시 — 머리카락 끝 · 리본 같은 튀는 점)
  let pts = pts0; for (let it = 0; it < 2; it++) { const a = fit1(pts); if (!isFinite(a)) return a; const n = pts.length; let su = 0, sv = 0; for (const [u, v] of pts) { su += u; sv += v; } const b = (sv - a * su) / n; const keep = pts.filter(([u, v]) => Math.abs(v - (a * u + b)) <= 4); if (keep.length < n * 0.6 || keep.length === n) break; pts = keep; }
  return fit1(pts);
};
const fit1 = (pts) => {
  const n = pts.length; if (n < 5) return NaN; let su = 0, sv = 0, suu = 0, suv = 0; for (const [u, v] of pts) { su += u; sv += v; suu += u * u; suv += u * v; }
  return (n * suv - su * sv) / (n * suu - su * su);
};
const deg = (r) => (Math.atan(r) * 180) / Math.PI;
// ── 관절점: 그림마다 따로 찾음 (머리 크기 · 정한 높이와 상관없이) ──────────────────────────────
// 줄 칸 = 그 줄에서 이어진 실루엣 구간 [시작 x, 끝 x]. 몸통 칸 = 가운데(x 500, 허리로 맞춘 자리)를 지나는 칸
const segsOf = (m, y) => { const o = []; let s = -1; for (let x = 0; x < NW; x++) { const v = m[y * NW + x]; if (v && s < 0) s = x; if (!v && s >= 0) { o.push([s, x - 1]); s = -1; } } if (s >= 0) o.push([s, NW - 1]); return o; };
const centreSeg = (m, y, cx = NW / 2) => { let best = null, bd = 1e9; for (const sg of segsOf(m, y)) { const d = cx < sg[0] ? sg[0] - cx : cx > sg[1] ? cx - sg[1] : 0; if (d < bd) { bd = d; best = sg; } } return bd <= 30 ? best : null; };
const fitXY = (pts) => fit(pts.map(([x, y]) => [y, x])); // x = a·y + b 의 a
const outDeg = (side, dx, dy) => (Math.atan2(side < 0 ? -dx : dx, dy) * 180) / Math.PI; // 세로에서 바깥으로 기운 각 (+ = 바깥)
export function marks(m) {
  let y0 = NH, y1 = 0; for (let j = 0; j < N; j++) if (m[j]) { const y = (j / NW) | 0; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const H = y1 - y0, cx = NW / 2, w = (y) => { const s = centreSeg(m, y, cx); return s ? s[1] - s[0] : 0; };
  let fy = y0, fw = 0; for (let y = y0; y < y0 + 0.4 * H; y++) { const v = w(y); if (v > fw) { fw = v; fy = y; } } // 얼굴 · 머리 가장 넓은 줄
  let ny = fy, nw = 1e9; for (let y = fy; y < y0 + 0.55 * H; y++) { const v = w(y); if (v > 0 && v < nw) { nw = v; ny = y; } } // 목 = 그 아래 몸통 칸이 가장 가는 줄
  { let a0 = ny, a1 = ny; while (a0 > fy && w(a0 - 1) > 0 && w(a0 - 1) <= nw + 3) a0--; while (a1 < y0 + 0.55 * H && w(a1 + 1) > 0 && w(a1 + 1) <= nw + 3) a1++; ny = Math.round((a0 + a1) / 2); } // 거의 같은 폭(+3px)이 이어지는 목 구간의 가운데 — 1~2px 차로 가장 가는 줄이 튀지 않게
  const P = { top: y0, bottom: y1, neckY: ny, side: {} };
  const edgeX = (y, side) => { const sg = centreSeg(m, y, cx); return sg ? (side < 0 ? sg[0] : sg[1]) : NaN; };
  // 허리 · 치마 끝 · 다리 갈라짐 (몸통 칸)
  let ay0 = NaN; // 양쪽 겨드랑이 중 높은 쪽 (허리 찾는 시작)
  for (const side of [-1, 1]) {
    const S = {}; P.side[side] = S;
    S.neck = [edgeX(ny, side), ny];
    let ay = NaN; for (let y = ny + Math.round(0.03 * H); y < y0 + 0.62 * H; y++) { const a = edgeX(y - 1, side), b = edgeX(y, side); if ((b - a) * -side > 12) { ay = y; S.armpit = [b, y]; S.armOuter = [a, y - 1]; break; } } // 겨드랑이 = 몸통 칸 끝이 안쪽으로 뚝 들어오는 줄 (팔이 떨어짐)
    if (isNaN(ay)) continue; ay0 = isNaN(ay0) ? ay : Math.min(ay0, ay);
    // 어깨 끝 = 목 옆 ~ 겨드랑이 바로 위 팔 바깥까지 몸통 칸 끝선에서, 두 끝을 잇는 줄로부터 가장 바깥으로 튀어나온 점
    { const p0 = S.neck, p1 = [edgeX(ay - 1, side), ay - 1]; let best = -1; for (let y = ny; y < ay; y++) { const x = edgeX(y, side); if (isNaN(x)) continue; const d = ((p1[0] - p0[0]) * (y - p0[1]) - (p1[1] - p0[1]) * (x - p0[0])) * -side; if (d > best) { best = d; S.shoulder = [x, y]; } } } // 바깥쪽(side 방향)으로 볼록한 쪽만
    // 팔: 겨드랑이 아래 몸통 칸 바깥의 칸들
    const arm = []; let miss = 0;
    for (let y = ay; y < y0 + 0.8 * H && miss < 4; y++) { const t = centreSeg(m, y, cx); if (!t) break; const ss = segsOf(m, y).filter((sg) => (side < 0 ? sg[1] < t[0] - 1 : sg[0] > t[1] + 1)); if (!ss.length) { if (arm.length) miss++; continue; } miss = 0; const a = Math.min(...ss.map((s) => s[0])), b = Math.max(...ss.map((s) => s[1])); arm.push({ y, a, b, w: b - a, mid: (a + b) / 2 }); }
    if (arm.length > 10) {
      const n = arm.length; let wmin = 1e9; for (let i = Math.floor(0.35 * n); i < 0.85 * n; i++) wmin = Math.min(wmin, arm[i].w);
      let wi = Math.floor(0.35 * n); for (let i = Math.floor(0.35 * n); i < 0.85 * n; i++) if (arm[i].w <= wmin * 1.15) wi = i; // 손목 = 팔 줄 중 가장 가는 곳 근처의 가장 아래 (손가락이 퍼지기 직전)
      S.armTop = [arm[0].mid, arm[0].y]; S.wrist = [arm[wi].mid, arm[wi].y]; S.arm = arm.slice(0, wi + 1).map((r) => [r.mid, r.y]);
      { const p0 = S.armTop, p1 = S.wrist; let best = -1; S.elbow = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2]; for (let i = 1; i < wi; i++) { const x = arm[i].mid, y = arm[i].y, d = Math.abs((p1[0] - p0[0]) * (y - p0[1]) - (p1[1] - p0[1]) * (x - p0[0])) / Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); if (d > best) { best = d; S.elbow = [x, y]; } } } // 팔꿈치 = 팔 가운데 줄이 가장 꺾인 곳
      { let bd = -1; for (let i = wi; i < n; i++) for (const x of [arm[i].a, arm[i].b]) { const d = Math.hypot(x - S.wrist[0], arm[i].y - S.wrist[1]); if (d > bd) { bd = d; S.finger = [x, arm[i].y]; } } } // 손끝 = 손목에서 가장 먼 점
    }
  }
  if (isNaN(ay0)) return P;
  let wy = ay0 + 5, wmn = 1e9; for (let y = ay0 + 5; y < ay0 + 0.15 * H; y++) { const v = w(y); if (v > 0 && v < wmn) { wmn = v; wy = y; } } P.waistY = wy; // 허리 = 겨드랑이 아래 몸통 칸이 가장 가는 줄
  let sy = NaN; for (let y = wy; y < y0 + 0.85 * H; y++) if (!m[y * NW + Math.round(cx)]) { sy = y; break; } // 다리 갈라짐 = 가운데가 처음 비는 줄
  if (isNaN(sy)) { let mx = 0; for (let y = wy; y < y0 + 0.85 * H; y++) { const v = w(y); mx = Math.max(mx, v); if (v < mx * 0.6) { sy = y; break; } } }
  P.splitY = sy; let hy = wy, hw = 0; for (let y = wy; y < sy; y++) { const v = w(y); if (v > hw) { hw = v; hy = y; } } // 치마 끝 = 그 위 가장 넓은 줄
  for (const side of [-1, 1]) {
    const S = P.side[side]; S.waist = [edgeX(wy, side), wy]; S.hem = [edgeX(hy, side), hy];
    // 다리: 가운데에 가장 가까운 그쪽 칸
    const leg = []; for (let y = sy; y <= y1; y++) { const ss = segsOf(m, y).filter((sg) => (side < 0 ? sg[0] < cx : sg[1] > cx)); if (!ss.length) continue; const sg = side < 0 ? ss.reduce((a, b) => (b[0] > a[0] ? b : a)) : ss.reduce((a, b) => (b[1] < a[1] ? b : a)); leg.push({ y, a: sg[0], b: sg[1], w: sg[1] - sg[0], mid: (sg[0] + sg[1]) / 2 }); }
    if (leg.length < 20) continue;
    let run = 1e9, top = leg.length - 1; for (let i = 0; i < leg.length; i++) { const y = leg[i].y; if (y < sy + 0.02 * H) continue; if (y > sy + 0.05 * H && leg[i].w > run * 1.25) { top = i; break; } run = Math.min(run, leg[i].w); } // 레그워머 · 부츠 윗단 = 다리 폭이 뚝 넓어지는 줄
    let ki = 0, kw = 1e9; for (let i = 0; i < top; i++) if (leg[i].y >= sy + 0.02 * H && leg[i].w < kw) { kw = leg[i].w; ki = i; } // 무릎 = 그 위 다리가 가장 가는 줄
    S.knee = [leg[ki].mid, leg[ki].y]; S.kneeEdge = [leg[ki].a, leg[ki].b]; S.cuff = [leg[top].mid, leg[top].y];
    S.thighPts = leg.filter((r) => r.y >= sy + 0.01 * H && r.y <= leg[ki].y).map((r) => [r.mid, r.y]);
    const yc = leg[ki].y + 0.55 * (y1 - leg[ki].y); S.calfPts = leg.filter((r) => r.y >= leg[ki].y && r.y <= yc).map((r) => [r.mid, r.y]);
    S.thighTop = S.thighPts[0]; S.calfEnd = S.calfPts[S.calfPts.length - 1];
    // 발: 신발 밑선 (그쪽 신발 칸 폭 안에서 가장 아래 점들 중 평평한 부분)
    const fr = leg.find((r) => r.y >= y1 - 0.06 * H) || leg[leg.length - 1], pts = []; for (let x = fr.a; x <= fr.b; x++) { let y = y1; while (y > fr.y && !m[y * NW + x]) y--; if (y > fr.y) pts.push([x, y]); }
    if (pts.length > 8) { const ys = pts.map((q) => q[1]).sort((u, v) => u - v), lim = ys[Math.floor(ys.length * 0.6)] - 6; S.solePts = pts.filter((q) => q[1] >= lim); }
  }
  return P;
}
// 관절점 사이 각도 (세로에서 바깥으로 기운 각, 어깨선 · 발은 가로에서 바깥이 내려간 각)
export function anglesOf(P) {
  const out = {}, lines = [];
  for (const side of [-1, 1]) {
    const S = P.side[side] || {}, nm = side < 0 ? '왼' : '오', seg = (k, a, b) => { if (a && b) lines.push([k, side, [a, b]]); };
    const two = (k, a, b, fn) => { out[`${k} ${nm}`] = a && b ? fn(b[0] - a[0], b[1] - a[1]) : NaN; seg(k, a, b); };
    two('어깨선', S.neck, S.shoulder, (dx, dy) => (Math.atan2(dy, Math.abs(dx)) * 180) / Math.PI);
    // 팔은 두 점이 아니라 그 사이 팔 가운데 줄에 직선을 맞춤 (양 끝 15% 빼고 — 겨드랑이 틈 · 팔꿈치 꺾임에 덜 흔들리게)
    const armFit = (a, b) => { const pts = (S.arm || []).filter(([, y]) => y >= a[1] + 0.15 * (b[1] - a[1]) && y <= b[1] - 0.15 * (b[1] - a[1])); return pts.length > 5 ? (Math.atan(fitXY(pts) * (side < 0 ? -1 : 1)) * 180) / Math.PI : NaN; };
    out[`위팔 ${nm}`] = S.armTop && S.elbow ? armFit(S.armTop, S.elbow) : NaN; seg('위팔', S.armTop, S.elbow);
    out[`아래팔 ${nm}`] = S.elbow && S.wrist ? armFit(S.elbow, S.wrist) : NaN; seg('아래팔', S.elbow, S.wrist);
    two('손', S.wrist, S.finger, (dx, dy) => outDeg(side, dx, dy));
    two('골반(치마 옆선)', S.waist, S.hem, (dx, dy) => outDeg(side, dx, dy));
    out[`허벅지 ${nm}`] = S.thighPts?.length > 5 ? (Math.atan(fitXY(S.thighPts) * (side < 0 ? -1 : 1)) * 180) / Math.PI : NaN; seg('허벅지', S.thighTop, S.knee);
    out[`종아리 ${nm}`] = S.calfPts?.length > 5 ? (Math.atan(fitXY(S.calfPts) * (side < 0 ? -1 : 1)) * 180) / Math.PI : NaN; seg('종아리', S.knee, S.calfEnd);
    out[`발 ${nm}`] = S.solePts?.length > 5 ? -deg(fit(S.solePts)) * (side < 0 ? 1 : -1) : NaN; if (S.solePts?.length) seg('발', S.solePts[0], S.solePts[S.solePts.length - 1]);
  }
  return { out, lines };
}
const angles = (m) => anglesOf(marks(m));
// 머리 · 몸 따로 맞춘 겹침: 목 줄에서 나눠, 구간마다 높이를 맞추고 (머리는 얼굴 가운데, 몸은 허리 가운데로) 겹침
function partIoU(A, PA, B, PB) {
  const res = {};
  const cxOf = (m, y) => { const s = centreSeg(m, y); return s ? (s[0] + s[1]) / 2 : NW / 2; };
  for (const [name, a0, a1, b0, b1, ya, yb] of [['머리', PA.top, PA.neckY, PB.top, PB.neckY, Math.round((PA.top + PA.neckY) * 0.5), Math.round((PB.top + PB.neckY) * 0.5)], ['몸', PA.neckY, PA.bottom, PB.neckY, PB.bottom, PA.waistY, PB.waistY]]) {
    const k = (b1 - b0) / (a1 - a0), ca = cxOf(A.m, ya), cb = cxOf(B.m, yb); let inter = 0, uni = 0;
    for (let y = a0; y <= a1; y++) { const yb2 = Math.round(b0 + (y - a0) * k); if (yb2 < 0 || yb2 >= NH) continue; for (let x = 0; x < NW; x++) { const xb = Math.round(cb + (x - ca) * k); const a = A.m[y * NW + x], b = xb >= 0 && xb < NW ? B.m[yb2 * NW + xb] : 0; if (a && b) inter++; if (a || b) uni++; } }
    res[name] = { iou: uni ? (inter / uni) * 100 : 0, scale: k };
  }
  return res;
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

const REFN = {};
export async function refNorm(which = 'a') { const R = which === 'plan' ? PLAN_REF : REF; if (!REFN[which]) REFN[which] = normalize(await silhouette(R.src, R)); return REFN[which]; }

// 비교 실행. src: 제작본 경로 또는 Image/Canvas. opt: { rect, hide, holes, name, save = true, ref: 'a'(01-a, 기본) | 'plan'(1-plan-v1 4번 칸) }
export async function run(src, opt = {}) {
  const t0 = performance.now(), A = await refNorm(opt.ref || 'a'), B = opt.norm || normalize(await silhouette(src, opt));
  let inter = 0, uni = 0; for (let j = 0; j < N; j++) { const a = A.m[j], b = B.m[j]; if (a && b) inter++; if (a || b) uni++; }
  const iou = (inter / uni) * 100;
  const edge = (m) => { const e = new Uint8Array(N); for (let y = 1; y < NH - 1; y++) for (let x = 1; x < NW - 1; x++) { const j = y * NW + x; if (m[j] && (!m[j - 1] || !m[j + 1] || !m[j - NW] || !m[j + NW])) e[j] = 1; } return e; };
  const eA = edge(A.m);
  // 벗어남 = 어긋난 칸(원본만 · 제작본만)의 가장 두꺼운 폭. 테두리끼리 거리로 재면 붙어 있던 두 신발 사이가 3px 만 벌어져도 틈 깊이가 다 잡혀서 폭으로 잼
  const same = new Uint8Array(N); for (let j = 0; j < N; j++) same[j] = A.m[j] === B.m[j] ? 1 : 0;
  const dX = dist(same, NW, NH); let dev = 0, at = [0, 0]; for (let j = 0; j < N; j++) if (!same[j] && dX[j] > dev) { dev = dX[j]; at = [j % NW, (j / NW) | 0]; }
  dev = dev * 2 - 1; if (dev < 0) dev = 0;
  const devPct = (dev / SH) * 100;
  const PA = marks(A.m), PB = marks(B.m), angA = anglesOf(PA), angB = anglesOf(PB), lwA = lineWidth(A), lwB = lineWidth(B), parts = partIoU(A, PA, B, PB);
  const headK = (PA.neckY - PA.top) / (PA.bottom - PA.top), headKB = (PB.neckY - PB.top) / (PB.bottom - PB.top);
  const table = [
    ['전체 윤곽 겹침(IoU)', iou.toFixed(2) + '%', `≥ ${PASS.iou}%`, iou >= PASS.iou],
    ['머리 구간 겹침 (따로 맞춤)', `${parts.머리.iou.toFixed(2)}% (머리 크기 제작/원본 ${(parts.머리.scale * 100).toFixed(1)}%)`, `≥ ${PASS.iou}%`, parts.머리.iou >= PASS.iou],
    ['몸 구간 겹침 (따로 맞춤)', `${parts.몸.iou.toFixed(2)}% (몸 길이 제작/원본 ${(parts.몸.scale * 100).toFixed(1)}%)`, `≥ ${PASS.iou}%`, parts.몸.iou >= PASS.iou],
    ['머리 : 키 (머리 맨 위~목 / 전체)', `원본 1 : ${(1 / headK).toFixed(2)} · 제작 1 : ${(1 / headKB).toFixed(2)}`, '참고', true],
    ['가장 많이 벗어난 곳', `${devPct.toFixed(2)}% (${dev.toFixed(1)}px / 1400, 틀 (${at[0]}, ${at[1]}))`, `≤ ${PASS.maxDev}%`, devPct <= PASS.maxDev],
  ];
  for (const b of Object.keys(BANDS)) { const r = lwA.res[b].med, s = lwB.res[b].med, d = r ? (Math.abs(s - r) / r) * 100 : 0; table.push([`선 굵기 ${b}`, `원본 ${r.toFixed(1)} · 제작 ${s.toFixed(1)}px (${d.toFixed(0)}%), 끊김 ${lwB.res[b].gap.toFixed(1)}% · 들쭉 ${lwB.res[b].jag.toFixed(0)}% (원본 ${lwA.res[b].gap.toFixed(1)}% · ${lwA.res[b].jag.toFixed(0)}%)`, `≤ ${PASS.line}%`, d <= PASS.line && lwB.res[b].gap <= lwA.res[b].gap + 2]); }
  for (const k of Object.keys(angA.out)) { const r = angA.out[k], s = angB.out[k], d = Math.abs(s - r); table.push([`각도 ${k}`, `원본 ${isNaN(r) ? '—' : r.toFixed(1) + '°'} · 제작 ${isNaN(s) ? '—' : s.toFixed(1) + '°'} (차 ${isNaN(d) ? '—' : d.toFixed(1)}°)`, `≤ ${PASS.angle}°`, d <= PASS.angle]); }
  const pass = table.every((r) => r[3]);
  // 그림: 회색 = 겹침, 빨강 = 원본만, 파랑 = 제작본만, 점 · 선 = 관절점과 각도 (초록 원본 · 자홍 제작), 원 = 가장 많이 벗어난 곳
  const out = cvs(NW * 2 + 20, NH), g = out.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, out.width, NH);
  const id = g.createImageData(NW, NH); for (let j = 0; j < N; j++) { const a = A.m[j], b = B.m[j], q = j * 4; const c = a && b ? [205, 205, 210] : a ? [235, 40, 40] : b ? [40, 90, 235] : [255, 255, 255]; id.data[q] = c[0]; id.data[q + 1] = c[1]; id.data[q + 2] = c[2]; id.data[q + 3] = 255; if (eA[j]) { id.data[q] = 120; id.data[q + 1] = 120; id.data[q + 2] = 130; } } g.putImageData(id, 0, 0);
  const draw = (P, ang, color) => { g.strokeStyle = color; g.fillStyle = color; g.lineWidth = 3; for (const [, , [[x0, y0], [x1, y1]]] of ang.lines) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
    for (const S of Object.values(P.side)) for (const k of ['neck', 'shoulder', 'armpit', 'elbow', 'wrist', 'finger', 'waist', 'hem', 'knee']) if (S[k]) { g.beginPath(); g.arc(S[k][0], S[k][1], 6, 0, 7); g.fill(); }
    g.setLineDash([6, 6]); g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, P.neckY); g.lineTo(NW, P.neckY); g.stroke(); g.setLineDash([]); };
  draw(PA, angA, '#0a0'); draw(PB, angB, '#d0d');
  g.strokeStyle = '#f80'; g.lineWidth = 4; g.beginPath(); g.arc(at[0], at[1], Math.max(14, dev * 2), 0, 7); g.stroke();
  // 오른쪽: 제작본 위에 선 굵기 차 (빨강 = 원본보다 굵음, 파랑 = 가늚, 노랑 = 끊김)
  g.globalAlpha = 0.45; g.drawImage(B.col, NW + 20, 0); g.globalAlpha = 1;
  const refW = {}; for (const b of Object.keys(BANDS)) refW[b] = lwA.res[b].med;
  const bandOf = (y) => Object.entries(BANDS).find(([, [f0, f1]]) => y >= TOP + f0 * SH && y < TOP + f1 * SH)?.[0];
  // 점마다 원본의 가까운 테두리 점(8px 안) 굵기와 비교 — 원본 선도 자리마다 굵기가 달라서 부위 평균이 아니라 같은 자리끼리
  const cell = new Map(), key = (x, y) => ((x >> 3) << 12) | (y >> 3); for (const q of lwA.perPt) { const k = key(q[0], q[1]); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(q); }
  const near = (x, y) => { let best = null, bd = 64; for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const q of cell.get(key(x + dx * 8, y + dy * 8)) || []) { const d = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (d < bd) { bd = d; best = q; } } return best; };
  for (const [x, y, w] of lwB.perPt) { const q = near(x, y), r = q ? q[2] : refW[bandOf(y)] || 1, d = r ? (w - r) / r : w ? 1 : 0; g.fillStyle = w === 0 && r > 0 ? '#fc0' : Math.abs(w - r) <= 1 || Math.abs(d) <= 0.1 ? '#3b3' : d > 0 ? '#e22' : '#26e'; g.fillRect(NW + 20 + x - 2, y - 2, 4, 4); }
  g.font = 'bold 26px sans-serif'; g.fillStyle = pass ? '#080' : '#c00'; g.fillText(`${opt.name || '제작본'} — ${pass ? '통과' : '미통과'}  IoU ${iou.toFixed(1)}% (머리 ${parts.머리.iou.toFixed(1)} · 몸 ${parts.몸.iou.toFixed(1)})  벗어남 ${devPct.toFixed(2)}%`, 20, 34);
  g.font = '18px sans-serif'; g.fillStyle = '#333'; g.fillText('회색 겹침 · 빨강 원본만 · 파랑 제작본만 · 점/선 관절점 · 각도 (초록 원본 · 자홍 제작) · 점선 목 · 주황 원 최대 벗어남', 20, 60);
  g.fillText('선 굵기: 초록 ±10% · 빨강 굵음 · 파랑 가늚 · 노랑 끊김', NW + 40, 60);
  let ty = 90; g.font = '16px sans-serif'; for (const [k, v, , ok] of table) { if (!ok) { g.fillStyle = '#c00'; g.fillText(`✗ ${k}: ${v}`, 20, ty); ty += 20; } }
  if (opt.save !== false) await fetch(`http://127.0.0.1:5199/?p=avatar51/synchro/${opt.name || 'result'}.png&b64=1`, { method: 'POST', body: out.toDataURL('image/png').split(',')[1] }).catch(() => {});
  return { pass, table, iou, parts, devPct, marks: { ref: PA, made: PB }, angles: { ref: angA.out, made: angB.out }, line: { ref: lwA.res, made: lwB.res }, ms: Math.round(performance.now() - t0), canvas: out };
}

// 원본 관절점 · 각도 표 (그림 세션 · bodytarget 용). 비교 틀 좌표와 원본 그림 픽셀 좌표 둘 다
export async function refTable(which = 'a') { return tableOf(await refNorm(which)); }
// 아무 그림이나 같은 표로 (원본 픽셀 좌표). 예: Y.measure('/docs/art-ref/avatar51/gpt/03-body-fit.webp')
export async function measure(src, opt = {}) { return tableOf(normalize(await silhouette(src, opt))); }
function tableOf(A) {
  const P = marks(A.m), { out } = anglesOf(P), o = (q) => q && [Math.round((q[0] - A.ox) / A.k), Math.round((q[1] - A.oy) / A.k)];
  const pts = {}; for (const [side, S] of Object.entries(P.side)) for (const [k, v] of Object.entries(S)) if (Array.isArray(v) && typeof v[0] === 'number' && v.length === 2 && k !== 'kneeEdge') pts[`${k}${side < 0 ? 'L' : 'R'}`] = { 틀: v.map(Math.round), 원본: o(v) };
  for (const k of ['top', 'neckY', 'waistY', 'splitY', 'bottom']) pts[k] = { 틀: Math.round(P[k]), 원본: Math.round((P[k] - A.oy) / A.k) };
  const rows = {}; for (let y = P.top; y <= P.bottom; y += 10) rows[Math.round((y - A.oy) / A.k)] = segsOf(A.m, y).map(([a, b]) => [Math.round((a - A.ox) / A.k), Math.round((b - A.ox) / A.k)]);
  return { angles: out, pts, rows, line: lineWidth(A).res, k: A.k, ox: A.ox, oy: A.oy };
}

// 도구 확인용: 원본(01-a)을 일부러 틀리게 (비교 틀 안에서). deg: 왼팔(겨드랑이 아래)을 팔 위 끝 기준으로 내림, px: 오른다리(갈라짐 아래)를 바깥으로, shift: 전체를 옮김 (통과해야 함), headK: 머리 구간(목 위)만 배율
export async function tamper({ deg: dg = 0, px = 0, shift = 0, headK = 1 } = {}) {
  const A = await refNorm('a'), P = marks(A.m), S = P.side[-1];
  const src = cvs(NW, NH), sg = src.getContext('2d'); sg.drawImage(A.col, 0, 0); { const d = sg.getImageData(0, 0, NW, NH); for (let j = 0; j < N; j++) d.data[j * 4 + 3] = A.m[j] ? 255 : 0; sg.putImageData(d, 0, 0); }
  const pick = (fn) => { const c = cvs(NW, NH), g = c.getContext('2d'); g.drawImage(src, 0, 0); const d = g.getImageData(0, 0, NW, NH); for (let j = 0; j < N; j++) if (!fn(j % NW, (j / NW) | 0)) d.data[j * 4 + 3] = 0; g.putImageData(d, 0, 0); return c; };
  const armPix = (x, y) => y >= S.armpit[1] && y < P.splitY + 200 && x < S.armpit[0] - 1 && x < (centreSeg(A.m, y)?.[0] ?? NW) - 1;
  const legPix = (x, y) => y >= P.splitY && x > NW / 2;
  const headPix = (x, y) => y < P.neckY;
  const o = cvs(NW, NH), g = o.getContext('2d'); g.translate(shift, 0);
  g.drawImage(pick((x, y) => !armPix(x, y) && !legPix(x, y) && !headPix(x, y)), 0, 0);
  g.save(); g.translate(S.armTop[0], S.armTop[1]); g.rotate((-dg * Math.PI) / 180); g.translate(-S.armTop[0], -S.armTop[1]); g.drawImage(pick(armPix), 0, 0); g.restore();
  g.drawImage(pick(legPix), px, 0);
  g.save(); g.translate(NW / 2, P.neckY); g.scale(headK, headK); g.translate(-NW / 2, -P.neckY); g.drawImage(pick(headPix), 0, 0); g.restore();
  return o;
}
