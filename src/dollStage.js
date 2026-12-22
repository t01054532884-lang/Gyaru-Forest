// 🎎 큰 정면 그림 1024×1536 무대 — ?char=2d 일 때 꾸미기(옷장)·메이크업 화면 옆 빈 곳에 띄움 (기획 15번 2장)
// 패널(메이크업·옷장)은 그대로 쓰고, 3D 확대 대신 이 그림이 미리보기가 됨. 표정 버튼(기본·웃음·윙크)
import { renderDoll, BIG, CHAR2D, hasZoomHair, layersOf } from './paperdoll.js';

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
// 🙂 캐릭터 만들기·뷰티클리닉에서 얼굴형·눈·코·입을 고르는 동안 큰 인형을 얼굴로 확대 (기획 50 3장) — ui.js renderCloset 이 켬
let closetFace = false;
export function setClosetFace(on) {
  on = !!on;
  if (on === closetFace) return;
  closetFace = on;
  if (on) faceZoom = true;
  if (curMode === 'closet') draw();
}
let cropOverride = null; // 📸 ?shot=shop-lens: 덜 당긴 얼굴 (배율 3 캡처에서 계단 안 지게)
export const setStageCrop = (r) => ((cropOverride = r), curMode === 'makeup' && draw());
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
  el.innerHTML = `<canvas width="${BIG.w}" height="${BIG.h}"></canvas><div class="ds-expr"><button data-e="basic" class="on" title="기본"><img class="face-ic" src="/icons/face-basic.webp" alt="기본" draggable="false"></button><button data-e="smile" title="웃음"><img class="face-ic" src="/icons/face-smile.webp" alt="웃음" draggable="false"></button><button data-e="wink" title="윙크"><img class="face-ic" src="/icons/face-wink.webp" alt="윙크" draggable="false"></button><button data-d="back" class="ds-dir" title="앞·뒤 돌려 보기"><b>↻</b><span>뒷모습</span></button><button data-z="1" class="ds-zoom" title="확대 ↔ 전신"><img class="face-ic" src="/icons/ui-zoom.webp" alt="확대" draggable="false"></button></div>`;
  document.body.appendChild(el);
  canvas = el.querySelector('canvas');
  overlay = Object.assign(document.createElement('canvas'), { className: 'ds-draw' });
  overlay.style.cssText = 'position:absolute;display:none;pointer-events:auto;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;cursor:crosshair;z-index:2';
  el.appendChild(overlay);
  bindOverlay();
  el.querySelector('.ds-expr').onclick = (e) => {
    if (e.target.closest('[data-z]')) {
      faceZoom = !faceZoom;
      return draw();
    }
    const d = e.target.closest('[data-d]');
    if (d) {
      dir = dir === 'front' ? 'back' : 'front'; // 👗 전신 미리보기: 정면 ↔ 뒷모습
      setDirBtn();
      return draw();
    }
    const b = e.target.closest('[data-e]');
    if (!b) return;
    expr = b.dataset.e;
    el.querySelectorAll('[data-e]').forEach((x) => x.classList.toggle('on', x === b));
    draw();
  };
}
// ↻ 돌려 보기 버튼 (제작자 12/17: ↻만 있으면 '새로고침'처럼 보여서 눌렀더니 뒷모습) — 지금 누르면 무엇이 보이는지 글자로
function setDirBtn() {
  const d = el?.querySelector('[data-d]');
  if (!d) return;
  d.classList.toggle('on', dir === 'back');
  d.querySelector('span').textContent = dir === 'back' ? '앞모습 보기' : '뒷모습';
  d.title = dir === 'back' ? '다시 앞모습으로' : '뒷모습 돌려 보기';
}
async function draw() {
  if (!last) return;
  const my = ++seq;
  const zoom = (curMode === 'makeup' || (curMode === 'closet' && closetFace)) && faceZoom && dir === 'front';
  // 🔍 확대: 2배 캔버스에 직접 그림 (고해상도 앞머리 face_zoom 은 이때만) — 전엔 1배를 2배로 늘렸음
  const Z = zoom && hasZoomHair(last) ? 2 : 1;
  const off = document.createElement('canvas');
  off.width = BIG.w * Z;
  off.height = BIG.h * Z;
  const fade = zoom && drawCfg?.fadeHair;
  if (fade) {
    // 🖌️ 그리는 동안만 앞머리를 흐리게 (관리자팀 12/18: 게임 그림 순서는 그대로, 아이라인 꼬리가 앞머리에 가려서) — 앞머리 아래 · 앞머리(흐리게) · 앞머리 위 3번 그림
    const names = layersOf(last, { dir, expr: expr || undefined }).map((l) => l.name), k = names.indexOf('hairFront');
    if (k < 0) await renderDoll(off, last, { size: 'big', expr: expr || undefined, dir, zoom });
    else {
      await renderDoll(off, last, { size: 'big', expr: expr || undefined, dir, zoom, only: names.slice(0, k) });
      const part = (only) => { const c = document.createElement('canvas'); c.width = off.width; c.height = off.height; return renderDoll(c, last, { size: 'big', expr: expr || undefined, dir, zoom, only }).then(() => c); };
      const [hair, top] = await Promise.all([part(['hairFront']), names.length > k + 1 ? part(names.slice(k + 1)) : null]);
      const o = off.getContext('2d');
      o.globalAlpha = fade;
      o.drawImage(hair, 0, 0);
      o.globalAlpha = 1;
      if (top) o.drawImage(top, 0, 0);
    }
  } else await renderDoll(off, last, { size: 'big', expr: expr || undefined, dir, zoom });
  if (my !== seq) return; // 더 새 요청이 있음
  el.querySelector('.ds-zoom').classList.toggle('on', zoom);
  const czoom = zoom && curMode === 'closet';
  el.classList.toggle('czoom', czoom);
  const [sx, sy, sw, sh] = zoom ? (czoom ? closetCrop() : cropOverride || FOCUS[focus] || FACE_CROP) : [0, 0, BIG.w, BIG.h];
  // 🔍 확대는 2배 캔버스에 고품질로 늘려 그림 (브라우저가 작은 캔버스를 크게 늘리면 가장자리가 계단처럼 보임 — 관리자팀 12/14)
  const k = zoom ? 2 : 1, cw = sw * k, ch = sh * k;
  if (canvas.width !== cw || canvas.height !== ch) Object.assign(canvas, { width: cw, height: ch });
  const c = canvas.getContext('2d');
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.clearRect(0, 0, cw, ch);
  c.drawImage(off, sx * Z, sy * Z, sw * Z, sh * Z, 0, 0, cw, ch);
  shownCrop = [sx, sy, sw, sh];
  paintOverlay();
}

