// 🏘️ 마을은 '친구 + 친구의 친구'만 (제작자 12/6, schema-22 village_circle) — 광장 서버가 쓰는 순수 함수 (test-village.mjs 로 시험)
// circle = { [uid]: via } — via '' = 내 친구, 'OO' = OO가 이어 주는 친구의 친구
export const VILLAGE_MAP = 'plaza';
export const VILLAGE_ROOM = 'plaza:1'; // 마을은 채널 나누기 대신 한 방 (보이는 사람은 circle 로 거름)
export const VILLAGE_CAP = 200;
export const CIRCLE_TTL_MS = 5 * 60 * 1000; // 5분마다 새로 받음 (새 친구 반영)
const CIRCLE_MAX = 5000;

// village_circle() 결과 [{uid, via}] → circle
export function toCircle(rows) {
  const m = Object.create(null);
  if (!Array.isArray(rows)) return m;
  for (const x of rows.slice(0, CIRCLE_MAX)) {
    if (!x || typeof x.uid !== 'string' || x.uid.length > 64) continue;
    m[x.uid] = typeof x.via === 'string' ? x.via.slice(0, 20) : '';
  }
  return m;
}

// a 와 b 가 서로 보이나 (양쪽 circle 에 서로 있어야 — 한쪽만 오래된 목록이어도 새지 않게)
export function canSee(circleA, a, circleB, b) {
  return !!circleA && !!circleB && a !== b && b in circleA && a in circleB;
}

// viewer 가 other 를 볼 때 이름표 위 줄 재료: null = 내 친구, 'OO' = OO의 친구
export function viaOf(circleViewer, other) {
  const v = circleViewer?.[other];
  return v ? v : null;
}

// circle 이 바뀌었을 때 a 기준으로 새로 보이게 된 / 안 보이게 된 사람 (다른 사람 circle 은 그대로)
export function circleDiff(oldA, newA, a, others) {
  const shown = [], hidden = [];
  for (const { uid, circle } of others) {
    const before = canSee(oldA, a, circle, uid);
    const after = canSee(newA, a, circle, uid);
    if (!before && after) shown.push(uid);
    else if (before && !after) hidden.push(uid);
  }
  return { shown, hidden };
}
