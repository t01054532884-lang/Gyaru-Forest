// 🎀 리본룸 — 내 방 장면 + 방 꾸미기 편집기 (뼈대)
// 참고 이미지: 준수/output/gyaru-ribbonroom-plan-20261130/images/02·07
// - 앞 두 면이 열린 미니어처 방 (뒷벽 z=-4, 왼벽 x=-4), 8×8 바닥 칸(1칸=1m), 고정 사선 카메라
// - 배치 데이터(JSON): { version, floor, wallpaper, items:[{uid,id,kind,x,z,rot, wall?, y?, surface?, slot?}] }
//   가구: x,z = 차지하는 칸의 왼쪽 위 칸 번호(0~7), rot = 0~3(90°씩)
//   작은 소품: surface = 올려 둔 가구 uid, slot = 그 가구의 놓을 자리 번호
//   벽 장식: wall = 'back'|'left', x = 벽을 따라간 거리(m), y = 높이(m)
// - 지금은 브라우저(localStorage 'garu-room-v1')에 저장. 서버(rooms 표)는 관리자팀이 붙임
// - 가구 모양·목록은 임시(코드 도형). 기획팀 10-리본룸-전환 문서 나오면 교체
import * as THREE from 'three';
import { mat, mesh, heartGeometry, signTexture } from './util.js';

export const ROOM_N = 8; // 칸 수
const HALF = ROOM_N / 2;
const WALL_H = 3.2;
const KEY = 'garu-room-v1';
const VERSION = 1;

// ── 바닥·벽지 ─────────────────────────────────
export const FLOORS = {
  pink: { name: '핑크 타일', a: '#ffd1e6', b: '#ffc2dd' },
  mint: { name: '민트 체크', a: '#e2f7ea', b: '#c9eed8' },
  wood: { name: '우유빛 원목', a: '#f1dcc0', b: '#e8cfae' },
  check: { name: '딸기우유 체크', a: '#ffffff', b: '#ffb8d9' },
};
export const WALLPAPERS = {
  stripe_mint: { name: '민트 줄무늬', a: '#e6f6ec', b: '#cdebd9' },
  stripe_pink: { name: '핑크 줄무늬', a: '#ffe3ef', b: '#ffcfe3' },
  dots: { name: '하트 땡땡이', a: '#ffd6e8', b: '#ffffff', heart: true },
  cream: { name: '크림', a: '#fff4e6', b: '#fff4e6' },
};

function floorTexture(f) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  const s = 512 / ROOM_N;
  for (let i = 0; i < ROOM_N; i++) for (let j = 0; j < ROOM_N; j++) {
    g.fillStyle = (i + j) % 2 ? f.b : f.a;
    g.fillRect(i * s, j * s, s, s);
  }
  g.strokeStyle = 'rgba(255,255,255,0.7)';
  g.lineWidth = 3;
  for (let i = 0; i <= ROOM_N; i++) {
    g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, 512); g.stroke();
    g.beginPath(); g.moveTo(0, i * s); g.lineTo(512, i * s); g.stroke();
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
  if (w.heart) {
    g.fillStyle = '#ff9ec4';
    g.font = '22px sans-serif';
    for (let y = 18; y < 256; y += 42) for (let x = ((y / 42) % 2) * 21 + 10; x < 512; x += 42) g.fillText('♥', x, y);
  } else if (w.a !== w.b) {
    g.fillStyle = w.b;
    for (let x = 0; x < 512; x += 32) g.fillRect(x, 0, 16, 256);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(2, 1);
  return t;
}

// ── 가구·소품 목록 (임시 6~8종씩) ────────────────────
// w,d: 칸 수 (rot 0 기준, 앞면 = +z), rug: 위로 걸어 다닐 수 있음, surfaces: 작은 소품 놓을 자리 [x,y,z] (가구 중심 기준)
export const CATALOG = {
  bed: { kind: 'furniture', name: '리본 침대', icon: '🛏️', w: 2, d: 3, surfaces: [] },
  desk: { kind: 'furniture', name: '하트 책상', icon: '🗄️', w: 2, d: 1, surfaces: [[-0.55, 0.78, -0.1], [0, 0.78, -0.15], [0.55, 0.78, -0.1]] },
  vanity: { kind: 'furniture', name: '조명 화장대', icon: '🪞', w: 2, d: 1, surfaces: [[-0.55, 0.78, 0.05], [0.55, 0.78, 0.05]] },
  shelf: { kind: 'furniture', name: '아치 책장', icon: '📚', w: 1, d: 1, surfaces: [[0, 1.86, 0], [0, 1.18, 0.05]] },
  wardrobe: { kind: 'furniture', name: '하트 옷장', icon: '🚪', w: 2, d: 1, surfaces: [] },
  chair: { kind: 'furniture', name: '하트 의자', icon: '🪑', w: 1, d: 1, surfaces: [] },
  plant: { kind: 'furniture', name: '큰 화분', icon: '🪴', w: 1, d: 1, surfaces: [] },
  rug: { kind: 'furniture', name: '리본 러그', icon: '🎀', w: 2, d: 2, rug: true, surfaces: [] },
  // 작은 소품 (가구 위 자리에만)
  lamp: { kind: 'small', name: '핑크 스탠드', icon: '💡' },
  perfume: { kind: 'small', name: '하트 향수', icon: '🧴' },
  giftbox: { kind: 'small', name: '선물 상자', icon: '🎁' },
  bear: { kind: 'small', name: '곰돌이', icon: '🧸' },
  cassette: { kind: 'small', name: '카세트', icon: '📻' },
  books: { kind: 'small', name: '책 한 줄', icon: '📕' },
  // 벽 장식
  neon: { kind: 'wall', name: '하트 네온', icon: '💗' },
  poster: { kind: 'wall', name: '하트 포스터', icon: '🖼️' },
  photos: { kind: 'wall', name: '사진 그리드', icon: '📸' },
  bigribbon: { kind: 'wall', name: '큰 리본', icon: '🎀' },
  clock: { kind: 'wall', name: '하트 시계', icon: '⏰' },
};

