// 🎎 2D 종이인형 렌더러 (기획 docs/plan/15-2D캐릭터-시안.md 1·2장) — 시험용 뼈대
// - 10단 레이어를 아래→위로 겹침: 1 뒷머리 · 2 몸(피부) · 3 하의 · 4 상의 · 5 신발 · 6~7 얼굴(눈·화장) · 8 앞머리 · 9 머리 장식 · 10 손 소품
// - 부품 1개 = 3장: line(선) · mask(회색 색칠 영역 — 흰색 = 그 색 그대로, 회색 = 그늘) · fixed(고정 색)
//   게임이 mask 에만 색을 곱해 입히고(multiply) 선·고정 색은 그대로 → 색마다 다시 그리지 않음
// - 큰 그림 1024×1536, 기준점 (512,1480). 작은 그림 256×256, 기준점 (128,240) = 큰 그림 좌표를 1/6 로 그림
// - ⚠️ 지금 부품은 전부 임시 도형(SVG 자리표시). 실제 그림(참고 시트 → SVG)이 오면 PARTS 의 함수만 파일 불러오기로 바꾸면 됨
// - 저장값은 그대로: look(skin·hair·hairStyle) · wear(top·bottom·shoes·acc) · makeup(v2). 서버 변경 없음
import { drawFace, FW, FH } from './face.js';

export const BIG = { w: 1024, h: 1536, foot: [512, 1480] };
export const SMALL = { w: 256, h: 256, foot: [128, 240] };
export const EYES = { L: [412, 560], R: [612, 560] };
// 2D 켜기: 주소에 ?char=2d (3D 코드는 그대로 남김 — 시험 실패면 3D)
export const CHAR2D = typeof location !== 'undefined' && new URLSearchParams(location.search).get('char') === '2d';

// 시험용 추가 부품 (상점 판매 X, 가격표 없음): 나나 세트·장식
export const DOLL_EXTRA = {
  crop: { kind: 'top', name: '크롭탑' },
  shorts: { kind: 'bottom', name: '반바지' },
  legwarmer: { kind: 'shoes', name: '털 레그워머' },
  ribbon_brown: { kind: 'acc', name: '갈색 리본', color: '#8a5533' },
  bear_bag: { kind: 'hand', name: '곰인형 가방' },
};

// ── SVG 조각 도우미 (큰 그림 좌표) ──
const LINE = '#3a2a33';
const svg = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="${BIG.w}" height="${BIG.h}" viewBox="0 0 ${BIG.w} ${BIG.h}">${inner}</svg>`;
const fill = (d, c = '#ffffff') => `<path d="${d}" fill="${c}"/>`;
const stroke = (d, w = 10) => `<path d="${d}" fill="none" stroke="${LINE}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
const ell = (cx, cy, rx, ry, c = '#ffffff') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${c}"/>`;
const ellL = (cx, cy, rx, ry, w = 10) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${LINE}" stroke-width="${w}"/>`;
const SHADE = '#c9c9c9'; // mask 그늘

// 걷기: 다리 앞뒤 (작은 그림만). 왼발 앞 = 왼다리 위로·바깥, 오른다리 뒤
const legOff = (frame) => (frame === 'walkL' ? [[-6, -16], [6, 10]] : frame === 'walkR' ? [[-6, 10], [6, -16]] : [[0, 0], [0, 0]]);
const legPath = (x0, x1, y0, y1, [dx, dy]) => `M${x0 + dx} ${y0} L${x1 + dx} ${y0} L${x1 + dx} ${y1 + dy} L${x0 + dx} ${y1 + dy} Z`;

