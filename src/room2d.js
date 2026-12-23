// 🏠 2D 쿼터뷰 방 시험 (?room2d=1) — 기획 15번 7장 '방 시험'
// - 바닥 마름모 8×8칸 + 뒷벽·왼벽(가로 8칸 × 세로 4칸 걸기 칸). 바탕 그림은 public/room2d/room.json 이 있으면 그 그림, 없으면 코드로 그린 임시 방
// - 소품: public/room2d/props.json (관리자팀이 그림 자르며 만듦) + 그림 오기 전 임시 코드 그림 소품
//   props.json 한 줄: { id, name, kind: 'floor'|'wall'|'top'|'rug'|'small', size:[w,d] (벽은 [가로 칸, 세로 칸]),
//                       img: '/room2d/props/<id>.png', anchor:[px,py]?, scale?, surface? }
//   · floor·rug: anchor = 그림에서 '자리 마름모 맨 앞 꼭짓점'이 오는 픽셀 (없으면 [가로 × d/(w+d), 세로 맨 아래])
//                그림 폭 = 자리 마름모 폭 (w+d)×64px × scale
//   · wall: 그림 가운데 = 걸기 칸 가운데, 폭 = 가로 칸 × 64px × scale (벽 기울기에 맞춰 비스듬히)
//   · top·small: anchor = 바닥(또는 가구 윗면)에 닿는 픽셀 (없으면 아래 가운데), 폭 = 70px × scale
//   · surface: 가구 윗면 높이(px) — 있으면 그 가구 위에 top 소품을 올릴 수 있음 (책상·침대·선반·협탁)
// - 겹침 순서(15번 7-6): 앞일수록 나중, 같은 칸이면 바닥 → 러그 → 가구 → 위 소품 → 바닥 소품
// - 좌우 뒤집기(회전 대신) · 되돌리기 · 저장 = 지금 방 배치 JSON 모양 { floor, wallpaper, items[] } 그대로 localStorage
//   가구·러그·바닥 소품 {uid,id,kind:'furniture',x,z,rot,flip} · 위 소품 {uid,id,kind:'prop',on,slot,dx,dz} · 벽 {uid,id,kind:'wall',wall,u,v,flip}
// - 2D 나나(paperdoll)가 방 안에 서 있고 바닥을 누르면 그 칸으로 걸어감 (가구는 돌아감)
import { renderDoll, BIG } from './paperdoll.js';
import { A51_TOP_GAIN, A51_HEAD_Y, A51_HIP_Y } from './avatar51Flag.js'; // 51 새 인형 이름표·눕기 값 (3팀 59d219d)
import { DEFAULT_MAKEUP } from './face.js';
import { ROOM_ITEMS, ART2CODE } from './roomItems.js';
import { cssPinch } from './pinchZoom.js'; // 두 손가락 확대·축소 (기획 47번 · 1팀)

let N = 8; // 바닥 칸 수 — 방 넓히기(기획 25 5-2)로 8 → 10 → 12 (applySize). 벽 높이 ROWS 는 그대로
const ROWS = 4;
const KEY = 'garu-room2d-v1';
let VW = 1280, VH = 900; // 바탕 그림이 있으면 그 크기 (room.json size)
// 화면 좌표 (기본값 — room.json 으로 바꿀 수 있음)
let G = { origin: [640, 300], tile: [128, 64], rowH: 60 };
const TW = () => G.tile[0], TH = () => G.tile[1];
const iso = (x, z) => [G.origin[0] + (x - z) * TW() / 2, G.origin[1] + (x + z) * TH() / 2];
const toCell = (sx, sy) => {
  const dx = (sx - G.origin[0]) / (TW() / 2), dy = (sy - G.origin[1]) / (TH() / 2);
  return [(dy + dx) / 2, (dy - dx) / 2];
};
// 벽 위 점: back = x 축(오른쪽 위 벽), left = z 축(왼쪽 위 벽)
const wallPt = (wall, u, v) => {
  const [x, y] = wall === 'back' ? iso(u, 0) : iso(0, u);
  return [x, y - v * G.rowH];
};

