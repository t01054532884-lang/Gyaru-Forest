// 맵 목록: 내 방(room.js) · 마을 · 힐링캠프 (농장·광산은 기획 13번대로 지움 — 돈은 🌷 리본 가든)
// 맵마다 root 그룹 하나에 씬을 만들고, 지금 맵만 보이게 켠다.
// 맵 공통 모양: { id, name, emoji, root, colliders, groundMeshes, pickables, npcs, farms, targets,
//                spawn, spawnRot, clamp(pos), sky, update(t,dt), newDay(state), mini }
// targets: 다가가면 행동 버튼이 뜨는 것들 {type, pos, r, obj, label(), active?(), act(game)}
import * as THREE from 'three';
import { foldGeometry, footOf } from './groundArt.js';
import { mat, mesh, rng, signTexture } from './util.js';
import { createNPC, SORA } from './npcs.js';
import { STAR, FISHING } from './items.js';
import { isWinter, winterArt, lightStringArt } from './winter.js';
import { isGyaruXmas } from './gyaruXmas.js';
import { addCenterProps } from './centerNpc.js'; // 기획 47번 상점 부스 · 출석 게시판 (스위치 centerNpc)
import { addShibuya, signpostArt } from './shibuya.js';
import { gi } from './icons.js';
import { natureProp, isCityVillage } from './world.js'; // 🌲 14번 ⑥ 소나무 그림 // 🖼️ 캠프 장소 아이콘 (14번 08) — 행동 버튼(innerHTML)에 나옴

// ✨ 둥근 빛 그림 (가운데 하얗고 바깥으로 부드럽게 번짐) — 반딧불·불티·별이 각진 도형·네모로 보이지 않게. 색은 재질 color 로
let _glowTex = null;
function glowTexture() {
  if (_glowTex) return _glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.22, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.28)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  _glowTex = new THREE.CanvasTexture(c);
  _glowTex.colorSpace = THREE.SRGBColorSpace;
  return _glowTex;
}
// 🌊 캠프 호수 물 그림 (512×512, 처음 한 번만 그림 — 매 프레임 다시 그리지 않음): 온천 물처럼 밝은 물결 무늬 + 옅게 번지는 가장자리 + 진한 외곽선
let _lakeTex = null;
function lakeTexture() {
  if (_lakeTex) return _lakeTex;
  const S = 512, C = S / 2, R = 244, c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d'), r = rng(2412);
  x.save();
  x.beginPath(); x.arc(C, C, R, 0, Math.PI * 2); x.clip();
  const base = x.createRadialGradient(C, C, 0, C, C, R);
  base.addColorStop(0, '#4b9fbd'); base.addColorStop(0.7, '#63b2c6'); base.addColorStop(1, '#9ad3dc'); // 밤 캠프라 온천보다 조금 깊은 물빛
  x.fillStyle = base; x.fillRect(0, 0, S, S);
  // 물결 무늬: 짧게 휘어진 밝은 줄 (온천 그림의 물결 그물 느낌)
  x.lineCap = 'round';
  for (let k = 0; k < 120; k++) {
    const px = r() * S, py = r() * S, len = 18 + r() * 34, a = (r() - 0.5) * 0.6, bend = (r() - 0.5) * 18;
    const dx = Math.cos(a) * len, dy = Math.sin(a) * len;
    x.strokeStyle = `rgba(235,252,250,${0.18 + r() * 0.26})`;
    x.lineWidth = 2 + r() * 2.5;
    x.beginPath(); x.moveTo(px - dx, py - dy); x.quadraticCurveTo(px, py + bend, px + dx, py + dy); x.stroke();
  }
  // 반짝 점
  for (let k = 0; k < 26; k++) { x.fillStyle = 'rgba(255,255,255,0.7)'; x.beginPath(); x.ellipse(r() * S, r() * S, 2 + r() * 3, 1.2 + r(), 0, 0, Math.PI * 2); x.fill(); }
  // 가장자리: 옅은 물빛으로 번짐
  const rim = x.createRadialGradient(C, C, R * 0.8, C, C, R);
  rim.addColorStop(0, 'rgba(214,244,242,0)'); rim.addColorStop(1, 'rgba(214,244,242,0.75)');
  x.fillStyle = rim; x.fillRect(0, 0, S, S);
  x.restore();
  // 진한 외곽선 (다른 그림 테두리와 비슷한 짙은 갈색)
  x.strokeStyle = '#5a3c3c'; x.lineWidth = 5;
  x.beginPath(); x.arc(C, C, R - 2.5, 0, Math.PI * 2); x.stroke();
  _lakeTex = new THREE.CanvasTexture(c);
  _lakeTex.colorSpace = THREE.SRGBColorSpace;
  _lakeTex.anisotropy = 4;
  return _lakeTex;
}
// 찌 물결선 (128×128): 앞·뒤 반원 두 줄, 양끝으로 갈수록 흐려짐
let _ripTex = null;
function rippleTexture() {
  if (_ripTex) return _ripTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.lineCap = 'round';
  // 밝은 물 위에서도 보이게: 짙은 물빛 줄 위에 하얀 줄을 겹침
  for (const [col, w, rr] of [['30,96,128', 6, 51.5], ['255,255,255', 3.5, 49.5]]) for (const [a0, a1] of [[0.12, 0.88], [1.12, 1.88]]) {
    const N = 28;
    for (let i = 0; i < N; i++) {
      const u0 = i / N, u1 = (i + 1) / N, al = Math.sin(Math.PI * (u0 + u1) / 2) * (w > 5 ? 0.55 : 1);
      x.strokeStyle = `rgba(${col},${al.toFixed(3)})`;
      x.lineWidth = w;
      x.beginPath(); x.arc(64, 64, rr, Math.PI * (a0 + (a1 - a0) * u0), Math.PI * (a0 + (a1 - a0) * u1)); x.stroke();
    }
  }
  _ripTex = new THREE.CanvasTexture(c);
  return _ripTex;
}
// 줄전구 전구 (32×32): 하얀 알 + 짙은 테두리 + 반짝 (색은 재질 color 로 물듦)
let _bulbTex = null;
function bulbTexture() {
  if (_bulbTex) return _bulbTex;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const x = c.getContext('2d');
  x.fillStyle = '#ffffff'; x.strokeStyle = '#5a3c3c'; x.lineWidth = 2.5;
  x.beginPath(); x.ellipse(16, 17, 9, 11, 0, 0, Math.PI * 2); x.fill(); x.stroke();
  x.fillStyle = '#7a5a43'; x.fillRect(12, 2, 8, 5); // 꼭지
  x.fillStyle = 'rgba(255,255,255,0.95)'; x.beginPath(); x.ellipse(12.5, 13, 2.5, 3.5, -0.4, 0, Math.PI * 2); x.fill();
  _bulbTex = new THREE.CanvasTexture(c);
  _bulbTex.colorSpace = THREE.SRGBColorSpace;
  return _bulbTex;
}
// 카메라와 거리 d: 1.2 안은 0 → 3.0 부터 1 (가까이 온 빛이 화면을 크게 덮지 않게)
const nearFade = (d) => Math.min(1, Math.max(0, (d - 1.2) / 1.8));