// ── 부품 (임시 도형) ── 돌려주는 것: { line, mask, fixed } (svg 문자열, 없으면 null)
const PARTS = {
  // 1·8 머리: 뒷머리 / 앞머리
  hairBack(style, { dir }) {
    const shapes = {
      long: ell(512, 640, 380, 640),
      bob: ell(512, 500, 372, 380),
      twin: ell(512, 430, 345, 345) + ell(150, 720, 120, 360) + ell(874, 720, 120, 360),
      bun: ell(512, 440, 345, 345) + ell(512, 120, 120, 110),
    }[style] || ell(512, 640, 380, 640);
    const lines = {
      long: ellL(512, 640, 380, 640),
      bob: ellL(512, 500, 372, 380),
      twin: ellL(150, 720, 120, 360) + ellL(874, 720, 120, 360) + ellL(512, 430, 345, 345),
      bun: ellL(512, 120, 120, 110) + ellL(512, 440, 345, 345),
    }[style] || '';
    const shade = dir === 'back' ? '' : `<path d="M300 700 Q512 900 724 700" fill="none" stroke="${SHADE}" stroke-width="40"/>`;
    return { mask: svg(shapes + shade), line: svg(lines), fixed: null };
  },
  hairFront(style) {
    // 앞머리: 이마 위 지그재그 (눈 y560 위까지)
    const bang = 'M190 470 Q200 150 512 110 Q824 150 834 470 L800 380 L740 450 L680 360 L610 440 L540 350 L470 440 L400 360 L330 450 L270 380 L220 470 Z';
    const side = style === 'bob' ? 'M180 450 Q150 700 230 820 L270 760 Q230 600 250 460 Z M844 450 Q874 700 794 820 L754 760 Q794 600 774 460 Z' : 'M180 450 Q160 650 200 760 L250 720 Q225 580 245 460 Z M844 450 Q864 650 824 760 L774 720 Q799 580 779 460 Z';
    return { mask: svg(fill(bang) + fill(side) + `<path d="M330 200 Q512 140 690 200" fill="none" stroke="#ffffff" stroke-width="30" opacity="0.6"/>`), line: svg(stroke(bang, 9) + stroke(side, 8)), fixed: null };
  },
  // 2 몸·피부 (얼굴 바탕 포함)
  body(_, { dir, frame }) {
    const [l, r] = legOff(frame);
    const torso = 'M415 790 Q512 770 609 790 L620 1000 Q512 1030 404 1000 Z';
    const arms = 'M415 800 Q360 900 352 1070 L392 1075 Q402 930 440 840 Z M609 800 Q664 900 672 1070 L632 1075 Q622 930 584 840 Z';
    const legs = legPath(442, 500, 1060, 1462, l) + ' ' + legPath(524, 582, 1060, 1462, r);
    const head = ell(512, 435, 320, 325);
    const neck = 'M470 730 L554 730 L554 800 L470 800 Z';
    const shade = dir === 'front' ? ell(512, 790, 70, 18, SHADE) : '';
    return {
      mask: svg(fill(legs) + fill(arms) + fill(neck) + fill(torso) + head + shade),
      line: svg(stroke(legs, 8) + stroke(arms, 8) + ellL(512, 435, 320, 325, 9)),
      fixed: null,
    };
  },
  // 3 하의
  bottom(id) {
    const shapes = {
      skirt: 'M410 990 L614 990 L680 1190 L344 1190 Z',
      pleats: 'M410 990 L614 990 L690 1170 L334 1170 Z',
      tutu: 'M400 990 L624 990 L740 1150 Q512 1200 284 1150 Z',
      shorts: 'M404 990 L620 990 L630 1140 L520 1140 L512 1060 L504 1140 L394 1140 Z',
    };
    const d = shapes[id] || shapes.skirt;
    const pleatLines = id === 'pleats' ? stroke('M450 1000 L420 1165 M512 1000 L512 1168 M574 1000 L604 1165', 5) : '';
    return { mask: svg(fill(d) + `<path d="M420 1000 L604 1000" stroke="${SHADE}" stroke-width="24"/>`), line: svg(stroke(d, 9) + pleatLines), fixed: null };
  },
  // 4 상의
  top(id) {
    const crop = id === 'crop';
    const body = crop ? 'M400 790 Q512 770 624 790 L630 930 Q512 950 394 930 Z' : 'M400 790 Q512 770 624 790 L634 1010 Q512 1035 390 1010 Z';
    const sleeves = 'M405 795 L340 900 L388 925 L440 850 Z M619 795 L684 900 L636 925 L584 850 Z';
    const deco = {
      heart_tee: `<path d="M512 930 C450 880 470 840 512 870 C554 840 574 880 512 930 Z" fill="#ff4fa0"/>`,
      jersey: `<path d="M400 900 L624 900" stroke="#ffffff" stroke-width="22"/><path d="M400 940 L624 940" stroke="#ffffff" stroke-width="10"/>`,
    }[id] || '';
    return { mask: svg(fill(body) + fill(sleeves)), line: svg(stroke(body, 9) + stroke(sleeves, 8)), fixed: deco ? svg(deco) : null };
  },
  // 5 신발 · 레그워머
  shoes(id, { frame }) {
    const [l, r] = legOff(frame);
    if (id === 'legwarmer') {
      // 털 레그워머 (발목~무릎) + 작은 신발
      const tube = (x0, x1, o) => `M${x0 - 10 + o[0]} 1250 L${x1 + 10 + o[0]} 1250 L${x1 + 14 + o[0]} ${1425 + o[1]} L${x0 - 14 + o[0]} ${1425 + o[1]} Z`;
      const fuzz = (x0, o) => Array.from({ length: 6 }, (_, k) => `<circle cx="${x0 + k * 14 + o[0]}" cy="${1250 + (k % 2) * 8}" r="12" fill="${SHADE}"/>`).join('');
      const shoe = (cx, o) => ell(cx + o[0], 1460 + o[1], 46, 20, '#5a3a2a'); // 밑바닥 = 기준선 1480
      return { mask: svg(fill(tube(442, 500, l)) + fill(tube(524, 582, r)) + fuzz(436, l) + fuzz(518, r)), line: svg(stroke(tube(442, 500, l), 7) + stroke(tube(524, 582, r), 7)), fixed: svg(shoe(470, l) + shoe(554, r)) };
    }
    const tall = id === 'platform';
    const boot = (x0, x1, o) => `M${x0 - 6 + o[0]} 1300 L${x1 + 6 + o[0]} 1300 L${x1 + 20 + o[0]} ${1476 + o[1]} L${x0 - 20 + o[0]} ${1476 + o[1]} Z`; // 선 굵기 8 → 바깥 끝이 기준선 1480
    const sole = (x0, x1, o) => (tall ? `<path d="M${x0 - 24 + o[0]} ${1440 + o[1]} L${x1 + 24 + o[0]} ${1440 + o[1]} L${x1 + 24 + o[0]} ${1480 + o[1]} L${x0 - 24 + o[0]} ${1480 + o[1]} Z" fill="#2b2230"/>` : '');
    return { mask: svg(fill(boot(442, 500, l)) + fill(boot(524, 582, r))), line: svg(stroke(boot(442, 500, l), 8) + stroke(boot(524, 582, r), 8)), fixed: tall ? svg(sole(442, 500, l) + sole(524, 582, r)) : null };
  },
  // 9 머리 장식
  acc(id) {
    if (id === 'ribbon' || id === 'ribbon_brown') {
      const bow = 'M700 170 L600 110 L610 230 Z M700 170 L800 110 L790 230 Z';
      return { mask: svg(fill(bow) + ell(700, 170, 34, 30)), line: svg(stroke(bow, 8) + ellL(700, 170, 34, 30, 7)), fixed: null };
    }
    if (id === 'tiara' || id === 'ruby_tiara') {
      const t = 'M380 190 L420 110 L460 175 L512 80 L564 175 L604 110 L644 190 Z';
      return { mask: svg(fill(t)), line: svg(stroke(t, 7)), fixed: svg(`<circle cx="512" cy="140" r="18" fill="${id === 'ruby_tiara' ? '#ff2d55' : '#8fe8ff'}"/>`) };
    }
    if (id === 'sunglasses') return { mask: svg(ell(440, 190, 70, 40) + ell(584, 190, 70, 40) + fill('M500 185 L524 185 L524 195 L500 195 Z')), line: svg(ellL(440, 190, 70, 40, 7) + ellL(584, 190, 70, 40, 7)), fixed: null };
    // 그 밖 장식(하트핀·꽃왕관·원석 소품): 머리 오른쪽 작은 하트
    return { mask: svg(`<path d="M720 220 C680 180 690 150 720 170 C750 150 760 180 720 220 Z" fill="#ffffff"/>`), line: svg(stroke('M720 220 C680 180 690 150 720 170 C750 150 760 180 720 220 Z', 6)), fixed: null };
  },
  // 10 손 소품
  hand(id) {
    if (id !== 'bear_bag') return null;
    return {
      mask: null,
      line: svg(ellL(690, 1080, 70, 80, 7) + ellL(690, 990, 52, 48, 7) + stroke('M640 960 Q690 900 740 960', 6)),
      fixed: svg(ell(690, 1080, 70, 80, '#c98a5e') + ell(690, 990, 52, 48, '#c98a5e') + ell(652, 952, 18, 18, '#c98a5e') + ell(728, 952, 18, 18, '#c98a5e') + ell(672, 985, 6, 7, '#2b2230') + ell(708, 985, 6, 7, '#2b2230') + ell(690, 1008, 14, 10, '#ffe3ef')),
    };
  },
};

