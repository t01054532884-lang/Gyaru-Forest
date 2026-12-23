// 갸루 상점 창 뼈대 (기획 47번 1-2 · 1-3 · 1팀 12/18) — 탭 [루비 충전] [루비로 사기] [광고 보고 받기]
// 판마다 보이는 탭 (1-3 표):
//   iOS 앱  : 광고만 (루비 충전 · 루비로 사기 숨김, RUBY_SHOWN=false) → 탭 줄 숨기고 창 이름 '광고 보고 받기' · 쿠폰은 창 아래
//   토스    : 셋 다 · 루비 충전은 지금 '곧 열려요' + 쿠폰 칸만 (패키지 칸 숨김 — 결제는 제작자 답·인앱결제 신청 뒤)
//   웹      : 루비로 사기만 (충전 숨김 · 웹 광고 없음) → 쿠폰은 창 아래
// 광고 탭: 44번 세 자리(adReward.js adButtonHtml)를 한곳에 — 원래 자리(옷 상점 · 가든 · 첫 활동)도 그대로
// 여는 곳: HUD 코인 숫자 · (2팀) 광장 벨라 부스 → game.openGyaruShop(tab)
// 화면 글에 이모지 안 씀 (12/18)
import { IOS_APP, TOSS_APP, RUBY_SHOWN } from './platform.js';
import { adButtonHtml, refreshAdCounts, paintAdButtons } from './adReward.js';
import { renderCouponPanel, refreshRuby } from './ruby.js';
import { ENABLED as ONLINE } from './multiplayer.js';
import { openThemeShop } from './themeShop.js';
import { clothRubyShown } from './rubySets.js'; // 💎 루비 옷 카드 → 꾸미기샵 루비 칸 (옷 루비 1.0.4 전·iOS 엔 숨김)

const PACKS_READY = false; // 루비 패키지 (7장 질문 1~3 제작자 답 + 토스 인앱결제 신청 뒤에 켬)
const COIN = '<img class="gs-cur" src="/ui/ui-coin.png" alt="코인" draggable="false">';

// 개발 서버에서만: ?gshop=toss|ios 로 다른 판의 탭 모양 미리 보기 (출시 빌드엔 없음)
const PREVIEW = import.meta.env.DEV ? new URLSearchParams(location.search).get('gshop') : null;
export function shopTabs() {
  if (PREVIEW === 'ios' || (!PREVIEW && IOS_APP)) return ['ads'];
  if (PREVIEW === 'toss' || (!PREVIEW && TOSS_APP)) return ['charge', 'buy', 'ads'];
  return ['buy'];
}
const TAB_NAME = { charge: '루비 충전', buy: '루비로 사기', ads: '광고 보고 받기' };

