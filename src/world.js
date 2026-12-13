import * as THREE from 'three';
import { mat, mesh, rng, heartGeometry, signTexture } from './util.js';
import { isWinter } from './winter.js';
import { cityGround } from './cityGround.js';
import { cityProps } from './cityProps.js';
import { cityBuildings, buildingBox } from './cityBuildings.js';

// 🏘️ 마을 건물 그림 (14번 bld-*, 12/13): 상자·원기둥 건물을 그림 판으로 바꿈
//  public/bld/<id>(-snow).webp — 원본(1254px 안팎)을 투명 여백 잘라 640px 로. 그림 아래 가운데 = 땅에 닿는 자리
//  [그림 폭, 높이(px), 간판: 가운데 x·y 비율, 간판 폭 비율]  (간판판은 비어 있어서 가게 이름을 게임이 씀)
const BLD = {
  home: [537, 640, null],
  'fancy-lulu': [640, 574, [0.405, 0.255, 0.33]],
  'wear-mina': [472, 640, [0.355, 0.165, 0.42]],
  'makeup-sera': [593, 640, [0.33, 0.445, 0.33]],
  hair: [640, 601, [0.405, 0.3, 0.27]],
  tanning: [640, 573, [0.39, 0.33, 0.4]],
  clinic: [610, 640, [0.41, 0.385, 0.22]],
  nail: [640, 545, [0.36, 0.33, 0.42, 0.085]], // 간판이 커서 글씨도 크게 (4번째 = 글씨 높이 비율)
  'fountain-heart': [578, 640, null],
  'garden-plot': [640, 516, null],
};
// 판 하나: 원점 = 그림 아래 가운데, 카메라 쪽(+z)을 봄. w = 세상 폭
function bldArt(id, w, sign) {
  const [pw, ph, sp] = BLD[id];
  const h = (w * ph) / pw;
  const geo = new THREE.PlaneGeometry(w, h);
  geo.translate(0, h / 2, 0);
  const cv = document.createElement('canvas');
  cv.width = pw;
  cv.height = ph;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const im = new Image();
  im.onload = () => {
    const c = cv.getContext('2d');
    c.drawImage(im, 0, 0, pw, ph);
    if (sign && sp) {
      // 간판 글씨: 진한 분홍 + 흰 테두리, 간판 폭에 맞춰 크기
      const [sx, sy, sw, fk = 0.06] = sp;
      let fs = Math.round(ph * fk);
      c.font = `900 ${fs}px "Jua", "Apple SD Gothic Neo", sans-serif`;
      while (fs > 10 && c.measureText(sign).width > sw * pw) { fs -= 1; c.font = `900 ${fs}px "Jua", "Apple SD Gothic Neo", sans-serif`; }
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      c.lineWidth = Math.max(3, fs * 0.22);
      c.strokeStyle = '#ffffff';
      c.strokeText(sign, sx * pw, sy * ph);
      c.fillStyle = '#b3306e';
      c.fillText(sign, sx * pw, sy * ph);
    }
    tex.needsUpdate = true;
  };
  im.src = `/bld/${id}${isWinter() ? '-snow' : ''}.webp`;
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.35 }));
  m.castShadow = false;
  m.receiveShadow = false;
  return m;
}
const SHADOW_GEO = new THREE.CircleGeometry(1, 28);
const SHADOW_MAT = new THREE.MeshBasicMaterial({ color: '#3a5a2a', transparent: true, opacity: 0.18, depthWrite: false });
// 도형 건물 그룹을 비우고 그 자리에 그림 판 (그룹 회전은 풀어서 판이 늘 카메라 쪽을 보게)
function toArt(g, id, w, sign, dz = 0) {
  g.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose?.(); } });
  g.clear();
  g.rotation.set(0, 0, 0);
  const a = bldArt(id, w, sign);
  a.position.z = dz;
  g.add(a);
  // 바닥 그림자 (그림 판은 그림자를 안 드리워서 떠 보임 → 아래에 옅은 타원)
  const sh = new THREE.Mesh(SHADOW_GEO, SHADOW_MAT);
  sh.rotation.x = -Math.PI / 2;
  sh.scale.set(w * 0.5, w * 0.22, 1);
  sh.position.set(0, 0.03, dz - w * 0.12);
  g.add(sh);
  return a;
}

