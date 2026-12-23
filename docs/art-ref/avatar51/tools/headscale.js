// 51 아바타 리디자인 비율 실험 (3팀 12/23) — 게임 코드는 안 바꾸고, 진짜 renderDoll 그림을 레이어 묶음별로 그려 합성
// 개발 서버에서: const H = await import('/docs/art-ref/avatar51/tools/headscale.js'); const cv = await H.composite(look, { k: 0.8 })
//  - 머리 묶음(뒷머리·얼굴·화장·앞머리·머리 소품·귀걸이)은 목 기준점 PIVOT 을 가운데로 k 배
//  - 몸 그림(body)·옷은 턱 아래(CUT 줄)는 그대로, 턱 위(머리 피부·귀·후드 윗부분)는 머리와 같이 k 배
//  - 가방(hand)은 그대로 맨 위 (원래 순서대로)
//  - legs: 다리 칸(LEG_A~LEG_B)을 그 배율로 늘리고, 발은 제자리 → 몸 위쪽이 그만큼 위로
import { renderDoll, layersOf } from '/src/paperdoll.js';
import { CLOTHES } from '/src/avatar.js';

export const PIVOT = [512, 678]; // 목과 어깨가 만나는 곳 — 줄인 턱이 목 윗변을 덮게 (턱 끝 667, 목 668~678, 어깨 680~)
export const CUT = 668;
export const NECK_TOP = 595; // 목걸이·머플러는 이 줄 아래만 (머플러 윗변 ≈ 600) // 이 줄 위 몸 그림 = 머리
export const LEG_A = 1080, LEG_B = 1400; // 늘리는 다리 칸 (무릎 위 ~ 발목 위)
const HEAD = new Set(['hairBack', 'accBack', 'face', 'eyeWhite', 'eyes', 'eyesWink', 'eyeShape', 'nose', 'lips', 'hairFront', 'acc']);
const W = 1024, H = 1536;
const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };

function groupOf(l, outfit) {
  if (l.name === 'hand') return 'hand';
  if (HEAD.has(l.name)) return 'head';
  if (l.name === 'neck') return CLOTHES[outfit.neck?.id]?.ear ? 'head' : 'whole'; // 귀걸이 = 머리, 목걸이·머플러 = 통째로 그대로 (턱 줄에서 잘리면 이음매 — 12/23 확대 시트)
  return 'body';
}

// 원래 레이어 순서를 지키며 같은 묶음끼리 이어 그림
export async function composite(outfit, { k = 1, legs = 1, dir = 'front', expr } = {}) {
  const L = layersOf(outfit, { dir, expr });
  const runs = [];
  for (const l of L) { const g = groupOf(l, outfit); if (runs.length && runs[runs.length - 1].g === g) runs[runs.length - 1].names.add(l.name); else runs.push({ g, names: new Set([l.name]) }); }
  const out = mk(), o = out.getContext('2d');
  o.imageSmoothingQuality = 'high';
  const tmp = mk();
  const [px, py] = PIVOT;
  const scaled = (src, clipTop) => { // 기준점 가운데 k 배 (clipTop: 이 줄 위만)
    o.save();
    if (clipTop != null) { o.beginPath(); o.rect(0, 0, W, py - (py - clipTop) * k); o.clip(); }
    o.translate(px, py); o.scale(k, k); o.translate(-px, -py);
    if (clipTop != null) o.drawImage(src, 0, 0, W, clipTop, 0, 0, W, clipTop); else o.drawImage(src, 0, 0);
    o.restore();
  };
  for (const r of runs) {
    await renderDoll(tmp, outfit, { size: 'big', dir, expr, only: [...r.names] });
    if (r.g === 'hand') o.drawImage(tmp, 0, 0);
    else if (r.g === 'whole') o.drawImage(tmp, 0, NECK_TOP, W, H - NECK_TOP, 0, NECK_TOP, W, H - NECK_TOP); // 초커·진주 그림의 얼굴 옆 떨어진 점(y 487~585, 원래 얼굴에 가려짐)은 버림
    else if (r.g === 'head') scaled(tmp);
    else { o.drawImage(tmp, 0, CUT, W, H - CUT, 0, CUT, W, H - CUT); scaled(tmp, CUT); } // 몸: 턱 아래 그대로 + 턱 위 줄여서 위에
  }
  if (legs === 1) return out;
  // 다리 늘리기: 발(LEG_B 아래) 제자리, LEG_A~LEG_B 를 legs 배로 위쪽으로 늘림, 그 위는 통째로 위로
  const d = (LEG_B - LEG_A) * (legs - 1), res = mk(), q = res.getContext('2d');
  q.imageSmoothingQuality = 'high';
  q.drawImage(out, 0, LEG_B, W, H - LEG_B, 0, LEG_B, W, H - LEG_B);
  q.drawImage(out, 0, LEG_A, W, LEG_B - LEG_A, 0, LEG_A - d, W, LEG_B - LEG_A + d);
  q.drawImage(out, 0, 0, W, LEG_A, 0, -d, W, LEG_A);
  return res;
}

// 머리(머리카락 맨 위 ~ 턱) : 전체 키 — 합성한 그림에서 잼
export function ratioOf(cv, { k = 1, legs = 1 } = {}) {
  const d = cv.getContext('2d').getImageData(0, 0, W, H).data;
  let top = -1, bot = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x += 2) if (d[(y * W + x) * 4 + 3] > 40) { if (top < 0) top = y; bot = y; break; }
  const dLeg = (LEG_B - LEG_A) * (legs - 1);
  const chin = PIVOT[1] - (PIVOT[1] - 667) * k - (legs === 1 ? 0 : dLeg);
  return { top, bot, chin: Math.round(chin), head: Math.round(chin - top), total: bot - top, ratio: +((bot - top) / (chin - top)).toFixed(2) };
}
