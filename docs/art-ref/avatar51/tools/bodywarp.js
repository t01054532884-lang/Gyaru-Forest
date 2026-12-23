// 51 새 체형 "공통 변형 틀" (3팀 12/23, 2차) — 옛 몸 → 새 몸(4-style-intro) 2D 변형
// 게임 코드는 안 바꿈. 개발 서버 콘솔에서:
//   const W = await import('/docs/art-ref/avatar51/tools/bodywarp.js'); const cv = await W.newBody(look, { dir: 'front' })
// 목표 값은 bodytarget.js (W.setTarget({...}) 로 바꿔 끼움 — 그림 세션이 몸을 따 오면 값만 교체)
// 방식 (역방향 매핑: 새 그림의 점마다 옛 그림의 어디를 가져올지)
//  - 몸통 · 목 · 다리: 높이 층마다 [옛 y → 새 y, 옛 반폭 → 새 반폭]. 가랑이 아래는 다리 가운데 기준, 치마는 골반 가운데 기준
//  - 팔: 뼈 사슬(어깨 → 팔꿈치 → 손목 → 손끝), 마디마다 굵기 비율
//  - 머리 묶음: (512, 678) 기준 HEAD_K 배 후 새 턱 자리로
//  - 2차: 신발은 발마다 한 덩어리로 옮겨 SHOE_S 배 / 가방 · 펜던트 같은 덩어리는 통째로 ITEM_S 배, 끈만 변형
//         바깥 외곽선은 변형된 선을 버리고 변형 뒤 실루엣에서 LINE_W 굵기로 다시 그음 (안쪽 주름선은 그대로)
import { renderDoll, layersOf } from '/src/paperdoll.js';
import { CLOTHES } from '/src/avatar.js';
import BASE from './bodytarget.js';

const W = 1024, H = 1536, CX = 512;
export const PIVOT = [512, 678], CUT = 668, NECK_TOP = 595;
export let T = { ...BASE };
const mapCache = {};
export function setTarget(v) { T = { ...BASE, ...v }; for (const k in mapCache) delete mapCache[k]; }

const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// 층 표에서 새 y → [옛 y, 옛 반폭, 새 반폭]
function level(tab, yN, t) {
  const rows = tab.map(([oy, ny, ow, nw]) => [oy, lerp(oy, ny, t), ow, lerp(ow, nw, t)]);
  if (yN <= rows[0][1]) { const [oy, ny, ow, nw] = rows[0]; return [oy + (yN - ny), ow, nw]; }
  for (let i = 1; i < rows.length; i++) {
    const [oy1, ny1, ow1, nw1] = rows[i - 1], [oy2, ny2, ow2, nw2] = rows[i];
    if (yN <= ny2) { const u = (yN - ny1) / (ny2 - ny1 || 1); return [lerp(oy1, oy2, u), lerp(ow1, ow2, u), lerp(nw1, nw2, u)]; }
  }
  const [oy, ny, ow, nw] = rows[rows.length - 1]; return [oy + (yN - ny), ow, nw];
}
// 옛 y → 새 y (몸통 층)
const yTop = (t) => Math.max(0, Math.floor(lerp(T.TRUNK[0][0], T.TRUNK[0][1], t)) - 40); // 지도 맨 위 줄
function trunkNewY(oyQ, t) { for (let y = yTop(t); y < H; y++) if (level(T.TRUNK, y, t)[0] >= oyQ) return y; return oyQ; }

// 점 p 에서 꺾인 선(뼈 사슬)까지: 가장 가까운 마디 i, 비율 u, 수직 거리(부호) v, 거리 d
function nearestOnChain(px, py, pts) {
  let best = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
    const u = ((px - ax) * dx + (py - ay) * dy) / L2, uc = Math.min(1, Math.max(0, u));
    const qx = ax + dx * uc, qy = ay + dy * uc, d = Math.hypot(px - qx, py - qy);
    if (!best || d < best.d) { const L = Math.sqrt(L2); best = { i, u: uc, v: ((px - ax) * -dy + (py - ay) * dx) / L, d, along: (u - uc) * L }; }
  }
  return best;
}

// 지도: 새 그림 점마다 옛 좌표 (sx, sy), 못 가져오면 NaN
export function buildMap(t = 1, mode = 'leg') { // mode: leg = 다리 따로 (몸 · 바지 · 양말), skirt = 가랑이 아래도 골반 가운데 기준 (치마 · 원피스)
  const key = t + mode;
  if (mapCache[key]) return mapCache[key];
  const { TRUNK, LEG, ARM, CROTCH, LEG_C, ARM_REACH } = T;
  const sx = new Float32Array(W * H).fill(NaN), sy = new Float32Array(W * H).fill(NaN);
  const armN = ARM.map((a) => [lerp(a[0], a[2], t), lerp(a[1], a[3], t)]), armO = ARM.map((a) => [a[0], a[1]]);
  const radN = ARM.map((a) => lerp(a[4], a[5], t)), radO = ARM.map((a) => a[4]);
  const crN = lerp(CROTCH[0], CROTCH[1], t), lcN = lerp(LEG_C[0], LEG_C[1], t), lcO = LEG_C[0];
  const last = TRUNK[TRUNK.length - 1], crR = last[2] / lerp(last[2], last[3], t);
  const yStart = Math.floor(lerp(TRUNK[0][0], TRUNK[0][1], t)) - 40;
  for (let y = yStart; y < H; y++) {
    const [oyT, owT, nwT] = level(TRUNK, y, t), [oyL, owL, nwL] = level(LEG, y, t);
    const legW = sstep(crN - 18, crN + 18, y); // 가랑이 위아래로 섞기
    for (let x = 0; x < W; x++) {
      const side = x < CX ? -1 : 1, mx = side < 0 ? x : 2 * CX - x; // 왼쪽 기준으로 접어서 계산
      const tx = CX + (mx - CX) * (owT / nwT), ty = oyT;
      let lx = mode === 'skirt' ? CX + (mx - CX) * crR : lcO + (mx - lcN) * (owL / nwL); const ly = oyL;
      if (mode !== 'skirt' && lx > CX - 1 && ly <= CROTCH[0] + 45) lx = CX - 1; // 가랑이 바로 밑: 새 다리 사이가 넓어진 만큼 옛 가운데 천을 늘려 씀 (바지 밑위)
      let ox = lerp(tx, lx, legW), oy = lerp(ty, ly, legW);
      if (mode !== 'skirt' && legW > 0.5 && (lx > CX - 8 && ly > CROTCH[0] + 45)) ox = NaN; // 가랑이 바로 밑(옛 +45)은 가운데까지 — 바지 밑위(가운데 천)가 끊기지 않게 // 다리 사이: 반대쪽 다리를 끌어오지 않게 (옛 오른다리는 거울보다 3px 안쪽, 옛 종아리 안쪽 선이 498 이라 CX − 14 에서 잘리면 안쪽 선이 들쭉날쭉)
      // 팔
      const nb = nearestOnChain(mx, y, armN);
      const rN = lerp(radN[nb.i], radN[nb.i + 1], nb.u), rO = lerp(radO[nb.i], radO[nb.i + 1], nb.u);
      let wA = 1 - sstep(rN * ARM_REACH, rN * (ARM_REACH + 0.9), nb.d);
      if (nb.i === 0 && nb.along < 0) wA *= 1 - sstep(0, rN, -nb.along); // 어깨 안쪽은 몸통
      const hwHere = nwT * (1 - legW) + (Math.abs(mx - lcN) < nwL ? 999 : 0) * legW;
      wA *= sstep(-rN * 0.3, rN * 0.6, CX - mx - hwHere + 4); // 몸통 안쪽이면 몸통 우선
      let trunkOK = !Number.isNaN(ox);
      if (trunkOK) { // 몸통 지도가 옛 팔 자리를 가져오면 못 씀 (어깨 관절 둘레 — 소매 위 · 퍼프 어깨 — 는 몸통 것)
        const ob = nearestOnChain(ox, oy, armO), rr = lerp(radO[ob.i], radO[ob.i + 1], ob.u);
        if (ob.d < rr * (ob.i >= 2 ? 1.6 : 3.2) && ox < CX - owT * 0.85 && oy < CROTCH[0] + 30 && (ob.i > 0 || ob.u > 0.45)) trunkOK = false;
      }
      const armSrc = () => {
        const [ax, ay] = armO[nb.i], [bx, by] = armO[nb.i + 1], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy);
        const end = nb.along > 0 && nb.i === armN.length - 2 ? nb.along * (rO / rN) : 0;
        return [ax + dx * nb.u + (-dy / L) * nb.v * (rO / rN) + (dx / L) * end, ay + dy * nb.u + (dx / L) * nb.v * (rO / rN) + (dy / L) * end];
      };
      if (wA > 0) {
        const [ax2, ay2] = armSrc();
        if (!trunkOK) { if (nb.i === 0 && nb.along < 0) ox = NaN; else { ox = ax2; oy = ay2; } } else { ox = lerp(ox, ax2, wA); oy = lerp(oy, ay2, wA); }
      } else if (!trunkOK) {
        // 몸통 쪽으로 못 쓰는 점이 팔 가까이면 팔 지도 (겨드랑이 이음매에 틈 안 나게)
        if (nb.d < rN * (ARM_REACH + 1.6) && !(nb.i === 0 && nb.along < 0) && y > armN[0][1] - rN * 0.5) [ox, oy] = armSrc();
        else ox = NaN;
      }
      const i = y * W + x;
      sx[i] = side < 0 ? ox : 2 * CX - ox; sy[i] = oy;
    }
  }
  return (mapCache[key] = { sx, sy });
}