const C = { pink: '#ff9ec4', hot: '#ff4fa0', cream: '#fff6ea', white: '#ffffff', wood: '#e8c79a', mint: '#bfe8d0', green: '#6cc957' };

// 모양 만들기 (원점 = 바닥 가운데, 앞 = +z)
function buildModel(id) {
  const g = new THREE.Group();
  const add = (geo, color, x, y, z, parent = g) => {
    const m = mesh(geo, color, x, y, z);
    parent.add(m);
    return m;
  };
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  switch (id) {
    case 'bed': {
      add(B(1.9, 0.35, 2.9), C.cream, 0, 0.25, 0);
      add(B(1.8, 0.22, 2.8), C.white, 0, 0.52, 0);
      add(B(1.86, 0.08, 1.9), C.pink, 0, 0.66, 0.45);
      add(B(1.9, 1.1, 0.12), C.cream, 0, 0.55, -1.42);
      const h = new THREE.Mesh(heartGeometry(0.55, 0.18), mat(C.hot));
      h.position.set(0, 0.85, -1.1);
      h.rotation.x = -0.3;
      g.add(h);
      add(B(0.5, 0.16, 0.36), C.white, -0.45, 0.72, -1.0);
      add(B(0.5, 0.16, 0.36), C.white, 0.45, 0.72, -1.0);
      break;
    }
    case 'desk':
      add(B(1.9, 0.08, 0.9), C.cream, 0, 0.74, 0);
      for (const x of [-0.85, 0.85]) add(B(0.18, 0.72, 0.8), C.cream, x, 0.36, 0);
      add(B(0.5, 0.5, 0.75), C.pink, 0.6, 0.35, 0.02);
      break;
    case 'vanity': {
      add(B(1.9, 0.08, 0.8), C.cream, 0, 0.74, 0);
      for (const x of [-0.8, 0.8]) add(B(0.3, 0.72, 0.7), C.cream, x, 0.36, 0);
      const mir = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), new THREE.MeshBasicMaterial({ color: '#e8f7ff' }));
      mir.position.set(0, 1.35, -0.34);
      g.add(mir);
      add(new THREE.TorusGeometry(0.44, 0.04, 8, 28), C.pink, 0, 1.35, -0.35);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff3a8' }));
        b.position.set(Math.cos(a) * 0.5, 1.35 + Math.sin(a) * 0.5, -0.32);
        g.add(b);
      }
      break;
    }
    case 'shelf':
      add(B(0.9, 2.0, 0.6), C.cream, 0, 1.0, -0.05);
      add(B(0.78, 1.7, 0.5), '#ffe8f2', 0, 1.0, 0.02);
      for (const y of [0.45, 1.15]) add(B(0.8, 0.05, 0.52), C.cream, 0, y, 0.02);
      for (let k = 0; k < 5; k++) add(B(0.1, 0.34, 0.3), ['#ff9ec4', '#c9a0ff', '#9ad8ff', '#ffe38a', '#bfe8d0'][k], -0.3 + k * 0.14, 0.65, 0.05);
      break;
    case 'wardrobe':
      add(B(1.8, 2.1, 0.8), '#ffd1e6', 0, 1.05, 0);
      add(B(0.02, 1.9, 0.82), '#ff9ec4', 0, 1.05, 0.01);
      for (const x of [-0.45, 0.45]) {
        const h = new THREE.Mesh(heartGeometry(0.25, 0.05), mat(C.hot));
        h.position.set(x, 1.45, 0.42);
        g.add(h);
      }
      break;
    case 'chair': {
      add(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 16), C.pink, 0, 0.48, 0);
      add(new THREE.CylinderGeometry(0.04, 0.04, 0.45, 8), '#e8eef8', 0, 0.23, 0);
      add(new THREE.CylinderGeometry(0.25, 0.25, 0.03, 12), '#e8eef8', 0, 0.03, 0);
      const h = new THREE.Mesh(heartGeometry(0.55, 0.1), mat(C.pink));
      h.position.set(0, 0.85, -0.22);
      g.add(h);
      break;
    }
    case 'plant':
      add(new THREE.CylinderGeometry(0.28, 0.22, 0.45, 14), '#ffe3ef', 0, 0.22, 0);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const l = add(new THREE.SphereGeometry(0.26, 10, 8), k % 2 ? C.green : '#8fd694', Math.cos(a) * 0.18, 0.75 + (k % 3) * 0.15, Math.sin(a) * 0.18);
        l.scale.set(0.7, 1.3, 0.7);
      }
      break;
    case 'rug': {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.03, 32), mat('#fff6f0'));
      r.position.y = 0.02;
      r.scale.set(1, 1, 0.9);
      r.receiveShadow = true;
      g.add(r);
      for (const s of [-1, 1]) {
        const b = add(new THREE.ConeGeometry(0.22, 0.4, 4), C.hot, 0.2 * s, 0.05, 0);
        b.rotation.z = (Math.PI / 2) * s;
        b.scale.set(1, 1, 0.15);
      }
      break;
    }
    case 'lamp':
      add(new THREE.CylinderGeometry(0.08, 0.1, 0.04, 12), C.pink, 0, 0.02, 0);
      add(new THREE.CylinderGeometry(0.015, 0.015, 0.32, 6), C.white, 0, 0.18, 0);
      add(new THREE.ConeGeometry(0.13, 0.14, 14, 1, true), C.hot, 0, 0.36, 0);
      break;
    case 'perfume': {
      add(B(0.12, 0.14, 0.08), '#ffc2e0', 0, 0.07, 0);
      add(new THREE.CylinderGeometry(0.025, 0.025, 0.05, 8), '#ffd54a', 0, 0.17, 0);
      break;
    }
    case 'giftbox':
      add(B(0.22, 0.18, 0.22), C.pink, 0, 0.09, 0);
      add(B(0.24, 0.03, 0.05), C.white, 0, 0.18, 0);
      add(B(0.05, 0.03, 0.24), C.white, 0, 0.18, 0);
      break;
    case 'bear':
      add(new THREE.SphereGeometry(0.1, 12, 10), '#c98a5e', 0, 0.1, 0);
      add(new THREE.SphereGeometry(0.08, 12, 10), '#c98a5e', 0, 0.25, 0);
      for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.03, 8, 6), '#c98a5e', 0.06 * s, 0.32, 0);
      add(new THREE.SphereGeometry(0.03, 8, 6), C.hot, 0, 0.18, 0.08);
      break;
    case 'cassette':
      add(B(0.3, 0.16, 0.1), C.hot, 0, 0.08, 0);
      for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 10), C.white, 0.08 * s, 0.09, 0.05).rotation.x = Math.PI / 2;
      break;
    case 'books':
      for (let k = 0; k < 4; k++) add(B(0.06, 0.22, 0.16), ['#ff9ec4', '#c9a0ff', '#9ad8ff', '#ffe38a'][k], -0.1 + k * 0.07, 0.11, 0);
      break;
    case 'neon': {
      const h = new THREE.Mesh(heartGeometry(0.7, 0.05), new THREE.MeshBasicMaterial({ color: '#ff6fb5' }));
      g.add(h);
      break;
    }
    case 'poster': {
      add(B(0.8, 1.0, 0.03), C.white, 0, 0, 0);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.86), new THREE.MeshBasicMaterial({ map: signTexture('♥', '#ff9ec4', '#ffffff') }));
      p.position.z = 0.02;
      g.add(p);
      break;
    }
    case 'photos':
      for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) add(B(0.32, 0.38, 0.02), ['#ffe38a', '#9ad8ff', '#ff9ec4', '#c9a0ff', '#bfe8d0', '#ffd6a5'][i * 3 + j], (j - 1) * 0.38, (i - 0.5) * 0.44, 0);
      break;
    case 'bigribbon':
      for (const s of [-1, 1]) {
        const b = add(new THREE.ConeGeometry(0.32, 0.6, 4), C.pink, 0.3 * s, 0, 0);
        b.rotation.z = (Math.PI / 2) * s;
        b.scale.z = 0.2;
      }
      add(new THREE.SphereGeometry(0.1, 10, 8), C.hot, 0, 0, 0.02);
      break;
    case 'clock':
      add(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 24), C.white, 0, 0, 0).rotation.x = Math.PI / 2;
      add(new THREE.TorusGeometry(0.3, 0.04, 8, 24), C.pink, 0, 0, 0);
      add(B(0.02, 0.2, 0.02), '#3a2a33', 0, 0.08, 0.04);
      add(B(0.14, 0.02, 0.02), '#3a2a33', 0.06, 0, 0.04);
      break;
  }
  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

