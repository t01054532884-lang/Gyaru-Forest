// 🌷 리본 가든 3D — 내 방 앞쪽(열린 쪽 +z) 베란다의 화분 (기획 13번 1장 '어디에 있나', 7장 '그림은 코드로')
// 화분 칸 = 6열 × 최대 3줄(18칸). 서버 garden_state 의 칸 정보로 새싹·자라는 중·활짝(반짝) 모양을 그림.
import * as THREE from 'three';
import { mat, mesh } from './util.js';
import { GARDEN_CROPS } from './garden.js';

const COLS = 6;
export const GARDEN_CENTER = new THREE.Vector3(0, 0.2, 6.1);
export const potPos = (i) => new THREE.Vector3(-3.25 + (i % COLS) * 1.3, 0, 5.15 + Math.floor(i / COLS) * 0.9);

// 작물 색 (꽃잎·열매 / 잎)
const LOOK = {
  daisy: ['#ffffff', '#ffd54a'], mint: ['#7fdc9a', '#4fbf75'], rose: ['#ff4f7a', '#c4123a'], strawberry: ['#ff3d5a', '#fff3a8'],
  lavender: ['#b48cff', '#8a5ad9'], aloe: ['#8fd694', '#5fae6a'], sakura: ['#ffc2dd', '#ff8fb8'], cherry: ['#d9163f', '#8a0f2a'],
  sunflower: ['#ffd54a', '#7a4a2a'], greentea: ['#6cc957', '#3f8f3a'], hydrangea: ['#7fb2ff', '#a0c8ff'], peach: ['#ffb38a', '#ff8a7a'],
};

function plantModel(crop, stage, shiny) {
  const g = new THREE.Group();
  const [c1, c2] = LOOK[crop] || ['#ff9ec4', '#ffffff'];
  const type = GARDEN_CROPS[crop]?.type || 'flower';
  const leaf = '#6cc957';
  const add = (geo, color, x, y, z) => {
    const m = mesh(geo, color, x, y, z);
    g.add(m);
    return m;
  };
  if (stage === 0) {
    // 새싹
    add(new THREE.CylinderGeometry(0.015, 0.02, 0.12, 6), leaf, 0, 0.06, 0);
    for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.05, 8, 6), leaf, 0.04 * s, 0.13, 0).scale.set(1, 0.4, 0.6);
    return g;
  }
  const h = stage === 1 ? 0.25 : 0.42;
  add(new THREE.CylinderGeometry(0.02, 0.025, h, 6), '#4fbf75', 0, h / 2, 0);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    add(new THREE.SphereGeometry(0.07, 8, 6), leaf, Math.cos(a) * 0.08, h * 0.35 + k * 0.04, Math.sin(a) * 0.08).scale.set(1, 0.35, 0.6);
  }
  if (stage === 1) {
    add(new THREE.SphereGeometry(0.06, 8, 6), c1, 0, h + 0.03, 0).scale.y = 1.4; // 봉오리
    return g;
  }
  // 활짝
  if (type === 'fruit') {
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.4;
      add(new THREE.SphereGeometry(0.075, 10, 8), c1, Math.cos(a) * 0.1, h - 0.05, Math.sin(a) * 0.1);
    }
  } else if (type === 'herb') {
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      add(new THREE.SphereGeometry(0.08, 8, 6), k % 2 ? c1 : c2, Math.cos(a) * 0.11, h - 0.02 + (k % 3) * 0.04, Math.sin(a) * 0.11).scale.set(0.7, 1.4, 0.7);
    }
  } else {
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      add(new THREE.SphereGeometry(0.075, 8, 6), c1, Math.cos(a) * 0.1, h, Math.sin(a) * 0.1).scale.set(1, 0.45, 1);
    }
    add(new THREE.SphereGeometry(0.055, 8, 6), c2, 0, h + 0.03, 0);
  }
  if (shiny) {
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), new THREE.MeshBasicMaterial({ color: '#fff3a8', transparent: true, opacity: 0.35, depthWrite: false }));
    glow.position.y = h;
    g.add(glow);
  }
  return g;
}

// root: 방 맵 루트. 돌려주는 것: { group, sync(state, remainOf), update(t) }
export function buildGarden(root) {
  const group = new THREE.Group();
  root.add(group);
  // 베란다 바닥 (방 받침과 같은 높이) + 낮은 울타리
  group.add(mesh(new THREE.BoxGeometry(9.2, 0.6, 3.3), '#f6e6d8', 0, -0.32, 6.25, { receive: true }));
  for (let x = -4.4; x <= 4.4; x += 0.55) group.add(mesh(new THREE.BoxGeometry(0.08, 0.45, 0.08), '#ffffff', x, 0.2, 7.82));
  group.add(mesh(new THREE.BoxGeometry(9.0, 0.06, 0.1), '#ffc2dd', 0, 0.42, 7.82));
  const pots = [];
  for (let i = 0; i < 18; i++) {
    const p = potPos(i);
    const g = new THREE.Group();
    g.position.copy(p);
    const pot = mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.32, 14), '#ff9ec4', 0, 0.16, 0);
    const rim = mesh(new THREE.TorusGeometry(0.26, 0.03, 6, 16), '#ffffff', 0, 0.32, 0);
    rim.rotation.x = Math.PI / 2;
    const soil = mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.02, 14), '#8a5a3a', 0, 0.31, 0);
    const plant = new THREE.Group();
    plant.position.y = 0.31;
    g.add(pot, rim, soil, plant);
    group.add(g);
    pots.push({ g, soil, plant, key: '' });
  }
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.4, 24), new THREE.MeshBasicMaterial({ color: '#ff4fa0', transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;
  group.add(ring);

  const api = {
    group,
    selected: -1,
    // st: garden_state 결과, remainOf(plot) = 남은 ms (서버 시각 기준), totalOf(plot)
    sync(st, remainOf, totalOf) {
      const slots = st?.slots || 6;
      const byPlot = new Map((st?.plots || []).map((p) => [p.plot, p]));
      pots.forEach((P, i) => {
        P.g.visible = i < slots;
        const p = byPlot.get(i);
        let stage = -1;
        if (p?.crop) {
          const rem = remainOf(i);
          stage = rem <= 0 ? 2 : 1 - rem / Math.max(1, totalOf(i)) < 0.34 ? 0 : 1;
        }
        P.soil.material = mat(p?.watered && stage < 2 ? '#5a3624' : '#8a5a3a'); // 물 준 흙은 진하게 (재질은 같은 색끼리 공유라 바꿔 끼움)
        const key = p?.crop ? `${p.crop}:${stage}:${!!p.shiny}` : '';
        if (key === P.key) return;
        P.key = key;
        P.plant.traverse((o) => {
          if (o.isMesh) {
            o.geometry.dispose();
            if (!o.material.userData.shared) o.material.dispose(); // 공유 재질(mat())은 남김
          }
        });
        P.plant.clear();
        if (p?.crop) P.plant.add(plantModel(p.crop, stage, p.shiny));
      });
      ring.visible = api.selected >= 0 && api.selected < slots;
      if (ring.visible) ring.position.copy(potPos(api.selected)).setY(0.03);
    },
    update(t) {
      // 다 핀 꽃은 살랑살랑, 고른 화분 테두리는 콩콩
      pots.forEach((P, i) => {
        if (P.key.endsWith(':2:false') || P.key.endsWith(':2:true')) P.plant.rotation.z = Math.sin(t * 2 + i) * 0.06;
      });
      if (ring.visible) ring.scale.setScalar(1 + Math.sin(t * 6) * 0.06);
    },
  };
  return api;
}