// 치마 그림(옛 좌표 알파) 안으로 떨어지는 점은 치마 지도, 아니면 다리 지도
function mixMap(a, b, alpha) {
  const sx = new Float32Array(a.sx), sy = new Float32Array(a.sy);
  for (let i = 0; i < W * H; i++) { const x = b.sx[i], y = b.sy[i]; if (x >= 0 && x < W && y >= 0 && y < H && alpha[((y | 0) * W + (x | 0)) * 4 + 3] > 20) { sx[i] = x; sy[i] = y; } }
  return { sx, sy };
}
const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
// 한 장(1024×1536 캔버스)을 지도로 변형 (겹선형)
export function warpCanvas(src, map, { minY = 0 } = {}) {
  const s = src.getContext('2d').getImageData(0, 0, W, H).data;
  const out = mk(), oc = out.getContext('2d'), img = oc.createImageData(W, H), d = img.data;
  for (let i = 0; i < W * H; i++) {
    const x = map.sx[i], y = map.sy[i];
    if (!(x >= 0 && x < W - 1 && y >= minY && y < H - 1)) continue;
    const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, j = (y0 * W + x0) * 4;
    for (let c = 0; c < 4; c++) d[i * 4 + c] = (s[j + c] * (1 - fx) + s[j + 4 + c] * fx) * (1 - fy) + (s[j + W * 4 + c] * (1 - fx) + s[j + W * 4 + 4 + c] * fx) * fy;
  }
  oc.putImageData(img, 0, 0);
  return out;
}

// ── 거리 (모따기 근사): src 가 1 인 점까지의 거리, y0~y1 줄만
function distTo(src, y0 = 0, y1 = H) {
  const d = new Float32Array(W * H).fill(1e6), R2 = Math.SQRT2;
  for (let i = y0 * W; i < y1 * W; i++) if (src[i]) d[i] = 0;
  for (let y = Math.max(1, y0); y < y1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x; if (d[i] === 0) continue;
    d[i] = Math.min(d[i], d[i - 1] + 1, d[i - W] + 1, d[i - W - 1] + R2, d[i - W + 1] + R2);
  }
  for (let y = y1 - 2; y >= y0; y--) for (let x = W - 2; x >= 1; x--) {
    const i = y * W + x; if (d[i] === 0) continue;
    d[i] = Math.min(d[i], d[i + 1] + 1, d[i + W] + 1, d[i + W + 1] + R2, d[i + W - 1] + R2);
  }
  return d;
}