export const MAP_INFO = {
  // art = 그림 C-6 맵 카드 (12/13)
  room: { name: '내 방', emoji: '🏠', desc: '내가 꾸민 룸', art: '/camp/map-card-room.webp' },
  // 🏙️ ?city=1 미리보기에선 도시 맵 카드 (GPT 23번 ②)
  plaza: { name: '마을', emoji: '⛲', desc: '이웃들과 샵이 모인 파스텔 마을', art: isCityVillage() ? '/city/map-card-city.webp' : '/camp/map-card-plaza.webp' },
  camp: { name: '힐링캠프', emoji: '🔥', desc: '불멍 · 온천 · 해먹 · 바베큐', art: '/camp/map-card-camp.webp' },
};
// 맵 카드 '지금 있는 사람 수': 서버 /channels?map= 의 채널 인원 합 (내 방은 없음). 그림 C-6 오면 MAP_INFO[id].art = '/ui/map-<id>.png'
export const MAP_COUNTED = new Set(['plaza', 'camp']);
export const MAP_ORDER = ['room', 'plaza', 'camp'];

const clampN = THREE.MathUtils.clamp;
const rectClamp = (x0, x1, z0, z1) => (p) => {
  p.x = clampN(p.x, x0, x1);
  p.z = clampN(p.z, z0, z1);
};
const circleClamp = (R) => (p) => {
  const r = Math.hypot(p.x, p.z);
  if (r > R) p.multiplyScalar(R / r);
};

function baseMap(id) {
  const root = new THREE.Group();
  root.visible = false;
  const m = {
    id,
    ...MAP_INFO[id],
    root,
    colliders: [],
    groundMeshes: [],
    pickables: [],
    npcs: [],
    farms: [],
    targets: [],
    updaters: [],
    sky: null,
    spawn: new THREE.Vector3(0, 0, 8),
    spawnRot: Math.PI,
    update(t, dt) {
      for (const u of m.updaters) u(t, dt);
    },
    newDay() {},
  };
  return m;
}

function ground(m, w, d, color, y = 0) {
  const g = new THREE.Mesh(new THREE.BoxGeometry(w, 2, d), mat(color));
  g.position.y = y - 1;
  g.receiveShadow = true;
  m.root.add(g);
  m.groundMeshes.push(g);
  return g;
}