const CSS = `
#gyaru-shop{position:fixed;inset:0;z-index:40;display:flex;align-items:flex-end;justify-content:center;background:rgba(40,10,30,.42)}
#gyaru-shop .gs-box{width:min(560px,100%);max-height:88vh;display:flex;flex-direction:column;background:#fff8fb;border:3px solid #ff4fa0;border-bottom:none;border-radius:24px 24px 0 0;box-shadow:0 -6px 24px rgba(255,79,160,.25);overflow:hidden}
@media (min-width:761px){#gyaru-shop{align-items:center}#gyaru-shop .gs-box{border-bottom:3px solid #ff4fa0;border-radius:24px}}
#gyaru-shop .gs-head{display:flex;align-items:center;gap:8px;padding:12px 14px 8px;background:linear-gradient(180deg,#ffe1f0,#fff4fa)}
#gyaru-shop .gs-head b{flex:1;font-size:18px;color:#d63384}
#gyaru-shop .gs-x{border:none;background:#ffe6f2;border-radius:50%;width:36px;height:36px;font-size:18px;color:#b3306e}
#gyaru-shop .gs-tabs{display:flex;gap:6px;padding:0 12px 8px;background:#fff4fa}
#gyaru-shop .gs-tabs button{flex:1;border:2px solid #ffc4df;background:#fff;border-radius:999px;padding:8px 4px;font-weight:bold;color:#c2457f;font-size:14px}
#gyaru-shop .gs-tabs button.on{background:#ff4fa0;border-color:#ff4fa0;color:#fff}
#gyaru-shop .gs-wallet{padding:6px 16px;font-size:14px;color:#6b2a4a;display:flex;gap:12px;align-items:center}
#gyaru-shop .gs-cur{width:20px;height:20px;object-fit:contain;vertical-align:-4px;margin-right:2px}
#gyaru-shop .gs-body{overflow-y:auto;padding:6px 14px 18px}
#gyaru-shop .gs-sec{font-weight:bold;color:#d63384;margin:12px 0 6px;font-size:14px}
#gyaru-shop .gs-note{font-size:13px;color:#8a4a6a;line-height:1.5;margin:6px 0}
#gyaru-shop .gs-soon{padding:18px 12px;text-align:center;border:2px dashed #ffc4df;border-radius:16px;color:#b3306e;font-weight:bold;background:#fff}
#gyaru-shop .gs-card{display:flex;align-items:center;gap:10px;width:100%;text-align:left;border:2px solid #ffd3e8;background:#fff;border-radius:16px;padding:10px 12px;margin:6px 0;font-size:14px}
#gyaru-shop .gs-card span{flex:1}
#gyaru-shop .gs-card small{display:block;color:#9a5a7a;font-size:12px;margin-top:2px}
#gyaru-shop .gs-card i{font-style:normal;color:#d63384;font-weight:bold}
#gyaru-shop .gs-ads{display:flex;flex-direction:column;gap:8px}
#gyaru-shop .gs-ads .ad-btn{width:100%;padding:12px;border-radius:14px;font-size:15px}
#gyaru-shop .gs-coupon{margin-top:14px;padding-top:6px;border-top:2px dashed #ffd3e8}
#hud .coins{cursor:pointer;display:flex;align-items:center;gap:4px 10px;flex-wrap:wrap;white-space:nowrap} /* 좁은 카드(방 안 360폭)면 루비 칸이 다음 줄로 — 칸 안은 한 줄 */
#hud .hm-chip{display:inline-flex;align-items:center;gap:3px}
#hud .hm-chip[hidden]{display:none}
#hud .hm-cur{width:20px;height:20px;object-fit:contain;flex:none}
#hud .hm-plus{position:relative;flex:none;width:24px;height:24px;padding:0;border:none;background:none;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;margin-left:1px}
#hud .hm-plus::after{content:'';position:absolute;inset:-10px}
#hud .hm-plus img{width:24px;height:24px;object-fit:contain;pointer-events:none}
#hud .hm-plus.txt{border-radius:50%;background:#ff4fa0;color:#fff;font-weight:bold;font-size:17px;line-height:1;box-shadow:0 2px 0 rgba(180,30,100,.35)}
@media (max-width:400px){#hud .coins{font-size:15px;gap:4px}#hud .hm-cur{width:18px;height:18px}}
`;

let el = null;

