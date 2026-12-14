// 💙 앱인토스 '토스로 로그인' (2팀 12/14) — 토스판(vite --mode toss)은 다른 소셜 로그인이 안 돼서 이걸로 계정을 지켜요
// 흐름: 화면 TossAuth.login() → { authorizationCode, referrer } → POST /auth/toss
//   ① 토스 generate-token (mTLS 인증서, env.TOSS_MTLS) → accessToken
//   ② 토스 login-me → userKey (개인정보 동의 항목 없이 userKey 만 씀 — 이름·이메일 등 '사용 안 함')
//   ③ Supabase 표 toss_accounts(user_key → user_id, schema-49) 로 계정 찾기
//      · 처음 보는 userKey + 지금 로그인(게스트) 있음 → 그 계정에 연결 (하던 기록 그대로)
//      · 처음 보는 userKey + 로그인 없음 → 새 계정 만들기
//      · 이미 연결된 userKey → 그 계정으로 로그인 (지금 다른 계정이면 linked_other → 화면이 물어보고 switch:true 로 다시)
//   ④ 그 계정의 Supabase 세션을 만들어 돌려줌 (관리자 키로 magiclink 토큰 → /auth/v1/verify). 이메일은 실제로 안 보냄
// 비밀 값(저장소에 안 씀): SUPABASE_SERVICE_ROLE_KEY · TOSS_UNLINK_BASIC (wrangler secret put) · mTLS 인증서는 wrangler mtls-certificate upload
// 연결 끊기 콜백: GET|POST /auth/toss/unlink (토스 콘솔에 등록, Basic 인증) — 계정·기록은 지우지 않고 표시만

const TOSS_API = 'https://apps-in-toss-api.toss.im/api-partner/v1/apps-in-toss';
const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' } });

// 계정 이메일 칸에 넣는 가짜 주소 (메일은 안 감 — 세션 만들 때만 씀). .invalid 는 실제로 없는 주소용 도메인
export const tossEmail = (key) => `toss-${key}@toss-login.invalid`;

