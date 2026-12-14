// 💎 루비 지갑 + 🎟️ 쿠폰 입력 (2팀 12/15, 관리자팀 35번 · 서버 schema-50)
// - 서버: eco_ruby() → {ruby, free, paid} (화면은 ruby 합계만) · redeem_coupon(code) → {ok, reward, ruby} | {error}
// - 루비 숫자는 RUBY_SHOWN(iOS 앱은 false) 일 때만 보여 줌. 쿠폰 칸은 모든 판에서 열림
// - 쿠폰 코드 글자는 어디에도 남기지 않음 (저장·콘솔·로그 ✕). 입력칸은 성공하면 비움
// - 잔액은 game.ruby 에만 (이 기기 저장에 안 남김 — 계정을 바꿔도 남의 숫자가 안 보이게)
// - schema-50 적용 전이거나 로그인 전이면 루비 칸은 숨김 (오류 안 띄움)
import { getSession, rpc } from './auth.js';
import { RUBY_SHOWN } from './platform.js';

async function call(fn, body) {
  const s = await getSession();
  if (!s) return { error: 'auth' };
  try {
    const r = await rpc(s, fn, body);
    return r && typeof r === 'object' && !Array.isArray(r) ? r : { error: 'server' };
  } catch {
    return { error: 'server' }; // 메시지에 요청 내용이 섞일 수 있어서 그대로 안 넘김
  }
}
// 개발(localhost)에서만 바꿔 끼울 수 있게 (서버 없이 화면 확인용)
export const rubyApi = { call };
if (import.meta.env.DEV && typeof window !== 'undefined') window.__rubyApi = rubyApi;

// ── 루비 잔액 ──
let lastAt = 0;
let pending = null;
const fmt = (n) => Number(n || 0).toLocaleString();

// 루비 칸 HTML: 숫자를 아직 모르면 숨겨 둠 → refreshRuby 가 채움
export function rubyHtml(game) {
  if (!RUBY_SHOWN) return '';
  const n = game?.ruby;
  return `<span class="ruby-wrap"${typeof n === 'number' ? '' : ' hidden'}> · 💎 <b data-ruby>${typeof n === 'number' ? fmt(n) : ''}</b></span>`;
}
function paintRuby(n) {
  for (const w of document.querySelectorAll('.ruby-wrap')) {
    if (typeof n !== 'number') { w.hidden = true; continue; }
    w.hidden = false;
    const b = w.querySelector('[data-ruby]');
    if (b) b.textContent = fmt(n);
  }
}
export function setRuby(game, n) {
  if (typeof n !== 'number' || !game) return;
  game.ruby = n;
  paintRuby(n);
}
// 서버에서 다시 읽기 (30초에 한 번까지, force 면 바로)
export function refreshRuby(game, force = false) {
  if (!RUBY_SHOWN || !game) return Promise.resolve();
  if (pending) return pending;
  if (!force && Date.now() - lastAt < 30_000) {
    paintRuby(game.ruby);
    return Promise.resolve();
  }
  lastAt = Date.now();
  pending = rubyApi.call('eco_ruby', {}).then((r) => {
    pending = null;
    if (typeof r?.ruby === 'number') setRuby(game, r.ruby);
    else paintRuby(game.ruby); // 서버 함수가 아직 없거나 로그인 전 → 아는 값만(없으면 숨김)
  });
  return pending;
}

