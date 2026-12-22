// 🎀 리본룸 — 내 방 장면 + 방 꾸미기 편집기 (기획 docs/plan/10-리본룸-전환.md 2·3번)
// - 앞 두 면이 열린 미니어처 방: 바닥 8×8칸(1칸=1m), 뒷벽·왼벽 각 가로 8칸 × 세로 4칸, 왼벽 창문 고정
// - 고정 사선 카메라, 확대 2단계(전체/가까이)
// - 배치 JSON (기획 9-1 / server-api 7번):
//   { floor, wallpaper, items:[ 가구 {uid,id,kind:'furniture',x,z,rot} · 소품 {uid,id,kind:'prop',on:가구uid,slot}
//                               · 벽 {uid,id,kind:'wall',wall:'back'|'left',u,v} ] }
//   가구 x,z = 차지한 칸 중 왼쪽 위 칸(0~7), rot 0~3(90°씩) / 벽 u = 가로 칸(0~7), v = 세로 칸(0~3, 아래부터)
// - 지금은 브라우저 저장(localStorage). 서버 save_room/get_room 은 다음 단계에서 붙임
// - 모양은 1차 코드 도형 (기획 8번). 목록·가격은 roomItems.js
import * as THREE from 'three';
import { mat, mesh, heartGeometry } from './util.js';
import { ROOM_ITEMS, DEFAULT_FLOOR, DEFAULT_WALLPAPER, startLayout, startOwned, isOpen } from './roomItems.js';
import { blockedCells } from './room2d.js';

export const ROOM_N = 8;
const HALF = ROOM_N / 2;
const WALL_H = 3.2;
const WALL_ROWS = 4;
const ROW_H = WALL_H / WALL_ROWS; // 0.8m
const KEY = 'garu-room-v2';
const INV_KEY = 'garu-room-inv-v1';
const UNDO_MAX = 30;
// 왼벽 창문이 차지하는 벽 칸 (고정)
const WINDOW_CELLS = new Set(['left:5:1', 'left:6:1', 'left:5:2', 'left:6:2']);

// 가구 위 소품 놓는 지점 (가구 중심 기준 [x,y,z], 앞 = +z) — 개수는 roomItems 의 slots 와 같아야 함
const SLOTS = {
  FUR_Nightstand_A: [[0, 0.62, 0]],
  FUR_Desk_Pink_A: [[-0.62, 0.78, -0.1], [0, 0.78, -0.15], [0.62, 0.78, -0.1]],
  FUR_Vanity_Light_A: [[-0.65, 0.78, 0.08], [0, 0.78, 0.14], [0.65, 0.78, 0.08]],
  FUR_Shelf_Arch_A: [[0, 0.5, 0.06], [0, 1.2, 0.06], [0, 2.02, 0]],
  FUR_Bookcase_Plant_A: [[-0.48, 0.52, 0.06], [0.48, 0.52, 0.06], [-0.48, 1.2, 0.06], [0.48, 1.2, 0.06]],
  FUR_Table_Cloud_A: [[-0.38, 0.56, 0], [0.38, 0.56, 0]],
  FUR_Vanity_Hollywood_A: [[-0.66, 0.8, 0.12], [-0.22, 0.8, 0.16], [0.22, 0.8, 0.16], [0.66, 0.8, 0.12]],
  FUR_NailTable_A: [[-0.58, 0.76, 0.02], [0, 0.76, -0.12], [0.58, 0.76, 0.02]],
};

const C = { pink: '#ff9ec4', hot: '#ff4fa0', cream: '#fff6ea', white: '#ffffff', brown: '#b0703f', mint: '#bfe8d0', green: '#6cc957', sky: '#9ad8ff', lilac: '#c9a0ff', yellow: '#ffe38a' };