// 🧭 맵 이동 이정표 = 그림 S-7 (src/shibuya.js signpostArt)
// 🪵 캠프 나무 표지판 (기획 24-4-1) — 그림 C-1 판 위에 글자, 판 폭에 맞춰 줄임. 다가가면 커짐(main.js 가 m.signs 를 키움)
// 🪵 그림 C-1 camp-sign-board (판 비어 있음, 겨울 12/15~1/6 은 눈 쌓인 판) 위에 게임이 글자를 씀
// 원본 1448×1086 중 그림이 있는 곳 x 205~1235 · y 110~1005 만 씀. 판 가운데 = 위에서 37%
const SIGN_CROP = [205, 110, 1030, 895], SIGN_TEXT_Y = 0.369;
let signImg = null;
function signArt() {
  if (!signImg) {
    signImg = new Promise((res) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => res(null);
      im.src = isWinter() ? '/camp/sign-board-snow.webp' : '/camp/sign-board.webp';
    });
  }
  return signImg;
}
function campSign(m, text, x, z, rotY = 0) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = Math.round((512 * SIGN_CROP[3]) / SIGN_CROP[2]);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  signArt().then((im) => {
    const ctx = c.getContext('2d');
    if (im) {
      const k = im.naturalWidth / 1448; // 줄인 그림 배율
      ctx.drawImage(im, SIGN_CROP[0] * k, SIGN_CROP[1] * k, SIGN_CROP[2] * k, SIGN_CROP[3] * k, 0, 0, c.width, c.height);
    }
    let fs = 84;
    ctx.font = `${fs}px "Jua", "Malgun Gothic", sans-serif`;
    while (ctx.measureText(text).width > 430 && fs > 30) ctx.font = `${(fs -= 2)}px "Jua", "Malgun Gothic", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 9;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#fff3dc'; // 밝은 나무판 위에서 잘 읽히게: 진한 갈색 글자 + 크림 테두리
    ctx.strokeText(text, 256, c.height * SIGN_TEXT_Y + 4);
    ctx.fillStyle = '#5a2e14';
    ctx.fillText(text, 256, c.height * SIGN_TEXT_Y + 4);
    tex.needsUpdate = true;
  });
  const W = 2.2, H = (W * SIGN_CROP[3]) / SIGN_CROP[2];
  const g = new THREE.Group();
  const board = new THREE.Group(); // 다가가면 커짐 (땅에서부터)
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, color: '#e9e4f2' }));
  pl.position.y = H / 2;
  board.add(pl);
  g.add(board);
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  m.root.add(g);
  m.colliders.push({ x, z, r: 0.2 });
  (m.signs ||= []).push({ board, pos: g.position });
  return g;
}

// 🧭 이정표: 팻말에 적힌 곳 = 누르면 뜨는 버튼 (관리자팀 12/14 "팻말엔 내 방이 있는데 맵 이동 하나만 떠서 헷갈려요")
//  [⛲ 마을]·[🏠 내 방]·[♨️ 힐링캠프] = 맵 카드와 같은 반짝 텔레포트(5초), [🧭 맵 이동] = 맵 카드
//  튜토리얼 잠금은 openWorldMap 이 그대로 지킴 (잠겨 있으면 안내만 뜨고 mode 가 'worldmap' 이 안 됨)
const DEST_LABEL = { plaza: '⛲ 마을', room: '🏠 내 방', camp: '♨️ 힐링캠프' };
function goByPost(g, id) {
  g.endTalk();
  g.openWorldMap();
  if (g.mode === 'worldmap') g.startTeleport(id);
}
const travelTarget = (m, pos, obj, dests) => {
  addPostHint(obj);
  return addTarget(m, {
    type: 'travel', pos, r: 1.6, obj, label: () => '🧭 이정표 (눌러서 이동)',
    act: (g) => {
      if (g.mode !== 'play') return;
      g.mode = 'dialog';
      g.ui.dialog('🧭 이정표', '어디로 갈까요? 고르면 반짝이며 5초 뒤에 도착해요.', [
        ...dests.map((id) => ({ label: DEST_LABEL[id], fn: () => goByPost(g, id) })),
        { label: '🧭 맵 이동', fn: () => { g.endTalk(); g.openWorldMap(); } },
        { label: '닫기', fn: () => g.endTalk() },
      ]);
    },
  });
};
// 이정표 위 '눌러서 이동' 말풍선 (살짝 위아래로 움직임) — 누를 수 있는 물건이라는 표시
let hintTex = null;
function addPostHint(post) {
  if (!hintTex) {
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 84;
    const c = cv.getContext('2d');
    const r = 26;
    c.beginPath();
    c.moveTo(r + 4, 4); c.arcTo(252, 4, 252, 64, r); c.arcTo(252, 64, 4, 64, r); c.arcTo(4, 64, 4, 4, r); c.arcTo(4, 4, 252, 4, r);
    c.closePath();
    c.fillStyle = '#1e1420';
    c.fill();
    c.lineWidth = 5;
    c.strokeStyle = '#ff4fa3';
    c.stroke();
    c.beginPath(); // 아래 꼬리
    c.moveTo(114, 62); c.lineTo(128, 80); c.lineTo(142, 62);
    c.fillStyle = '#ff4fa3';
    c.fill();
    c.font = '900 30px Pretendard, "Apple SD Gothic Neo", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#ffffff';
    c.fillText('눌러서 이동', 128, 35);
    hintTex = new THREE.CanvasTexture(cv);
    hintTex.colorSpace = THREE.SRGBColorSpace;
  }
  const hint = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.62), new THREE.MeshBasicMaterial({ map: hintTex, transparent: true, depthWrite: false, fog: false }));
  hint.renderOrder = 5;
  hint.onBeforeRender = () => (hint.position.y = 3.5 + Math.sin(performance.now() / 380) * 0.07);
  hint.position.set(0, 3.5, 0.1);
  post.add(hint);
}

function tree(color, s = 1, pine = false) {
  const t = new THREE.Group();
  t.scale.setScalar(s);
  if (pine) {
    // 🌲 그림 소나무 (14번 ⑥, 겨울엔 눈 쌓인 판) — 원뿔 3단 도형 대신
    t.add(natureProp('tree-pine', 2.0, 0.4));
  } else {
    t.add(mesh(new THREE.CylinderGeometry(0.13, 0.18, 1.3, 8), '#b98a63', 0, 0.65, 0));
    t.add(mesh(new THREE.SphereGeometry(0.9, 14, 12), color, 0, 1.75, 0));
    t.add(mesh(new THREE.SphereGeometry(0.6, 12, 10), color, 0.45, 2.2, 0.2));
    t.add(mesh(new THREE.SphereGeometry(0.55, 12, 10), color, -0.45, 2.1, -0.2));
  }
  return t;
}

function addTarget(m, t) {
  m.targets.push(t);
  if (t.obj) {
    t.obj.userData.tgt = t;
    m.pickables.push(t.obj);
  }
  return t;
}

// 🏙️ 도시 마을 미니맵: 인도(연핑크) + 갸루 대로·리본 거리(회색) + 가게 아이콘
function cityMini(world) {
  const C = world.cityPlaces;
  return {
    x0: -19, x1: 19, z0: -33, z1: 33,
    draw(ctx, P, sc) {
      ctx.fillStyle = '#e9d6e0';
      ctx.fillRect(0, 0, 999, 999);
      const rect = (x0, z0, x1, z1, col) => {
        const [a, b] = P(x0, z0), [c, d] = P(x1, z1);
        ctx.fillStyle = col;
        ctx.fillRect(a, b, c - a, d - b);
      };
      rect(-18, -32, 18, 32, '#ffe1ee');
      rect(-3, -32, 3, 32, '#8d8496');
      rect(-18, -3, 18, 3, '#8d8496');
      rect(-3, -3, 3, 3, '#ff9ec4');
      circle(ctx, P(world.fountain.x, world.fountain.z), 2.6 * sc, '#bfeaff');
    },
    icons: C,
  };
}

// ── 광장 섬 (기존 world.js 씬을 감싼다) ─────────────────
export function plazaMap(root, world, npcs) {
  const m = baseMap('plaza');
  m.root = root;
  m.colliders = world.colliders;
  m.groundMeshes = world.groundMeshes;
  m.npcs = npcs;
  // 🏙️ 도시 마을 (기획 25 1단계): 스폰 = 강아지 동상 모모 앞(만남의 장소) · 걷는 곳 = 도시 36×64 네모
  const CITY = !!world.city;
  m.spawn = CITY ? new THREE.Vector3(-4.9, 0, 9.6) : new THREE.Vector3(0, 0, 4.5);
  m.spawnRot = 0;
  m.clamp = CITY ? rectClamp(-17.4, 17.4, -31.4, 31.4) : circleClamp(32);
  const F = CITY ? [world.fountain.x, world.fountain.z] : [0, 0]; // 분수 광장 가운데
  // 🏙️ 시부야 마을 (그림 13번 S-1~6): GAL TOWER · 전광판 · 모모 동상 · 스티커 사진 부스 · 잡지 가판대 · 네온 간판
  const shibuya = addShibuya(m, root, { addTarget, colliders: m.colliders, city: CITY });
  if (CITY) addCenterProps(m, root, F);
  m.update = (t, dt) => {
    world.update(t, dt);
    shibuya.update(t, dt);
  };
  // ❄️ 겨울 시즌 (기획 24-1): 분수 위에 큰 트리 + 하트 대신 · 이정표 둘레 전구 줄 · 🎄 소원 빌기(하루 1번)
  if (isWinter()) {
    // 12/13: 분수가 그림(겨울판 = 눈 얹은 분수)이 되어 트리는 분수 왼쪽 뒤 광장 가장자리에 (분수를 가리지 않게)
    // 그림 W-1 village-xmas-tree-big (오너먼트·전구·별 + 아래 선물 상자)
    const tr = { group: new THREE.Group(), update() {} };
    tr.group.add(winterArt('xmas-tree-big', 2.6, 720 / 457));
    const TR = CITY ? [F[0] - 3.4, F[1] - 1.2] : [-3.1, -2.4];
    tr.group.position.set(TR[0], 0, TR[1]);
    m.colliders.push({ x: TR[0], z: TR[1], r: 0.8 });
    root.add(tr.group);
    // 그림 W-2 리스: 내 방(집) 문 위
    // 집 그림 판(z -8.6)이 카메라 쪽으로 기울어 보여서 1m 앞에 띄움 — 화면에선 문 위에 걸린 자리
    const wreath = winterArt('wreath', 0.8, 256 / 242);
    wreath.position.set(world.houseDoor.x - 0.3, 1.45 * (CITY ? 1.25 : 1), world.houseDoor.z - 1.3 * (CITY ? 1.25 : 1) + (CITY ? 0.3 : 0));
    root.add(wreath);
    const strs = [];
    // 광장 둘레 전구 줄: 분수 둘레 8개 기둥 사이
    const poles = [];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + 0.2;
      const PR = CITY ? 3.4 : 4.4; // 도시: 분수 광장이 작아서 기둥 둘레도 작게
      const p = new THREE.Vector3(F[0] + Math.cos(a) * PR, 2.1, F[1] + Math.sin(a) * PR);
      poles.push(p);
      root.add(mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.1, 6), '#f8f4ff', p.x, 1.05, p.z));
    }
    for (let k = 0; k < 8; k++) {
      const s = lightStringArt(poles[k], poles[(k + 1) % 8], 0.45); // 그림 W-4 전구 줄
      root.add(s.group);
      strs.push(s);
    }
    const base = m.update;
    m.update = (t, dt) => {
      base(t, dt);
      tr.update(t);
      for (const s of strs) s.update(t);
    };
    // 🖤 46번: 큰 트리 옆에 블랙 갸루 트리 · 'MERRY GYARU' 네온 (방 소품 그림 그대로) — 갸루 크리스마스(12/20~)이면서 겨울 장식 기간(~1/6)일 때만 = 1/6에 같이 치움
    if (isGyaruXmas()) {
      const art = (file, w, ratio) => {
        const t = new THREE.TextureLoader().load(`/room2d/props/${file}.webp`);
        t.colorSpace = THREE.SRGBColorSpace;
        const h = w * ratio, geo = new THREE.PlaneGeometry(w, h);
        geo.translate(0, h / 2, 0);
        return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.45 }));
      };
      const BT = [TR[0] + 2.1, TR[1] - 0.7]; // 큰 트리 오른쪽 뒤 (왼쪽은 메이크업 가게)
      const bt = art('xmas_black_tree', 1.9, 440 / 276);
      bt.position.set(BT[0], 0, BT[1]);
      root.add(bt);
      m.colliders.push({ x: BT[0], z: BT[1], r: 0.7 });
      // 네온은 트리 앞 검은 기둥 두 개 위에
      const NX = TR[0] + 0.9, NZ = TR[1] + 2.3; // 두 트리 앞 광장 바닥 (서 있는 네온 간판 · 분수에 안 가리게)
      const neon = art('xmas_neon_sign', 2.3, 235 / 380);
      neon.position.set(NX, 0.95, NZ);
      root.add(neon);
      for (const dx of [-0.85, 0.85]) root.add(mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.1, 6), '#2b1b2b', NX + dx, 0.55, NZ - 0.02));
      m.colliders.push({ x: NX, z: NZ, r: 0.4 });
    }
    addTarget(m, { type: 'wish', pos: new THREE.Vector3(TR[0], 0, TR[1] + 1.2), r: 1.4, obj: tr.group, label: () => '🎄 소원 빌기', act: (g) => g.xmasWish() });
  }
  // 🏠 마을 집 = 내 방(홈피) 들어가는 문 (제작자 12/13: '내 방'은 홈피만. 자는 건 내 방 침대에서)
  addTarget(m, { type: 'door', pos: world.houseDoor, r: 1.5, label: () => '🏠 내 방 들어가기', act: (g) => g.goRoom() });
  // 🏙️ 도시: 실제 건물 (GPT 23번 ③) — 부동산 = 방 테마 상점(기획 25 5-1, 키라 NPC 전엔 건물을 눌러 엶)
  //  NPC 는 각자 가게 문 앞으로 (기획 25 'NPC 자리'), 순자 할머니 = 레트로 카페 앞
  if (CITY) {
    const C = world.city;
    addTarget(m, { type: 'realty', pos: C.realtyDoor, r: 1.6, label: () => '🏠 하우스 메이커 샵 (방 테마·넓히기)', act: (g) => import('./themeShop.js').then((x) => x.openThemeShop(g)) });
    const H = { ...world.cityNpcHomes, sunja: C.sunjaHome };
    for (const n of npcs) {
      const h = H[n.def.id];
      if (!h) continue;
      n.def.home = h;
      n.group.position.set(...h);
      n.target = null;
    }
  }
  // 🧭 순자 할머니 바로 옆 이정표 — 다가가면 [🧭 맵 이동] → 맵 카드
  // 그림 S-7 이정표: 팻말 [분홍 ←, 민트 →, 크림 ←]
  const post = new THREE.Group();
  post.add(signpostArt(['🏠 내 방', '♨️ 힐링캠프', '🧭 맵 이동']));
  if (CITY) post.position.set(-7.4, 0, 8.4); // 모모 동상 옆 (만남의 장소)
  else post.position.set(3.5, 0, -4.9);
  root.add(post);
  m.colliders.push({ x: post.position.x, z: post.position.z, r: 0.3 });
  m.travelPost = post.position;
  travelTarget(m, post.position, post, ['room', 'camp']);
  m.mini = CITY ? cityMini(world) : {
    x0: -34, x1: 34, z0: -34, z1: 34,
    draw(ctx, P, sc) {
      ctx.fillStyle = '#8fdcff';
      ctx.fillRect(0, 0, 999, 999);
      circle(ctx, P(0, 0), 33 * sc, '#ffe9c2');
      circle(ctx, P(0, 0), 30 * sc, '#9be08a');
      ctx.strokeStyle = '#f6e2c0';
      ctx.lineCap = 'round';
      for (const p of world.paths) {
        ctx.lineWidth = p.w * sc;
        ctx.beginPath();
        ctx.moveTo(...P(p.x1, p.z1));
        ctx.lineTo(...P(p.x2, p.z2));
        ctx.stroke();
      }
      circle(ctx, P(0, 0), 4.2 * sc, '#f7e3c4');
    },
    icons: [
      // [x, z, 아이콘, 라벨] — 라벨은 큰 지도(mapView)에 (제작자 12/11 "가게가 어디인지")
      [0, 0, '⛲', '분수 광장'], [-9, -9, '🏠', '내 방 (집)'], [10.5, 4, '🎀', '팬시숍'], [-11, 5, '👗', '꾸미기샵'], [13, -2.5, '💄', '메이크업샵'],
      [-6.5, 17, '💇', '헤어살롱'], [0, 19, '☀️', '태닝샵'], [6.5, 17, '💉', '뷰티클리닉'], [15.5, 16.5, '💅', '네일숍'], [1, -7.5, '☕', '레트로 카페'],
    ],
  };
  return m;
}

// 🏕️ 캠프 소품 그림 (14번 c-camp2, 12/13): public/camp/<id>.webp — server/tools/camp-art.mjs 가 투명 둘레 잘라 요청서 크기로
//  판 하나: 원점 = 그림 아래 가운데. face = true 면 늘 카메라 쪽으로 돌아섬(불멍·온천처럼 옆에서 보는 화면용), 아니면 +z 고정
const SHOP_SIGN_Y = 0.15;
const CAMP_ART = { 'camp-fire-1': [192, 256], 'camp-log-seat': [384, 173], 'camp-skewer': [107, 128], 'camp-tent': [512, 422], 'camp-tent-snow': [512, 430], 'camp-dock': [768, 413], 'camp-bobber': [46, 64], 'camp-shop-sora': [444, 512], 'camp-hammock': [640, 360] };
const campTex = new Map();
function campTexture(id) {
  if (!campTex.has(id)) {
    const t = new THREE.TextureLoader().load(`/camp/${id}.webp`);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    campTex.set(id, t);
  }
  return campTex.get(id);
}
// 🪨 모닥불 둘레 돌: nature/rock.webp(461×321) 판, 발이 땅에 닿게 · 카메라 쪽으로 돌림 · 짝수/홀수 좌우 뒤집어 같은 돌 반복이 덜 보이게
let fireStoneMat = null;
function fireStone(w, x, z, flip) {
  if (!fireStoneMat) {
    const t = new THREE.TextureLoader().load('/nature/rock.webp');
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    fireStoneMat = new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, color: '#e6e0f0' });
  }
  const h = (w * 321) / 461;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2 - 0.02, 0), fireStoneMat);
  if (flip) m.scale.x = -1;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.add(m);
  const wp = new THREE.Vector3();
  m.onBeforeRender = (r, sc, cam) => {
    g.getWorldPosition(wp);
    g.rotation.y = Math.atan2(cam.position.x - wp.x, cam.position.z - wp.z);
  };
  return g;
}
function campArt(id, w, { face = false, color = '#e6e0f0', y = 0 } = {}) {
  const [pw, ph] = CAMP_ART[id];
  const h = (w * ph) / pw;
  const geo = y ? new THREE.PlaneGeometry(w, h).translate(0, h / 2 + y, 0) : foldGeometry(w, h, ...footOf(id)); // 🧷 발판은 바닥에 눕힘 (찌는 물에 잠겨서 그대로)
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: campTexture(id), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, color }));
  if (face) {
    const wp = new THREE.Vector3();
    m.onBeforeRender = (r, sc, cam) => {
      m.parent?.getWorldPosition(wp);
      const yaw = Math.atan2(cam.position.x - wp.x, cam.position.z - wp.z) - (m.parent?.rotation.y || 0);
      m.rotation.y = yaw;
    };
  }
  return m;
}

// ── 힐링캠프: 밤하늘 · 모닥불 · 통나무 의자 ─────────────
export function campMap(state) {
  const m = baseMap('camp');
  const R = m.root;
  const rand = rng(31337);
  ground(m, 140, 140, '#6fa86a');
  const lawn = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 0.02, 40), mat('#8cc77f'));
  lawn.position.y = 0.01;
  lawn.receiveShadow = true;
  R.add(lawn);
  m.clamp = circleClamp(16.5);
  m.spawn = new THREE.Vector3(0, 0, 8.5);
  m.sky = { bg: '#161443', fog: [22, 80], sun: 0.55, hemi: 0.55, sunColor: '#a9b8ff', night: true };
  m.fire = new THREE.Vector3(0, 0, 0);
  // 🧭 들어오는 곳 옆 이정표 (돌아가는 길)
  {
    const post = new THREE.Group();
    post.add(signpostArt(['⛲ 마을', '🏠 내 방', '🧭 맵 이동']));
    post.position.set(2.4, 0, 9.6);
    R.add(post);
    m.colliders.push({ x: 2.4, z: 9.6, r: 0.3 });
    travelTarget(m, post.position, post, ['plaza', 'room']);
  }

  // 밤하늘: 별 + 달
  const N = 500, sp = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const a = rand() * Math.PI * 2, e = 0.08 + rand() * 1.4;
    sp[i * 3] = Math.cos(a) * Math.cos(e) * 95;
    sp[i * 3 + 1] = Math.sin(e) * 95;
    sp[i * 3 + 2] = Math.sin(a) * Math.cos(e) * 95;
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const starMat = new THREE.PointsMaterial({ color: '#ffffff', size: 1.3, map: glowTexture(), fog: false, transparent: true, depthWrite: false }); // 네모 점 대신 둥근 빛
  const stars = new THREE.Points(sg, starMat);
  R.add(stars);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(4, 24, 16), new THREE.MeshBasicMaterial({ color: '#fff6d0', fog: false }));
  moon.position.set(-35, 42, -70);
  R.add(moon);

  // 모닥불
  const fire = new THREE.Group();
  // 둘레 돌: 외곽선 없는 각진 도형(12면체) 대신 이미 있는 바위 그림(nature/rock, 겨울에도 눈 없는 것)을 작게 — 늘 카메라를 보는 판
  //   (관리자 12/24 — 옆의 모닥불·통나무·온천 바위 그림과 맞춤). 앞쪽 돌은 불 그림 아래를 가리고 뒤쪽 돌은 불 뒤로 숨음(깊이)
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    fire.add(fireStone(0.46 + (k % 3) * 0.06, Math.cos(a) * 0.9, Math.sin(a) * 0.9, k % 2 === 1));
  }
  // 그림 camp-fire-1~4: 장작 자리가 같은 4프레임 → 0.11초마다 바꿔 끼워 타오르게 (네 장을 같은 테두리로 잘라 안 흔들림)
  const fireFrames = [1, 2, 3, 4].map((i) => campTexture(`camp-fire-${i}`));
  const fireArt = campArt('camp-fire-1', 1.5, { face: true, color: '#ffffff' });
  fireArt.position.y = 0.02;
  fire.add(fireArt);
  // 불씨 파티클
  const EN = 60, ep = new Float32Array(EN * 3), ev = [];
  for (let i = 0; i < EN; i++) ev.push({ life: rand() * 2, sp: 0.6 + rand() * 0.8, ox: (rand() - 0.5) * 0.6, oz: (rand() - 0.5) * 0.6, ph: rand() * 6 });
  const eg = new THREE.BufferGeometry();
  eg.setAttribute('position', new THREE.BufferAttribute(ep, 3));
  // 불티: 네모 점 대신 둥근 빛 그림 · 카메라가 아주 가까우면 흐려짐
  const embers = new THREE.Points(eg, new THREE.PointsMaterial({ color: '#ffb347', size: 0.16, map: glowTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  embers.onBeforeRender = (_r, _s, cam) => { embers.material.opacity = nearFade(cam.position.distanceTo(fire.position) - 1.2); };
  fire.add(embers);
  R.add(fire);
  const fireLight = new THREE.PointLight('#ff9a4a', 11, 16, 1.2);
  fireLight.position.set(0, 1.3, 0);
  R.add(fireLight);
  m.colliders.push({ x: 0, z: 0, r: 1.15 });
  m.updaters.push((t, dt) => {
    fireArt.material.map = fireFrames[Math.floor(t / 0.11) % 4];
    fireLight.intensity = 11 + Math.sin(t * 9) * 1.4 + Math.sin(t * 23) * 0.8 + Math.sin(t * 3.1) * 0.9; // 은은한 깜빡임
    for (let i = 0; i < EN; i++) {
      const e = ev[i];
      e.life += dt * e.sp * 0.6;
      if (e.life > 2) { e.life = 0; e.ox = (rand() - 0.5) * 0.6; e.oz = (rand() - 0.5) * 0.6; }
      ep[i * 3] = e.ox + Math.sin(t * 2 + e.ph) * 0.15 * e.life;
      ep[i * 3 + 1] = 0.4 + e.life * 1.3;
      ep[i * 3 + 2] = e.oz + Math.cos(t * 1.7 + e.ph) * 0.15 * e.life;
    }
    eg.attributes.position.needsUpdate = true;
    starMat.opacity = 0.75 + Math.sin(t * 1.3) * 0.2;
    stars.rotation.y = t * 0.004;
  });

  // 바베큐 꼬치 (구울 때만 보임)
  // 그림 camp-skewer (마시멜로 꼬치) — 구울수록 노릇노릇 → 타면 까맣게 (색을 곱해서)
  const skewer = new THREE.Group();
  skewer.position.set(0.35, 1.0, 0.25);
  const skewerArt = campArt('camp-skewer', 0.7, { face: true, color: '#ffffff' });
  skewer.add(skewerArt);
  const foodMat = skewerArt.material;
  skewer.visible = false;
  R.add(skewer);
  const cooked = new THREE.Color('#d9a066');
  m.setGrill = (color, prog = 0) => {
    skewer.visible = !!color;
    if (!color) return;
    foodMat.color.set('#ffffff').lerp(cooked, Math.min(1, prog) * 0.6);
    if (prog > 1.5) foodMat.color.set('#5a4038'); // 탄 음식
  };
  m.updaters.push((t) => (skewer.position.y = 1.0 + Math.sin(t * 2) * 0.03));

  // 통나무 의자 4개
  m.seats = [0.8, -0.8, Math.PI - 0.8, Math.PI + 0.8].map((ang, i) => {
    const pos = new THREE.Vector3(Math.sin(ang) * 2.8, 0, Math.cos(ang) * 2.8);
    // 그림 camp-log-seat (3:2 판) — 둘러앉은 자리마다 카메라 쪽을 보는 통나무
    const g = new THREE.Group();
    g.position.copy(pos);
    g.add(campArt('camp-log-seat', 1.6, { face: true }));
    R.add(g);
    m.colliders.push({ x: pos.x, z: pos.z, r: 0.45 });
    const seat = { pos, ang, i };
    addTarget(m, { type: 'seat', pos, r: 1.45, obj: g, label: () => `${gi('map-icon-camp-fire', '🔥')} 불멍하기`, act: (game) => game.sitAt(i) });
    return seat;
  });

  // 텐트 (여기서 자면 캠프에서 아침)
  const tent = new THREE.Group();
  tent.position.set(-6.5, 0, -4.5);
  // 그림 camp-tent (겨울 12/15~1/6 은 camp-tent-snow)
  tent.add(campArt(isWinter() ? 'camp-tent-snow' : 'camp-tent', 3.8));
  R.add(tent);
  m.colliders.push({ x: -6.5, z: -4.5, r: 1.6 });
  m.tentWake = new THREE.Vector3(-5.2, 0, -2.6);
  addTarget(m, { type: 'tent', pos: new THREE.Vector3(-5.6, 0, -3.3), r: 1.6, obj: tent, label: () => `${gi('map-icon-camp-tent', '🏕️')} 베이스캠프에서 취침`, act: (g) => g.askSleep('camp') });
  // 🪵 장소마다 표지판 (기획 24-4-1) — 온천 표지판은 온천 만들 때
  campSign(m, '🔥 불멍하기', -1.9, 4.3);
  campSign(m, '🍖 바베큐', 1.9, 4.3);
  campSign(m, '🏕️ 베이스캠프 (취침)', -3.7, -3.4, 0.5);

  // 🎣 호숫가 (동쪽) + 나무 부두
  // 물: 파란 원판(외곽선 없음) 대신 코드로 한 번만 그린 캔버스 그림 — 밝은 물결 무늬 · 옅게 번지는 가장자리 · 진한 외곽선 (관리자 12/24, 새 그림 생성 없이)
  const lake = new THREE.Mesh(new THREE.CircleGeometry(3.4, 48), new THREE.MeshBasicMaterial({ map: lakeTexture(), transparent: true, alphaTest: 0.05, color: '#e6e0f0' }));
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(9.6, 0.03, 3);
  R.add(lake);
  // 둘레 돌: 12면체 대신 모닥불과 같은 바위 그림 (크기 3가지 · 좌우 뒤집기를 엇갈려 반복이 덜 보이게)
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * Math.PI * 2;
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a)) - Math.PI) < 0.35) continue; // 부두 자리는 비움
    R.add(fireStone([0.52, 0.66, 0.8][(k * 2) % 3], 9.6 + Math.cos(a) * 3.55, 3 + Math.sin(a) * 3.55, k % 2 === 0));
  }
  // 달빛: 딱딱한 원판 대신 부드럽게 번지는 빛 (물 위에 눕힌 둥근 빛 그림)
  const moonGlow = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.3), new THREE.MeshBasicMaterial({ map: glowTexture(), color: '#fff6d0', transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
  moonGlow.rotation.x = -Math.PI / 2;
  moonGlow.position.set(10.6, 0.04, 1.6);
  R.add(moonGlow);
  m.colliders.push({ x: 9.6, z: 3, r: 3.3 });
  { // 그림 camp-dock: 땅에 눕히고 세로를 1/sin(40°) 늘림(온천과 같은 방법) → 화면에선 그린 시점 그대로. 낚시 자리(6.3, 3)가 부두 위
    const DW = 3.4, DD = (DW * 413) / 768 / Math.sin(Math.atan2(11, 13));
    const dock = new THREE.Mesh(new THREE.PlaneGeometry(DW, DD), new THREE.MeshBasicMaterial({ map: campTexture('camp-dock'), transparent: true, alphaTest: 0.35, color: '#e6e0f0' }));
    dock.rotation.x = -Math.PI / 2;
    dock.position.set(6.3, 0.05, 3.1);
    dock.renderOrder = 1;
    R.add(dock);
  }
  campSign(m, '🎣 낚시', 4.6, 1.4, -0.3);
  m.fishSpot = new THREE.Vector3(6.3, 0, 3);
  m.fishFace = Math.PI / 2; // 동쪽(호수)을 봄
  // 찌 (낚시할 때만)
  const bobber = new THREE.Group();
  bobber.add(campArt('camp-bobber', 0.26, { face: true, color: '#ffffff', y: -0.06 })); // 그림 camp-bobber, 아랫부분은 물에 잠김
  bobber.position.set(8.6, 0.05, 3);
  bobber.visible = false;
  R.add(bobber);
  // 찌 물결: 링 도형 대신 양끝이 흐려지는 물결선 2줄 (앞·뒤 반원) 그림
  const ripples = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ map: rippleTexture(), color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }));
  ripples.rotation.x = -Math.PI / 2;
  ripples.position.set(8.6, 0.045, 3);
  R.add(ripples);
  // state: 'off' | 'wait' | 'bite'
  m.setBobber = (st) => {
    bobber.visible = st !== 'off';
    bobber.userData.st = st;
  };
  m.updaters.push((t) => {
    const st = bobber.userData.st;
    if (!bobber.visible) { ripples.material.opacity = 0; return; }
    if (st === 'bite') {
      bobber.position.y = 0.02 - Math.abs(Math.sin(t * 22)) * 0.12; // 쑥쑥 잠김
      ripples.scale.setScalar(1 + ((t * 3) % 1) * 2.5);
      ripples.material.opacity = 0.8 * (1 - ((t * 3) % 1));
    } else {
      bobber.position.y = 0.05 + Math.sin(t * 2.4) * 0.02;
      ripples.material.opacity = 0;
    }
  });
  addTarget(m, { type: 'fish', pos: m.fishSpot, r: 1.3, label: () => `${gi('map-icon-camp-fishing', '🎣')} 낚시하기 (💗${FISHING.energy})`, act: (g) => g.startFishing() });

  // 🏪 소라 매점 (남서쪽)
  const stall = new THREE.Group();
  // 그림 camp-shop-sora — 온천 화면(온천 둘레 5.2 거리에서 내려다보는 카메라)에 지붕이 겹치지 않게 온천에서 6.3 넘게 떨어진 자리
  stall.position.set(-6.6, 0, 7.4);
  const shopArt = campArt('camp-shop-sora', 2.9);
  stall.add(shopArt);
  { // 위 빈 나무 간판에 가게 이름 (간판 가운데 = 그림 위에서 15%, 폭 40%)
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 64;
    const c = cv.getContext('2d');
    c.font = '900 34px "Jua", "Apple SD Gothic Neo", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = 6;
    c.strokeStyle = '#fff6ea';
    c.strokeText('소라네 매점', 128, 34);
    c.fillStyle = '#8a4a2a';
    c.fillText('소라네 매점', 128, 34);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const H = (2.9 * 512) / 444;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 0.29), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    sign.position.set(0, H * (1 - SHOP_SIGN_Y), 0.02);
    stall.add(sign);
  }
  const shopLight = new THREE.PointLight('#ffcf7a', 6, 8, 1.4);
  shopLight.position.set(0, 1.8, 0.8);
  stall.add(shopLight);
  R.add(stall);
  m.colliders.push({ x: -7.2, z: 7.4, r: 0.8 }, { x: -6.0, z: 7.4, r: 0.8 });
  const sora = createNPC(SORA, R);
  m.npcs = [sora];

  // 🛏️ 해먹 (북동쪽, 앉아서 쉬기 — 기력 조금씩)
  const ham = new THREE.Group();
  ham.position.set(8, 0, -5);
  ham.add(campArt('camp-hammock', 4.6)); // 그림 camp-hammock (나무 두 그루 + 해먹) — 임시 해먹(C-7 별밤 그림) 대신
  R.add(ham);
  m.colliders.push({ x: 6.2, z: -5, r: 0.3 }, { x: 9.8, z: -5, r: 0.3 });
  const hamSeat = { pos: new THREE.Vector3(8, 0, -4.6), ang: Math.atan2(8, -4.6), i: m.seats.length, hammock: true };
  m.seats.push(hamSeat);
  addTarget(m, { type: 'seat', pos: hamSeat.pos, r: 1.6, obj: ham, label: () => `${gi('map-icon-camp-hammock', '🌙')} 해먹에서 쉬기`, act: (game) => game.sitAt(hamSeat.i) });
  campSign(m, '🌙 해먹', 4.4, -3.6, -0.3); // 해먹 그림 앞을 가리지 않게 왼쪽으로

  // ♨️ 노천 온천 (기획 24-4, 그림 오기 전 코드로: 돌 테두리 · 김 모락모락 · 물 반짝). 들어가면 어깨까지 잠김 (main.js soakOnsen)
  {
    const O = new THREE.Vector3(-9, 0, 1.2), RAD = 1.9;
    m.onsen = O;
    const og = new THREE.Group();
    og.position.copy(O);
    // 그림 C-2 camp-onsen 1448×1086 (그림 있는 곳 x 120~1297 · y 81~951). 탕 폭이 그림 폭의 약 80% → 판 폭 = 탕 지름 / 0.8
    // 땅에 눕히고 세로를 1/sin(40°) 만큼 늘림 (캠프 카메라 높이 11 · 뒤 13 = 40° 내려다봄) → 화면에선 그린 시점 그대로
    const otex = new THREE.TextureLoader().load('/camp/onsen.webp');
    otex.colorSpace = THREE.SRGBColorSpace;
    const OW = (RAD * 2 + 0.6) / 0.8, OD = (OW * (1086 / 1448)) / Math.sin(Math.atan2(11, 13));
    const water = new THREE.Mesh(new THREE.PlaneGeometry(OW, OD), new THREE.MeshBasicMaterial({ map: otex, transparent: true, alphaTest: 0.35, color: '#eae6f4' }));
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, 0.03, -0.25); // 그림 속 물 가운데가 온천 자리(O)에 오게 살짝 뒤로
    water.renderOrder = -1;
    og.add(water);
    // 김: 반투명 하얀 구름 덩어리가 천천히 오르며 사라짐
    const sc = document.createElement('canvas');
    sc.width = sc.height = 64;
    const sx = sc.getContext('2d'), grd = sx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.5, 'rgba(255,255,255,0.45)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    sx.fillStyle = grd;
    sx.fillRect(0, 0, 64, 64);
    const steamTex = new THREE.CanvasTexture(sc);
    const steamMat = new THREE.SpriteMaterial({ map: steamTex, color: '#ffffff', transparent: true, opacity: 0.0, depthWrite: false });
    const puffs = [];
    for (let k = 0; k < 14; k++) {
      const p = new THREE.Sprite(steamMat.clone());
      p.userData = { t: rand() * 4, x: (rand() - 0.5) * RAD * 1.4, z: (rand() - 0.5) * RAD * 1.4 };
      og.add(p);
      puffs.push(p);
    }
    const glow = new THREE.PointLight('#9ff3ee', 3, 6, 1.5);
    glow.position.set(0, 1, 0);
    og.add(glow);
    R.add(og);
    m.colliders.push({ x: O.x, z: O.z, r: RAD + 0.2, onsen: true });
    m.updaters.push((t, dt) => {
      for (const p of puffs) {
        const u = p.userData;
        u.t += dt;
        const k = (u.t % 4) / 4; // 4초에 한 번 올라감
        p.position.set(u.x + Math.sin(u.t * 0.7) * 0.2, 0.5 + k * 1.8, u.z);
        p.scale.setScalar(0.5 + k * 1.1);
        p.material.opacity = Math.sin(k * Math.PI) * 0.32;
      }
    });
    campSign(m, '♨️ 온천', -7.4, -1.6, 0.9);
    addTarget(m, { type: 'onsen', pos: O, r: RAD + 1.6, obj: og, label: () => `${gi('map-icon-camp-onsen', '♨️')} 온천 들어가기`, act: (g) => g.soakOnsen() });
  }

  // ⭐ 별보기 언덕 (북쪽) + 별똥별
  const hill = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 0.25, 28), mat('#7fb87a'));
  hill.position.set(-1, 0.06, -10.5);
  hill.receiveShadow = true;
  R.add(hill);
  // 언덕 위 꽃·덤불·돌: 작은 공(6각 구) 대신 자연물 그림을 작게 (난수 순서는 그대로)
  for (let k = 0; k < 14; k++) {
    const a = rand() * Math.PI * 2, r = 0.6 + rand() * 2;
    const kind = ['flowerbed', 'bush', 'rock'][k % 3];
    const p = natureProp(kind, kind === 'rock' ? 0.34 + (k % 2) * 0.1 : 0.46 + (k % 4) * 0.06, 0.45);
    p.position.set(-1 + Math.cos(a) * r, 0.18, -10.5 + Math.sin(a) * r);
    R.add(p);
  }
  campSign(m, '⭐ 별보기 언덕', 1.6, -8.4); // 그림 C-1 판
  m.hill = new THREE.Vector3(-1, 0, -10.5);
  // 별똥별: 하늘을 가로지르는 빛줄기 (21시 이후 몇 초~십몇 초마다)
  const streak = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.22, 4.5, 8), new THREE.MeshBasicMaterial({ color: '#fff6d0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  streak.visible = false;
  R.add(streak);
  const sh = { next: 3, life: 0, from: new THREE.Vector3(), to: new THREE.Vector3(), caught: false };
  m.star = sh;
  m.updaters.push((t, dt) => {
    const night = state.time >= STAR.fromHour * 60;
    if (sh.life > 0) {
      sh.life -= dt;
      const f = 1 - sh.life / STAR.show;
      streak.position.lerpVectors(sh.from, sh.to, f);
      streak.material.opacity = sh.caught ? 0 : Math.sin(f * Math.PI);
      if (sh.life <= 0) streak.visible = false;
      return;
    }
    if (!night) return;
    sh.next -= dt;
    if (sh.next > 0) return;
    sh.next = STAR.everyMin + Math.random() * (STAR.everyMax - STAR.everyMin);
    sh.life = STAR.show;
    sh.caught = false;
    // 위에서 내려다보는 카메라에도 보이게 언덕 위 낮은 하늘을 가로지름
    // (카메라 위 가장자리가 대략 "높이 4m·언덕 2m 뒤"라서 그 아래로 지나가야 화면에 보임)
    const dirx = Math.random() < 0.5 ? 1 : -1;
    sh.from.set(m.hill.x - 7 * dirx, 4.2, m.hill.z - 2.2 - Math.random());
    sh.to.set(m.hill.x + 6 * dirx, 2.4, m.hill.z + 0.3);
    const d = sh.to.clone().sub(sh.from).normalize();
    streak.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d);
    streak.visible = true;
  });
  m.starShowing = () => sh.life > 0 && !sh.caught;
  addTarget(m, {
    type: 'stargaze', pos: m.hill, r: 3.2, obj: hill,
    label: () => (m.starShowing() ? '🌠 별똥별! 지금 눌러요' : state.time >= STAR.fromHour * 60 ? '⭐ 별보기 (별똥별을 기다려요)' : `⭐ 별보기 언덕 (${STAR.fromHour}시부터 별똥별)`),
    act: (game) => game.catchStar(),
  });

  // 줄전구 (텐트 → 나무)
  const bulbs = [];
  for (let k = 0; k <= 10; k++) {
    const f = k / 10;
    // 전구: 공 도형 대신 작은 전구 그림 + 둘레로 번지는 둥근 빛
    const col = ['#ffe38a', '#ff9ec4', '#bfe9ff'][k % 3];
    const b = new THREE.Group();
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: col, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.scale.setScalar(0.55);
    const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: bulbTexture(), color: col, transparent: true, alphaTest: 0.3 }));
    core.scale.setScalar(0.17);
    b.add(halo, core);
    b.position.set(-6.5 + f * 12, 2.4 - Math.sin(f * Math.PI) * 0.6, -4.5 - f * 2);
    R.add(b);
    bulbs.push(b);
  }
  R.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6), '#7a5a43', 5.5, 1.2, -6.5));

  // 소나무 숲 + 반딧불
  for (let i = 0; i < 70; i++) {
    const a = rand() * Math.PI * 2, r = 13 + rand() * 20;
    const t = tree(['#2f6b4f', '#3d7a5a', '#285c45'][i % 3], 1.1 + rand() * 0.8, true);
    t.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    R.add(t);
    if (r < 17.5) m.colliders.push({ x: t.position.x, z: t.position.z, r: 0.5 });
    // 🌲 카메라와 캐릭터 사이에 오면 반투명 (세로 폰에서 앞쪽 소나무가 캐릭터를 가리던 것, 12/13) — main.js 가 m.fadeTrees 를 처리
    if (Math.sin(a) > 0) { // 카메라 쪽(남쪽, +z) 나무만
      t.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); const M = o.material; o.userData.fade0 = { alphaTest: M.alphaTest, opacity: M.opacity, transparent: M.transparent, depthWrite: M.depthWrite }; } }); // 자르기 값: 불투명일 땐 원래 값(0.4), 반투명일 때만 0.08 (main.js) — 늘 0.08 이면 가장자리 흰 반투명 점이 불투명으로 보였음(12/24)
      (m.fadeTrees ||= []).push({ obj: t, h: 1.6 * t.scale.x, r: 1.0 * t.scale.x, op: 1 });
    }
  }
  // 반딧불: 각진 공(6각 구) 대신 부드럽게 번지는 둥근 빛 그림 · 카메라 가까이 오면 흐려져 사라짐 (관리자 12/24 온천 하늘에 연두 다각형)
  const flies = [];
  const flyMat = new THREE.SpriteMaterial({ map: glowTexture(), color: '#e6ff8a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  let flyBase = 1;
  for (let i = 0; i < 16; i++) {
    const f = new THREE.Sprite(flyMat.clone());
    f.scale.setScalar(0.34);
    f.onBeforeRender = (_r, _s, cam) => { f.material.opacity = flyBase * nearFade(cam.position.distanceTo(f.position)); };
    f.userData = { a: rand() * 6, r: 4 + rand() * 9, h: 0.6 + rand() * 1.6, s: 0.1 + rand() * 0.2 };
    R.add(f);
    flies.push(f);
  }
  m.updaters.push((t) => {
    for (const f of flies) {
      const u = f.userData, a = u.a + t * u.s;
      f.position.set(Math.cos(a) * u.r, u.h + Math.sin(t * 1.5 + u.a) * 0.3, Math.sin(a * 1.3) * u.r * 0.8);
    }
    flyBase = 0.6 + Math.sin(t * 4) * 0.35;
    bulbs.forEach((b, k) => b.scale.setScalar(1 + Math.sin(t * 2 + k) * 0.2));
  });

  m.mini = {
    x0: -18, x1: 18, z0: -18, z1: 18,
    draw(ctx, P, sc) {
      ctx.fillStyle = '#1f2c3a';
      ctx.fillRect(0, 0, 999, 999);
      circle(ctx, P(0, 0), 17 * sc, '#4f7f52');
      circle(ctx, P(0, 0), 9 * sc, '#6fa86a');
      for (const s of m.seats) circle(ctx, P(s.pos.x, s.pos.z), 0.6 * sc, '#c98a5e');
    },
    icons: [[0, 0, '🔥', '모닥불'], [-6.5, -4.5, '🏕️', '베이스캠프 (취침)'], [9.6, 3, '🎣', '낚시터'], [-6.8, 6.2, '🏪', '소라 매점'], [8, -5, '🛏️', '해먹'], [-1, -10.5, '⭐', '별 보기']],
  };
  return m;
}

// ── 미니맵 그리기 도우미 ───────────────────────────
function circle(ctx, [x, y], r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}
function rect(ctx, P, x0, z0, x1, z1, color) {
  const [a, b] = P(x0, z0), [c, d] = P(x1, z1);
  ctx.fillStyle = color;
  ctx.fillRect(a, b, c - a, d - b);
}
