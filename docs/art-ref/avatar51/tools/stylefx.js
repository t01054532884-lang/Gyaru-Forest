// 51 옛 옷 그림체 맞추기 시범 (3팀 12/23) — docs 안에서만. 게임 코드 · public/doll 안 바꿈
// 개발 서버 콘솔: const S = await import('/docs/art-ref/avatar51/tools/stylefx.js'); await S.styleSheet()
//  - doll2(그림 세션이 기준 그림에서 따 온 트윈) 머리 · 얼굴 · 몸 위에, 변형 틀을 지난 옛 옷만 입힘
//  - styleFx: 옷 그림에 자동 칠 처리 (안쪽 가장자리 그늘 · 위쪽 밝은 면 · 주름 옆 음영 · 새틴/가죽 윤기 · 선 색을 doll2 자두색으로)
//    처리는 염색(mask 곱하기)이 끝난 그림 위에서 하므로 옷 색은 그대로, 흰옷은 그늘 세기를 줄여 탁해지지 않게
import { newBody, T } from './bodywarp.js';
import { DEFAULT_LOOK } from '/src/avatar.js';

const W = 1024, H = 1536, D2 = '/docs/art-ref/avatar51/look1/doll2/';
const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
const img = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
const post = (p, cv, q = 0.88) => fetch(`http://127.0.0.1:5199/?p=avatar51/${p}&b64=1`, { method: 'POST', body: cv.toDataURL('image/jpeg', q).split(',')[1] });

// doll2 색 (iris.json base) 과 선 색 — doll2 fixed 의 가장 흔한 어두운 색 (60, 20, 36)
export const LINE = [60, 22, 38];
const HEAD_K = 0.725, HEAD_P = [511, -91];
// doll2 몸(body_mask)은 옷을 입은 그림에서 따 와서 옷 밑이 직사각형으로 메워져 있고 다리에 망사 무늬가 남아 있음 → 맨살 몸은 우리 몸을 변형해 doll2 피부색으로 쓰고, 머리 · 얼굴만 doll2
const HEAD_DROP = new Set(['hairBack', 'face', 'eyeShape', 'eyeWhite', 'eyes', 'eyesWink', 'lips', 'nose', 'hairFront', 'acc']);
const SLOT_LAYERS = { top: ['top', 'topSkin'], bottom: ['bottom'], dress: ['dress'], shoes: ['shoes'], legs: ['legs', 'socksSkin'], hand: ['hand'], neck: ['neck'] };

async function tinted(name, color) { // mask(회색 명암) × 색, 알파는 mask 그대로
  const m = await img(D2 + name + '.png'), c = mk(), g = c.getContext('2d');
  g.drawImage(m, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = color; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'destination-in'; g.drawImage(m, 0, 0); return c;
}
async function iris(I, lens) {
  const c = mk(), g = c.getContext('2d');
  for (const [x, y] of [I.L, I.R]) {
    const gr = g.createRadialGradient(x, y + 14, 0, x, y + 14, I.r * 1.2); gr.addColorStop(0, '#ffd0e0'); gr.addColorStop(0.55, lens); gr.addColorStop(1, '#3a0d22');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, I.r, 0, 7); g.fill(); g.fillStyle = '#2a0614'; g.beginPath(); g.ellipse(x, y + 1, 8, 10, 0, 0, 7); g.fill();
  }
  g.globalCompositeOperation = 'destination-in'; g.drawImage(await img(D2 + 'eyes_clip.png'), 0, 0); return c;
}
let BASE = null;
export async function doll2Base() { // { back, body, front } — 머리 묶음은 이미 k · P 로 줄인 것
  if (BASE) return BASE;
  const I = await (await fetch(D2 + 'iris.json')).json(), b = I.base, hair = '#f85a8f';
  const scaled = (c) => { const o = mk(); o.getContext('2d').drawImage(c, HEAD_P[0] - HEAD_P[0] * HEAD_K, HEAD_P[1] - HEAD_P[1] * HEAD_K, W * HEAD_K, H * HEAD_K); return o; };
  const back = mk(), bg = back.getContext('2d'); bg.drawImage(await tinted('hair-twin_back_mask', hair), 0, 0); bg.drawImage(await img(D2 + 'hair-twin_back_fixed.png'), 0, 0);
  const body = mk(), yg = body.getContext('2d'); yg.drawImage(await tinted('body_mask', b.bodySkin || b.skin), 0, 0); yg.drawImage(await img(D2 + 'body_fixed.png'), 0, 0);
  const front = mk(), fg = front.getContext('2d');
  fg.drawImage(await tinted('head_mask', b.skin), 0, 0); fg.drawImage(await img(D2 + 'head_fixed.png'), 0, 0);
  fg.drawImage(await img(D2 + 'eyes_white.png'), 0, 0); fg.drawImage(await iris(I, b.lens), 0, 0); fg.drawImage(await img(D2 + 'eyes_fixed.png'), 0, 0);
  fg.drawImage(await tinted('lips_mask', b.lips), 0, 0); fg.drawImage(await img(D2 + 'lips_fixed.png'), 0, 0);
  fg.drawImage(await tinted('hair-twin_front_mask', hair), 0, 0); fg.drawImage(await img(D2 + 'hair-twin_front_fixed.png'), 0, 0);
  fg.drawImage(await img(D2 + 'hair-twin_bow_fixed.png'), 0, 0); fg.drawImage(await img(D2 + 'eyes_lash.png'), 0, 0); fg.drawImage(await img(D2 + 'acc-hoop_fixed.png'), 0, 0);
  return (BASE = { back: scaled(back), body, front: scaled(front), skin: b.bodySkin || b.skin });
}

