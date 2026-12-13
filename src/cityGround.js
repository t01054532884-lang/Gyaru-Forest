// 🏙️ 도시 바닥 (기획 25 '갸루 빌리지 거리' 1단계 바닥, GPT 23번 ① 14장 — public/city/*.webp)
// 위에서 똑바로 내려다본 타일 그림을 판에 깔아 만듦 (도형 없음). 겨울 시즌엔 -snow 판
//  - 크기: 가로 36(x −18..18) × 세로 64(z −32..32), 가운데 하트 스크램블 교차로
//  - 갸루 대로(남북) |x| < 3 · 리본 거리(동서) |z| < 3 — 차도 폭 6 = 스크램블 그림 1024px 한 장
//  - 그림 밀도: 512px = 3칸(약 170px/칸) → 모바일 DPR 2 에서도 안 흐림
// 아래부터: 연핑크 인도 → 아스팔트 → 연석(가장자리·모서리) → 스크램블 → 횡단보도 → 차선·맨홀
import * as THREE from 'three';
import { isWinter } from './winter.js';

// W·D = 바닥을 까는 반 너비·반 길이: 걸을 수 있는 도시(18×32)보다 넓게 깔아서 가장자리 밖도 길·인도가 이어져 보임 (1단계: 섬·바다 없음)
const W = 60, D = 80, ROAD = 3, U = 3; // 반 너비 · 반 길이 · 차도 반 폭 · 타일 512px = 3칸
const SNOW = new Set(['asphalt', 'sidewalk', 'crosswalk', 'curb-edge', 'curb-corner', 'scramble-center']);
const loader = new THREE.TextureLoader();
const TEX = new Map();
function tex(name, rx = 1, ry = 1) {
  const file = `/city/city-${name}${isWinter() && SNOW.has(name) ? '-snow' : ''}.webp`;
  const key = `${file}|${rx}|${ry}`;
  if (TEX.has(key)) return TEX.get(key);
  const t = loader.load(file);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  TEX.set(key, t);
  return t;
}
let layer = 0;
// 바닥 판 하나: 가운데 (x, z), 크기 w×h, 판 안 돌리기 rot(위쪽 = 북쪽 −z 기준), 뒤집기 fx·fy
function tile(g, name, x, z, w, h, { rx = 1, ry = 1, rot = 0, fx = 1, fy = 1, alpha = false } = {}) {
  const t = tex(name, rx, ry);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshLambertMaterial({
      map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.35, // 자연물 그림과 같은 밝기 (조명만으론 연핑크가 칙칙해짐)
      transparent: alpha, alphaTest: alpha ? 0.05 : 0, depthWrite: !alpha, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -layer, polygonOffsetUnits: -layer * 2,
    })
  );
  m.rotation.set(-Math.PI / 2, 0, rot);
  m.scale.set(fx, fy, 1);
  m.position.set(x, 0.01 + layer * 0.002, z);
  m.receiveShadow = true;
  m.renderOrder = layer;
  g.add(m);
  return m;
}

export function cityGround() {
  const g = new THREE.Group();
  g.name = 'city-ground';
  layer = 0;
  // ① 인도 (전체)
  g.userData.floor = tile(g, 'sidewalk', 0, 0, W * 2, D * 2, { rx: (W * 2) / U, ry: (D * 2) / U }); // 누르기(길 찾기)용 땅
  // ② 아스팔트: 갸루 대로 · 리본 거리
  layer = 1;
  tile(g, 'asphalt', 0, 0, ROAD * 2, D * 2, { rx: (ROAD * 2) / U, ry: (D * 2) / U });
  tile(g, 'asphalt', 0, 0, W * 2, ROAD * 2, { rx: (W * 2) / U, ry: (ROAD * 2) / U });
  // ③ 연석 가장자리 (512×128 = 3 × 0.75칸, 위 = 인도 · 아래 = 차도, 차도 경계가 위에서 70%)
  //    → 판 가운데를 경계에서 인도 쪽으로 0.15칸
  layer = 2;
  const EH = 0.75, EOFF = 0.15;
  // 모서리 (256² = 1.5칸, 왼쪽 위 = 인도 · 오른쪽·아래 = 차도, 차도 경계 x 77% · y 62%)
  const CS = 1.5, CX = 0.773, CY = 0.617;
  const cL = ROAD + CX * CS, cT = ROAD + CY * CS; // 모서리 판이 덮는 바깥 끝 (경계에서 인도 쪽 거리)
  for (const sx of [-1, 1]) {
    // 리본 거리 북·남 가장자리 (교차로 양옆으로 모서리 판 끝까지)
    const len = W - cL, cx = sx * (cL + len / 2);
    tile(g, 'curb-edge', cx, -ROAD - EOFF, len, EH, { rx: len / U });
    tile(g, 'curb-edge', cx, ROAD + EOFF, len, EH, { rx: len / U, rot: Math.PI });
  }
  for (const sz of [-1, 1]) {
    // 갸루 대로 서·동 가장자리
    const len = D - cT, cz = sz * (cT + len / 2);
    tile(g, 'curb-edge', -ROAD - EOFF, cz, len, EH, { rx: len / U, rot: Math.PI / 2 });
    tile(g, 'curb-edge', ROAD + EOFF, cz, len, EH, { rx: len / U, rot: -Math.PI / 2 });
  }
  layer = 3;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    // 블록 모서리 4곳 (북서 블록 = 그림 그대로, 나머지는 뒤집기)
    tile(g, 'curb-corner', sx * (ROAD + (CX - 0.5) * CS), sz * (ROAD + (CY - 0.5) * CS), CS, CS, { fx: -sx, fy: -sz });
  }
  // ④ 하트 스크램블 교차로 (가운데 6×6)
  layer = 4;
  tile(g, 'scramble-center', 0, 0, ROAD * 2, ROAD * 2);
  // ⑤ 블록 가운데 횡단보도 (512×256 = 3 × 1.5칸, 흰 줄이 세로) — 대로 2곳 · 리본 거리 2곳
  layer = 5;
  for (const z of [-18, 18]) tile(g, 'crosswalk', 0, z, ROAD * 2, 1.5, { rx: 2 });
  for (const x of [-11, 11]) tile(g, 'crosswalk', x, 0, ROAD * 2, 1.5, { rx: 2, rot: Math.PI / 2 });
  // ⑥ 차선 (가운데 점선, 512×64 투명 = 3 × 0.375칸) · 맨홀 (128² = 0.75칸)
  layer = 6;
  const lane = (a, b, along) => {
    const len = b - a, c = (a + b) / 2;
    if (along === 'z') tile(g, 'lane-line', 0, c, len, 0.375, { rx: len / U, rot: Math.PI / 2, alpha: true });
    else tile(g, 'lane-line', c, 0, len, 0.375, { rx: len / U, alpha: true });
  };
  for (const s of [-1, 1]) {
    lane(s * 4.5, s * 16.5, 'z');
    lane(s * 19.5, s * (D - 0.5), 'z');
    lane(s * 4.5, s * 9.5, 'x');
    lane(s * 12.5, s * (W - 0.5), 'x');
  }
  for (const [x, z] of [[1.6, -9.5], [-1.5, 13.5], [7.5, 1.4], [-14, -1.3], [1.4, 26]]) tile(g, 'manhole', x, z, 0.75, 0.75, { alpha: true });
  layer = 0;
  return g;
}
