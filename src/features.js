// 🎚️ 빌드별 기능 스위치 (기획 11번 서버 17 · 18번 Top ⑤ · 17번 '12/6 1차 범위')
// 꺼진 기능은 버튼·창을 숨김. 판(웹·iOS·안드로이드·앱인토스)마다 다르게:
//   1) 빌드 때: VITE_FLAVOR=web|ios|android|toss (기본 web) → 아래 FLAVORS
//   2) 빌드 때 덮어쓰기: VITE_FEATURES='{"roomChat":false}'
//   3) 서버 설정 표(관리자팀): applyServerFeatures({ ... }) 로 덮어씀 (나중에 catalog_meta 'features' 등)
//   4) 점검용 주소: ?ff=roomChat:0,dm:1
const BASE = {
  roomChat: true, // 방 말풍선·방 채팅 (1차: 방 주인 + 주인의 단짝만 말할 수 있음)
  mapChat: false, // 마을(맵) 채팅 — 2차
  globalChat: false, // 전체 확성기 — 2차
  dm: false, // 1:1 귓속말 — 2차
  groupChat: false, // 모임 채팅 — 2차
  storyComments: false, // 스토리 댓글
  photoUpload: false, // 실제 사진 올리기 — 2차
  externalLinks: false, // 외부 링크
  kakaoInvite: false, // 카톡 초대
  storyShare: false, // 📸 방 사진 → 스토리로 공유 (스토리 화면이 생기면 켬)
};
const FLAVORS = {
  web: {},
  ios: {},
  android: {},
  toss: { roomChat: false }, // 앱인토스: 19세 항목 피하기 — 구경·방명록·반응만
};
const env = typeof import.meta !== 'undefined' ? import.meta.env || {} : {};
const flavor = env.VITE_FLAVOR || 'web';
let fromEnv = {};
try {
  fromEnv = env.VITE_FEATURES ? JSON.parse(env.VITE_FEATURES) : {};
} catch {}
const fromUrl = {};
if (typeof location !== 'undefined') {
  const q = new URLSearchParams(location.search).get('ff');
  if (q) for (const kv of q.split(',')) {
    const [k, v] = kv.split(':');
    if (k in BASE) fromUrl[k] = v !== '0' && v !== 'false';
  }
}
export const FEATURES = { ...BASE, ...(FLAVORS[flavor] || {}), ...fromEnv, ...fromUrl };
export const FLAVOR = flavor;
const listeners = new Set();
export const onFeatures = (fn) => (listeners.add(fn), () => listeners.delete(fn));
export function applyServerFeatures(obj) {
  if (!obj || typeof obj !== 'object') return;
  for (const [k, v] of Object.entries(obj)) if (k in BASE && !(k in fromUrl)) FEATURES[k] = !!v;
  for (const fn of listeners) fn(FEATURES);
}
export const on = (k) => !!FEATURES[k];
// 서버 설정 표 읽기: catalog_meta key 'features' = { web:{}, ios:{}, android:{}, toss:{roomChat:false} } (schema-14, 공개 읽기)
export async function loadServerFeatures(url, anonKey) {
  try {
    const r = await fetch(`${url}/rest/v1/catalog_meta?key=eq.features&select=value`, { headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` } });
    if (!r.ok) return;
    const rows = await r.json();
    const all = rows?.[0]?.value;
    if (all && typeof all === 'object') applyServerFeatures(all[flavor] || {});
  } catch {}
}
