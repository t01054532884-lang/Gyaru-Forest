import * as THREE from 'three';

// 같은 색 재질은 하나만 만들어 공유 (메모리·드로우 상태 절약)
const cache = new Map();
export function mat(color) {
  let m = cache.get(color);
  if (!m) {
    m = new THREE.MeshToonMaterial({ color });
    m.userData.shared = true;
    cache.set(color, m);
  }
  return m;
}

export function mesh(geo, color, x = 0, y = 0, z = 0, { cast = true, receive = false } = {}) {
  const m = new THREE.Mesh(geo, mat(color));
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

// 고정 시드 난수: 섬 모양이 매번 같게
export function rng(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function heartGeometry(size = 1, depth = 0.2) {
  const s = new THREE.Shape();
  s.moveTo(0, 0.25);
  s.bezierCurveTo(0, 0.3, -0.1, 0.45, -0.25, 0.45);
  s.bezierCurveTo(-0.55, 0.45, -0.55, 0.1, -0.55, 0.1);
  s.bezierCurveTo(-0.55, -0.1, -0.35, -0.32, 0, -0.5);
  s.bezierCurveTo(0.35, -0.32, 0.55, -0.1, 0.55, 0.1);
  s.bezierCurveTo(0.55, 0.1, 0.55, 0.45, 0.25, 0.45);
  s.bezierCurveTo(0.1, 0.45, 0, 0.3, 0, 0.25);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 10 });
  g.center();
  g.scale(size, size, size);
  return g;
}

export function angleLerp(cur, target, k) {
  return cur + Math.atan2(Math.sin(target - cur), Math.cos(target - cur)) * k;
}

export const NPC_NAME_COLOR = '#1f5fd6'; // NPC 이름 = 파란색 (제작자 12/29): 크기가 같아져서 이용자(분홍)와 색으로 구분
export function textSprite(text, sub = '', { scale = 1, color = '#d63384' } = {}) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d');
  const font = '"Jua", "Malgun Gothic", sans-serif';
  ctx.font = `48px ${font}`;
  const w1 = ctx.measureText(text).width;
  ctx.font = `30px ${font}`;
  const w2 = sub ? ctx.measureText(sub).width : 0;
  const w = Math.min(500, Math.max(w1, w2) + 48);
  const h = sub ? 120 : 76;
  const x = (512 - w) / 2;
  const y = 160 - h - 4;
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.strokeStyle = '#ff7fbf';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 36);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.font = `48px ${font}`;
  ctx.fillText(text, 256, y + (sub ? 40 : h / 2 + 2));
  if (sub) {
    ctx.fillStyle = '#9a6b8a';
    ctx.font = `30px ${font}`;
    ctx.fillText(sub, 256, y + 88);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  sp.scale.set(2.3 * scale, 0.72 * scale, 1);
  sp.renderOrder = 10;
  return sp;
}

export function signTexture(text, bg, fg) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = fg;
  ctx.font = '72px "Jua", "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