// ── 텍스처 ─────────────────────────────────
function floorTexture(f) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  const s = 512 / ROOM_N;
  for (let i = 0; i < ROOM_N; i++) for (let j = 0; j < ROOM_N; j++) {
    g.fillStyle = (i + j) % 2 ? f.b : f.a;
    g.fillRect(i * s, j * s, s, s);
  }
  if (f.name !== '구름 카펫') {
    g.strokeStyle = 'rgba(255,255,255,0.6)';
    g.lineWidth = 3;
    for (let i = 0; i <= ROOM_N; i++) {
      g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, 512); g.stroke();
      g.beginPath(); g.moveTo(0, i * s); g.lineTo(512, i * s); g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function wallTexture(w) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = w.a;
  g.fillRect(0, 0, 512, 256);
  g.fillStyle = w.b;
  if (w.cloud) {
    for (let k = 0; k < 14; k++) {
      const x = (k * 97) % 512, y = 30 + ((k * 53) % 200);
      for (const [dx, r] of [[0, 18], [16, 14], [-16, 13]]) { g.beginPath(); g.arc(x + dx, y, r, 0, Math.PI * 2); g.fill(); }
    }
  } else if (w.leopard) {
    for (let k = 0; k < 60; k++) {
      const x = (k * 71) % 512, y = (k * 37) % 256;
      g.beginPath(); g.ellipse(x, y, 9, 6, k, 0, Math.PI * 2); g.fill();
    }
  } else if (w.a !== w.b) {
    for (let x = 0; x < 512; x += 32) g.fillRect(x, 0, 16, 256);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(2, 1);
  return t;
}

// ── 모양 (1차 코드 도형) ── 원점: 가구=바닥 가운데 / 소품=닿는 면 가운데 / 벽 장식=벽면 가운데, 앞 = +z
function buildModel(id) {
  const g = new THREE.Group();
  const add = (geo, color, x, y, z) => {
    const m = mesh(geo, color, x, y, z);
    g.add(m);
    return m;
  };
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const Cy = (r1, r2, h, n = 14) => new THREE.CylinderGeometry(r1, r2, h, n);
  const S = (r) => new THREE.SphereGeometry(r, 12, 10);
  const glow = (geo, color, x, y, z) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color }));
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  const heart = (size, depth, color, x, y, z, lit) => {
    const h = new THREE.Mesh(heartGeometry(size, depth), lit ? new THREE.MeshBasicMaterial({ color }) : mat(color));
    h.position.set(x, y, z);
    g.add(h);
    return h;
  };
  const bow = (r, len, color, x, y, z, sx = 0.12) => {
    for (const s of [-1, 1]) {
      const b = add(new THREE.ConeGeometry(r, len, 4), color, x + r * 0.9 * s, y, z);
      b.rotation.z = (Math.PI / 2) * s;
      b.scale.z = sx * 2;
    }
  };
  switch (id) {
    // ── 가구
    case 'FUR_Bed_Heart_A':
      add(B(1.9, 0.35, 2.9), C.cream, 0, 0.25, 0);
      add(B(1.8, 0.22, 2.8), C.white, 0, 0.52, 0);
      add(B(1.86, 0.08, 1.9), '#ffc2dd', 0, 0.66, 0.45);
      for (let k = 0; k < 4; k++) add(B(1.87, 0.085, 0.12), C.pink, 0, 0.665, -0.3 + k * 0.4);
      add(B(1.9, 1.1, 0.12), C.cream, 0, 0.55, -1.42);
      heart(0.55, 0.18, C.hot, 0, 0.85, -1.1).rotation.x = -0.3;
      for (const x of [-0.45, 0.45]) add(B(0.5, 0.16, 0.36), C.white, x, 0.72, -1.0);
      break;
    case 'FUR_Nightstand_A':
      add(B(0.8, 0.6, 0.7), C.cream, 0, 0.3, 0);
      for (const y of [0.18, 0.42]) heart(0.12, 0.03, C.pink, 0, y, 0.36);
      break;
    case 'FUR_Desk_Pink_A':
      add(B(1.9, 0.08, 0.9), C.cream, 0, 0.74, 0);
      for (const x of [-0.85, 0.85]) add(B(0.18, 0.72, 0.8), C.cream, x, 0.36, 0);
      add(B(0.5, 0.5, 0.75), C.pink, 0.6, 0.35, 0.02);
      heart(0.14, 0.03, C.white, 0.6, 0.4, 0.4);
      break;
    case 'FUR_Chair_Heart_A':
      add(Cy(0.28, 0.28, 0.08, 16), C.pink, 0, 0.48, 0);
      add(Cy(0.04, 0.04, 0.45, 8), '#e8eef8', 0, 0.23, 0);
      add(Cy(0.25, 0.25, 0.03, 12), '#e8eef8', 0, 0.03, 0);
      heart(0.55, 0.1, C.pink, 0, 0.85, -0.22);
      break;
    case 'FUR_Rug_Ribbon_A': {
      const r = add(Cy(1, 1, 0.03, 32), '#fff6f0', 0, 0.02, 0);
      r.scale.set(0.95, 1, 1.4);
      r.castShadow = false;
      const b1 = add(new THREE.ConeGeometry(0.25, 0.45, 4), C.hot, -0.22, 0.05, 0);
      b1.rotation.set(Math.PI / 2, 0, Math.PI / 2);
      const b2 = add(new THREE.ConeGeometry(0.25, 0.45, 4), C.hot, 0.22, 0.05, 0);
      b2.rotation.set(Math.PI / 2, 0, -Math.PI / 2);
      b1.scale.y = b2.scale.y = 1;
      b1.scale.z = b2.scale.z = 0.15;
      break;
    }
    case 'FUR_Vanity_Light_A':
      add(B(1.9, 0.08, 0.8), C.cream, 0, 0.74, 0);
      for (const x of [-0.8, 0.8]) add(B(0.3, 0.72, 0.7), C.cream, x, 0.36, 0);
      glow(new THREE.CircleGeometry(0.42, 24), '#e8f7ff', 0, 1.35, -0.32);
      add(new THREE.TorusGeometry(0.44, 0.04, 8, 28), C.pink, 0, 1.35, -0.34);
      add(B(0.1, 0.5, 0.06), C.pink, 0, 0.95, -0.34);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        glow(S(0.045), '#fff3a8', Math.cos(a) * 0.5, 1.35 + Math.sin(a) * 0.5, -0.3);
      }
      break;
    case 'FUR_Shelf_Arch_A':
      add(B(0.9, 1.9, 0.6), C.pink, 0, 0.95, -0.05);
      add(B(0.76, 1.75, 0.5), '#ffe8f2', 0, 0.95, 0.02);
      add(new THREE.CylinderGeometry(0.45, 0.45, 0.6, 16, 1, false, -Math.PI / 2, Math.PI), C.pink, 0, 1.9, -0.05).rotation.x = Math.PI / 2;
      for (const y of [0.45, 1.15]) add(B(0.78, 0.05, 0.52), C.cream, 0, y, 0.02);
      break;
    case 'FUR_Bookcase_Plant_A':
      add(B(1.9, 1.5, 0.6), C.cream, 0, 0.75, -0.05);
      add(B(1.78, 1.36, 0.5), '#eaf7ee', 0, 0.75, 0.02);
      for (const y of [0.47, 1.15]) add(B(1.8, 0.05, 0.52), C.cream, 0, y, 0.02);
      add(B(0.04, 1.4, 0.52), C.cream, 0, 0.75, 0.02);
      for (let k = 0; k < 5; k++) add(S(0.16), k % 2 ? C.green : '#8fd694', -0.7 + k * 0.35, 1.58, -0.05);
      break;
    case 'FUR_Wardrobe_Heart_A':
      add(B(1.8, 2.1, 0.8), '#ffd1e6', 0, 1.05, 0);
      add(B(0.03, 1.9, 0.82), C.pink, 0, 1.05, 0.01);
      for (const x of [-0.45, 0.45]) heart(0.25, 0.05, C.hot, x, 1.45, 0.42);
      break;
    case 'FUR_Table_Cloud_A':
      for (const [x, z, r] of [[0, 0, 0.62], [-0.38, 0.1, 0.42], [0.38, -0.08, 0.45]]) add(Cy(r, r, 0.08, 20), C.cream, x, 0.5, z);
      add(Cy(0.08, 0.08, 0.5, 8), C.cream, 0, 0.25, 0);
      break;
    case 'FUR_Cushion_Flower_A':
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        add(S(0.2), '#b6e88a', Math.cos(a) * 0.2, 0.14, Math.sin(a) * 0.2).scale.y = 0.6;
      }
      add(S(0.16), C.white, 0, 0.2, 0).scale.y = 0.6;
      break;
    case 'FUR_Lamp_Ribbon_A':
      add(Cy(0.22, 0.26, 0.06, 16), C.brown, 0, 0.03, 0);
      add(Cy(0.03, 0.03, 1.5, 8), C.brown, 0, 0.78, 0);
      add(new THREE.ConeGeometry(0.32, 0.36, 16, 1, true), C.cream, 0, 1.6, 0);
      glow(S(0.1), '#fff3a8', 0, 1.5, 0);
      bow(0.08, 0.16, C.hot, 0, 1.4, 0.3);
      break;
    case 'FUR_Vanity_Hollywood_A': {
      add(B(1.9, 0.08, 0.8), C.white, 0, 0.76, 0);
      add(B(1.9, 0.7, 0.7), '#fff0f6', 0, 0.38, -0.02);
      for (const x of [-0.48, 0.48]) {
        add(B(0.86, 0.26, 0.04), C.pink, x, 0.52, 0.33);
        add(S(0.035), '#ffd54a', x, 0.52, 0.36);
      }
      // 거울 + 전구 테두리 (빛)
      add(B(1.5, 1.05, 0.08), C.white, 0, 1.38, -0.32);
      glow(B(1.32, 0.88, 0.02), '#eaf7ff', 0, 1.38, -0.27);
      for (let i = 0; i < 6; i++) for (const y of [0.87, 1.89]) glow(S(0.055), '#fff3a8', -0.62 + i * 0.248, y, -0.26);
      for (let j = 1; j < 4; j++) for (const x of [-0.72, 0.72]) glow(S(0.055), '#fff3a8', x, 0.87 + j * 0.255, -0.26);
      heart(0.22, 0.04, C.hot, 0, 2.0, -0.28);
      break;
    }
    case 'FUR_NailTable_A':
      add(B(1.9, 0.07, 0.75), '#ffe3ef', 0, 0.74, 0);
      for (const x of [-0.85, 0.85]) for (const z of [-0.3, 0.3]) add(Cy(0.03, 0.03, 0.72, 8), C.white, x, 0.36, z);
      add(B(0.5, 0.03, 0.34), C.white, 0, 0.785, 0.14); // 손 받침 쿠션
      add(Cy(0.12, 0.12, 0.08, 16), '#ffb3d1', 0, 0.82, 0.14).scale.set(1.6, 1, 1);
      for (let k = 0; k < 5; k++) {
        add(Cy(0.025, 0.03, 0.08, 8), ['#ff4f7a', '#ff9ec4', '#c9a0ff', '#7fd0ff', '#ffd54a'][k], 0.55 + (k % 3) * 0.08, 0.82, -0.25 + Math.floor(k / 3) * 0.09);
        add(Cy(0.012, 0.012, 0.05, 6), '#3a2a33', 0.55 + (k % 3) * 0.08, 0.885, -0.25 + Math.floor(k / 3) * 0.09);
      }
      break;
    // ── 작은 소품 (높이 0.1~0.4m)
    case 'PROP_Memo_Strawberry_A':
      add(B(0.2, 0.06, 0.2), C.white, 0, 0.03, 0);
      add(new THREE.ConeGeometry(0.06, 0.1, 10), '#ff3d5a', 0, 0.12, 0).rotation.x = Math.PI;
      break;
    case 'PROP_Cup_Heart_A':
      add(Cy(0.07, 0.06, 0.16), C.cream, 0, 0.08, 0);
      heart(0.07, 0.02, C.pink, 0, 0.09, 0.07);
      add(Cy(0.008, 0.008, 0.12, 6), C.hot, 0.03, 0.2, 0);
      break;
    case 'PROP_PencilCup_Check_A':
      add(Cy(0.07, 0.07, 0.15), C.pink, 0, 0.075, 0);
      for (let k = 0; k < 4; k++) add(Cy(0.01, 0.01, 0.2, 6), [C.sky, C.yellow, C.lilac, C.green][k], -0.03 + k * 0.02, 0.2, (k % 2) * 0.02);
      break;
    case 'PROP_StickerSheet_A':
      add(B(0.22, 0.01, 0.3), C.white, 0, 0.005, 0);
      for (let k = 0; k < 6; k++) heart(0.05, 0.01, [C.pink, C.sky, C.yellow][k % 3], -0.05 + (k % 2) * 0.1, 0.015, -0.09 + Math.floor(k / 2) * 0.09).rotation.x = -Math.PI / 2;
      break;
    case 'PROP_MaskingTape_A':
      for (let k = 0; k < 3; k++) add(new THREE.TorusGeometry(0.05, 0.02, 8, 16), [C.pink, C.mint, C.yellow][k], -0.1 + k * 0.1, 0.07, 0);
      break;
    case 'PROP_Keyring_Star_A':
      add(B(0.1, 0.02, 0.06), C.cream, 0, 0.01, 0);
      add(new THREE.TorusGeometry(0.035, 0.008, 6, 14), '#e8eef8', 0, 0.2, 0);
      add(Cy(0.004, 0.004, 0.08, 4), '#e8eef8', 0, 0.14, 0);
      add(new THREE.OctahedronGeometry(0.06), C.pink, 0, 0.07, 0).scale.z = 0.4;
      break;
    case 'PROP_FlipPhone_A':
      add(B(0.08, 0.14, 0.03), C.pink, 0, 0.07, 0);
      add(B(0.08, 0.14, 0.03), C.pink, 0, 0.2, -0.03).rotation.x = -0.3;
      break;
    case 'PROP_Perfume_Ribbon_A':
      add(B(0.12, 0.14, 0.08), '#ffc2e0', 0, 0.07, 0);
      add(Cy(0.025, 0.025, 0.05, 8), '#ffd54a', 0, 0.17, 0);
      bow(0.03, 0.05, C.hot, 0, 0.13, 0.045);
      break;
    case 'PROP_Bracelet_Beads_A':
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        add(S(0.018), [C.pink, C.sky, C.yellow, C.lilac][k % 4], Math.cos(a) * 0.07, 0.02, Math.sin(a) * 0.07);
      }
      break;
    case 'PROP_CDPlayer_Mini_A':
      add(Cy(0.11, 0.11, 0.04, 20), C.pink, 0, 0.02, 0);
      add(Cy(0.08, 0.08, 0.01, 20), '#e8eef8', 0, 0.045, 0);
      break;
    case 'PROP_Frame_Photo_A':
      add(B(0.16, 0.2, 0.02), C.pink, 0, 0.1, 0).rotation.x = -0.15;
      add(B(0.12, 0.15, 0.022), C.sky, 0, 0.1, 0.004).rotation.x = -0.15;
      break;
    case 'PROP_Hairpin_Butterfly_A':
      for (const s of [-1, 1]) add(S(0.04), C.pink, 0.04 * s, 0.02, 0).scale.set(1, 0.3, 1.3);
      break;
    case 'PROP_Ribbon_Check_A':
      bow(0.06, 0.1, C.brown, 0, 0.05, 0, 0.15);
      add(S(0.02), '#8a5533', 0, 0.05, 0);
      break;
    case 'PROP_Mirror_Desk_A':
      add(Cy(0.06, 0.07, 0.03), C.cream, 0, 0.015, 0);
      add(Cy(0.01, 0.01, 0.1, 6), C.cream, 0, 0.08, 0);
      glow(new THREE.CircleGeometry(0.08, 16), '#e8f7ff', 0, 0.2, 0.01);
      add(new THREE.TorusGeometry(0.08, 0.012, 6, 16), C.cream, 0, 0.2, 0);
      break;
    case 'PROP_Plant_Mini_A':
      add(Cy(0.06, 0.05, 0.08), '#ffe3ef', 0, 0.04, 0);
      for (let k = 0; k < 3; k++) add(S(0.05), C.green, (k - 1) * 0.03, 0.12 + (k % 2) * 0.03, 0).scale.y = 1.4;
      break;
    case 'PROP_Snowglobe_A': {
      add(Cy(0.07, 0.08, 0.05), C.cream, 0, 0.025, 0);
      add(new THREE.ConeGeometry(0.03, 0.06, 6), C.green, 0, 0.1, 0);
      const s = glow(S(0.08), '#d8ecff', 0, 0.12, 0);
      s.material.transparent = true;
      s.material.opacity = 0.55;
      break;
    }
    case 'PROP_Bear_Plush_A':
      add(S(0.12), '#c98a5e', 0, 0.12, 0);
      add(S(0.1), '#c98a5e', 0, 0.3, 0);
      for (const s of [-1, 1]) add(S(0.035), '#c98a5e', 0.07 * s, 0.39, 0);
      add(S(0.035), C.hot, 0, 0.21, 0.1);
      break;
    case 'PROP_Candle_Heart_A':
      add(Cy(0.06, 0.06, 0.08), C.pink, 0, 0.04, 0);
      glow(new THREE.ConeGeometry(0.015, 0.04, 6), '#ffd54a', 0, 0.11, 0);
      break;
    case 'PROP_LipSet_A':
      for (let k = 0; k < 3; k++) {
        add(Cy(0.015, 0.015, 0.1, 8), ['#ff4f7a', '#ff9ec4', '#d9608a'][k], -0.04 + k * 0.04, 0.05, 0);
        add(Cy(0.016, 0.016, 0.03, 8), '#ffd54a', -0.04 + k * 0.04, 0.115, 0);
      }
      break;
    case 'PROP_JellyJar_A': {
      for (let k = 0; k < 6; k++) add(S(0.022), [C.pink, C.yellow, C.green, C.sky][k % 4], ((k % 3) - 1) * 0.03, 0.03 + Math.floor(k / 3) * 0.04, 0);
      const j = glow(Cy(0.06, 0.06, 0.12), '#ffffff', 0, 0.06, 0);
      j.material.transparent = true;
      j.material.opacity = 0.4;
      add(Cy(0.065, 0.065, 0.02), C.pink, 0, 0.13, 0);
      break;
    }
    case 'PROP_Radio_Cassette_A':
      add(B(0.5, 0.24, 0.14), C.hot, 0, 0.12, 0);
      for (const s of [-1, 1]) add(Cy(0.06, 0.06, 0.02, 14), C.white, 0.15 * s, 0.12, 0.07).rotation.x = Math.PI / 2;
      add(B(0.16, 0.06, 0.02), '#ffe8f2', 0, 0.12, 0.071);
      add(B(0.36, 0.02, 0.02), '#e8eef8', 0, 0.27, 0);
      break;
    case 'PROP_Notebook_Deco_A':
      add(B(0.18, 0.03, 0.24), C.lilac, 0, 0.015, 0);
      heart(0.06, 0.01, C.white, 0, 0.035, 0).rotation.x = -Math.PI / 2;
      break;
    case 'PROP_Lamp_Desk_A':
      add(Cy(0.1, 0.12, 0.04, 14), C.pink, 0, 0.02, 0);
      add(Cy(0.015, 0.015, 0.36, 6), C.white, 0, 0.2, 0);
      add(new THREE.ConeGeometry(0.16, 0.16, 14, 1, true), C.hot, 0, 0.4, 0);
      break;
    case 'PROP_Cosme_Acrylic_A': {
      // 투명 수납함 안에 립·팔레트가 보임 (큰 소품: 자리 2칸)
      const box = glow(B(0.5, 0.3, 0.22), '#ffffff', 0, 0.15, 0);
      box.material.transparent = true;
      box.material.opacity = 0.35;
      for (const y of [0.1, 0.2]) add(B(0.48, 0.01, 0.2), '#f4f4ff', 0, y, 0);
      for (let k = 0; k < 6; k++) add(Cy(0.018, 0.018, 0.08, 8), ['#ff4f7a', '#e0607e', '#ff6fb5', '#c4123a', '#d9a08a', '#8a3a8a'][k], -0.18 + k * 0.07, 0.04, 0.02);
      for (let k = 0; k < 3; k++) add(B(0.12, 0.02, 0.08), ['#ffb38a', '#c9a0ff', '#ff9ec4'][k], -0.15 + k * 0.15, 0.115, 0);
      for (let k = 0; k < 4; k++) add(Cy(0.02, 0.02, 0.07, 8), C.white, -0.15 + k * 0.1, 0.24, 0);
      break;
    }
    case 'PROP_HairIron_A':
      add(B(0.05, 0.04, 0.28), C.pink, -0.03, 0.02, 0);
      add(B(0.05, 0.04, 0.28), C.pink, 0.03, 0.03, 0.01).rotation.y = 0.12;
      add(Cy(0.015, 0.015, 0.12, 6), '#3a2a33', 0, 0.02, -0.18).rotation.x = Math.PI / 2;
      heart(0.05, 0.01, C.white, 0, 0.055, 0.08).rotation.x = -Math.PI / 2;
      break;
    case 'PROP_Perfume_Collection_A':
      add(B(0.5, 0.02, 0.2), '#ffe3ef', 0, 0.01, 0);
      for (let k = 0; k < 4; k++) {
        const col = ['#ffc2e0', '#c9a0ff', '#bfe8d0', '#ffe38a'][k], x = -0.18 + k * 0.12, h = 0.1 + (k % 2) * 0.04;
        const bt = glow(k % 2 ? Cy(0.04, 0.045, h, 10) : B(0.07, h, 0.06), col, x, 0.02 + h / 2, 0);
        bt.material.transparent = true;
        bt.material.opacity = 0.8;
        add(Cy(0.015, 0.015, 0.03, 8), '#ffd54a', x, 0.035 + h, 0);
      }
      break;
    case 'PROP_CookieBox_Heart_A':
      heart(0.16, 0.07, C.cream, 0, 0.0, 0).rotation.x = -Math.PI / 2;
      heart(0.12, 0.02, '#e8c79a', 0, 0.075, 0).rotation.x = -Math.PI / 2;
      break;
    // ── 벽 장식 (벽면 쪽이 -z, 앞으로 나옴 +z)
    case 'WALL_Poster_Heart_A':
      add(B(0.8, 1.5, 0.03), C.white, 0, 0, 0.02);
      add(B(0.7, 1.4, 0.032), '#ffd1e6', 0, 0, 0.022);
      heart(0.45, 0.04, C.hot, 0, 0.1, 0.05);
      break;
    case 'WALL_Board_Polaroid_A':
      add(B(1.8, 1.4, 0.04), '#e8c79a', 0, 0, 0.02);
      for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) {
        add(B(0.42, 0.48, 0.02), C.white, (j - 1) * 0.55, (i - 0.5) * 0.65, 0.05);
        add(B(0.34, 0.32, 0.022), [C.yellow, C.sky, C.pink, C.lilac, C.mint, '#ffd6a5'][i * 3 + j], (j - 1) * 0.55, (i - 0.5) * 0.65 + 0.04, 0.052);
      }
      break;
    case 'WALL_Neon_Heart_A':
      for (const x of [-0.45, 0.45]) heart(0.5, 0.05, '#ff6fb5', x, 0, 0.04, true);
      break;
    case 'WALL_Ribbon_Big_A':
      bow(0.45, 0.85, C.pink, 0, 0.15, 0.06, 0.1);
      add(S(0.14), C.hot, 0, 0.15, 0.09);
      for (const s of [-1, 1]) add(B(0.16, 0.6, 0.03), C.pink, 0.18 * s, -0.3, 0.05).rotation.z = 0.3 * s;
      break;
    case 'WALL_Stickers_Star_A':
      for (let k = 0; k < 9; k++) add(new THREE.OctahedronGeometry(0.16 + (k % 3) * 0.04), [C.yellow, '#ffd54a', C.white][k % 3], ((k * 37) % 150) / 100 - 0.75, ((k * 53) % 130) / 100 - 0.65, 0.03).scale.z = 0.15;
      break;
    case 'WALL_Clock_Heart_A':
      heart(0.65, 0.06, C.pink, 0, -0.05, 0.03);
      add(Cy(0.17, 0.17, 0.03, 20), C.white, 0, 0.0, 0.1).rotation.x = Math.PI / 2;
      add(B(0.02, 0.12, 0.02), '#3a2a33', 0, 0.05, 0.12);
      add(B(0.09, 0.02, 0.02), '#3a2a33', 0.04, 0.0, 0.12);
      break;
    case 'WALL_Plant_Hanging_A':
      add(Cy(0.005, 0.005, 0.6, 4), C.brown, 0, 0.45, 0.25);
      add(Cy(0.2, 0.15, 0.25, 14), C.cream, 0, 0.05, 0.25);
      for (let k = 0; k < 6; k++) add(S(0.12), C.green, Math.cos(k) * 0.18, -0.12 - (k % 3) * 0.15, 0.25 + Math.sin(k) * 0.1).scale.y = 1.4;
      break;
    case 'WALL_Keyring_Hook_A':
      add(B(1.6, 0.14, 0.05), '#8a5533', 0, 0.2, 0.03);
      for (let k = 0; k < 5; k++) {
        add(Cy(0.004, 0.004, 0.2, 4), '#e8eef8', -0.6 + k * 0.3, 0.05, 0.06);
        add(new THREE.OctahedronGeometry(0.06), [C.pink, C.sky, C.yellow, C.lilac, C.mint][k], -0.6 + k * 0.3, -0.08, 0.06).scale.z = 0.4;
      }
      break;
    default:
      add(B(0.3, 0.3, 0.3), C.pink, 0, 0.15, 0);
  }
  g.traverse((o) => {
    if (o.isMesh && !o.material.isMeshBasicMaterial) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

// ── 배치 계산 ─────────────────────────────────
const def = (id) => ROOM_ITEMS[id];
const dims = (d, rot) => (rot % 2 ? [d.d, d.w] : [d.w, d.d]);
function furnitureCenter(it) {
  const [w, d] = dims(def(it.id), it.rot);
  return new THREE.Vector3(-HALF + it.x + w / 2, 0, -HALF + it.z + d / 2);
}
function cellsOf(it) {
  const [w, d] = dims(def(it.id), it.rot);
  const out = [];
  for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) out.push([it.x + i, it.z + j]);
  return out;
}
// 가구의 소품 지점 (월드)
function slotWorld(host, slot) {
  const p = SLOTS[host.id]?.[slot];
  if (!p) return null;
  const c = furnitureCenter(host);
  const a = host.rot * (Math.PI / 2);
  const [x, y, z] = p;
  return new THREE.Vector3(c.x + x * Math.cos(a) + z * Math.sin(a), y, c.z - x * Math.sin(a) + z * Math.cos(a));
}
// 소품 위치: 큰 소품(지점 2개)은 두 지점 가운데
function propWorld(host, it) {
  const a = slotWorld(host, it.slot);
  if (!a) return null;
  if (def(it.id).size !== 'l') return a;
  const b = slotWorld(host, it.slot + 1);
  return b ? a.clone().add(b).multiplyScalar(0.5) : null;
}
function wallCells(it) {
  const d = def(it.id);
  const out = [];
  for (let i = 0; i < d.w; i++) for (let j = 0; j < d.h; j++) out.push(`${it.wall}:${it.u + i}:${it.v + j}`);
  return out;
}
// 왼벽은 u가 커질수록 앞(+z)으로
function wallWorld(it) {
  const d = def(it.id);
  const along = -HALF + it.u + d.w / 2, y = (it.v + d.h / 2) * ROW_H;
  return it.wall === 'left' ? new THREE.Vector3(-HALF, y, along) : new THREE.Vector3(along, y, -HALF);
}

// 배치 검사 (저장 전·서버와 같은 규칙): 알 수 없는 아이템·겹침·범위 밖은 빼고 돌려줌
export function sanitizeRoom(room) {
  // 2D 방(v:2): 모양만 확인 — 칸·겹침은 room2d.toRoom2D 가 다시 봄
  if (room?.v === 2) {
    const items = (Array.isArray(room.items) ? room.items : []).filter((it) => it && typeof it.id === 'string' && Number.isInteger(it.uid)).slice(0, 200);
    return { v: 2, floor: DEFAULT_FLOOR, wallpaper: DEFAULT_WALLPAPER, items };
  }
  const r = { floor: ROOM_ITEMS[room?.floor]?.kind === 'floor' ? room.floor : DEFAULT_FLOOR, wallpaper: ROOM_ITEMS[room?.wallpaper]?.kind === 'wallpaper' ? room.wallpaper : DEFAULT_WALLPAPER, items: [] };
  const items = Array.isArray(room?.items) ? room.items : [];
  const uids = new Set();
  const fl = new Set(), rugs = new Set(), walls = new Set(WINDOW_CELLS), slots = new Set();
  const ok = (it) => it && Number.isInteger(it.uid) && !uids.has(it.uid) && def(it.id)?.kind === it.kind;
  for (const it of items) {
    if (!ok(it) || it.kind !== 'furniture') continue;
    const d = def(it.id);
    const [w, dd] = dims(d, it.rot | 0);
    if (!(it.x >= 0 && it.z >= 0 && it.x + w <= ROOM_N && it.z + dd <= ROOM_N)) continue;
    const set = d.rug ? rugs : fl;
    const cs = cellsOf(it).map((c) => c.join(','));
    if (cs.some((c) => set.has(c))) continue;
    cs.forEach((c) => set.add(c));
    uids.add(it.uid);
    r.items.push({ uid: it.uid, id: it.id, kind: 'furniture', x: it.x, z: it.z, rot: it.rot | 0 });
  }
  const hosts = new Map(r.items.map((i) => [i.uid, i]));
  for (const it of items) {
    if (!ok(it)) continue;
    if (it.kind === 'prop') {
      const host = hosts.get(it.on);
      const n = (SLOTS[host?.id] || []).length;
      const need = def(it.id).size === 'l' ? [it.slot, it.slot + 1] : [it.slot];
      if (!host || need.some((s) => !(s >= 0 && s < n) || slots.has(`${it.on}:${s}`))) continue;
      need.forEach((s) => slots.add(`${it.on}:${s}`));
      uids.add(it.uid);
      r.items.push({ uid: it.uid, id: it.id, kind: 'prop', on: it.on, slot: it.slot });
    } else if (it.kind === 'wall') {
      const d = def(it.id);
      if (!['back', 'left'].includes(it.wall) || !(it.u >= 0 && it.v >= 0 && it.u + d.w <= ROOM_N && it.v + d.h <= WALL_ROWS)) continue;
      const cs = wallCells(it);
      if (cs.some((c) => walls.has(c))) continue;
      cs.forEach((c) => walls.add(c));
      uids.add(it.uid);
      r.items.push({ uid: it.uid, id: it.id, kind: 'wall', wall: it.wall, u: it.u, v: it.v });
    }
  }
  return r;
}

// ── 저장 (지금은 브라우저) ──
export function loadRoom() {
  try {
    const r = JSON.parse(localStorage.getItem(KEY));
    if (r && Array.isArray(r.items)) return sanitizeRoom(r);
  } catch {
    /* 깨진 값은 무시 */
  }
  return startLayout();
}
function loadOwned() {
  try {
    const o = JSON.parse(localStorage.getItem(INV_KEY));
    if (o && typeof o === 'object') return { ...startOwned(), ...o };
  } catch {
    /* 무시 */
  }
  return startOwned();
}

// ── 내 방 맵 ─────────────────────────────────
export function roomMap() {
  const root = new THREE.Group();
  root.visible = false;
  const m = {
    id: 'room', name: '내 방', emoji: '🏠',
    root, colliders: [], groundMeshes: [], pickables: [], npcs: [], farms: [], targets: [], updaters: [],
    spawn: new THREE.Vector3(0.5, 0, 2.5), spawnRot: Math.PI / 4,
    sky: { bg: '#cfe9ff', fog: [40, 90], sun: 1.9, hemi: 1.15, sunColor: '#ffffff' },
    zoomNear: false,
    clamp: (p) => {
      p.x = THREE.MathUtils.clamp(p.x, -HALF + 0.35, HALF - 0.35);
      p.z = THREE.MathUtils.clamp(p.z, -HALF + 0.35, HALF - 0.35);
    },
    update(t, dt) {
      for (const u of m.updaters) u(t, dt);
    },
    newDay() {},
  };
  // 고정 사선 카메라 (오른쪽 앞 위). 세로 화면은 더 멀리, 가까이 보기는 0.62배 (확대 2단계)
  m.fixedCam = (pos, look, aspect) => {
    let k = aspect < 0.6 ? 2.5 : aspect < 0.8 ? 2.1 : aspect < 1.2 ? 1.35 : 1;
    if (m.zoomNear) k *= 0.62;
    if (m.gardenView) {
      // 🌷 가든: 앞쪽 베란다 화분을 내려다봄 (폰은 아래 패널만큼 화분이 위쪽에 오게)
      const phone = aspect < 0.8;
      // PC 는 오른쪽 패널만큼 화분을 왼쪽 빈 곳으로 (보는 점을 오른쪽으로 옮김)
      if (phone) {
        // 폰: 아래 56% 는 패널 → 화분 줄이 상태 카드와 패널 사이에 오게 정면 위에서 멀리
        pos.set(0, 14, 19);
        look.set(0, -7.5, 3.6);
        return;
      }
      const sx = 2.1;
      pos.set(sx + 1.6 * k, 5.2 * k, 6.1 + 4.6 * k);
      look.set(sx, 0, 6.3);
      return;
    }
    pos.set(5.7 * k, 7.3 * k, 7.4 * k);
    look.set(-0.5, 0.5, -0.5);
  };
  root.add(mesh(new THREE.BoxGeometry(ROOM_N + 1.2, 0.6, ROOM_N + 1.2), '#fff1f6', 0, -0.32, 0, { receive: true }));
  root.add(mesh(new THREE.BoxGeometry(ROOM_N + 1.6, 3, ROOM_N + 1.6), '#ffd1e6', 0, -2.1, 0));
  const ground = new THREE.Mesh(new THREE.BoxGeometry(200, 1, 200), mat('#bfe6a8'));
  ground.position.y = -4;
  root.add(ground);
  const floorMat = new THREE.MeshToonMaterial({ color: '#ffffff' });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_N, ROOM_N), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.005;
  floor.receiveShadow = true;
  root.add(floor);
  m.groundMeshes.push(floor);
  const wallMat = new THREE.MeshToonMaterial({ color: '#ffffff' });
  const side = mat('#ffd1e6');
  const back = new THREE.Mesh(new THREE.BoxGeometry(ROOM_N + 0.2, WALL_H, 0.2), [side, side, mat('#ff9ec4'), side, wallMat, side]);
  back.position.set(0, WALL_H / 2, -HALF - 0.1);
  back.receiveShadow = true;
  root.add(back);
  const left = new THREE.Mesh(new THREE.BoxGeometry(0.2, WALL_H, ROOM_N), [wallMat, side, mat('#ff9ec4'), side, side, side]);
  left.position.set(-HALF - 0.1, WALL_H / 2, 0);
  left.receiveShadow = true;
  root.add(left);
  for (const [x, z, w, d] of [[0, -HALF - 0.1, ROOM_N + 0.5, 0.35], [-HALF - 0.1, 0, 0.35, ROOM_N + 0.3]]) root.add(mesh(new THREE.BoxGeometry(w, 0.12, d), '#ff9ec4', x, WALL_H + 0.06, z));
  root.add(mesh(new THREE.BoxGeometry(ROOM_N, 0.14, 0.04), '#ff9ec4', 0, 0.07, -HALF + 0.02, { cast: false }));
  root.add(mesh(new THREE.BoxGeometry(0.04, 0.14, ROOM_N), '#ff9ec4', -HALF + 0.02, 0.07, 0, { cast: false }));
  // 왼벽 창문 (벽 칸 u 5~6, v 1~2 고정)
  const win = new THREE.Group();
  win.position.set(-HALF + 0.03, 2 * ROW_H, -HALF + 6);
  win.rotation.y = Math.PI / 2;
  win.add(new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.5), new THREE.MeshBasicMaterial({ color: '#bfe6ff' })));
  for (const y of [0.77, -0.77]) win.add(mesh(new THREE.BoxGeometry(1.95, 0.08, 0.06), C.white, 0, y, 0.02));
  win.add(mesh(new THREE.BoxGeometry(0.06, 1.5, 0.06), C.white, 0, 0, 0.02));
  for (const s of [-1, 1]) win.add(mesh(new THREE.BoxGeometry(0.35, 1.7, 0.05), '#ffc2dd', 1.0 * s, -0.05, 0.06));
  root.add(win);

  const decor = new THREE.Group();
  root.add(decor);
  m.decorRoot = decor;
  m.room = loadRoom();
  m.owned = loadOwned();
  m.models = new Map();

  m.applyStyle = () => {
    const f = ROOM_ITEMS[m.room.floor] || ROOM_ITEMS[DEFAULT_FLOOR];
    floorMat.map?.dispose();
    floorMat.map = floorTexture(f);
    floorMat.needsUpdate = true;
    const w = ROOM_ITEMS[m.room.wallpaper] || ROOM_ITEMS[DEFAULT_WALLPAPER];
    wallMat.map?.dispose();
    wallMat.map = wallTexture(w);
    wallMat.needsUpdate = true;
  };
  const disposeTree = (o) => o.traverse((n) => {
    if (n.isMesh) {
      n.geometry.dispose();
      (Array.isArray(n.material) ? n.material : [n.material]).forEach((x) => x.dispose());
    }
  });
  // 배치 → 3D + 충돌 (러그 말고 가구 칸)
  m.rebuild = (room = m.room) => {
    disposeTree(decor);
    decor.clear();
    m.models.clear();
    m.colliders.length = 0;
    m.targets.length = 0;
    // 🏠 2D 방(v:2): 3D 가구는 안 만들고, 걷기 막는 칸만 (가구·바닥 소품, 러그 빼고)
    if (room.v === 2) {
      for (const [cx, cz] of blockedCells(room)) m.colliders.push({ x: -HALF + cx + 0.5, z: -HALF + cz + 0.5, r: 0.5 });
      return;
    }
    const byUid = new Map(room.items.map((it) => [it.uid, it]));
    for (const it of room.items) {
      const d = def(it.id);
      if (!d) continue;
      let pos, rotY = 0;
      if (it.kind === 'furniture') {
        pos = furnitureCenter(it);
        rotY = it.rot * (Math.PI / 2);
        if (!d.rug) for (const [cx, cz] of cellsOf(it)) m.colliders.push({ x: -HALF + cx + 0.5, z: -HALF + cz + 0.5, r: 0.5 });
        if (d.tap === 'makeup') {
          // 앞(+z 방향, 회전 반영) 1m 지점에 서면 행동 버튼
          const fwd = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
          const p = pos.clone().addScaledVector(fwd, 1.0);
          m.targets.push({ type: 'act', pos: p, r: 1.1, label: () => '💄 메이크업 미리보기', act: (g) => g.openMakeup() });
        }
      } else if (it.kind === 'prop') {
        const host = byUid.get(it.on);
        pos = host && propWorld(host, it);
        rotY = (host?.rot || 0) * (Math.PI / 2);
      } else if (it.kind === 'wall') {
        pos = wallWorld(it);
        rotY = it.wall === 'left' ? Math.PI / 2 : 0;
      }
      if (!pos) continue;
      const g = buildModel(it.id);
      g.position.copy(pos);
      g.rotation.y = rotY;
      g.userData.uid = it.uid;
      decor.add(g);
      m.models.set(it.uid, g);
    }
  };
  m.placedCount = (id, room = m.room) => room.items.filter((i) => i.id === id).length;
  m.saveLocal = () => {
    localStorage.setItem(KEY, JSON.stringify(m.room));
    localStorage.setItem(INV_KEY, JSON.stringify(m.owned));
  };
  m.applyStyle();
  m.rebuild();

  m.mini = {
    x0: -5, x1: 5, z0: -5, z1: 5,
    draw(ctx, P, sc) {
      ctx.fillStyle = '#cfe9ff';
      ctx.fillRect(0, 0, 999, 999);
      const [a, b] = P(-HALF, -HALF);
      ctx.fillStyle = '#ffd1e6';
      ctx.fillRect(a, b, ROOM_N * sc, ROOM_N * sc);
    },
    icons: [[0, 0, '🎀']],
  };
  return m;
}