// 🌳 14번 ⑥ 자연물 그림 (GPT 12/14, server/tools/nature-art.mjs → public/nature/) — 겨울(12/15~1/6)엔 -snow 판
//  나무·꽃밭·바위 도형을 그림 판으로 (건물 그림과 같은 방식: 아래 가운데 = 땅, +z 카메라 쪽을 봄)
const NATURE = {
  'tree-round': [435, 455], 'tree-round-snow': [444, 460], 'tree-pine': [357, 461], 'tree-pine-snow': [357, 461],
  'tree-sakura': [453, 451], 'tree-sakura-snow': [457, 458], bush: [457, 295], 'bush-snow': [460, 295],
  flowerbed: [462, 271], 'flowerbed-snow': [462, 274], rock: [461, 321], 'rock-snow': [461, 333],
  'cloud-1': [462, 345], 'cloud-2': [463, 183], butterfly: [460, 307],
};
const natMat = new Map(), natGeo = new Map();
function natureArt(kind, w) {
  const name = isWinter() && NATURE[kind + '-snow'] ? kind + '-snow' : kind;
  const [pw, ph] = NATURE[name];
  if (!natGeo.has(name)) {
    const g = new THREE.PlaneGeometry(1, ph / pw);
    g.translate(0, ph / pw / 2, 0);
    natGeo.set(name, g);
    const t = new THREE.TextureLoader().load(`/nature/${name}.webp`);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8; // 비스듬한 카메라에서도 또렷하게 (지원 최대치로 잘림)
    natMat.set(name, new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.35 }));
  }
  const m = new THREE.Mesh(natGeo.get(name), natMat.get(name));
  m.scale.set(w, w, 1);
  return m;
}
// 그림 + 바닥 옅은 그림자 (그룹 원점 = 땅)
export function natureProp(kind, w, shadowK = 0.42) {
  const g = new THREE.Group();
  g.add(natureArt(kind, w));
  const sh = new THREE.Mesh(SHADOW_GEO, SHADOW_MAT);
  sh.rotation.x = -Math.PI / 2;
  sh.scale.set(w * shadowK, w * shadowK * 0.42, 1);
  sh.position.y = 0.025;
  g.add(sh);
  return g;
}