// ── 배치 계산 ─────────────────────────────────
const dims = (def, rot) => (rot % 2 ? [def.d, def.w] : [def.w, def.d]);
// 가구 중심 (월드)
function furnitureCenter(it) {
  const def = CATALOG[it.id];
  const [w, d] = dims(def, it.rot);
  return new THREE.Vector3(-HALF + it.x + w / 2, 0, -HALF + it.z + d / 2);
}
function cellsOf(it) {
  const def = CATALOG[it.id];
  const [w, d] = dims(def, it.rot);
  const out = [];
  for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) out.push([it.x + i, it.z + j]);
  return out;
}
// 가구의 소품 자리 (월드 좌표)
function surfaceSlots(it) {
  const def = CATALOG[it.id];
  const c = furnitureCenter(it);
  const a = it.rot * (Math.PI / 2);
  return (def.surfaces || []).map(([x, y, z]) => new THREE.Vector3(c.x + x * Math.cos(a) + z * Math.sin(a), y, c.z - x * Math.sin(a) + z * Math.cos(a)));
}
function wallPos(it) {
  return it.wall === 'left' ? new THREE.Vector3(-HALF + 0.07, it.y, -HALF + it.x) : new THREE.Vector3(-HALF + it.x, it.y, -HALF + 0.07);
}

