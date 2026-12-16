// 🔑 시작 화면 로그인 (기획 43, 제작자 12/17 확정 · 개발 2팀)
// iOS: [Apple로 시작하기] [💬 카카오로 계정 연결하기] + 작은 '먼저 둘러볼게요'(게스트)
// 토스: [게스트로 시작하기](위) [토스로 로그인하여 시작하기](아래) — 로그인 강제 금지라 게스트가 먼저·같은 크기
// 웹·안드로이드: 시작 화면 없음 (지금처럼 게스트 + ⚙️ 설정에서 연결)
// 언제: 기기에 계정(토큰)이 없을 때만. 이미 쓰던 계정은 건너뜀 · ⚙️ 로그아웃하면 다시 보임
// 스위치: appleLogin · kakaoLogin · tossLogin 이 꺼져 있으면 그 버튼을 숨김. iOS 는 Apple 이 꺼지면 카카오도 숨김(심사 4.8)
//   → 숨기고 나서 로그인 버튼이 하나도 없으면 시작 화면 자체를 안 띄움 (지금과 같음)
// 계정은 합치지 않음: 이미 다른 계정에 붙은 로그인이면 그 계정으로 들어감 (기기에 계정이 없을 때만 뜨는 화면이라 '두고 가는 게스트'도 없음)
// 점검: ?startLogin=ios | ?startLogin=toss (판·토큰과 상관없이 보여 주기만 — 버튼은 안내만) · 스위치는 ?ff=appleLogin:1,kakaoLogin:1
import { FLAVOR, on, loadServerFeatures } from './features.js';
import { ONLINE, AUTH_NOTICE, hasSavedSession, signInGuest, signInAppleNative, signInProvider, signInToss } from './auth.js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
import { policyHtml } from './policyText.js';

const PREVIEW = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('startLogin') : null;
const KIND = PREVIEW === 'ios' || PREVIEW === 'toss' ? PREVIEW : FLAVOR === 'ios' || FLAVOR === 'toss' ? FLAVOR : null;

