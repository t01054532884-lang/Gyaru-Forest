// 🎎 3D 방·마을 안의 2D 작은 캐릭터 = 늘 카메라를 보는 판(빌보드) (기획 15번 2장)
// - 256×256 6장(앞·뒤 × 서기·왼발·오른발), 왼쪽·오른쪽은 앞 그림 좌우 뒤집기
// - 걸을 때 몸 전체 통통(코드), 서 있을 땐 살짝 숨쉬기
// - avatar.js 가 ?char=2d 일 때만 부름. 3D 캐릭터 코드는 그대로
import * as THREE from 'three';
import { renderSmallSet, SMALL } from './paperdoll.js';

let cam = null;
export const setDollCamera = (c) => (cam = c);

const SIZE = 1.75; // 월드 크기 (아바타 그룹 배율 전) — 3D 캐릭터 키와 비슷하게

export function buildDoll3D(g, outfit) {
  const body = g.userData.body;
  body.traverse((o) => {
    if (o.isMesh) o.geometry.dispose();
    if (o.isSprite) o.material.map?.dispose();
  });
  body.clear();
  let d = g.userData.doll;
  if (!d) {
    const mat = new THREE.SpriteMaterial({ transparent: true, alphaTest: 0.35, depthWrite: true });
    const sprite = new THREE.Sprite(mat);
    sprite.center.set(0.5, (SMALL.h - SMALL.foot[1]) / SMALL.h); // 발 기준점이 원점
    sprite.scale.set(SIZE, SIZE, 1);
    d = g.userData.doll = { sprite, tex: {}, frame: 'front:stand', phase: 0 };
  }
  body.add(d.sprite);
  d.sprite.visible = false;
  const key = JSON.stringify(outfit);
  d.key = key;
  // 6장 그리기 (비동기) → 텍스처
  renderSmallSet(outfit).then((set) => {
    if (d.key !== key) return; // 그사이 옷이 또 바뀜
    for (const t of Object.values(d.tex)) t.dispose();
    d.tex = {};
    for (const [k, c] of Object.entries(set)) {
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.magFilter = THREE.LinearFilter;
      d.tex[k] = t;
    }
    d.frame = '';
    d.sprite.visible = true;
    setFrame(d, 'front:stand');
  });
  // 3D 전용 부품 자리는 비워 둠 (팔·다리 애니메이션 없음)
  g.userData.legs = null;
  g.userData.arms = null;
  g.userData.hand = null;
}

function setFrame(d, k) {
  if (d.frame === k || !d.tex[k]) return;
  d.frame = k;
  d.sprite.material.map = d.tex[k];
  d.sprite.material.needsUpdate = true;
}

// 매 프레임: 앞/뒤(카메라 쪽을 보나) · 좌우 뒤집기 · 걷기 장 넘기기 · 통통
export function animateDoll(g, t, moving, dt) {
  const d = g.userData.doll;
  if (!d?.sprite.visible) return;
  let dir = 'front', flip = false;
  if (cam) {
    const wp = new THREE.Vector3();
    g.getWorldPosition(wp);
    const cx = cam.position.x - wp.x, cz = cam.position.z - wp.z;
    const fx = Math.sin(g.rotation.y), fz = Math.cos(g.rotation.y);
    // 옆으로 볼 때(앞·뒤 경계) 그림이 앞뒤로 깜빡이지 않게 조금 여유 — 지난 방향 유지 (머리·몸·옷이 한 장이라 같이 돎)
    const dot = (fx * cx + fz * cz) / (Math.hypot(cx, cz) || 1);
    dir = Math.abs(dot) < 0.12 && d.dir ? d.dir : dot >= 0 ? 'front' : 'back';
    d.dir = dir;
    // 화면에서 오른쪽을 보고 있으면 뒤집기 (앞 그림 기준 왼쪽을 보는 그림이라고 가정)
    const cross = fx * cz - fz * cx;
    flip = Math.abs(cross) < 0.05 && d.flip != null ? d.flip : dir === 'front' ? cross < 0 : cross > 0;
    d.flip = flip;
  }
  let frame = 'stand';
  if (moving) {
    d.phase += dt;
    frame = Math.floor(d.phase / 0.16) % 2 ? 'walkL' : 'walkR';
    d.sprite.position.y = Math.abs(Math.sin(t * 11)) * 0.06; // 통통
  } else {
    d.phase = 0;
    d.sprite.position.y = Math.sin(t * 2.2) * 0.01;
  }
  setFrame(d, `${dir}:${frame}`);
  d.sprite.scale.x = (flip ? -1 : 1) * SIZE;
}
