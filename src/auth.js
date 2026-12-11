// 서버 계정 (Supabase). 지금은 테스트용 게스트 로그인, 나중에 카카오 로그인으로 바꾼다.
// anon(public) 키는 원래 공개용 키라 코드에 들어가도 된다. 실제 보호는 서버 RLS·권한이 한다.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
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

// 내 계정 정보: { guest, providers: ['kakao', 'apple'] }
export async function myAccount() {
  const s = await getSession();
  if (!s) return null;
  const r = await fetch(`${SB_URL}/auth/v1/user`, { headers: auth(s) });
  if (!r.ok) return null;
  const u = await r.json();
  const providers = (u.identities || []).map((i) => i.provider).filter((p) => p !== 'anonymous');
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