// ── 🎀 방 꾸미기 편집기 ──────────────────────────
// 기획 2번 꾸미기 흐름: 고르기 → 반투명 미리보기(초록/빨강 + 빨간 이유 글) → ↻ 회전(R) → ✔ 확인 / ✕ 취소
// 놓인 것 누르기 → 집어 들기([↻] [✔ 옮기기] [📦 소품함에 넣기]) · ↶ 되돌리기(Ctrl+Z 30번, 다시 하기 Ctrl+Y)
// 👁 미리보기(손님 시점, 아무 데나 누르면 돌아옴) · 🔍 확대 2단계 · 💾 저장 · 나가기 확인([저장] [버리기] [계속 꾸미기])
const TABS = [['furniture', '🪑 가구'], ['prop', '🎁 작은 소품'], ['wall', '🖼️ 벽 장식'], ['floor', '🧱 바닥·벽지']];
const ICONS = { furniture: '🪑', prop: '🎁', wall: '🖼️' };
const HINTS = {
  furniture: '♡ 가구는 바닥 칸에 맞춰 놓아요 · R로 돌리기 ♡',
  prop: '♡ 소품은 책상·선반·화장대 위 반짝이는 자리에 놓아요 ♡',
  wall: '♡ 벽 장식은 뒷벽·왼쪽 벽 칸에 걸어요 ♡',
  floor: '♡ 고르면 방 전체가 바뀌어요 ♡',
};