// ── 임시 코드 그림 소품 (그림이 오면 props.json 이 같은 자리를 채움) ──
// draw(ctx, w, d): (0,0) = 자리 마름모 맨 앞 꼭짓점. 왼쪽 꼭짓점 L, 오른쪽 R, 뒤 B
const P = {
  pink: '#ff9ec4', hot: '#ff4fa0', cream: '#fff6ea', white: '#ffffff', brown: '#8a5533', tan: '#c98b5e', dark: '#3a2a33',
  wood: '#5a3b30', gold: '#f3c96b', lilac: '#c9a0ff', black: '#2b2230', mint: '#bfe8d0',
};
function corners(w, d) {
  const hw = TW() / 2, hh = TH() / 2;
  return { F: [0, 0], L: [-w * hw, -w * hh], R: [d * hw, -d * hh], B: [(d - w) * hw, -(w + d) * hh] };
}
function poly(ctx, pts, fill, stroke = P.dark, lw = 3) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}
const up = ([x, y], h) => [x, y - h];
// 상자 (윗면·왼면·오른면). 오프셋 o = 자리 안에서 [x칸, z칸] 만큼 안쪽, 크기 w×d
function box(ctx, w, d, h, top, left, right, { lift = 0 } = {}) {
  const c = corners(w, d);
  const L = up(c.L, lift), R = up(c.R, lift), F = up(c.F, lift), B = up(c.B, lift);
  poly(ctx, [L, F, up(F, h), up(L, h)], left);
  poly(ctx, [F, R, up(R, h), up(F, h)], right);
  poly(ctx, [up(L, h), up(F, h), up(R, h), up(B, h)], top);
  return { L, R, F, B };
}
const shade = (hex, k) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
};
function heart(ctx, x, y, s, fill, stroke = P.dark) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.3, y + s * 0.1, x - s * 0.7, y - s * 0.9, x, y - s * 0.3);
  ctx.bezierCurveTo(x + s * 0.7, y - s * 0.9, x + s * 1.3, y + s * 0.1, x, y + s * 0.9);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
}
// 마스코트: 보보(태닝 곰) · 젤리(하트 젤리)
function bobo(ctx, x, y, s) {
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = P.dark;
  for (const ex of [-0.62, 0.62]) {
    ctx.beginPath();
    ctx.arc(x + ex * s, y - 0.7 * s, 0.32 * s, 0, Math.PI * 2);
    ctx.fillStyle = P.tan;
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(x, y, s, 0, Math.PI * 2);
  ctx.fillStyle = P.tan;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(x, y + 0.3 * s, 0.42 * s, 0.3 * s, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#f3d2b5';
  ctx.fill();
  ctx.fillStyle = P.dark;
  for (const ex of [-0.38, 0.38]) {
    ctx.beginPath();
    ctx.arc(x + ex * s, y - 0.12 * s, 0.1 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(x, y + 0.2 * s, 0.09 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,111,165,0.55)';
  for (const ex of [-0.62, 0.62]) {
    ctx.beginPath();
    ctx.arc(x + ex * s, y + 0.18 * s, 0.14 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}
function jelly(ctx, x, y, s) {
  heart(ctx, x, y, s, 'rgba(255,111,181,0.85)');
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(x - 0.45 * s, y - 0.25 * s, 0.16 * s, 0.24 * s, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = P.dark;
  for (const ex of [-0.28, 0.28]) {
    ctx.beginPath();
    ctx.arc(x + ex * s, y + 0.1 * s, 0.08 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = P.dark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y + 0.22 * s, 0.12 * s, 0.2, Math.PI - 0.2);
  ctx.stroke();
}
function leopard(ctx, pts, base) {
  ctx.save();
  poly(ctx, pts, base);
  ctx.clip();
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  let seed = 7;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 60; i++) {
    const x = Math.min(...xs) + rnd() * (Math.max(...xs) - Math.min(...xs)), y = Math.min(...ys) + rnd() * (Math.max(...ys) - Math.min(...ys));
    ctx.fillStyle = '#7a4a2a';
    ctx.beginPath();
    ctx.ellipse(x, y, 7, 5, rnd() * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e9b36a';
    ctx.beginPath();
    ctx.ellipse(x, y, 3.5, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
function stripesIn(ctx, pts, a, b, step, ang) {
  ctx.save();
  poly(ctx, pts, a);
  ctx.clip();
  ctx.strokeStyle = b;
  ctx.lineWidth = step / 2;
  for (let i = -800; i < 800; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, -400);
    ctx.lineTo(i + Math.tan(ang) * 800, 400);
    ctx.stroke();
  }
  ctx.restore();
  poly(ctx, pts, null);
}

const TEMP = [
  { id: 'FUR_Bed_Heart_A', name: '하트 쿠션 침대', kind: 'floor', size: [2, 3], surface: 46, draw(ctx, w, d) {
    // 자리 안 점 (x칸 i, z칸 j) — 머리 쪽 = z 0 (뒷벽 쪽, 짧은 변)
    const at = (i, j, h = 0) => [((i - w) - (j - d)) * TW() / 2, ((i - w) + (j - d)) * TH() / 2 - h];
    box(ctx, w, d, 30, P.cream, shade(P.cream, 0.85), shade(P.cream, 0.75));
    box(ctx, w, d, 16, P.white, shade(P.white, 0.9), shade(P.white, 0.8), { lift: 30 });
    // 머리판 (z 0 쪽 짧은 변)
    poly(ctx, [at(0, 0, 0), at(w, 0, 0), at(w, 0, 110), at(0, 0, 110)], P.pink);
    const hc = at(w / 2, 0, 80);
    heart(ctx, hc[0], hc[1], 16, P.hot);
    // 호피 담요 (발 쪽 2/3)
    leopard(ctx, [at(0, d * 0.38, 47), at(w, d * 0.38, 47), at(w, d, 47), at(0, d, 47)], '#d79a52');
    poly(ctx, [at(0, d, 47), at(w, d, 47), at(w, d, 32), at(0, d, 32)], '#b87a3a');
    // 하트 쿠션 2개
    for (const [ci, sz, col] of [[0.55, 17, P.pink], [1.4, 15, P.hot]]) {
      const p = at(ci, 0.45, 60);
      heart(ctx, p[0], p[1], sz, col);
    }
  } },
  { id: 'FUR_Vanity_Hollywood_A', name: '조명 화장대', kind: 'floor', size: [2, 1], surface: 62, draw(ctx, w, d) {
    const c = box(ctx, w, d, 62, P.white, shade(P.pink, 0.95), shade(P.pink, 0.8));
    // 거울 판 (뒤 모서리 위)
    const B = up(c.B, 62), L = up(c.R, 62); // 거울 = 뒤쪽 긴 변(z 0 쪽, 뒷벽 방향)
    const mid = [(B[0] + L[0]) / 2, (B[1] + L[1]) / 2];
    ctx.save();
    ctx.translate(mid[0], mid[1] - 70);
    ctx.transform(1, 0.5, 0, 1, 0, 0);
    ctx.fillStyle = P.white;
    ctx.strokeStyle = P.dark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-58, -60, 116, 120, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d6ecff';
    ctx.beginPath();
    ctx.roundRect(-44, -46, 88, 92, 8);
    ctx.fill();
    ctx.fillStyle = '#fff6b0';
    for (let i = 0; i < 5; i++) for (const sx of [-51, 51]) {
      ctx.beginPath();
      ctx.arc(sx, -48 + i * 24, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  } },
  { id: 'FUR_Desk_Pink_A', name: '하트 책상', kind: 'floor', size: [2, 1], surface: 60, draw(ctx, w, d) {
    const c = corners(w, d);
    for (const p of [c.L, c.F, c.R]) poly(ctx, [[p[0] - 3, p[1]], [p[0] + 3, p[1]], [p[0] + 3, p[1] - 48], [p[0] - 3, p[1] - 48]], P.white);
    box(ctx, w, d, 12, P.pink, shade(P.pink, 0.85), shade(P.pink, 0.72), { lift: 48 });
    heart(ctx, (c.L[0] + c.F[0]) / 2, (c.L[1] + c.F[1]) / 2 - 54, 7, P.hot);
  } },
  { id: 'FUR_Nightstand_A', name: '하트 협탁', kind: 'floor', size: [1, 1], surface: 50, draw(ctx, w, d) {
    const c = box(ctx, w, d, 50, P.cream, shade(P.cream, 0.88), shade(P.cream, 0.76));
    heart(ctx, (c.L[0] + c.F[0]) / 2, (c.L[1] + c.F[1]) / 2 - 25, 8, P.pink);
  } },
  { id: 'FUR_Shelf_Arch_A', name: '아치 선반', kind: 'floor', size: [1, 1], surface: 130, draw(ctx, w, d) {
    const c = box(ctx, w, d, 130, P.white, shade(P.white, 0.9), shade(P.white, 0.8));
    for (const h of [40, 85]) poly(ctx, [up(c.L, h), up(c.F, h), up(c.R, h)], null, P.pink, 4);
  } },
  { id: 'FUR_Mirror_Full_A', name: '전신 거울', kind: 'floor', size: [1, 1], draw(ctx) {
    ctx.save();
    ctx.translate(0, -TH() / 2);
    ctx.fillStyle = P.gold;
    ctx.strokeStyle = P.dark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, -95, 40, 95, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e6f3ff';
    ctx.beginPath();
    ctx.ellipse(0, -95, 31, 85, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.ellipse(-12, -130, 6, 26, 0.2, 0, Math.PI * 2);
    ctx.fill();
    heart(ctx, 0, -195, 10, P.hot);
    ctx.restore();
  } },
  { id: 'FUR_Rack_Clothes_A', name: '옷 행거', kind: 'floor', size: [2, 1], draw(ctx, w, d) {
    const c = corners(w, d);
    const a = [(c.L[0] + c.F[0]) / 2 - 20, (c.L[1] + c.F[1]) / 2 - 10], b = [(c.R[0] + c.B[0]) / 2 + 20, (c.R[1] + c.B[1]) / 2 - 10];
    a[0] = c.L[0] + 22; a[1] = c.L[1] + 6; b[0] = c.F[0] - 10; b[1] = c.F[1] - 22;
    ctx.strokeStyle = P.gold;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]); ctx.lineTo(a[0], a[1] - 150); ctx.lineTo(b[0], b[1] - 150); ctx.lineTo(b[0], b[1]);
    ctx.stroke();
    const cols = [P.pink, P.black, '#d79a52', P.white, P.hot, P.lilac];
    cols.forEach((col, i) => {
      const t = (i + 0.7) / (cols.length + 0.4);
      const x = a[0] + (b[0] - a[0]) * t, y = a[1] - 150 + (b[1] - a[1]) * t;
      poly(ctx, [[x - 14, y + 8], [x + 14, y + 8], [x + 18, y + 78], [x - 18, y + 78]], col);
      if (col === '#d79a52') leopard(ctx, [[x - 14, y + 8], [x + 14, y + 8], [x + 18, y + 78], [x - 18, y + 78]], col);
    });
  } },
  { id: 'RUG_Zebra_A', name: '지브라 러그', kind: 'rug', size: [3, 2], draw(ctx, w, d) {
    const c = corners(w, d);
    stripesIn(ctx, [c.F, c.L, c.B, c.R], P.white, P.black, 26, 0.5);
  } },
  { id: 'FUR_Rug_Pink_A', name: '핑크 퍼 러그', kind: 'rug', size: [2, 2], draw(ctx, w, d) {
    const c = corners(w, d);
    const cx = (c.L[0] + c.R[0]) / 2, cy = (c.F[1] + c.B[1]) / 2;
    ctx.fillStyle = P.pink;
    ctx.strokeStyle = P.dark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, cy, (w + d) * TW() / 4 - 6, (w + d) * TH() / 4 - 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    heart(ctx, cx, cy, 20, P.hot, null);
  } },
  { id: 'WALL_Neon_Heart_A', name: '하트 네온', kind: 'wall', size: [2, 2], drawWall(ctx, w, h) {
    ctx.shadowColor = P.hot;
    ctx.shadowBlur = 18;
    ctx.strokeStyle = '#ff7fd0';
    ctx.lineWidth = 6;
    ctx.beginPath();
    const s = Math.min(w, h) * 0.32;
    ctx.moveTo(0, s * 0.9);
    ctx.bezierCurveTo(-s * 1.3, s * 0.1, -s * 0.7, -s * 0.9, 0, -s * 0.3);
    ctx.bezierCurveTo(s * 0.7, -s * 0.9, s * 1.3, s * 0.1, 0, s * 0.9);
    ctx.stroke();
    ctx.shadowBlur = 0;
  } },
  { id: 'WALL_StringLights_A', name: '줄전구', kind: 'wall', size: [4, 1], drawWall(ctx, w, h) {
    ctx.strokeStyle = P.dark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-w / 2, -h / 4);
    ctx.quadraticCurveTo(0, h / 3, w / 2, -h / 4);
    ctx.stroke();
    for (let i = 0; i <= 8; i++) {
      const t = i / 8, x = -w / 2 + w * t, y = -h / 4 + (h / 3 + h / 4) * 2 * t * (1 - t) * 2 * 0.5;
      ctx.fillStyle = ['#fff6b0', '#ffb3d9', '#bfe8ff'][i % 3];
      ctx.shadowColor = '#fff6b0';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(x, y + 7, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  } },
  ...[['WALL_Poster_Bobo_A', '보보 포스터', '#ffe3ef', (ctx, w, h) => bobo(ctx, 0, 4, Math.min(w, h) * 0.26)],
    ['WALL_Poster_Jelly_A', '젤리 포스터', '#e9f6ff', (ctx, w, h) => jelly(ctx, 0, 0, Math.min(w, h) * 0.28)],
    ['WALL_Poster_Leopard_A', '호피 하트 포스터', '#d79a52', (ctx, w, h) => heart(ctx, 0, 0, Math.min(w, h) * 0.26, P.hot)]].map(([id, name, bg, art]) => ({
    id, name, kind: 'wall', size: [1, 2], drawWall(ctx, w, h) {
      const pts = [[-w / 2 + 4, -h / 2 + 4], [w / 2 - 4, -h / 2 + 4], [w / 2 - 4, h / 2 - 4], [-w / 2 + 4, h / 2 - 4]];
      if (bg === '#d79a52') leopard(ctx, pts, bg);
      else poly(ctx, pts, bg);
      poly(ctx, pts, null, P.white, 4);
      art(ctx, w, h);
    },
  })),
  { id: 'TOP_Lamp_A', name: '하트 스탠드', kind: 'top', draw(ctx) {
    ctx.strokeStyle = P.gold;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -34);
    ctx.stroke();
    poly(ctx, [[-16, 0], [16, 0], [12, -5], [-12, -5]], P.gold);
    poly(ctx, [[-20, -30], [20, -30], [12, -56], [-12, -56]], P.pink);
  } },
  { id: 'TOP_Perfume_A', name: '향수', kind: 'top', draw(ctx) {
    poly(ctx, [[-11, 0], [11, 0], [11, -24], [-11, -24]], 'rgba(255,158,196,0.85)');
    poly(ctx, [[-5, -24], [5, -24], [5, -32], [-5, -32]], P.gold);
    heart(ctx, 0, -12, 5, P.white, null);
  } },
  { id: 'TOP_MakeupBox_A', name: '메이크업 박스', kind: 'top', draw(ctx) {
    poly(ctx, [[-22, 0], [22, 0], [22, -20], [-22, -20]], P.black);
    poly(ctx, [[-22, -20], [22, -20], [18, -28], [-18, -28]], P.hot);
    heart(ctx, 0, -10, 5, P.pink, null);
  } },
  { id: 'TOP_Jelly_A', name: '젤리 인형(작은)', kind: 'top', draw(ctx) { jelly(ctx, 0, -18, 16); } },
  { id: 'SMALL_Bobo_Big_A', name: '보보 큰 인형', kind: 'small', draw(ctx) {
    ctx.fillStyle = P.tan;
    ctx.strokeStyle = P.dark;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, -18, 24, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    bobo(ctx, 0, -52, 22);
  } },
  { id: 'SMALL_Cushion_Heart_A', name: '하트 방석', kind: 'small', draw(ctx) { heart(ctx, 0, -14, 22, P.hot); } },
  { id: 'SMALL_ShopBags_A', name: '쇼핑백', kind: 'small', draw(ctx) {
    poly(ctx, [[-26, 0], [-2, 0], [-4, -40], [-24, -40]], P.pink);
    poly(ctx, [[0, 2], [24, 2], [22, -32], [2, -32]], P.black);
    heart(ctx, -13, -20, 6, P.white, null);
  } },
];

// ── 상태 ──
const S = {
  defs: new Map(), items: [], uid: 1, undo: [],
  sel: null, placing: null, hover: null, drag: null,
  bg: null, wallBlock: new Set(), real: false, nana: { x: 4.5, z: 5.5, path: [], img: null, k: 1, face: 1, t: 0 }, people: [],
  // mode: 'edit'(꾸미기) | 'view'(구경 — 게임 안 내 방·남의 방) | 'off'. standalone = ?room2d=1 시험 화면
  mode: 'off', standalone: false, opts: {}, embed: null, dirty: false, dolls: new Map(), seen: new Map(),
};
// 카탈로그(roomItems.js)의 2D 필드로 정의를 먼저 만듦 — 그림이 오기 전에도 칸·종류는 앎 (저장 변환·충돌에 씀)
for (const [code, it] of Object.entries(ROOM_ITEMS)) {
  if (!it.art) continue;
  S.defs.set(code, { id: code, art: it.art, name: it.name, kind: it.kind2d, size: it.size2d, surfaceK: it.surfaceK, scale: it.scale, shear: it.shear, overDecor: it.overDecor, tap: it.tap, sit: it.sit, seats: it.seats, fx: it.fx, tapFx: it.tapFx, light: it.light, store: it.store }); // seats·fx·tapFx·light = 2팀 propFx.js (store 는 1팀 표시)
}
const def = (it) => S.defs.get(it.id);
// ↻ 4방향 (12/13 승인 기획 3장): rot 0 앞 · 1 앞 뒤집기 · 2 뒷모습 · 3 뒷모습 뒤집기 (저장 rot = 뒤집기 1 + 뒷모습 2)
// 뒷모습 = props.json 의 back 그림(관리자팀이 <그림>_back 을 넣으면) · 모양이 대칭인 가구는 앞 그림 그대로
const SYM = new Set(['FUR_Table_Cloud_A', 'FUR_Plant_Monstera_A', 'FUR_Table_Cake_A', 'FUR_Arch_Flower_A', 'FUR_Beanbag_Fur_A', 'FUR_Neon_Stool_Fur_A', 'FUR_BG_Stool_Velvet_A', 'FUR_WX_Ottoman_Fur_A', 'RUG_Zebra_A', 'RUG_Fur_A']); // 12/16: 둥근 러그 2종도 4방향 (관리자팀 E) // 12/15: 둥근 퍼 빈백·퍼 스툴 3종도 앞뒤가 같아 그림 없이 4방향
export const canBack = (code) => {
  const D = S.defs.get(code);
  return !!D && D.kind !== 'wall' && D.kind !== 'top' && (SYM.has(code) || !!D.backImg);
};
// 🪧 글자 있는 벽 소품은 ↔ 뒤집기 막음 — 뒤집으면 글자가 거울처럼 거꾸로 (12/16 관리자팀 C)
const NO_FLIP = new Set(['WALL_Neon_Merry_A', 'WALL_Poster_Magazine_A', 'WALL_Neon_MerryGyaru_A']);
// 🛏️ 침대는 '위에 올리기' 대상이 아님 (12/16 관리자팀 A — 소품이 머리판에 떠 보임). 예전에 침대 위에 둔 소품은 불러올 때만 그대로 둠 (LEGACY)
const isBed = (h) => /Bed/.test(h.id);
const canHost = (h) => h?.kind === 'furniture' && !!(def(h)?.surface || def(h)?.surfaceK) && !isBed(h);
const FOOT_MID = new Set(['xmas_tree_big']); // 그림 밑동이 자리 마름모 가운데에 오는 가구 (나무처럼 둥근 것)
const GREW = new Set(['FUR_XmasTree_Big_A']); // 칸 수가 커진 물건 (예전 저장 자리 옮겨 주기)
let LEGACY = false; // toRoom2D 로 저장된 방을 불러오는 동안만 true — 새 규칙(침대 위·막힌 벽 칸)으로 예전 물건이 사라지지 않게
// 위 소품(top)을 윗면 있는 가구가 없어 바닥에 둔 것 (kind: 'furniture') = 바닥 소품처럼 다룸
const kindOf = (it) => {
  const k = def(it)?.kind;
  return k === 'top' && it.kind === 'furniture' ? 'small' : k;
};
// 뒤집으면 가로·세로 칸이 바뀜 (쿼터뷰 좌우 거울 = x·z 축 맞바꿈)
const dims = (it) => {
  const [w, d] = def(it)?.size || [1, 1];
  return it.flip ? [d, w] : [w, d];
};
const snapshot = () => JSON.stringify(S.items);
function pushUndo() {
  S.undo.push(snapshot());
  if (S.undo.length > 40) S.undo.shift();
}
// 서버 저장 모양 (승인된 v:2): 가구·러그·바닥 소품 {x,z,rot,flip} · 위 소품 {on,dx,dz,slot} · 벽 {wall,u,v,flip}
function cleanItem(it, list = S.items) {
  if (it.kind === 'prop') {
    const h = list.find((o) => o.uid === it.on);
    const w = h ? dims(h)[0] : 1;
    return { uid: it.uid, id: it.id, kind: 'prop', on: it.on, dx: it.dx, dz: it.dz, slot: it.dz * w + it.dx, flip: !!it.flip }; // flip: 12/15 위 소품도 ↔ (서버는 id 만 셈)
  }
  if (it.kind === 'wall') return { uid: it.uid, id: it.id, kind: 'wall', wall: it.wall, u: it.u, v: it.v, flip: !!it.flip };
  return { uid: it.uid, id: it.id, kind: 'furniture', x: it.x, z: it.z, rot: (it.flip ? 1 : 0) + (it.back ? 2 : 0), flip: !!it.flip };
}
export function toLayout(items = S.items) {
  items = items.filter((it) => !it.trial && !items.find((h) => h.trial && h.uid === it.on)); // ✨ 체험 중인 물건은 저장 안 함
  return { v: 2, floor: 'FLR_Tile_Pink', wallpaper: 'WP_Pink_Plain', items: items.map((it) => cleanItem(it, items)) };
}
// 어떤 배치든 → 2D v:2 (3D 배치는 한 번 변환: 그림 있는 code 만 같은 자리, rot 1·3 = 뒤집기, 위 소품은 가구 위 빈칸)
// 돌려줌 { layout, dropped } — dropped = 2D 로 못 옮긴 물건 수 (보유 수는 그대로, 소품함에 남음)
export function toRoom2D(layout) {
  const src = Array.isArray(layout?.items) ? layout.items : [];
  const is2 = layout?.v === 2;
  const out = [], uids = new Set();
  const int = (n) => Number.isInteger(n);
  const ok = (it) => it && int(it.uid) && !uids.has(it.uid) && S.defs.has(it.id) && ROOM_ITEMS[it.id]?.art;
  const push = (c) => {
    if (!valid(c, out)) {
      // 🎄 칸이 커진 물건(큰 트리 1×1 → 2×2, 12/16): 저장 자리에서 겹치거나 벽을 넘으면 왼쪽·뒤로 한 칸씩 밀어 봄 → 그래도 안 되면 그 자리 그대로 (안 사라지게)
      if (c.kind !== 'furniture' || !GREW.has(c.id)) return;
      const alt = [[-1, 0], [0, -1], [-1, -1]].map(([a, b]) => ({ ...c, x: c.x + a, z: c.z + b })).find((t) => valid(t, out));
      if (alt) c = alt;
    }
    out.push(c);
    uids.add(c.uid);
  };
  LEGACY = true; // 예전 규칙으로 둔 것(침대 위 소품·새로 막힌 벽 칸)은 그대로 불러옴
  try {
  const grewLast = [...src].sort((p, q) => GREW.has(p?.id) - GREW.has(q?.id)); // 커진 물건은 맨 나중 → 다른 가구는 제자리, 커진 쪽이 비켜 감
  for (const it of grewLast) if (ok(it) && it.kind === 'furniture' && int(it.x) && int(it.z)) push({ uid: it.uid, id: it.id, kind: 'furniture', x: it.x, z: it.z, flip: is2 ? !!it.flip : (it.rot | 0) % 2 === 1, back: is2 && (it.rot | 0) >= 2 && canBack(it.id) });
  for (const it of src) {
    if (!ok(it) || it.kind !== 'prop') continue;
    const h = out.find((o) => o.uid === it.on);
    if (!h) continue;
    if (is2 && int(it.dx) && int(it.dz)) push({ uid: it.uid, id: it.id, kind: 'prop', on: it.on, dx: it.dx, dz: it.dz, flip: !!it.flip });
    else {
      const [w, d] = dims(h);
      for (let j = 0, done = false; j < d && !done; j++) for (let i = 0; i < w && !done; i++) {
        const c = { uid: it.uid, id: it.id, kind: 'prop', on: it.on, dx: i, dz: j };
        if (valid(c, out)) (push(c), (done = true));
      }
    }
  }
  for (const it of src) if (ok(it) && it.kind === 'wall' && (it.wall === 'back' || it.wall === 'left') && int(it.u) && int(it.v)) push({ uid: it.uid, id: it.id, kind: 'wall', wall: it.wall, u: it.u, v: it.v, flip: !!it.flip && !NO_FLIP.has(it.id) });
  } finally {
    LEGACY = false;
  }
  const counted = src.filter((it) => it && it.kind !== undefined).length;
  return { layout: toLayout(out), dropped: Math.max(0, counted - out.length) };
}
// 걷기 막는 칸 (가구·바닥 소품, 러그 빼고) — 게임의 충돌에 씀
export function blockedCells(layout) {
  const items = layout?.items || [];
  const out = [];
  for (const o of items) {
    if (o.kind !== 'furniture' || !S.defs.has(o.id) || layerOf(kindOf(o)) === 'rug') continue;
    // 🪑 앉는 가구의 자리 칸(seatCellsOf)은 충돌에서 뺌 → 그 칸에 들어가 앉을 수 있음 (2팀 propFx.js). 길찾기(blocked)는 그대로 돌아감
    const seats = new Set(seatCellsOf(o).map((c) => c.join(',')));
    out.push(...cellsOf(o).filter((c) => !seats.has(c.join(','))));
  }
  return out;
}
function save() {
  S.dirty = true;
  if (!S.standalone) return;
  localStorage.setItem(KEY + '-v2', JSON.stringify(toLayout()));
  setMsg('저장됨 (이 브라우저)');
}
function load() {
  try {
    const l = JSON.parse(localStorage.getItem(KEY + '-v2') || 'null');
    if (l?.items) {
      S.items = l.items.filter((it) => S.defs.has(it.id));
      S.uid = Math.max(0, ...S.items.map((i) => i.uid)) + 1;
      return true;
    }
  } catch {}
  return false;
}
// 참고 방 예시 배치 (관리자팀 그림 소품) — 처음 열 때·'처음 방으로'
function starterArt(add) {
  const F = (id, x, z, flip = false) => add({ id, kind: 'furniture', x, z, flip, rot: flip ? 1 : 0 });
  const W = (id, wall, u, v) => add({ id, kind: 'wall', wall, u, v });
  const T = (id, host, dx = 0, dz = 0) => host && add({ id, kind: 'prop', on: host.uid, dx, dz, slot: dz * 4 + dx });
  F('rug_zebra', 3, 3);
  F('rug_heart', 1, 6);
  F('rug_fur', 5, 5);
  F('bed_heart', 0, 0);
  const ns = F('nightstand', 3, 0);
  const van = F('vanity_hollywood', 0, 5, true);
  F('mirror_full', 0, 4);
  F('rack_clothes', 7, 2, true);
  F('plant_monstera', 7, 0);
  F('beanbag', 5, 5);
  const cake = F('side_table_cake', 6, 5);
  F('shelf_cube', 0, 7);
  W('neon_heart', 'back', 0, 2);
  W('poster_bobo', 'back', 2, 2);
  W('lamp_pendant', 'back', 3, 2);
  W('frame_leopard', 'back', 7, 1);
  W('neon_star', 'back', 5, 3);
  W('fairy_lights', 'left', 1, 3);
  W('poster_jelly', 'left', 7, 1);
  T('lamp_heart', ns);
  T('perfume_tray', van, 0, 0);
  T('palette', van, 0, 1);
  T('laptop', cake);
  add({ id: 'bag_shopping', kind: 'furniture', x: 4, z: 1 });
  add({ id: 'heels', kind: 'furniture', x: 6, z: 7 });
  add({ id: 'cushion_heart', kind: 'furniture', x: 3, z: 4 });
  add({ id: 'bag_leopard', kind: 'furniture', x: 7, z: 4 });
  S.nana.x = 4.5;
  S.nana.z = 6.5;
}
function starter() {
  const add = (o) => {
    o.id = ART2CODE[o.id] || o.id;
    if (!S.defs.has(o.id)) return null;
    const it = { uid: S.uid++, rot: o.flip ? 1 : 0, flip: false, ...o };
    S.items.push(it);
    return it;
  };
  if (S.real) {
    starterArt(add);
    S.items = S.items.filter((it) => valid(it) || (console.warn('예시 배치 겹침', it.id), false));
    return;
  }
  add({ id: 'FUR_Bed_Heart_A', kind: 'furniture', x: 0, z: 0 });
  add({ id: 'FUR_Nightstand_A', kind: 'furniture', x: 2, z: 0 });
  add({ id: 'FUR_Vanity_Hollywood_A', kind: 'furniture', x: 3, z: 0 });
  add({ id: 'FUR_Mirror_Full_A', kind: 'furniture', x: 6, z: 0 });
  add({ id: 'FUR_Rack_Clothes_A', kind: 'furniture', x: 7, z: 2, flip: true, rot: 1 });
  add({ id: 'RUG_Zebra_A', kind: 'furniture', x: 3, z: 3 });
  add({ id: 'FUR_Rug_Pink_A', kind: 'furniture', x: 1, z: 5 });
  add({ id: 'SMALL_Bobo_Big_A', kind: 'furniture', x: 2, z: 2 });
  add({ id: 'WALL_Neon_Heart_A', kind: 'wall', wall: 'back', u: 3, v: 2 });
  add({ id: 'WALL_StringLights_A', kind: 'wall', wall: 'left', u: 1, v: 3 });
  add({ id: 'WALL_Poster_Bobo_A', kind: 'wall', wall: 'back', u: 1, v: 1 });
  add({ id: 'WALL_Poster_Jelly_A', kind: 'wall', wall: 'left', u: 5, v: 1 });
  add({ id: 'WALL_Poster_Leopard_A', kind: 'wall', wall: 'back', u: 6, v: 2 });
  const van = S.items.find((i) => i.id === 'FUR_Vanity_Hollywood_A');
  add({ id: 'TOP_Perfume_A', kind: 'prop', on: van.uid, dx: 0, dz: 0, slot: 0 });
  add({ id: 'TOP_MakeupBox_A', kind: 'prop', on: van.uid, dx: 1, dz: 0, slot: 1 });
  const ns = S.items.find((i) => i.id === 'FUR_Nightstand_A');
  add({ id: 'TOP_Lamp_A', kind: 'prop', on: ns.uid, dx: 0, dz: 0, slot: 0 });
}

// ── 칸 검사 ──
const cellsOf = (it) => {
  const [w, d] = dims(it), out = [];
  for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) out.push([it.x + i, it.z + j]);
  return out;
};
// 🪑 앉는 자리 칸: 앞쪽(화면 아래, x+z 가 큰 칸)부터 seats 개 — 침대 첫 칸(벽 쪽 구석)은 다가갈 수 없어서 (2팀 propFx·충돌 공통)
function seatCellsOf(o) {
  const D = def(o);
  if (!D?.sit) return [];
  return cellsOf(o)
    .sort((a, b) => b[0] + b[1] - (a[0] + a[1]) || a[0] - b[0])
    .slice(0, Math.max(1, D.seats || 1));
}
const layerOf = (k) => (k === 'rug' ? 'rug' : k === 'small' ? 'small' : 'floor');
function valid(it, list = S.items) {
  const k = kindOf(it);
  if (!k) return false;
  if (k === 'wall') {
    const [w, h] = def(it).size;
    if (it.u < 0 || it.v < 0 || it.u + w > N || it.v + h > ROWS) return false;
    if (!def(it).overDecor && !LEGACY) for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) if (S.wallBlock.has(`${it.wall}:${it.u + i}:${it.v + j}`)) return false;
    return !list.some((o) => o !== it && o.uid !== it.uid && kindOf(o) === 'wall' && o.wall === it.wall && o.u < it.u + w && it.u < o.u + def(o).size[0] && o.v < it.v + h && it.v < o.v + def(o).size[1]);
  }
  if (k === 'top') {
    const host = list.find((o) => o.uid === it.on);
    if (!host || !(def(host)?.surface || def(host)?.surfaceK) || (isBed(host) && !LEGACY)) return false;
    const [w, d] = dims(host);
    if (it.dx < 0 || it.dz < 0 || it.dx >= w || it.dz >= d) return false;
    return !list.some((o) => o.uid !== it.uid && kindOf(o) === 'top' && o.on === it.on && o.dx === it.dx && o.dz === it.dz);
  }
  const cs = cellsOf(it);
  if (cs.some(([x, z]) => x < 0 || z < 0 || x >= N || z >= N)) return false;
  const me = layerOf(k);
  const set = new Set(cs.map((c) => c.join(',')));
  return !list.some((o) => {
    if (o.uid === it.uid || o.kind !== 'furniture') return false;
    const ol = layerOf(kindOf(o));
    // 러그끼리만 안 겹침 / 가구끼리 안 겹침 / 바닥 소품은 가구·소품 칸에 못 놓음
    const clash = me === 'rug' ? ol === 'rug' : me === 'floor' ? ol === 'floor' || ol === 'small' : ol === 'floor' || ol === 'small';
    return clash && cellsOf(o).some((c) => set.has(c.join(',')));
  });
}
const blocked = () => {
  const b = new Set();
  for (const o of S.items) if (o.kind === 'furniture' && layerOf(kindOf(o)) !== 'rug') for (const c of cellsOf(o)) b.add(c.join(','));
  return b;
};

// ── 그리기 ──
let cv, ctx, panel, msgEl, raf;
// 🚫 위 소품을 윗면 빈칸 밖(침대 이불·바닥 등)에 올리려 할 때: 아래 안내 + 방 화면 가운데에 잠깐 (12/15 제작자)
function noSpot() {
  const t = '설치 구역이 아니에요 — 소품은 가구 윗면의 빈 칸에만 올릴 수 있어요';
  setMsg(t);
  const st = cv?.parentElement;
  if (!st) return;
  st.querySelector('.r2-nospot')?.remove();
  const el = document.createElement('div');
  el.className = 'r2-nospot';
  el.textContent = '설치 구역이 아니에요';
  st.appendChild(el);
  setTimeout(() => el.remove(), 1600);
}
function setMsg(t) {
  if (msgEl) msgEl.textContent = t;
}
function drawRoomBase() {
  if (S.bg?.img) {
    ctx.drawImage(S.bg.img, 0, 0, VW, VH);
    return;
  }
  // 임시 방: 핑크 스트라이프 벽지 2면 + 어두운 나무 바닥
  const wallQuad = (wall) => [wallPt(wall, 0, 0), wallPt(wall, N, 0), wallPt(wall, N, ROWS), wallPt(wall, 0, ROWS)];
  for (const wall of ['left', 'back']) {
    const q = wallQuad(wall);
    ctx.save();
    poly(ctx, q, wall === 'back' ? '#ffd6e8' : '#ffc6de', null);
    ctx.clip();
    ctx.strokeStyle = wall === 'back' ? '#ffb3d1' : '#ffa8cb';
    ctx.lineWidth = 14;
    for (let u = 0; u <= N; u += 0.5) {
      const a = wallPt(wall, u, 0), b = wallPt(wall, u, ROWS);
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
    }
    ctx.restore();
    // 걸레받이 · 윗선
    poly(ctx, [wallPt(wall, 0, 0), wallPt(wall, N, 0), wallPt(wall, N, 0.18), wallPt(wall, 0, 0.18)], '#fff6ea', '#3a2a33', 2);
    poly(ctx, q, null, '#3a2a33', 3);
  }
  // 바닥 칸
  for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) {
    poly(ctx, [iso(x, z), iso(x + 1, z), iso(x + 1, z + 1), iso(x, z + 1)], (x + z) % 2 ? '#4a332c' : '#563b33', 'rgba(0,0,0,0.25)', 1);
  }
  poly(ctx, [iso(0, 0), iso(N, 0), iso(N, N), iso(0, N)], null, '#2b1d19', 3);
  // 바닥 앞 두께
  poly(ctx, [iso(0, N), iso(N, N), up(iso(N, N), -18), up(iso(0, N), -18)], '#3a2620', '#2b1d19', 2);
  poly(ctx, [iso(N, 0), iso(N, N), up(iso(N, N), -18), up(iso(N, 0), -18)], '#2f1f1a', '#2b1d19', 2);
}
function gridOverlay() {
  ctx.save();
  ctx.globalAlpha = 0.5;
  for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) poly(ctx, [iso(x, z), iso(x + 1, z), iso(x + 1, z + 1), iso(x, z + 1)], null, '#ffffff', 1);
  for (const wall of ['back', 'left']) for (let u = 0; u < N; u++) for (let v = 0; v < ROWS; v++) poly(ctx, [wallPt(wall, u, v), wallPt(wall, u + 1, v), wallPt(wall, u + 1, v + 1), wallPt(wall, u, v + 1)], null, '#ffffff', 1);
  ctx.restore();
}
// 가구 윗면 높이(px): 코드 그림 = surface, 실제 그림 = 그려진 높이 × surfaceK
const BOXY = new Set(['nightstand', 'shelf_cube', 'desk_pink', 'bookshelf_plant', 'table_cloud', 'bookshelf_cube', 'fridge_retro', 'kotatsu', 'neon_table_acrylic', 'bg_table_lacquer']);
function surfaceOf(h) {
  const D = def(h);
  if (!D) return 0;
  if (D.img && D.surfaceK) {
    const [w0, d0] = D.size;
    const ph = ((w0 + d0) * TW() / 2) * (D.scale || 1) * (D.img.height / D.img.width);
    // 📦 윗면이 그림 맨 위인 가구(협탁·책상·선반·테이블): 윗면 높이 = 그림 높이 − 바닥 마름모 높이 (12/15 '조명이 떠 보임' — 전엔 surfaceK 가 커서 위 소품이 떴음)
    //  등판·거울이 윗면보다 높은 가구(침대·화장대)는 surfaceK 그대로
    if (BOXY.has(D.art)) return Math.max(0, ph - (w0 + d0) * TH() / 2);
    return ph * D.surfaceK;
  }
  return D.surface || 0;
}
// 🪑 위 소품 자리 = 가구 '그림' 기준 (12/17 둘러보기: 하트 책상 그림이 자리보다 작고 앞쪽에 있어 스탠드가 책상 옆 바닥에 떠 보였음)
// 자리 마름모 상자를 그려진 그림 상자에 맞춰 줄여 옮김 (코드 그림 가구는 그대로)
function hostVis(h) {
  const D = def(h), s = surfaceOf(h);
  if (!D?.img) return { s };
  const [w, d] = dims(h), [w0, d0] = D.size, k = D.scale || 1;
  const [fx, fy] = iso(h.x + w, h.z + d); // 자리 맨 앞 꼭짓점 = 그림 기준점
  const pw = ((w0 + d0) * TW() / 2) * k, an0 = (pw * d0) / (w0 + d0);
  return { s, k, fy, left: h.flip ? fx - (pw - an0) : fx - an0, footLeft: iso(h.x, h.z + d)[0] };
}
function topPt(h, dx, dz) {
  const [cx, cy] = iso(h.x + dx + 0.5, h.z + dz + 0.5), v = hostVis(h);
  if (!v.k) return [cx, cy - v.s];
  return [v.left + v.k * (cx - v.footLeft), v.fy - v.k * (v.fy - cy) - v.s];
}
// 한 물건 그리기. 돌려줌: 대략 화면 사각형 (누르기 판정)
function drawItem(it, ghost = null) {
  const D = def(it), k = kindOf(it);
  if (!D || (!D.img && !D.draw && !D.drawWall)) return [0, 0, 0, 0]; // 그림 아직 없음
  ctx.save();
  if (ghost) ctx.globalAlpha = 0.6;
  // ✨ 체험 중: 거의 원래 색 + 아주 살짝 숨쉬기 — 구분은 '✨ 체험 중' 리본으로 (12/16 제작자: 너무 연해서 써 보라는 건지 모르겠다)
  if (it.trial) ctx.globalAlpha = 0.93 + 0.07 * Math.sin(performance.now() / 300);
  const IMG = it.back && D.backImg ? D.backImg : D.img;
  let rect;
  if (k === 'wall') {
    const [w, h] = D.size;
    const c = wallPt(it.wall, it.u + w / 2, it.v + h / 2);
    const pw = w * TW() / 2 * (D.scale || 1), ph = h * G.rowH * (D.scale || 1);
    ctx.translate(c[0], c[1]);
    const sl = D.shear === false ? 0 : TH() / TW(); // 정면 그림만 벽 기울기로 비스듬히 (이미 쿼터뷰로 그린 액자·선반·조명은 그대로)
    ctx.transform(1, it.wall === 'back' ? sl : -sl, 0, 1, 0, 0);
    if (it.flip) ctx.scale(-1, 1);
    if (D.img) {
      const ih = (pw * D.img.height) / D.img.width;
      ctx.drawImage(D.img, -pw / 2, -ih / 2, pw, ih);
    }
    else D.drawWall(ctx, pw, ph);
    rect = [c[0] - pw / 2, c[1] - ph / 2 - pw / 4, pw, ph + pw / 2];
  } else {
    let ax, ay, host = null;
    if (k === 'top') {
      host = S.items.find((o) => o.uid === it.on);
      [ax, ay] = topPt(host, it.dx, it.dz);
    } else {
      const [w, d] = dims(it);
      [ax, ay] = iso(it.x + w, it.z + d);
    }
    ctx.translate(ax, ay);
    if (it.flip) ctx.scale(-1, 1);
    const [w0, d0] = D.size || [1, 1];
    if (IMG) {
      const isSmall = k === 'top' || k === 'small';
      const fit = (k === 'top' ? 0.62 : 0.8) * TW() * (D.scale || 1); // 소품: 긴 변 = 칸 폭 × 0.62(위) / 0.8(바닥)
      const pw = isSmall ? fit * Math.min(1, IMG.width / IMG.height) : (w0 + d0) * TW() / 2 * (D.scale || 1), ph = pw * IMG.height / IMG.width;
      const an = D.anchor ? [D.anchor[0] / IMG.width * pw, D.anchor[1] / IMG.height * ph] : isSmall ? [pw / 2, ph] : [pw * d0 / (w0 + d0), ph];
      if (FOOT_MID.has(D.art)) an[1] += ((w0 + d0) * TH()) / 4; // 🎄 화분이 자리 가운데에 (맨 앞 꼭짓점 아님)
      ctx.drawImage(IMG, -an[0], -an[1], pw, ph);
      rect = [ax - (it.flip ? pw - an[0] : an[0]), ay - an[1], pw, ph];
    } else {
      // 코드 그림은 '맨 앞 꼭짓점' 기준. 바닥 소품·위 소품은 칸 가운데 기준 → 반 칸 아래로
      if (k === 'small') ctx.translate(0, -TH() / 2);
      D.draw(ctx, w0, d0);
      const pw = k === 'top' || k === 'small' ? 60 : (w0 + d0) * TW() / 2;
      const ph = k === 'top' ? 60 : k === 'small' ? 90 : k === 'rug' ? (w0 + d0) * TH() / 2 : (w0 + d0) * TH() / 2 + 150;
      rect = k === 'top' || k === 'small' ? [ax - pw / 2, ay - ph, pw, ph] : [ax - (it.flip ? d0 : w0) * TW() / 2, ay - ph, pw, ph];
    }
  }
  ctx.restore();
  if (ghost) {
    ctx.save();
    ctx.strokeStyle = ghost === 'bad' ? '#ff3b5c' : '#2fae5f';
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 3;
    if (k === 'wall') {
      const [w, h] = D.size;
      poly(ctx, [wallPt(it.wall, it.u, it.v), wallPt(it.wall, it.u + w, it.v), wallPt(it.wall, it.u + w, it.v + h), wallPt(it.wall, it.u, it.v + h)], null, ctx.strokeStyle, 3);
    } else if (k !== 'top') {
      const [w, d] = dims(it);
      poly(ctx, [iso(it.x, it.z), iso(it.x + w, it.z), iso(it.x + w, it.z + d), iso(it.x, it.z + d)], null, ctx.strokeStyle, 3);
    }
    ctx.restore();
  }
  if (it.trial && rect?.[2]) {
    // ✨ '체험 중' 리본 (물건 위)
    const [rx, ry, rw] = rect;
    ctx.save();
    ctx.font = `800 ${Math.round(TW() * 0.2)}px Jua, sans-serif`;
    const t = '체험 중', tw = ctx.measureText(t).width + 18, th = TW() * 0.3;
    const cx = rx + rw / 2, cy = Math.max(th, ry - th * 0.2);
    ctx.fillStyle = '#ff4fa0';
    ctx.beginPath();
    ctx.roundRect(cx - tw / 2, cy - th, tw, th, th / 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(t, cx, cy - th / 2);
    ctx.restore();
  }
  return rect;
}
function drawNana(n = S.nana) {
  if (!n.img) return;
  const seat = S.mode === 'view' ? S.fx?.seatPoint?.(n, fxApi()) : null; // 🪑 앉은 사람: [화면 x, y, 아래 가릴 px] (2팀 propFx.js)
  const [sx, sy] = seat || iso(n.x, n.z);
  const s = (1.75 * TW()) / 1390; // 나나 키 ≈ 칸 폭 × 1.75
  const bob = n.moving || n.path?.length ? Math.abs(Math.sin(n.t * 12)) * 4 : 0;
  ctx.save();
  // 그림자
  if (!seat) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, 34, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (n.me && S.mode === 'view') {
    // 내가 침대에 막 누우면 한 번 알림 (내 방이면 main 이 '잘까요?')
    const lying = seat?.[3] === 'lie';
    if (lying && !S.meLying) S.opts?.onLie?.();
    S.meLying = lying;
  }
  ctx.translate(sx, sy - bob);
  if (seat?.[3] === 'lie') {
    // 🛏️ 누운 자세 (제작자 12/13 "몸이 떠 있고 다리가 침대 밖으로"): 침대 긴 방향(안 뒤집기 = 쿼터뷰 x축, 뒤집기 = z축)으로 눕히고
    //  머리 = 베개 쪽 끝, 허리 아래는 침대 그림을 한 번 더 그려 덮음 → 이불 속에 들어간 모양 (따로 그린 이불 도형 없음)
    ctx.restore();
    const dir = seat[4] || 1, bed = seat[5];
    const [ax, ay] = iso(0, 0), [bx, by] = dir > 0 ? iso(1, 0) : iso(0, 1);
    let ux = bx - ax, uy = by - ay;
    const cell = Math.hypot(ux, uy);
    ux /= cell;
    uy /= cell; // 베개 → 발치 방향 (화면)
    const L = cell * 3; // 침대 긴 쪽 3칸
    const k = s * 0.95; // 큰 그림 1px → 화면
    const HEAD_Y = A51_HEAD_Y, HIP_Y = A51_HIP_Y; // 51 새 인형이면 avatar51Flag.js 값(지금 197·700, 3팀 d180713) · 꺼짐이면 330·905 // 큰 그림 좌표: 얼굴 가운데 · 허리(상의 밑단 근처)
    // 머리를 침대 가운데에서 베개 쪽으로 L×0.3 (베개 위)
    const hx = sx - ux * L * 0.3, hy = sy - uy * L * 0.3 - TH() * 0.12;
    const px = hx + ux * (HIP_Y - HEAD_Y) * k, py = hy + uy * (HIP_Y - HEAD_Y) * k; // 허리 자리
    const rot = Math.atan2(-ux, uy); // 몸의 '위'(머리)가 베개 쪽을 보게
    ctx.save();
    // 허리 아래는 안 그림 (허리선에 수직인 반평면으로 자름)
    const nx = -uy, ny = ux, F = 4000;
    ctx.beginPath();
    ctx.moveTo(px + nx * F, py + ny * F);
    ctx.lineTo(px - nx * F, py - ny * F);
    ctx.lineTo(px - nx * F - ux * F, py - ny * F - uy * F);
    ctx.lineTo(px + nx * F - ux * F, py + ny * F - uy * F);
    ctx.closePath();
    ctx.clip();
    ctx.translate(hx, hy);
    ctx.rotate(rot);
    ctx.scale((n.face * k) / n.k, k / n.k);
    ctx.drawImage(n.img, -BIG.foot[0] * n.k, -HEAD_Y * n.k);
    ctx.restore();
    // 침대 그림을 허리 조금 위부터 발치까지 다시 그림 (이불이 몸을 덮음) + 침대 위 소품도 다시
    if (bed) {
      const ex = px - ux * 14, ey = py - uy * 14;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(ex + nx * F, ey + ny * F);
      ctx.lineTo(ex - nx * F, ey - ny * F);
      ctx.lineTo(ex - nx * F + ux * F, ey - ny * F + uy * F);
      ctx.lineTo(ex + nx * F + ux * F, ey + ny * F + uy * F);
      ctx.closePath();
      ctx.clip();
      drawItem(bed);
      for (const t of S.items.filter((o) => o.on === bed.uid)) drawItem(t);
      ctx.restore();
    }
    const cx = (hx + px) / 2, cy = (hy + py) / 2;
    if (S.mode === 'view' && n.key) S.personHits?.push([n, [cx - 0.7 * TW(), cy - 0.5 * TW(), 1.4 * TW(), 1.0 * TW()]]);
    if (n.label || n.bubble) drawTags(n, hx, hy - 0.55 * TW());
    return;
  }
  if (seat?.[2]) {
    // 다리 아래쪽을 가려 가구에 앉은 것처럼 (앉은 자세 그림이 오기 전 임시)
    ctx.beginPath();
    ctx.rect(-4000, -8000, 8000, 8000 - seat[2]);
    ctx.clip();
  }
  // 미리 줄인 그림(n.k = 큰 그림 1px 당 줄인 그림 px) — 매 프레임 1024×1536 을 줄이지 않게
  ctx.scale((n.face * s) / n.k, s / n.k);
  ctx.drawImage(n.img, -BIG.foot[0] * n.k, -BIG.foot[1] * n.k);
  ctx.restore();
  // 앉은 사람(2팀 seat)은 가린 다리 높이만큼 상자를 줄임 → 몸을 누르면 카드, 가구 방석을 누르면 일어나기
  if (S.mode === 'view' && n.key) S.personHits?.push([n, [sx - 0.42 * TW(), sy - 1.75 * TW(), 0.84 * TW(), 1.75 * TW() - (seat?.[2] || 0)]]);
  if (n.label || n.bubble) drawTags(n, sx, sy - 1.75 * TW() - 6 - A51_TOP_GAIN * s); // 51 새 인형: 큰 그림 133px × 배율 더 위 (꺼짐이면 0)
}
// 이름표·말풍선 (머리 위)
function drawTags(n, x, y) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (n.label) {
    ctx.font = 'bold 15px sans-serif';
    const w = ctx.measureText(n.label).width + 14;
    ctx.fillStyle = n.me ? 'rgba(255,79,160,0.9)' : 'rgba(58,42,51,0.72)';
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - 11, w, 22, 11);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(n.label, x, y);
    y -= 26;
  }
  if (n.bubble) {
    ctx.font = '16px sans-serif';
    // 최대 2줄 (기획 17번)
    const words = [...n.bubble], lines = [''];
    for (const ch of words) {
      if (ctx.measureText(lines.at(-1) + ch).width > 190) {
        if (lines.length === 2) { lines[1] = lines[1].slice(0, -1) + '…'; break; }
        lines.push('');
      }
      lines[lines.length - 1] += ch;
    }
    const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 22, h = lines.length * 20 + 12;
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#ff9ec4';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h, w, h, 12);
    ctx.moveTo(x - 6, y);
    ctx.lineTo(x, y + 8);
    ctx.lineTo(x + 6, y);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3a2a33';
    lines.forEach((l, i) => ctx.fillText(l, x, y - h + 16 + i * 20));
  }
  ctx.restore();
}
// 구경 모드 사람: 게임이 준 {key,x,z,outfit,label,bubble,me} → 그림(옷차림마다 한 번 그려 둠) + 걷는 방향
function viewPeople() {
  const list = S.opts.getPeople?.() || [];
  const out = [];
  const now = performance.now();
  for (const p of list) {
    const key = JSON.stringify(p.outfit || {}) + (p.expr || '');
    let d = S.dolls.get(key);
    if (!d) {
      d = { img: null };
      S.dolls.set(key, d);
      makeDoll(p.outfit || {}, p.expr).then((r) => Object.assign(d, r));
    }
    d.used = now;
    if (!d.img) continue;
    const seen = S.seen.get(p.key) || { x: p.x, z: p.z, face: 1, t: 0 };
    const dx = p.x - seen.x, dz = p.z - seen.z;
    const moving = Math.hypot(dx, dz) > 0.004;
    if (Math.abs(dx - dz) > 0.004) seen.face = dx - dz > 0 ? 1 : -1;
    seen.t += moving ? 1 / 60 : 0;
    seen.x = p.x;
    seen.z = p.z;
    S.seen.set(p.key, seen);
    out.push({ ...p, img: d.img, k: d.k, face: seen.face, t: seen.t, moving });
  }
  // 오래 안 쓴 옷차림 그림은 버림 (메모리)
  if (S.dolls.size > 24) for (const [k, d] of S.dolls) if (now - (d.used || 0) > 60000) S.dolls.delete(k);
  return out;
}
// 앞뒤 순서: 자리 상자끼리 — A 가 x 나 z 쪽으로 B 보다 완전히 뒤면 먼저. 같은 자리(가구와 그 위 소품)면 층 순서
// (칸 합만 쓰면 긴 침대가 옆 협탁을 덮음 → 상자 비교로 위상 정렬)
function sortDepth(list) {
  const behind = (a, b) => a.b[1] <= b.b[0] || a.b[3] <= b.b[2];
  const before = (a, b) => {
    const ab = behind(a, b), ba = behind(b, a);
    if (ab !== ba) return ab;
    if (!ab) return a.rank < b.rank; // 겹친 자리 (위 소품·바닥 소품·나나) → 층 순서
    return false;
  };
  const out = [], rest = [...list];
  while (rest.length) {
    let i = rest.findIndex((e) => !rest.some((o) => o !== e && before(o, e)));
    if (i < 0) i = rest.reduce((m, e, k) => (e.b[1] + e.b[3] < rest[m].b[1] + rest[m].b[3] ? k : m), 0); // 꼬이면 칸 합
    out.push(rest.splice(i, 1)[0]);
  }
  return out;
}
// 겹침 순서: 러그 → (뒤에서 앞으로) 가구 · 위 소품 · 바닥 소품 · 나나
function render() {
  const sv = S.shotView; // 📸 ?shot=erika-theme: 한 점을 k배로 당겨 보기 (화면만, 누르기 좌표는 안 맞춤 — 캡처 전용)
  if (sv) ctx.setTransform((cv.width / VW) * sv.k, 0, 0, (cv.height / VH) * sv.k, (cv.width / VW) * (VW / 2 - sv.cx * sv.k), (cv.height / VH) * (VH / 2 - sv.cy * sv.k));
  else ctx.setTransform(cv.width / VW, 0, 0, cv.height / VH, 0, 0);
  ctx.clearRect(0, 0, VW, VH);
  drawRoomBase();
  const hits = [];
  const walls = S.items.filter((i) => kindOf(i) === 'wall');
  for (const it of walls) if (!(S.drag?.uid === it.uid)) hits.push([it, drawItem(it)]);
  const rugs = S.items.filter((i) => kindOf(i) === 'rug').sort((a, b) => a.x + a.z - (b.x + b.z));
  for (const it of rugs) if (!(S.drag?.uid === it.uid)) hits.push([it, drawItem(it)]);
  if (S.placing || S.drag) gridOverlay();
  const selIt = S.touchUI && S.mode === 'edit' && !S.drag && S.items.find((i) => i.uid === S.sel);
  if (selIt) drawMoveHints(selIt);
  const RANK = { floor: 2, top: 3, small: 4 };
  const list = [];
  for (const it of S.items) {
    const k = kindOf(it);
    if (k === 'wall' || k === 'rug' || S.drag?.uid === it.uid) continue;
    if (k === 'top') {
      const h = S.items.find((o) => o.uid === it.on);
      if (!h || S.drag?.uid === h.uid) continue;
      const [w, d] = dims(h);
      list.push({ it, b: [h.x, h.x + w, h.z, h.z + d], rank: RANK.top });
    } else {
      const [w, d] = dims(it);
      list.push({ it, b: [it.x, it.x + w, it.z, it.z + d], rank: RANK[k] });
    }
  }
  const people = S.mode === 'view' ? viewPeople() : S.standalone ? S.people : [];
  S.personHits = []; // 👤 누르면 프로필 카드 (1팀)
  for (const p of people) {
    const nx = Math.floor(p.x), nz = Math.floor(p.z);
    list.push({ nana: p, b: [nx, nx + 1, nz, nz + 1], rank: 3.5 });
  }
  for (const e of sortDepth(list)) {
    if (e.nana) drawNana(e.nana);
    else hits.push([e.it, drawItem(e.it)]);
  }
  if (S.mode === 'view' && S.fx?.draw) S.fx.draw(ctx, hits, fxApi()); // ✨ 빛·반짝 (2팀 propFx.js)
  // 고르는 중·옮기는 중 미리보기
  const g = S.drag?.ghost || S.hover;
  if (g) {
    drawItem(g, valid(g) ? 'ok' : 'bad');
    if (S.drag && kindOf(g) !== 'top') for (const t of S.items.filter((o) => o.on === g.uid)) drawItem({ ...t }, 'ok');
  }
  // 고른 물건 테두리
  const sel = S.sel && hits.find(([it]) => it.uid === S.sel);
  updateCtl(sel && !S.drag ? sel[1] : null);
  if (sel) {
    ctx.save();
    ctx.strokeStyle = '#ff4fa0';
    ctx.setLineDash([8, 5]);
    ctx.lineWidth = 3;
    ctx.strokeRect(...sel[1]);
    ctx.restore();
  }
  S.hits = hits;
}

// ── 놓을 자리 계산 (마우스 → 물건 위치) ──
function wallAt(px, py) {
  for (const wall of ['back', 'left']) {
    const u = wall === 'back' ? (px - G.origin[0]) / (TW() / 2) : (G.origin[0] - px) / (TW() / 2);
    if (u < 0 || u > N) continue;
    const fy = G.origin[1] + u * TH() / 2;
    const v = (fy - py) / G.rowH;
    if (v >= 0 && v <= ROWS) return { wall, u, v };
  }
  return null;
}
function hostAt(px, py) {
  // 위에 올릴 가구: 윗면 높이만큼 내려서 칸 찾기
  let best = null;
  for (const h of S.items) {
    const D = def(h);
    if (!canHost(h)) continue;
    const v = hostVis(h); // topPt 거꾸로
    const [cx, cz] = v.k ? toCell(v.footLeft + (px - v.left) / v.k, v.fy - (v.fy - (py + v.s)) / v.k) : toCell(px, py + v.s);
    const [w, d] = dims(h);
    const dx = Math.floor(cx) - h.x, dz = Math.floor(cz) - h.z;
    if (dx >= 0 && dz >= 0 && dx < w && dz < d && (!best || h.x + h.z > best.h.x + best.h.z)) best = { h, dx, dz };
  }
  return best;
}
function placeAt(base, px, py, grab = [0, 0]) {
  const D = def(base), k = kindOf(base);
  if (k === 'wall') {
    const w = wallAt(px, py);
    if (!w) return null;
    const [sw, sh] = D.size;
    return { ...base, kind: 'wall', wall: w.wall, u: Math.round(w.u - sw / 2), v: Math.round(w.v - sh / 2) };
  }
  if (k === 'top') {
    const t = hostAt(px, py);
    if (!t) return null;
    return { ...base, kind: 'prop', on: t.h.uid, dx: t.dx, dz: t.dz, slot: t.dz * dims(t.h)[0] + t.dx };
  }
  const [cx, cz] = toCell(px, py);
  const tmp = { ...base, kind: 'furniture' };
  const [w, d] = dims(tmp);
  return { ...tmp, x: Math.round(cx - w / 2 - grab[0]), z: Math.round(cz - d / 2 - grab[1]), rot: tmp.flip ? 1 : 0 };
}

// ── 걷기 (칸 A*, 8방향 + 길 다듬기, 가구 돌아감) ──
// 12/14 테스터 "대각선이 ㄱ자로 꺾여 감": 4방향 BFS → 8방향 A*(대각선은 양옆 두 칸이 다 비었을 때만 = 가구·벽 모서리를 안 자름)
// 그다음 줄 당기기: 앞 점에서 보이는(가는 길에 가구 충돌에 안 걸리는) 가장 먼 점으로 바로 감 → 비스듬히 곧게 걷기
// 3D 방 충돌과 같은 기준: 막힌 칸 = 가운데 반지름 0.5 원, 사람 반지름 0.4 (main.js PLAYER_R) → 칸 가운데에서 0.9 안으로 안 들어가는 선만 '보임'
const CLEAR = 0.9;
function clearLine(b, [ax, az], [bx, bz]) {
  const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(len / 0.1));
  for (let i = 0; i <= n; i++) {
    const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n;
    if (x < 0 || z < 0 || x > N || z > N) return false;
    const fx = Math.floor(x), fz = Math.floor(z);
    for (let cz = fz - 1; cz <= fz + 1; cz++) for (let cx = fx - 1; cx <= fx + 1; cx++) {
      if (!b.has(`${cx},${cz}`)) continue;
      if (Math.hypot(x - cx - 0.5, z - cz - 0.5) < CLEAR) return false;
    }
  }
  return true;
}
// 칸 길 찾기: 시작 칸 → 목표 칸, 지나갈 점 목록 (시작 칸 빼고, 다듬어서 꺾이는 곳만). 못 가면 null
//   from: 지금 실제 위치 [x, z] (주면 거기서부터 보이는지로 첫 점을 고름)
function findPath(sx, sz, tx, tz, from = null) {
  const b = blocked();
  if (b.has(`${tx},${tz}`)) return null;
  const key = (x, z) => z * N + x, free = (x, z) => x >= 0 && z >= 0 && x < N && z < N && !b.has(`${x},${z}`);
  const h = (x, z) => { const dx = Math.abs(x - tx), dz = Math.abs(z - tz); return Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz); };
  const g = new Map([[key(sx, sz), 0]]), prev = new Map([[key(sx, sz), -1]]), done = new Set();
  const open = [[h(sx, sz), sx, sz]];
  let found = sx === tx && sz === tz;
  while (open.length && !found) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i;
    const [, x, z] = open[bi];
    open[bi] = open[open.length - 1];
    open.pop();
    const k = key(x, z);
    if (done.has(k)) continue;
    done.add(k);
    if (x === tx && z === tz) { found = true; break; }
    for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = x + ax, nz = z + az;
      if (!free(nx, nz)) continue;
      if (ax && az && !(free(x + ax, z) && free(x, z + az))) continue; // 모서리 자르기 금지
      const nk = key(nx, nz), ng = g.get(k) + (ax && az ? Math.SQRT2 : 1);
      if (done.has(nk) || ng >= (g.get(nk) ?? Infinity)) continue;
      g.set(nk, ng);
      prev.set(nk, k);
      open.push([ng + h(nx, nz), nx, nz]);
    }
  }
  if (!prev.has(key(tx, tz))) return null;
  const cells = [];
  for (let c = key(tx, tz); c !== -1; c = prev.get(c)) cells.unshift([(c % N) + 0.5, Math.floor(c / N) + 0.5]);
  // 줄 당기기
  const pts = [from && clearLine(b, from, cells[0]) ? from : cells[0], ...cells.slice(1)], out = [];
  for (let i = 0; i < pts.length - 1; ) {
    let j = pts.length - 1;
    while (j > i + 1 && !clearLine(b, pts[i], pts[j])) j--;
    out.push(pts[j]);
    i = j;
  }
  return out;
}
function walkTo(tx, tz, n = S.nana, quiet = false) {
  const sx = Math.floor(n.x), sz = Math.floor(n.z);
  if (blocked().has(`${tx},${tz}`)) return quiet || setMsg('거긴 가구가 있어요');
  const path = findPath(sx, sz, tx, tz, [n.x, n.z]);
  if (!path) return quiet || setMsg('갈 수 있는 길이 없어요');
  n.path = path;
}
function step(dt, n = S.nana) {
  if (!n.path.length) {
    // 함께 있는 사람(시험용 crowd): 잠깐 쉬다가 아무 빈칸으로
    if (n.wander && (n.idle = (n.idle || 0) - dt) <= 0) {
      n.idle = 0.8 + Math.random() * 2.5;
      walkTo(Math.floor(Math.random() * N), Math.floor(Math.random() * N), n, true);
    }
    return;
  }
  n.t += dt;
  const [tx, tz] = n.path[0];
  const dx = tx - n.x, dz = tz - n.z, dist = Math.hypot(dx, dz), sp = 3.2 * dt;
  // 화면에서 오른쪽(+x−z)으로 가면 오른쪽 보기
  const sxDir = dx - dz;
  if (Math.abs(sxDir) > 0.01) n.face = sxDir > 0 ? 1 : -1;
  if (dist <= sp) {
    n.x = tx;
    n.z = tz;
    n.path.shift();
  } else {
    n.x += (dx / dist) * sp;
    n.z += (dz / dist) * sp;
  }
}

// ── 조작 ──
function pt(e) {
  const r = cv.getBoundingClientRect();
  return [((e.clientX - r.left) / r.width) * VW, ((e.clientY - r.top) / r.height) * VH];
}
function hitItem(px, py) {
  for (let i = (S.hits || []).length - 1; i >= 0; i--) {
    const [it, [x, y, w, h]] = S.hits[i];
    if (px >= x && px <= x + w && py >= y && py <= y + h) return it;
  }
  return null;
}
function commit(fn) {
  pushUndo();
  fn();
  save();
  refreshPanel();
}
function flipSel() {
  const it = S.items.find((i) => i.uid === S.sel);
  if (!it) return;
  if (NO_FLIP.has(it.id)) return setMsg('글자가 있어서 뒤집을 수 없어요 (뒤집으면 글자가 거꾸로 보여요)');
  if (it.kind === 'prop') return commit(() => (it.flip = !it.flip)); // 위 소품: 좌우만 (칸 그대로)
  const test = { ...it, flip: !it.flip, rot: (it.flip ? 0 : 1) + (it.back ? 2 : 0) };
  if (!valid(test)) return setMsg('뒤집으면 자리가 겹쳐요');
  commit(() => {
    Object.assign(it, { flip: test.flip, rot: test.rot });
    // 가구 위 소품도 같이 (칸 x·z 맞바꿈)
    for (const t of S.items) if (t.on === it.uid) [t.dx, t.dz] = [t.dz, t.dx];
  });
}
// ↻ 4방향 돌리기: 앞 → 앞 뒤집기 → 뒷모습 → 뒷모습 뒤집기 (뒷모습 그림 없는 가구는 버튼이 흐리고 안내만)
function rotateSel() {
  const it = S.items.find((i) => i.uid === S.sel);
  if (!it || it.kind !== 'furniture') return;
  if (!canBack(it.id)) return setMsg('뒷모습 그림 준비 중이에요 — 지금은 뒤집기만 돼요');
  const r = ((it.flip ? 1 : 0) + (it.back ? 2 : 0) + 1) % 4;
  const test = { ...it, flip: r % 2 === 1, back: r >= 2 };
  if (!valid(test)) return setMsg('돌리면 자리가 겹쳐요');
  commit(() => {
    const flipCh = test.flip !== !!it.flip, backCh = test.back !== !!it.back;
    Object.assign(it, { flip: test.flip, back: test.back, rot: r });
    const [w, d] = dims(it);
    for (const t of S.items) {
      if (t.on !== it.uid) continue;
      if (flipCh) [t.dx, t.dz] = [t.dz, t.dx];
      if (backCh) [t.dx, t.dz] = [w - 1 - t.dx, d - 1 - t.dz]; // 뒤로 돌리면 위 소품도 반대편으로
    }
  });
  setMsg(['앞', '앞 (뒤집기)', '뒷모습', '뒷모습 (뒤집기)'][r]);
}
function deleteSel() {
  if (!S.sel) return;
  commit(() => {
    S.items = S.items.filter((i) => i.uid !== S.sel && i.on !== S.sel);
    S.sel = null;
  });
}
function undo() {
  const s = S.undo.pop();
  if (!s) return setMsg('되돌릴 게 없어요');
  S.items = JSON.parse(s);
  S.sel = null;
  save();
  refreshPanel();
  setMsg('되돌렸어요');
}
function bind() {
  cv.addEventListener('pointermove', (e) => {
    const [px, py] = pt(e);
    if (S.mode === 'view') return void (cv.style.cursor = 'pointer');
    if (S.drag) {
      const g = placeAt(S.drag.base, px, py, S.drag.grab);
      if (g) S.drag.ghost = g;
      // 칸이 실제로 바뀌었을 때만 '옮김' (손 떨림은 누르기로)
      if (g && ['x', 'z', 'u', 'v', 'wall', 'on', 'dx', 'dz'].some((k) => g[k] !== S.drag.base[k])) S.drag.moved = true;
    } else if (S.placing) S.hover = placeAt({ uid: -1, id: S.placing, flip: S.placeFlip || false }, px, py);
    cv.style.cursor = S.placing ? 'copy' : hitItem(px, py) ? 'grab' : 'pointer';
  });
  cv.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') e.preventDefault();
    if (S.pz?.busy()) return; // 두 번째 손가락 = 확대·축소 (걷기·고르기 안 함) // iOS: 끌기 중 화면이 밀리거나 글자가 골라지지 않게
    const [px, py] = pt(e);
    if (S.mode === 'view') return viewTap(px, py);
    if (S.placing) {
      if (S.embed?.owned && left(S.placing) <= 0) return setMsg('다 놓았어요 — 더 놓으려면 팬시숍에서 사요');
      // 폰은 손가락을 대기 전에 움직임(hover)이 없음 → 누른 자리로 바로 미리보기 계산 (폰에서 가구가 안 놓이던 버그 12/6)
      const g = (S.hover = placeAt({ uid: -1, id: S.placing, flip: S.placeFlip || false }, px, py) || S.hover);
      if (def({ id: S.placing }).kind === 'top' && (!g || !valid(g))) return noSpot(); // 위 소품: 윗면 빈칸이 아니면 '설치 구역이 아니에요'
      if (!g || !valid(g)) return setMsg(g ? '여기엔 못 놓아요 (겹침)' : '방 안에 놓아요');
      commit(() => {
        const it = { ...g, uid: S.uid++ };
        S.items.push(it);
        S.sel = it.uid;
      });
      S.embed?.onPlace?.(S.items.at(-1), def(S.items.at(-1)));
      refreshTut();
      if (!e.shiftKey) {
        S.placing = null;
        S.hover = null;
      }
      setMsg('놓았어요 — Shift 누르고 놓으면 계속 놓기');
      return;
    }
    if (e.pointerType === 'touch') S.touchUI = true;
    const it = hitItem(px, py);
    const cur = S.touchUI && S.sel && S.items.find((i) => i.uid === S.sel);
    if (cur) {
      const k = kindOf(cur);
      const host = canHost(it);
      if ((k === 'top' && host) || (k !== 'top' && (!it || kindOf(it) === 'rug' || (k === 'wall' && kindOf(it) !== 'wall')))) {
        if (moveSelTo(cur, px, py)) return;
      }
    }
    if (it) {
      S.sel = it.uid;
      // 잡은 곳과 물건 기준 칸 차이 (끌 때 튀지 않게)
      let grab = [0, 0];
      if (it.kind === 'furniture') {
        const [cx, cz] = toCell(px, py), [w, d] = dims(it);
        grab = [cx - w / 2 - it.x, cz - d / 2 - it.z].map((v) => Math.round(v));
      }
      S.drag = { uid: it.uid, base: { ...it }, ghost: { ...it }, grab, moved: false };
      cv.setPointerCapture(e.pointerId);
      refreshPanel();
      return;
    }
    if (cur) return setMsg('초록 칸을 누르면 그리로 옮겨요');
    S.sel = null;
    refreshPanel();
    const [cx, cz] = toCell(px, py);
    if (S.standalone && cx >= 0 && cz >= 0 && cx < N && cz < N) walkTo(Math.floor(cx), Math.floor(cz));
  });
  cv.addEventListener('pointerup', (e) => {
    const d = S.drag;
    if (!d) return;
    S.drag = null;
    if (!d.moved) {
      // 러그는 밟는 곳 — 끌지 않고 누르기만 하면 그 칸으로 걸어감 (고르기도 됨)
      if (kindOf(d.base) === 'rug') {
        const [cx, cz] = toCell(...pt(e));
        if (cx >= 0 && cz >= 0 && cx < N && cz < N) walkTo(Math.floor(cx), Math.floor(cz));
      }
      return;
    }
    const g = d.ghost;
    if (!valid(g)) return kindOf(g) === 'top' ? noSpot() : setMsg('여기엔 못 놓아요 — 원래 자리로');
    commit(() => {
      const it = S.items.find((i) => i.uid === d.uid);
      Object.assign(it, g);
    });
  });
  cv.addEventListener('pointerleave', (e) => e.pointerType !== 'touch' && (S.hover = null)); // 손가락은 떼면 leave 가 와서 미리보기를 남겨 둠
  cv.addEventListener('pointercancel', () => (S.drag = null)); // iOS 가 터치를 가로채면 끌던 것 취소 (원래 자리)
  addEventListener('keydown', (e) => {
    // 꾸미기 중에만, 글 쓰는 칸에선 안 받음 (게임 채팅과 안 겹치게)
    if (S.mode !== 'edit' || e.target?.closest?.('input,textarea,[contenteditable]')) return;
    if (e.key === 'Escape') {
      if (!S.placing && !S.sel && S.embed) return exitEdit();
      S.placing = null;
      S.hover = null;
      S.sel = null;
      refreshPanel();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      undo();
    } else if (e.key === 'f' || e.key === 'F') {
      if (S.placing) S.placeFlip = !S.placeFlip;
      else flipSel();
    } else if (e.key === 'r' || e.key === 'R') rotateSel();
    else if (e.key === 'Delete' || e.key === 'Backspace') deleteSel();
  });
}