async function toss(env, method, path, { body, bearer } = {}) {
  const r = await env.TOSS_MTLS.fetch(TOSS_API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return r.json().catch(() => ({}));
}

const admin = (env) => ({ apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json' });
async function sb(env, method, path, body, extra = {}) {
  const r = await fetch(env.SUPABASE_URL + path, { method, headers: { ...admin(env), ...extra }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const j = await r.json().catch(() => null);
  return { ok: r.ok, status: r.status, j };
}

// 지금 화면의 로그인(있으면) — 사용자 토큰으로 물어봄
async function currentUser(env, token) {
  if (!token) return null;
  const r = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, { headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` } });
  return r.ok ? r.json() : null;
}

async function mapping(env, key) {
  const r = await sb(env, 'GET', `/rest/v1/toss_accounts?user_key=eq.${key}&select=user_id`);
  return r.ok && r.j?.[0] ? r.j[0].user_id : null;
}

export async function tossLogin(req, env) {
  if (!env.TOSS_MTLS || !env.SUPABASE_SERVICE_ROLE_KEY) return json({ error: 'not_ready' }, 503);
  let b;
  try { b = await req.json(); } catch { return json({ error: 'bad' }, 400); }
  const code = String(b?.authorizationCode || '');
  const referrer = String(b?.referrer || 'DEFAULT');
  if (!code || code.length > 1000 || !['DEFAULT', 'SANDBOX'].includes(referrer)) return json({ error: 'bad' }, 400);

  // ①② 토스: 코드 → accessToken → userKey (코드는 10분·한 번만)
  const t = await toss(env, 'POST', '/user/oauth2/generate-token', { body: { authorizationCode: code, referrer } });
  const at = t?.success?.accessToken;
  if (!at) return json({ error: 'toss_code' }, 400);
  const me = await toss(env, 'GET', '/user/oauth2/login-me', { bearer: at });
  const key = me?.success?.userKey;
  if (key == null || !/^\d{1,20}$/.test(String(key))) return json({ error: 'toss_me' }, 502);

  // ③ 계정 찾기
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const cur = await currentUser(env, token);
  let uid = await mapping(env, key);
  let created = false;
  if (uid) {
    if (cur && cur.id !== uid && !b.switch) return json({ error: 'linked_other' }, 409);
  } else {
    if (cur) uid = cur.id;
    else {
      const u = await sb(env, 'POST', '/auth/v1/admin/users', { email: tossEmail(key), email_confirm: true, app_metadata: { toss: true } });
      if (!u.ok || !u.j?.id) return json({ error: 'create' }, 500);
      uid = u.j.id;
      created = true;
    }
    const ins = await sb(env, 'POST', '/rest/v1/toss_accounts', { user_key: Number(key), user_id: uid }, { Prefer: 'return=minimal' });
    if (!ins.ok) {
      // 동시에 두 번 눌렀거나(같은 userKey), 이 계정에 이미 다른 토스가 연결됨(user_id 겹침)
      const again = await mapping(env, key);
      if (!again) return json({ error: 'other_toss' }, 409);
      uid = again;
    }
  }
  await sb(env, 'PATCH', `/rest/v1/toss_accounts?user_key=eq.${key}`, { last_login_at: new Date().toISOString(), unlinked_at: null, unlink_reason: null }, { Prefer: 'return=minimal' });

  // 계정에 이메일이 없으면(게스트) 가짜 주소를 넣고 '토스 연결' 표시 — 이미 이메일(카카오 등)이 있으면 그대로 씀
  const u = await sb(env, 'GET', `/auth/v1/admin/users/${uid}`);
  if (!u.ok) return json({ error: 'user' }, 500);
  const email = u.j.email || tossEmail(key);
  const upd = await sb(env, 'PUT', `/auth/v1/admin/users/${uid}`, {
    ...(u.j.email ? {} : { email, email_confirm: true }),
    app_metadata: { ...(u.j.app_metadata || {}), toss: true },
  });
  if (!upd.ok) return json({ error: 'user' }, 500);

  // 지금 계정에 연결만 했으면 세션은 그대로 씀
  if (cur && cur.id === uid) return json({ ok: true, linked: true });

  // ④ 그 계정 세션 만들기 (메일 안 보냄)
  const gl = await sb(env, 'POST', '/auth/v1/admin/generate_link', { type: 'magiclink', email });
  const hashed = gl.j?.hashed_token || gl.j?.properties?.hashed_token;
  if (!hashed) return json({ error: 'session' }, 500);
  const v = await fetch(`${env.SUPABASE_URL}/auth/v1/verify`, {
    method: 'POST',
    headers: { apikey: env.SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'magiclink', token_hash: hashed }),
  });
  const s = await v.json().catch(() => null);
  if (!v.ok || !s?.access_token) return json({ error: 'session' }, 500);
  return json({ ok: true, created, session: { access_token: s.access_token, refresh_token: s.refresh_token, expires_in: s.expires_in, expires_at: s.expires_at, user: { id: s.user?.id || uid } } });
}

// 연결 끊기 콜백 (토스 → 우리 서버). referrer: UNLINK(앱에서 연결 끊음) · WITHDRAWAL_TERMS(약관 철회) · WITHDRAWAL_TOSS(토스 탈퇴)
// 게임 계정·기록은 지우지 않음. 표에 끊긴 시각·이유만 남기고, 토스 탈퇴면 연결 줄을 지움 (그 userKey 는 다시 안 옴)
export async function tossUnlink(req, env) {
  if (!env.TOSS_UNLINK_BASIC || !env.SUPABASE_SERVICE_ROLE_KEY) return json({ error: 'not_ready' }, 503);
  const got = (req.headers.get('Authorization') || '').replace(/^Basic\s+/i, '').trim();
  let dec = '';
  try { dec = atob(got); } catch {}
  if (!got || (got !== env.TOSS_UNLINK_BASIC && dec !== env.TOSS_UNLINK_BASIC)) return json({ error: 'auth' }, 401);
  let p = {};
  if (req.method === 'GET') {
    const q = new URL(req.url).searchParams;
    p = { userKey: q.get('userKey'), referrer: q.get('referrer') };
  } else {
    try { p = await req.json(); } catch { return json({ error: 'bad' }, 400); }
  }
  const key = String(p?.userKey ?? '');
  const why = String(p?.referrer || 'UNLINK');
  if (!/^\d{1,20}$/.test(key) || !['UNLINK', 'WITHDRAWAL_TERMS', 'WITHDRAWAL_TOSS'].includes(why)) return json({ error: 'bad' }, 400);
  const r = why === 'WITHDRAWAL_TOSS'
    ? await sb(env, 'DELETE', `/rest/v1/toss_accounts?user_key=eq.${key}`, null, { Prefer: 'return=minimal' })
    : await sb(env, 'PATCH', `/rest/v1/toss_accounts?user_key=eq.${key}`, { unlinked_at: new Date().toISOString(), unlink_reason: why }, { Prefer: 'return=minimal' });
  return r.ok ? json({ ok: true }) : json({ error: 'server' }, 500);
}