export function loadRoom() {
  try {
    const r = JSON.parse(localStorage.getItem(KEY));
    if (r && r.version === VERSION && Array.isArray(r.items)) return r;
  } catch {
    /* 깨진 값은 무시 */
  }
  // 처음 방: 침대·러그·화분만 놓아 둠
  return {
    version: VERSION, floor: 'pink', wallpaper: 'stripe_mint', nextUid: 4,
    items: [
      { uid: 1, id: 'bed', kind: 'furniture', x: 0, z: 0, rot: 0 },
      { uid: 2, id: 'rug', kind: 'furniture', x: 3, z: 3, rot: 0 },
      { uid: 3, id: 'plant', kind: 'furniture', x: 7, z: 0, rot: 0 },
    ],
  };
}
function saveRoom(r) {
  localStorage.setItem(KEY, JSON.stringify(r));
}

// ── 내 방 맵 ─────────────────────────────────
export function roomMap(state) {
  const root = new THREE.Group();
  root.visible = false;
  const m = {
    id: 'room', name: '내 방', emoji: '🏠',
    root, colliders: [], groundMeshes: [], pickables: [], npcs: [], farms: [], targets: [], updaters: [],
    spawn: new THREE.Vector3(0.5, 0, 2.5), spawnRot: Math.PI / 4,
    sky: { bg: '#cfe9ff', fog: [40, 90], sun: 1.9, hemi: 1.15, sunColor: '#ffffff' },
    clamp: (p) => {
      p.x = THREE.MathUtils.clamp(p.x, -HALF + 0.35, HALF - 0.35);
      p.z = THREE.MathUtils.clamp(p.z, -HALF + 0.35, HALF - 0.35);
    },
    update(t, dt) {
      for (const u of m.updaters) u(t, dt);
    },
    newDay() {},
  };
  // 고정 사선 카메라 (오른쪽 앞 위에서 방 전체) — 세로 화면은 더 멀리
  m.fixedCam = (pos, look, aspect) => {
    const k = aspect < 0.6 ? 2.5 : aspect < 0.8 ? 2.1 : aspect < 1.2 ? 1.35 : 1; // 세로로 좁을수록 멀리서 (방 전체가 보이게)
    pos.set(5.7 * k, 7.3 * k, 7.4 * k);
    look.set(-0.5, 0.5, -0.5);
  };
  // 바깥: 건물 옥상 느낌의 크림 받침 + 아래 핑크 벽
  const base = mesh(new THREE.BoxGeometry(ROOM_N + 1.2, 0.6, ROOM_N + 1.2), '#fff1f6', 0, -0.32, 0, { receive: true });
  root.add(base);
  root.add(mesh(new THREE.BoxGeometry(ROOM_N + 1.6, 3, ROOM_N + 1.6), '#ffd1e6', 0, -2.1, 0));
  const ground = new THREE.Mesh(new THREE.BoxGeometry(200, 1, 200), mat('#bfe6a8'));
  ground.position.y = -4;
  root.add(ground);
  // 바닥
  const floorMat = new THREE.MeshToonMaterial({ color: '#ffffff' });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_N, ROOM_N), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.005;
  floor.receiveShadow = true;
  root.add(floor);
  m.groundMeshes.push(floor);
  m.floor = floor;
  // 벽 2면 (뒷벽·왼벽) + 위 테두리
  const wallMat = new THREE.MeshToonMaterial({ color: '#ffffff' });
  const back = new THREE.Mesh(new THREE.BoxGeometry(ROOM_N + 0.2, WALL_H, 0.2), [mat('#ffd1e6'), mat('#ffd1e6'), mat('#ff9ec4'), mat('#ffd1e6'), wallMat, mat('#ffd1e6')]);
  back.position.set(0, WALL_H / 2, -HALF - 0.1);
  back.receiveShadow = true;
  root.add(back);
  const left = new THREE.Mesh(new THREE.BoxGeometry(0.2, WALL_H, ROOM_N), [wallMat, mat('#ffd1e6'), mat('#ff9ec4'), mat('#ffd1e6'), mat('#ffd1e6'), mat('#ffd1e6')]);
  left.position.set(-HALF - 0.1, WALL_H / 2, 0);
  left.receiveShadow = true;
  root.add(left);
  m.walls = { back, left };
  for (const [x, z, w, d] of [[0, -HALF - 0.1, ROOM_N + 0.5, 0.35], [-HALF - 0.1, 0, 0.35, ROOM_N + 0.3]]) root.add(mesh(new THREE.BoxGeometry(w, 0.12, d), '#ff9ec4', x, WALL_H + 0.06, z));
  // 걸레받이
  root.add(mesh(new THREE.BoxGeometry(ROOM_N, 0.14, 0.04), '#ff9ec4', 0, 0.07, -HALF + 0.02, { cast: false }));
  root.add(mesh(new THREE.BoxGeometry(0.04, 0.14, ROOM_N), '#ff9ec4', -HALF + 0.02, 0.07, 0, { cast: false }));
  // 왼벽 창문 (체크 커튼)
  const win = new THREE.Group();
  win.position.set(-HALF + 0.03, 1.75, 1.6);
  win.rotation.y = Math.PI / 2;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.3), new THREE.MeshBasicMaterial({ color: '#bfe6ff' }));
  win.add(glass);
  win.add(mesh(new THREE.BoxGeometry(1.9, 0.08, 0.06), C.white, 0, 0.68, 0.02), mesh(new THREE.BoxGeometry(1.9, 0.08, 0.06), C.white, 0, -0.68, 0.02), mesh(new THREE.BoxGeometry(0.06, 1.3, 0.06), C.white, 0, 0, 0.02));
  for (const s of [-1, 1]) win.add(mesh(new THREE.BoxGeometry(0.4, 1.6, 0.05), '#ffc2dd', 1.05 * s, -0.05, 0.06));
  root.add(win);
  m.window = win;

  // 배치된 가구·소품·벽 장식
  const decor = new THREE.Group();
  root.add(decor);
  m.decorRoot = decor;
  m.room = loadRoom();
  m.models = new Map(); // uid → Object3D

  m.applyStyle = () => {
    const f = FLOORS[m.room.floor] || FLOORS.pink;
    floorMat.map?.dispose();
    floorMat.map = floorTexture(f);
    floorMat.needsUpdate = true;
    const w = WALLPAPERS[m.room.wallpaper] || WALLPAPERS.stripe_mint;
    wallMat.map?.dispose();
    wallMat.map = wallTexture(w);
    wallMat.needsUpdate = true;
  };

  // 배치 → 3D 모델 + 충돌(러그 말고 가구 칸)
  m.rebuild = (room = m.room) => {
    decor.traverse((o) => o.isMesh && o.geometry.dispose());
    decor.clear();
    m.models.clear();
    m.colliders.length = 0;
    const byUid = new Map(room.items.map((it) => [it.uid, it]));
    for (const it of room.items) {
      const def = CATALOG[it.id];
      if (!def) continue;
      const g = buildModel(it.id);
      if (def.kind === 'furniture') {
        g.position.copy(furnitureCenter(it));
        g.rotation.y = it.rot * (Math.PI / 2);
        if (!def.rug) for (const [cx, cz] of cellsOf(it)) m.colliders.push({ x: -HALF + cx + 0.5, z: -HALF + cz + 0.5, r: 0.5 });
      } else if (def.kind === 'small') {
        const host = byUid.get(it.surface);
        const p = host && surfaceSlots(host)[it.slot];
        if (!p) continue;
        g.position.copy(p);
        g.rotation.y = (host.rot + (it.rot || 0)) * (Math.PI / 2);
      } else {
        g.position.copy(wallPos(it));
        if (it.wall === 'left') g.rotation.y = Math.PI / 2;
      }
      g.userData.uid = it.uid;
      decor.add(g);
      m.models.set(it.uid, g);
    }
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
// 하단 탭(가구·작은 소품·벽 장식·바닥) → 고르면 반투명 미리보기 + 칸 초록/빨강 → 🔄 회전 · ✓ 확인 · ✕ 취소
// 놓인 것을 누르면 집어 들기(옮기기·치우기). 되돌리기 · 미리보기 · 저장(브라우저)
export class RoomEditor {
  constructor(game, map, { camera, canvas }) {
    this.game = game;
    this.map = map;
    this.camera = camera;
    this.canvas = canvas;
    this.ray = new THREE.Raycaster();
    this.tab = 'furniture';
    this.ghost = null; // {id, def, rot, place, moving}
    this.undo = [];
    this.build3d();
    this.buildUI();
    this.bindPointer();
  }

  get active() {
    return this.game.mode === 'decor';
  }

  build3d() {
    const R = this.map.root;
    // 바닥 칸 선 (꾸미기 중에만)
    const pts = [];
    for (let i = 0; i <= ROOM_N; i++) {
      pts.push(-HALF + i, 0.02, -HALF, -HALF + i, 0.02, HALF, -HALF, 0.02, -HALF + i, HALF, 0.02, -HALF + i);
    }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.grid = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#ff4fa0', transparent: true, opacity: 0.35 }));
    this.grid.visible = false;
    R.add(this.grid);
    // 놓을 칸 표시 (초록/빨강) — 칸 9개까지 재사용
    this.cellMat = new THREE.MeshBasicMaterial({ color: '#4cd17a', transparent: true, opacity: 0.7, depthWrite: false });
    this.cells = [];
    for (let k = 0; k < 9; k++) {
      const c = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.96), this.cellMat);
      c.rotation.x = -Math.PI / 2;
      c.position.y = 0.03;
      c.visible = false;
      R.add(c);
      this.cells.push(c);
    }
    // 소품 자리·벽 위치 표시 동그라미
    this.dot = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.2, 20), this.cellMat);
    this.dot.visible = false;
    R.add(this.dot);
    this.ghostRoot = new THREE.Group();
    R.add(this.ghostRoot);
  }

  buildUI() {
    const top = document.createElement('div');
    top.id = 'decor-top';
    top.className = 'hidden';
    top.innerHTML = `<span class="dc-title">🎀 방 꾸미기</span><span id="dc-hint">아래에서 고르고 방을 눌러 놓아요</span>
      <button data-a="undo">↩ 되돌리기</button><button data-a="preview">👁 미리보기</button><button data-a="save" class="dc-save">💾 저장</button><button data-a="close">✕</button>`;
    document.body.appendChild(top);
    const panel = document.createElement('div');
    panel.id = 'decor-panel';
    panel.className = 'hidden';
    panel.innerHTML = `<div id="dc-tabs"></div><div id="dc-strip"></div>`;
    document.body.appendChild(panel);
    const conf = document.createElement('div');
    conf.id = 'decor-confirm';
    conf.className = 'hidden';
    conf.innerHTML = `<button data-a="rotate" title="돌리기 (R)">🔄</button><button data-a="ok" class="ok">✓ 확인</button><button data-a="cancel">✕ 취소</button><button data-a="remove" class="rm">🗑 치우기</button>`;
    document.body.appendChild(conf);
    this.ui = { top, panel, conf };
    const act = (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'undo') this.undo_();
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
      if (!this.active || e.target.tagName === 'INPUT') return;
      if (e.code === 'KeyR' && this.ghost) this.rotate();
      else if (e.code === 'Enter' && this.ghost) this.ok();
      else if (e.code === 'Escape') this.ghost ? this.cancel() : this.close();
      else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') this.undo_();
    });
  }

  // ── 열기·닫기·저장 ──
  open() {
    const g = this.game;
    if (g.mode !== 'play' || g.mapId !== 'room') return;
    g.mode = 'decor';
    this.saved = JSON.stringify(this.map.room);
    this.undo = [];
    this.ghost = null;
    this.grid.visible = true;
    g.player.visible = false;
    document.body.classList.add('decor-open');
    this.ui.top.classList.remove('hidden');
    this.ui.panel.classList.remove('hidden');
    this.renderPanel();
    this.refresh();
  }

  exit() {
    this.clearGhost();
    this.grid.visible = false;
    this.game.player.visible = true;
    document.body.classList.remove('decor-open', 'decor-preview');
    for (const k of ['top', 'panel', 'conf']) this.ui[k].classList.add('hidden');
    if (this.game.mode === 'decor') this.game.mode = 'play';
  }

  save() {
    if (this.ghost) this.cancel();
    saveRoom(this.map.room);
    this.saved = JSON.stringify(this.map.room);
    const n = this.map.room.items.length;
    this.exit();
    this.game.toast('💾 방을 저장했어요! 예뻐요 🎀');
    // 바뀐 배치로 내 캐릭터가 가구 안에 있으면 빈 칸으로
    this.game.unstuck?.();
    if (n > 0) this.game.tutEvent('decor');
  }

  close() {
    const dirty = JSON.stringify(this.map.room) !== this.saved;
    if (dirty && !confirm('저장하지 않은 꾸미기가 있어요. 그냥 나갈까요?')) return;
    if (dirty) {
      this.map.room = JSON.parse(this.saved);
      this.map.applyStyle();
      this.map.rebuild();
    }
    this.exit();
  }

  snapshot() {
    this.undo.push(JSON.stringify(this.map.room));
    if (this.undo.length > 40) this.undo.shift();
  }

  undo_() {
    if (this.ghost) return this.cancel();
    const s = this.undo.pop();
    if (!s) return this.game.toast('더 되돌릴 게 없어요');
    this.map.room = JSON.parse(s);
    this.map.applyStyle();
    this.refresh();
  }

  // 미리보기: 꾸미기 화면 가리고 3초 동안 방만
  preview() {
    if (this.ghost) this.cancel();
    document.body.classList.add('decor-preview');
    this.grid.visible = false;
    clearTimeout(this.pvT);
    this.pvT = setTimeout(() => {
      document.body.classList.remove('decor-preview');
      if (this.active) this.grid.visible = true;
    }, 3000);
  }

  refresh() {
    this.map.rebuild();
    this.renderPanel();
  }

  // ── 하단 목록 ──
  renderPanel() {
    const tabs = [['furniture', '🪑 가구'], ['small', '🎁 작은 소품'], ['wall', '🖼️ 벽 장식'], ['floor', '🧩 바닥']];
    this.ui.panel.querySelector('#dc-tabs').innerHTML = tabs.map(([t, n]) => `<button class="${this.tab === t ? 'on' : ''}" data-tab="${t}">${n}</button>`).join('');
    const strip = this.ui.panel.querySelector('#dc-strip');
    strip.innerHTML = '';
    const card = (icon, name, on, fn, sub = '') => {
      const b = document.createElement('button');
      b.className = 'dc-card' + (on ? ' on' : '');
      b.innerHTML = `<span class="ic">${icon}</span><span class="nm">${name}</span>${sub ? `<small>${sub}</small>` : ''}`;
      b.onclick = fn;
      strip.appendChild(b);
    };
    if (this.tab === 'floor') {
      for (const [id, f] of Object.entries(FLOORS)) card(`<i class="sw" style="background:linear-gradient(135deg,${f.a} 50%,${f.b} 50%)"></i>`, f.name, this.map.room.floor === id, () => this.setStyle('floor', id), '바닥');
      for (const [id, w] of Object.entries(WALLPAPERS)) card(`<i class="sw" style="background:repeating-linear-gradient(90deg,${w.a} 0 6px,${w.b} 6px 12px)"></i>`, w.name, this.map.room.wallpaper === id, () => this.setStyle('wallpaper', id), '벽지');
      return;
    }
    for (const [id, def] of Object.entries(CATALOG)) {
      if (def.kind !== this.tab) continue;
      card(def.icon, def.name, this.ghost?.id === id && !this.ghost.moving, () => this.pick(id));
    }
    const n = this.map.room.items.length;
    this.setHint(this.tab === 'small' ? '💡 작은 소품은 책상·화장대·책장 위에 놓을 수 있어요' : this.tab === 'wall' ? '💡 벽 장식은 뒷벽·왼쪽 벽에 걸어요' : `놓인 것 ${n}개 · 놓인 가구를 누르면 옮기거나 치울 수 있어요`);
  }

  setHint(t) {
    document.getElementById('dc-hint').textContent = t;
  }

  setStyle(key, id) {
    if (this.map.room[key] === id) return;
    this.snapshot();
    this.map.room[key] = id;
    this.map.applyStyle();
    this.renderPanel();
  }

  // ── 고르기·미리보기·놓기 ──
  pick(id, moving = null) {
    this.clearGhost();
    const def = CATALOG[id];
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
    this.ghost = { id, def, rot: moving?.rot || 0, place: null, moving, model };
    this.ui.conf.classList.remove('hidden');
    this.ui.conf.querySelector('.rm').classList.toggle('hidden', !moving);
    this.ui.conf.querySelector('[data-a=rotate]').classList.toggle('hidden', def.kind !== 'furniture');
    this.ghostRoot.visible = false;
    this.renderPanel();
    this.setHint(def.kind === 'furniture' ? '방 바닥을 눌러 자리를 정하고 ✓ 확인 (🔄 돌리기)' : def.kind === 'small' ? '책상·화장대·책장 위 동그라미 자리를 눌러요' : '벽을 눌러 걸 자리를 정해요');
    if (moving) this.place(moving.kind === 'furniture' ? { x: moving.x, z: moving.z } : null, moving);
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
    this.dot.visible = false;
    this.ui.conf.classList.add('hidden');
  }

  rotate() {
    const g = this.ghost;
    if (!g || g.def.kind !== 'furniture') return;
    g.rot = (g.rot + 1) % 4;
    if (g.place) this.place({ x: g.place.x, z: g.place.z });
  }

  cancel() {
    const g = this.ghost;
    if (g?.moving) {
      // 옮기던 것 제자리로
      this.map.room.items.push(g.moving);
      this.map.rebuild();
    }
    this.clearGhost();
    this.renderPanel();
  }

  remove() {
    const g = this.ghost;
    if (!g?.moving) return;
    // 옮기던 것은 이미 목록에서 빠져 있음 → 위에 놓인 소품도 같이 치움
    this.map.room.items = this.map.room.items.filter((it) => it.surface !== g.moving.uid);
    this.clearGhost();
    this.refresh();
    this.game.toast('치웠어요 🧹');
  }

  ok() {
    const g = this.ghost;
    if (!g?.place) return this.game.toast('먼저 방에서 놓을 자리를 눌러 주세요');
    if (!g.place.valid) return this.game.toast('여기엔 놓을 수 없어요 (빨간 칸)');
    if (!g.moving) this.snapshot();
    const room = this.map.room;
    const it = { uid: g.moving?.uid ?? room.nextUid++, id: g.id, kind: g.def.kind, ...g.place.data };
    delete it.valid;
    room.items.push(it);
    const keep = g.def;
    this.clearGhost();
    this.refresh();
    // 같은 것을 또 놓기 쉽게 다시 들기 (옮기기였으면 끝)
    if (!keep.rug && keep.kind === 'furniture') this.setHint('놓았어요! 또 놓으려면 목록에서 다시 골라요');
  }

  // 놓을 자리 계산 (pt = 바닥 칸 {x,z} / 소품은 slot / 벽은 {wall,x,y})
  place(spot, moving) {
    const g = this.ghost;
    if (!g) return;
    const room = this.map.room;
    const others = room.items.filter((it) => it !== moving);
    let valid = false, data = null, pos = null, rotY = 0, cells = [];
    if (g.def.kind === 'furniture' && spot) {
      const [w, d] = dims(g.def, g.rot);
      const x = THREE.MathUtils.clamp(spot.x, 0, ROOM_N - w);
      const z = THREE.MathUtils.clamp(spot.z, 0, ROOM_N - d);
      data = { x, z, rot: g.rot };
      cells = cellsOf({ id: g.id, ...data });
      const taken = new Set();
      for (const it of others) {
        const def = CATALOG[it.id];
        if (def.kind !== 'furniture' || !!def.rug !== !!g.def.rug) continue;
        for (const [cx, cz] of cellsOf(it)) taken.add(cx + ',' + cz);
      }
      valid = cells.every(([cx, cz]) => !taken.has(cx + ',' + cz));
      pos = furnitureCenter({ id: g.id, ...data });
      rotY = g.rot * (Math.PI / 2);
    } else if (g.def.kind === 'small' && spot?.host) {
      data = { surface: spot.host.uid, slot: spot.slot, rot: 0 };
      valid = !others.some((it) => it.surface === spot.host.uid && it.slot === spot.slot);
      pos = spot.p;
      rotY = spot.host.rot * (Math.PI / 2);
    } else if (g.def.kind === 'wall' && spot?.wall) {
      data = { wall: spot.wall, x: spot.x, y: spot.y };
      valid = !others.some((it) => it.wall === spot.wall && Math.hypot(it.x - spot.x, it.y - spot.y) < 0.9);
      pos = wallPos(data);
      rotY = spot.wall === 'left' ? Math.PI / 2 : 0;
    }
    if (!data) return;
    g.place = { valid, data };
    g.model.position.copy(pos);
    g.model.rotation.y = rotY;
    this.ghostRoot.visible = true;
    this.cellMat.color.set(valid ? '#4cd17a' : '#ff4d6d');
    this.cells.forEach((c, k) => {
      c.visible = k < cells.length;
      if (c.visible) c.position.set(-HALF + cells[k][0] + 0.5, 0.03, -HALF + cells[k][1] + 0.5);
    });
    this.dot.visible = g.def.kind !== 'furniture';
    if (this.dot.visible) {
      this.dot.position.copy(pos).add(g.def.kind === 'wall' ? new THREE.Vector3(spot.wall === 'left' ? 0.03 : 0, 0, spot.wall === 'left' ? 0 : 0.03) : new THREE.Vector3(0, 0.02, 0));
      this.dot.rotation.set(g.def.kind === 'wall' ? 0 : -Math.PI / 2, rotY, 0);
    }
  }

  // 화면 좌표 → 놓을 자리
  spotAt(cx, cy) {
    const g = this.ghost;
    const ndc = new THREE.Vector2((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    const R = this.ray.ray;
    if (g.def.kind === 'wall') {
      // 뒷벽(z=-4)·왼벽(x=-4) 평면과 만나는 점
      const hits = [];
      const tb = (-HALF - R.origin.z) / R.direction.z;
      if (tb > 0) {
        const p = R.origin.clone().addScaledVector(R.direction, tb);
        if (p.x > -HALF && p.x < HALF && p.y > 0 && p.y < WALL_H) hits.push({ t: tb, wall: 'back', x: p.x + HALF, y: p.y });
      }
      const tl = (-HALF - R.origin.x) / R.direction.x;
      if (tl > 0) {
        const p = R.origin.clone().addScaledVector(R.direction, tl);
        if (p.z > -HALF && p.z < HALF && p.y > 0 && p.y < WALL_H) hits.push({ t: tl, wall: 'left', x: p.z + HALF, y: p.y });
      }
      hits.sort((a, b) => a.t - b.t);
      const h = hits[0];
      if (!h) return null;
      const snap = (v, lo, hi) => THREE.MathUtils.clamp(Math.round(v * 2) / 2, lo, hi);
      return { wall: h.wall, x: snap(h.x, 0.5, ROOM_N - 0.5), y: snap(h.y, 0.8, WALL_H - 0.5) };
    }
    if (g.def.kind === 'small') {
      // 가구 위 자리 중 손가락(광선)에 가장 가까운 곳
      let best = null, bd = 0.55;
      for (const host of this.map.room.items) {
        if (CATALOG[host.id]?.kind !== 'furniture') continue;
        surfaceSlots(host).forEach((p, slot) => {
          const d = R.distanceToPoint(p);
          if (d < bd) { bd = d; best = { host, slot, p }; }
        });
      }
      return best;
    }
    // 가구: 바닥 평면 y=0
    if (Math.abs(R.direction.y) < 1e-4) return null;
    const t = -R.origin.y / R.direction.y;
    if (t < 0) return null;
    const p = R.origin.clone().addScaledVector(R.direction, t);
    const [w, d] = dims(g.def, g.rot);
    return { x: Math.round(p.x + HALF - w / 2), z: Math.round(p.z + HALF - d / 2) };
  }

  // 놓인 것 누르기 → 집어 들기
  pickPlacedAt(cx, cy) {
    const ndc = new THREE.Vector2((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    const hit = this.ray.intersectObjects(this.map.decorRoot.children, true)[0];
    if (!hit) return false;
    let o = hit.object;
    while (o && o.userData.uid === undefined) o = o.parent;
    const it = o && this.map.room.items.find((i) => i.uid === o.userData.uid);
    if (!it) return false;
    this.snapshot();
    this.map.room.items = this.map.room.items.filter((i) => i !== it);
    this.map.rebuild();
    this.tab = it.kind === 'furniture' ? 'furniture' : it.kind;
    this.pick(it.id, it);
    // 소품·벽 장식은 원래 자리부터 보여 주기
    if (it.kind === 'small') {
      const host = this.map.room.items.find((h) => h.uid === it.surface);
      if (host) this.place({ host, slot: it.slot, p: surfaceSlots(host)[it.slot] }, it);
    } else if (it.kind === 'wall') this.place({ wall: it.wall, x: it.x, y: it.y }, it);
    return true;
  }

  bindPointer() {
    let down = null;
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      down = { x: e.clientX, y: e.clientY };
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.active || !this.ghost) return;
      // 마우스는 올려만 둬도 따라오고, 손가락은 누른 채 끌 때 따라옴
      if (e.pointerType !== 'mouse' && !down) return;
      const s = this.spotAt(e.clientX, e.clientY);
      if (s) this.place(s, this.ghost.moving);
    });
    this.canvas.addEventListener('pointerup', (e) => {
      if (!this.active || !down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12;
      down = null;
      if (this.ghost) {
        const s = this.spotAt(e.clientX, e.clientY);
        if (s) this.place(s, this.ghost.moving);
      } else if (!moved) this.pickPlacedAt(e.clientX, e.clientY);
    });
  }
}