// ── 📱 터치 쉬운 배치 (제작자 12/6: "폰에서도 설치·이동 간편하게") — PC 끌기는 그대로 ──
// 목록에서 누르면 가운데 근처 빈 칸에 바로 놓고 선택 → 큰 버튼(이동 4방향·뒤집기·넣기·완료) / 초록 칸 톡 = 그리로
function autoPlace(id, trial = false) {
  const D = S.defs.get(id);
  if (!D) return;
  if (!trial && S.embed?.owned && left(id) <= 0) return setMsg('다 놓았어요 — 더 놓으려면 팬시숍에서 사요');
  let best = null, bd = 1e9;
  const tryIt = (c, dist) => {
    if (dist < bd && valid(c)) (best = c), (bd = dist);
  };
  if (D.kind === 'wall') {
    const [w, h] = D.size;
    for (const wall of ['back', 'left']) for (let u = 0; u <= N - w; u++) for (let v = 0; v <= ROWS - h; v++)
      tryIt({ uid: -1, id, kind: 'wall', wall, u, v, flip: false }, Math.abs(u + w / 2 - 3) + Math.abs(v + h / 2 - 2) + (wall === 'left' ? 2 : 0) + (v === 0 ? 3 : 0)); // 맨 아랫줄(흰 벽판)은 나중
  } else if (D.kind === 'top') {
    const hosts = S.items.filter(canHost); // 🛏️ 침대 빠짐 (12/16 관리자팀 A)
    const selHost = S.items.find((i) => i.uid === S.sel && hosts.includes(i));
    for (const h of hosts) {
      const [w, d] = dims(h);
      const far = h === selHost ? 0 : 10;
      for (let dz = 0; dz < d; dz++) for (let dx = 0; dx < w; dx++) tryIt({ uid: -1, id, kind: 'prop', on: h.uid, dx, dz }, far + dx + dz);
    }
    // 윗면 있는 가구가 없음: 그냥 놓기는 안내만 · ✨ 체험은 바닥 빈칸에 (바닥 소품처럼)
    if (!best && !hosts.length) {
      if (!trial) return setMsg('책상·협탁·테이블을 놓으면 그 위로 올릴 수 있어요');
      for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) tryIt({ uid: -1, id, kind: 'furniture', x, z, flip: false, rot: 0 }, Math.hypot(x + 0.5 - 4.2, z + 0.5 - 4.2));
      if (best) S.trialHint = '책상·협탁·테이블을 놓으면 그 위로 올릴 수 있어요 — 지금은 바닥에 놓아 봤어요';
    }
  } else {
    const [w, d] = D.size;
    for (let x = 0; x <= N - w; x++) for (let z = 0; z <= N - d; z++)
      tryIt({ uid: -1, id, kind: 'furniture', x, z, flip: false, rot: 0 }, Math.hypot(x + w / 2 - 4.2, z + d / 2 - 4.2));
  }
  if (!best) return setMsg(D.kind === 'top' ? '올릴 자리가 없어요 — 책상·협탁·테이블을 먼저 놓아요' : '놓을 자리가 없어요');
  commit(() => {
    const it = { ...best, uid: S.uid++, ...(trial ? { trial: true } : {}) };
    S.items.push(it);
    S.sel = it.uid;
  });
  if (trial) return true;
  S.embed?.onPlace?.(S.items.at(-1), D);
  refreshTut();
  setMsg(`${D.name} 놓았어요 — 화살표로 옮기거나 초록 칸을 눌러요`);
}
function tryMove(it, patch) {
  const test = { ...it, ...patch };
  if (!valid(test)) return false;
  commit(() => Object.assign(it, patch));
  return true;
}
// 화살표: 바닥·위 소품 = 격자 4방향(↖ x-1 · ↗ z-1 · ↙ z+1 · ↘ x+1), 벽 = ⬅️➡️⬆️⬇️ (화면 기준)
const ISO = { nw: [-1, 0], ne: [0, -1], sw: [0, 1], se: [1, 0] };
function nudge(dir) {
  const it = S.items.find((i) => i.uid === S.sel);
  if (!it) return;
  const k = kindOf(it);
  let ok;
  if (k === 'wall') {
    const du = { left: -1, right: 1 }[dir] ?? 0, dv = { up: 1, down: -1 }[dir] ?? 0;
    ok = tryMove(it, { u: it.u + (it.wall === 'left' ? -du : du), v: it.v + dv });
  } else if (k === 'top') {
    const [a, b] = ISO[dir] || [0, 0];
    ok = tryMove(it, { dx: it.dx + a, dz: it.dz + b });
  } else {
    const [a, b] = ISO[dir] || [0, 0];
    ok = tryMove(it, { x: it.x + a, z: it.z + b });
  }
  if (!ok) k === 'top' ? noSpot() : setMsg('그쪽으로는 못 가요');
}
function moveSelTo(it, px, py) {
  const g = placeAt({ ...it }, px, py);
  if (!g || !valid(g)) return false;
  const patch = it.kind === 'wall' ? { wall: g.wall, u: g.u, v: g.v } : it.kind === 'prop' ? { on: g.on, dx: g.dx, dz: g.dz } : { x: g.x, z: g.z };
  commit(() => Object.assign(it, patch));
  return true;
}
// 큰 버튼 (선택된 물건 옆, 44px 이상)
let ctlEl = null, ctlKey = '';
function updateCtl(rect) {
  const it = S.touchUI && S.mode === 'edit' && S.items.find((i) => i.uid === S.sel);
  if (!it || !rect) {
    if (ctlEl) ctlEl.style.display = 'none';
    return;
  }
  if (!ctlEl) {
    ctlEl = document.createElement('div');
    ctlEl.id = 'r2-ctl';
    cv.parentElement.appendChild(ctlEl);
    ctlEl.onpointerdown = (e) => e.stopPropagation();
    ctlEl.onclick = (e) => {
      const a = e.target.closest('[data-c]')?.dataset.c;
      if (!a) return;
      if (a === 'flip') flipSel();
      else if (a === 'rot') rotateSel();
      else if (a === 'put') deleteSel();
      else if (a === 'done') {
        S.sel = null;
        refreshPanel();
        setMsg('');
      } else nudge(a);
    };
  }
  const k = kindOf(it);
  const key = it.uid + k + canBack(it.id);
  if (key !== ctlKey) {
    ctlKey = key;
    const arrows = k === 'wall' ? [['left', '←'], ['up', '↑'], ['down', '↓'], ['right', '→']] : [['nw', '↖\uFE0E'], ['ne', '↗\uFE0E'], ['sw', '↙\uFE0E'], ['se', '↘\uFE0E']]; // 글자 화살표 (이모지 말고, 제작자 12/18)
    ctlEl.innerHTML = `<div class="r2c-arrows">${arrows.map(([d, i]) => `<button data-c="${d}" aria-label="옮기기 ${i}">${i}</button>`).join('')}</div>
      <div class="r2c-acts"><button data-c="flip" aria-label="뒤집기"${NO_FLIP.has(it.id) ? ' class="dim" title="글자가 있어서 못 뒤집어요"' : ''}>뒤집기</button>${k === 'wall' || k === 'top' ? '' : `<button data-c="rot" aria-label="돌리기"${canBack(it.id) ? '' : ' class="dim" title="뒷모습 그림 준비 중"'}>돌리기</button>`}<button data-c="put" aria-label="소품함에 넣기">넣기</button><button data-c="done" class="ok" aria-label="완료">완료</button></div>`;
  }
  // 캔버스 좌표 → 화면 (물건 위쪽, 넘치면 아래)
  const sx = cv.clientWidth / VW, sy = cv.clientHeight / VH;
  const host = cv.parentElement.getBoundingClientRect(), cr = cv.getBoundingClientRect();
  const ox = cr.left - host.left, oy = cr.top - host.top;
  ctlEl.style.display = 'flex';
  const w = ctlEl.offsetWidth || 220, h = ctlEl.offsetHeight || 104;
  // 화살표 판이 물건을 가리지 않게 (12/17 둘러보기 4번): ① 물건 옆(방 가운데에서 먼 쪽 반대편) ② 위 ③ 아래 — 들어가는 첫 자리
  const L = ox + rect[0] * sx, R = ox + (rect[0] + rect[2]) * sx, T = oy + rect[1] * sy, B = oy + (rect[1] + rect[3]) * sy;
  const midY = (T + B) / 2 - h / 2, fitsY = (yy) => yy >= 4 && yy + h <= host.height - 4;
  const side = (L + R) / 2 < host.width / 2 ? [R + 8, L - w - 8] : [L - w - 8, R + 8];
  const cand = [...side.map((xx) => [xx, Math.max(4, Math.min(host.height - h - 4, midY))]), [(L + R) / 2 - w / 2, T - h - 8], [(L + R) / 2 - w / 2, B + 8]];
  let [x, y] = cand.find(([xx, yy]) => xx >= 4 && xx + w <= host.width - 4 && fitsY(yy)) || cand.find(([, yy]) => fitsY(yy)) || cand[2];
  x = Math.max(4, Math.min(host.width - w - 4, x));
  y = Math.max(4, Math.min(host.height - h - 4, y));
  ctlEl.style.left = `${Math.round(x)}px`;
  ctlEl.style.top = `${Math.round(y)}px`;
}
// 초록 칸: 선택된 물건을 누르면 갈 수 있는 칸 (그 칸을 누르면 그리로)
function drawMoveHints(it) {
  const k = kindOf(it);
  ctx.save();
  ctx.fillStyle = 'rgba(47,174,95,0.28)';
  ctx.strokeStyle = 'rgba(47,174,95,0.7)';
  ctx.lineWidth = 1.5;
  if (k === 'wall') {
    const [w, h] = def(it).size;
    for (const wall of ['back', 'left']) for (let u = 0; u < N; u++) for (let v = 0; v < ROWS; v++) {
      const t = { ...it, wall, u: Math.round(u + 0.5 - w / 2), v: Math.round(v + 0.5 - h / 2) };
      if (valid(t)) poly(ctx, [wallPt(wall, u, v), wallPt(wall, u + 1, v), wallPt(wall, u + 1, v + 1), wallPt(wall, u, v + 1)], ctx.fillStyle, ctx.strokeStyle, 1.5);
    }
  } else if (k !== 'top') {
    const [w, d] = dims(it);
    for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) {
      const t = { ...it, x: Math.round(x + 0.5 - w / 2), z: Math.round(z + 0.5 - d / 2) };
      if ((t.x !== it.x || t.z !== it.z) && valid(t)) poly(ctx, [iso(x, z), iso(x + 1, z), iso(x + 1, z + 1), iso(x, z + 1)], ctx.fillStyle, ctx.strokeStyle, 1.5);
    }
  }
  ctx.restore();
}
// 구경 모드 누르기: 물건 = 이름(화장대는 메이크업), 바닥·러그 = 그 칸으로 걷기
function viewTap(px, py) {
  // 👤 사람 누르기 → 프로필 카드 (1팀, 앞에 그린 사람부터)
  const ph = (S.personHits || []).findLast(([, [x, y, w, h]]) => px >= x && px <= x + w && py >= y && py <= y + h);
  if (ph && S.opts.onTapPerson) return S.opts.onTapPerson(ph[0]);
  const it = hitItem(px, py);
  if (it && S.fx?.tap?.(it, def(it), fxApi())) return; // ✨ 라바 램프·데코폰·앉기 (2팀 propFx.js)
  if (it && kindOf(it) !== 'rug') return S.opts.onTapItem?.(it, def(it));
  const [cx, cz] = toCell(px, py);
  if (!(cx >= 0 && cz >= 0 && cx < N && cz < N)) return;
  const me = S.opts.getMe?.();
  if (!me) return;
  const path = findPath(Math.max(0, Math.min(N - 1, Math.floor(me.x))), Math.max(0, Math.min(N - 1, Math.floor(me.z))), Math.floor(cx), Math.floor(cz), [me.x, me.z]);
  if (!path) return S.opts.onToast?.(blocked().has(`${Math.floor(cx)},${Math.floor(cz)}`) ? '거긴 가구가 있어요' : '갈 수 있는 길이 없어요');
  S.opts.onWalk?.(path);
}
// 📌 튜토리얼 안내 줄 — 꾸미기 화면에서도 지금 할 일이 보이게 (12/17 둘러보기 4번). main.js 가 embed.hint 로 글을 줌
function refreshTut() {
  const el = panel?.querySelector('#r2-tut');
  if (!el) return;
  const t = S.embed?.hint?.() || '';
  el.hidden = !t;
  el.textContent = t || '';
}
// ✨ 추천 자리에 한 번에 놓기 (기획 45 4-A-2 #2): 가진 것 중 아직 안 놓은 물건을 미리 정한 자리에 (없으면 빈자리) — 저장은 직접
// 자리는 8칸 방 기준 (침대 0,0 · 러그 3,4 · 문은 오른쪽 벽). 막히면 autoPlace 가 가까운 빈자리를 찾음
const RECO = {
  FUR_Nightstand_A: [{ x: 3, z: 0 }, { x: 0, z: 2 }, { x: 0, z: 3 }], // 침대 머리맡 (침대 = 3×2)
  FUR_Desk_Pink_A: [{ x: 4, z: 0 }, { x: 3, z: 0 }],
  FUR_Chair_Heart_A: [{ x: 4, z: 1, flip: true }, { x: 5, z: 1, flip: true }],
  FUR_Table_Cake_A: [{ x: 0, z: 5 }, { x: 0, z: 6 }, { x: 1, z: 5 }],
  WALL_Poster_Bobo_A: [{ wall: 'left', u: 5, v: 1 }, { wall: 'left', u: 4, v: 1 }, { wall: 'back', u: 4, v: 1 }],
};
// 위 소품이 먼저 갈 가구 (없으면 아무 윗면). 🎄 시작 방 크리스마스 소품 3개 (45번 4-A-2 #3 · ~2/28 시작한 사람 — 지급은 1팀 서버,
//   가진 것만 놓으므로 지급 전엔 아무 일 없음): 스노우볼 → 협탁 · 캔들 → 케이크 테이블 · 탁상 트리 → 책상
const RECO_HOST = { PROP_Lamp_Heart_A: 'FUR_Desk_Pink_A', PROP_Snowglobe_A: 'FUR_Nightstand_A', PROP_Candle_Xmas_A: 'FUR_Table_Cake_A', PROP_XmasTree_Small_A: 'FUR_Desk_Pink_A' };
export const XMAS_STARTER = ['PROP_XmasTree_Small_A', 'PROP_Candle_Xmas_A', 'PROP_Snowglobe_A'];
const RECO_ORDER = { floor: 0, rug: 1, wall: 2, small: 3, top: 4 }; // 위 소품은 가구 다음
const unplaced = () => (S.embed?.owned ? [...S.defs.values()].filter((D) => (D.img || D.draw || D.drawWall) && left(D.id) > 0) : []);
function recoPlace() {
  // 같은 종류면 정한 자리가 있는 것 먼저 (위 소품 칸이 모자라면 자리 없는 것만 가방에 남게)
  const pri = (D) => (RECO_ORDER[D.kind] ?? 5) * 2 + (RECO[D.id] || RECO_HOST[D.id] ? 0 : 1);
  const todo = unplaced().sort((a, b) => pri(a) - pri(b));
  if (!todo.length) return setMsg('놓을 물건이 없어요');
  let n = 0;
  for (const D of todo) {
    for (let k = left(D.id); k > 0; k--) {
      const first = left(D.id) === (S.embed.owned[D.id] || 0);
      const it = first && (RECO[D.id] || []).map((r) => ({ uid: -1, id: D.id, kind: D.kind === 'wall' ? 'wall' : 'furniture', rot: 0, flip: false, ...r })).find((c) => valid(c));
      if (it) {
        commit(() => S.items.push({ ...it, uid: S.uid++ }));
        S.embed?.onPlace?.(S.items.at(-1), D);
      } else {
        const host = RECO_HOST[D.id] && S.items.find((h) => h.id === RECO_HOST[D.id] && canHost(h) && !S.items.some((p) => p.on === h.uid && p.id === D.id));
        if (host) S.sel = host.uid; // autoPlace 는 고른 가구 위를 먼저 봄
        if (autoPlace(D.id) === undefined && left(D.id) === k) break; // 자리 없음
      }
      n++;
    }
  }
  S.sel = null;
  refreshPanel();
  refreshTut();
  const rest = unplaced().reduce((a, D) => a + left(D.id), 0);
  if (!n) return setMsg('더 놓을 자리가 없어요 — 책상·협탁·테이블을 더 놓으면 그 위에 올릴 수 있어');
  setMsg(`${n}개 놓았어요${rest ? ` · ${rest}개는 자리가 없어서 가방에 그대로` : ''} — 마음에 안 들면 끌어서 옮기고 [저장]`);
}
// 남은 개수 (꾸미기: 가진 수 − 놓은 수)
const left = (id) => (S.embed?.owned?.[id] || 0) - S.items.filter((i) => i.id === id).length;
// ── 오른쪽 패널 ──
const KINDS = [['floor', '가구'], ['rug', '러그'], ['wall', '벽'], ['top', '위에 올리기'], ['small', '바닥 소품']];
let tab = 'floor';
function thumb(D, px = 72) {
  const c = document.createElement('canvas');
  c.width = c.height = px; // 그릴 때부터 큰 크기로 (72 를 늘리면 깨짐 — 제작자 12/23 화장대)
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.scale(px / 72, px / 72);
  if (D.img) {
    const k = Math.min(64 / D.img.width, 64 / D.img.height);
    g.drawImage(D.img, 36 - (D.img.width * k) / 2, 36 - (D.img.height * k) / 2, D.img.width * k, D.img.height * k);
    return c;
  }
  const saved = ctx;
  ctx = g;
  g.save();
  const [w, d] = D.size || [1, 1];
  if (D.kind === 'wall') {
    const pw = w * TW() / 2, ph = (D.size[1]) * G.rowH, k = Math.min(60 / pw, 60 / ph);
    g.translate(36, 36);
    g.scale(k, k);
    D.drawWall(g, pw, ph);
  } else {
    const pw = (w + d) * TW() / 2, ph = (w + d) * TH() / 2 + (D.kind === 'rug' ? 0 : 150);
    const big = D.kind === 'top' || D.kind === 'small';
    const k = big ? 0.75 : Math.min(64 / pw, 64 / ph);
    g.translate(36 + (big ? 0 : ((w - d) * TW() / 4) * k), big ? 66 : 68);
    g.scale(k, k);
    D.draw(g, w, d);
  }
  g.restore();
  ctx = saved;
  return c;
}
function refreshPanel() {
  refreshTut();
  const reco = panel.querySelector('#r2-reco');
  if (reco) reco.hidden = !unplaced().length;
  const list = panel.querySelector('#r2-list');
  panel.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  list.innerHTML = '';
  for (const D of S.defs.values()) {
    if (D.kind !== tab) continue;
    if (!D.img && !D.draw && !D.drawWall) continue;
    const n = S.embed?.owned ? left(D.id) : null;
    if (n !== null && n <= 0 && !(S.embed.owned[D.id] > 0)) continue; // 없는 물건은 목록에서 빼기 (팬시숍에서 사면 생김)
    const b = document.createElement('button');
    b.className = 'r2-item' + (S.placing === D.id ? ' on' : '') + (n !== null && n <= 0 ? ' none' : '');
    b.append(thumb(D), Object.assign(document.createElement('span'), { textContent: D.name + (D.img ? '' : ' ·임시') + (n !== null ? ` · ${Math.max(0, n)}개` : '') }));
    b.onclick = () => {
      if (S.touchUI) return autoPlace(D.id); // 📱 폰: 누르면 화면 가운데 근처 빈 칸에 바로 놓고 선택
      S.placing = S.placing === D.id ? null : D.id;
      S.placeFlip = false;
      S.sel = null;
      refreshPanel();
      setMsg(S.placing ? `${D.name}: 방을 눌러 놓기 (F 뒤집기, Esc 그만)` : '');
    };
    list.appendChild(b);
  }
  const sel = S.items.find((i) => i.uid === S.sel);
  panel.querySelector('#r2-sel').textContent = sel ? `고른 것: ${def(sel).name}` : '물건을 누르면 고르기 · 끌어서 옮기기';
  panel.querySelector('#r2-flip').disabled = panel.querySelector('#r2-del').disabled = !sel;
  if (sel && NO_FLIP.has(sel.id)) panel.querySelector('#r2-flip').disabled = true;
  const rb = panel.querySelector('#r2-rot');
  rb.disabled = !sel || sel.kind !== 'furniture';
  rb.classList.toggle('dim', !!sel && sel.kind === 'furniture' && !canBack(sel.id)); // 뒷모습 그림 없으면 흐리게 (누르면 안내)
  rb.title = sel && !canBack(sel.id) ? '뒷모습 그림 준비 중 — 지금은 뒤집기만' : '↻ 4방향 돌리기 (R)';
}

