// 🎎 큰 정면 그림 1024×1536 무대 — ?char=2d 일 때 꾸미기(옷장)·메이크업 화면 옆 빈 곳에 띄움 (기획 15번 2장)
// 패널(메이크업·옷장)은 그대로 쓰고, 3D 확대 대신 이 그림이 미리보기가 됨. 표정 버튼(기본·웃음·윙크)
import { renderDoll, BIG, CHAR2D } from './paperdoll.js';

let el = null, canvas = null, last = null, expr = null, dir = 'front', seq = 0, curMode = '', curModeShown = '', faceZoom = true;
// 💄 메이크업은 얼굴만 크게 (제작자 12/11 "화장할 때 얼굴만 확대해서 변화가 보이게") — 큰 그림 좌표의 머리 부분
const FACE_CROP = [272, 250, 480, 470];
// 🔍 꾸미는 곳에 맞춰 더 가까이 (제작자 12/13 "네일은 손가락만 크게처럼 꾸미는 대상에 맞게") — 화장 탭마다 [x, y, w, h], 얼굴 확대와 같은 비율(≈1.02)
//   눈 (412·612, 510) · 눈썹 ≈450 · 코 ≈546 · 입 ≈581 (큰 그림 좌표)
const EYES_CROP = [352, 350, 320, 313], LENS_CROP = [377, 380, 270, 264], LIPS_CROP = [392, 466, 240, 235], NOSE_CROP = [392, 424, 240, 235];
const FOCUS = {
  lens: LENS_CROP, liner: EYES_CROP, lashes: EYES_CROP, shadow: EYES_CROP, aegyo: EYES_CROP, glitter: EYES_CROP,
  brow: [352, 318, 320, 313], lip: LIPS_CROP, nose: NOSE_CROP, piercing: [232, 240, 560, 548],
};
let focus = 'face';
if (typeof window !== 'undefined') addEventListener('garu-mk-tab', (e) => {
  const f = FOCUS[e.detail] ? e.detail : 'face';
  if (f === focus) return;
  focus = f;
  if (curMode === 'makeup') draw();
});
if (CHAR2D && typeof document !== 'undefined') document.body.classList.add('char2d'); // 가방 창 자리 옮기기 (style.css)
function ensure() {
  if (el) return;
  el = document.createElement('div');
  el.id = 'doll-stage';
  el.className = 'hidden';
  el.innerHTML = `<canvas width="${BIG.w}" height="${BIG.h}"></canvas><div class="ds-expr"><button data-e="basic" class="on">🙂</button><button data-e="smile">😊</button><button data-e="wink">😉</button><button data-d="back" title="뒷모습">↻</button><button data-z="1" class="ds-zoom" title="확대 ↔ 전신">🔍</button></div>`;
  document.body.appendChild(el);
  canvas = el.querySelector('canvas');
  el.querySelector('.ds-expr').onclick = (e) => {
    if (e.target.closest('[data-z]')) {
      faceZoom = !faceZoom;
      return draw();
    }
    const d = e.target.closest('[data-d]');
    if (d) {
      dir = dir === 'front' ? 'back' : 'front'; // 👗 전신 미리보기: 정면 ↔ 뒷모습
      d.classList.toggle('on', dir === 'back');
      return draw();
    }
    const b = e.target.closest('[data-e]');
    if (!b) return;
    expr = b.dataset.e;
    el.querySelectorAll('[data-e]').forEach((x) => x.classList.toggle('on', x === b));
    draw();
  };
}
async function draw() {
  if (!last) return;
  const my = ++seq;
  const off = document.createElement('canvas');
  off.width = BIG.w;
  off.height = BIG.h;
  await renderDoll(off, last, { size: 'big', expr: expr || undefined, dir });
  if (my !== seq) return; // 더 새 요청이 있음
  const zoom = curMode === 'makeup' && faceZoom && dir === 'front';
  el.querySelector('.ds-zoom').classList.toggle('on', zoom);
  const [sx, sy, sw, sh] = zoom ? FOCUS[focus] || FACE_CROP : [0, 0, BIG.w, BIG.h];
  if (canvas.width !== sw || canvas.height !== sh) Object.assign(canvas, { width: sw, height: sh });
  const c = canvas.getContext('2d');
  c.clearRect(0, 0, sw, sh);
  c.drawImage(off, sx, sy, sw, sh, 0, 0, sw, sh);
}
// mode: 지금 게임 모드, outfit: game.outfit()
export function updateDollStage(mode, outfit) {
  if (!CHAR2D) return;
  ensure();
  // 큰 그림: 캐릭터 만들기(closet) · 메이크업 · 가방 창(옷 갈아입기)
  // tryon = 옷가게에서 사기 전에 입어 보기 (15번 전신 미리보기)
  const show = mode === 'makeup' || mode === 'closet' || mode === 'bag' || mode === 'tryon';
  el.classList.toggle('hidden', !show);
  el.classList.toggle('bag', mode === 'bag');
  el.classList.toggle('makeup', mode === 'makeup');
  if (mode === 'makeup' && curMode !== 'makeup') faceZoom = true; // 메이크업 열 때마다 얼굴부터
  curMode = mode;
  if (!show) return;
  last = outfit;
  // 처음엔 평소 표정 (가방은 늘 평소 표정 = 고른 걸 바로 보여 줌). 메이크업은 눈·렌즈가 보이게 눈 뜬 얼굴부터
  if (mode !== curModeShown || mode === 'bag') {
    expr = mode === 'makeup' ? 'basic' : null;
    const on = expr || outfit?.expr || 'basic';
    el.querySelectorAll('[data-e]').forEach((x) => x.classList.toggle('on', x.dataset.e === on));
  }
  curModeShown = mode;
  draw();
}
