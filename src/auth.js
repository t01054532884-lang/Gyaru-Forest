// 서버 계정 (Supabase). 지금은 테스트용 게스트 로그인, 나중에 카카오 로그인으로 바꾼다.
// anon(public) 키는 원래 공개용 키라 코드에 들어가도 된다. 실제 보호는 서버 RLS·권한이 한다.
import { SUPABASE_URL, SUPABASE_ANON_KEY, PLAZA_SERVER } from './config.js';
import { Capacitor } from '@capacitor/core';
export const SB_URL = SUPABASE_URL;
export const SB_KEY = SUPABASE_ANON_KEY;
export const ONLINE = !!SB_KEY;

const LS = 'garu-auth-v1';
const base = () => ({ apikey: SB_KEY, 'Content-Type': 'application/json' });

function store(s) {
  if (s) localStorage.setItem(LS, JSON.stringify(s));
  else localStorage.removeItem(LS);
  return s;
}

function toSession(r) {
  return {
    access_token: r.access_token,
    refresh_token: r.refresh_token,
    expires_at: r.expires_at || Math.floor(Date.now() / 1000) + (r.expires_in || 3600),
    uid: r.user?.id,
  };
}

// 저장된 로그인 꺼내기 (만료 가까우면 새로 받기)
export async function getSession() {
  let s;
  try {
    s = JSON.parse(localStorage.getItem(LS));
  } catch {
    s = null;
  }
  if (!s) return null;
  if (s.expires_at - 60 > Date.now() / 1000) return s;
  const r = await fetch(`${SB_URL}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST',
    headers: base(),
    body: JSON.stringify({ refresh_token: s.refresh_token }),
  });
  if (!r.ok) return store(null);
  return store(toSession(await r.json()));
}

// 게스트로 가입 (Supabase 익명 로그인)
export async function signInGuest() {
  const r = await fetch(`${SB_URL}/auth/v1/signup`, { method: 'POST', headers: base(), body: JSON.stringify({ data: {} }) });
  if (!r.ok) throw new Error('서버 로그인에 실패했어요. 잠시 뒤 다시 해 주세요');
  return store(toSession(await r.json()));
}

const auth = (s) => ({ ...base(), Authorization: `Bearer ${s.access_token}` });

// ── 카카오·Apple 로그인 (관리자팀) ── Supabase OAuth, 돌아오면 주소 #access_token=… 을 읽어 저장
// 게스트 계정에 붙이기(linkProvider) = 하던 것 그대로 계정 지키기 · 로그인(signInProvider) = 다른 기기의 계정 불러오기
// 켜기: 기능 스위치 kakaoLogin / appleLogin (Supabase에 제공자 키를 넣은 뒤 관리자팀이 켬)
// iOS 앱: 로그인 창은 앱 안 브라우저(SFSafariViewController)로 열고, 끝나면 앱 주소(APP_SCHEME://auth)로 돌아옴
const NATIVE = Capacitor.isNativePlatform();
const APP_SCHEME = 'com.gyaruvillage.app';
const back = () => (NATIVE ? `${APP_SCHEME}://auth` : `${location.origin}${location.pathname}`);
async function openAuth(url) {
  if (!NATIVE) return void (location.href = url);
  const { Browser } = await import('@capacitor/browser');
  await Browser.open({ url, presentationStyle: 'popover' });
}
// 앱으로 돌아오면: 받은 #access_token=… / ?error=… 를 앱 화면 주소에 옮겨 붙이고 다시 열기 → 아래 AUTH_NOTICE 가 처리
if (NATIVE)
  import('@capacitor/app').then(({ App }) =>
    App.addListener('appUrlOpen', async ({ url }) => {
      if (!url || !url.startsWith(`${APP_SCHEME}://auth`)) return;
      const u = new URL(url.replace(`${APP_SCHEME}://auth`, 'https://x/'));
      try {
        (await import('@capacitor/browser')).Browser.close();
      } catch {}
      location.replace(`${location.origin}${location.pathname}${u.search}${u.hash}`);
      if (!u.search) location.reload();
    }),
  );
const PEND = 'garu-auth-pending';
export const AUTH_NOTICE = (() => {
  if (typeof location === 'undefined') return null;
  // 성공은 #access_token=…, 실패는 #error=… 또는 ?error=… 로 돌아옴
  const q = new URLSearchParams(location.search);
  const h = new URLSearchParams(location.hash.slice(1));
  if (!h.get('access_token') && !h.get('error') && !q.get('error')) return null;
  if (!h.get('error') && q.get('error')) for (const k of ['error', 'error_code', 'error_description']) if (q.get(k)) h.set(k, q.get(k));
  const provider = sessionStorage.getItem(PEND);
  sessionStorage.removeItem(PEND);
  const clear = () => {
    for (const k of ['error', 'error_code', 'error_description']) q.delete(k);
    history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : ''));
  };
  if (h.get('access_token')) {
    store({ access_token: h.get('access_token'), refresh_token: h.get('refresh_token'), expires_at: Number(h.get('expires_at')) || Math.floor(Date.now() / 1000) + Number(h.get('expires_in') || 3600), uid: null });
    clear();
    return { ok: true, provider };
  }
  if (h.get('error') || h.get('error_description')) {
    const d = h.get('error_description') || h.get('error');
    clear();
    return { ok: false, provider, linked: /already linked|already exists|identity.*exists/i.test(d), message: d };
  }
  return null;
})();
// 저장된 토큰에 uid가 없으면(돌아온 직후) 토큰에서 꺼냄
function uidOf(token) {
  try {
    return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub;
  } catch {
    return null;
  }
}
if (AUTH_NOTICE?.ok) {
  const s = JSON.parse(localStorage.getItem(LS));
  s.uid = uidOf(s.access_token);
  store(s);
}