async function loadImg(src) {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = src;
  });
}
// 관리자팀 그림(public/room2d/props.json) → 카탈로그 code 정의에 그림 붙이기 (칸·윗면 등 맞춤은 roomItems.js R2D 표)
async function loadAssets() {
  try {
    const r = await fetch('/room2d/props.json', { cache: 'no-cache' });
    if (r.ok) {
      const j = await r.json();
      const arr = Array.isArray(j) ? j : j.items || [];
      await Promise.all(arr.map(async (p) => {
        const code = ART2CODE[p.id];
        const D = code && S.defs.get(code);
        if (!D) return;
        const img = await loadImg(p.img || '/room2d/' + p.file);
        if (!img) return;
        D.img = img;
        if (p.back) D.backImg = await loadImg(p.back.startsWith('/') ? p.back : '/room2d/' + p.back); // ↻ 뒷모습 그림 (props.json "back": "props/<id>_back.png", 없으면 2방향)
        // 아래 가운데 anchor 는 위·바닥 소품에만 (바닥 가구·러그는 자리 마름모 앞 꼭짓점 공식)
        if (D.kind === 'top' || D.kind === 'small') D.anchor = p.anchor;
      }));
      S.real = [...S.defs.values()].some((D) => D.img);
    }
  } catch {}
  // 그림이 하나도 없으면 (시험 화면) 임시 코드 소품
  if (!S.real) {
    S.defs.clear();
    for (const D of TEMP) S.defs.set(D.id, D);
  }
  try {
    const r = await fetch('/room2d/room.json', { cache: 'no-cache' });
    if (r.ok) {
      const j = await r.json();
      const img = await loadImg(j.img);
      if (img) {
        G = { origin: j.origin || G.origin, tile: j.tile || G.tile, rowH: j.rowH || G.rowH };
        [VW, VH] = j.size || [img.width, img.height];
        for (const [wall, cells] of Object.entries(j.block || {})) for (const [u, v] of cells) S.wallBlock.add(`${wall}:${u}:${v}`);
        S.bg = { img, themes: j.themes || {}, theme: 'ribbon_pink', geo: parseGeo(j), base: { G, block: S.wallBlock } };
      }
    }
  } catch {}
}
// 📐 테마마다 그림이 달라 바닥 칸 자리가 조금씩 다름 (26번 방 틀) → room*.json "geo": { 테마: { origin, tile, rowH, block } }
//  없는 테마는 파일 맨 위 기본 좌표. 테마를 바꾸면 applyGeo 로 G · 막힌 벽 칸을 같이 바꿈 (소품은 칸 좌표라 그대로)
function parseGeo(j) {
  const out = {};
  for (const [t, g] of Object.entries(j.geo || {})) {
    const block = new Set();
    for (const [wall, cells] of Object.entries(g.block || j.block || {})) for (const [u, v] of cells) block.add(`${wall}:${u}:${v}`);
    out[t] = { G: { origin: g.origin || j.origin, tile: g.tile || j.tile, rowH: g.rowH || j.rowH }, block };
  }
  return out;
}
function applyGeo(theme) {
  const b = S.bg;
  if (!b?.base) return;
  const g = b.geo?.[theme] || b.base;
  G = g.G;
  S.wallBlock = g.block;
}
// 📐 방 크기 (기획 25 5-2): 8 = room.json · 10/12 = room-10/12.json (방 틀 그림이 없으면 코드로 그린 임시 방)
//  소품 좌표는 그대로 — 방은 뒤 꼭짓점 기준으로 앞·오른쪽으로만 늘어나서 (x, z) 칸이 같은 자리
const SIZES = {};
async function loadSize(n) {
  const c = { G: { ...G }, VW, VH, bg: null, block: new Set() };
  try {
    const r = await fetch(`/room2d/room-${n}.json`, { cache: 'no-cache' });
    if (r.ok) {
      const j = await r.json();
      c.G = { origin: j.origin, tile: j.tile, rowH: j.rowH };
      [c.VW, c.VH] = j.size;
      for (const [wall, cells] of Object.entries(j.block || {})) for (const [u, v] of cells) c.block.add(`${wall}:${u}:${v}`);
      const img = j.img ? await loadImg(j.img) : null;
      if (img) c.bg = { img, themes: j.themes || {}, theme: 'ribbon_pink', geo: parseGeo(j), base: { G: c.G, block: c.block } };
    }
  } catch {}
  return c;
}
async function applySize(n) {
  n = n === 10 || n === 12 ? n : 8;
  if (n === N) return false;
  SIZES[N] ||= { G: S.bg?.base?.G || G, VW, VH, bg: S.bg, block: S.bg?.base?.block || S.wallBlock };
  SIZES[n] ||= await loadSize(n);
  const c = SIZES[n];
  const theme = S.bg?.theme, geoTheme = S.bg?.geoTheme || theme;
  N = n;
  G = c.G;
  [VW, VH] = [c.VW, c.VH];
  S.bg = c.bg;
  S.wallBlock = c.block;
  if (cv) {
    cv.width = VW * Math.min(2, devicePixelRatio || 1);
    cv.height = VH * Math.min(2, devicePixelRatio || 1);
    cv.style.aspectRatio = `${VW}/${VH}`;
  }
  if (S.want) await applyWant(); // 🎨 고른 테마(그림·색 필터)를 새 크기 그림으로 다시
  else {
    const src = theme && S.bg?.themes?.[theme];
    if (src && S.bg.theme !== theme) {
      const img = await loadImg(src);
      if (img) Object.assign(S.bg, { img, theme, geoTheme: theme });
    }
    applyGeo(S.bg?.theme === theme ? geoTheme : S.bg?.theme);
  }
  return true;
}
// 🐛 제작자 12/14 '벚꽃 방에서 침대가 벽에 떠 있음': home.js 가 setTheme 을 기다리지 않고 부르는 사이 view()/edit() 의 applySize 가
//  S.bg 를 넓힌 방(10·12칸) 것으로 바꾸면, 8칸 그림이 10칸 방에 붙어 VW 로 늘려 그려짐 → 바닥이 1.25배 아래로, 가구는 그대로라 떠 보임
//  → 고른 테마는 S.want 에 적어 두고, 그림을 다 불러온 뒤 S.bg 가 그새 바뀌었으면 지금 크기 그림으로 다시 (색 필터 테마도 크기 바꿀 때 유지)
async function applyWant() {
  for (let i = 0; i < 4; i++) {
    const want = S.want, bg = S.bg;
    if (!want || !bg) return;
    if (bg.theme === want.id) return applyGeo(bg.geoTheme);
    const src = bg.themes?.[want.tint ? want.baseId : want.id];
    if (!src) return;
    const base = await loadImg(src);
    if (S.want !== want) return; // 그새 다른 테마를 고름 — 그쪽이 처리
    if (S.bg !== bg) continue; // 그새 방 크기가 바뀜 — 새 크기 그림으로 다시
    if (!base) return;
    let img = base;
    if (want.tint) {
      img = document.createElement('canvas');
      img.width = base.naturalWidth || base.width;
      img.height = base.naturalHeight || base.height;
      const x = img.getContext('2d');
      x.filter = want.filter || 'none';
      x.drawImage(base, 0, 0);
    }
    Object.assign(bg, { img, theme: want.id, geoTheme: want.tint ? want.baseId : want.id });
    return applyGeo(bg.geoTheme);
  }
}
// 큰 그림 1장 그려서 방에서 쓸 크기(화면 배율 2배까지)로 줄여 둠
async function makeDoll(outfit, expr, kScale = 1) {
  const c = document.createElement('canvas');
  c.width = BIG.w;
  c.height = BIG.h;
  await renderDoll(c, outfit, { size: 'big', expr });
  const k = Math.min(1, ((1.75 * TW()) / 1390) * (cv.width / VW) * 1.25 * kScale);
  const sm = document.createElement('canvas');
  sm.width = Math.ceil(BIG.w * k);
  sm.height = Math.ceil(BIG.h * k);
  const g = sm.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(c, 0, 0, sm.width, sm.height);
  return { img: sm, k };
}
const NANA_LOOK = {
  skin: '#c98b5e', hair: '#ffe38a', hairStyle: 'twin', makeup: { ...DEFAULT_MAKEUP, lens: { shape: 'star', color: '#4aa3ff' } },
  top: { id: 'crop', color: '#8a5533' }, bottom: { id: 'shorts', color: '#8a5533' }, shoes: { id: 'legwarmer', color: '#fff3c4' }, acc: { id: 'ribbon_brown', color: '#8a5533' }, hand: { id: 'bear_bag' },
};
async function makeNana() {
  Object.assign(S.nana, await makeDoll(NANA_LOOK));
}
// 성능 시험: ?room2d=1&crowd=8 → 나나 포함 8명이 방 안을 돌아다님
async function makeCrowd(n) {
  const SK = ['#ffe6d8', '#f6c7a8', '#e0a47a', '#c98b5e', '#8a5533'], HC = ['#ffe38a', '#3a2a33', '#b0703f', '#ff7fbf', '#c9a0ff'], HS = ['twin', 'long', 'bob', 'bun'];
  const SETS = [
    { top: { id: 'tee', color: '#ff7fbf' }, bottom: { id: 'skirt', color: '#ffffff' }, shoes: { id: 'boots', color: '#ff7fbf' } },
    { top: { id: 'heart_tee', color: '#ffffff' }, bottom: { id: 'pleats', color: '#ff7fbf' }, shoes: { id: 'platform', color: '#2b2230' } },
    { top: NANA_LOOK.top, bottom: NANA_LOOK.bottom, shoes: NANA_LOOK.shoes },
  ];
  const b = blocked();
  for (let i = 1; i < n; i++) {
    const look = { skin: SK[i % 5], hair: HC[i % 5], hairStyle: HS[i % 4], makeup: DEFAULT_MAKEUP, ...SETS[i % 3] };
    let x, z;
    do { x = Math.floor(Math.random() * N); z = Math.floor(Math.random() * N); } while (b.has(`${x},${z}`));
    const p = { x: x + 0.5, z: z + 0.5, path: [], face: 1, t: 0, wander: true, idle: Math.random() * 2, ...(await makeDoll(look)) };
    S.people.push(p);
  }
}