export function openGyaruShop(game, tab) {
  if (el) return;
  if (game.mode !== 'play') return;
  const tabs = shopTabs();
  const st = { tab: tabs.includes(tab) ? tab : tabs[0] };
  game.mode = 'gyaru-shop';
  el = document.createElement('div');
  el.id = 'gyaru-shop';
  el.innerHTML = '<div class="gs-box" role="dialog" aria-label="갸루 상점"></div>';
  document.body.appendChild(el);
  document.body.classList.add('gyaru-shop-open');
  const box = el.querySelector('.gs-box');
  const close = () => {
    el?.remove();
    el = null;
    document.body.classList.remove('gyaru-shop-open');
    if (game.mode === 'gyaru-shop') game.mode = 'play';
  };
  el.addEventListener('click', (e) => {
    if (e.target === el || e.target.closest('.gs-x')) return close();
    const t = e.target.closest('[data-tab]')?.dataset.tab;
    if (t && t !== st.tab) {
      st.tab = t;
      return paint();
    }
    const go = e.target.closest('[data-go]')?.dataset.go;
    if (go === 'theme') {
      close();
      return openThemeShop(game);
    }
    if (go === 'cloth') {
      close();
      return game.openClothShop?.('ruby');
    }
    if (go === 'expand') return game.toast('방 넓히기는 하우스 메이커 샵 키라에게 가면 돼요');
  });
  const online = !!(ONLINE && game.social?.ready);
  const coupon = (host) => {
    const w = document.createElement('div');
    w.className = 'gs-coupon';
    w.innerHTML = '<div class="gs-sec">쿠폰 입력</div>';
    host.appendChild(w);
    renderCouponPanel(game, w, { online });
    if (!online && ONLINE) w.querySelector('.cp-msg').textContent = '닉네임을 정하면 쿠폰을 쓸 수 있어요';
  };
  const paint = () => {
    const one = tabs.length === 1;
    box.innerHTML = `<div class="gs-head"><b>${one ? TAB_NAME[tabs[0]] : '갸루 상점'}</b><button class="gs-x" aria-label="닫기">✕</button></div>
      ${one ? '' : `<div class="gs-tabs">${tabs.map((t) => `<button data-tab="${t}" class="${t === st.tab ? 'on' : ''}">${TAB_NAME[t]}</button>`).join('')}</div>`}
      <div class="gs-wallet"><span>${COIN}내 코인 <b>${(game.state?.coins || 0).toLocaleString()}</b></span>${RUBY_SHOWN ? '<span class="gs-ruby" hidden>내 루비 <b data-gs-ruby></b></span>' : ''}</div>
      <div class="gs-body"></div>`;
    const body = box.querySelector('.gs-body');
    if (st.tab === 'charge') {
      // 패키지 칸은 결제가 열리기 전까지 숨김 (7장 제작자 답 + 인앱결제 신청 뒤)
      if (PACKS_READY) body.insertAdjacentHTML('beforeend', '<div class="gs-packs"></div>');
      else body.insertAdjacentHTML('beforeend', '<div class="gs-soon">루비 충전은 곧 열려요</div><p class="gs-note">지금은 쿠폰으로 루비를 받을 수 있어요.</p>');
      coupon(body);
    } else if (st.tab === 'buy') {
      body.innerHTML = `<p class="gs-note">사기 전에 먼저 [사용해 보기] · [놓아 보기]로 내 방에서 확인할 수 있어요.</p>
        <button class="gs-card" data-go="theme"><span>고급 테마<small>방 그림 + 테마 전용 보너스 소품</small></span><i>루비 49 ›</i></button>
        <button class="gs-card" data-go="expand"><span>방 넓히기<small>8×8 → 10×10 → 12×12 · 놓은 소품은 그대로</small></span><i>루비 49 / 99 ›</i></button>${clothRubyShown() ? '<button class="gs-card" data-go="cloth"><span>루비 옷<small>롱 퍼 럭스 · 겨울 퍼 럭스 세트 · 꾸미기샵에서 입어 보고 사요</small></span><i>루비 20~ ›</i></button>' : ''}`;
    } else if (st.tab === 'ads') {
      const btns = ['shop', 'boost', 'daily2x'].map((p) => adButtonHtml(p, 'soft')).filter(Boolean);
      body.innerHTML = `<p class="gs-note">광고를 끝까지 보면 받아요. 하루 횟수가 정해져 있어요.</p>
        <div class="gs-ads">${btns.length ? btns.join('') : '<div class="gs-soon">지금은 볼 수 있는 광고가 없어요</div>'}</div>
        <p class="gs-note">코인 100 (하루 5번) · 영양제 1 (하루 2번) · 오늘 첫 활동 보상 한 번 더 (첫 활동을 한 날 1번)</p>`;
      paintAdButtons();
    }
    // 충전 탭이 없는 판(iOS · 웹)은 쿠폰을 창 아래에
    if (!tabs.includes('charge')) coupon(body);
    if (RUBY_SHOWN) Promise.resolve(refreshRuby(game, true)).then(() => {
      const r = box.querySelector('.gs-ruby');
      if (r && typeof game.ruby === 'number') {
        r.hidden = false;
        r.querySelector('[data-gs-ruby]').textContent = game.ruby.toLocaleString();
      }
    });
  };
  paint();
  Promise.resolve(refreshAdCounts()).then(() => st.tab === 'ads' && el && paint());
}