// 거리 (모따기 근사): src 가 1 인 점까지
function dist(src) {
  const d = new Float32Array(W * H).fill(1e6), R2 = Math.SQRT2;
  for (let i = 0; i < W * H; i++) if (src[i]) d[i] = 0;
  for (let y = 1; y < H; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (d[i]) d[i] = Math.min(d[i], d[i - 1] + 1, d[i - W] + 1, d[i - W - 1] + R2, d[i - W + 1] + R2); }
  for (let y = H - 2; y >= 0; y--) for (let x = W - 2; x >= 1; x--) { const i = y * W + x; if (d[i]) d[i] = Math.min(d[i], d[i + 1] + 1, d[i + W] + 1, d[i + W + 1] + R2, d[i + W - 1] + R2); }
  return d;
}
function blurA(a, r) { // 상자 흐림 (가로 · 세로), Float32
  const t = new Float32Array(W * H), o = new Float32Array(W * H);
  for (let y = 0; y < H; y++) { let s = 0; for (let x = -r; x < W; x++) { if (x + r < W) s += a[y * W + x + r]; if (x - r - 1 >= 0) s -= a[y * W + x - r - 1]; if (x >= 0) t[y * W + x] = s / (2 * r + 1); } }
  for (let x = 0; x < W; x++) { let s = 0; for (let y = -r; y < H; y++) { if (y + r < H) s += t[(y + r) * W + x]; if (y - r - 1 >= 0) s -= t[(y - r - 1) * W + x]; if (y >= 0) o[y * W + x] = s / (2 * r + 1); } }
  return o;
}
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const lumOf = (p, i) => 0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2];

