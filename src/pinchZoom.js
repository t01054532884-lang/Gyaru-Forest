// 두 손가락 확대·축소 (기획 47번 5-1 · 1팀 12/18) — 마을(3D 카메라) · 내 방(room2d 캔버스) · 가든(garden2d 캔버스)
// el 에 손가락(touch 포인터)이 두 개 닿으면 onStart() → 움직일 때마다 onScale(비율, 가운데 x, 가운데 y) → 떼면 onEnd()
// 비율 = 지금 두 손가락 거리 / 처음 거리 (벌리면 1보다 큼 = 가까이)
// busy() = 지금 두 손가락 중 · moved() = 이번 손짓에 확대·축소가 있었음 (손가락을 다 뗄 때까지) → 탭·걷기 막는 데 씀
export function pinchZoom(el, { onStart, onScale, onEnd } = {}) {
  const pts = new Map();
  let d0 = 0, pinching = false, used = false;
  const dist = () => {
    const [a, b] = [...pts.values()];
    return Math.hypot(a.x - b.x, a.y - b.y) || 1;
  };
  const mid = () => {
    const [a, b] = [...pts.values()];
    return [(a.x + b.x) / 2, (a.y + b.y) / 2];
  };
  const down = (e) => {
    if (e.pointerType !== 'touch') return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) {
      d0 = dist();
      pinching = used = true;
      onStart?.(...mid());
    }
  };
  const move = (e) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX;
    p.y = e.clientY;
    if (pinching && pts.size >= 2) onScale?.(dist() / d0, ...mid());
  };
  const up = (e) => {
    if (!pts.delete(e.pointerId)) return;
    if (pinching && pts.size < 2) {
      pinching = false;
      onEnd?.();
    }
    if (!pts.size) setTimeout(() => (used = false), 0); // 마지막 손가락의 pointerup(탭) 처리가 끝난 뒤 풀기
  };
  // capture 단계: 다른 pointerdown 처리(걷기·탭)보다 먼저 손가락 수를 셈
  el.addEventListener('pointerdown', down, true);
  addEventListener('pointermove', move, true);
  addEventListener('pointerup', up, true);
  addEventListener('pointercancel', up, true);
  return { busy: () => pinching || pts.size > 1, moved: () => used };
}

// 캔버스를 CSS 로 키우는 확대 (내 방 · 가든): 1~max 배, 처음 벌린 손가락 가운데를 중심으로
export function cssPinch(el, { max = 2.2, enabled = () => true } = {}) {
  const st = { z: 1, ox: 0, oy: 0 };
  let z0 = 1;
  const apply = () => {
    el.style.transformOrigin = `${st.ox}px ${st.oy}px`;
    el.style.transform = st.z > 1.001 ? `scale(${st.z})` : '';
  };
  const pz = pinchZoom(el, {
    onStart(x, y) {
      if (!enabled()) return;
      z0 = st.z;
      if (z0 <= 1.001) {
        // 처음 확대: 손가락 가운데를 중심으로 (확대 안 된 상태라 화면 좌표 = 요소 안 좌표)
        const r = el.getBoundingClientRect();
        st.ox = x - r.left;
        st.oy = y - r.top;
      }
    },
    onScale(k) {
      if (!enabled()) return;
      st.z = Math.min(max, Math.max(1, z0 * k));
      apply();
    },
  });
  return {
    ...pz,
    state: st,
    reset() {
      st.z = 1;
      apply();
    },
  };
}