// 판에 맞는 버튼 (스위치 반영)
export function startButtons(kind = KIND) {
  if (kind === 'ios') {
    const apple = on('appleLogin');
    return [apple && 'apple', apple && on('kakaoLogin') && 'kakao'].filter(Boolean); // 카카오만 있는 화면은 금지 (4.8)
  }
  if (kind === 'toss') return on('tossLogin') ? ['guest', 'toss'] : [];
  return [];
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const APPLE_SVG = '<svg viewBox="0 0 17 20" width="17" height="20" aria-hidden="true"><path fill="currentColor" d="M14.1 10.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.5 1.3-.1 1.8-.8 3.3-.8s2 .8 3.4.8c1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9 0 0-2.7-1-2.7-4zM11.6 3c.7-.9 1.2-2 1.1-3.2-1 0-2.3.7-3 1.6-.7.8-1.3 2-1.1 3.1 1.1.1 2.3-.6 3-1.5z"/></svg>';
const KAKAO_SVG = '<svg viewBox="0 0 20 18" width="20" height="18" aria-hidden="true"><path fill="#000" d="M10 0C4.5 0 0 3.5 0 7.8c0 2.8 1.9 5.2 4.7 6.6l-1 3.6c-.1.3.3.6.6.4l4.2-2.8c.5.1 1 .1 1.5.1 5.5 0 10-3.5 10-7.9S15.5 0 10 0z"/></svg>';

const CSS = `
#start-login{position:fixed;inset:0;z-index:99990;display:flex;flex-direction:column;align-items:center;background:#14174a center/cover no-repeat;font-family:'Jua','Apple SD Gothic Neo','Malgun Gothic',sans-serif;color:#7a3a5a;padding:env(safe-area-inset-top,0) 20px env(safe-area-inset-bottom,0)}
#start-login .sl-logo{margin-top:max(9vh,calc(env(safe-area-inset-top,0px) + 40px));font-size:clamp(40px,11vw,72px);color:#ff3d96;letter-spacing:1px;text-shadow:0 4px 0 #fff,0 0 18px #fff,0 0 30px #ff9cc9}
#start-login .sl-gap{flex:1}
#start-login .sl-card{width:min(360px,100%);display:flex;flex-direction:column;gap:12px;margin-bottom:max(5vh,calc(env(safe-area-inset-bottom,0px) + 20px));padding:16px;border-radius:24px;background:rgba(255,246,251,.9);box-shadow:0 6px 18px rgba(20,23,74,.35)}
#start-login .sl-btn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:52px;border:none;border-radius:12px;font-size:17px;font-weight:600;cursor:pointer;font-family:-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;-webkit-tap-highlight-color:transparent}
#start-login .sl-btn:disabled{opacity:.6}
#start-login .sl-apple{background:#000;color:#fff}
#start-login .sl-kakao{background:#fee500;color:rgba(0,0,0,.85)}
#start-login .sl-guest{background:linear-gradient(135deg,#ff4fa0,#ff2d8a);color:#fff;font-family:'Jua',sans-serif;font-size:19px;font-weight:400;border-radius:16px}
#start-login .sl-toss{background:#3182f6;color:#fff;border-radius:16px}
#start-login .sl-look{align-self:center;border:none;background:none;color:#7a3a5a;font-size:15px;text-decoration:underline;cursor:pointer;padding:4px 8px;font-family:inherit}
#start-login .sl-note{font-size:13px;line-height:1.45;text-align:center;opacity:.85;margin:0}
#start-login .sl-msg{font-size:13px;text-align:center;color:#c2185b;min-height:1em;margin:0}
#start-login .sl-legal{align-self:center;font-size:12px;opacity:.75}
#start-login .sl-legal button{border:none;background:none;color:inherit;text-decoration:underline;cursor:pointer;font:inherit;padding:2px}
#start-login .sl-pol{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(20,23,74,.5)}
#start-login .sl-pol>div{width:min(420px,100%);max-height:80vh;overflow:auto;background:#fff;border-radius:20px;padding:14px 16px;font-family:-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;font-size:13px;color:#4a2a3a}
#start-login .sl-pol h4{margin:10px 0 4px}#start-login .sl-pol ul{margin:0;padding-left:18px}
#start-login .sl-pol .sl-x{float:right;border:none;background:#ffe4f1;border-radius:50%;width:32px;height:32px;cursor:pointer}
`;

function card(kind, btns) {
  const b = new Set(btns);
  if (kind === 'ios')
    return `${b.has('apple') ? `<button class="sl-btn sl-apple" data-go="apple">${APPLE_SVG}<span>Apple로 시작하기</span></button>` : ''}
      ${b.has('kakao') ? `<button class="sl-btn sl-kakao" data-go="kakao">${KAKAO_SVG}<span>카카오로 계정 연결하기</span></button>` : ''}
      <button class="sl-look" data-go="guest">먼저 둘러볼게요 ›</button>
      <p class="sl-msg"></p>
      <div class="sl-legal"><button data-pol>이용약관 · 개인정보처리방침</button></div>`;
  return `<button class="sl-btn sl-guest" data-go="guest">게스트로 시작하기</button>
    <button class="sl-btn sl-toss" data-go="toss">토스로 로그인하여 시작하기</button>
    <p class="sl-note">게스트는 이 기기에만 저장돼요.<br/>나중에 ⚙️ 설정에서 토스 로그인을 하면<br/>기록 그대로 지킬 수 있어요 💙</p>
    <p class="sl-msg"></p>
    <div class="sl-legal"><button data-pol>이용약관 · 개인정보처리방침</button></div>`;
}

// 보여 주기 (점검·시트용으로도 씀: show({ kind, btns, preview: true }))
export function show({ kind = KIND, btns = startButtons(kind), preview = !!PREVIEW } = {}) {
  document.getElementById('start-login')?.remove();
  if (!document.getElementById('start-login-css')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'start-login-css', textContent: CSS }));
  const el = document.createElement('div');
  el.id = 'start-login';
  const d = new Date(), xmas = d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6);
  el.style.backgroundImage = `url(/title/title-city${xmas ? '-xmas' : ''}${innerHeight > innerWidth ? '-tall' : '-wide'}.webp)`;
  el.innerHTML = `<div class="sl-logo">갸루 빌리지</div><div class="sl-gap"></div><div class="sl-card">${card(kind, btns)}</div>`;
  document.body.appendChild(el);
  const msg = (t) => (el.querySelector('.sl-msg').textContent = t || '');
  // 게임 단축키가 뒤에서 안 먹게
  const onKey = (e) => {
    if (document.getElementById('start-login')) e.stopImmediatePropagation();
  };
  addEventListener('keydown', onKey, true);
  const close = () => {
    el.remove();
    removeEventListener('keydown', onKey, true);
  };
  if (AUTH_NOTICE && !AUTH_NOTICE.ok) msg('로그인하지 못했어요. 잠시 뒤 다시 해 주세요');
  let busy = false;
  el.onclick = async (e) => {
    if (e.target.closest('[data-pol]')) {
      const p = document.createElement('div');
      p.className = 'sl-pol';
      p.innerHTML = `<div><button class="sl-x" aria-label="닫기">✕</button>${policyHtml(esc)}</div>`;
      p.onclick = (ev) => (ev.target === p || ev.target.closest('.sl-x')) && p.remove();
      return el.appendChild(p);
    }
    const go = e.target.closest('[data-go]')?.dataset.go;
    if (!go || busy) return;
    if (preview) return msg(`(미리보기) ${go} 버튼`);
    busy = true;
    el.querySelectorAll('button').forEach((x) => (x.disabled = true));
    try {
      if (go === 'guest') {
        await signInGuest(); // 게스트 계정 — 닉네임은 지금처럼 게임 안에서 나중에
        return close();
      }
      if (go === 'apple') {
        const r = await signInAppleNative();
        if (r?.session) return location.reload(); // 그 계정으로 처음부터 (온라인 연결·닉네임)
      } else if (go === 'kakao') {
        return await signInProvider('kakao'); // 앱 안 브라우저 → com.gyaruvillage.app://auth 로 돌아와 새로고침
      } else if (go === 'toss') {
        const r = await signInToss();
        if (r?.session) return location.reload();
      }
    } catch (err) {
      msg(err?.message || '잠시 뒤 다시 해 주세요');
    }
    busy = false;
    el.querySelectorAll('button').forEach((x) => (x.disabled = false));
  };
  return el;
}

// 앱 시작 때 한 번 (main.js)
export async function maybeShowStart() {
  if (PREVIEW) {
    await loadServerFeatures(SUPABASE_URL, SUPABASE_ANON_KEY).catch(() => {});
    return show();
  }
  if (!KIND || !ONLINE || hasSavedSession()) return;
  const qs = new URLSearchParams(location.search);
  if (qs.has('shot') || qs.has('room2d')) return; // 📸 장면·시험 화면
  await loadServerFeatures(SUPABASE_URL, SUPABASE_ANON_KEY).catch(() => {}); // 관리자팀이 켠 스위치 먼저
  if (hasSavedSession() || !startButtons().length) return;
  show();
}