// 🌱 손그림 땅 (그림 타일이 오기 전 임시: 캔버스에 붓 자국 잔디 + 가장자리 부드러운 길) — 섬 위를 한 장으로 덮음
//  캔버스 좌표: x,z (-R..R) → (0..S). 길·광장은 buildWorld 가 모은 paths 로 그림
function paintGround(paths, R) {
  const S = 2048, k = S / (R * 2), P = (v) => (v + R) * k;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const c = cv.getContext('2d');
  const r = rng(1214);
  const winter = isWinter();
  c.fillStyle = winter ? '#a9dc98' : '#9be08a';
  c.fillRect(0, 0, S, S);
  // 붓 자국 얼룩 (밝은·진한 초록)
  const blots = winter ? ['#b8e6a6', '#93cf83', '#c4ecb4', '#f4fbff'] : ['#a8e895', '#8fd47d', '#b4ee9f', '#86cc76'];
  for (let i = 0; i < 1400; i++) {
    const x = r() * S, y = r() * S, rad = 18 + r() * 70;
    const gr = c.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, blots[(r() * blots.length) | 0] + '55');
    gr.addColorStop(1, blots[0] + '00');
    c.fillStyle = gr;
    c.beginPath();
    c.ellipse(x, y, rad, rad * (0.6 + r() * 0.4), r() * 3, 0, Math.PI * 2);
    c.fill();
  }
  // 잔디 획 (짧은 곡선)
  c.lineCap = 'round';
  for (let i = 0; i < 9000; i++) {
    const x = r() * S, y = r() * S, h = 5 + r() * 9, lean = (r() - 0.5) * 5;
    c.strokeStyle = r() < 0.7 ? 'rgba(98,170,92,0.45)' : 'rgba(214,250,190,0.55)';
    c.lineWidth = 1.6 + r() * 1.4;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + lean * 0.3, y - h * 0.6, x + lean, y - h);
    c.stroke();
  }
  // 겨울: 눈 쌓인 얼룩
  if (winter) {
    for (let i = 0; i < 260; i++) {
      const x = r() * S, y = r() * S, rad = 20 + r() * 60;
      const gr = c.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(255,255,255,0.75)');
      gr.addColorStop(0.7, 'rgba(250,252,255,0.45)');
      gr.addColorStop(1, 'rgba(250,252,255,0)');
      c.fillStyle = gr;
      c.beginPath();
      c.ellipse(x, y, rad, rad * 0.7, r() * 3, 0, Math.PI * 2);
      c.fill();
    }
  }
  // 길: 부드러운 가장자리(넓고 옅은 테) → 속 → 모래 점·잔돌
  const road = (fn, wPx) => {
    for (const [ww, col] of [[wPx * 1.32, 'rgba(226,206,160,0.35)'], [wPx * 1.14, 'rgba(240,220,182,0.75)'], [wPx, '#f6e2c0']]) {
      c.strokeStyle = col;
      c.fillStyle = col;
      c.lineWidth = ww;
      fn(ww);
    }
  };
  c.lineCap = c.lineJoin = 'round';
  for (const p of paths) {
    road(() => { c.beginPath(); c.moveTo(P(p.x1), P(p.z1)); c.lineTo(P(p.x2), P(p.z2)); c.stroke(); }, p.w * k);
  }
  road((ww) => { c.beginPath(); c.arc(P(0), P(0), ww / 2, 0, Math.PI * 2); c.fill(); }, 8.4 * k);
  // 모래 점
  const onRoad = (x, z) => Math.hypot(x, z) < 4.2 || paths.some((p) => {
    const vx = p.x2 - p.x1, vz = p.z2 - p.z1, t = Math.max(0, Math.min(1, ((x - p.x1) * vx + (z - p.z1) * vz) / (vx * vx + vz * vz)));
    return Math.hypot(x - (p.x1 + vx * t), z - (p.z1 + vz * t)) < p.w / 2 - 0.1;
  });
  for (let i = 0; i < 7000; i++) {
    const x = (r() * 2 - 1) * R, z = (r() * 2 - 1) * R;
    if (!onRoad(x, z)) continue;
    c.fillStyle = r() < 0.5 ? 'rgba(205,175,130,0.45)' : 'rgba(255,248,230,0.7)';
    c.beginPath();
    c.ellipse(P(x), P(z), 1.5 + r() * 2.5, 1 + r() * 1.8, r() * 3, 0, Math.PI * 2);
    c.fill();
  }
  if (winter) {
    // 길 가장자리 눈
    c.globalAlpha = 0.5;
    for (const p of paths) {
      c.strokeStyle = 'rgba(255,255,255,0.6)';
      c.setLineDash([6, 22]);
      c.lineWidth = 7;
      c.beginPath(); c.moveTo(P(p.x1), P(p.z1)); c.lineTo(P(p.x2), P(p.z2)); c.stroke();
    }
    c.setLineDash([]);
    c.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.CircleGeometry(R, 96), new THREE.MeshToonMaterial({ map: tex }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.012;
  m.receiveShadow = true;
  return m;
}

export const ISLAND_R = 30;

// 🏙️ 마을 = 도시 (기획 25, 1단계 끝나고 기본). 주소에 ?island=1 을 붙이면 예전 섬 (비교·되돌리기용)
export function isCityVillage() {
  return !(typeof location !== 'undefined' && new URLSearchParams(location.search).has('island'));
}
// 도시 자리 (x, 0, z) = 그림 아래 가운데(가게 앞면 땅). 36×64, 갸루 대로 |x|<3 · 리본 거리 |z|<3, 카메라 = 남쪽(+z)
//  서북: 쇼핑 거리(미나·루루) · 동북: 뷰티 거리 1(레트로 카페·헤어·태닝) · 서남: 만남의 장소·세라·분수 광장·내 집·가든 · 동남: 클리닉·네일·부동산
export const CITY = {
  house: [-14.5, 0, 23], wear: [-13.5, 0, -19.5], fancy: [-7.5, 0, -19.5], makeup: [-14, 0, 13.5],
  hair: [8, 0, -10.5], tan: [14.5, 0, -10.5], clinic: [8, 0, 11], nail: [14.5, 0, 11],
  fountain: [-7, 0, 15], garden: [-7, 0, 26],
};
function CITY_SPOTS(house, stall, shop, beauty, hair, tan, clinic, nail) {
  return [
    [house, ...xz(CITY.house), 4.6], [shop, ...xz(CITY.wear), 3.8], [stall, ...xz(CITY.fancy), 4.0], [beauty, ...xz(CITY.makeup), 4.4],
    [hair, ...xz(CITY.hair), 4.6], [tan, ...xz(CITY.tan), 4.6], [clinic, ...xz(CITY.clinic), 4.4], [nail, ...xz(CITY.nail), 4.6],
  ];
}
const xz = (p) => [p[0], p[2]];
// NPC 자리: 각자 가게 문 앞 (가게 앞면 + 1.9칸)
const front = (p, dx = 0) => [p[0] + dx, 0, p[2] + 1.9];
const CITY_NPC = {
  lulu: front(CITY.fancy), mina: front(CITY.wear), sera: front(CITY.makeup), rena: front(CITY.hair), haru: front(CITY.tan),
  yuri: front(CITY.clinic), riko: front(CITY.nail), koko_guide: [-8.6, 0, 10.4],
  kira: [11.6, 0, 25.4], // 하우스 메이커 샵 문 왼쪽
};
// 미니맵·큰 지도 아이콘 [x, z, 아이콘, 라벨]
const CITY_PLACES = [
  [...xz(CITY.fountain), '⛲', '분수 광장'], [CITY.house[0], CITY.house[2] + 1.5, '🏠', '내 방 (집)'], [CITY.fancy[0], CITY.fancy[2] + 1.5, '🎀', '팬시숍'],
  [CITY.wear[0], CITY.wear[2] + 1.5, '👗', '꾸미기샵'], [CITY.makeup[0], CITY.makeup[2] + 1.5, '💄', '메이크업샵'], [CITY.hair[0], CITY.hair[2] + 1.5, '💇', '헤어살롱'],
  [CITY.tan[0], CITY.tan[2] + 1.5, '☀️', '태닝샵'], [CITY.clinic[0], CITY.clinic[2] + 1.5, '💉', '뷰티클리닉'], [CITY.nail[0], CITY.nail[2] + 1.5, '💅', '네일숍'],
  [11.5, -19.5, '☕', '레트로 카페'], [13, 24, '🔑', '하우스 메이커 샵'], [-4.6, 7.4, '🐶', '모모 동상 (만남의 장소)'],
];

export function buildWorld(scene) {
  const colliders = [];
  const groundMeshes = [];
  const updaters = [];
  const rand = rng(20261130);
  // 🏙️ 도시 마을 (기획 25 1단계): 섬·바다·잔디·자연물 없이 도시 바닥 + 건물을 도시 자리로. ?island=1 이면 예전 섬
  const city = isCityVillage();

  // ── 섬 / 모래 / 바다 ─────────────────────────
  if (!city) {
  const island = new THREE.Mesh(new THREE.CylinderGeometry(ISLAND_R, ISLAND_R + 0.5, 2, 72), mat('#9be08a'));
  island.position.y = -1;
  island.receiveShadow = true;
  scene.add(island);
  groundMeshes.push(island);

  const beach = new THREE.Mesh(new THREE.CylinderGeometry(ISLAND_R + 3, ISLAND_R + 4, 2, 72), mat('#ffe9c2'));
  beach.position.y = -1.08;
  beach.receiveShadow = true;
  scene.add(beach);
  groundMeshes.push(beach);

  const water = new THREE.Mesh(
    new THREE.CircleGeometry(180, 64),
    new THREE.MeshToonMaterial({ color: '#8fdcff', transparent: true, opacity: 0.92 })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.35;
  water.receiveShadow = true;
  scene.add(water);
  updaters.push((t) => (water.position.y = -0.35 + Math.sin(t * 0.8) * 0.05));
  }

  // ── 길 ─────────────────────────────────────
  const paths = [];
  function path(x1, z1, x2, z2, w = 1.6) {
    // 🌱 길은 땅 그림(paintGround)에 그림 — 여기선 자리만 모음
    paths.push({ x1, z1, x2, z2, w });
  }
  path(0, 0, -9, -6.2);
  path(0, 0, 6.8, -6.4);
  path(0, 0, 9.5, 5.5);
  path(0, 0, -8.2, 7.5);
  path(0, 0, 0, 14);

  // ── 광장 + 하트 분수 ────────────────────────
  // 광장 바닥은 땅 그림(paintGround)에 둥글게 그림
  // 하트 분수 = 그림 bld-fountain-heart (겨울판은 물가에 눈). fountainHeart = 이 판 (겨울 트리가 덮을 때 숨김)
  const fountain = new THREE.Group();
  scene.add(fountain);
  const fountainHeart = toArt(fountain, 'fountain-heart', 3.7, null, 0.2);
  colliders.push({ x: 0, z: 0, r: 1.55 });

  // ── 내 집 ──────────────────────────────────
  const house = new THREE.Group();
  house.position.set(-9, 0, -9);
  house.add(mesh(new THREE.BoxGeometry(4, 2.4, 3.6), '#ffd1e6', 0, 1.2, 0, { receive: true }));
  const roof = mesh(new THREE.ConeGeometry(3.4, 1.8, 4), '#ff7fbf', 0, 3.3, 0);
  roof.rotation.y = Math.PI / 4;
  house.add(roof);
  house.add(mesh(new THREE.BoxGeometry(0.95, 1.5, 0.1), '#c98a5e', 0, 0.75, 1.82));
  house.add(mesh(new THREE.SphereGeometry(0.06, 8, 8), '#ffd54a', 0.3, 0.75, 1.9));
  for (const x of [-1.3, 1.3]) {
    house.add(mesh(new THREE.BoxGeometry(0.95, 0.85, 0.08), '#ffffff', x, 1.4, 1.81));
    house.add(mesh(new THREE.BoxGeometry(0.75, 0.65, 0.1), '#bfe9ff', x, 1.4, 1.82));
  }
  const houseHeart = new THREE.Mesh(heartGeometry(0.45, 0.1), mat('#ff4fa0'));
  houseHeart.position.set(0, 1.95, 1.86);
  house.add(houseHeart);
  house.add(mesh(new THREE.BoxGeometry(0.5, 1, 0.5), '#ff9ec4', 1, 3.8, -0.6));
  house.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 8), '#c98a5e', 1.9, 0.5, 2.5));
  house.add(mesh(new THREE.BoxGeometry(0.45, 0.32, 0.6), '#ff7fbf', 1.9, 1.1, 2.5));
  scene.add(house);
  colliders.push({ x: -10, z: -9, r: 1.95 }, { x: -8, z: -9, r: 1.95 }, { x: -7.1, z: -6.5, r: 0.25 });

  // ── 루루 팬시숍 (노점) — 제작자 12/11: 예전 '씨앗가게' 간판을 팬시숍으로, 멀리서도 보이게 크게 (기획 패치 참고) ──
  const stall = new THREE.Group();
  stall.position.set(10.5, 0, 4);
  stall.rotation.y = -0.6;
  stall.add(mesh(new THREE.BoxGeometry(2.4, 0.9, 1), '#ffffff', 0, 0.45, 0, { receive: true }));
  stall.add(mesh(new THREE.BoxGeometry(2.5, 0.08, 1.1), '#ff9ec4', 0, 0.92, 0));
  for (const [x, z] of [[-1.15, -0.45], [1.15, -0.45], [-1.15, 0.45], [1.15, 0.45]]) {
    stall.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 8), '#ffffff', x, 1.1, z));
  }
  for (let i = 0; i < 6; i++) {
    const s = mesh(new THREE.BoxGeometry(0.43, 0.06, 1.5), i % 2 ? '#ffffff' : '#ff7fbf', -1.075 + i * 0.43, 2.25, 0.1);
    s.rotation.x = 0.25;
    stall.add(s);
  }
  const bagColors = ['#ff4d6d', '#ff9a3c', '#ff8fc7', '#b6f0c2', '#ffe38a'];
  bagColors.forEach((c, i) => stall.add(mesh(new THREE.BoxGeometry(0.28, 0.32, 0.2), c, -0.9 + i * 0.45, 1.12, 0.05)));
  const stallSign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 0.65),
    new THREE.MeshBasicMaterial({ map: signTexture('🎀 루루 팬시숍', '#ffffff', '#ff4fa0') })
  );
  stallSign.position.set(0, 2.15, 0.82);
  stallSign.rotation.x = -0.25;
  stall.add(stallSign);
  scene.add(stall);
  colliders.push({ x: 10.5, z: 4, r: 1.4 });

  // ── 미나의 꾸미기샵 ─────────────────────────
  const shop = new THREE.Group();
  shop.position.set(-11, 0, 5);
  shop.add(mesh(new THREE.BoxGeometry(3.6, 2.7, 3.2), '#d9c2ff', 0, 1.35, 0, { receive: true }));
  shop.add(mesh(new THREE.BoxGeometry(3.9, 0.25, 3.5), '#ffffff', 0, 2.82, 0));
  for (let i = 0; i < 7; i++) {
    const sc = mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.12, 14, 1, false, 0, Math.PI), i % 2 ? '#ffffff' : '#ff9ec4', -1.62 + i * 0.54, 2.45, 1.72);
    sc.rotation.z = Math.PI / 2;
    sc.rotation.y = Math.PI / 2;
    shop.add(sc);
  }
  shop.add(mesh(new THREE.BoxGeometry(1.1, 1.6, 0.1), '#ff7fbf', -0.8, 0.8, 1.62));
  shop.add(mesh(new THREE.BoxGeometry(1.2, 1.1, 0.08), '#e8f7ff', 0.9, 1.3, 1.62));
  const shopSign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 0.55),
    new THREE.MeshBasicMaterial({ map: signTexture('MINA ✦ 꾸미기', '#ff7fbf', '#ffffff') })
  );
  shopSign.position.set(0, 3.25, 1.6);
  shop.add(shopSign);
  scene.add(shop);
  colliders.push({ x: -11.9, z: 5, r: 1.75 }, { x: -10.1, z: 5, r: 1.75 });

  // ── 세라 뷰티 (메이크업샵) ───────────────────
  const beauty = new THREE.Group();
  beauty.position.set(13, 0, -2.5);
  beauty.rotation.y = -Math.PI / 2; // 정면이 광장(서쪽)을 보게
  beauty.add(mesh(new THREE.BoxGeometry(3.8, 2.8, 3.2), '#fff0f6', 0, 1.4, 0, { receive: true }));
  beauty.add(mesh(new THREE.BoxGeometry(4.1, 0.25, 3.5), '#ff7fbf', 0, 2.9, 0));
  beauty.add(mesh(new THREE.BoxGeometry(1.0, 1.7, 0.1), '#ff4fa0', -0.9, 0.85, 1.62));
  beauty.add(mesh(new THREE.BoxGeometry(1.3, 1.2, 0.08), '#e8f7ff', 0.85, 1.35, 1.62));
  // 거울 프레임 + 하트
  beauty.add(mesh(new THREE.TorusGeometry(0.45, 0.06, 8, 24), '#ffd54a', 0.85, 1.35, 1.68));
  // 지붕 위 큰 립스틱 간판
  const lipstick = new THREE.Group();
  lipstick.position.set(0, 3.05, 0);
  lipstick.add(mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.7, 16), '#ffd54a', 0, 0.35, 0));
  lipstick.add(mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.5, 16), '#e8202a', 0, 0.95, 0));
  const tip = mesh(new THREE.CylinderGeometry(0.05, 0.26, 0.4, 16), '#e8202a', 0, 1.4, 0);
  tip.rotation.z = 0.25;
  lipstick.add(tip);
  beauty.add(lipstick);
  updaters.push((t) => (lipstick.rotation.y = t * 0.6));
  const beautySign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 0.55),
    new THREE.MeshBasicMaterial({ map: signTexture('SERA 메이크업', '#ff4fa0', '#ffffff') })
  );
  beautySign.position.set(0, 2.45, 1.63);
  beauty.add(beautySign);
  scene.add(beauty);
  colliders.push({ x: 13, z: -3.5, r: 1.75 }, { x: 13, z: -1.5, r: 1.75 });
  path(0, 0, 10.8, -2.5);

  // ── 뷰티 거리 (북쪽): 헤어살롱 · 태닝샵 · 뷰티클리닉 ──
  function shopBuilding(x, z, wall, roof, signText, signBg, signFg) {
    const b = new THREE.Group();
    b.position.set(x, 0, z);
    b.rotation.y = Math.PI; // 정면이 광장(남쪽)을 보게
    b.add(mesh(new THREE.BoxGeometry(3.6, 2.7, 3.0), wall, 0, 1.35, 0, { receive: true }));
    b.add(mesh(new THREE.BoxGeometry(3.9, 0.25, 3.3), roof, 0, 2.82, 0));
    b.add(mesh(new THREE.BoxGeometry(1.0, 1.7, 0.1), roof, -0.85, 0.85, 1.52));
    b.add(mesh(new THREE.BoxGeometry(1.2, 1.1, 0.08), '#e8f7ff', 0.85, 1.35, 1.52));
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.55), new THREE.MeshBasicMaterial({ map: signTexture(signText, signBg, signFg) }));
    sign.position.set(0, 2.4, 1.53);
    b.add(sign);
    scene.add(b);
    colliders.push({ x: x - 0.9, z, r: 1.65 }, { x: x + 0.9, z, r: 1.65 });
    return b;
  }
  // 헤어살롱: 빙글빙글 사인폴
  const hair = shopBuilding(-6.5, 17, '#efe4ff', '#9b6bff', '헤어살롱 레나', '#9b6bff', '#ffffff');
  const pole = new THREE.Group();
  pole.position.set(1.95, 0, 1.6);
  for (let i = 0; i < 6; i++) pole.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.25, 12), ['#ff4d6d', '#ffffff', '#4aa3ff'][i % 3], 0, 0.6 + i * 0.25, 0));
  pole.add(mesh(new THREE.SphereGeometry(0.14, 12, 10), '#ffd54a', 0, 2.15, 0));
  hair.add(pole);
  colliders.push({ x: -6.5 - 1.95, z: 17 - 1.6, r: 0.25 }); // 사인폴 (건물이 180° 돌아가 있음)
  updaters.push((t) => (pole.rotation.y = t * 3));
  // 태닝샵: 지붕 위 해
  const tan = shopBuilding(0, 19, '#fff1d6', '#ff9a3c', '태닝샵 썬샤인', '#ff9a3c', '#ffffff');
  const sunDeco = new THREE.Group();
  sunDeco.position.set(0, 3.6, 0);
  sunDeco.add(mesh(new THREE.SphereGeometry(0.45, 16, 12), '#ffd54a', 0, 0, 0));
  for (let i = 0; i < 8; i++) {
    const r = mesh(new THREE.ConeGeometry(0.1, 0.35, 6), '#ffb84a', Math.cos((i / 8) * Math.PI * 2) * 0.7, Math.sin((i / 8) * Math.PI * 2) * 0.7, 0);
    r.rotation.z = (i / 8) * Math.PI * 2 - Math.PI / 2;
    sunDeco.add(r);
  }
  tan.add(sunDeco);
  updaters.push((t) => (sunDeco.rotation.z = t * 0.5));
  // 뷰티클리닉: 반짝이는 하트 십자
  const clinic = shopBuilding(6.5, 17, '#ffffff', '#4fc3c8', '뷰티클리닉', '#4fc3c8', '#ffffff');
  const cross = new THREE.Group();
  cross.position.set(0, 3.5, 0);
  cross.add(mesh(new THREE.BoxGeometry(0.8, 0.25, 0.2), '#ff7fbf', 0, 0, 0));
  cross.add(mesh(new THREE.BoxGeometry(0.25, 0.8, 0.2), '#ff7fbf', 0, 0, 0));
  clinic.add(cross);
  updaters.push((t) => (cross.rotation.y = t * 1.2));
  path(0, 14, -6.5, 14.6);
  path(0, 14, 6.5, 14.6);
  path(0, 14, 0, 16.6);
  // 💅 네일숍 리코 (제작자 12/7 · 기획 21번 2-4): 뷰티 거리 동쪽 끝, 지붕 위 큰 매니큐어 병
  const nail = shopBuilding(13, 17, '#fff6fb', '#ff5aa8', '네일숍 리코', '#ff5aa8', '#ffffff');
  const polish = new THREE.Group();
  polish.position.set(0, 3.3, 0);
  polish.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.7, 16), '#ff5aa8', 0, 0, 0));
  polish.add(mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.6, 12), '#2b2230', 0, 0.62, 0));
  nail.add(polish);
  updaters.push((t) => (polish.rotation.y = t * 1.1));
  path(6.5, 14.6, 13, 14.6);

  // ── 밭 + 울타리 ─────────────────────────────
  const farmOrigin = new THREE.Vector3(4, 0, -11);
  const fx1 = 3.2, fx2 = 10.3, fz1 = -11.8, fz2 = -6.9;
  const gateA = 6.0, gateB = 7.6;
  const fenceG = new THREE.Group(); // 울타리 도형 → 아래에서 그림(bld-garden-plot)으로 바꿈 (충돌은 그대로)
  scene.add(fenceG);
  function fenceLine(x1, z1, x2, z2) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const n = Math.max(1, Math.round(len / 0.9));
    for (let i = 0; i <= n; i++) {
      const x = x1 + ((x2 - x1) * i) / n, z = z1 + ((z2 - z1) * i) / n;
      fenceG.add(mesh(new THREE.BoxGeometry(0.14, 0.7, 0.14), '#fff6ea', x, 0.35, z));
      colliders.push({ x, z, r: 0.22 });
      if (i < n) {
        const mx = x + (x2 - x1) / n / 2, mz = z + (z2 - z1) / n / 2;
        colliders.push({ x: mx, z: mz, r: 0.22 });
      }
    }
    for (const y of [0.25, 0.52]) {
      const rail = mesh(new THREE.BoxGeometry(0.06, 0.08, len), '#fff6ea', (x1 + x2) / 2, y, (z1 + z2) / 2);
      rail.rotation.y = Math.atan2(x2 - x1, z2 - z1);
      fenceG.add(rail);
    }
  }
  fenceLine(fx1, fz1, fx2, fz1);
  fenceLine(fx1, fz1, fx1, fz2);
  fenceLine(fx2, fz1, fx2, fz2);
  fenceLine(fx1, fz2, gateA, fz2);
  fenceLine(gateB, fz2, fx2, fz2);
  // 허수아비 (리본 단 갸루 허수아비)
  const crow = new THREE.Group();
  crow.position.set(11.3, 0, -7.5);
  crow.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 8), '#c98a5e', 0, 0.8, 0));
  crow.add(mesh(new THREE.BoxGeometry(1.1, 0.06, 0.06), '#c98a5e', 0, 1.15, 0));
  crow.add(mesh(new THREE.ConeGeometry(0.3, 0.55, 10), '#ff9ec4', 0, 1.0, 0));
  crow.add(mesh(new THREE.SphereGeometry(0.22, 14, 12), '#fff3c4', 0, 1.55, 0));
  crow.add(mesh(new THREE.ConeGeometry(0.3, 0.25, 12), '#ffe38a', 0, 1.78, 0));
  // 허수아비는 밭 그림 안에 있어서 도형은 안 씀
  crow.traverse((o) => o.isMesh && o.geometry.dispose());
  fenceG.position.set((fx1 + fx2) / 2, 0, fz2 - 0.6);
  toArt(fenceG, 'garden-plot', 7.6, null);

  // 🏘️ 건물 그림으로 바꾸기 (그림 폭은 옛 상자 + 옆면이 보이는 만큼)
  toArt(house, 'home', 4.6, null, 0.4);
  toArt(stall, 'fancy-lulu', 4.0, '루루 팬시숍');
  toArt(shop, 'wear-mina', 3.8, '미나 꾸미기', 0.3);
  toArt(beauty, 'makeup-sera', 4.4, '세라 메이크업');
  toArt(hair, 'hair', 4.6, '헤어살롱 레나');
  toArt(tan, 'tanning', 4.6, '태닝샵 썬샤인');
  toArt(clinic, 'clinic', 4.4, '뷰티클리닉');
  toArt(nail, 'nail', 4.6, '네일숍 리코');

  // 🏙️ 도시: 건물을 기획 25 1번 자리로 옮기고 충돌을 새로 (섬 자리 충돌은 버림). 도시 건물(6칸)에 맞춰 1.25배
  let houseDoor = new THREE.Vector3(-9, 0, -6.3);
  if (city) {
    colliders.length = 0;
    const S = 1.25;
    const put = (g, x, z, w) => {
      g.position.set(x, 0, z);
      g.scale.setScalar(S);
      const W = w * S, r = W * 0.2;
      for (const k of [-0.28, 0, 0.28]) colliders.push({ x: x + k * W, z: z - W * 0.2, r });
      colliders.push(buildingBox(x, z, W)); // 🧱 건물 몸통 네모 (그림 뒤로 숨어 들어가지 않게)
      g.userData.bld = { x, z, w: W };
    };
    for (const [g, x, z, w] of CITY_SPOTS(house, stall, shop, beauty, hair, tan, clinic, nail)) put(g, x, z, w);
    fountain.position.set(...CITY.fountain);
    fountain.scale.setScalar(S);
    colliders.push({ x: CITY.fountain[0], z: CITY.fountain[2], r: 1.55 * S });
    fenceG.position.set(...CITY.garden);
    for (const k of [-0.3, 0, 0.3]) colliders.push({ x: CITY.garden[0] + k * 7.6, z: CITY.garden[2] - 1.6, r: 1.5 });
    houseDoor = new THREE.Vector3(CITY.house[0], 0, CITY.house[2] + 2.6);
  }

  // ── 자연물 배치 ─────────────────────────────
  const zones = [
    { x: 0, z: 0, r: 6 },
    { x: -9, z: -8.5, r: 4.6 },
    { x: 6.8, z: -9.3, r: 5.6 },
    { x: 10.5, z: 4.5, r: 3.8 },
    { x: -10.5, z: 6, r: 4.6 },
    { x: 0, z: 14, r: 3 },
    { x: 12.2, z: -2.5, r: 4.2 },
    { x: -6.5, z: 16.5, r: 3.8 },
    { x: 0, z: 18.5, r: 3.8 },
    { x: 6.5, z: 16.5, r: 3.8 },
    { x: 13, z: 16.5, r: 3.8 },
  ];
  function distToSeg(px, pz, p) {
    const vx = p.x2 - p.x1, vz = p.z2 - p.z1;
    const t = Math.max(0, Math.min(1, ((px - p.x1) * vx + (pz - p.z1) * vz) / (vx * vx + vz * vz)));
    return Math.hypot(px - (p.x1 + vx * t), pz - (p.z1 + vz * t));
  }
  function isFree(x, z, margin = 0) {
    if (Math.hypot(x, z) > ISLAND_R - 1.2) return false;
    for (const zn of zones) if (Math.hypot(x - zn.x, z - zn.z) < zn.r + margin) return false;
    for (const p of paths) if (distToSeg(x, z, p) < p.w / 2 + 0.9 + margin) return false;
    for (const c of colliders) if (Math.hypot(x - c.x, z - c.z) < c.r + 0.6 + margin) return false;
    return true;
  }
  function randomSpot(minR, maxR, margin) {
    for (let k = 0; k < 40; k++) {
      const a = rand() * Math.PI * 2;
      const r = minR + rand() * (maxR - minR);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (isFree(x, z, margin)) return [x, z];
    }
    return null;
  }

  const leafColors = ['#ffb7d5', '#ffc9e0', '#8fd694', '#7ccf8a', '#b6f0c2', '#ffd6a5'];
  for (let i = 0; i < (city ? 0 : 60); i++) {
    const spot = randomSpot(7, ISLAND_R - 1.5, 0.6);
    if (!spot) continue;
    const [x, z] = spot;
    const s = 0.8 + rand() * 0.5;
    // 🌳 그림 나무 (14번 ⑥): 소나무 25% · 둥근 나무 — 벚꽃나무 그림이 오면 분홍 잎 자리에 섞음
    const pine = rand() < 0.25;
    // 둥근 나무 중 예전 분홍 잎 자리(2/6)는 벚꽃나무 — 잎 색 뽑기 난수 순서를 지켜서 나무 자리는 예전 그대로
    const sakura = !pine && leafColors[Math.floor(rand() * leafColors.length)].startsWith('#ff');
    const kind = pine ? 'tree-pine' : sakura ? 'tree-sakura' : 'tree-round';
    const tree = natureProp(kind, (pine ? 2.0 : 2.8) * s, pine ? 0.4 : 0.36);
    tree.position.set(x, 0, z);
    void rand(); // (예전 회전)
    scene.add(tree);
    colliders.push({ x, z, r: 0.45 * s });
    const phase = rand() * 10;
    const art = tree.children[0];
    updaters.push((t) => (art.rotation.z = Math.sin(t * 1.2 + phase) * 0.015));
  }

  for (let i = 0; i < (city ? 0 : 22); i++) {
    const spot = randomSpot(5, ISLAND_R - 1.5, 0.2);
    if (!spot) continue;
    const [x, z] = spot;
    // 🌿 덤불 그림 (3곳 중 1곳은 꽃밭)
    const b = natureProp(i % 3 === 2 ? 'flowerbed' : 'bush', 1.3 + rand() * 0.4, 0.45);
    b.position.set(x, 0, z);
    scene.add(b);
    colliders.push({ x, z, r: 0.5 });
  }

  for (let i = 0; i < (city ? 0 : 10); i++) {
    const spot = randomSpot(6, ISLAND_R - 1, 0);
    if (!spot) continue;
    const r = natureProp('rock', 0.8 + rand() * 0.6, 0.45); // 🪨 그림 바위
    r.position.set(spot[0], 0, spot[1]);
    void rand(), rand(), rand(); // (예전 회전 — 난수 순서 유지)
    scene.add(r);
    colliders.push({ x: spot[0], z: spot[1], r: 0.45 });
  }

  // 꽃밭: 작은 공 꽃 260개 → 그림 꽃밭 18곳 (작게, 땅에 붙여)
  for (let i = 0; i < (city ? 0 : 18); i++) {
    const spot = randomSpot(4.5, ISLAND_R - 1, -0.4);
    if (!spot) break;
    const f = natureProp('flowerbed', 0.8 + rand() * 0.35, 0.4);
    f.position.set(spot[0], 0, spot[1]);
    scene.add(f);
  }

  // ── 구름 ───────────────────────────────────
  const clouds = [];
  for (let i = 0; i < 9; i++) {
    // ☁️ 구름 그림 (공 여러 개 → 판 하나)
    const parts = 3 + Math.floor(rand() * 3);
    const c = natureArt(i % 2 ? 'cloud-2' : 'cloud-1', 4 + parts * 1.3);
    c.material = c.material.clone();
    c.material.fog = false;
    c.position.set(-60 + rand() * 120, 17 + rand() * 5, -50 + rand() * 80);
    scene.add(c);
    clouds.push(c);
  }

  // ── 나비 ───────────────────────────────────
  // 🦋 나비 그림 (날갯짓 = 판 가로 폭을 접었다 폄)
  const butterflies = [];
  for (let i = 0; i < 8; i++) {
    const b = new THREE.Group();
    const art = natureArt('butterfly', 0.34);
    art.position.y = -0.11;
    b.add(art);
    const spot = randomSpot(3, 22, -2) || [0, 0];
    b.userData = { art, cx: spot[0], cz: spot[1], ph: rand() * 10, sp: 0.4 + rand() * 0.4 };
    scene.add(b);
    butterflies.push(b);
  }

  // 🌱 손그림 땅 (길·광장까지 다 모은 뒤 한 장으로)
  // 🏙️ 도시 바닥 (GPT 23번 ①) — 바닥 판이 누르기(길 찾기) 땅
  if (city) {
    const cg = cityGround();
    scene.add(cg);
    groundMeshes.push(cg.userData.floor);
  } else scene.add(paintGround(paths, ISLAND_R));
  if (city) { const cp = cityProps(scene, colliders); updaters.push((t) => cp.update(t)); } // 거리 소품 (GPT 23번 ②)
  const cityB = city ? cityBuildings(scene, colliders) : null; // 카페·부동산·배경 상가 (GPT 23번 ③)

  return {
    paths,
    groundMeshes,
    colliders,
    farmOrigin,
    houseDoor,
    city: cityB, // 🏙️ 도시일 때만: { cafeDoor, sunjaHome, realtyDoor } (섬이면 null)
    fountain: fountain.position,
    cityNpcHomes: city ? CITY_NPC : null,
    cityPlaces: city ? CITY_PLACES : null,
    fountainHeart, // ❄️ 겨울엔 트리로 바꿔 숨김 (winter.js)
    spawn: new THREE.Vector3(0, 0, 4.5),
    update(t, dt) {
      for (const u of updaters) u(t, dt);
      for (const c of clouds) {
        c.position.x += dt * 0.6;
        if (c.position.x > 70) c.position.x = -70;
      }
      for (const b of butterflies) {
        const u = b.userData;
        const a = t * u.sp + u.ph;
        b.position.set(u.cx + Math.cos(a) * 2.2, 0.9 + Math.sin(a * 2.3) * 0.35, u.cz + Math.sin(a * 1.4) * 2.2);
        u.art.scale.x = 0.34 * (0.25 + 0.75 * Math.abs(Math.sin(t * 9 + u.ph)));
      }
    },
  };
}