// ── 이미지 캐시 (SVG 문자열 → Image) ──
const imgCache = new Map();
function loadSvg(str) {
  if (!str) return Promise.resolve(null);
  let p = imgCache.get(str);
  if (!p) {
    p = new Promise((res) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => res(null);
      im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(str);
    });
    imgCache.set(str, p);
  }
  return p;
}

// 회색 mask 에 색 곱하기 → 작업 캔버스
let work = null;
function tint(mask, color, W, H) {
  work ||= document.createElement('canvas');
  if (work.width !== W || work.height !== H) {
    work.width = W;
    work.height = H;
  }
  const c = work.getContext('2d');
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, W, H);
  c.drawImage(mask, 0, 0, W, H);
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = color;
  c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'destination-in';
  c.drawImage(mask, 0, 0, W, H);
  c.globalCompositeOperation = 'source-over';
  return work;
}

// 겉모습 → 레이어 목록 (아래 → 위). dir 'back' 이면 얼굴 없음, 뒷머리가 맨 위 쪽
export function layersOf(outfit, { dir = 'front', frame = 'stand' } = {}) {
  const o = outfit || {};
  const hs = o.hairStyle || 'long';
  const opt = { dir, frame };
  const top = o.top || { id: 'tee', color: '#ffffff' }, bottom = o.bottom || { id: 'skirt', color: '#ffffff' }, shoes = o.shoes || { id: 'boots', color: '#ffffff' };
  const L = [];
  if (dir === 'front') L.push({ n: 1, name: 'hairBack', part: PARTS.hairBack(hs, opt), color: o.hair });
  L.push({ n: 2, name: 'body', part: PARTS.body(null, opt), color: o.skin || '#f6c7a8' });
  L.push({ n: 3, name: 'bottom', part: PARTS.bottom(bottom.id, opt), color: bottom.color || '#ffffff' });
  L.push({ n: 4, name: 'top', part: PARTS.top(top.id, opt), color: top.color || '#ffffff' });
  L.push({ n: 5, name: 'shoes', part: PARTS.shoes(shoes.id, opt), color: shoes.color || '#ffffff' });
  if (dir === 'front') {
    L.push({ n: 6, name: 'face' }); // 6 눈 바탕 + 7 화장 = 메이크업 v2 drawFace 그대로
    L.push({ n: 8, name: 'hairFront', part: PARTS.hairFront(hs, opt), color: o.hair });
  } else L.push({ n: 1, name: 'hairBack', part: PARTS.hairBack(hs, opt), color: o.hair });
  if (o.acc?.id) L.push({ n: 9, name: 'acc', part: PARTS.acc(o.acc.id, opt), color: o.acc.color || DOLL_EXTRA[o.acc.id]?.color || '#ff4fa0' });
  if (o.hand?.id) {
    const p = PARTS.hand(o.hand.id, opt);
    if (p) L.push({ n: 10, name: 'hand', part: p, color: '#ffffff' });
  }
  return L;
}

