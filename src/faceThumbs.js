// 🙂 얼굴 고르기 그림 버튼 (기획 50번 3장 · 관리자팀 12/22 "글자 알약 버튼만 줄줄이, 무엇이 바뀌는지 모름")
// 캐릭터 만들기 · 뷰티클리닉의 얼굴형 · 눈 · 코 · 입 버튼에 '내 피부색·머리·화장이 들어간 작은 얼굴 그림'
// - 360px 폰에서 버벅이지 않게: 한 장씩 차례로 그리고(사이사이 쉼), 한 번 만든 그림은 Map 에 두고 다시 씀
// - 다른 파츠는 '저장된 내 얼굴'(state.look) 기준 → 고르는 중에 다른 칸을 바꿔도 이미 만든 그림은 그대로 씀
import { renderDoll, BIG } from './paperdoll.js';
import { A51 } from './avatar51Flag.js';
import { bakedHas } from './clothThumb.js';

// ⚡ 헤어 미리 구운 그림 (관리자팀 12/23 "폰에서 늦게 뜨지 않게"): 기본 얼굴 × 머리색 9 × 헤어 → public/doll/th/hair-<id>-<색>.webp
//   내 얼굴 그림이 만들어지기 전까지 이걸 먼저 보여 줌 (색은 내 머리색) — server/tools/bake-cloth-thumbs.mjs 가 같이 구움
export const hairStandIn = (id, hair) => { const h = String(hair || '').toLowerCase(); return bakedHas(`hair:${id}|${h}`) ? `/doll/th/hair-${id}-${h.slice(1)}.webp` : null; };

// 파츠마다 자르는 칸 (관리자팀 12/22 "모두 같은 얼굴 전체라 코·입 차이가 안 보임" → 이름을 가려도 구별되게)
//   [x, y, w, h] 큰 그림 1024×1536 좌표 · k = 그릴 배율(작은 칸일수록 크게 그려야 안 흐림) · hair = 앞머리까지 그리기
const PART = {
  faceShape: { crop: [292, 385, 440, 380], k: 0.4, hair: false }, // 턱선·귀까지 넓게, 앞머리는 빼서 턱선이 보이게 (뒷머리만)
  eyes: { crop: [367, 422, 290, 180], k: 0.6, hair: true }, // 두 눈이 꽉 차게
  nose: { crop: [470, 512, 84, 84], k: 1, hair: false }, // 눈 안쪽 ~ 입 위 (콧대·코끝)
  lips: { crop: [467, 566, 90, 90], k: 1, hair: false }, // 코끝 ~ 턱
  hairStyle: { crop: [222, 250, 580, 700], k: 0.4, hair: true, top: true }, // 헤어스타일 (관리자팀 12/23): 정수리 ~ 어깨 아래 긴 머리 끝까지
};
// 51 새 아바타(test): 얼굴형 · 눈은 새 그림으로 (옛 그림은 새 얼굴형이 구분 안 됨, 관리자팀 12/24)
if (A51) { PART.faceShape = { crop: [400, 384, 224, 224], k: 0.8, n51: true }; PART.eyes = { crop: [402, 386, 220, 136], k: 0.8, n51: true }; }
// 51 헤어도 새 인형으로 (관리자팀 12/24 — 옛 인형 머리가 남고 정수리가 잘렸음) · 입은 상의 그대로
if (A51) PART.hairStyle = { crop: [247, 120, 530, 705], k: 0.4, n51: true, top: true }; // 12/24 칸 안 인형 키움: 11종 머리 위 끝 165(똥머리)·좌우 260~763(트윈) 안쪽 · 긴 머리 끝은 살짝 잘림
const OUT = 140; // 결과 그림 긴 변 (60px 버튼 × 2배 화면)
const CLOTH = ['top', 'bottom', 'shoes', 'acc', 'hand', 'legs', 'bag', 'belt', 'outer', 'head', 'neck', 'onepiece', 'socks'];
const LAYERS = ['hairBack', 'body', 'face', 'eyeWhite', 'eyes', 'eyeShape', 'nose', 'lips', 'hairFront'];
const NO_FRONT = LAYERS.filter((n) => n !== 'hairFront');

const done = new Map(); // key → dataURL
const waiting = new Map(); // key → [콜백]
const queue = [];
let running = false;

const baseKey = (o) => [o.skin, o.hair, o.hairStyle, o.faceShape, o.eyes, o.nose, o.lips, o.top?.id, o.top?.color, JSON.stringify(o.makeup || {})].join('|');
const keyOf = (base, part, id) => `${part}:${id}|${baseKey(base)}`;

// base: 얼굴 기준 outfit (옷은 빼고 씀) · part: faceShape|eyes|nose|lips · id · cb(url) — 이미 있으면 바로 url 돌려줌
export function faceThumb(base, part, id, cb) {
  const key = keyOf(base, part, id);
  if (done.has(key)) return done.get(key);
  if (waiting.has(key)) waiting.get(key).push(cb);
  else {
    waiting.set(key, [cb]);
    queue.push({ key, base, part, id });
    pump();
  }
  return null;
}

async function pump() {
  if (running) return;
  running = true;
  const cv = {}; // 배율별 그림판 (한 번 만들어 다시 씀)
  const out = document.createElement('canvas');
  while (queue.length) {
    const { key, base, part, id } = queue.shift();
    let url = '';
    try {
      const P = PART[part] || PART.faceShape, K = P.k, [x, y, w, h] = P.crop;
      const c = (cv[K] ||= Object.assign(document.createElement('canvas'), { width: Math.round(BIG.w * K), height: Math.round(BIG.h * K) }));
      const o = { ...base, [part]: id, expr: 'basic' };
      for (const k of CLOTH) if (!(P.top && k === 'top')) o[k] = null; // 헤어는 지금 입은 상의까지 (회색 속옷 대신)
      if (P.n51) await renderDoll(c, { ...o, top: P.top && o.top ? o.top : { id: 'tee', color: '#ffffff' } }, { size: 'big', expr: 'basic' });
      else await renderDoll(c, o, { size: 'big', expr: 'basic', only: P.top ? [...LAYERS, 'topSkin', 'top'] : P.hair ? LAYERS : NO_FRONT });
      const sc = OUT / Math.max(w, h);
      out.width = Math.round(w * sc);
      out.height = Math.round(h * sc);
      const g = out.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(c, x * K, y * K, w * K, h * K, 0, 0, out.width, out.height);
      url = out.toDataURL('image/webp', 0.85);
      done.set(key, url);
    } catch {}
    const cbs = waiting.get(key) || [];
    waiting.delete(key);
    for (const f of cbs) try { f(url); } catch {}
    await new Promise((r) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(r, { timeout: 120 }) : setTimeout(r, 16))); // 한 장마다 화면에 숨 돌릴 틈
  }
  running = false;
}