// HUD 돈 줄: [코인 그림 숫자 +] [루비 그림 숫자 +] (관리자팀 12/18) — + 는 그림 ui-plus (아직 없으면 글자 + 로 대신)
//   코인 + → 광고 보고 받기(iOS · 토스) / 웹은 기본 탭 · 루비 + → 루비 충전(토스) / 웹은 루비로 사기(+쿠폰)
//   + 터치 영역 44px (::after 로 넓힘 — 줄 높이는 그대로라 360폭 한 줄 규칙 유지)
const PLUS_SRC = '/icons/ui-plus.webp';
function plusBtn(label, go) {
  const b = document.createElement('button');
  b.className = 'hm-plus';
  b.type = 'button';
  b.setAttribute('aria-label', label);
  b.dataset.go = go;
  const img = new Image();
  img.alt = '';
  img.draggable = false;
  img.onerror = () => {
    img.remove();
    b.classList.add('txt');
    b.textContent = '+';
  };
  img.src = PLUS_SRC;
  b.appendChild(img);
  return b;
}
export function coinPlusTab() {
  const t = shopTabs();
  return t.includes('ads') ? 'ads' : t[0];
}
export function rubyPlusTab() {
  const t = shopTabs();
  return t.includes('charge') ? 'charge' : t.includes('buy') ? 'buy' : t[0];
}
function initHudMoney(game) {
  const box = document.querySelector('#hud .coins');
  const num = document.getElementById('hud-coins');
  if (!box || !num || box.dataset.hm) return;
  box.dataset.hm = '1';
  const coin = document.createElement('span');
  coin.className = 'hm-chip hm-coin';
  coin.innerHTML = '<img class="hm-cur" src="/ui/ui-coin.png" alt="코인" draggable="false">';
  box.textContent = ''; // 💰 글자 빼고 그림으로
  coin.appendChild(num);
  coin.appendChild(plusBtn('코인 받기', 'coin'));
  box.appendChild(coin);
  if (RUBY_SHOWN) {
    // .ruby-wrap · [data-ruby] = ruby.js paintRuby 가 숫자·숨김을 맞춤 (숫자를 모르면 숨김)
    const ruby = document.createElement('span');
    ruby.className = 'hm-chip hm-ruby ruby-wrap';
    ruby.hidden = typeof game.ruby !== 'number';
    ruby.innerHTML = `<img class="hm-cur" src="/ui/ui-ruby.png" alt="루비" draggable="false"><b data-ruby>${typeof game.ruby === 'number' ? game.ruby.toLocaleString() : ''}</b>`;
    ruby.appendChild(plusBtn('루비 충전', 'ruby'));
    box.appendChild(ruby);
    // 로그인·연결 뒤 루비 숫자 읽기 (30초 제한은 ruby.js 가 함)
    const tick = () => game.mode === 'play' && refreshRuby(game);
    setTimeout(tick, 4000);
    setInterval(tick, 60000);
  }
  box.addEventListener('click', (e) => {
    const go = e.target.closest('.hm-plus')?.dataset.go;
    e.stopPropagation();
    game.openGyaruShop(go === 'ruby' ? rubyPlusTab() : go === 'coin' ? coinPlusTab() : undefined);
  });
}

export function initGyaruShop(game) {
  const css = document.createElement('style');
  css.textContent = CSS;
  document.head.appendChild(css);
  game.openGyaruShop = (tab) => openGyaruShop(game, tab);
  // HUD 코인 숫자를 눌러도 열림 (기획 47번 1-1) + 코인·루비 + 버튼
  initHudMoney(game);
}
