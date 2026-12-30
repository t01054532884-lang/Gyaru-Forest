// 👚 옷 썸네일 (제작자 12/11 "옷 아이콘이 실제 옷이랑 다름 → 아이콘 = 입은 모습 = 이름")
// 종이인형 실제 그림(renderDoll only)에서 그 옷 한 겹만 그 색으로 그려, 그림이 있는 칸만 잘라 정사각 썸네일로.
// 🛍️ 제품만 (제작자 12/16 "카드에 다리 선 스케치·깨진 점"): 옷 그림의 맨살(skin)은 빼고, 몸 선 자리(body_fixed 의 짙은 선)에 있는 칸은
//   제품 칠에 붙은 것만 남기고, 가장 큰 덩어리의 2% 보다 작은 조각은 버림 → cleanProduct (모든 종류)
// thumbUrl(id, color) → Promise<dataURL> (같은 옷·색은 한 번만 만듦). 그림이 없으면 null → 부르는 쪽이 이모지로
import { renderDoll } from './paperdoll.js';
import { CLOTHES } from './avatar.js';
import { A51 } from './avatar51Flag.js';

const LAYER = { top: 'top', bottom: 'bottom', dress: 'dress', shoes: 'shoes', legs: 'legs', acc: 'acc', neck: 'neck', hand: 'hand' };
const cache = new Map();
const CLEAN = new Set(['top', 'bottom', 'dress', 'shoes', 'legs', 'belt', 'acc', 'neck', 'hand']);
// 👛 가방 둘레만 (관리자팀 12/18): 손에 쥔 끈·손끝 조각이 가방 위에 떠 보이는 옷 → 가장 큰 덩어리(가방)만 남김. 인형 그림은 그대로
const MAIN_ONLY = new Set(['fur_clutch']);
// ⚡ 빨리 뜨게 (관리자팀 12/23 "꾸미기샵 [가방] 6초 넘게 빈 네모"):
//   ① 미리 구운 그림: public/doll/th/<id>-<색 hex>.webp (128px, 기본 색) + index.json — 있으면 바로 그 주소 (server/tools/bake-cloth-thumbs.mjs)
//   ② 없으면 지금처럼 만들되, 한 번에 하나씩(폰 메모리) · 가장 최근에 부른 묶음(지금 보는 탭)부터 · 묶음 안은 부른 순서대로
const BAKED_PX = 128;
let baked = null; // Set('id|#hex')
let baked51 = null; // 새 캐릭터(A51) 상품 그림 목록 — public/doll/th51 (지금 캐릭터 그림 th 와 따로)
const noBake = import.meta.env?.DEV && typeof location !== 'undefined' && /[?&]nobake/.test(location.search); // 개발: 굽기 전 속도 비교용
const bakedList = (dir) => (typeof fetch === 'undefined' || noBake ? Promise.resolve(new Set()) : fetch(`${dir}/index.json`, { cache: 'no-cache' })
  .then((r) => (r.ok && /json/.test(r.headers.get('content-type') || '') ? r.json() : null))
  .then((j) => new Set(j?.keys || []))
  .catch(() => new Set()));
const bakedReady = bakedList('/doll/th').then((s) => { baked = s; });
const bakedReady51 = A51 ? bakedList('/doll/th51').then((s) => { baked51 = s; }) : null;
export const bakedThumbSrc = (id, col) => `/doll/${A51 ? 'th51' : 'th'}/${id}-${col.slice(1)}.webp`;
export const bakedHas = (key) => !!baked?.has(key); // 목록을 아직 못 받았으면 false (헤어 미리보기 등)

const jobs = []; // { gen, run, resolve }
let gen = 0, genOpen = false, busy = false;
function enqueue(run) {
  if (!genOpen) { genOpen = true; gen++; queueMicrotask(() => (genOpen = false)); } // 같은 틱에 부른 것 = 한 묶음 (탭 하나 그리기)
  return new Promise((resolve) => { jobs.push({ gen, run, resolve }); pump(); });
}
async function pump() {
  if (busy) return;
  busy = true;
  while (jobs.length) {
    let bi = 0;
    for (let i = 1; i < jobs.length; i++) if (jobs[i].gen > jobs[bi].gen) bi = i; // 최근 묶음 먼저, 같은 묶음은 앞에서부터
    const j = jobs.splice(bi, 1)[0];
    j.resolve(await j.run().catch(() => null));
  }
  busy = false;
}

