// 🏙️ 시부야 마을 (기획 24-2, 그림 13번 S-1~7 — 12/13 GPT, 관리자팀 검수)
// public/shibuya/<id>.webp = server/tools/shibuya-art.mjs 가 투명 둘레를 잘라 줄인 판 그림 (아래 가운데 = 땅에 닿는 자리)
// 빈 판(전광판 화면·네온 간판·이정표 팻말)에는 게임이 글자·그림을 씀. 판 자리 비율은 public/shibuya/panels.json 과 같음
// 글자는 가상 이름만 (그림 속 GAL TOWER · GAL PARADISE 도 허용된 가상 글자)
import * as THREE from 'three';
import { foldGeometry, footShadow, footOf } from './groundArt.js';

const ART = {
  'gal-tower': [556, 900],
  'billboard-frame': [720, 296],
  'dog-statue': [266, 512],
  'purikura-booth': [392, 600],
  'neon-sign-pink': [480, 224],
  'neon-sign-mint': [480, 224],
  'neon-sign-purple': [480, 224],
  'magazine-stand': [421, 560],
  'signpost-map': [316, 560],
};
const SCREEN = [0.021, 0.095, 0.976, 0.939]; // 전광판 화면 (panels.json billboard-frame)
const NEON_IN = [0.1, 0.45, 0.9, 0.84]; // 네온 간판 안쪽 어두운 판
// 이정표 팻말 3개: [x0,y0,x1,y1] (분홍 ← · 민트 → · 크림 ←) — panels.json signpost-map
const POST_PLANKS = [[0.022, 0.114, 0.842, 0.316], [0.171, 0.309, 0.968, 0.498], [0.032, 0.502, 0.813, 0.682]];
const FONT = '"Jua", "Apple SD Gothic Neo", sans-serif';

const imgs = new Map();
function loadImg(src) {
  if (!imgs.has(src)) {
    imgs.set(src, new Promise((res) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => res(null);
      im.src = src;
    }));
  }
  return imgs.get(src);
}

// 판 하나: 원점 = 그림 아래 가운데, +z 를 봄. draw(ctx, W, H, img) 로 글자·화면을 덧그림 (다시 그리기 = redraw())
function artPlane(id, w, { draw, glow = 0.35 } = {}) {
  const [pw, ph] = ART[id];
  const h = (w * ph) / pw;
  const geo = foldGeometry(w, h, ...footOf(id)); // 🧷 발판은 바닥에 눕힘 (네온·전광판은 표에 없어서 그대로 세움)
  const cv = document.createElement('canvas');
  cv.width = pw;
  cv.height = ph;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: glow }));
  let base = null;
  m.userData.redraw = async () => {
    base ||= await loadImg(`/shibuya/${id}.webp`);
    if (!base) return;
    const c = cv.getContext('2d');
    c.clearRect(0, 0, pw, ph);
    c.drawImage(base, 0, 0, pw, ph);
    await draw?.(c, pw, ph);
    tex.needsUpdate = true;
  };
  m.userData.redraw();
  m.userData.h = h;
  return m;
}

// 판 안에 맞춰 글자 (네온·팻말)
function fitText(c, text, [x0, y0, x1, y1], W, H, { color = '#fff', glow = null, stroke = null, k = 0.62 } = {}) {
  const bw = (x1 - x0) * W, bh = (y1 - y0) * H;
  let fs = Math.round(bh * k);
  const set = () => (c.font = `900 ${fs}px ${FONT}`);
  set();
  while (fs > 8 && c.measureText(text).width > bw * 0.86) { fs -= 1; set(); }
  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const cx = ((x0 + x1) / 2) * W, cy = ((y0 + y1) / 2) * H + fs * 0.04;
  if (glow) {
    c.shadowColor = glow;
    c.shadowBlur = fs * 0.45;
  }
  if (stroke) {
    c.lineJoin = 'round';
    c.lineWidth = Math.max(3, fs * 0.2);
    c.strokeStyle = stroke;
    c.strokeText(text, cx, cy);
  }
  c.fillStyle = color;
  c.fillText(text, cx, cy);
  c.restore();
}

