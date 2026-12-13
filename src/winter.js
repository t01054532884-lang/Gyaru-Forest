// ❄️ 겨울·크리스마스 시즌 스위치 (기획 24-1, 그림 M-2·W-1~4 오기 전 코드로 먼저)
// - 날짜로 자동: WINTER.from ~ WINTER.to (제안 12/15 ~ 1/6, 제작자 결정 ③). 끝나면 저절로 꺼짐
// - 테스트: 주소 뒤 ?winter=1 (켜기) / ?winter=0 (끄기)
// - 눈 내림은 설정 ⚙️ 그래픽 '❄️ 눈 내림'에서 끌 수 있음 (저사양 폰)
import * as THREE from 'three';
import { settings } from './settings.js';

export const WINTER = { from: [12, 15], to: [1, 6] }; // [월, 일] — 해를 넘김

export function isWinter(d = new Date()) {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('winter') : null;
  if (q === '1') return true;
  if (q === '0') return false;
  const md = (d.getMonth() + 1) * 100 + d.getDate();
  const a = WINTER.from[0] * 100 + WINTER.from[1], b = WINTER.to[0] * 100 + WINTER.to[1];
  return a <= b ? md >= a && md <= b : md >= a || md <= b;
}
export const snowOn = () => isWinter() && settings.snow !== false;

const BULBS = ['#ff4d6d', '#ffd84a', '#7fe0ff', '#9dff8a', '#ff9ef0'];

// 🎄 크리스마스 트리 (원뿔 3단 + 별 + 전구가 반짝반짝). 돌려줌: { group, update(t) }
export function xmasTree(scale = 1) {
  const g = new THREE.Group();
  const green = new THREE.MeshStandardMaterial({ color: '#2f7d4f', roughness: 0.8, flatShading: true });
  const snow = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.6, 8), new THREE.MeshStandardMaterial({ color: '#7a5236' }));
  trunk.position.y = 0.3;
  g.add(trunk);
  const tiers = [[1.5, 1.6, 0.6], [1.15, 1.35, 1.45], [0.8, 1.1, 2.2]];
  for (const [r, h, y] of tiers) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10), green);
    c.position.y = y + h / 2;
    c.castShadow = true;
    g.add(c);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.55, h * 0.3, 10), snow); // 끝에 쌓인 눈
    cap.position.y = y + h - h * 0.15;
    g.add(cap);
  }
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.28), new THREE.MeshBasicMaterial({ color: '#ffe066' }));
  star.position.y = 3.45;
  g.add(star);
  // 전구: 나선으로 감음
  const bulbs = [];
  const geo = new THREE.SphereGeometry(0.075, 8, 6);
  for (let i = 0; i < 46; i++) {
    const k = i / 46, y = 0.75 + k * 2.4, r = 1.45 * (1 - k * 0.78);
    const a = k * Math.PI * 9;
    const b = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: BULBS[i % BULBS.length] }));
    b.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    b.userData.ph = i * 0.7;
    g.add(b);
    bulbs.push(b);
  }
  const light = new THREE.PointLight('#ffd9a0', 4, 9, 1.4);
  light.position.y = 2;
  g.add(light);
  g.scale.setScalar(scale);
  return {
    group: g,
    update(t) {
      star.rotation.y = t * 1.2;
      for (const b of bulbs) b.visible = Math.sin(t * 2.2 + b.userData.ph) > -0.55;
    },
  };
}

// 전구 줄 (두 점 사이로 늘어진 일루미네이션). 돌려줌: { group, update(t) }
export function lightString(a, b, n = 14, sag = 0.5) {
  const g = new THREE.Group();
  const geo = new THREE.SphereGeometry(0.06, 6, 5);
  const bulbs = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: BULBS[i % BULBS.length] }));
    m.position.lerpVectors(a, b, k);
    m.position.y -= Math.sin(k * Math.PI) * sag;
    m.userData.ph = i * 1.3;
    g.add(m);
    bulbs.push(m);
  }
  return { group: g, update(t) { for (const m of bulbs) m.visible = Math.sin(t * 1.8 + m.userData.ph) > -0.4; } };
}

