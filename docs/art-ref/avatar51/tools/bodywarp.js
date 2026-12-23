// 51 새 체형 "공통 변형 틀" 시범 (3팀 12/23) — 옛 몸 → 새 몸(4-style-intro) 2D 변형
// 게임 코드는 안 바꿈. 개발 서버 콘솔에서:
//   const W = await import('/docs/art-ref/avatar51/tools/bodywarp.js'); const cv = await W.newBody(look, { dir: 'front' })
// 방식 (역방향 매핑: 새 그림의 점마다 옛 그림의 어디를 가져올지)
//  - 몸통 · 목 · 다리: 높이 층마다 [옛 y → 새 y, 옛 반폭 → 새 반폭]. 가랑이 아래는 다리 가운데 기준
//  - 팔: 뼈 사슬(어깨 → 팔꿈치 → 손목 → 손끝), 마디마다 굵기 비율. 몸통과 만나는 곳은 부드럽게 섞음
//  - 머리 묶음은 headscale 과 같이 (512, 678) 기준 k 배 후 새 턱 자리로 올림
//  - 모든 몸 · 옷 · 양말 · 신발 · 가방 레이어에 같은 지도를 씀 (앞 · 뒤 같은 지도)
import { renderDoll, layersOf } from '/src/paperdoll.js';
import { CLOTHES } from '/src/avatar.js';

const W = 1024, H = 1536, CX = 512;
export const HEAD_K = 0.75, PIVOT = [512, 678], CUT = 668, NECK_TOP = 595;

// ── 새 체형 목표 (4-style-intro ② 트윈 실측을 키 1200 = 머리 위 280 ~ 발바닥 1480 으로 옮김, RATIO-BODY.md)
// 몸통 층: [옛 y, 새 y, 옛 반폭, 새 반폭]
export const TRUNK = [
  [590, 560, 150, 112], // 머플러 · 목걸이 윗부분 (머리와 같이 0.75)
  [668, 626, 35, 25], // 목 위 (새 턱 633 아래로 겹침 — 턱과 목 사이 틈 없게)
  [690, 695, 33, 25], // 목 아래 — 목이 길어짐
  [705, 708, 105, 70], // 어깨 윗선
  [780, 738, 172, 100], // 어깨 끝(소매 위) — 어깨 폭 344 → 200
  [850, 772, 112, 72], // 겨드랑이 · 가슴
  [905, 822, 122, 64], // 허리 (잘록)
  [962, 952, 138, 108], // 골반
  [1015, 1010, 138, 108], // 가랑이
];
export const CROTCH = [1015, 1010];
// 다리 층 (왼다리 가운데 옛 441 → 새 446, 오른다리는 좌우 대칭): [옛 y, 새 y, 옛 반폭, 새 반폭]
export const LEG_C = [441, 446];
export const LEG = [
  [1020, 1015, 65, 44],
  [1180, 1162, 54, 31], // 무릎
  [1262, 1244, 57, 34], // 종아리
  [1395, 1388, 52, 27], // 발목
  [1440, 1440, 58, 46],
  [1480, 1480, 60, 60], // 발바닥 — 통굽 신발은 그대로 크게
];
// 팔 뼈 (왼팔, 오른팔은 대칭): 점 [옛 x, 옛 y, 새 x, 새 y, 옛 반굵기, 새 반굵기]
export const ARM = [
  [372, 792, 418, 742, 38, 22], // 어깨 관절
  [318, 868, 396, 836, 33, 19], // 팔꿈치
  [287, 912, 368, 934, 29, 16], // 손목
  [248, 948, 352, 968, 46, 27], // 손바닥 가운데
  [205, 985, 336, 1004, 40, 24], // 손끝
];
const ARM_REACH = 2.6; // 소매 · 퍼 커프까지 잡는 반경 (반굵기 × 배)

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

// 점 p 에서 꺾인 선(뼈 사슬)까지: 가장 가까운 마디 i, 비율 u, 수직 거리(부호) v, 거리 d
function nearestOnChain(px, py, pts) {
  let best = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
    let u = ((px - ax) * dx + (py - ay) * dy) / L2; const uc = Math.min(1, Math.max(0, u));
    const qx = ax + dx * uc, qy = ay + dy * uc, d = Math.hypot(px - qx, py - qy);
    if (!best || d < best.d) { const L = Math.sqrt(L2); best = { i, u: uc, v: ((px - ax) * -dy + (py - ay) * dx) / L, d, along: (u - uc) * L }; }
  }
  return best;
}