export function thumbUrl(id, color, px = 128, pattern = null) { // 🐆 pattern = 46번 무늬 (있으면 무늬로)
  const c = CLOTHES[id];
  if (!c) return Promise.resolve(null);
  const col = c.fixedColor ? '#ffffff' : color || c.color || c.defColor || '#ffffff';
  const key = `${id}|${col}|${px}|${pattern || ""}`;
  if (!cache.has(key)) {
    const p = (async () => {
      if (A51 ? !baked51 : !baked) await (A51 ? bakedReady51 : bakedReady);
      const lc = col.toLowerCase();
      if (!pattern && px <= BAKED_PX && (A51 ? baked51 : baked).has(`${id}|${lc}`)) return bakedThumbSrc(id, lc);
      return enqueue(() => make(id, c, col, px, pattern));
    })();
    cache.set(key, p);
  }
  return cache.get(key);
}
// 굽는 도구용 (미리 구운 그림을 안 보고 진짜로 만듦)
export const makeThumb = (id, color, px = BAKED_PX) => { const c = CLOTHES[id]; return c ? make(id, c, c.fixedColor ? '#ffffff' : color || c.color || c.defColor || '#ffffff', px, null) : Promise.resolve(null); };

async function make(id, c, col, px, pattern) {
  if (A51) { // 새 캐릭터: 입는 그림에서 상품만
    const p = await import('./paperdoll51.js').then((m) => m.product51(c.kind, { id, color: pattern ? '#ffffff' : col, pattern })).catch(() => null);
    const u = p && cropThumb(p, p.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, p.width, p.height), px);
    if (u) return u;
  }
  const big = document.createElement('canvas');
  big.width = 512; // 큰 그림 1024×1536 의 절반 — 썸네일엔 충분
  big.height = 768;
  const outfit = { [c.kind]: { id, color: pattern ? "#ffffff" : col, noSkin: true, pattern } };
  // 🧦 다리 소품: 기본 부츠면 양말이 부츠 윗선에서 잘려(BOOT_SOCK_CUT) 발목 레그워머가 거의 안 보였음 → 낮은 신발로 (신발 칸은 안 그림)
  if (c.kind === 'legs') outfit.shoes = { id: 'maryjane_platform', color: '#ffffff' };
  await renderDoll(big, outfit, { size: 'big', only: [LAYER[c.kind]] });
  const g = big.getContext('2d', { willReadFrequently: true });
  const img = g.getImageData(0, 0, big.width, big.height);
  if (CLEAN.has(c.kind)) cleanProduct(img, await bodyLines(big.width, big.height));
  if (MAIN_ONLY.has(id)) keepMain(img);
  return cropThumb(big, img, px);
}