// 🎄 그림 W-1·W-2·W-4 (13번 GPT 12/13, public/winter/): 큰 트리 · 리스 · 일루미네이션 전구 줄
const winterTex = new Map();
function wtex(name, repeat = false) {
  if (!winterTex.has(name)) {
    const t = new THREE.TextureLoader().load(`/winter/${name}.webp`);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    if (repeat) t.wrapS = THREE.RepeatWrapping;
    winterTex.set(name, t);
  }
  return winterTex.get(name);
}
// 판 그림 (아래 가운데 = 원점, +z 를 봄). xmas-tree-big 457×720 · wreath 242×256
export function winterArt(name, w, ratio) {
  const h = w * ratio;
  const geo = new THREE.PlaneGeometry(w, h);
  geo.translate(0, h / 2, 0);
  return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: wtex(name), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: wtex(name), emissiveIntensity: 0.4 }));
}
// 전구 줄 그림 (좌우 이음매 없음, 1024×78 = 한 장 세상 길이 TILE) 을 두 점 사이에 처지게 걸침. 반짝임 = 밝기 출렁
export function lightStringArt(a, b, sag = 0.45) {
  const TILE = 4.2, H = (TILE * 78) / 1024, L = a.distanceTo(b), SEG = 16;
  const geo = new THREE.PlaneGeometry(L, H, SEG, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { const k = pos.getX(i) / L + 0.5; pos.setY(i, pos.getY(i) - Math.sin(k * Math.PI) * sag); }
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * (L / TILE));
  const mat = new THREE.MeshBasicMaterial({ map: wtex('lights-string', true), transparent: true, alphaTest: 0.3, side: THREE.DoubleSide });
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(a).lerp(b, 0.5);
  m.position.y -= H * 0.3;
  m.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
  const ph = Math.random() * 6;
  return { group: m, update(t) { const v = 0.82 + Math.sin(t * 1.8 + ph) * 0.18; mat.color.setRGB(v, v, v); } };
}

// 하얀 눈 덮개 (지붕·텐트 위). 원뿔/상자 모양 위에 얹을 납작한 눈
export function snowCap(geo, y, scale = 1) {
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 }));
  m.position.y = y;
  m.scale.setScalar(scale);
  return m;
}

// ❄️ 눈 내림: 카메라 둘레 상자 안에서 떨어지는 점들 (맵 바꿔도 하나로 씀)
export class Snow {
  constructor(scene, n = 900) {
    this.n = n;
    const p = new Float32Array(n * 3);
    this.v = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      p[i * 3] = (Math.random() - 0.5) * 40;
      p[i * 3 + 1] = Math.random() * 18;
      p[i * 3 + 2] = (Math.random() - 0.5) * 40;
      this.v[i] = 0.8 + Math.random() * 0.9;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const x = c.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.6, 'rgba(255,255,255,0.7)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr;
    x.fillRect(0, 0, 32, 32);
    this.points = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.22, map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, opacity: 0.9 }));
    this.points.frustumCulled = false;
    this.points.visible = false;
    scene.add(this.points);
  }
  update(dt, center, on) {
    this.points.visible = on;
    if (!on) return;
    this.points.position.set(center.x, 0, center.z);
    const a = this.points.geometry.attributes.position, p = a.array;
    for (let i = 0; i < this.n; i++) {
      p[i * 3 + 1] -= this.v[i] * dt;
      p[i * 3] += Math.sin(p[i * 3 + 1] * 0.8 + i) * dt * 0.3; // 살랑살랑
      if (p[i * 3 + 1] < 0) p[i * 3 + 1] += 18;
    }
    a.needsUpdate = true;
  }
}
