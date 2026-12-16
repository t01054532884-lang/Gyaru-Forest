// 📺 iOS AdMob 보상형 광고 서버 확인(SSV) 받는 곳 (기획 44) — GET /ads/ssv?...&signature=..&key_id=..
// AdMob 이 광고를 끝까지 본 사람마다 이 주소를 직접 부름 → 서명 확인 → Supabase ad_ssv(nonce, uid) (service_role) → 코인·영양제 지급
// - 서명: 쿼리 문자열 중 '&signature=' 앞까지를 ECDSA P-256 SHA-256 으로 (Google 공개 키 https://www.gstatic.com/admob/reward/verifier-keys.json, 하루 캐시)
// - custom_data = ad_start 가 준 nonce · user_id = Supabase 사용자 id (화면이 prepareRewardVideoAd ssv 에 넣음)
// - 비밀 값(저장소에 안 씀): SUPABASE_SERVICE_ROLE_KEY (이미 토스 로그인에서 씀)
// - 배포·AdMob 콘솔 SSV 주소 넣기는 관리자팀·제작자 (Worker 배포는 제작자 확인)
const KEYS_URL = 'https://www.gstatic.com/admob/reward/verifier-keys.json';
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
let keyCache = { at: 0, keys: {} };

async function googleKey(id) {
  if (Date.now() - keyCache.at > 24 * 3600 * 1000 || !keyCache.keys[id]) {
    const r = await fetch(KEYS_URL, { cf: { cacheTtl: 3600 } });
    const j = await r.json();
    keyCache = { at: Date.now(), keys: Object.fromEntries((j.keys || []).map((k) => [String(k.keyId), k.base64])) };
  }
  const b64 = keyCache.keys[id];
  if (!b64) return null;
  const der = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return crypto.subtle.importKey('spki', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
}

// base64url → 바이트
const unb64url = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));

// ASN.1 DER 서명(SEQUENCE{INTEGER r, INTEGER s}) → WebCrypto 가 받는 r||s 64바이트
function derToRaw(der) {
  let i = 2;
  if (der[1] & 0x80) i = 2 + (der[1] & 0x7f);
  const part = () => {
    if (der[i++] !== 0x02) throw new Error('der');
    const len = der[i++];
    let v = der.slice(i, i + len);
    i += len;
    while (v.length > 32 && v[0] === 0) v = v.slice(1);
    const out = new Uint8Array(32);
    out.set(v, 32 - v.length);
    return out;
  };
  const r = part(), s = part();
  const raw = new Uint8Array(64);
  raw.set(r, 0);
  raw.set(s, 32);
  return raw;
}

export async function adSsv(req, env) {
  if (!env.SUPABASE_SERVICE_ROLE_KEY) return json({ error: 'not_ready' }, 503);
  const url = new URL(req.url);
  const q = url.search.slice(1);
  const cut = q.indexOf('&signature=');
  if (cut < 0) return json({ error: 'no_signature' }, 400);
  const p = url.searchParams;
  const key = await googleKey(p.get('key_id') || '');
  if (!key) return json({ error: 'bad_key' }, 400);
  let ok = false;
  try {
    ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, derToRaw(unb64url(p.get('signature') || '')), new TextEncoder().encode(q.slice(0, cut)));
  } catch {
    ok = false;
  }
  if (!ok) return json({ error: 'bad_signature' }, 403);
  const nonce = p.get('custom_data') || '', uid = p.get('user_id') || '';
  const UUID = /^[0-9a-f-]{36}$/i;
  // AdMob 콘솔의 'SSV 확인' 시험 호출은 custom_data 가 없음 → 200 (서명만 확인)
  if (!UUID.test(nonce) || !UUID.test(uid)) return json({ ok: true, test: true });
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/ad_ssv`, {
    method: 'POST',
    headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ nonce, uid }),
  });
  const j = await r.json().catch(() => ({}));
  // 이미 받음·상한도 200 (AdMob 이 다시 부르지 않게) — 서버 오류만 500
  return r.ok ? json({ ok: true, result: j }) : json({ error: 'server' }, 500);
}