// 그림이 있는 칸만 잘라 정사각 썸네일로 (큰 캔버스는 바로 비움)
function cropThumb(big, img, px) {
  const g = big.getContext('2d', { willReadFrequently: true });
  const d = img.data;
  let x0 = big.width, y0 = big.height, x1 = -1, y1 = -1;
  for (let y = 0; y < big.height; y += 2) {
    for (let x = 0; x < big.width; x += 2) {
      if (d[(y * big.width + x) * 4 + 3] > 24) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) { big.width = big.height = 0; return null; }
  g.putImageData(img, 0, 0); // 깨끗이 한 그림을 그대로 잘라 씀
  const src = big;
  const w = x1 - x0 + 2, h = y1 - y0 + 2, side = Math.max(w, h) * 1.12;
  const out = document.createElement('canvas');
  out.width = out.height = px;
  const k = px / side;
  out.getContext('2d').drawImage(src, x0, y0, w, h, (px - w * k) / 2, (px - h * k) / 2, w * k, h * k);
  src.width = src.height = 0;
  return out.toDataURL('image/png');
}

// 몸 선 자리: 앞 몸 그림(body_fixed)의 짙은 선을 썸네일 크기로, 2칸 넓혀서
let lineMap = null;
async function bodyLines(W, H) {
  if (lineMap && lineMap.W === W) return lineMap.m;
  const im = new Image(); im.src = '/doll/body_fixed.png'; await im.decode();
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0, W, H); const d = g.getImageData(0, 0, W, H).data; c.width = c.height = 0;
  const raw = new Uint8Array(W * H), m = new Uint8Array(W * H);
  for (let p = 0; p < W * H; p++) if (d[p * 4 + 3] > 60 && Math.max(d[p * 4], d[p * 4 + 1], d[p * 4 + 2]) < 140) raw[p] = 1;
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { if (!raw[y * W + x]) continue; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) m[(y + dy) * W + x + dx] = 1; }
  lineMap = { W, m }; return m;
}
// 제품만 남기기: 몸 선 자리가 아닌 칸 = 제품 칠. 몸 선 자리 칸은 제품 칠에서 R 칸 안일 때만 남김 → 다리·몸 선 스케치가 빠짐
function cleanProduct(img, bl, R = 7) {
  const { width: W, height: H, data: d } = img, N = W * H;
  const fill = new Uint8Array(N), on = new Uint8Array(N);
  for (let p = 0; p < N; p++) { if (d[p * 4 + 3] <= 24) continue; on[p] = 1; if (!bl[p]) fill[p] = 1; }
  const a = new Uint8Array(N), near = new Uint8Array(N);
  for (let y = 0; y < H; y++) { let last = -1e9; for (let x = 0; x < W; x++) { if (fill[y * W + x]) last = x; if (x - last <= R) a[y * W + x] = 1; } last = 1e9; for (let x = W - 1; x >= 0; x--) { if (fill[y * W + x]) last = x; if (last - x <= R) a[y * W + x] = 1; } }
  for (let x = 0; x < W; x++) { let last = -1e9; for (let y = 0; y < H; y++) { if (a[y * W + x]) last = y; if (y - last <= R) near[y * W + x] = 1; } last = 1e9; for (let y = H - 1; y >= 0; y--) { if (a[y * W + x]) last = y; if (last - y <= R) near[y * W + x] = 1; } }
  for (let p = 0; p < N; p++) if (on[p] && !fill[p] && !near[p]) { on[p] = 0; d[p * 4 + 3] = 0; }
  // 깨진 점: 가장 큰 덩어리의 2% 보다 작은 조각 버림
  const lab = new Int32Array(N).fill(-1), q = new Int32Array(N), comps = [];
  for (let s = 0; s < N; s++) { if (!on[s] || lab[s] >= 0) continue; let h = 0, t = 0; q[t++] = s; lab[s] = comps.length;
    while (h < t) { const p = q[h++], x = p % W; for (const r of [p - 1, p + 1, p - W, p + W, p - W - 1, p - W + 1, p + W - 1, p + W + 1]) { if (r < 0 || r >= N || !on[r] || lab[r] >= 0 || Math.abs((r % W) - x) > 1) continue; lab[r] = comps.length; q[t++] = r; } }
    comps.push(t); }
  const min = Math.max(0, ...comps) * 0.02;
  for (let p = 0; p < N; p++) if (on[p] && comps[lab[p]] < min) d[p * 4 + 3] = 0;
}

// 가장 큰 덩어리만 남김 (8방향 이웃, 알파 > 24)
function keepMain(img) {
  const { width: W, height: H, data: d } = img, N = W * H, lab = new Int32Array(N);
  let best = 0, bestN = 0, n = 0;
  const st = [];
  for (let p0 = 0; p0 < N; p0++) {
    if (lab[p0] || d[p0 * 4 + 3] <= 24) continue;
    n++; let cnt = 0; lab[p0] = n; st.push(p0);
    while (st.length) {
      const p = st.pop(); cnt++;
      const x = p % W, y = (p / W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const q = yy * W + xx; if (!lab[q] && d[q * 4 + 3] > 24) { lab[q] = n; st.push(q); }
      }
    }
    if (cnt > bestN) { bestN = cnt; best = n; }
  }
  for (let p = 0; p < N; p++) if (lab[p] !== best) d[p * 4 + 3] = 0;
}