// ── 쿠폰 ──
const COUPON_ERR = {
  auth: '✏️ 닉네임을 정하면 쿠폰을 쓸 수 있어요',
  invalid: '쿠폰 코드를 다시 확인해 주세요',
  used: '이미 받은 쿠폰이에요',
  server: '잠시 뒤 다시 해 주세요 🥲',
};
const hhmm = (t) => {
  const d = new Date(t);
  return isNaN(d) ? '' : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
export function couponErrText(r) {
  if (r?.error === 'locked') {
    const t = hhmm(r.until);
    return `여러 번 틀려서 잠시 막혔어요${t ? ` · ${t} 이후에 다시 해 주세요` : ' · 1시간 뒤 다시 해 주세요'}`;
  }
  return COUPON_ERR[r?.error] || COUPON_ERR.server;
}
export function couponOkText(r) {
  return RUBY_SHOWN && r?.reward ? `🎟️ 쿠폰 완료! 💎 루비 ${fmt(r.reward)}개를 받았어요` : '🎟️ 쿠폰을 받았어요!';
}

let redeeming = false;
export async function redeemCoupon(game, raw) {
  const code = String(raw || '').replace(/\s/g, '');
  if (!code) return { error: 'empty', msg: '쿠폰 코드를 입력해 주세요' };
  if (code.length > 64) return { error: 'invalid', msg: couponErrText({ error: 'invalid' }) };
  if (redeeming) return { error: 'busy', msg: '잠깐만요, 확인 중이에요…' };
  redeeming = true;
  const r = await rubyApi.call('redeem_coupon', { code });
  redeeming = false;
  if (!r.ok) return { ...r, msg: couponErrText(r) };
  if (typeof r.ruby === 'number') setRuby(game, r.ruby);
  else refreshRuby(game, true);
  return { ...r, msg: couponOkText(r) };
}

// ⚙️ 설정 → 🎟️ 쿠폰 입력 화면 (body 안에 그림)
export function renderCouponPanel(game, body, { online }) {
  const wrap = document.createElement('div');
  wrap.className = 'cp-box';
  wrap.innerHTML = `<p class="st-info">쿠폰 코드를 입력해 주세요</p>
    <div class="cp-row"><input class="cp-in" type="text" maxlength="64" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="쿠폰 코드">
    <button class="main cp-go">받기</button></div>
    <p class="cp-msg" role="status"></p>
    ${RUBY_SHOWN ? `<p class="st-info cp-bal" hidden>💎 내 루비 <b data-ruby></b></p>` : ''}`;
  body.appendChild(wrap);
  const inp = wrap.querySelector('.cp-in');
  const go = wrap.querySelector('.cp-go');
  const msg = wrap.querySelector('.cp-msg');
  const bal = wrap.querySelector('.cp-bal');
  const showBal = () => {
    const n = game.ruby;
    if (!bal || typeof n !== 'number') return;
    bal.hidden = false;
    bal.querySelector('[data-ruby]').textContent = fmt(n);
  };
  if (!online) {
    inp.disabled = go.disabled = true;
    msg.textContent = '서버에 연결되면 쓸 수 있어요';
    return;
  }
  refreshRuby(game, true).then(showBal);
  const submit = async () => {
    go.disabled = true;
    msg.className = 'cp-msg';
    msg.textContent = '확인 중…';
    const r = await redeemCoupon(game, inp.value);
    go.disabled = false;
    msg.textContent = r.msg;
    msg.className = 'cp-msg ' + (r.ok ? 'ok' : 'bad');
    if (r.ok) {
      inp.value = '';
      showBal();
      game.toast?.(r.msg);
      game.ui?.updateHUD?.();
    }
  };
  go.onclick = submit;
  inp.onkeydown = (e) => {
    e.stopPropagation(); // 게임 단축키(WASD·Esc 등)로 안 새게
    if (e.key === 'Enter') submit();
  };
}

// 스타일 (한 번)
if (typeof document !== 'undefined' && !document.getElementById('ruby-css')) {
  const st = document.createElement('style');
  st.id = 'ruby-css';
  st.textContent = `.cp-row{display:flex;gap:8px;margin:6px 0}
.cp-in{flex:1;min-width:0;font:inherit;font-size:16px;padding:10px 12px;border:2px solid #ffb3d6;border-radius:12px;background:#fff;letter-spacing:.06em;text-transform:uppercase}
.cp-in:focus{outline:none;border-color:#ff5fa8}
.cp-go{padding:10px 18px;border-radius:12px}
.cp-msg{min-height:1.4em;font-size:14px;margin:4px 2px}
.cp-msg.ok{color:#d63384;font-weight:700}.cp-msg.bad{color:#b4234f}
.ruby-wrap[hidden],.cp-bal[hidden]{display:none}`;
  document.head.appendChild(st);
}
