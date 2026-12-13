// 🧷 그림 소품을 땅에 붙이는 '접은 카드' 판 (관리자팀 12/14 "소품이 공중에 떠 보여요")
// 그림은 3/4 시점(약 40도 내려다봄)이라 아래쪽에 땅(밭 흙·분수 물그릇·발판)이 그려져 있어요.
// 판을 통째로 세우면 그 땅 부분이 벽처럼 서서 '서 있는 카드'처럼 보임 →
//   접는 선 f(그림 아래에서 비율) 아래는 바닥에 눕히고, 위는 지금처럼 세워요.
//   눕힌 부분 깊이 = f·h / tan(카메라 각) 라서 화면에는 그림이 그대로 이어져 보여요.
//   세운 부분은 그대로라 캐릭터가 뒤로 가면 가려지고, 앞(눕힌 땅 위)에 서면 위에 그려져요.
//   c(그림 아래에서 비율) = 그룹 원점에 올 땅 자리 (건물 = 앞면 발밑 = f, 분수 = 물그릇 가운데, 밭 = 앞 모서리 0)
import * as THREE from 'three';

export const CAM_TAN = 11 / 13; // 카메라 = 캐릭터 + (0, 11, 13) (main.js) → 내려다보는 각의 tan
const FLOOR_Y = 0.028; // 땅(0.012)·발밑 그림자(0.02) 위
// 비교용: 주소에 ?fold=0 → 옛날처럼 통째로 세운 판 (전/후 스크린샷)
const NO_FOLD = typeof location !== 'undefined' && new URLSearchParams(location.search).get('fold') === '0';

/** 판 모양: 폭 w, 세운 높이 h(지금 판 높이 그대로), 접는 선 f, 원점 자리 c. f=0 이면 옛날처럼 통째로 세운 판 */
export function foldGeometry(w, h, f = 0, c = f) {
  if (!(f > 0) || NO_FOLD) {
    const g = new THREE.PlaneGeometry(w, h);
    g.translate(0, h / 2, 0);
    g.userData.foot = 0;
    return g;
  }
  const b = (f * h) / CAM_TAN; // 눕힌 부분 깊이 (앞 = +z)
  const z0 = -((f - c) * h) / CAM_TAN; // 접는 선 자리 (c 가 원점에 오게)
  const hu = (1 - f) * h;
  const x0 = -w / 2, x1 = w / 2;
  // 눕힌 4점 + 세운 4점 (따로 둬야 면이 각자 평평). 법선은 둘 다 +z → 밝기가 접는 선에서 안 갈라짐
  const pos = [
    x0, FLOOR_Y, z0 + b, x1, FLOOR_Y, z0 + b, x0, FLOOR_Y, z0, x1, FLOOR_Y, z0,
    x0, FLOOR_Y, z0, x1, FLOOR_Y, z0, x0, FLOOR_Y + hu, z0, x1, FLOOR_Y + hu, z0,
  ];
  const uv = [0, 0, 1, 0, 0, f, 1, f, 0, f, 1, f, 0, 1, 1, 1];
  const nrm = Array(8).fill([0, 0, 1]).flat();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex([0, 1, 3, 0, 3, 2, 4, 5, 7, 4, 7, 6]);
  g.userData.foot = z0; // 접는 선 = 발 자리 (그림자 둘 곳)
  return g;
}

// 발밑 그림자: 접는 선 바로 앞 (판 뒤에 두면 안 보임)
const SHADOW_GEO = new THREE.CircleGeometry(1, 28);
const SHADOW_MATS = new Map();
export function footShadow(w, depth, z, { color = '#3a3a4a', opacity = 0.2 } = {}) {
  opacity = Math.min(0.4, opacity * 1.4); // 분홍 바닥에서도 보이게 (12/14 화면 확인)
  const key = color + opacity;
  if (!SHADOW_MATS.has(key)) SHADOW_MATS.set(key, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
  const sh = new THREE.Mesh(SHADOW_GEO, SHADOW_MATS.get(key));
  sh.rotation.x = -Math.PI / 2;
  sh.scale.set(w, depth, 1);
  sh.position.set(0, 0.02, z + depth * 0.25);
  sh.renderOrder = -1;
  return sh;
}

// 그림마다 접는 선 f · 원점 자리 c (그림 아래에서 비율, 그림을 10칸 눈금으로 재서 정함 12/14)
//  건물·기둥처럼 선 것 = 발판만 눕힘(작은 f) · 밭·분수·화단처럼 땅에 깔린 것 = 크게
export const FOOT = {
  // 마을 건물 (public/bld)
  home: [0.05], 'fancy-lulu': [0.05], 'wear-mina': [0.04], 'makeup-sera': [0.05], hair: [0.05], tanning: [0.07], clinic: [0.06], nail: [0.05],
  'fountain-heart': [0.38, 0.3], // 물그릇 가운데 = 분수 충돌 원 가운데
  'garden-plot': [0.55, 0.1], // 허수아비 발 = 밭 뒤쪽, 원점 = 밭 앞 벽 조금 안 (충돌 원은 원점 뒤로 1.6)
  // 자연물 (public/nature)
  'tree-round': [0.05], 'tree-pine': [0.04], 'tree-sakura': [0.05], bush: [0.14], flowerbed: [0.32, 0.18], rock: [0.14],
  // 도시 소품 (public/city/st-*)
  'lamp-heart': [0.04], 'ped-light-red': [0.04], 'ped-light-green': [0.04], 'car-light': [0.04], vending: [0.03], 'tree-pot': [0.05],
  'bus-stop': [0.08], bench: [0.08], planter: [0.25, 0.2], 'bike-rack': [0.06], 'subway-entrance': [0.1], 'car-sports-pink': [0.12],
  'car-sports-whitegold': [0.12], trash: [0.04], bollard: [0.04],
  // 도시 건물 (public/city/bld-*) — 아래 투명 여백 포함 비율
  'cafe-sunja': [0.06], realty: [0.06], 'filler-shop': [0.06], 'filler-cafe': [0.06], 'filler-office': [0.05], 'filler-neon': [0.05],
  // 시부야 (public/shibuya)
  'gal-tower': [0.03], 'dog-statue': [0.06], 'purikura-booth': [0.04], 'magazine-stand': [0.05], 'signpost-map': [0.04],
  // 캠프 (public/camp)
  'camp-fire-1': [0.12], 'camp-log-seat': [0.12], 'camp-tent': [0.08], 'camp-tent-snow': [0.08], 'camp-shop-sora': [0.04], 'camp-hammock': [0.05],
};
export const footOf = (id) => {
  const [f = 0, c = f] = FOOT[String(id).replace(/-snow$/, '')] || FOOT[id] || [];
  return [f, c];
};