// ── 바깥 외곽선 다시 긋기: 변형 뒤 실루엣 안쪽 w px 띠를 선 색으로 (안쪽 주름선은 그대로)
//   - 2px 넘게 벌어지지 않은 틈(소매 · 몸통 이음매, 다리 옆 겹선 사이)은 메워서 선으로
//   - 가는 곳(끈 · 레이스)은 띠를 안 그음 (통째로 선 색이 되지 않게) · 손 둘레(skip)는 그대로
export function redrawOutline(cv, { w = T.LINE_W, y0 = 600, skip = [], legY = T.CROTCH[1] + 10, smooth = T.SMOOTH ?? 3 } = {}) {
  const ctx = cv.getContext('2d'), img = ctx.getImageData(0, 0, W, H), p = img.data;
  const inM = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) inM[i] = p[i * 4 + 3] >= 128 ? 1 : 0;
  const skipAt = (x, y) => skip.some(([sx, sy, r]) => (x - sx) ** 2 + (y - sy) ** 2 < r * r);
  const dIn = distTo(inM, y0, H), outD = new Uint8Array(W * H);
  const rr = (i) => (i >= legY * W ? 5.01 : 3.01); // 다리는 5px 틈까지 메움 (옛 그림 다리 옆 겹선)
  for (let i = 0; i < W * H; i++) outD[i] = dIn[i] > rr(i) ? 1 : 0; // 넓힌 모양의 바깥
  const dOut = distTo(outD, y0, H), C = new Uint8Array(W * H), notC = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) C[i] = i >= y0 * W && (inM[i] || (dOut[i] > rr(i) && !skipAt(i % W, (i / W) | 0))) ? 1 : 0;
  // 실루엣 다듬기 (2차 12/23): 0/1 모양을 3×3 상자 흐림 smooth 번 → 0.5 로 다시 자름. 1~3px 계단 · 톱니는 펴지고, 프릴 물결 · 퍼 털(5px 넘는 것)은 남음
  const F = new Float32Array(W * H), tmpF = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) F[i] = C[i];
  for (let k = 0; k < smooth; k++) {
    for (let y = y0; y < H; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; tmpF[i] = (F[i - 1] + F[i] + F[i + 1]) / 3; }
    for (let y = y0 + 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; F[i] = (tmpF[i - W] + tmpF[i] + tmpF[i + W]) / 3; }
  }
  for (let i = y0 * W; i < W * H; i++) { if (!skipAt(i % W, (i / W) | 0)) C[i] = F[i] >= 0.5 ? 1 : 0; notC[i] = 1 - C[i]; }
  for (let i = 0; i < y0 * W; i++) notC[i] = 1;
  const dEdge = distTo(notC, y0, H); // 실루엣 안에서 바깥까지
  const thick = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) thick[i] = C[i] && dEdge[i] >= w + 1.5 ? 1 : 0;
  const dThick = distTo(thick, y0, H); // 두꺼운 곳(속살)까지 — 가는 곳 거르기
  const LR = T.LINE_RGB, src = new Uint8ClampedArray(p);
  const lineAt = (x, y) => { // 근처(반경 4)에서 가장 어두운 선 색
    let best = 1e9, bj = -1;
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const xx = x + dx, yy = y + dy; if (xx < 0 || xx >= W || yy < 0 || yy >= H) continue;
      const j = (yy * W + xx) * 4; if (src[j + 3] < 128) continue;
      const l = src[j] * 0.3 + src[j + 1] * 0.59 + src[j + 2] * 0.11; if (l < best) { best = l; bj = j; }
    }
    return bj >= 0 && best < 130 ? [src[bj], src[bj + 1], src[bj + 2]] : LR;
  };
  const lum = (a, j) => a[j] * 0.3 + a[j + 1] * 0.59 + a[j + 2] * 0.11;
  const put = (j, c, a) => { p[j] = c[0]; p[j + 1] = c[1]; p[j + 2] = c[2]; if (a != null) p[j + 3] = a; };
  for (let y = y0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, j = i * 4;
    if (!C[i]) { // 바깥: 다듬은 모양의 부드러운 가장자리만 남기고 삐죽한 것은 지움
      if (skipAt(x, y)) continue;
      if (F[i] > 0.2) put(j, lineAt(x, y), Math.round(Math.min(1, (F[i] - 0.2) / 0.3) * 255)); else p[j + 3] = 0;
      continue;
    }
    if (!inM[i]) { put(j, lineAt(x, y), 255); continue; } // 메운 틈 · 다듬어 늘어난 곳
    const e = dEdge[i];
    if (e > w + 0.5) {
      // 새 선 바로 안쪽(4px)에 남은 옛 선 조각(선 색과 비슷하게 어두운 점)은 안쪽 바탕색으로 덮음 — 선 안쪽 가장자리가 울퉁불퉁하지 않게
      if (e <= w + 4.5 && dThick[i] <= w + 2.5 && !skipAt(x, y) && lum(src, j) < 80) {
        const c = lineAt(x, y); if (Math.abs(src[j] - c[0]) + Math.abs(src[j + 1] - c[1]) + Math.abs(src[j + 2] - c[2]) < 90) {
          let best = -1, bj = -1;
          for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) { const xx = x + dx, yy = y + dy, ii = yy * W + xx; if (xx < 0 || xx >= W || yy < 0 || yy >= H || dEdge[ii] < w + 4.5) continue; const l = lum(src, ii * 4); if (l > best) { best = l; bj = ii * 4; } }
          if (bj >= 0 && best > lum(src, j) + 40) put(j, [src[bj], src[bj + 1], src[bj + 2]]);
        }
      }
      continue;
    }
    if (dThick[i] > w + 2.5 || skipAt(x, y)) continue; // 가는 곳 · 손
    const cov = Math.min(1, Math.max(0, w + 0.5 - e)), c = lineAt(x, y);
    p[j] = lerp(p[j], c[0], cov); p[j + 1] = lerp(p[j + 1], c[1], cov); p[j + 2] = lerp(p[j + 2], c[2], cov);
  }
  // 떨어져 나온 작은 조각(다리 옆 겹선 · 점선) 지우기: 이어진 덩어리가 600px 보다 작으면
  const lab = new Int32Array(W * H); let n = 0;
  for (let s0 = y0 * W; s0 < W * H; s0++) {
    if (lab[s0] || p[s0 * 4 + 3] === 0) continue;
    n++; const st = [s0], mem = [s0]; lab[s0] = n;
    while (st.length) { const i = st.pop(); for (const j of [i - 1, i + 1, i - W, i + W, i - W - 1, i - W + 1, i + W - 1, i + W + 1]) if (j >= y0 * W && j < W * H && !lab[j] && p[j * 4 + 3] > 0) { lab[j] = n; st.push(j); if (mem.length < 600) mem.push(j); } }
    if (mem.length < 600) for (const i of mem) p[i * 4 + 3] = 0;
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}