export function signInProvider(provider) {
  sessionStorage.setItem(PEND, provider);
  return openAuth(`${SB_URL}/auth/v1/authorize?provider=${provider}&redirect_to=${encodeURIComponent(back())}`);
}

export async function linkProvider(provider) {
  const s = await getSession();
  if (!s) return signInProvider(provider);
  const r = await fetch(`${SB_URL}/auth/v1/user/identities/authorize?provider=${provider}&redirect_to=${encodeURIComponent(back())}&skip_http_redirect=true`, { headers: auth(s) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.url) throw new Error(j.msg || j.error_description || '연결을 시작하지 못했어요');
  sessionStorage.setItem(PEND, provider);
  return openAuth(j.url);
}

// ── 💙 토스로 로그인 (앱인토스 판, 2팀 12/14) ── 토스 앱 안에서만 됨
// TossAuth.login() → { authorizationCode, referrer } → Worker /auth/toss 가 토스에 userKey 를 물어 계정을 찾거나 만들어 줌
//  · 지금 게스트면 그 계정에 연결(기록 그대로) → { linked: true }
//  · 다른 기기에서 이미 연결한 계정이면 → { linkedOther: true } (화면이 물어보고 switchAccount: true 로 다시. 코드는 한 번만 써서 다시 받아요)
//  · 그 계정 세션을 받으면 저장 → { session: true } (화면은 새로고침)
//  · 사용자가 닫으면 → { cancel: true }
export async function signInToss({ switchAccount = false } = {}) {
  const sdk = await import('@apps-in-toss/web-framework');
  const login = sdk.TossAuth?.login || sdk.appLogin;
  let r;
  try {
    r = await login();
  } catch (e) {
    const c = String(e?.code || e?.message || '');
    if (/NOT_COMPLETED|CANCEL|CODE_NOT_EXIST/i.test(c)) return { cancel: true };
    throw new Error(/NETWORK/i.test(c) ? '인터넷 연결을 확인하고 다시 해 주세요' : '토스 로그인을 하지 못했어요. 잠시 뒤 다시 해 주세요');
  }
  if (!r?.authorizationCode) return { cancel: true };
  const s = await getSession().catch(() => null);
  let res, j;
  try {
    res = await fetch(`${PLAZA_SERVER}/auth/toss`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(s ? { Authorization: `Bearer ${s.access_token}` } : {}) },
      body: JSON.stringify({ authorizationCode: r.authorizationCode, referrer: r.referrer, switch: switchAccount }),
    });
    j = await res.json().catch(() => ({}));
  } catch {
    throw new Error('서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요');
  }
  if (j.error === 'linked_other') return { linkedOther: true };
  if (j.error === 'other_toss') throw new Error('이 계정에는 이미 다른 토스 계정이 연결돼 있어요');
  if (j.error === 'not_ready') throw new Error('토스 로그인은 곧 열려요 💙');
  if (!res.ok || !j.ok) throw new Error('토스 로그인을 하지 못했어요. 잠시 뒤 다시 해 주세요');
  if (j.session) {
    store(toSession(j.session));
    return { session: true, created: !!j.created };
  }
  return { linked: true };
}