// 바뀌었는지 비교용: 물건 순서(옮기다 취소하면 뒤로 감)는 무시
const canonRoom = (room) => JSON.stringify({ ...room, items: [...room.items].sort((a, b) => a.uid - b.uid) });

export class RoomEditor {
  // onSave(room) → Promise<{ok}|{conflict}|{error}> (서버 저장 붙이면 교체, 없으면 브라우저 저장)
  constructor(game, map, { camera, canvas, onSave } = {}) {
    this.game = game;
    this.map = map;
    this.camera = camera;
    this.canvas = canvas;
    this.onSave = onSave;
    this.ray = new THREE.Raycaster();
    this.tab = 'furniture';
    this.ghost = null;
    this.undo = [];
    this.redo = [];
    this.build3d();
    this.buildUI();
    this.bindPointer();
  }

  get active() {
    return this.game.mode === 'decor';
  }

  build3d() {
    const R = this.map.root;
    const pts = [];
    const e = 0.02;
    for (let i = 0; i <= ROOM_N; i++) {
      pts.push(-HALF + i, e, -HALF, -HALF + i, e, HALF, -HALF, e, -HALF + i, HALF, e, -HALF + i);
      pts.push(-HALF + i, 0, -HALF + e, -HALF + i, WALL_H, -HALF + e, -HALF + e, 0, -HALF + i, -HALF + e, WALL_H, -HALF + i);
    }
    for (let j = 1; j <= WALL_ROWS; j++) pts.push(-HALF, j * ROW_H, -HALF + e, HALF, j * ROW_H, -HALF + e, -HALF + e, j * ROW_H, -HALF, -HALF + e, j * ROW_H, HALF);
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.grid = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#ff4fa0', transparent: true, opacity: 0.3 }));
    this.grid.visible = false;
    R.add(this.grid);
    this.cellMat = new THREE.MeshBasicMaterial({ color: '#4cd17a', transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide });
    this.cells = [];
    for (let k = 0; k < 9; k++) {
      const c = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.96), this.cellMat);
      c.visible = false;
      R.add(c);
      this.cells.push(c);
    }
    this.slotMarks = new THREE.Group();
    R.add(this.slotMarks);
    this.ghostRoot = new THREE.Group();
    R.add(this.ghostRoot);
  }

  buildUI() {
    const top = document.createElement('div');
    top.id = 'decor-top';
    top.className = 'hidden';
    top.innerHTML = `<span class="dc-title">🎀 방 꾸미기</span><span id="dc-hint"></span>
      <button data-a="undo" title="되돌리기 (Ctrl+Z)">↶</button><button data-a="redoBtn" title="다시 하기 (Ctrl+Y)">↷</button><button data-a="zoom" title="확대">🔍</button><button data-a="preview">👁 미리보기</button><button data-a="save" class="dc-save">💾 저장</button><button data-a="close" title="나가기">✕</button>`;
    document.body.appendChild(top);
    const panel = document.createElement('div');
    panel.id = 'decor-panel';
    panel.className = 'hidden';
    panel.innerHTML = '<div id="dc-tabs"></div><div id="dc-strip"></div>';
    document.body.appendChild(panel);
    const conf = document.createElement('div');
    conf.id = 'decor-confirm';
    conf.className = 'hidden';
    conf.innerHTML = '<span id="dc-why" class="hidden"></span><button data-a="rotate" title="돌리기 (R)">↻</button><button data-a="ok" class="ok">✔ 확인</button><button data-a="cancel">✕ 취소</button><button data-a="stash" class="rm">📦 소품함에 넣기</button>';
    document.body.appendChild(conf);
    const modal = document.createElement('div');
    modal.id = 'decor-modal';
    modal.className = 'overlay hidden';
    document.body.appendChild(modal);
    this.ui = { top, panel, conf, modal };
    const act = (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'undo') this.doUndo();
      else if (a === 'redoBtn') this.doRedo();
      else if (a) this[a]?.();
    };
    top.onclick = act;
    conf.onclick = act;
    panel.querySelector('#dc-tabs').onclick = (e) => {
      const t = e.target.closest('[data-tab]')?.dataset.tab;
      if (t) {
        this.tab = t;
        this.renderPanel();
      }
    };
    addEventListener('keydown', (e) => {
      if (!this.active || e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.code === 'Escape') return; // Esc 는 main.js 가 escape() 로 부름 (설정 창과 겹치지 않게)
      if (!this.ui.modal.classList.contains('hidden')) return;
      if (document.body.classList.contains('decor-preview')) return this.endPreview();
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') this.doUndo();
      else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyY') this.doRedo();
      else if (e.code === 'KeyR' && this.ghost) this.rotate();
      else if (e.code === 'Enter' && this.ghost) this.ok();
      else if (e.code === 'Escape') this.ghost ? this.cancel() : this.close();
      else return;
      e.preventDefault();
    });
  }

  // ── 열기·닫기·저장 ──
  open() {
    const g = this.game;
    if (g.mode !== 'play' || g.mapId !== 'room') return;
    g.mode = 'decor';
    this.saved = canonRoom(this.map.room);
    this.undo = [];
    this.redo = [];
    this.ghost = null;
    if (g.state?.tut === 3) this.tab = 'prop';
    this.grid.visible = true;
    g.player.visible = false;
    document.body.classList.add('decor-open');
    this.ui.top.classList.remove('hidden');
    this.ui.panel.classList.remove('hidden');
    this.renderPanel();
  }

  exit() {
    this.clearGhost();
    this.grid.visible = false;
    this.game.player.visible = true;
    this.map.zoomNear = false;
    document.body.classList.remove('decor-open', 'decor-preview');
    for (const k of ['top', 'panel', 'conf', 'modal']) this.ui[k].classList.add('hidden');
    if (this.game.mode === 'decor') this.game.mode = 'play';
  }

  get dirty() {
    return canonRoom(this.map.room) !== this.saved;
  }

  async save() {
    if (this.ghost) this.cancel();
    if (this.saving) return;
    this.saving = true;
    const btn = this.ui.top.querySelector('.dc-save');
    btn.textContent = '저장 중…';
    this.map.room = sanitizeRoom(this.map.room);
    let res;
    try {
      res = this.onSave ? await this.onSave(this.map.room, { force: this.forceSave }) : { ok: true };
    } catch {
      res = { error: 'network' };
    }
    this.forceSave = false;
    this.saving = false;
    btn.textContent = '💾 저장';
    if (res?.conflict) return this.conflictModal();
    if (!res?.ok) return this.game.toast(res?.message || '저장 못 했어요. 다시 눌러 주세요 🥲');
    this.saved = canonRoom(this.map.room);
    this.map.saveLocal();
    this.exit();
    this.map.rebuild();
    this.game.toast('저장했어요 💗');
    this.game.unstuck?.();
    this.game.tutEvent?.('save');
  }

  // 저장 안 하고 나가기 → [저장] [버리기] [계속 꾸미기]
  close() {
    if (this.ghost) this.cancel();
    if (!this.dirty) return this.exit();
    this.modal('저장하지 않은 꾸미기가 있어요', [
      ['save', '💾 저장', 'big'],
      ['discard', '버리기', 'soft'],
      ['keep', '계속 꾸미기', 'soft'],
    ], {
      save: () => this.save(),
      discard: () => {
        this.map.room = JSON.parse(this.saved);
        this.map.applyStyle();
        this.map.rebuild();
        this.exit();
      },
      keep: () => {},
    });
  }

  // 서버 저장 버전 충돌 (다른 기기에서 먼저 저장)
  conflictModal() {
    this.modal('다른 곳에서 방이 바뀌었어요', [
      ['force', '내 편집으로 덮어쓰기', 'big'],
      ['reload', '다시 불러오기', 'soft'],
    ], {
      force: () => {
        this.forceSave = true;
        this.save();
      },
      reload: async () => {
        await this.game.reloadRoom?.();
        this.exit();
      },
    });
  }

  modal(title, buttons, actions) {
    const m = this.ui.modal;
    m.innerHTML = `<div class="start-card dc-modal"><b>${title}</b><div class="pp-actions">${buttons.map(([a, t, c]) => `<button class="${c}" data-m="${a}">${t}</button>`).join('')}</div></div>`;
    m.classList.remove('hidden');
    m.onclick = (e) => {
      const a = e.target.closest('[data-m]')?.dataset.m;
      if (!a) return;
      m.classList.add('hidden');
      actions[a]?.();
    };
  }

  snapshot() {
    this.undo.push(JSON.stringify(this.map.room));
    if (this.undo.length > UNDO_MAX) this.undo.shift();
    this.redo = [];
  }

  doUndo() {
    if (this.ghost) return this.cancel();
    const s = this.undo.pop();
    if (!s) return this.game.toast('더 되돌릴 게 없어요');
    this.redo.push(JSON.stringify(this.map.room));
    this.map.room = JSON.parse(s);
    this.refresh();
  }

  doRedo() {
    if (this.ghost) return;
    const s = this.redo.pop();
    if (!s) return;
    this.undo.push(JSON.stringify(this.map.room));
    this.map.room = JSON.parse(s);
    this.refresh();
  }

  zoom() {
    this.map.zoomNear = !this.map.zoomNear;
    this.ui.top.querySelector('[data-a=zoom]').classList.toggle('on', this.map.zoomNear);
  }

  // Esc: 창 닫기 → 미리보기 끝 → 놓던 것 취소 → 꾸미기 닫기(저장 안 했으면 확인)
  escape() {
    if (!this.ui.modal.classList.contains('hidden')) return this.ui.modal.classList.add('hidden');
    if (document.body.classList.contains('decor-preview')) return this.endPreview();
    if (this.ghost) return this.cancel();
    this.close();
  }

  // 👁 미리보기: 손님이 보는 모습 (UI 숨김, 아바타 보임), 아무 데나 누르면 꾸미기로
  preview() {
    if (this.ghost) this.cancel();
    document.body.classList.add('decor-preview');
    this.grid.visible = false;
    this.game.player.visible = true;
    this.game.toast('👁 손님이 보는 모습이에요 · 아무 데나 누르면 돌아가요');
  }

  endPreview() {
    document.body.classList.remove('decor-preview');
    if (this.active) {
      this.grid.visible = true;
      this.game.player.visible = false;
    }
  }

  refresh() {
    this.map.applyStyle();
    this.map.rebuild();
    this.renderPanel();
  }

  // ── 하단 목록 (가진 개수 ×n / 안 가진 것 🔒 가격) ──
  available(id) {
    return (this.map.owned[id] || 0) - this.map.placedCount(id) - (this.ghost?.moving?.id === id ? 1 : 0);
  }

  renderPanel() {
    this.ui.panel.querySelector('#dc-tabs').innerHTML = TABS.map(([t, n]) => `<button class="${this.tab === t ? 'on' : ''}" data-tab="${t}">${n}</button>`).join('');
    const strip = this.ui.panel.querySelector('#dc-strip');
    strip.innerHTML = '';
    const room = this.map.room;
    const inTab = (d) => (this.tab === 'floor' ? d.kind === 'floor' || d.kind === 'wallpaper' : d.kind === this.tab);
    // 가진 것 먼저, 안 가진 건 뒤에 🔒
    const entries = Object.entries(ROOM_ITEMS).filter(([id, d]) => inTab(d) && ((isOpen(d) && !d.ruby) || this.map.owned[id] > 0)).sort(([a], [b]) => ((this.map.owned[b] || 0) > 0) - ((this.map.owned[a] || 0) > 0));
    for (const [id, d] of entries) {
      const owned = (this.map.owned[id] || 0) > 0;
      const b = document.createElement('button');
      let sub, on = false;
      if (d.kind === 'floor' || d.kind === 'wallpaper') {
        on = room[d.kind] === id;
        sub = on ? '✔ 지금' : owned ? (d.kind === 'floor' ? '바닥' : '벽지') : `<img class="lk-ic" src="/icons/ui-lock.webp" alt="" draggable="false">${d.price}💰`;
      } else {
        const left = this.available(id);
        on = this.ghost?.id === id && !this.ghost.moving;
        sub = !owned ? `<img class="lk-ic" src="/icons/ui-lock.webp" alt="" draggable="false">${d.price}💰` : left > 0 ? `×${left}` : '다 놓았어요';
      }
      b.className = 'dc-card' + (on ? ' on' : '') + (owned ? '' : ' locked');
      b.innerHTML = `<span class="ic">${this.thumb(id)}</span><span class="nm">${d.name}</span><small>${sub}</small>`;
      b.onclick = () => this.choose(id);
      strip.appendChild(b);
    }
    // 작은 소품 탭이면 고르기 전부터 놓을 수 있는 자리(동그라미)를 모두 표시
    if (!this.ghost) this.showSlots(this.tab === 'prop');
    const tut = this.game.state?.tut;
    this.setHint(tut === 3 ? '💗 🎁 작은 소품 → 딸기 메모지를 책상 위 반짝이는 자리에 놓아 봐요' : tut === 4 ? '💗 다 놓았으면 위의 [💾 저장]! 저장해야 친구들도 볼 수 있어' : HINTS[this.tab]);
  }

  // 목록 그림: 바닥·벽지는 색 견본, 나머지는 분류 아이콘 (아이콘 자동 촬영은 다음 단계)
  thumb(id) {
    const d = ROOM_ITEMS[id];
    if (d.kind === 'floor') return `<i class="sw" style="background:conic-gradient(${d.a} 25%,${d.b} 0 50%,${d.a} 0 75%,${d.b} 0)"></i>`;
    if (d.kind === 'wallpaper') return `<i class="sw" style="background:repeating-linear-gradient(90deg,${d.a} 0 6px,${d.b} 6px 12px)"></i>`;
    return ICONS[d.kind];
  }

  setHint(t) {
    document.getElementById('dc-hint').textContent = t;
  }

  choose(id) {
    const d = ROOM_ITEMS[id];
    if ((this.map.owned[id] || 0) <= 0) return this.game.toast(`${d.name} · ${d.price}💰 — 루루 팬시숍에서 살 수 있어요 (곧 열려요)`);
    if (d.kind === 'floor' || d.kind === 'wallpaper') {
      if (this.map.room[d.kind] === id) return;
      this.snapshot();
      this.map.room[d.kind] = id;
      return this.refresh();
    }
    if (this.ghost && !this.ghost.moving && this.ghost.id === id) return this.cancel();
    if (this.ghost) this.cancel();
    if (this.available(id) <= 0) return this.game.toast('가진 건 다 놓았어요 (방에서 하나를 📦 소품함에 넣으면 다시 놓을 수 있어요)');
    this.pick(id);
  }

  // ── 미리보기 들기·놓기 ──
  pick(id, moving = null) {
    this.clearGhost();
    const d = ROOM_ITEMS[id];
    const model = buildModel(id);
    model.traverse((o) => {
      if (!o.isMesh) return;
      o.material = o.material.clone();
      o.material.transparent = true;
      o.material.opacity = 0.55;
      o.material.depthWrite = false;
      o.castShadow = false;
    });
    this.ghostRoot.add(model);
    this.ghost = { id, def: d, rot: moving?.rot || 0, place: null, moving, model };
    const c = this.ui.conf;
    c.classList.remove('hidden');
    c.querySelector('.rm').classList.toggle('hidden', !moving);
    c.querySelector('[data-a=rotate]').classList.toggle('hidden', d.kind !== 'furniture');
    c.querySelector('.ok').textContent = moving ? '✔ 옮기기' : '✔ 확인';
    this.setWhy(moving ? '' : '방에서 놓을 자리를 눌러요');
    this.ghostRoot.visible = false;
    if (d.kind === 'prop') this.showSlots(true);
    this.renderPanel();
    if (moving) {
      if (moving.kind === 'furniture') this.place({ x: moving.x, z: moving.z });
      else if (moving.kind === 'prop') this.place({ host: this.map.room.items.find((h) => h.uid === moving.on), slot: moving.slot });
      else this.place({ wall: moving.wall, u: moving.u, v: moving.v });
    }
  }

  // 작은 소품을 들면 놓을 수 있는 지점이 반짝 (노랑 = 빈 자리, 분홍 = 찬 자리)
  showSlots(on) {
    this.slotMarks.traverse((o) => {
      if (o.isMesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
    this.slotMarks.clear();
    if (!on) return;
    const used = new Set();
    for (const it of this.map.room.items) {
      if (it.kind !== 'prop' || it.uid === this.ghost?.moving?.uid) continue;
      used.add(`${it.on}:${it.slot}`);
      if (def(it.id).size === 'l') used.add(`${it.on}:${it.slot + 1}`);
    }
    for (const host of this.map.room.items) {
      if (host.kind !== 'furniture') continue;
      (SLOTS[host.id] || []).forEach((_, k) => {
        const p = slotWorld(host, k);
        // 가구·소품에 가려도 보이게 맨 위에 그림. 빈 자리 = 분홍 동그라미 + 위에 뜬 하트, 찬 자리 = 흐린 동그라미
        const free = !used.has(`${host.uid}:${k}`);
        const top = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, depthTest: false, side: THREE.DoubleSide });
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.2, 24), top(free ? '#ff4fa0' : '#c9a0b4', free ? 0.95 : 0.45));
        ring.rotation.x = -Math.PI / 2;
        ring.position.copy(p).setY(p.y + 0.02);
        ring.renderOrder = 20;
        this.slotMarks.add(ring);
        if (free) {
          const dot = new THREE.Mesh(new THREE.CircleGeometry(0.12, 20), top('#fff27a', 0.7));
          dot.rotation.x = -Math.PI / 2;
          dot.position.copy(ring.position);
          dot.renderOrder = 19;
          const mark = new THREE.Mesh(heartGeometry(0.16, 0.04), top('#ff4fa0', 1));
          mark.position.copy(p).setY(p.y + 0.42);
          mark.renderOrder = 21;
          this.slotMarks.add(dot, mark);
        }
      });
    }
  }

  clearGhost() {
    this.ghostRoot.traverse((o) => {
      if (o.isMesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
    this.ghostRoot.clear();
    this.ghost = null;
    for (const c of this.cells) c.visible = false;
    this.showSlots(false);
    this.ui.conf.classList.add('hidden');
  }

  setWhy(t, bad) {
    const el = document.getElementById('dc-why');
    el.textContent = t;
    el.classList.toggle('hidden', !t);
    el.classList.toggle('bad', !!bad);
  }

  rotate() {
    const g = this.ghost;
    if (!g || g.def.kind !== 'furniture') return;
    g.rot = (g.rot + 1) % 4;
    if (g.place?.data) this.place({ x: g.place.data.x, z: g.place.data.z });
  }

  // 취소: 옮기던 거면 원래 자리로 (소품도 같이 돌아옴 — 집을 때 room에서 빼지 않았으니)
  cancel() {
    const g = this.ghost;
    if (g?.moving) {
      this.map.room.items.push(g.moving, ...(g.riders || []));
      this.undo.pop();
      this.map.rebuild();
    }
    this.clearGhost();
    this.renderPanel();
  }

  // 📦 소품함에 넣기 (가구면 그 위 소품도 같이)
  stash() {
    const g = this.ghost;
    if (!g?.moving) return;
    const withProps = (g.riders || []).length > 0;
    this.clearGhost();
    this.refresh();
    this.game.toast(withProps ? '📦 소품함에 넣었어요 (위에 있던 소품도 같이)' : '📦 소품함에 넣었어요');
  }

  ok() {
    const g = this.ghost;
    if (!g?.place?.data) return this.game.toast('먼저 방에서 놓을 자리를 눌러 주세요');
    if (!g.place.valid) return this.game.toast(g.place.why || '여기엔 놓을 수 없어요');
    if (!g.moving) this.snapshot();
    const room = this.map.room;
    const uid = g.moving?.uid ?? Math.max(0, ...room.items.map((i) => i.uid)) + 1;
    const it = { uid, id: g.id, kind: g.def.kind, ...g.place.data };
    room.items.push(it);
    // 가구를 옮기면 위 소품도 같이 (지점 번호 그대로)
    if (g.riders?.length) room.items.push(...g.riders);
    if (it.kind === 'prop') this.game.tutEvent?.('prop');
    this.clearGhost();
    this.refresh();
  }

  // 놓을 자리 계산 → 미리보기 이동 + 초록/빨강 + 이유
  place(spot) {
    const g = this.ghost;
    if (!g || !spot) return;
    const others = this.map.room.items;
    const d = g.def;
    let valid = false, data = null, pos = null, rotY = 0, why = '';
    this.cells.forEach((c) => {
      c.visible = false;
      c.scale.set(1, 1, 1);
    });
    if (d.kind === 'furniture') {
      const [w, dd] = dims(d, g.rot);
      data = { x: THREE.MathUtils.clamp(spot.x, 0, ROOM_N - w), z: THREE.MathUtils.clamp(spot.z, 0, ROOM_N - dd), rot: g.rot };
      const cells = cellsOf({ id: g.id, ...data });
      const taken = new Set();
      for (const it of others) {
        if (it.kind !== 'furniture' || !!def(it.id).rug !== !!d.rug) continue;
        for (const c of cellsOf(it)) taken.add(c.join(','));
      }
      valid = cells.every((c) => !taken.has(c.join(',')));
      if (!valid) why = d.rug ? '러그끼리는 겹칠 수 없어요' : '다른 가구와 겹쳐요';
      // 옮기는 가구 위 소품: 새 가구 모양이 같으니 지점 그대로 유지
      pos = furnitureCenter({ id: g.id, ...data });
      rotY = g.rot * (Math.PI / 2);
      cells.forEach(([cx, cz], i) => {
        const c = this.cells[i];
        c.visible = true;
        c.rotation.set(-Math.PI / 2, 0, 0);
        c.position.set(-HALF + cx + 0.5, 0.03, -HALF + cz + 0.5);
      });
    } else if (d.kind === 'prop') {
      if (!spot.host) {
        g.place = { valid: false, why: '책상·선반·화장대 위 반짝이는 자리에 놓아요' };
        this.ghostRoot.visible = false;
        return this.setWhy(g.place.why, true);
      }
      data = { on: spot.host.uid, slot: spot.slot };
      const need = d.size === 'l' ? [spot.slot, spot.slot + 1] : [spot.slot];
      const maxSlot = (SLOTS[spot.host.id] || []).length;
      const used = new Set();
      for (const it of others) {
        if (it.kind !== 'prop' || it.on !== spot.host.uid) continue;
        used.add(it.slot);
        if (def(it.id).size === 'l') used.add(it.slot + 1);
      }
      valid = need.every((s) => s < maxSlot && !used.has(s));
      if (!valid) why = need.some((s) => s >= maxSlot) ? '큰 소품은 나란한 자리 두 칸이 필요해요' : '이미 다른 소품이 있어요';
      pos = propWorld(spot.host, { id: g.id, slot: spot.slot }) || slotWorld(spot.host, spot.slot);
      rotY = spot.host.rot * (Math.PI / 2);
    } else if (d.kind === 'wall') {
      data = { wall: spot.wall, u: THREE.MathUtils.clamp(spot.u, 0, ROOM_N - d.w), v: THREE.MathUtils.clamp(spot.v, 0, WALL_ROWS - d.h) };
      const mine = wallCells({ id: g.id, ...data });
      const taken = new Set();
      for (const it of others) if (it.kind === 'wall') for (const c of wallCells(it)) taken.add(c);
      const onWindow = mine.some((c) => WINDOW_CELLS.has(c));
      valid = !onWindow && mine.every((c) => !taken.has(c));
      if (!valid) why = onWindow ? '창문 자리에는 걸 수 없어요' : '다른 벽 장식과 겹쳐요';
      pos = wallWorld({ id: g.id, ...data });
      rotY = spot.wall === 'left' ? Math.PI / 2 : 0;
      mine.forEach((key, i) => {
        const c = this.cells[i];
        const [, cu, cv] = key.split(':').map(Number);
        const along = -HALF + cu + 0.5, y = (cv + 0.5) * ROW_H;
        c.visible = true;
        c.rotation.set(0, rotY, 0);
        c.scale.set(1, ROW_H, 1);
        if (spot.wall === 'left') c.position.set(-HALF + 0.04, y, along);
        else c.position.set(along, y, -HALF + 0.04);
      });
    }
    if (!data || !pos) return;
    g.place = { valid, data, why };
    g.model.position.copy(pos);
    g.model.rotation.y = rotY;
    this.ghostRoot.visible = true;
    this.cellMat.color.set(valid ? '#4cd17a' : '#ff4d6d');
    this.setWhy(why, true);
  }

  rayAt(cx, cy) {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    return this.ray.ray;
  }

  // 화면 좌표 → 놓을 자리
  spotAt(cx, cy) {
    const g = this.ghost;
    const R = this.rayAt(cx, cy);
    const d = g.def;
    if (d.kind === 'wall') {
      const hits = [];
      const tb = (-HALF - R.origin.z) / R.direction.z;
      if (tb > 0) {
        const p = R.origin.clone().addScaledVector(R.direction, tb);
        if (p.x > -HALF && p.x < HALF && p.y > 0 && p.y < WALL_H) hits.push({ t: tb, wall: 'back', a: p.x + HALF, y: p.y });
      }
      const tl = (-HALF - R.origin.x) / R.direction.x;
      if (tl > 0) {
        const p = R.origin.clone().addScaledVector(R.direction, tl);
        if (p.z > -HALF && p.z < HALF && p.y > 0 && p.y < WALL_H) hits.push({ t: tl, wall: 'left', a: p.z + HALF, y: p.y });
      }
      hits.sort((a, b) => a.t - b.t);
      const h = hits[0];
      if (!h) return null;
      return { wall: h.wall, u: Math.round(h.a - d.w / 2), v: Math.round(h.y / ROW_H - d.h / 2) };
    }
    if (d.kind === 'prop') {
      let best = null, bd = 0.6;
      for (const host of this.map.room.items) {
        if (host.kind !== 'furniture') continue;
        (SLOTS[host.id] || []).forEach((_, slot) => {
          const dist = R.distanceToPoint(slotWorld(host, slot));
          if (dist < bd) {
            bd = dist;
            best = { host, slot };
          }
        });
      }
      return best || { host: null };
    }
    if (Math.abs(R.direction.y) < 1e-4) return null;
    const t = -R.origin.y / R.direction.y;
    if (t < 0) return null;
    const p = R.origin.clone().addScaledVector(R.direction, t);
    const [w, dd] = dims(d, g.rot);
    return { x: Math.round(p.x + HALF - w / 2), z: Math.round(p.z + HALF - dd / 2) };
  }

  // 놓인 것 누르기 → 집어 들기 (가구면 위 소품도 같이 들림)
  pickPlacedAt(cx, cy) {
    this.rayAt(cx, cy);
    const hit = this.ray.intersectObjects(this.map.decorRoot.children, true)[0];
    if (!hit) return false;
    let o = hit.object;
    while (o && o.userData.uid === undefined) o = o.parent;
    const it = o && this.map.room.items.find((i) => i.uid === o.userData.uid);
    if (!it) return false;
    this.snapshot();
    const riders = it.kind === 'furniture' ? this.map.room.items.filter((i) => i.kind === 'prop' && i.on === it.uid) : [];
    this.map.room.items = this.map.room.items.filter((i) => i !== it && !riders.includes(i));
    this.map.rebuild();
    this.tab = it.kind;
    this.pick(it.id, it);
    this.ghost.riders = riders;
    return true;
  }

  bindPointer() {
    let down = null;
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      if (document.body.classList.contains('decor-preview')) return this.endPreview();
      down = { x: e.clientX, y: e.clientY };
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.active || !this.ghost) return;
      if (e.pointerType !== 'mouse' && !down) return;
      const s = this.spotAt(e.clientX, e.clientY);
      if (s) this.place(s);
    });
    this.canvas.addEventListener('pointerup', (e) => {
      if (!this.active || !down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12;
      down = null;
      if (this.ghost) {
        const s = this.spotAt(e.clientX, e.clientY);
        if (s) this.place(s);
      } else if (!moved) this.pickPlacedAt(e.clientX, e.clientY);
    });
  }
}