// ── 단단한 덩어리 찾기: 끈(가는 곳)을 깎아 내고 남는 덩어리 (가방 · 폰 · 펜던트)
export function blobsOf(cv, { r = 7, maxW = 220, maxH = 220, minA = 120, aspect = 2.6, single = false, pad = 40, grow = 0 } = {}) {
  const p = cv.getContext('2d').getImageData(0, 0, W, H).data, a = new Uint8Array(W * H), na = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) { a[i] = p[i * 4 + 3] > 100 ? 1 : 0; na[i] = 1 - a[i]; }
  const dE = distTo(na), core = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) core[i] = dE[i] > r ? 1 : 0;
  const dC = distTo(core), blob = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) blob[i] = p[i * 4 + 3] > 0 && dC[i] <= r + 2.5 ? 1 : 0;
  const lab = new Int32Array(W * H), out = [];
  let n = 0;
  for (let s = 0; s < W * H; s++) {
    if (!blob[s] || lab[s]) continue;
    n++; const st = [s]; lab[s] = n; let x0 = W, x1 = 0, y0 = H, y1 = 0, cx = 0, cy = 0, A = 0;
    while (st.length) {
      const i = st.pop(), x = i % W, y = (i / W) | 0; A++; cx += x; cy += y;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < W * H && blob[j] && !lab[j]) { lab[j] = n; st.push(j); }
    }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    if (A >= minA && bw <= maxW && bh <= maxH && Math.max(bw, bh) / Math.min(bw, bh) <= aspect) out.push({ id: n, x0, x1, y0, y1, cx: cx / A, cy: cy / A });
  }
  // single (가방): 가장 큰 덩어리 하나만 — 그 둘레 pad 안에서 끈처럼 밖으로 나가지 않는 조각(퍼 털 · 토끼 귀 · 발)은 몸통에 붙임
  if (single && out.length) {
    out.sort((u, v) => (v.x1 - v.x0) * (v.y1 - v.y0) - (u.x1 - u.x0) * (u.y1 - u.y0)); out.length = 1;
    const b = out[0], X0 = Math.max(0, b.x0 - pad), X1 = Math.min(W - 1, b.x1 + pad), Y0 = Math.max(0, b.y0 - pad), Y1 = Math.min(H - 1, b.y1 + pad);
    // 몸통 둘레 grow px 안의 그림(가방 아랫단 · 고리 · 끈 끝)도 몸통으로 — 굵은 덮개만 잡히고 아랫단이 끈과 함께 눌리던 것
    const bm = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) bm[i] = lab[i] === b.id ? 1 : 0;
    const dB = distTo(bm, Math.max(0, Y0 - grow), Math.min(H, Y1 + grow + 1));
    for (let y = Math.max(0, b.y0 - grow); y <= Math.min(H - 1, b.y1 + grow); y++) for (let x = Math.max(0, b.x0 - grow); x <= Math.min(W - 1, b.x1 + grow); x++) { const i = y * W + x; if (p[i * 4 + 3] > 0 && dB[i] <= grow) { lab[i] = b.id; if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y; } }
    const seen = new Uint8Array(W * H);
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
      const s0 = y * W + x; if (seen[s0] || lab[s0] === b.id || p[s0 * 4 + 3] === 0) continue;
      const st = [s0], mem = []; seen[s0] = 1; let edge = false;
      while (st.length) { const i = st.pop(); mem.push(i); const xx = i % W, yy = (i / W) | 0; if (xx <= X0 || xx >= X1 || yy <= Y0 || yy >= Y1) edge = true;
        for (const j of [i - 1, i + 1, i - W, i + W, i - W - 1, i - W + 1, i + W - 1, i + W + 1]) { const jx = j % W, jy = (j / W) | 0; if (jx >= X0 && jx <= X1 && jy >= Y0 && jy <= Y1 && !seen[j] && lab[j] !== b.id && p[j * 4 + 3] > 0) { seen[j] = 1; st.push(j); } } }
      if (!edge) for (const i of mem) { lab[i] = b.id; const xx = i % W, yy = (i / W) | 0; if (xx < b.x0) b.x0 = xx; if (xx > b.x1) b.x1 = xx; if (yy < b.y0) b.y0 = yy; if (yy > b.y1) b.y1 = yy; }
    }
  }
  // 덩어리 그림 / 나머지(끈) 그림으로 나눔
  const rest = mk(), rc = rest.getContext('2d');
  rc.drawImage(cv, 0, 0);
  const ri = rc.getImageData(0, 0, W, H), rp = ri.data;
  for (const b of out) {
    // 덩어리 안 구멍(옅은 알파의 가방 몸통 가운데 등)도 덩어리로 — 안 그러면 구멍만 눌린 채 남아 아래가 비침
    const X0 = Math.max(0, b.x0 - 1), X1 = Math.min(W - 1, b.x1 + 1), Y0 = Math.max(0, b.y0 - 1), Y1 = Math.min(H - 1, b.y1 + 1), bw = X1 - X0 + 1;
    const outside = new Uint8Array(bw * (Y1 - Y0 + 1)), st = [];
    const at = (x, y) => (y - Y0) * bw + (x - X0);
    for (let x = X0; x <= X1; x++) for (const y of [Y0, Y1]) if (lab[y * W + x] !== b.id) { outside[at(x, y)] = 1; st.push([x, y]); }
    for (let y = Y0; y <= Y1; y++) for (const x of [X0, X1]) if (lab[y * W + x] !== b.id && !outside[at(x, y)]) { outside[at(x, y)] = 1; st.push([x, y]); }
    while (st.length) { const [x, y] = st.pop(); for (const [xx, yy] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) if (xx >= X0 && xx <= X1 && yy >= Y0 && yy <= Y1 && !outside[at(xx, yy)] && lab[yy * W + xx] !== b.id) { outside[at(xx, yy)] = 1; st.push([xx, yy]); } }
    const inB = (x, y) => x >= X0 && x <= X1 && y >= Y0 && y <= Y1 && !outside[at(x, y)];
    // 끈이 붙는 고리 자리: 덩어리 밖 가장 큰 조각(= 끈)의 점 중 덩어리 2px 안 점들 평균 (퍼 털 · 토끼 귀 가장자리 같은 잔털은 빼야 고리 자리가 가방 가운데로 끌려가지 않음)
    const inBg = (x, y) => x >= X0 && x <= X1 && y >= Y0 && y <= Y1 && !outside[at(x, y)];
    const sl = new Int32Array(W * H); let sn = 0, best = 0, bestN = 0;
    for (let s0 = 0; s0 < W * H; s0++) {
      if (sl[s0] || p[s0 * 4 + 3] < 40 || inBg(s0 % W, (s0 / W) | 0)) continue;
      sn++; let cnt = 0; const st = [s0]; sl[s0] = sn;
      while (st.length) { const i = st.pop(); cnt++; const x = i % W, y = (i / W) | 0;
        for (const [xx, yy] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1], [x - 1, y - 1], [x + 1, y - 1], [x - 1, y + 1], [x + 1, y + 1]]) { if (xx < 0 || xx >= W || yy < 0 || yy >= H) continue; const j = yy * W + xx; if (!sl[j] && p[j * 4 + 3] >= 40 && !inBg(xx, yy)) { sl[j] = sn; st.push(j); } } }
      if (cnt > bestN) { bestN = cnt; best = sn; }
    }
    let ax = 0, ay = 0, an = 0;
    for (let y = Y0 - 2; y <= Y1 + 2; y++) for (let x = X0 - 2; x <= X1 + 2; x++) {
      if (x < 0 || x >= W || y < 0 || y >= H || sl[y * W + x] !== best) continue;
      let near = false; for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) if (inBg(x + dx, y + dy)) { near = true; break; }
      if (near) { ax += x; ay += y; an++; }
    }
    if (an > 6) { b.ax = ax / an; b.ay = ay / an; }
    const c = mk(), cc = c.getContext('2d'), ci = cc.createImageData(W, H);
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { if (!inB(x, y)) continue; const i = y * W + x; for (let q = 0; q < 4; q++) ci.data[i * 4 + q] = p[i * 4 + q]; rp[i * 4 + 3] = 0; }
    cc.putImageData(ci, 0, 0); b.cv = c;
  }
  rc.putImageData(ri, 0, 0);
  return { blobs: out, rest };
}
// 메는 가방: 끈 28px 까지 깎아 몸통 하나 (체인 · 스터드 끈) — 몸통이 안 잡히면(리본 끈처럼 더 굵은 끈) 40px 까지 깎아 다시. 몸통 둘레 60px(아랫단 · 고리 · 끈 끝)도 몸통으로
function bagBlobs(c) {
  // 3차: 가방 몸통 상자 방식 — 끈(28px 이하)을 깎고 남는 굵은 덩어리들(몸통 · 토끼 머리 · 몸 · 퍼)을 묶은 상자를 PAD 만큼 넓혀
  //   상자 안 그림 전부 = 가방(통째로), 상자 밖 = 끈(지도). 끈이 상자 테두리를 지나는 점 = 고리 자리 → 옮긴 가방의 그 점을 끈 끝이 간 곳에 맞춤
  //   (2차의 '가장 큰 덩어리 + 둘레 60px' 은 토끼 다리 · 퍼 아래가 끈 쪽으로 빠지고 고리 자리가 엉뚱한 데 잡혔음)
  const p = c.getContext('2d').getImageData(0, 0, W, H).data, na = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) na[i] = p[i * 4 + 3] > 100 ? 0 : 1;
  const dE = distTo(na), PAD = 30;
  let box = null;
  for (const r of [14, 20, 9]) { // 9: 뒷모습 토트처럼 무늬 구멍이 많아 굵은 곳이 안 잡힐 때 마지막으로
    const lab = new Int32Array(W * H), comps = []; let n = 0;
    for (let s0 = 0; s0 < W * H; s0++) {
      if (lab[s0] || dE[s0] <= r) continue;
      n++; const st = [s0]; lab[s0] = n; let A = 0, x0 = W, x1 = 0, y0 = H, y1 = 0;
      while (st.length) { const i = st.pop(), x = i % W, y = (i / W) | 0; A++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < W * H && !lab[j] && dE[j] > r) { lab[j] = n; st.push(j); } }
      if (A >= 150) comps.push({ A, x0, x1, y0, y1 });
    }
    if (!comps.length) continue;
    comps.sort((u, v) => v.A - u.A);
    const B = { ...comps[0] };
    for (let k = 1; k < comps.length; k++) { const q = comps[k]; if (q.x0 <= B.x1 + 60 && q.x1 >= B.x0 - 60 && q.y0 <= B.y1 + 60 && q.y1 >= B.y0 - 60) { B.x0 = Math.min(B.x0, q.x0); B.x1 = Math.max(B.x1, q.x1); B.y0 = Math.min(B.y0, q.y0); B.y1 = Math.max(B.y1, q.y1); } }
    const bx = { x0: Math.max(0, B.x0 - r - PAD), x1: Math.min(W - 1, B.x1 + r + PAD), y0: Math.max(0, B.y0 - r - PAD), y1: Math.min(H - 1, B.y1 + r + PAD) };
    if (bx.x1 - bx.x0 <= 340 && bx.y1 - bx.y0 <= 560) { box = bx; break; } // 560: 긴 토트(뒷모습)도 통째로
  }
  if (!box) { // 굵은 덩어리가 없으면(뒷모습 토트처럼 몸 옆으로 얇게 보이는 가방) 그림 전체를 한 덩어리로
    let x0 = W, x1 = -1, y0 = H, y1 = 0; for (let i = 0; i < W * H; i++) if (p[i * 4 + 3] > 0) { const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0 || x1 - x0 > 340 || y1 - y0 > 480) return { blobs: [], rest: c };
    box = { x0, x1, y0, y1 };
  }
  // 상자 밖에 떨어진 가방 조각(토끼 발 · 가방 아랫단 · 퍼 끝)도 상자에: 상자 밖 그림을 조각으로 나눠, 상자 둘레 100px 안에 다 들어오는 조각이면 상자를 넓힘 (멀리 뻗는 끈은 그대로)
  for (let it = 0; it < 3; it++) {
    const seen = new Uint8Array(W * H); let grew = false;
    const inBox = (x, y) => x >= box.x0 && x <= box.x1 && y >= box.y0 && y <= box.y1;
    const X0 = Math.max(0, box.x0 - 100), X1 = Math.min(W - 1, box.x1 + 100), Y0 = Math.max(0, box.y0 - 100), Y1 = Math.min(H - 1, box.y1 + 100);
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
      const s0 = y * W + x; if (seen[s0] || !p[s0 * 4 + 3] || inBox(x, y)) continue;
      const st = [s0]; seen[s0] = 1; let far = false, q0 = W, q1 = 0, r0 = H, r1 = 0;
      while (st.length) { const i = st.pop(), xx = i % W, yy = (i / W) | 0; if (xx < q0) q0 = xx; if (xx > q1) q1 = xx; if (yy < r0) r0 = yy; if (yy > r1) r1 = yy;
        if (xx <= X0 || xx >= X1 || yy <= Y0 || yy >= Y1) far = true;
        for (const [u, v] of [[xx - 1, yy], [xx + 1, yy], [xx, yy - 1], [xx, yy + 1], [xx - 1, yy - 1], [xx + 1, yy + 1], [xx - 1, yy + 1], [xx + 1, yy - 1]]) { if (u < 0 || u >= W || v < 0 || v >= H) continue; const j = v * W + u; if (!seen[j] && p[j * 4 + 3] && !inBox(u, v)) { seen[j] = 1; st.push(j); } } }
      if (!far) { box.x0 = Math.min(box.x0, q0); box.x1 = Math.max(box.x1, q1); box.y0 = Math.min(box.y0, r0); box.y1 = Math.max(box.y1, r1); grew = true; }
    }
    if (!grew) break;
  }
  const piece = mk(), pc = piece.getContext('2d'); pc.drawImage(c, box.x0, box.y0, box.x1 - box.x0 + 1, box.y1 - box.y0 + 1, box.x0, box.y0, box.x1 - box.x0 + 1, box.y1 - box.y0 + 1);
  const rest = mk(), rc = rest.getContext('2d'); rc.drawImage(c, 0, 0); rc.clearRect(box.x0, box.y0, box.x1 - box.x0 + 1, box.y1 - box.y0 + 1);
  let ax = 0, ay = 0, an = 0, cx = 0, cy = 0, cn = 0;
  for (let y = box.y0; y <= box.y1; y++) for (let x = box.x0; x <= box.x1; x++) {
    const al = p[(y * W + x) * 4 + 3]; if (!al) continue; cx += x; cy += y; cn++;
    if (al >= 40 && (x === box.x0 || x === box.x1 || y === box.y0 || y === box.y1)) { ax += x; ay += y; an++; }
  }
  const b = { x0: box.x0, x1: box.x1, y0: box.y0, y1: box.y1, cx: cx / (cn || 1), cy: cy / (cn || 1), cv: piece };
  if (an >= 4) { b.ax = ax / an; b.ay = ay / an; }
  return { blobs: [b], rest };
}
// 팔 위 작은 얼룩 지우기: 새 팔(어깨 관절 ~ 손목) 안쪽에서 가장 흔한 색(= 맨살)과 다른 작은 조각(400px 미만)을 둘레 색으로 메움
//   (반소매 · 퍼프 소매 끝이 잘려 위팔에 점처럼 남던 것. 긴소매처럼 팔 전체가 옷이면 조각이 커서 그대로)
function cleanArmSpecks(cv, t) {
  const g = cv.getContext('2d'), img = g.getImageData(0, 0, W, H), p = img.data;
  const pts = T.ARM.slice(0, 3).map((a) => [lerp(a[0], a[2], t), lerp(a[1], a[3], t), lerp(a[4], a[5], t)]);
  const Z = new Uint8Array(W * H), y0 = Math.floor(Math.min(...pts.map((q) => q[1])) - 40), y1 = Math.ceil(Math.max(...pts.map((q) => q[1])) + 40);
  for (const side of [-1, 1]) for (let y = y0; y <= y1; y++) for (let x = 0; x < W; x++) {
    const mx = side < 0 ? x : W - 1 - x; if (side < 0 ? x >= CX : x < CX) continue;
    const nb = nearestOnChain(mx, y, pts); const r = lerp(pts[nb.i][2], pts[nb.i + 1][2], nb.u);
    if (nb.d <= r * 0.85 && !(nb.i === 0 && nb.along < -r)) Z[y * W + x] = nb.d <= r * 0.6 ? 2 : 1; // 2 = 팔 가운데 (조각은 여기서 찾고, 지울 때는 4px 둘레까지)
  }
  const hist = new Map();
  for (let i = 0; i < W * H; i++) if (Z[i] && p[i * 4 + 3] > 200) { const k = (p[i * 4] >> 4) * 256 + (p[i * 4 + 1] >> 4) * 16 + (p[i * 4 + 2] >> 4); hist.set(k, (hist.get(k) || 0) + 1); }
  let best = -1, bn = 0; for (const [k, n] of hist) if (n > bn) { bn = n; best = k; }
  if (best < 0) return;
  const ref = [((best >> 8) & 15) * 16 + 8, ((best >> 4) & 15) * 16 + 8, (best & 15) * 16 + 8];
  if (!(ref[0] > ref[2] + 30 && ref[0] > 150)) return; // 가장 흔한 색이 맨살이 아니면 (긴소매 · 장갑) 손대지 않음
  const bad = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) if (Z[i] && p[i * 4 + 3] > 0 && Math.hypot(p[i * 4] - ref[0], p[i * 4 + 1] - ref[1], p[i * 4 + 2] - ref[2]) > 70) bad[i] = Z[i] === 2 && p[i * 4] + p[i * 4 + 1] + p[i * 4 + 2] > 270 ? 2 : 1; // 조각 찾기는 선 색(어두운 점)을 빼고 — 점의 테두리 선이 소매 선과 이어져 하나로 커지지 않게
  const seen = new Uint8Array(W * H);
  for (let s0 = 0; s0 < W * H; s0++) {
    if (bad[s0] !== 2 || seen[s0]) continue;
    const st = [s0], mem = []; seen[s0] = 1;
    while (st.length) { const i = st.pop(); mem.push(i); for (const j of [i - 1, i + 1, i - W, i + W, i - W - 1, i - W + 1, i + W - 1, i + W + 1]) if (j >= 0 && j < W * H && bad[j] === 2 && !seen[j]) { seen[j] = 1; st.push(j); } }
    if (mem.length >= 400) continue;
    { const add = []; const inC = new Set(mem); for (const i of mem) for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) { const j = i + dy * W + dx; if (j >= 0 && j < W * H && bad[j] && !inC.has(j)) { inC.add(j); add.push(j); } } mem.push(...add); }
    const inM = new Set(mem); let sr = 0, sg = 0, sb = 0, sn = 0, rn = 0;
    for (const i of mem) for (const j of [i - 3, i + 3, i - 3 * W, i + 3 * W]) if (j >= 0 && j < W * H && !inM.has(j)) { rn++; if (!bad[j] && p[j * 4 + 3] > 200) { sr += p[j * 4]; sg += p[j * 4 + 1]; sb += p[j * 4 + 2]; sn++; } }
    if (sn < rn * 0.3) continue; // 둘레가 맨살이 아니면 (옷 위 밝은 점 · 무늬) 그대로
    const c = [sr / sn, sg / sn, sb / sn];
    for (const i of mem) { p[i * 4] = c[0]; p[i * 4 + 1] = c[1]; p[i * 4 + 2] = c[2]; p[i * 4 + 3] = 255; }
  }
  g.putImageData(img, 0, 0);
}
// 다리 사이 가는 세로줄 지우기: 가랑이 아래 두 다리 사이에서, 좌우 5px 안이 모두 빈 곳인 어두운 점(= 옛 다리 안쪽 선이 치마 밑단에서 흘러내린 줄)
function cleanLegGap(cv, t) {
  const g = cv.getContext('2d'), img = g.getImageData(0, 0, W, H), p = img.data, crN = lerp(T.CROTCH[0], T.CROTCH[1], t), lcN = lerp(T.LEG_C[0], T.LEG_C[1], t);
  const clr = [];
  for (let y = Math.ceil(crN) + 4; y < H; y++) {
    const [, , nw] = level(T.LEG, y, t), x0 = Math.ceil(lcN + nw + 6), x1 = Math.floor(W - lcN - nw - 6);
    for (let x = x0; x <= x1; x++) { const i = (y * W + x) * 4; if (!p[i + 3] || p[i] + p[i + 1] + p[i + 2] > 420) continue;
      let eL = false, eR = false; for (let d = 1; d <= 5; d++) { if (p[i - d * 4 + 3] < 30) eL = true; if (p[i + d * 4 + 3] < 30) eR = true; }
      if (eL && eR) clr.push(i); }
  }
  for (const i of clr) p[i + 3] = 0;
  g.putImageData(img, 0, 0);
}
// 가방 그림에 남은 자국 (옛 좌표 다각형, 앞 기준) — leopard_tote: 손잡이 오른쪽의 흰 소매 · 팔 살 · 삼각 선 조각 (지금 게임에도 보임)
const ITEM_ERASE = {
  leopard_tote: [[601, 688], [790, 688], [790, 910], [728, 910], [662, 863], [626, 859], [610, 842], [603, 790]],
};
const ITEM_ERASE_BACK = { // 뒷모습은 자리가 달라 따로 (손잡이 왼쪽 흰 소매 조각 · 팔에서 내려오는 선)
  leopard_tote: [[290, 690], [412, 688], [418, 770], [395, 840], [350, 880], [290, 880]],
};
// 옛 점 (ox, oy) 가 새 그림 어디로 가는지 (지도를 거꾸로 찾기)
function forward(map, ox, oy) {
  let best = 1e9, bx = ox, by = oy;
  for (let y = yTop(1); y < H; y += 2) for (let x = 0; x < W; x += 2) {
    const i = y * W + x, d = (map.sx[i] - ox) ** 2 + (map.sy[i] - oy) ** 2; if (d < best) { best = d; bx = x; by = y; }
  }
  return [bx, by];
}
// 손에 든 것(폰 · 클러치 · 핫팩): 옛 아래팔 · 손 가까이면 새 손 자리로 (손과의 거리는 ITEM_S 배)
function handHeld(cx, cy, t, s) {
  const side = cx < CX ? -1 : 1, mx = side < 0 ? cx : 2 * CX - cx;
  const armO = T.ARM.map((a) => [a[0], a[1]]), armN = T.ARM.map((a) => [lerp(a[0], a[2], t), lerp(a[1], a[3], t)]);
  const nb = nearestOnChain(mx, cy, armO);
  if (nb.i < 2 || nb.d > 120) return null; // 손목 → 손끝 마디 둘레만 (엉덩이 옆 가방은 지도로)
  const qo = [lerp(armO[nb.i][0], armO[nb.i + 1][0], nb.u), lerp(armO[nb.i][1], armO[nb.i + 1][1], nb.u)];
  const qn = [lerp(armN[nb.i][0], armN[nb.i + 1][0], nb.u), lerp(armN[nb.i][1], armN[nb.i + 1][1], nb.u)];
  const nx = qn[0] + (mx - qo[0]) * s, ny = qn[1] + (cy - qo[1]) * s;
  return [side < 0 ? nx : 2 * CX - nx, ny];
}
const drawScaled = (o, img, [fx, fy], [tx, ty], s, sy = s) => { o.save(); o.translate(tx, ty); o.scale(s, sy); o.translate(-fx, -fy); o.drawImage(img, 0, 0); o.restore(); };