const CSS = `
    .r2-root{display:flex;font-family:sans-serif;color:#3a2a33}
    #r2-stage{flex:1;min-width:0;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 40%,#fff7fb,#ffe0ee);touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
    #r2-stage canvas{max-width:100%;max-height:100%;touch-action:none;object-fit:contain}
    #r2-side{width:300px;flex:none;display:flex;flex-direction:column;background:#fff;border-left:2px solid #ffd1e6;box-sizing:border-box}
    .r2-root.view #r2-side{display:none}
    #r2-side .hd{padding:12px 14px 6px}
    #r2-tabs{display:flex;flex-wrap:wrap;gap:4px;padding:0 10px}
    #r2-tabs button,#r2-act button{border:2px solid #f3c2da;background:#fff;border-radius:999px;padding:5px 10px;font-size:12px;cursor:pointer;color:#3a2a33}
    #r2-tabs button.on{border-color:#ff4fa0;background:#ffe3ef}
    #r2-act button.main{background:#ff4fa0;border-color:#ff4fa0;color:#fff;font-weight:bold}
    #r2-list{flex:1;overflow:auto;display:grid;grid-template-columns:repeat(3,1fr);gap:6px;padding:10px;align-content:start}
    .r2-item{display:flex;flex-direction:column;align-items:center;gap:2px;border:2px solid #f6d6e6;background:#fffafd;border-radius:12px;padding:4px;font-size:12px;line-height:1.25;cursor:pointer;color:#3a2a33}
    .r2-item.on{border-color:#ff4fa0;box-shadow:0 0 0 3px #ffd1e6}
    .r2-item.none{opacity:.45}
    #r2-act{display:flex;flex-wrap:wrap;gap:6px;padding:10px;border-top:2px solid #ffd1e6}
    #r2-act button:disabled{opacity:.4}
    #r2-reco{display:block;margin:6px 12px 0;width:calc(100% - 24px);padding:8px;border-radius:999px;border:2px dashed #ff8cc1;background:#fff;color:#e0287a;font:700 14px Jua,sans-serif}
    #r2-reco[hidden]{display:none}
    #r2-side .r2-hic{width:26px;height:26px;object-fit:contain;vertical-align:-7px;margin-right:6px}
    #r2-act .r2-bic{width:18px;height:18px;object-fit:contain;vertical-align:-4px;margin-right:3px}
    #r2-tut{margin:6px 12px 0;padding:7px 10px;border-radius:12px;background:#fff0f6;border:2px solid #ff8cc1;color:#b0245f;font:700 13px/1.35 Jua,sans-serif}
    #r2-tut[hidden]{display:none}
    @media (hover:none) and (pointer:coarse){#r2-act kbd{display:none}}
    #r2-act kbd{font:inherit;opacity:.7}
    #r2-msg{font-size:12px;color:#c0306e;min-height:16px;padding:0 12px 8px}
    #r2-sel{font-size:12px;color:#8a6a7a;padding:8px 12px 0}
    #room2d-layer{position:fixed;inset:0;z-index:0;background:#ffd6e2}
    #r2-stage{position:relative}
    .r2-nospot{position:absolute;left:50%;top:42%;transform:translate(-50%,-50%);padding:10px 18px;border-radius:16px;background:rgba(43,34,48,.92);color:#fff;font:800 15px Jua,sans-serif;box-shadow:0 0 0 2px #ff6fb5;pointer-events:none;z-index:5;white-space:nowrap}
    #r2-ctl{position:absolute;z-index:3;display:none;flex-direction:column;gap:4px;padding:6px;background:rgba(255,255,255,.94);border:2px solid #ffb3d1;border-radius:16px;box-shadow:0 4px 12px rgba(0,0,0,.15);touch-action:manipulation}
    #r2-ctl .r2c-arrows,#r2-ctl .r2c-acts{display:flex;gap:4px;justify-content:center}
    #r2-ctl button{min-width:46px;height:46px;border:2px solid #f3c2da;background:#fff;border-radius:12px;font-size:22px;padding:0}
    #r2-ctl button.ok{background:#ffe3ef;border-color:#ff4fa0}
    #r2-act button.dim,#r2-ctl button.dim{opacity:.45;filter:grayscale(1)}
    #room2d-layer.edit{z-index:15}
    #room2d-layer.hidden{display:none}
    @media (max-width:760px){#r2-ctl{padding:4px;gap:3px}#r2-ctl button{min-width:38px;height:38px;font-size:18px;border-radius:10px}.r2-root{flex-direction:column}#r2-side{width:auto;height:46vh;border-left:0;border-top:2px solid #ffd1e6}}
    /* 토스 작은 폰(360×640·740): 소품 목록이 0줄이 되고 아래 단추가 잘리던 것 (토스 검토 20261217-17) */
    @media (max-width:760px){#r2-stage{min-height:0;overflow:hidden}#r2-act kbd{display:none}#r2-act{flex-wrap:nowrap;overflow-x:auto;padding:8px 10px;scrollbar-width:none}#r2-act button{flex:none;font-size:13px}#r2-tabs{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}#r2-tabs button{flex:none;font-size:13px}#r2-sel:empty{display:none}}
    @media (max-width:760px) and (max-height:780px){#r2-side{height:58vh}#r2-side .hd{padding:8px 12px 2px}#r2-side .r2-sub{display:none}#r2-tut{margin:4px 10px 0;padding:5px 9px}#r2-reco{margin:4px 10px 0;padding:6px}#r2-list{padding:6px 10px;min-height:96px}#r2-msg{min-height:0;padding:0 12px 4px}}`;
