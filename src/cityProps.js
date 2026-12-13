// 🏙️ 도시 거리 소품 (기획 25 2단계, GPT 23번 ② — public/city/st-*.webp, 겨울엔 -snow 판)
// 세운 그림 판(아래 가운데 = 땅, +z 카메라 쪽을 봄) + 발밑 그림자(st-shadow). 배치는 cityGround.js 좌표(36×64, 차도 |x|<3·|z|<3)
//  - 보행 신호등: 빨강 ↔ 초록 그림을 30초마다 바꿈 (두 그림이 픽셀 단위로 같은 자리 — 검수 IoU 0.994)
//  - 차는 안 다님(12/14): 스포츠카 2대는 길가에 세워 둔 그림
import * as THREE from 'three';
import { isWinter } from './winter.js';
import { foldGeometry, footOf } from './groundArt.js';

const SNOW = new Set(['lamp-heart', 'vending', 'tree-pot', 'bus-stop', 'bench', 'planter', 'bike-rack', 'subway-entrance', 'car-sports-pink', 'car-sports-whitegold']);
// 그림 크기(px) — 판 높이 = 폭 × ph / pw
const PX = {
  'lamp-heart': [256, 640], 'ped-light-red': [192, 512], 'ped-light-green': [192, 512], 'car-light': [320, 720], vending: [320, 512], 'tree-pot': [320, 560],
  'bus-stop': [640, 480], bench: [384, 256], planter: [512, 320], 'bike-rack': [384, 256], 'subway-entrance': [512, 512], 'car-sports-pink': [640, 320],
  'car-sports-whitegold': [640, 320], trash: [192, 256], bollard: [128, 192],
};
const loader = new THREE.TextureLoader();
const MATS = new Map();
function mat(id) {
  const file = `/city/st-${id}${isWinter() && SNOW.has(id) ? '-snow' : ''}.webp`;
  if (MATS.has(file)) return MATS.get(file);
  const t = loader.load(file);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  // 자연물·시부야 그림과 같은 밝기 (emissive 0.35)
  const m = new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.35 });
  MATS.set(file, m);
  return m;
}
let shadowMat = null;
function shadow(w) {
  if (!shadowMat) {
    const t = loader.load('/city/st-shadow.webp');
    t.colorSpace = THREE.SRGBColorSpace;
    shadowMat = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 1 });
  }
  const s = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.95, w * 0.95 * (96 / 256)), shadowMat);
  s.rotation.x = -Math.PI / 2;
  s.position.y = 0.03;
  return s;
}
// 소품 하나: 폭 w(칸, 아래에서 K 배), 충돌 반지름 r(0 = 안 부딪힘)
// K: 캐릭터 키(약 2.6칸)에 맞춘 배율 — 가로등이 캐릭터보다 조금 크게, 자판기는 캐릭터만큼
const K = 1.8;
function prop(root, colliders, id, x, z, w0, r0 = 0, { flip = false } = {}) {
  const w = w0 * K, r = r0 * K;
  const [pw, ph] = PX[id], h = (w * ph) / pw;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const geo = foldGeometry(w, h, ...footOf(id)); // 🧷 발판은 바닥에 눕힘 (groundArt.js)
  const m = new THREE.Mesh(geo, mat(id));
  if (flip) m.scale.x = -1;
  const sh = shadow(w);
  sh.position.z = geo.userData.foot + w * 0.06; // 그림자 = 발 바로 앞
  sh.renderOrder = -1;
  g.add(sh, m);
  root.add(g);
  if (r > 0) colliders.push({ x, z, r });
  return m;
}

export function cityProps(root, colliders) {
  const g = new THREE.Group();
  g.name = 'city-props';
  root.add(g);
  const P = (id, x, z, w, r, o) => prop(g, colliders, id, x, z, w, r, o);
  // 하트 가로등 + 화분 가로수: 대로 양쪽 인도 (연석에서 0.9칸 안쪽), 번갈아
  for (const sx of [-1, 1]) for (let z = -28; z <= 28; z += 7) {
    if (Math.abs(z) < 8) continue; // 교차로 바로 옆(±7)은 비움 — 서남 모서리 = 모모 동상 자리
    if (sx > 0 && z === 28) continue; // 🧹 12/14 버스정류장(6.5, 28.5) 지붕 앞에 가로등이 꽂혀 보여서 뺌
    if (((z + 28) / 7) % 2 === 0) P('lamp-heart', sx * 3.9, z, 0.8, 0.2);
    else P('tree-pot', sx * 4.1, z, 1.3, 0.45);
  }
  // 리본 거리 양쪽 가로등
  // 🧹 12/14 정리: x ±8 은 자판기·벤치·화단·자전거 거치대를 뚫고 서 있어서, (-15, 남)·(15, 북)은 주차한 스포츠카와 겹쳐서 뺌 → 남은 2개
  P('lamp-heart', -15, -3.9, 0.8, 0.2);
  P('lamp-heart', 15, 3.9, 0.8, 0.2);
  // 교차로 네 모서리: 보행 신호등(빨강·초록 바뀜) · 차량 신호등 2 · 볼라드
  const peds = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    peds.push(P('ped-light-red', sx * 4.3, sz * 3.8, 0.55, 0.15, { flip: sx > 0 }));
    for (const k of [0, 1]) P('bollard', sx * (3.55 + k * 0.55), sz * (4.7 + k * 0.1), 0.32, 0.12);
  }
  P('car-light', -4.6, -4.6, 1.0, 0.15);
  P('car-light', 4.6, 4.6, 1.0, 0.15, { flip: true });
  // 북서 쇼핑 블록: 자판기 + 쓰레기통 · 동북: 벤치 · 화단 상자 · 자전거 거치대
  P('vending', -7.2, -5.2, 1.1, 0.5);
  P('trash', -6.1, -5.0, 0.75, 0.3);
  P('bench', 7.5, -5.2, 1.6, 0.55);
  P('planter', 10.5, -5.1, 1.8, 0.7);
  P('bike-rack', -10.5, 5.2, 1.6, 0.6);
  P('bench', -7.5, 5.2, 1.6, 0.55);
  P('trash', 6.2, 5.0, 0.75, 0.3);
  P('planter', 9.5, 5.1, 1.8, 0.7);
  // 남쪽 끝: 버스정류장(→ 캠프 자리) · 리본역 입구
  P('bus-stop', 6.5, 28.5, 3.2, 0);
  P('subway-entrance', -14.5, 30.4, 2.6, 1.0); // 내 집 앞 (가든이 대로 쪽)
  // 주차된 스포츠카 2대 (리본 거리 가장자리, 옆모습)
  P('car-sports-pink', -14.6, 2.1, 3.4, 0); // 횡단보도(x ±11) 비켜서
  P('car-sports-whitegold', 14.6, -2.0, 3.4, 0, { flip: true });
  // 신호: 30초마다 빨강 ↔ 초록
  const red = mat('ped-light-red'), green = mat('ped-light-green');
  let state = null;
  return {
    group: g,
    update(t) {
      const s = Math.floor(t / 30) % 2 ? 'green' : 'red';
      if (s === state) return;
      state = s;
      for (const m of peds) m.material = s === 'green' ? green : red;
    },
  };
}