function place(root, obj, x, z, w, shadow = true) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.add(obj);
  if (shadow) g.add(footShadow(w * 0.42, w * 0.15, obj.geometry?.userData.foot || 0, { color: '#3a3a4a', opacity: 0.2 })); // 발 바로 앞
  root.add(g);
  return g;
}

// 🧭 맵 이동 이정표 (S-7): 팻말 3개에 글자 — [분홍 ←, 민트 →, 크림 ←]
export function signpostArt(texts, w = 1.6) {
  const colors = ['#b3306e', '#1f7a66', '#9a5a2a'];
  return artPlane('signpost-map', w, {
    draw: (c, W, H) => texts.forEach((t, i) => t && fitText(c, t, POST_PLANKS[i], W, H, { color: colors[i], stroke: '#ffffff', k: 0.5 })),
  });
}

// 📺 전광판 화면: 맵 카드·이달의 룸 같은 그림이 6초마다 바뀜 (기획 24-2 '게임 광고·새 옷이 돌아가며')
const SLIDES = [
  { img: '/camp/map-card-plaza.webp', text: '갸루 빌리지에 어서 와 ♥' },
  { img: '/camp/map-card-room.webp', text: '내 방 꾸미고 친구 초대!' },
  { img: '/camp/map-card-camp.webp', text: '♨️ 힐링캠프에서 쉬어 가요' },
];