// ── 🍎 Apple 로그인 — iOS 앱 안 기본 Apple 창 (기획 43 안 A, 2팀 12/17) ──
// 네이티브 플러그인(native/apple-login, jsName 'GaruAppleLogin')이 Face ID 창을 띄우고 identityToken 을 줌
// → Supabase /token?grant_type=id_token 로 바로 로그인 (처음이면 새 계정, 이미 Apple 로 쓰던 계정이면 그 계정)
// nonce: Apple 에는 sha256(원래 값), Supabase 에는 원래 값 (토큰 재사용 막기)
// 시작 화면(startLogin.js)에서만 씀 = 기기에 계정이 없을 때. 게스트 계정에 붙이기는 지금처럼 ⚙️ 설정 → linkProvider('apple')
export async function signInAppleNative() {
  if (!NATIVE) return signInProvider('apple'); // 웹·점검용: 예전 방식(Supabase 로그인 창)
  const raw = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const hashed = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw)))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const { registerPlugin } = await import('@capacitor/core');
  const Apple = registerPlugin('GaruAppleLogin');
  let r;
  try {
    r = await Apple.authorize({ nonce: hashed });
  } catch (e) {
    if (/cancel|1001/i.test(String(e?.code || e?.message || ''))) return { cancel: true };
    throw new Error('Apple 로그인을 하지 못했어요. 잠시 뒤 다시 해 주세요');
  }
  if (!r?.identityToken) return { cancel: true };
  const res = await fetch(`${SB_URL}/auth/v1/token?grant_type=id_token`, { method: 'POST', headers: base(), body: JSON.stringify({ provider: 'apple', id_token: r.identityToken, nonce: raw }) });
  if (!res.ok) throw new Error('Apple 로그인을 하지 못했어요. 잠시 뒤 다시 해 주세요');
  store(toSession(await res.json()));
  return { session: true };
}

// 기기에 저장된 계정(토큰)이 있나 — 시작 화면을 건너뛸지 (만료돼도 refresh 로 이어지니 있기만 하면 됨)
export const hasSavedSession = () => {
  try {
    return !!JSON.parse(localStorage.getItem(LS))?.refresh_token;
  } catch {
    return false;
  }
};

// 내 계정 정보: { guest, providers: ['kakao', 'apple', 'toss'] }
export async function myAccount() {
  const s = await getSession();
  if (!s) return null;
  const r = await fetch(`${SB_URL}/auth/v1/user`, { headers: auth(s) });
  if (!r.ok) return null;
  const u = await r.json();
  const providers = (u.identities || []).map((i) => i.provider).filter((p) => p !== 'anonymous' && p !== 'email');
  if (u.app_metadata?.toss && !providers.includes('toss')) providers.push('toss'); // 💙 토스 로그인은 Worker 가 표시 (schema-49)
  return { guest: !!u.is_anonymous && !providers.length, providers };
}