const mapCache = {};
// 지도: 새 그림 점마다 옛 좌표 (sx, sy), 못 가져오면 NaN
export function buildMap(t = 1, mode = 'leg') { // mode: leg = 다리 따로 (몸 · 바지 · 양말 · 신발), skirt = 가랑이 아래도 골반 가운데 기준 (치마 · 원피스)
  const key = t + mode;
  if (mapCache[key]) return mapCache[key];
  const sx = new Float32Array(W * H).fill(NaN), sy = new Float32Array(W * H).fill(NaN);
  const armN = ARM.map((a) => [lerp(a[0], a[2], t), lerp(a[1], a[3], t)]), armO = ARM.map((a) => [a[0], a[1]]);
  const radN = ARM.map((a) => lerp(a[4], a[5], t)), radO = ARM.map((a) => a[4]);
  const crN = lerp(CROTCH[0], CROTCH[1], t), lcN = lerp(LEG_C[0], LEG_C[1], t), lcO = LEG_C[0];
  const yStart = Math.floor(lerp(590, 560, t)) - 40;
  for (let y = yStart; y < H; y++) {
    const [oyT, owT, nwT] = level(TRUNK, y, t), [oyL, owL, nwL] = level(LEG, y, t);
    const legW = sstep(crN - 18, crN + 18, y); // 가랑이 위아래로 섞기
    for (let x = 0; x < W; x++) {
      const side = x < CX ? -1 : 1, mx = side < 0 ? x : 2 * CX - x; // 왼쪽 기준으로 접어서 계산
      // 몸통 / 다리
      const tx = CX + (mx - CX) * (owT / nwT), ty = oyT;
      const crR = TRUNK[TRUNK.length - 1][2] / lerp(TRUNK[TRUNK.length - 1][2], TRUNK[TRUNK.length - 1][3], t);
      const lx = mode === 'skirt' ? CX + (mx - CX) * crR : lcO + (mx - lcN) * (owL / nwL), ly = oyL;
      let ox = lerp(tx, lx, legW), oy = lerp(ty, ly, legW);
      if (mode !== 'skirt' && legW > 0.5 && lx > CX - 14) ox = NaN; // 옛 오른다리는 거울보다 3px 안쪽이라 넉넉히 // 다리 사이: 반대쪽 다리를 끌어오지 않게
      // 팔
      const nb = nearestOnChain(mx, y, armN);
      const rN = lerp(radN[nb.i], radN[nb.i + 1], nb.u), rO = lerp(radO[nb.i], radO[nb.i + 1], nb.u);
      let wA = 1 - sstep(rN * ARM_REACH, rN * (ARM_REACH + 0.9), nb.d);
      if (nb.i === 0 && nb.along < 0) wA *= 1 - sstep(0, rN, -nb.along); // 어깨 안쪽은 몸통
      const hwHere = nwT * (1 - legW) + (Math.abs(mx - lcN) < nwL ? 999 : 0) * legW;
      wA *= sstep(-rN * 0.3, rN * 0.6, CX - mx - hwHere + 4); // 몸통 안쪽이면 몸통 우선
      let trunkOK = !Number.isNaN(ox);
      if (trunkOK) { // 몸통 지도가 옛 팔 자리를 가져오면 못 씀 (팔이 두 개로 보이거나 잔상)
        const ob = nearestOnChain(ox, oy, armO), rr = lerp(radO[ob.i], radO[ob.i + 1], ob.u);
        if (ob.d < rr * 3.2 && ox < CX - owT * 0.85 && oy < CROTCH[0] + 30 && (ob.i > 0 || ob.u > 0.45)) trunkOK = false; // 어깨 관절 둘레(소매 위 · 퍼프 어깨)는 몸통 것
      }
      if (wA > 0) {
        const [ax, ay] = armO[nb.i], [bx, by] = armO[nb.i + 1], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy);
        const aox = ax + dx * nb.u + (-dy / L) * nb.v * (rO / rN), aoy = ay + dy * nb.u + (dx / L) * nb.v * (rO / rN);
        const endX = nb.along > 0 && nb.i === armN.length - 2 ? (dx / L) * nb.along * (rO / rN) : 0, endY = nb.along > 0 && nb.i === armN.length - 2 ? (dy / L) * nb.along * (rO / rN) : 0;
        if (!trunkOK) { if (nb.i === 0 && nb.along < 0) ox = NaN; else { ox = aox + endX; oy = aoy + endY; } } else { ox = lerp(ox, aox + endX, wA); oy = lerp(oy, aoy + endY, wA); }
      } else if (!trunkOK) {
        // 몸통 쪽으로 못 쓰는 점이 팔 가까이면 팔 지도 (겨드랑이 이음매에 틈 안 나게)
        if (nb.d < rN * (ARM_REACH + 1.6) && !(nb.i === 0 && nb.along < 0) && y > armN[0][1] - rN * 0.5) {
          const [ax, ay] = armO[nb.i], [bx, by] = armO[nb.i + 1], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy);
          ox = ax + dx * nb.u + (-dy / L) * nb.v * (rO / rN); oy = ay + dy * nb.u + (dx / L) * nb.v * (rO / rN);
        } else ox = NaN;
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
// 한 장(1024×1536 캔버스)을 지도로 변형 (겹선형)
export function warpCanvas(src, map, { minY = 0 } = {}) {
  const s = src.getContext('2d').getImageData(0, 0, W, H).data;
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const oc = out.getContext('2d'), img = oc.createImageData(W, H), d = img.data;
  for (let i = 0; i < W * H; i++) {
    const x = map.sx[i], y = map.sy[i];
    if (!(x >= 0 && x < W - 1 && y >= minY && y < H - 1)) continue;
    const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, j = (y0 * W + x0) * 4;
    for (let c = 0; c < 4; c++) {
      const v = (s[j + c] * (1 - fx) + s[j + 4 + c] * fx) * (1 - fy) + (s[j + W * 4 + c] * (1 - fx) + s[j + W * 4 + 4 + c] * fx) * fy;
      d[i * 4 + c] = v;
    }
  }
  oc.putImageData(img, 0, 0);
  return out;
}

export const NECK_SX = 0.72; // 목 소품 가로 배율
// 가랑이 아래 가운데(x 505~519, y 1035~1075)가 칠해져 있으면 치마 · 원피스 (비어 있으면 바지)
function isSkirt(ctx) { const d = ctx.getImageData(505, 1035, 15, 40).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 100) n++; return n > 15 * 40 * 0.5; }
const HEAD = new Set(['hairBack', 'accBack', 'face', 'eyeWhite', 'eyes', 'eyesWink', 'eyeShape', 'nose', 'lips', 'hairFront', 'acc']);
function groupOf(l, outfit) {
  if (HEAD.has(l.name)) return 'head';
  if (l.name === 'neck') return CLOTHES[outfit.neck?.id]?.ear ? 'head' : 'neck';
  return 'body';
}

// 새 체형 전신 (t = 변형 세기 0~1, k = 머리 배율)
// chin: 머리 그림의 턱 끝 y (지금 667, 그림 세션 look1 새 얼굴은 684) — 그 턱이 새 턱 633에 오게 올림
export async function newBody(outfit, { dir = 'front', t = 1, k = HEAD_K, expr, chin = 667 } = {}) {
  const map = buildMap(t, 'leg'), mapS = buildMap(t, 'skirt');
  const L = layersOf(outfit, { dir, expr });
  const runs = [];
  for (const l of L) { const g = groupOf(l, outfit); if (runs.length && runs[runs.length - 1].g === g) runs[runs.length - 1].names.add(l.name); else runs.push({ g, names: new Set([l.name]) }); }
  // 치마 · 원피스: 그 옷 그림 안으로 떨어지는 점만 치마 지도 (신발의 지우개처럼 레이어끼리 걸린 효과가 깨지지 않게 한 번에 그림)
  let bodyMap = map;
  const sk = L.find((l) => (l.name === 'bottom' || l.name === 'dress'));
  if (sk) {
    const sc = document.createElement('canvas'); sc.width = W; sc.height = H; const sctx = sc.getContext('2d');
    await renderDoll(sc, outfit, { size: 'big', dir, expr, only: [sk.name] });
    if (isSkirt(sctx)) bodyMap = mixMap(map, mapS, sctx.getImageData(0, 0, W, H).data);
  }
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const o = out.getContext('2d'); o.imageSmoothingQuality = 'high';
  const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H;
  const tc = tmp.getContext('2d');
  const chinN = lerp(667, 633, t), [px, py] = PIVOT, lift = chinN - (py - (py - chin) * k); // 줄인 턱을 새 턱 자리로
  for (const r of runs) {
    tc.clearRect(0, 0, W, H);
    await renderDoll(tmp, outfit, { size: 'big', dir, expr, only: [...r.names] });
    if (r.g === 'head') {
      o.save(); o.translate(px, py + lift); o.scale(k, k); o.translate(-px, -py); o.drawImage(tmp, 0, 0); o.restore();
    } else if (r.g === 'neck') {
      // 목걸이 · 초커 · 머플러: 늘어난 목에 맞춰 늘이지 않고 가로만 줄여 그대로 둠 (세로로 늘면 초커가 기둥처럼 됨)
      tc.clearRect(0, 0, W, NECK_TOP); const nk = lerp(1, NECK_SX, t);
      o.save(); o.translate(CX, 0); o.scale(nk, 1); o.translate(-CX, 0); o.drawImage(tmp, 0, 0); o.restore();
    } else {
      // 몸 그림의 턱 위(머리 피부 · 귀)는 머리와 같이, 턱 아래는 변형
      o.save(); o.beginPath(); o.rect(0, 0, W, chinN + 2); o.clip();
      o.translate(px, py + lift); o.scale(k, k); o.translate(-px, -py); o.drawImage(tmp, 0, 0, W, CUT, 0, 0, W, CUT); o.restore();
      tc.clearRect(0, 0, W, CUT); o.drawImage(warpCanvas(tmp, bodyMap), 0, 0);
    }
  }
  return out;
}

// 지도 확인용: 격자를 변형해서 보여 줌
export function gridCanvas() {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.strokeStyle = '#3a6ad0'; g.lineWidth = 2;
  for (let x = 0; x <= W; x += 32) { g.beginPath(); g.moveTo(x, 600); g.lineTo(x, H); g.stroke(); }
  for (let y = 600; y <= H; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  return c;
}