// 얼굴(메이크업 v2) 캔버스 → 템플릿 눈 위치에 맞춤. 큰 그림은 2배(1024) 얼굴, 작은 그림은 512 얼굴(작은 얼굴 보정)
const faceCanvases = {};
function faceCanvas(makeup, big, expr) {
  const k = big ? 'big' : 'small';
  const c = (faceCanvases[k] ||= document.createElement('canvas'));
  c.width = FW * (big ? 2 : 1);
  c.height = FH * (big ? 2 : 1);
  drawFace(c, makeup);
  if (expr === 'wink' || expr === 'smile') {
    // 표정 자리표시: 웃음 = 두 눈 ^^, 윙크 = 오른눈만 ^
    const x = c.getContext('2d');
    const s = c.width / FW;
    x.setTransform(s, 0, 0, s, 0, 0);
    for (const cx of expr === 'wink' ? [370] : [142, 370]) {
      x.clearRect(cx - 52, 160, 104, 120);
      x.strokeStyle = LINE;
      x.lineWidth = 9;
      x.lineCap = 'round';
      x.beginPath();
      x.arc(cx, 240, 40, Math.PI * 1.15, Math.PI * 1.85);
      x.stroke();
    }
    x.setTransform(1, 0, 0, 1, 0, 0);
  }
  return c;
}
// 얼굴 캔버스(512×448 좌표) → 템플릿: 눈 (142,220)·(370,220) → (412,560)·(612,560)
const FACE_S = (EYES.R[0] - EYES.L[0]) / (370 - 142);
const FACE_X = EYES.L[0] - 142 * FACE_S, FACE_Y = EYES.L[1] - 220 * FACE_S;