// 자동 칠 처리. gloss: 'satin' | 'leather' | null (옷마다), skinRGB: 맨살 색 (맨살 칸은 처리 안 함)
export function styleFx(cv, { gloss = null, glossMask = null, skin = '#faa098', edge = 18, edgeK = 0.4, topK = 0.18, foldK = 0.34, cel = 0.3 } = {}) {
  const g = cv.getContext('2d'), im = g.getImageData(0, 0, W, H), p = im.data;
  const sk = [1, 3, 5].map((i) => parseInt(skin.slice(i, i + 2), 16));
  const isSkin = (i) => Math.abs(p[i] - sk[0]) < 40 && Math.abs(p[i + 1] - sk[1]) < 45 && Math.abs(p[i + 2] - sk[2]) < 45;
  const op = new Uint8Array(W * H), line = new Uint8Array(W * H), cloth = new Uint8Array(W * H);
  const nearBright = (j, L) => { for (const d of [3, -3, 3 * W, -3 * W, 3 * W + 3, 3 * W - 3, -3 * W + 3, -3 * W - 3]) { const k = j + d; if (k >= 0 && k < W * H && p[k * 4 + 3] > 120 && lumOf(p, k * 4) - L > 45) return true; } return false; };
  for (let i = 0, j = 0; j < W * H; i += 4, j++) {
    if (p[i + 3] < 120) continue; op[j] = 1;
    const L = lumOf(p, i), sat = Math.max(p[i], p[i + 1], p[i + 2]) - Math.min(p[i], p[i + 1], p[i + 2]);
    if (L < 92 && sat < 90 && nearBright(j, L)) line[j] = 1; else if (!isSkin(i)) cloth[j] = 1; // 선 = 어둡고, 3px 안에 45 넘게 밝은 곳이 있는 가는 것 (검은 옷 천은 선이 아님)
  }
  const na = new Uint8Array(W * H); for (let j = 0; j < W * H; j++) na[j] = op[j] ? 0 : 1;
  const dIn = dist(na); // 옷 실루엣 가장자리에서 안쪽 거리
  // 주름 선 = 실루엣에서 8px 넘게 들어온 안쪽 선 → 흐려서 선 옆 음영 (오른쪽 · 아래로 3px 밀어 한쪽만)
  const fold = new Float32Array(W * H); for (let y = 3; y < H; y++) for (let x = 3; x < W; x++) { const j = (y - 3) * W + (x - 3); if (line[j] && dIn[j] > 8) fold[y * W + x] = 1; }
  const foldB = blurA(fold, 5);
  // 위쪽 밝은 면: 세로로 이어진 천 구간마다 위 35% 를 밝게
  const topL = new Float32Array(W * H);
  for (let x = 0; x < W; x++) { let y = 0; while (y < H) { while (y < H && !cloth[y * W + x] && !line[y * W + x]) y++; const y0 = y; while (y < H && (cloth[y * W + x] || line[y * W + x])) y++; const n = y - y0; if (n > 20) for (let k = 0; k < n; k++) topL[(y0 + k) * W + x] = Math.max(0, 1 - k / (n * 0.35)); } }
  let gl = null; if (gloss) { const lum = new Float32Array(W * H); for (let j = 0; j < W * H; j++) if (cloth[j] && (!glossMask || glossMask[j])) lum[j] = lumOf(p, j * 4) / 255; const cm = Float32Array.from(cloth, (v, j) => (v && (!glossMask || glossMask[j]) ? 1 : 0)); gl = { lum, cm, mean: blurA(lum, 9), m: blurA(cm, 9) }; }
  const sh = [0.78, 0.66, 0.8]; // 그늘 곱하기 색 (자두빛 회색)
  for (let j = 0, i = 0; j < W * H; j++, i += 4) {
    if (line[j]) { // 선 색을 doll2 자두색으로 (진하기는 원래 선 어둡기 따라)
      const L = lumOf(p, i) / 92, k = 0.55 + 0.45 * L; p[i] = LINE[0] * k + 8 * (1 - k); p[i + 1] = LINE[1] * k; p[i + 2] = LINE[2] * k + 6 * (1 - k); continue;
    }
    if (!cloth[j]) continue;
    const L = lumOf(p, i), white = L > 225 ? 0.7 : 1; // 흰옷은 그늘 약하게
    let m = 0;
    const e = dIn[j]; if (e < edge + 6) m += edgeK * white * Math.max(0, 1 - Math.max(0, e - 6) / edge); // 안쪽 가장자리 부드러운 그늘
    m += foldK * white * Math.min(1, foldB[j] * 2.2); // 주름 옆 음영
    m = Math.min(0.5, m);
    if (cel) m = cel * smooth(0.12, 0.2, m) + m * 0.25; // 셀: 그늘이 한 칸 띠로 (경계만 부드럽게) + 원래 흐름 조금
    for (let c = 0; c < 3; c++) p[i + c] = p[i + c] * (1 - m + m * sh[c]);
    const tl = (cel ? smooth(0.45, 0.6, topL[j]) : topL[j]) * topK * Math.min(1, 0.25 + L / 200); if (tl > 0) { p[i] += (255 - p[i]) * tl; p[i + 1] += (244 - p[i + 1]) * tl; p[i + 2] += (248 - p[i + 2]) * tl; } // 위쪽 밝은 면 (밝은 분홍빛 흰색 화면)
    if (gl && gl.cm[j] && gl.m[j] > 0.01) { // 새틴 · 가죽 윤기: 주변보다 밝은 곳을 더 밝게, 어두운 곳은 조금 더 어둡게 (색은 유지)
      const loc = gl.mean[j] / gl.m[j], dv = gl.lum[j] - loc, k = gloss === 'leather' ? 1.6 : 1.1;
      const add = dv > 0 ? Math.min(0.45, dv * k * 2.2) : Math.max(-0.18, dv * k);
      for (let c = 0; c < 3; c++) p[i + c] = add > 0 ? p[i + c] + (255 - p[i + c]) * add : p[i + c] * (1 + add);
    }
  }
  g.putImageData(im, 0, 0);
  return cv;
}

