// 🏙️ 도시 건물 (기획 25 3단계 일부, GPT 23번 ③ — public/city/bld-*.webp, 겨울엔 -snow 판)
//  - 순자 카페 · 하우스 메이커 샵: 실제 건물 (부동산 = 방 테마 상점, 카페 = 순자 할머니). 문 앞 자리를 돌려줘서 maps.js 가 누르기 대상을 붙임
//  - filler 4종: 배경 상가 (북쪽 끝 줄)
//  간판판은 비어 있어서 글자는 게임이 씀 (bldArt 와 같은 글씨). 그림 아래 투명 여백(18~26px)만큼 판을 내려 땅에 붙임
import * as THREE from 'three';
import { isWinter } from './winter.js';

// [폭, 높이, 아래 여백(px), 간판들: [가운데 x, y 비율, 간판 폭 비율, 글씨 높이 비율]]
const ART = {
  'cafe-sunja': [640, 640, 18, [[0.469, 0.281, 0.36, 0.06]]],
  realty: [640, 640, 19, [[0.469, 0.282, 0.4, 0.052]]],
  'filler-shop': [640, 760, 22, [[0.453, 0.322, 0.4, 0.05]]],
  'filler-cafe': [640, 760, 22, [[0.484, 0.268, 0.42, 0.045]]],
  'filler-office': [640, 900, 25, [[0.42, 0.147, 0.38, 0.05]]],
  'filler-neon': [640, 900, 25, [[0.453, 0.347, 0.36, 0.034], [0.453, 0.487, 0.36, 0.034], [0.453, 0.642, 0.36, 0.034]]],
};

// 간판 없는 판은 그림(텍스처·재질)을 같이 씀 — 가장자리 배경 줄이 많아도 메모리 그대로
const PLAIN = new Map();
function plainMat(id) {
  if (!PLAIN.has(id)) {
    const t = new THREE.TextureLoader().load(`/city/bld-${id}${isWinter() ? '-snow' : ''}.webp`);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    PLAIN.set(id, new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.35 }));
  }
  return PLAIN.get(id);
}
function art(id, w, signs) {
  const [pw, ph, pad, sp] = ART[id];
  const h = (w * ph) / pw;
  const geo = new THREE.PlaneGeometry(w, h);
  geo.translate(0, h / 2 - (w * pad) / pw, 0);
  if (!signs.length) return new THREE.Mesh(geo, plainMat(id));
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
    signs.forEach((text, i) => {
      if (!text || !sp[i]) return;
      const [sx, sy, sw, fk] = sp[i];
      let fs = Math.round(ph * fk);
      const font = () => `900 ${fs}px "Jua", "Apple SD Gothic Neo", sans-serif`;
      c.font = font();
      while (fs > 10 && c.measureText(text).width > sw * pw) { fs -= 1; c.font = font(); }
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      c.lineWidth = Math.max(3, fs * 0.22);
      c.strokeStyle = '#ffffff';
      c.strokeText(text, sx * pw, sy * ph);
      c.fillStyle = '#b3306e';
      c.fillText(text, sx * pw, sy * ph);
    });
    tex.needsUpdate = true;
  };
  im.src = `/city/bld-${id}${isWinter() ? '-snow' : ''}.webp`;
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.35 }));
  return m;
}

const SHADOW_GEO = new THREE.CircleGeometry(1, 28);
const SHADOW_MAT = new THREE.MeshBasicMaterial({ color: '#5a3a4a', transparent: true, opacity: 0.16, depthWrite: false });

// 건물 하나: (x, z) = 그림 아래 가운데(앞면 땅). 몸통은 뒤(-z)로 깊이 d 만큼 → 충돌 원 3개
function building(root, colliders, id, x, z, w, signs = []) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.add(art(id, w, signs));
  const sh = new THREE.Mesh(SHADOW_GEO, SHADOW_MAT);
  sh.rotation.x = -Math.PI / 2;
  sh.scale.set(w * 0.52, w * 0.2, 1);
  sh.position.set(0, 0.02, -w * 0.1);
  g.add(sh);
  root.add(g);
  const r = w * 0.2;
  for (const k of [-0.28, 0, 0.28]) colliders.push({ x: x + k * w, z: z - w * 0.2, r });
  colliders.push(buildingBox(x, z, w));
  g.userData.bld = { x, z, w }; // 탭으로 건물 그림을 누르면 건물 앞으로 (main.js)
  return g;
}

// 🧱 건물 바닥 네모 충돌 (제작자 12/14 "건물을 뚫고 지나감"): 그림 판(앞면 = z) 뒤로 건물 몸통 깊이만큼 막음
//  원 3개만 있을 땐 앞면 사이 틈·뒤쪽으로 걸어 들어가 그림 뒤에 숨었음. 문 앞(앞면 +z 쪽)은 그대로 열려 있음
export const buildingBox = (x, z, w) => ({ x, z, r: 0, box: [x - w * 0.46, x + w * 0.46, z - w * 0.75, z - 0.05] });
export function cityBuildings(root, colliders) {
  const g = new THREE.Group();
  g.name = 'city-buildings';
  root.add(g);
  // 북쪽 끝 배경 상가 줄 (가운데 갸루 대로 끝은 GAL TOWER 자리로 비움)
  building(g, colliders, 'filler-office', -14, -29, 7, ['리본 빌딩']);
  building(g, colliders, 'filler-cafe', -7.5, -28.6, 6.5, ['카페 슈가']);
  building(g, colliders, 'filler-neon', 7.6, -29, 7, ['하트 플라자', '노래방', '게임 센터']);
  building(g, colliders, 'filler-shop', 14, -28.6, 6.5, ['리본 부티크']);
  // 동·서 가장자리 밖 배경 줄 (걷는 곳 |x| ≤ 17.4 바깥, 리본 거리 |z| < 3 는 비워서 길이 이어져 보이게) — 간판 없음
  const KINDS = ['filler-shop', 'filler-cafe', 'filler-office', 'filler-neon'];
  [-24, -16.5, -9, 7, 14.5, 22, 29.5].forEach((z, i) => {
    for (const sx of [-1, 1]) {
      const id = KINDS[(i + (sx > 0 ? 2 : 0)) % 4];
      building(g, colliders, id, sx * 21.6, z, id.endsWith('office') || id.endsWith('neon') ? 7 : 6.5);
    }
  });
  // 동쪽 북 블록 맨 위: 레트로 카페 (순자)
  building(g, colliders, 'cafe-sunja', 11.5, -21, 6, ['레트로 카페 순자']);
  // 동쪽 남 블록: 하우스 메이커 샵 (제작자 12/14, 옛 갸루 부동산) (방 테마 · 방 넓히기, 홈피에서 텔레포트하면 오는 곳)
  building(g, colliders, 'realty', 13, 22.5, 6, ['하우스 메이커 샵']);
  return {
    cafeDoor: new THREE.Vector3(12.3, 0, -19.8), // 카페 문 (그림 오른쪽 문 앞)
    sunjaHome: [9.6, 0, -19.4],
    realtyDoor: new THREE.Vector3(13.7, 0, 24), // 부동산 문 앞 (텔레포트 도착점 후보)
  };
}