// 자리표: 섬(예전) / 도시(기획 25 1번 자리 — GAL TOWER = 갸루 대로 북쪽 끝, 모모 = 서남 모퉁이 만남의 장소)
const SPOTS = {
  island: { tower: [-2.0, -16.6], board: [3.9, -15.8], dog: [4.4, 5.8], puri: [16.6, 7.6], mag: [-6.2, -1.6],
    neons: [[-3.4, 13.4], [3.4, 13.4], [14.2, 10.6]] },
  city: { tower: [0, -30.2], board: [5.8, -25], dog: [-4.6, 7.4], puri: [-15, -10.5], mag: [-9.5, -10.5],
    neons: [[-3.7, 10.5], [3.7, 10.5], [-12.4, -10.9]] }, // '사진 찍자' = 스티커 사진 부스 옆 (12/14: 대로 가 화분 나무와 겹쳐 서 있던 것을 옮김)
};
export function addShibuya(m, root, { addTarget, colliders, city = false }) {
  const col = (x, z, r) => colliders.push({ x, z, r });
  const out = {};
  const L = city ? SPOTS.city : SPOTS.island;
  // S-1 GAL TOWER: 마을 뒤쪽 가운데 큰 원통 빌딩
  out.tower = place(root, artPlane('gal-tower', city ? 6.6 : 5.4), ...L.tower, city ? 6.6 : 5.4);
  col(...L.tower, city ? 2.6 : 2.1);
  if (city) colliders.push({ x: L.tower[0], z: L.tower[1], r: 0, box: [L.tower[0] - 3.1, L.tower[0] + 3.1, L.tower[1] - 4, L.tower[1] - 0.05] }); // 🧱 GAL TOWER 몸통
  // S-2 전광판: 타워 오른쪽 벽에 걸린 것처럼 (높이 2.9)
  let slide = 0;
  const board = artPlane('billboard-frame', 4.2, {
    glow: 0.55,
    draw: async (c, W, H) => {
      const s = SLIDES[slide % SLIDES.length];
      const im = await loadImg(s.img);
      const [x0, y0, x1, y1] = SCREEN;
      const sx = x0 * W + 6, sy = y0 * H + 6, sw = (x1 - x0) * W - 12, sh = (y1 - y0) * H - 12;
      c.save();
      c.beginPath();
      c.roundRect(sx, sy, sw, sh, 10);
      c.clip();
      if (im) {
        const k = Math.max(sw / im.width, sh / im.height);
        c.drawImage(im, sx + (sw - im.width * k) / 2, sy + (sh - im.height * k) / 2, im.width * k, im.height * k);
      }
      const g = c.createLinearGradient(0, sy + sh * 0.6, 0, sy + sh);
      g.addColorStop(0, 'rgba(40,10,40,0)');
      g.addColorStop(1, 'rgba(40,10,40,0.75)');
      c.fillStyle = g;
      c.fillRect(sx, sy, sw, sh);
      c.restore();
      fitText(c, s.text, [x0 + 0.03, y1 - 0.3, x1 - 0.03, y1 - 0.05], W, H, { color: '#fff', glow: '#ff7fbf', k: 0.62 });
    },
  });
  board.position.set(0, 2.9, 0);
  out.billboard = place(root, board, ...L.board, 4.2, false);
  // 받침 기둥 2개 (벽에 붙은 철골 느낌)
  for (const dx of [-1.35, 1.35]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.1, 8), new THREE.MeshLambertMaterial({ color: '#c9b4c4' }));
    p.position.set(dx, 1.55, -0.15);
    out.billboard.add(p);
  }
  col(...L.board, 0.4);
  let tAcc = 0;
  // S-3 강아지 동상 '모모' — 분수 오른쪽 앞 (코코 자리 피해서) (만남의 장소)
  out.dog = place(root, artPlane('dog-statue', 1.3), ...L.dog, 1.3);
  col(...L.dog, 0.55);
  addTarget(m, { type: 'statue', pos: new THREE.Vector3(L.dog[0], 0, L.dog[1]), r: 1.6, obj: out.dog, label: () => '🐶 충견 모모', act: (g) => g.toast('🐶 충견 모모: 친구랑 만날 땐 여기서! "모모 앞에서 봐~" 💕') });
  // S-4 스티커 사진 부스 — 팬시숍 오른쪽
  out.purikura = place(root, artPlane('purikura-booth', 2.5), ...L.puri, 2.5);
  col(...L.puri, 1.1);
  addTarget(m, { type: 'purikura', pos: new THREE.Vector3(L.puri[0], 0, L.puri[1] + 0.8), r: 1.6, obj: out.purikura, label: () => '📸 스티커 사진 찍기', act: (g) => g.openPhoto() });
  // S-6 잡지 가판대 'GAL PARADISE' — 분수 왼쪽 뒤 (내 방 가는 길)
  out.magazine = place(root, artPlane('magazine-stand', 1.9), ...L.mag, 1.9);
  col(...L.mag, 0.8);
  addTarget(m, { type: 'magazine', pos: new THREE.Vector3(L.mag[0], 0, L.mag[1]), r: 1.5, obj: out.magazine, label: () => '📖 GAL PARADISE', act: (g) => g.toast('📖 이번 주 GAL PARADISE: 퍼 어그부츠 + 미니스커트가 대세! 미나 꾸미기에서 만나요 👢') });
  // S-5 골목 네온 간판 3색 — 남쪽 가게 거리 기둥에
  const NEONS = [['neon-sign-pink', '카와이 ♥', '#ff7fbf', ...L.neons[0]], ['neon-sign-mint', '갸루 거리', '#5fffd2', ...L.neons[1]], ['neon-sign-purple', '사진 찍자 📸', '#c49bff', ...L.neons[2]]];
  out.neons = NEONS.map(([id, text, glow, x, z]) => {
    const sign = artPlane(id, 1.9, { glow: 0.7, draw: (c, W, H) => fitText(c, text, NEON_IN, W, H, { color: '#fff', glow, k: 0.78 }) });
    sign.position.set(0, 2.25, 0.06);
    const g = place(root, sign, x, z, 1.2, false);
    // 기둥 + 받침 (관리자팀 12/14 "간판이 받침 없이 떠 있어요": 옛 기둥은 가늘고 바닥색과 같아 안 보였음)
    const poleMat = new THREE.MeshLambertMaterial({ color: '#7d5f78' });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.75, 10), poleMat);
    pole.position.set(0, 1.38, -0.05);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), new THREE.MeshLambertMaterial({ color: '#e8c36a', emissive: '#6a4a10' }));
    cap.position.set(0, 2.8, -0.05);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.12, 14), poleMat);
    foot.position.set(0, 0.06, -0.05);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.06, 0.06), poleMat); // 간판을 거는 팔
    arm.position.set(0, 2.72, -0.02);
    g.add(pole, cap, foot, arm, footShadow(0.34, 0.16, -0.05, { color: '#3a3a4a', opacity: 0.22 }));
    col(x, z, 0.25);
    return g;
  });
  // 전광판 슬라이드 넘기기
  out.update = (t, dt) => {
    tAcc += dt;
    if (tAcc > 6) {
      tAcc = 0;
      slide++;
      board.userData.redraw();
    }
  };
  return out;
}