// canvas 에 그리기. size 'big'(1024×1536) | 'small'(256×256). 레이어 이미지는 처음 한 번 불러옴(비동기)
export async function renderDoll(canvas, outfit, { size = 'big', dir = 'front', frame = 'stand', expr = 'basic', only = null } = {}) {
  const big = size === 'big';
  const W = canvas.width, H = canvas.height;
  // 큰 그림 좌표 → 이 캔버스 (작은 그림 = 1/6, 기준점 (512,1480) → (128,240))
  const s = big ? W / BIG.w : W / SMALL.w / 6;
  const ox = big ? 0 : SMALL.foot[0] * (W / SMALL.w) - BIG.foot[0] * s;
  const oy = big ? 0 : SMALL.foot[1] * (W / SMALL.w) - BIG.foot[1] * s;
  const layers = layersOf(outfit, { dir, frame }).filter((l) => !only || only.includes(l.name));
  const imgs = await Promise.all(layers.map(async (l) => (l.part ? { mask: await loadSvg(l.part.mask), line: await loadSvg(l.part.line), fixed: await loadSvg(l.part.fixed) } : null)));
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const TW = Math.round(BIG.w * s), TH = Math.round(BIG.h * s);
  layers.forEach((l, i) => {
    if (l.name === 'face') {
      const fc = faceCanvas(outfit?.makeup, big, expr);
      ctx.drawImage(fc, ox + FACE_X * s, oy + FACE_Y * s, FW * FACE_S * s, FH * FACE_S * s);
      return;
    }
    const im = imgs[i];
    if (!im) return;
    if (im.mask) ctx.drawImage(tint(im.mask, l.color || '#ffffff', TW, TH), ox, oy);
    if (im.fixed) ctx.drawImage(im.fixed, ox, oy, TW, TH);
    if (im.line) ctx.drawImage(im.line, ox, oy, TW, TH);
  });
  return canvas;
}

// 작은 걷는 캐릭터 6장 (앞·뒤 × 서기·왼발·오른발) — 좌우는 앞 그림 뒤집기
export const SMALL_FRAMES = ['stand', 'walkL', 'walkR'];
export async function renderSmallSet(outfit) {
  const out = {};
  for (const dir of ['front', 'back']) {
    for (const frame of SMALL_FRAMES) {
      const c = document.createElement('canvas');
      c.width = c.height = SMALL.w;
      await renderDoll(c, outfit, { size: 'small', dir, frame });
      out[`${dir}:${frame}`] = c;
    }
  }
  return out;
}