let root = null, loaded = null;
// 화면 만들기 (한 번). standalone = ?room2d=1 시험 화면(전체 화면·브라우저 저장), 아니면 게임 위 레이어
async function build(standalone) {
  if (root) return loaded;
  S.standalone = standalone;
  S.touchUI = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches; // 📱 손가락 기기 = 쉬운 배치
  const css = document.createElement('style');
  css.textContent = CSS;
  document.head.appendChild(css);
  root = document.createElement('div');
  root.className = 'r2-root';
  if (standalone) {
    document.body.innerHTML = '';
    document.body.style.cssText = 'margin:0;height:100vh;overflow:hidden;background:#fff0f6';
    root.style.cssText = 'height:100vh';
  } else {
    root.id = 'room2d-layer';
    root.classList.add('hidden');
  }
  const stage = document.createElement('div');
  stage.id = 'r2-stage';
  cv = document.createElement('canvas');
  stage.appendChild(cv);
  S.pz = cssPinch(cv, { enabled: () => S.mode === 'view' }); // 내 방 · 남의 방 보기에서만 (꾸미기는 1배)
  ctx = cv.getContext('2d');
  panel = document.createElement('div');
  panel.id = 'r2-side';
  panel.innerHTML = `<div class="hd"><b><img class="r2-hic" src="/icons/ui-home.webp" alt="" draggable="false">${standalone ? '2D 쿼터뷰 방 시험' : '방 꾸미기'}</b><div class="r2-sub" style="font-size:12px;color:#8a6a7a;margin-top:4px">${standalone ? '소품 고르고 방을 눌러 놓기 · 바닥 누르면 나나가 걸어가요' : '소품 고르고 방을 눌러 놓기 · 끌어서 옮기기 · 손님은 저장한 모습을 봐요'}</div></div>
    <div id="r2-tut" hidden></div>
    <button id="r2-reco" hidden>추천 자리에 한 번에 놓기</button>
    <div id="r2-tabs">${KINDS.map(([k, n]) => `<button data-tab="${k}">${n}</button>`).join('')}</div>
    <div id="r2-list"></div>
    <div id="r2-sel"></div>
    <div id="r2-act">${standalone ? '' : '<button id="r2-save" class="main"><img class="r2-bic" src="/icons/ui-roomsave.webp" alt="" draggable="false">저장</button><button id="r2-exit">나가기</button>'}<button id="r2-flip">뒤집기<kbd> (F)</kbd></button><button id="r2-rot">돌리기<kbd> (R)</kbd></button><button id="r2-del">치우기<kbd> (Del)</kbd></button><button id="r2-undo">되돌리기<kbd> (Ctrl+Z)</kbd></button>${standalone ? '<button id="r2-reset">처음 방으로</button>' : ''}</div>
    <div id="r2-msg"></div>`;
  root.append(stage, panel);
  // 게임 위 레이어는 body 맨 앞 (뒤에 오는 HUD·창들이 모두 그 위에 보이게 — 3D 캔버스는 위치 없는 요소라 레이어 아래). 꾸미기 땐 HUD 위로(.edit)
  if (standalone) document.body.appendChild(root);
  else document.body.prepend(root);
  msgEl = panel.querySelector('#r2-msg');
  panel.querySelector('#r2-tabs').onclick = (e) => {
    const b = e.target.closest('[data-tab]');
    if (!b) return;
    tab = b.dataset.tab;
    refreshPanel();
  };
  panel.querySelector('#r2-flip').onclick = flipSel;
  panel.querySelector('#r2-rot').onclick = rotateSel;
  panel.querySelector('#r2-del').onclick = deleteSel;
  panel.querySelector('#r2-undo').onclick = undo;
  panel.querySelector('#r2-reco').onclick = recoPlace;
  panel.querySelector('#r2-reset')?.addEventListener('click', () => commit(() => {
    S.items = [];
    S.uid = 1;
    S.sel = null;
    starter();
  }));
  panel.querySelector('#r2-save')?.addEventListener('click', saveEdit);
  panel.querySelector('#r2-exit')?.addEventListener('click', exitEdit);
  loaded = loadAssets().then(() => {
    // 바탕 그림 크기가 정해진 뒤 캔버스 크기 (비율이 어긋나지 않게)
    cv.width = VW * Math.min(2, devicePixelRatio || 1);
    cv.height = VH * Math.min(2, devicePixelRatio || 1);
    cv.style.aspectRatio = `${VW}/${VH}`;
    bind();
    let last = performance.now();
    const loop = (t) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      if (S.mode !== 'off') {
        if (S.standalone) for (const p of S.people) step(dt, p);
        render();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  });
  return loaded;
}
function setItems(layout) {
  S.items = (layout?.items || []).map((it) => ({ ...it }));
  S.uid = Math.max(0, ...S.items.map((i) => i.uid)) + 1;
  S.sel = S.placing = S.hover = S.drag = null;
}
// 게임에서 쓰는 레이어
// ✨ 소품 특수 동작 갈고리 (개발 2팀 src/propFx.js — 라바 램프·데코폰·앉기). 구경 모드에서만
export function setPropFx(fx) {
  S.fx = fx;
}
function fxApi() {
  return { items: S.items, hits: S.hits || [], def, dims, cellsOf, seatCellsOf, blocked, findPath, N, TW: TW(), TH: TH(), iso, getMe: () => S.opts.getMe?.(), people: () => S.opts.getPeople?.() || [], walk: (p) => S.opts.onWalk?.(p), toast: (t) => S.opts.onToast?.(t) };
}
// 🎀 팬시숍 그림 카드용 (제작자 12/11 "루루팬시숍 그림 없이 구매") — 꾸미기 목록과 같은 썸네일 (그림 못 불러왔으면 null)
export function itemThumb(code, px = 96) {
  const D = S.defs.get(code);
  if (!D) return null;
  return thumb(D, px);
}
export const room2d = {
  get visible() {
    return !!root && S.mode !== 'off';
  },
  get editing() {
    return S.mode === 'edit';
  },
  // 👀 구경 모드: opts = { layout, getPeople(), getMe(), onWalk(path), onTapItem(it, def), onTapPerson(p), onToast(t) }
  async view(opts) {
    await build(false);
    await applySize(opts.size);
    S.opts = opts;
    S.embed = null;
    S.mode = 'view';
    setItems(toRoom2D(opts.layout).layout);
    root.classList.remove('hidden', 'edit');
    root.classList.add('view');
  },
  setLayout(layout, size) {
    if (S.mode !== 'view') return;
    const go = () => setItems(toRoom2D(layout).layout);
    if (size && size !== N) applySize(size).then(go);
    else go();
  },
  get size() {
    return N;
  },
  // 🏠 모델하우스 (기획 25 5-2 '사기 전 체험'): 넓힌 방에 내 소품 그대로 놓아 보기 — 화면만 바꾸고 저장 안 함, n = 0 이면 원래 크기로
  async previewSize(n, back) {
    await build(false);
    await applySize(n || back);
  },
  // 🎨 꾸미기 모드 (방 주인만): embed = { layout, owned, onSave(layout) → {ok}|{conflict}|{ok:false,message}, onClose() }
  async edit(embed) {
    await build(false);
    await applySize(embed.size);
    S.embed = embed;
    S.mode = 'edit';
    S.pz?.reset(); // 꾸미기는 1배로
    setItems(toRoom2D(embed.layout).layout);
    S.undo = [];
    S.dirty = false;
    root.classList.remove('hidden', 'view');
    root.classList.add('edit');
    setMsg('');
    S.startSnap = snapshot();
    // ✨ 놓아 보기: 산 적 없는 물건을 반투명 '체험 중'으로 바로 놓고 고름 (옮기기·돌리기 OK, 저장은 막힘)
    if (embed.trial && !autoPlace(embed.trial, true)) {
      refreshPanel();
      return false;
    }
    if (embed.trial) setMsg(S.trialHint || '체험 중 — 끌거나 화살표로 옮기고 [뒤집기]·[돌리기]로 돌려 봐요 (저장은 구매 후에)');
    S.trialHint = null;
    refreshPanel();
    return true;
  },
  close() {
    if (S.mode === 'edit') S.embed?.onClose?.();
  },
  // ✨ 체험 끝: 체험 물건(과 그 위 소품) 치우기. 돌려줌 = 체험 말고도 바꾼 게 남았는지
  trialRemove() {
    const gone = new Set(S.items.filter((i) => i.trial).map((i) => i.uid));
    S.items = S.items.filter((i) => !gone.has(i.uid) && !gone.has(i.on));
    if (gone.has(S.sel)) S.sel = null;
    refreshPanel();
    return snapshot() !== S.startSnap;
  },
  // ✨ 체험 중 구매 성공: '체험 중' 표시만 떼고 그 자리 그대로 저장
  async trialKeep() {
    for (const i of S.items) delete i.trial;
    return S.mode === 'edit' && S.embed ? saveEdit() : null;
  },
  // 🎨 홈피 테마 = 방 빈 그림 (같은 구도·크기라 좌표 그대로) — ribbon_pink · black_gyaru · y2k_glitter
  async setTheme(id) {
    await build(false);
    if (!S.bg?.themes?.[id]) return;
    S.want = { id };
    await applyWant();
  },
  // 🎨 그림이 아직 없는 테마(코인·고급 테마) 임시: 다른 테마 빈 방 그림에 색 필터를 입혀 배경만 바꿈 — 캐릭터·가구는 그대로 (2팀 themeShop.js)
  async setThemeTint(id, baseId, filter) {
    await build(false);
    if (!S.bg?.themes?.[baseId]) return;
    S.want = { id, tint: true, baseId, filter };
    await applyWant();
  },
  // 📸 캡처 전용 당겨 보기: 칸 (x, z) 를 가운데에 k배 — 캔버스 해상도도 k배로 올리고 사람 그림을 다시 만듦 (흐리지 않게)
  shotView(k, x, z, dy = 0) {
    const [cx, cy] = iso(x, z);
    S.shotView = { k, cx, cy: cy + dy };
    const r = Math.min(2, devicePixelRatio || 1) * k;
    cv.width = VW * r;
    cv.height = VH * r;
    S.dolls.clear();
  },
  hide() {
    S.mode = 'off';
    S.pz?.reset();
    root?.classList.add('hidden');
  },
};
// 📸 사진 모드: 방 한 장 (이름표·말풍선 없이, 준 사람만). people = [{key,x,z,outfit,expr}] → VW×VH 캔버스
export async function roomSnapshot(people = []) {
  await loaded;
  for (const p of people) {
    const key = JSON.stringify(p.outfit || {}) + (p.expr || '');
    if (!S.dolls.get(key)?.img) S.dolls.set(key, await makeDoll(p.outfit || {}, p.expr, 2));
  }
  const keep = { cv, ctx, mode: S.mode, opts: S.opts, sel: S.sel, placing: S.placing, hover: S.hover, drag: S.drag, hits: S.hits };
  const c = document.createElement('canvas');
  c.width = VW;
  c.height = VH;
  cv = c;
  ctx = c.getContext('2d');
  S.mode = 'view';
  S.opts = { getPeople: () => people.map((p) => ({ ...p, label: null, bubble: null })) };
  S.sel = S.placing = S.hover = S.drag = null;
  try {
    render();
  } finally {
    ({ cv, ctx } = keep);
    Object.assign(S, { mode: keep.mode, opts: keep.opts, sel: keep.sel, placing: keep.placing, hover: keep.hover, drag: keep.drag, hits: keep.hits });
  }
  return { canvas: c, size: [VW, VH], cellToPx: (x, z) => iso(x, z), tile: TW() };
}
async function saveEdit() {
  if (S.items.some((i) => i.trial)) return setMsg('체험 중인 물건이 있어서 저장할 수 없어요 — [구매하기]하거나 체험을 끝내요'), { ok: false };
  const btn = panel.querySelector('#r2-save');
  btn.disabled = true;
  setMsg('저장하는 중…');
  const res = await S.embed.onSave(toLayout()).catch(() => ({ ok: false, message: '저장 못 했어요 (연결 확인)' }));
  refreshTut();
  btn.disabled = false;
  if (res?.ok) {
    S.dirty = false;
    setMsg('저장했어요 — 손님 화면에도 바로 보여요');
  } else if (res?.conflict) setMsg('다른 기기에서 먼저 저장했어요. 나갔다가 다시 꾸며 주세요');
  else setMsg(res?.message || '저장 못 했어요');
  return res;
}
function exitEdit() {
  const onlyTrial = S.items.some((i) => i.trial) && JSON.stringify(S.items.filter((i) => !i.trial && !S.items.find((h) => h.trial && h.uid === i.on))) === S.startSnap;
  if (S.dirty && !onlyTrial && !confirm('저장하지 않고 나갈까요? (꾸민 것은 사라져요)')) return;
  S.embed?.onClose?.();
}
// ?room2d=1 시험 화면
export async function runRoom2d() {
  await build(true);
  S.mode = 'edit';
  if (!load()) starter();
  refreshPanel();
  S.people = [S.nana];
  makeNana();
  const crowd = +new URLSearchParams(location.search).get('crowd') || 0;
  if (crowd > 1) makeCrowd(Math.min(16, crowd));
  window.__room2d = { S, save, undo, valid, render, G: () => G, toRoom2D, autoPlace, dims, canBack, rotateSel, flipSel, cv: () => cv, iso, TW, TH, wallPt, setTheme: (id) => room2d.setTheme(id), applySize }; // setTheme·applySize: 테마별 벽 칸 점검(12/16) // 2팀 소품 점검(12/16)도 씀
}