// 선 굵기 통일: 가는 어두운 선(검은 천 덩어리는 빼고)의 가운데 줄기만 남겨, 바깥 외곽선 OUTER · 안쪽 선 INNER px 로 다시 그음
//  - 잰 값: doll2 새 그림(top-tee · body · hands) 외곽선 2~3px, 안쪽 선 2~3px → 바깥 3.5 · 안 2.5 (모든 옷 같게)
//  - 줄어든 옛 선 자리는 바깥쪽이면 투명, 안쪽이면 가까운 천 색으로 메움
const maxF = (a, r) => { // 상자 최대 필터 (가로 · 세로)
  const t = new Float32Array(W * H), o = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let m = 0; for (let k = Math.max(0, x - r); k <= Math.min(W - 1, x + r); k++) if (a[y * W + k] > m) m = a[y * W + k]; t[y * W + x] = m; }
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) { let m = 0; for (let k = Math.max(0, y - r); k <= Math.min(H - 1, y + r); k++) if (t[k * W + x] > m) m = t[k * W + x]; o[y * W + x] = m; }
  return o;
};
export function unifyLines(cv, { outer = 2.5, inner = 2.5, color = LINE } = {}) {
  const g = cv.getContext('2d'), im = g.getImageData(0, 0, W, H), p = im.data, N = W * H;
  // 실루엣 다듬기: 불투명 칸을 흐려 0.5 로 다시 자름 → 변형 틀이 남긴 계단 줄임 (새 바깥 선은 이 실루엣 끝에 그음)
  const sm = blurA(Float32Array.from({ length: N }, (_, j) => (p[j * 4 + 3] >= 100 ? 1 : 0)), 2);
  for (let j = 0; j < N; j++) p[j * 4 + 3] = sm[j] >= 0.5 ? 255 : 0;
  const dark = new Uint8Array(N), notD = new Uint8Array(N), tr = new Uint8Array(N);
  for (let j = 0, i = 0; j < N; j++, i += 4) {
    if (p[i + 3] < 100) { tr[j] = 1; notD[j] = 1; continue; }
    const L = lumOf(p, i), sat = Math.max(p[i], p[i + 1], p[i + 2]) - Math.min(p[i], p[i + 1], p[i + 2]);
    if (L < 100 && sat < 100) dark[j] = 1; else notD[j] = 1;
  }
  const dN = dist(notD); // 어두운 점에서 어둡지 않은 곳까지
  const thick = maxF(Float32Array.from(dN, (v, j) => (dark[j] ? v : 0)), 4);
  const line = new Uint8Array(N); for (let j = 0; j < N; j++) if (dark[j] && thick[j] <= 4.5) line[j] = 1; // 두께 9px 아래만 선
  const ridge = new Uint8Array(N), dT = dist(tr);
  // 가운데 줄기 = 그 선의 반두께(둘레 최대 dN)에서 1.2px 안쪽까지 — 한 점 최대값만 고르면 점선처럼 끊겨서 띠로 잡음
  const half = maxF(Float32Array.from(dN, (v, j) => (line[j] ? v : 0)), 3);
  for (let j = 0; j < N; j++) if (line[j] && dN[j] >= half[j] - 1.2) ridge[j] = dT[j] <= 14 ? 2 : 1; // 2 = 바깥 외곽선 자리 (옛 외곽선 · 변형 틀이 다시 그은 선 둘 다) → 줄기로 안 그리고 실루엣 끝에 새로 그음
  const rI = new Uint8Array(N); for (let j = 0; j < N; j++) if (ridge[j] === 1) rI[j] = 1;
  const dI = dist(rI);
  // 지운 선 자리 메우기: 선이 아닌 불투명 점에서 색을 번져 옴 (바깥 테 · 흐림 테도 같이 덮음)
  const band = new Uint8Array(N); for (let j = 0; j < N; j++) band[j] = !tr[j] && (line[j] || dT[j] <= 3 || (dark[j] && dT[j] <= 12)) ? 1 : 0; // 가장자리 12px 안 어두운 점 = 옛 외곽선 + 변형 틀 선이 붙어 두꺼워진 것 (검은 천이면 안쪽 검은색으로 다시 메워짐)
  const fill = new Uint8Array(N); for (let j = 0; j < N; j++) fill[j] = !tr[j] && !band[j] ? 1 : 0;
  const col = new Float32Array(N * 3); for (let j = 0; j < N; j++) if (fill[j]) { col[j * 3] = p[j * 4]; col[j * 3 + 1] = p[j * 4 + 1]; col[j * 3 + 2] = p[j * 4 + 2]; }
  for (const r of [3, 6, 10, 16]) { // 둘레(선 아닌 칸) 평균색 — 반경을 늘려 가며 빈 칸만
    const m = Float32Array.from(fill), ch = [0, 1, 2].map((c) => blurA(Float32Array.from({ length: N }, (_, j) => (fill[j] ? col[j * 3 + c] : 0)), r)), mb = blurA(m, r);
    for (let j = 0; j < N; j++) if (band[j] && !fill[j] && mb[j] > 0.04) { for (let c = 0; c < 3; c++) col[j * 3 + c] = ch[c][j] / mb[j]; fill[j] = 2; }
    for (let j = 0; j < N; j++) if (fill[j] === 2) fill[j] = 1;
  }
  for (let j = 0, i = 0; j < N; j++, i += 4) {
    if (tr[j]) { if (p[i + 3]) { p[i] = color[0]; p[i + 1] = color[1]; p[i + 2] = color[2]; } continue; } // 바깥 흐림 끝도 선 색으로 (밝은 테 없게)
    const aO = Math.max(0, Math.min(1, outer + 0.5 - dT[j])), aI = Math.max(0, Math.min(1, inner / 2 + 0.5 - dI[j])), a = Math.max(aO, aI);
    const base = band[j] && fill[j] ? [col[j * 3], col[j * 3 + 1], col[j * 3 + 2]] : band[j] ? color : [p[i], p[i + 1], p[i + 2]];
    for (let c = 0; c < 3; c++) p[i + c] = base[c] + (color[c] - base[c]) * a;
    p[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  return cv;
}

// 시범 옷 6벌 (관리자 지정) + 기준 그림에서 가까운 옷 자리 (4-style-intro 1024×1536 좌표 [x, y, w, h])
export const LOOKS = [
  ['기본 티 · 치마', {}, null, [40, 740, 250, 330]],
  ['후드 집업', { top: { id: 'zip_hoodie', color: '#ff3d9a' } }, null, [760, 740, 260, 330]],
  ['퍼 칼라 재킷', { top: { id: 'fur_collar_jacket', color: '#2b2230' } }, null, [760, 740, 260, 330]],
  ['슬립 원피스', { dress: { id: 'slip_dress', color: '#c9a0ff' } }, { dress: 'satin' }, [520, 740, 250, 330]],
  ['롱부츠', { shoes: { id: 'long_boots', color: '#2b2230' } }, { shoes: 'leather' }, [520, 1050, 250, 280]],
  ['프릴 치마', { top: { id: 'corset_top', color: '#ff3d9a' }, bottom: { id: 'frill_tiered', color: '#2b2230' }, shoes: { id: 'platform', color: '#ff3d9a' } }, { top: 'satin' }, [280, 740, 260, 330]],
];

// 옷만 (doll2 맨살 색으로) 변형 → 처리 전 / 처리 후. gloss 는 칸마다 따로 처리해야 해서 칸별로 그림
export async function dressed(look, gloss, { fx = false } = {}) {
  const base = await doll2Base(), o = { ...DEFAULT_LOOK, skin: base.skin, ...look };
  const clothes = await newBody(o, { drop: HEAD_DROP }); // 몸 + 옷 (머리 · 얼굴 빼고)
  if (fx) {
    let gloss1 = null, mask = null;
    if (gloss) { // 윤기 칸: 그 칸만 따로 변형해 알파로 자리 잡기
      const [[slot, kind]] = Object.entries(gloss); gloss1 = kind;
      const keep = new Set(SLOT_LAYERS[slot]), drop = new Set([...HEAD_DROP, 'body', ...Object.values(SLOT_LAYERS).flat().filter((n) => !keep.has(n))]);
      const solo = await newBody(o, { drop }), a = solo.getContext('2d').getImageData(0, 0, W, H).data;
      mask = new Uint8Array(W * H); for (let j = 0; j < W * H; j++) mask[j] = a[j * 4 + 3] > 120 ? 1 : 0;
    }
    unifyLines(clothes); // 선 먼저 고르게 → 그 실루엣으로 그늘
    styleFx(clothes, { skin: base.skin, gloss: gloss1, glossMask: mask });
  }
  const out = mk(), g = out.getContext('2d');
  g.drawImage(base.back, 0, 0); g.drawImage(clothes, 0, 0); g.drawImage(base.front, 0, 0);
  return out;
}

// 시트: 옷마다 [처리 전 | 처리 후 | 기준 그림 옷] 360px + 게임 크기 110px [전 · 후]
export async function styleSheet({ file = 'style-test.jpg' } = {}) {
  const ref = await img('/docs/plan/ref-51/4-style-intro.webp');
  const FH = 360, FW = 240, SW = 74, LW = 120, cols = 3;
  const out = document.createElement('canvas'); out.width = LW + cols * (FW + 8) + 2 * (SW + 6) + 20; out.height = 36 + LOOKS.length * (FH + 10);
  const g = out.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, out.width, out.height);
  g.font = 'bold 15px sans-serif'; g.fillStyle = '#000';
  ['처리 전 (360px)', '처리 후 (360px)', '기준 그림 옷'].forEach((t, i) => g.fillText(t, LW + i * (FW + 8) + 6, 22));
  g.fillText('110px 전 · 후', LW + cols * (FW + 8) + 10, 22);
  for (const [r, [lab, look, gloss, rc]] of LOOKS.entries()) {
    const y = 34 + r * (FH + 10);
    g.font = '14px sans-serif'; g.fillStyle = '#000'; g.fillText(lab, 8, y + FH / 2);
    const a = await dressed(look, gloss), b = await dressed(look, gloss, { fx: true });
    // 전신: 앞머리 위 ~ 발바닥 (y 40 ~ 1500), 가로 가운데 1024 → 비율 유지
    const sy = 40, sh = 1460, sw = sh * (FW / FH), sx = 512 - sw / 2;
    for (const [i, cv] of [a, b].entries()) { const x = LW + i * (FW + 8); g.fillStyle = '#f6eef3'; g.fillRect(x, y, FW, FH); g.drawImage(cv, sx, sy, sw, sh, x, y, FW, FH); }
    const [rx, ry, rw, rh] = rc, s = Math.min(FW / rw, FH / rh); g.drawImage(ref, rx, ry, rw, rh, LW + 2 * (FW + 8) + (FW - rw * s) / 2, y + (FH - rh * s) / 2, rw * s, rh * s);
    const xs = LW + cols * (FW + 8) + 10, SH = 110, ssw = SH * (sw / sh);
    for (const [i, cv] of [a, b].entries()) { g.fillStyle = '#f6eef3'; g.fillRect(xs + i * (SW + 6), y + 20, SW, SH); g.drawImage(cv, sx, sy, sw, sh, xs + i * (SW + 6) + (SW - ssw) / 2, y + 20, ssw, SH); }
  }
  await post(file, out);
  return LOOKS.length;
}

// 확대 시트: 처리 전 / 처리 후 옷 부분만 크게 (상반신 · 하반신)
export async function styleZoom({ file = 'style-zoom.jpg' } = {}) {
  const S = 300, out = document.createElement('canvas'); out.width = 120 + 4 * (S + 6); out.height = 30 + LOOKS.length * (S + 8);
  const g = out.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, out.width, out.height); g.font = 'bold 14px sans-serif'; g.fillStyle = '#000';
  ['상반신 전', '상반신 후', '하반신 전', '하반신 후'].forEach((t, i) => g.fillText(t, 120 + i * (S + 6) + 6, 20));
  for (const [r, [lab, look, gloss]] of LOOKS.entries()) {
    const y = 28 + r * (S + 8); g.font = '13px sans-serif'; g.fillStyle = '#000'; g.fillText(lab, 6, y + S / 2);
    const a = await dressed(look, gloss), b = await dressed(look, gloss, { fx: true });
    const R = [[262, 440, 500], [262, 860, 500]];
    [[a, 0], [b, 0], [a, 1], [b, 1]].forEach(([cv, k], i) => { const [sx, sy, sz] = R[k], x = 120 + i * (S + 6); g.fillStyle = '#f6eef3'; g.fillRect(x, y, S, S); g.drawImage(cv, sx, sy, sz, sz, x, y, S, S); });
  }
  await post(file, out);
}