// 🙂 캐릭터 만들기·뷰티클리닉 얼굴 확대: 무대 칸 비율 그대로 잘라 화면 폭을 다 채움 (관리자팀 12/22 '양옆이 네모로 잘려 머리카락이 끊김')
//   얼굴 가운데(512, 478)를 중심으로 높이 470, 칸이 넓으면 옆으로 더 보여 줌 · 아래 가장자리는 CSS 로 부드럽게 사라짐
function closetCrop() {
  const r = el.getBoundingClientRect();
  const a = r.width > 0 && r.height > 0 ? r.width / r.height : 1;
  let h = 470, w = h * a;
  if (w > BIG.w) { w = BIG.w; h = w / a; }
  const cx = 512, cy = 478;
  return [Math.round(Math.min(Math.max(cx - w / 2, 0), BIG.w - w)), Math.round(Math.max(cy - h / 2, 0)), Math.round(w), Math.round(h)];
}

// ── 🖌️ 위쪽 얼굴 화면에 바로 그리기 (제작자 12/17 "토스 아이폰에서 그려지지 않음" → 패널 안 작은 그림 대신 여기서) ──
// cfg = { crop:[x,y,w,h] 큰 그림 좌표, rects(): [[x,y,w,h]…] 점선 칸, down(X,Y) → true 면 그리기 시작, move(X,Y), up() } · null = 끔
// 손가락은 touch 이벤트(passive:false + preventDefault)로 직접 받음 — iOS 사파리·토스 웹뷰에서 pointer 가 스크롤에 뺏기지 않게. 마우스만 pointer
let drawCfg = null, overlay = null, shownCrop = null, drawing = false;
export function setStageDraw(cfg) {
  ensure();
  const was = !!drawCfg;
  const cropChanged = !!(cfg && drawCfg && (String(cfg.crop) !== String(drawCfg.crop) || cfg.fadeHair !== drawCfg.fadeHair));
  drawCfg = cfg;
  el.classList.toggle('drawing', !!cfg);
  overlay.style.display = cfg ? 'block' : 'none';
  if (cfg) {
    cropOverride = cfg.crop;
    faceZoom = true;
    if (dir !== 'front' || expr !== 'basic') {
      dir = 'front';
      expr = 'basic';
      setDirBtn();
      el.querySelectorAll('[data-e]').forEach((x) => x.classList.toggle('on', x.dataset.e === 'basic'));
    }
    if (!was || cropChanged) draw();
    else paintOverlay();
    sparkle();
  } else if (was) {
    cropOverride = null;
    draw();
  }
}
// 큰 그림 좌표 → 덧칠 캔버스 픽셀 / 화면 점 → 큰 그림 좌표
// 캔버스는 object-fit: contain 이라 상자 안에 그림이 가운데로 줄어 들어감 → 실제 그림 자리
function picRect() {
  const b = canvas.getBoundingClientRect(), a = canvas.width / canvas.height;
  const w = Math.min(b.width, b.height * a), h = w / a;
  return { left: b.left + (b.width - w) / 2, top: b.top + (b.height - h) / 2, width: w, height: h };
}
function ovScale() {
  const r = picRect();
  return { r, k: (r.width / shownCrop[2]) * (window.devicePixelRatio || 1) };
}
function toDoll(cx, cy) {
  const r = picRect();
  return [shownCrop[0] + ((cx - r.left) / r.width) * shownCrop[2], shownCrop[1] + ((cy - r.top) / r.height) * shownCrop[3]];
}
function paintOverlay() {
  if (!overlay || !drawCfg || !shownCrop) return;
  const { r, k } = ovScale(), er = el.getBoundingClientRect();
  Object.assign(overlay.style, { left: r.left - er.left + 'px', top: r.top - er.top + 'px', width: r.width + 'px', height: r.height + 'px' });
  const W = Math.round(r.width * (window.devicePixelRatio || 1)), H = Math.round(r.height * (window.devicePixelRatio || 1));
  if (overlay.width !== W || overlay.height !== H) Object.assign(overlay, { width: W, height: H });
  const g = overlay.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, W, H);
  g.setTransform(k, 0, 0, k, -shownCrop[0] * k, -shownCrop[1] * k);
  // ✨ 칠할 곳 반짝 표시 (기획 48 4-2): 점선이 천천히 흐르고 밝기가 숨 쉬듯 바뀜 · 꼬리 시작점(dots)은 핫핑크 점이 반짝
  const t = performance.now() / 1000, pulse = 0.5 + 0.5 * Math.sin(t * 3.2);
  g.setLineDash([12 / k, 10 / k]);
  g.lineDashOffset = -(t * 30) / k;
  g.lineWidth = 3 / k;
  g.strokeStyle = `rgba(255,79,160,${0.45 + 0.4 * pulse})`;
  for (const q of drawCfg.rects?.() || []) g.strokeRect(...q);
  g.setLineDash([]);
  g.lineDashOffset = 0;
  for (const [x, y] of drawCfg.dots?.() || []) {
    g.fillStyle = `rgba(255,79,160,${0.25 + 0.25 * pulse})`;
    g.beginPath(); g.arc(x, y, (10 + 6 * pulse) / k, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ff2d8a'; g.strokeStyle = '#fff'; g.lineWidth = 2 / k;
    g.beginPath(); g.arc(x, y, 5 / k, 0, Math.PI * 2); g.fill(); g.stroke();
  }
  drawCfg.live?.(g, k); // 끄는 중인 꼬리 미리 보기 (makeupDraw)
}
// 반짝 돌리기: 그리기 화면이 켜져 있고 손가락을 안 대고 있을 때만 (그리는 중엔 손가락 선이 지워지지 않게)
let sparkleOn = false;
function sparkle() {
  if (sparkleOn) return;
  sparkleOn = true;
  let lastT = 0;
  const tick = (now) => {
    if (!drawCfg || !overlay || overlay.style.display === 'none') return void (sparkleOn = false);
    if (!drawing && now - lastT > 50) { lastT = now; paintOverlay(); }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
// 덧칠 캔버스 다시 그리기 (꼬리 끄는 중 미리 보기 갱신용)
export const stageRepaint = () => paintOverlay();
// 손가락 따라 바로 보이는 선 (큰 그림 좌표, 굵기도 큰 그림 px)
export function stageLive(a, b, w, color) {
  if (!overlay || !shownCrop) return;
  const { k } = ovScale(), g = overlay.getContext('2d');
  g.setTransform(k, 0, 0, k, -shownCrop[0] * k, -shownCrop[1] * k);
  g.lineCap = g.lineJoin = 'round';
  g.lineWidth = Math.max(1.5 / k, w);
  g.strokeStyle = color;
  g.beginPath();
  g.moveTo(...a);
  g.lineTo(...b);
  g.stroke();
}
function bindOverlay() {
  const start = (x, y) => (drawing = !!(drawCfg && shownCrop && drawCfg.down(...toDoll(x, y))));
  const go = (x, y) => drawing && drawCfg?.move(...toDoll(x, y));
  const end = () => {
    if (!drawing) return;
    drawing = false;
    drawCfg?.up();
  };
  const opt = { passive: false };
  overlay.addEventListener('touchstart', (e) => { e.preventDefault(); const t = e.changedTouches[0]; start(t.clientX, t.clientY); }, opt);
  overlay.addEventListener('touchmove', (e) => { e.preventDefault(); for (const t of e.changedTouches) go(t.clientX, t.clientY); }, opt);
  overlay.addEventListener('touchend', (e) => { e.preventDefault(); end(); }, opt);
  overlay.addEventListener('touchcancel', end, opt);
  // 마우스(PC)만 pointer — 손가락·펜은 위 touch 가 받음 (둘 다 받으면 두 번 그려짐)
  overlay.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; e.preventDefault(); overlay.setPointerCapture?.(e.pointerId); start(e.clientX, e.clientY); });
  overlay.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') go(e.clientX, e.clientY); });
  overlay.addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') end(); });
  overlay.addEventListener('pointercancel', (e) => { if (e.pointerType === 'mouse') end(); });
  addEventListener('resize', () => paintOverlay());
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
  if (show && mode !== curMode) {
    dir = 'front'; // 메이크업·옷장을 열 때는 늘 앞모습부터 (12/17)
    setDirBtn();
  }
  curMode = mode;
  if (!show || mode !== 'makeup') { if (drawCfg) { drawCfg = null; overlay.style.display = 'none'; el.classList.remove('drawing'); cropOverride = null; } }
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