export async function nicknameAvailable(n) {
  const r = await fetch(`${SB_URL}/rest/v1/rpc/nickname_available`, { method: 'POST', headers: base(), body: JSON.stringify({ n }) });
  return r.ok ? r.json() : true;
}

export async function myProfile(s) {
  const r = await fetch(`${SB_URL}/rest/v1/profiles?id=eq.${s.uid}&select=nickname`, { headers: auth(s) });
  if (!r.ok) return null;
  const [p] = await r.json();
  return p || null;
}

// 닉네임 등록. 실패하면 이유 문자열을 돌려준다.
export async function createProfile(s, nickname) {
  const r = await fetch(`${SB_URL}/rest/v1/profiles`, {
    method: 'POST',
    headers: { ...auth(s), Prefer: 'return=minimal' },
    body: JSON.stringify({ id: s.uid, nickname, is_adult_confirmed: true }),
  });
  if (r.ok) return null;
  const e = await r.json().catch(() => ({}));
  if (e.code === '23505') return '이미 있는 닉네임이에요';
  if (e.code === '23514') return '한글·영문·숫자 2~8자만 쓸 수 있어요';
  return e.message || '닉네임 등록에 실패했어요';
}

export function signOut() {
  store(null);
}

// ── 신고·차단 (개발팀 추가, 관리자팀 허락) ── 표에 바로 쓰기. RLS: 본인 것만.
// 신고: reports에 한 줄 (chat_context = 그 맵 최근 채팅 20줄). 성공하면 null, 실패하면 이유
export async function reportUser(s, target, reason, chatContext) {
  const r = await fetch(`${SB_URL}/rest/v1/reports`, {
    method: 'POST',
    headers: { ...auth(s), Prefer: 'return=minimal' },
    body: JSON.stringify({ reporter: s.uid, target, reason, chat_context: chatContext }),
  });
  if (r.ok) return null;
  const e = await r.json().catch(() => ({}));
  return e.message || '신고를 보내지 못했어요';
}

export async function blockUser(s, blocked) {
  const r = await fetch(`${SB_URL}/rest/v1/blocks`, {
    method: 'POST',
    headers: { ...auth(s), Prefer: 'return=minimal,resolution=ignore-duplicates' },
    body: JSON.stringify({ blocker: s.uid, blocked }),
  });
  if (r.ok) return null;
  const e = await r.json().catch(() => ({}));
  return e.message || '차단하지 못했어요';
}

export async function unblockUser(s, blocked) {
  const r = await fetch(`${SB_URL}/rest/v1/blocks?blocker=eq.${s.uid}&blocked=eq.${blocked}`, { method: 'DELETE', headers: auth(s) });
  return r.ok ? null : '차단을 풀지 못했어요';
}

// 내가 차단한 사람 uid 목록 (+ 차단한 날)
export async function myBlocks(s) {
  const r = await fetch(`${SB_URL}/rest/v1/blocks?blocker=eq.${s.uid}&select=blocked,created_at&order=created_at.desc`, { headers: auth(s) });
  return r.ok ? r.json() : [];
}

// ── 친구·설정용 공통 호출 (개발팀 추가) ── docs/server-api.md
// Supabase 함수 호출: POST /rest/v1/rpc/<fn>. 실패하면 Error
export async function rpc(s, fn, body = {}) {
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, { method: 'POST', headers: auth(s), body: JSON.stringify(body) });
  const txt = await r.text();
  const data = txt ? JSON.parse(txt) : null;
  if (!r.ok) throw new Error(data?.message || '서버 요청에 실패했어요');
  return data;
}
// 표 읽기·쓰기: rest(s, 'user_settings?select=*') / rest(s, 'user_settings?user_id=eq.x', {method:'PATCH', body})
export async function rest(s, path, { method = 'GET', body } = {}) {
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, {
    method,
    headers: { ...auth(s), ...(method === 'GET' ? {} : { Prefer: 'return=representation' }) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const txt = await r.text();
  const data = txt ? JSON.parse(txt) : null;
  if (!r.ok) throw new Error(data?.message || '서버 요청에 실패했어요');
  return data;
}