// 가랑이 아래 가운데(x 505~519, y 1035~1075)가 칠해져 있으면 치마 · 원피스 (비어 있으면 바지)
// 단, 무릎 아래(y 1200)에서 다리 자리는 칠해져 있고 가운데가 비면 긴 바지 (low_jeans 는 가랑이가 낮아 가운데가 1140 까지 차 있음)
function isSkirt(ctx) {
  const cnt = (x, y, w, h) => { const d = ctx.getImageData(x, y, w, h).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 100) n++; return n / (w * h); };
  if (cnt(430, 1200, 22, 20) > 0.6 && cnt(505, 1200, 15, 20) < 0.2) return false;
  return cnt(505, 1035, 15, 40) > 0.5;
}
const HEAD = new Set(['hairBack', 'accBack', 'face', 'eyeWhite', 'eyes', 'eyesWink', 'eyeShape', 'nose', 'lips', 'hairFront', 'acc']);
function groupOf(l, outfit) {
  if (HEAD.has(l.name)) return 'head';
  if (l.name === 'neck') return CLOTHES[outfit.neck?.id]?.ear ? 'head' : 'neck';
  if (l.name === 'hand') return 'hand';
  return 'body';
}

// 새 체형 전신 (t = 변형 세기 0~1, k = 머리 배율, chin = 머리 그림의 턱 끝 y — 지금 667, look1 새 얼굴 684)
// old: true 면 2차 처리(신발 · 덩어리 · 외곽선) 끔 — 비교용
export async function newBody(outfit, { dir = 'front', t = 1, k = T.HEAD_K, expr, chin = 667, old = false, drop = null } = {}) {
  const map = buildMap(t, 'leg'), mapS = buildMap(t, 'skirt');
  const L = layersOf(outfit, { dir, expr }).filter((l) => !drop || !drop.has(l.name)); // drop: 빼고 그릴 칸 (옷만 그려 doll2 몸에 입힐 때)
  const runs = [];
  for (const l of L) { const g = groupOf(l, outfit); if (runs.length && runs[runs.length - 1].g === g) runs[runs.length - 1].names.add(l.name); else runs.push({ g, names: new Set([l.name]) }); }
  const R = async (names, of = outfit) => { const c = mk(); await renderDoll(c, of, { size: 'big', dir, expr, only: [...names] }); return c; };
  // 치마 · 원피스: 그 옷 그림 안으로 떨어지는 점만 치마 지도
  let bodyMap = map;
  const sk = L.find((l) => (l.name === 'bottom' || l.name === 'dress'));
  let skirt = false;
  if (sk) {
    // 옷 칸의 맨살(다리)은 빼고 천만 — 피부를 초록으로 칠해 그려 보고 초록은 뺌
    const sc = await R([sk.name], { ...outfit, skin: '#00ff00' }), sx = sc.getContext('2d');
    if ((skirt = isSkirt(sx))) {
      const a = sx.getImageData(0, 0, W, H).data;
      const green = (i) => a[i + 1] > a[i] + 50 && a[i + 1] > a[i + 2] + 50;
      // 다리 선(한쪽은 맨살, 다른 쪽은 빈 곳인 어두운 세로선)도 천이 아님 — 치마 지도로 가면 밑단 가운데에 검은 줄이 흘러내림
      const legLine = new Uint8Array(W * H);
      for (let y = 0; y < H; y++) for (let x = 6; x < W - 6; x++) { const i = (y * W + x) * 4; if (!a[i + 3] || green(i) || a[i] + a[i + 1] + a[i + 2] > 360) continue;
        let gL = false, gR = false, eL = false, eR = false; for (let d = 1; d <= 6; d++) { const l = i - d * 4, r = i + d * 4; if (green(l)) gL = true; if (green(r)) gR = true; if (a[l + 3] < 20) eL = true; if (a[r + 3] < 20) eR = true; }
        if ((gL && eR) || (gR && eL)) legLine[y * W + x] = 1; }
      for (let i = 0; i < a.length; i += 4) if (green(i) || legLine[i / 4]) a[i + 3] = 0;
      bodyMap = mixMap(map, mapS, a);
    }
  }
  const out = mk(), o = out.getContext('2d'); o.imageSmoothingQuality = 'high';
  const chinN = lerp(667, T.CHIN_N, t), [px, py] = PIVOT, lift = chinN - (py - (py - chin) * k); // 줄인 턱을 새 턱 자리로
  const handSkip = [T.ARM[3]].flatMap((a) => { const x = lerp(a[0], a[2], t), y = lerp(a[1], a[3], t); return [[x, y, 50], [W - x, y, 50]]; });
  const lcO = T.LEG_C[0], lcN = lerp(T.LEG_C[0], T.LEG_C[1], t), shS = [].concat(T.SHOE_S).map((v) => lerp(1, v, t)), itS = lerp(1, T.ITEM_S, t);
  for (const r of runs) {
    if (r.g === 'head') {
      const c = await R(r.names); o.save(); o.translate(px, py + lift); o.scale(k, k); o.translate(-px, -py); o.drawImage(c, 0, 0); o.restore();
    } else if (r.g === 'neck') {
      // 목걸이 · 초커: 줄은 가로만 NECK_SX, 세로는 몸통 층을 따라 (목이 짧아진 만큼 올라감) / 펜던트 덩어리는 통째로
      const c = await R(r.names); c.getContext('2d').clearRect(0, 0, W, NECK_TOP);
      const nk = lerp(1, T.NECK_SX, t), nmap = { sx: new Float32Array(W * H).fill(NaN), sy: new Float32Array(W * H).fill(NaN) };
      for (let y = yTop(t); y < H; y++) { const [oy] = level(T.TRUNK, y, t); for (let x = 0; x < W; x++) { nmap.sx[y * W + x] = CX + (x - CX) / nk; nmap.sy[y * W + x] = oy; } }
      const { blobs, rest } = old ? { blobs: [], rest: c } : blobsOf(c, { r: 5, maxW: 90, maxH: 110, minA: 80, aspect: 2.2 });
      o.drawImage(warpCanvas(rest, nmap), 0, 0);
      for (const b of blobs) drawScaled(o, b.cv, [b.cx, b.cy], [CX + (b.cx - CX) * nk, trunkNewY(b.cy, t)], itS);
    } else if (r.g === 'hand') {
      // 가방 · 손에 든 것: 끈은 지도로, 덩어리는 통째로 (눌리지 않게)
      const c = await R(r.names);
      const fix = (dir === 'back' ? ITEM_ERASE_BACK : ITEM_ERASE)[outfit.hand?.id]; // 지금 게임 그림에 남은 자국 지우기 (옛 좌표 · 앞만 — 뒤 그림은 자리가 달라 대칭으로 지우면 토트 몸통이 잘림)
      if (fix) { const cc = c.getContext('2d'); cc.save(); cc.beginPath(); fix.forEach(([x, y], i) => { if (i) cc.lineTo(x, y); else cc.moveTo(x, y); }); cc.closePath(); cc.clip(); cc.clearRect(0, 0, W, H); cc.restore(); }
      if (!old) { // 손에 쥔 것(폰 · 클러치 · 핫팩 — 주먹 그림 포함): 옛 손바닥 둘레 60px 에 닿는 덩어리(이어진 것 전부)를 통째로 새 손바닥으로, HELD_S 배
        const pal = T.ARM[3], cc = c.getContext('2d'), img = cc.getImageData(0, 0, W, H), p = img.data;
        for (const side of [-1, 1]) {
          const ox = side < 0 ? pal[0] : W - pal[0], nx = side < 0 ? lerp(pal[0], pal[2], t) : W - lerp(pal[0], pal[2], t), ny = lerp(pal[1], pal[3], t);
          const seen = new Uint8Array(W * H), st = [];
          for (let y = pal[1] - 60; y <= pal[1] + 60; y++) for (let x = ox - 60; x <= ox + 60; x++) { const i = y * W + x; if ((x - ox) ** 2 + (y - pal[1]) ** 2 <= 3600 && p[i * 4 + 3] > 40 && !seen[i]) { seen[i] = 1; st.push(i); } }
          if (st.length < 400) continue;
          const mem = [];
          while (st.length) { const i = st.pop(); mem.push(i); for (const j of [i - 1, i + 1, i - W, i + W, i - W - 1, i - W + 1, i + W - 1, i + W + 1]) if (j >= 0 && j < W * H && !seen[j] && p[j * 4 + 3] > 0) { seen[j] = 1; st.push(j); } }
          const piece = mk(), pc = piece.getContext('2d'), pi = pc.createImageData(W, H);
          for (const i of mem) { for (let q = 0; q < 4; q++) pi.data[i * 4 + q] = p[i * 4 + q]; p[i * 4 + 3] = 0; }
          pc.putImageData(pi, 0, 0);
          drawScaled(o, piece, [ox, pal[1]], [nx, ny], lerp(1, T.HELD_S, t));
        }
        cc.putImageData(img, 0, 0);
      }
      const { blobs, rest } = old ? { blobs: [], rest: c } : bagBlobs(c);
      o.drawImage(warpCanvas(rest, bodyMap), 0, 0);
      for (const b of blobs) {
        const held = handHeld(b.cx, b.cy, t, itS);
        if (held) drawScaled(o, b.cv, [b.cx, b.cy], held, itS);
        else if (b.ax != null) drawScaled(o, b.cv, [b.ax, b.ay], forward(bodyMap, b.ax, b.ay), itS); // 끈 고리 자리를 끈 끝이 간 곳에 맞춤
        else drawScaled(o, b.cv, [b.cx, b.cy], forward(bodyMap, b.cx, b.cy), itS);
      }
    } else {
      // 몸 · 옷: 신발 빼고 한 번에 (지우개 · 소매 틈 효과 유지) → 변형 → 바깥 선 다시
      const shoes = r.names.has('shoes') && !old;
      const main = await R([...r.names].filter((n) => !shoes || n !== 'shoes'));
      // 몸 그림의 턱 위(머리 피부 · 귀)는 머리와 같이
      o.save(); o.beginPath(); o.rect(0, 0, W, chinN + 2); o.clip();
      o.translate(px, py + lift); o.scale(k, k); o.translate(-px, -py); o.drawImage(main, 0, 0, W, CUT, 0, 0, W, CUT); o.restore();
      main.getContext('2d').clearRect(0, 0, W, CUT);
      const wm = warpCanvas(main, bodyMap);
      if (shoes) wm.getContext('2d').clearRect(0, Math.round(lerp(1395, T.LEG[3][1], t)) + 22, W, H); // 신발 속 발(옛 발 선이 신발 옆으로 삐져나와 검은 조각이 됨)
      if (!old) { cleanArmSpecks(wm, t); redrawOutline(wm, { y0: Math.floor(chinN) + 6, skip: handSkip }); cleanLegGap(wm, t); }
      o.drawImage(wm, 0, 0);
      if (shoes) {
        // 신발: 발마다 한 덩어리로, 발바닥 가운데 기준 SHOE_S 배 (굽은 곧게 · 넓게)
        const sc = await R(['shoes']);
        for (const side of [-1, 1]) {
          const half = mk(), hc = half.getContext('2d'); hc.beginPath(); hc.rect(side < 0 ? 0 : CX, 0, CX, H); hc.clip(); hc.drawImage(sc, 0, 0);
          drawScaled(o, half, [side < 0 ? lcO : W - lcO, 1480], [side < 0 ? lcN : W - lcN, 1480], shS[0], shS[1] ?? shS[0]);
        }
        // 신발 위로 오는 하의 밑단 (청바지 · 긴 치마)
        const over = skirt ? [] : [...r.names].filter((n) => n === 'bottom'); // 바지만 (치마 칸 그림엔 다리 맨살이 같이 있어서)
        if (over.length) {
          const oc = await R(over); oc.getContext('2d').clearRect(0, 0, W, CUT);
          const kneeN = Math.round(lerp(T.LEG[1][0], T.LEG[1][1], t)); // 무릎 아래만
          const ow = redrawOutline(warpCanvas(oc, bodyMap), { y0: kneeN - 30, skip: handSkip });
          o.save(); o.beginPath(); o.rect(0, kneeN, W, H); o.clip(); o.drawImage(ow, 0, 0); o.restore();
        }
      }
    }
  }
  return out;
}

// 지도 확인용: 격자를 변형해서 보여 줌
export function gridCanvas() {
  const c = mk(), g = c.getContext('2d');
  g.strokeStyle = '#3a6ad0'; g.lineWidth = 2;
  for (let x = 0; x <= W; x += 32) { g.beginPath(); g.moveTo(x, 600); g.lineTo(x, H); g.stroke(); }
  for (let y = 600; y <= H; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  return c;
}
