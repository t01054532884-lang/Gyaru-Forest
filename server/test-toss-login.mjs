// 💙 토스 로그인 Worker 시험 (가짜 토스 API · 가짜 Supabase) — node server/test-toss-login.mjs
import { tossLogin, tossUnlink, tossEmail } from './src/tossLogin.js';

const check = (name, ok, extra = '') => { console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`); if (!ok) process.exitCode = 1; };

// ── 가짜 토스: code → accessToken → userKey ──
const codes = { c1: 111, c2: 222, c3: 111, c4: 111, c5: 333 };
const used = new Set();
const TOSS_MTLS = {
  async fetch(url, init) {
    const p = new URL(url).pathname;
    if (p.endsWith('/generate-token')) {
      const { authorizationCode: c } = JSON.parse(init.body);
      if (!codes[c] || used.has(c)) return Response.json({ error: 'invalid_grant' }, { status: 400 });
      used.add(c);
      return Response.json({ resultType: 'SUCCESS', success: { accessToken: 'at-' + c, refreshToken: 'r', expiresIn: 3599 } });
    }
    if (p.endsWith('/login-me')) {
      const c = init.headers.Authorization.replace('Bearer at-', '');
      return Response.json({ resultType: 'SUCCESS', success: { userKey: codes[c], scope: 'user_key', agreedTerms: [] } });
    }
    return Response.json({}, { status: 404 });
  },
};

// ── 가짜 Supabase ──
const users = new Map(); // id → { id, email, is_anonymous, app_metadata }
const tokens = new Map(); // access token → id
const links = new Map(); // user_key → row
const magic = new Map();
let n = 0;
const newUser = (o) => { const id = `00000000-0000-0000-0000-${String(++n).padStart(12, '0')}`; users.set(id, { id, email: null, is_anonymous: false, app_metadata: {}, ...o }); return id; };
const guest = newUser({ is_anonymous: true }); tokens.set('tok-guest', guest);
const guest2 = newUser({ is_anonymous: true }); tokens.set('tok-guest2', guest2);
const SB = 'https://sb.test';
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(url); const p = u.pathname; const m = init.method || 'GET';
  const body = init.body ? JSON.parse(init.body) : null;
  const admin = init.headers?.Authorization === 'Bearer SERVICE';
  if (p === '/auth/v1/user') { const id = tokens.get(init.headers.Authorization.replace('Bearer ', '')); return id ? Response.json(users.get(id)) : Response.json({}, { status: 401 }); }
  if (!admin && p !== '/auth/v1/verify') return Response.json({ msg: 'no' }, { status: 401 });
  if (p === '/rest/v1/toss_accounts') {
    const k = (u.searchParams.get('user_key') || '').replace('eq.', '');
    if (m === 'GET') return Response.json(links.has(k) ? [{ user_id: links.get(k).user_id }] : []);
    if (m === 'POST') {
      const k2 = String(body.user_key);
      if (links.has(k2) || [...links.values()].some((r) => r.user_id === body.user_id)) return Response.json({ code: '23505' }, { status: 409 });
      links.set(k2, { ...body }); return new Response(null, { status: 201 });
    }
    if (m === 'PATCH') { if (links.has(k)) Object.assign(links.get(k), body); return new Response(null, { status: 204 }); }
    if (m === 'DELETE') { links.delete(k); return new Response(null, { status: 204 }); }
  }
  if (p === '/auth/v1/admin/users' && m === 'POST') return Response.json(users.get(newUser({ email: body.email, app_metadata: body.app_metadata })));
  const um = p.match(/^\/auth\/v1\/admin\/users\/(.+)$/);
  if (um) {
    const x = users.get(um[1]); if (!x) return Response.json({}, { status: 404 });
    if (m === 'PUT') { if (body.email) { x.email = body.email; x.is_anonymous = false; } if (body.app_metadata) x.app_metadata = body.app_metadata; }
    return Response.json(x);
  }
  if (p === '/auth/v1/admin/generate_link') { const id = [...users.values()].find((x) => x.email === body.email)?.id; const h = 'h' + Math.random(); magic.set(h, id); return Response.json({ hashed_token: h }); }
  if (p === '/auth/v1/verify') { const id = magic.get(body.token_hash); magic.delete(body.token_hash); return id ? Response.json({ access_token: 'acc-' + id, refresh_token: 'ref', expires_in: 3600, user: { id } }) : Response.json({}, { status: 400 }); }
  return Response.json({ path: p }, { status: 404 });
};

const env = { SUPABASE_URL: SB, SUPABASE_ANON_KEY: 'ANON', SUPABASE_SERVICE_ROLE_KEY: 'SERVICE', TOSS_MTLS, TOSS_UNLINK_BASIC: 'garu:secret' };
const call = async (b, token) => {
  const r = await tossLogin(new Request('https://w/auth/toss', { method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {}, body: JSON.stringify(b) }), env);
  return { status: r.status, ...(await r.json()) };
};

// 1. 게스트가 토스 연결 → 같은 계정, 세션 그대로, 가짜 이메일·toss 표시
let r = await call({ authorizationCode: 'c1', referrer: 'DEFAULT' }, 'tok-guest');
check('게스트 → 연결 (세션 그대로)', r.ok && r.linked && !r.session, JSON.stringify(r));
check('연결표 111 → 게스트', links.get('111')?.user_id === guest);
check('계정에 가짜 이메일 · toss 표시', users.get(guest).email === tossEmail(111) && users.get(guest).app_metadata.toss === true);

// 2. 같은 코드 다시 → 토스가 거절
r = await call({ authorizationCode: 'c1', referrer: 'DEFAULT' }, 'tok-guest');
check('쓴 코드 다시 → toss_code', r.status === 400 && r.error === 'toss_code');

// 3. 새 기기(로그인 없음)에서 같은 토스 → 그 계정 세션
r = await call({ authorizationCode: 'c3', referrer: 'DEFAULT' });
check('새 기기 → 원래 계정 세션', r.ok && r.session?.user.id === guest && !r.created, JSON.stringify(r).slice(0, 90));

// 4. 다른 게스트 기기에서 같은 토스 → linked_other, switch 면 원래 계정
r = await call({ authorizationCode: 'c4', referrer: 'DEFAULT' }, 'tok-guest2');
check('다른 게스트 → linked_other (409)', r.status === 409 && r.error === 'linked_other');
codes.c4b = 111;
r = await call({ authorizationCode: 'c4b', referrer: 'DEFAULT', switch: true }, 'tok-guest2');
check('switch → 원래 계정 세션', r.ok && r.session?.user.id === guest);

// 5. 처음 보는 토스 + 로그인 없음 → 새 계정
r = await call({ authorizationCode: 'c2', referrer: 'SANDBOX' });
const newId = links.get('222')?.user_id;
check('처음 + 로그인 없음 → 새 계정 세션', r.ok && r.created && r.session?.user.id === newId && newId !== guest);

// 6. 이미 토스가 붙은 계정에 다른 토스 → other_toss
codes.c6 = 444;
r = await call({ authorizationCode: 'c6', referrer: 'DEFAULT' }, 'tok-guest');
check('계정에 두 번째 토스 → other_toss', r.status === 409 && r.error === 'other_toss');

// 7. 잘못된 요청 · 준비 안 됨
r = await call({ authorizationCode: '', referrer: 'DEFAULT' });
check('빈 코드 → bad', r.status === 400 && r.error === 'bad');
r = await call({ authorizationCode: 'c5', referrer: 'EVIL' });
check('이상한 referrer → bad', r.status === 400);
const nr = await tossLogin(new Request('https://w/auth/toss', { method: 'POST', body: '{}' }), { ...env, TOSS_MTLS: undefined });
check('인증서 없으면 not_ready (503)', nr.status === 503);

// 8. 연결 끊기 콜백
const unlink = async (q, auth, method = 'GET', body) => {
  const res = await tossUnlink(new Request('https://w/auth/toss/unlink' + (q || ''), { method, headers: auth ? { Authorization: auth } : {}, ...(body ? { body: JSON.stringify(body) } : {}) }), env);
  return res.status;
};
check('콜백: 인증 없으면 401', (await unlink('?userKey=111&referrer=UNLINK')) === 401);
check('콜백: 틀린 인증 401', (await unlink('?userKey=111&referrer=UNLINK', 'Basic ' + btoa('x:y'))) === 401);
check('콜백 GET UNLINK (base64) → 표시만', (await unlink('?userKey=111&referrer=UNLINK', 'Basic ' + btoa('garu:secret'))) === 200 && links.get('111')?.unlink_reason === 'UNLINK' && links.get('111').user_id === guest);
codes.c7 = 111;
await call({ authorizationCode: 'c7', referrer: 'DEFAULT' });
check('다시 로그인하면 끊김 표시 지움', links.get('111')?.unlinked_at === null);
check('콜백 POST WITHDRAWAL_TOSS → 연결 줄 지움 (계정은 남음)', (await unlink('', 'Basic garu:secret', 'POST', { userKey: 222, referrer: 'WITHDRAWAL_TOSS' })) === 200 && !links.has('222') && users.has(newId));
check('콜백: 이상한 referrer 400', (await unlink('?userKey=1&referrer=HACK', 'Basic garu:secret')) === 400);
