// 🙂 얼굴 고르기 그림 버튼 (기획 50번 3장 · 관리자팀 12/22 "글자 알약 버튼만 줄줄이, 무엇이 바뀌는지 모름")
// 캐릭터 만들기 · 뷰티클리닉의 얼굴형 · 눈 · 코 · 입 버튼에 '내 피부색·머리·화장이 들어간 작은 얼굴 그림'
// - 360px 폰에서 버벅이지 않게: 한 장씩 차례로 그리고(사이사이 쉼), 한 번 만든 그림은 Map 에 두고 다시 씀
// - 다른 파츠는 '저장된 내 얼굴'(state.look) 기준 → 고르는 중에 다른 칸을 바꿔도 이미 만든 그림은 그대로 씀
import { renderDoll, BIG } from './paperdoll.js';

const K = 0.4; // 큰 그림 1024×1536 의 0.4배로 그림 (얼굴 칸만 잘라 140px)
const CROP = [362, 398, 300, 300]; // 큰 그림 좌표: 앞머리 아래 ~ 턱 (60px 버튼에서 코·입 차이가 보이게) (눈 510 · 코 546 · 입 581)
const OUT = 140;
const CLOTH = ['top', 'bottom', 'shoes', 'acc', 'hand', 'legs', 'bag', 'belt', 'outer', 'head', 'neck', 'onepiece', 'socks'];
const LAYERS = ['hairBack', 'body', 'face', 'eyeWhite', 'eyes', 'eyeShape', 'nose', 'lips', 'hairFront'];

const done = new Map(); // key → dataURL
const waiting = new Map(); // key → [콜백]
const queue = [];
let running = false;

const baseKey = (o) => [o.skin, o.hair, o.hairStyle, o.faceShape, o.eyes, o.nose, o.lips, JSON.stringify(o.makeup || {})].join('|');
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
  const c = document.createElement('canvas');
  c.width = Math.round(BIG.w * K);
  c.height = Math.round(BIG.h * K);
  const out = document.createElement('canvas');
  out.width = out.height = OUT;
  while (queue.length) {
    const { key, base, part, id } = queue.shift();
    let url = '';
    try {
      const o = { ...base, [part]: id, expr: 'basic' };
      for (const k of CLOTH) o[k] = null;
      await renderDoll(c, o, { size: 'big', expr: 'basic', only: LAYERS });
      const g = out.getContext('2d');
      g.clearRect(0, 0, OUT, OUT);
      g.imageSmoothingQuality = 'high';
      g.drawImage(c, CROP[0] * K, CROP[1] * K, CROP[2] * K, CROP[3] * K, 0, 0, OUT, OUT);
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
