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
  phone: true, // 📱 갸루 폰 + 하단 바 4칸 (🏠·🏘️·➕·📱, 기획 19번 1장) — 개발 2팀
  dm: true, // 💬 DM 앱 (단짝 1:1, 기획 19번) — 제작자 결정으로 1차. ⚠️ 예전엔 옛 귓속말 탭 키였음 → oldWhisper
  dm_photo: true, // 📷 DM 내 폰 사진 (400KB·EXIF 제거·안내 카드)
  groupChat: true, // 👭 모임 + 모임 단체방
  oldWhisper: false, // 옛 채팅창 '💌 귓속말' 탭 (DM으로 대체, 코드는 남김)
  storyComments: false, // 스토리 댓글
  photoUpload: false, // 실제 사진 올리기 — 2차
  externalLinks: false, // 외부 링크
  kakaoInvite: false, // 카톡 초대
  kakaoLogin: false, // 카카오 로그인 — Supabase에 카카오 키를 넣은 뒤 관리자팀이 서버 스위치로 켬
  tossLogin: false, // 💙 토스 로그인 — 앱인토스 판만 (Worker /auth/toss, schema-49). 점검: ?ff=tossLogin:1 (웹에선 버튼만 보임)
  appleLogin: false, // Apple 로그인 — App Store 출시 필수(4.8), Apple 개발자 키를 넣은 뒤 켬
  friendInvite: true, // 💌 친구 초대 링크 공유 (schema-20)
  tossNoDm: false, // 📵 토스 판 친구에게 DM·모임 초대 막기 (schema-28) — 12/8 토스도 DM 켜면서 끔 (서버 막기는 schema-30에서 풂)
  centerNpc: false, // 기획 47번 광장 갸루 상점 부스·벨라 + 출석 게시판·하나 (2팀 centerNpc.js) — 시트 확인 뒤 관리자팀이 켬
  storyShare: true, // 📸 방 사진 → 스토리로 공유 (스토리 서버 schema-18, 룸 스토리는 1차)
  noticeComments: false, // 📢 운영 소식 댓글 (기획 50 6장, 1팀 feedUI.js · schema-68) — 거르기·신고·차단·연락처를 갖춘 뒤 판마다 서버 설정 표에서 켬. 1.0.3 심사 중 iOS엔 켜지 않음
};
const FLAVORS = {
  web: {},
  ios: {},
  android: {},
  toss: { dm_photo: false, tossLogin: true }, // 앱인토스: 12/8 제작자 결정 — 앱인토스도 만 19세 이상이라 DM·방 채팅·모임 켬. 📷 DM 폰 사진(dm_photo)은 앨범 권한(photos:read)·토스 앨범 고르기(tossPhoto.js)까지 준비됨 — 토스 QR로 권한 화면 확인 뒤 서버 설정 표에서 켬
};
// 🔒 판마다 서버 설정 표로도 못 켜는 것 (앱에서 아직 안 되는 것 — 되면 여기서 지움)
//  · 카카오 로그인: 앱에서는 로그인 뒤 앱으로 돌아오는 길(딥링크)을 아직 안 만듦 → 앱은 게스트(+나중에 Apple/토스 로그인)
//  · 앱인토스: 로그인은 토스 로그인만 허용 · 외부 링크·다른 앱 설치 유도 금지 → 친구 초대는 토스 링크(intoss://)로만 (src/tossShare.js)
const LOCK = {
  web: {},
  ios: { kakaoInvite: false, tossLogin: false }, // 카카오·Apple 로그인: 앱 안 브라우저 → com.gyaruvillage.app://auth 로 돌아옴 (auth.js)
  android: { kakaoLogin: false, kakaoInvite: false, tossLogin: false },
  toss: { kakaoLogin: false, appleLogin: false, kakaoInvite: false, externalLinks: false, noticeComments: false }, // 운영 소식 댓글: 토스 채팅 정책에 드는지 확인 전까지 읽기만 (기획 50 6장)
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
const lock = LOCK[flavor] || {};
export const FEATURES = { ...BASE, ...(FLAVORS[flavor] || {}), ...fromEnv, ...fromUrl, ...lock };
export const FLAVOR = flavor;
const listeners = new Set();
export const onFeatures = (fn) => (listeners.add(fn), () => listeners.delete(fn));
export function applyServerFeatures(obj) {
  if (!obj || typeof obj !== 'object') return;
  for (const [k, v] of Object.entries(obj)) if (k in BASE && !(k in fromUrl) && !(k in lock)) FEATURES[k] = !!v;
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
