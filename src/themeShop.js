// 🎨 테마 상점 (기획 21번 3장 · 7번 표 5·6번, 개발 2팀) — 서버 schema-23 (my_themes · eco_buy_theme · home_set 보유 확인 · wish_toggle theme:)
// 탭 [무료] [💰 코인 테마] [💎 고급 테마(앱)] · [👀 입어 보기](내 홈피·방에 잠깐) · [구매] 2,000💰 · [💗 찜] · 고급은 미리보기·찜만
// 홈피 창(home.js)의 테마 줄은 themeButtonsHtml() — 가진 테마는 바로 적용, 잠긴 테마는 🔒 2,000 → 상점
// 💎 고급 카드 (기획 30번 4장, 개발 1팀): 사진 3장 넘기기(데모·빈 방·보너스 소품) · 누르면 크게 보기 · 🎁 보너스 소품 5개 줄
//   소품(roomItems theme 칸)이나 사진이 하나라도 없으면 구매 잠금 · 💰 20,000 (💎 루비는 준비 중) · hidden 테마는 안 보임 · soon = '곧 나와요'
// 그림 없는 테마는 ⚠️ 임시로 색(--hp-*) + 방 배경 그림만 색 필터 (room2d.setThemeTint) — 그림 오면 themes.js 에 art: true
import './themeShop.css';
import { RUBY_SHOWN } from './platform.js';
import { rubyHtml, refreshRuby } from './ruby.js'; // 💎 루비 합계 (2팀) // 📱 iOS 앱은 💎 루비 표시 숨김
import { THEME_LIST, THEME_PRICE, FREE_THEMES, themeOf, PREMIUM_RUBY } from './themes.js';
import { ROOM_ITEMS, inWinter } from './roomItems.js';
import { getSession, rpc } from './auth.js';
import { pay, isOnline, wishToggle, myWishes, ecoErrText, RUBY_BUY, notDeployed } from './eco.js';
import { room2d } from './room2d.js';
import { esc } from './phoneKit.js';
import { startTrial } from './trial.js';
const TRY_MS = 60000; // ✨ 테마 [사용해 보기] 60초 (12/13 승인 기획)
const priceOf = (t) => t.price || THEME_PRICE;
const shown = (t) => !t.hidden;
// 🎁 고급 테마 판매 준비: 보너스 소품 5개가 다 게임에 있고 사진 3장이 다 뜰 때만 (소품 없이 팔지 않게 — 기획 30번 5장 순서)
const photoOk = {}; // src → true/false
function probePhotos(list, done) {
  for (const src of list) {
    if (src in photoOk) continue;
    photoOk[src] = null;
    const im = new Image();
    im.onload = () => ((photoOk[src] = true), done());
    im.onerror = () => ((photoOk[src] = false), done());
    im.src = src;
  }
}
const bonusOk = (t) => (t.bonus || []).length === 5 && t.bonus.every((c) => ROOM_ITEMS[c]?.art && ROOM_ITEMS[c]?.theme === t.id);
const premiumReady = (t) => bonusOk(t) && (t.demo || []).length === 3 && t.demo.every((s) => photoOk[s] === true);
// 무료 탭 순서: 크리스마스 갸루는 시즌(12/15~1/6)이 끝나면 맨 뒤로
const tabOrder = (list) => (inWinter() ? list : [...list.filter((t) => !t.seasonEnd), ...list.filter((t) => t.seasonEnd)]);

const MOCK = import.meta.env.DEV; // 개발 서버 + 닉네임 전: 이 기기에서만 사고 찜 (서버 값 아님)
const MOCK_KEY = 'garu-themes-mock-v1';
let owned = new Set(FREE_THEMES);
let sources = {};
let wishes = new Set();
let loadedAt = 0;

// ── 테마 홈피 색 CSS (THEME_LIST 에서 만들어 붙임) ──
(function injectThemeCss() {
  const css = THEME_LIST.map((t) => {
    const [a, b, c, ink] = t.colors;
    return `body[data-home-theme='${t.id}'] { --hp-a: ${a}; --hp-b: ${b}; --hp-c: ${c}; --hp-ink: ${ink}; }`;
  }).join('\n');
  const el = document.createElement('style');
  el.id = 'theme-temp-css';
  el.textContent = css;
  document.head.appendChild(el);
})();

// 그림 없는 테마로 바뀌면(홈피 적용·입어 보기) 방 배경만 임시 색 (room2d.setThemeTint — 캐릭터·가구는 그대로)
// 그림 있는 테마는 home.js applyTheme 이 room2d.setTheme 으로 그림을 바꿈
new MutationObserver(() => {
  const id = document.body.dataset.homeTheme;
  const t = themeOf(id);
  if (id === t.id && !t.art && t.filter) room2d.setThemeTint(t.id, 'ribbon_pink', t.filter);
}).observe(document.body, { attributes: true, attributeFilter: ['data-home-theme'] });

const useMock = (game) => MOCK && !isOnline(game);
function mockDb() {
  try {
    return JSON.parse(localStorage.getItem(MOCK_KEY)) || { owned: [], wishes: [] };
  } catch {
    return { owned: [], wishes: [] };
  }
}
const mockSave = (db) => localStorage.setItem(MOCK_KEY, JSON.stringify(db));

// 내 테마·찜 불러오기 (30초 캐시)
let loading = null;
let lastGame = null;
export async function loadOwnedThemes(game, force) {
  lastGame = game;
  if (!force && Date.now() - loadedAt < 30000) return owned;
  if (loading) return loading;
  const before = [...owned].sort().join();
  loading = fetchOwned(game).finally(() => (loading = null));
  await loading;
  if ([...owned].sort().join() !== before) refreshThemeRows(); // 받은 뒤 홈피 창 줄 다시 그리기 (운영자·산 테마가 🔒로 남던 것)
  return owned;
}
async function fetchOwned(game) {
  if (useMock(game)) {
    const db = mockDb();
    owned = new Set([...FREE_THEMES, ...db.owned]);
    wishes = new Set(db.wishes);
  } else if (isOnline(game)) {
    try {
      const s = await getSession();
      const r = s ? await rpc(s, 'my_themes', {}) : null;
      if (r && Array.isArray(r.owned)) {
        owned = new Set([...FREE_THEMES, ...r.owned]);
        sources = r.sources || {};
        if (typeof r.coins === 'number') game.state.coins = r.coins;
      }
      const w = await myWishes();
      if (Array.isArray(w)) wishes = new Set(w.filter((x) => String(x).startsWith('theme:')).map((x) => x.slice(6)));
    } catch {} // 서버에 아직 schema-23 이 없으면 무료 3종만
  }
  loadedAt = Date.now();
}
// 열려 있는 홈피 창의 테마 줄을 지금 보유 목록으로 다시 그림 (줄마다 .th-row-mark 표시)
export function refreshThemeRows() {
  for (const m of document.querySelectorAll('.th-row-mark')) {
    const row = m.parentElement;
    const cur = row.querySelector('[data-a=theme].on')?.dataset.v || lastGame?.home?.data?.theme || 'ribbon_pink';
    row.innerHTML = themeButtonsHtml(cur);
  }
}
export const ownsTheme = (id) => owned.has(id);

// 홈피 창의 테마 줄 (home.js mineHtml 에서 씀): 가진 것 = data-a="theme" (원래대로 저장), 잠긴 코인 테마 = data-a="theme-shop"
export function themeButtonsHtml(current, game) {
  if (game) loadOwnedThemes(game); // 30초 캐시 — 다음에 열 때 산 테마가 바로 보임
  const list = THEME_LIST.filter((t) => shown(t) && (t.tier === 'free' || (t.tier === 'coin' && !t.soon) || owned.has(t.id)));
  return (
    '<span class="th-row-mark" hidden></span>' +
    list
      .map((t) =>
        owned.has(t.id)
          ? `<button data-a="theme" data-v="${t.id}" class="${current === t.id ? 'on' : ''}">${t.emoji} ${esc(t.name)}</button>`
          : `<button data-a="theme-shop" data-v="${t.id}" class="th-locked" title="테마 상점에서 사기">🔒 ${t.emoji} ${esc(t.name)} <small>${priceOf(t).toLocaleString()}💰</small></button>`,
      )
      .join('') + '<button data-a="theme-shop" class="th-shop-btn">🎨 테마 상점</button>'
  );
}

// ── 상점 화면 ──
let shopEl = null;
const TABS = [
  ['free', '무료'],
  ['coin', '💰 코인 테마'],
  ['premium', RUBY_SHOWN ? '💎 고급 테마' : '✨ 고급 테마'],
];

export async function openThemeShop(game, focusId) {
  if (shopEl) return;
  const focus = focusId ? themeOf(focusId) : null;
  const st = { tab: focus ? (focus.tier === 'season' ? 'free' : focus.tier) : 'free', msg: '' };
  const el = document.createElement('div');
  el.id = 'theme-shop';
  el.innerHTML = '<div class="ts-box" role="dialog" aria-label="테마 상점"></div>';
  document.body.appendChild(el);
  document.body.classList.add('theme-shop-open');
  shopEl = el;
  const box = el.querySelector('.ts-box');
  const current = () => game.home?.data?.theme || 'ribbon_pink';
  const paint = () => {
    refreshRuby(game); // 💎 30초에 한 번 서버 합계
    const list = tabOrder(THEME_LIST.filter((t) => shown(t) && (st.tab === 'free' ? t.tier === 'free' || t.tier === 'season' : t.tier === st.tab))); // 시즌 한정은 '무료' 탭 (받으면 🎁 받은 테마)
    if (st.tab === 'premium') probePhotos(list.flatMap((t) => t.demo || []), () => shopEl === el && paint());
    box.innerHTML = `<div class="ts-head"><b>🎨 테마</b><span class="ts-coins">💰 ${(game.state.coins || 0).toLocaleString()}${rubyHtml(game)}</span><button class="ts-x" data-a="close" aria-label="닫기">✕</button></div>
      <div class="ts-tabs">${TABS.map(([k, n]) => `<button data-tab="${k}" class="${st.tab === k ? 'on' : ''}">${n}</button>`).join('')}</div>
      ${st.tab === 'premium' ? '<p class="ts-note">' + (RUBY_SHOWN ? '💎' : '✨') + ' 고급 테마는 방 그림 + 🎁 테마 전용 보너스 소품 5개 세트예요. 사진을 넘겨 보고, [사용해 보기]로 1분 동안 내 방에 입혀 봐요!</p>' : ''}
      <div class="ts-grid">${list.map((t) => card(t)).join('')}</div>
      ${st.msg ? `<div class="ts-msg">${st.msg}</div>` : ''}
      <p class="ts-foot">테마 = 홈피 색 + 방 벽지·바닥${st.tab === 'premium' ? ' · 사진은 게임 안에서 찍은 화면이에요' : ''}</p>`;
    if (focus) box.querySelector(`[data-card="${focus.id}"]`)?.scrollIntoView({ block: 'nearest' });
  };
  // 💎 루비 단추: RUBY_BUY 꺼짐 = '(준비 중)' · 켜짐 = [💎 49 구매] → 한 번 더 [💎 49 결제하기] (진짜 돈이라 두 번 누름)
  const rubyBtn = (t) => {
    if (!RUBY_SHOWN) return '';
    const rb = t.ruby || PREMIUM_RUBY;
    if (!RUBY_BUY) return `<button disabled title="루비 준비 중">💎 ${rb} (준비 중)</button>`;
    if (st.rubyAsk === t.id) return `<button class="main ts-ruby" data-a="buyruby" data-v="${t.id}">💎 ${rb} 결제하기</button><button data-a="rubyno" data-v="${t.id}">그만두기</button>`;
    return `<button class="ts-ruby" data-a="rubyask" data-v="${t.id}">💎 ${rb} 구매</button>`;
  };
  const card = (t) => {
    const has = owned.has(t.id);
    const on = current() === t.id;
    const wished = wishes.has(t.id);
    const [a, b, c] = t.colors;
    let status = '', btns = '';
    if (has) {
      status = t.tier === 'free' ? '무료' : sources[t.id] === 'season' || t.tier === 'season' ? '🎁 받은 테마' : '✅ 가진 테마';
      btns = on ? '<button class="ts-on" disabled>✅ 쓰는 중</button>' : `<button class="main" data-a="apply" data-v="${t.id}">적용하기</button>`;
    } else if (t.soon) {
      status = '🌸 곧 나와요 · 그림 준비 중';
      btns = '<button disabled>곧 나와요</button>';
    } else if (t.tier === 'coin') {
      status = `${priceOf(t).toLocaleString()}💰`;
      btns = `<button class="main" data-a="buy" data-v="${t.id}">구매하기</button><button data-a="try" data-v="${t.id}">사용해 보기</button>`; // 12/13: 두 버튼만
    } else if (t.tier === 'premium') {
      const ready = premiumReady(t);
      status = RUBY_SHOWN ? `💎${t.ruby || PREMIUM_RUBY} / 💰${priceOf(t).toLocaleString()}` : `💰${priceOf(t).toLocaleString()}`;
      btns = ready
        ? `<button class="main" data-a="buy" data-v="${t.id}">💰 ${priceOf(t).toLocaleString()} 구매하기</button>${rubyBtn(t)}<button data-a="try" data-v="${t.id}">사용해 보기</button>`
        : `<button class="main" disabled title="보너스 소품·사진 준비 중">🎁 준비 중</button><button data-a="try" data-v="${t.id}">사용해 보기</button>`;
    } else {
      status = '🏆 시즌 주제상 보상';
      btns = `<button data-a="try" data-v="${t.id}">사용해 보기</button>`;
    }
    if (t.tier === 'premium' && t.demo) return premiumCard(t, has, on, status, btns);
    return `<div class="ts-card${on ? ' on' : ''}${has ? '' : ' locked'}" data-card="${t.id}">
      <div class="ts-sw" style="--a:${a};--b:${b};--c:${c}"><span class="ts-em">${t.emoji}</span><i>${t.emoji}</i><i>${t.emoji}</i><i>${t.emoji}</i>${has || t.tier === 'free' ? '' : '<span class="ts-lock">🔒</span>'}</div>
      <b>${esc(t.name)}</b><small>${esc(t.desc || status)}</small>${t.desc ? `<small>${esc(status)}</small>` : ''}
      <div class="ts-btns">${btns}</div></div>`;
  };
  // 💎 고급 카드: 사진 3장 (st.pic[id] = 지금 몇 번째) · ◀ ▶ · 누르면 크게 보기
  st.pic ||= {};
  const PIC_NAME = ['소품까지 놓은 방', '빈 방', '보너스 소품 5개'];
  const premiumCard = (t, has, on, status, btns) => {
    const i = st.pic[t.id] || 0;
    const names = (t.bonus || []).map((c) => ROOM_ITEMS[c]?.name).filter(Boolean);
    const ok = bonusOk(t);
    return `<div class="ts-card ts-prem${on ? ' on' : ''}${has ? '' : ' locked'}" data-card="${t.id}">
      <div class="ts-pt"><b>${t.emoji} ${esc(t.name)}</b><small>${esc(has ? (sources[t.id] === 'legacy_free' ? '✅ 계속 쓰는 테마' : '✅ 가진 테마') : status)}</small></div>
      <div class="ts-pics">
        <img src="${t.demo[i]}" alt="${esc(t.name)} ${PIC_NAME[i]}" data-a="zoom" data-v="${t.id}" draggable="false">
        <button class="ts-prev" data-a="pic" data-v="${t.id}" data-d="-1" aria-label="이전 사진">◀</button>
        <button class="ts-next" data-a="pic" data-v="${t.id}" data-d="1" aria-label="다음 사진">▶</button>
        <span class="ts-pn">${PIC_NAME[i]} · ${i + 1}/3</span>
      </div>
      <p class="ts-bonus">${ok ? `🎁 보너스 소품 5개 포함: ${names.map(esc).join(' · ')}` : '🎁 보너스 소품 준비 중'}</p>
      ${ok ? '<p class="ts-bonus2">📷 사진 속 소품은 전부 이 세트에 들어 있어요 · 테마 전용 (따로 안 팔아요)</p>' : ''}
      <div class="ts-btns">${btns}</div></div>`;
  };
  const zoom = (t) => {
    const z = document.createElement('div');
    z.className = 'ts-zoom';
    const i = st.pic[t.id] || 0;
    z.innerHTML = `<div class="ts-zoom-in"><img src="${t.demo[i]}" alt=""></div><button class="ts-zoom-x" aria-label="닫기">✕</button>`;
    z.onclick = (e) => {
      e.stopPropagation();
      if (e.target.closest('.ts-zoom-x') || e.target === z || e.target.classList.contains('ts-zoom-in')) z.remove();
    };
    el.appendChild(z);
  };
  const close = () => {
    el.remove();
    shopEl = null;
    refreshThemeRows();
    document.body.classList.remove('theme-shop-open');
    removeEventListener('keydown', onKey, true);
  };
  const onKey = (e) => {
    if (e.code === 'Escape' && shopEl) {
      e.stopImmediatePropagation();
      close();
    }
  };
  addEventListener('keydown', onKey, true);
  el.onclick = async (e) => {
    if (e.target === el) return close();
    const tab = e.target.closest('[data-tab]')?.dataset.tab;
    if (tab) {
      st.tab = tab;
      st.msg = '';
      return paint();
    }
    const btn = e.target.closest('[data-a]');
    if (!btn) return;
    const a = btn.dataset.a;
    const id = btn.dataset.v;
    if (a === 'close') return close();
    if (a === 'pic') {
      st.pic[id] = ((st.pic[id] || 0) + Number(btn.dataset.d) + 3) % 3;
      return paint();
    }
    if (a === 'zoom') return zoom(themeOf(id));
    if (a === 'apply') {
      const ok = await applyTheme(game, id);
      if (ok) {
        st.msg = `✅ ${esc(themeOf(id).name)} 테마로 바꿨어요`;
        paint();
      }
      return;
    }
    if (a === 'try') {
      close();
      return tryOn(game, id);
    }
    if (a === 'wish') {
      await toggleWish(game, id);
      return paint();
    }
    if (a === 'rubyask' || a === 'rubyno') {
      st.rubyAsk = a === 'rubyask' ? id : null;
      st.msg = a === 'rubyask' ? `💎 루비 ${themeOf(id).ruby || PREMIUM_RUBY}개로 ${esc(themeOf(id).name)} 테마를 살까요?` : '';
      return paint();
    }
    if (a === 'buyruby') {
      btn.disabled = true;
      st.rubyAsk = null;
      const r = await buyTheme(game, id, 'ruby');
      st.msg = r.msg;
      if (r.ok) await applyTheme(game, id);
      return paint();
    }
    if (a === 'buy') {
      btn.disabled = true;
      const r = await buyTheme(game, id);
      st.msg = r.msg;
      if (r.ok) await applyTheme(game, id); // 산 뒤 바로 적용 (21번 5번 완료 기준)
      return paint();
    }
  };
  paint();
  await loadOwnedThemes(game, true);
  if (shopEl === el) paint();
  legacyToast(game);
}
// 🖤 블랙 갸루를 무료일 때부터 쓰던 사람(서버 legacy_free) — 한 번만 안내 (기획 30번 3장)
function legacyToast(game) {
  if (sources.black_gyaru !== 'legacy_free' || localStorage.getItem('garu-legacy-black-toast')) return;
  localStorage.setItem('garu-legacy-black-toast', '1');
  game.toast?.('🖤 블랙 갸루가 고급 테마가 됐어! 너는 계속 쓸 수 있어 💖');
}

// 적용: 내 홈피 저장(home_set — 서버가 보유 확인) + 홈피·방에 바로
async function applyTheme(game, id) {
  const h = game.home;
  if (!h?.data || !h.mine) {
    game.toast('🏠 내 방에 가면 바꿀 수 있어요');
    game.goRoom?.();
    return false;
  }
  const r = await h.save({ theme: id });
  if (r) h.applyTheme();
  return !!r;
}

async function buyTheme(game, id, via = 'coin') {
  const t = themeOf(id);
  const price = priceOf(t);
  if (t.tier === 'premium' && !premiumReady(t)) return { error: 'not_ready', msg: '🎁 보너스 소품·사진이 준비되면 살 수 있어요' };
  if (via === 'ruby' && (!RUBY_BUY || t.tier !== 'premium')) return { error: 'ruby_not_ready', msg: ecoErrText('ruby_not_ready') };
  if (via === 'ruby' && useMock(game)) return { error: 'need_online', msg: '💎 루비 구매는 서버에 연결되면 할 수 있어요' }; // 루비는 이 기기에서 흉내 내지 않음
  if (useMock(game)) {
    const coins = game.state.coins || 0;
    if (coins < price) return { error: 'no_money', msg: noMoneyMsg(coins, price) };
    game.state.coins = coins - price;
    for (const c of t.bonus || []) game.onRoomBought?.(c); // 🎁 보너스 소품 (개발용: 이 기기에서만)
    const db = mockDb();
    db.owned = [...new Set([...db.owned, id])];
    mockSave(db);
    owned.add(id);
    game.changed?.();
    return { ok: true, msg: `🎉 ${esc(t.name)} 테마를 샀어요! (🧪 개발용: 이 기기에서만)` };
  }
  const r = await pay(game, 'eco_buy_theme', via === 'ruby' ? { id, pay: 'ruby' } : { id }, () => ({ error: 'need_online' }));
  if (r.ok) {
    owned.add(id);
    sources[id] = via;
    // 🎁 서버가 같은 거래 안에 보너스 소품을 넣어 줌 (schema-42) → 꾸미기 소품함 가진 수
    for (const c of r.bonus || []) game.onRoomBought?.(c);
    return { ok: true, msg: `🎉 ${esc(t.name)} 테마를 샀어요!${(r.bonus || []).length ? ' 🎁 보너스 소품 ' + r.bonus.length + '개는 꾸미기·소품함에 있어요' : ''}` };
  }
  if (via === 'ruby' && notDeployed(r)) return { error: 'ruby_not_ready', msg: ecoErrText('ruby_not_ready') }; // schema-64 적용 전
  if (r.error === 'no_ruby') return { error: r.error, msg: `💎 루비가 모자라요 (지금 ${(r.ruby || 0).toLocaleString()} / ${r.price || t.ruby || PREMIUM_RUBY})` };
  if (r.error === 'no_money') return { error: r.error, msg: noMoneyMsg(r.coins ?? game.state.coins, r.price || price) };
  if (r.error === 'owned') {
    owned.add(id);
    return { error: r.error, msg: '이미 가진 테마예요 ✅' };
  }
  if (r.error === 'not_for_sale') return { error: r.error, msg: '코인으로 살 수 없는 테마예요' };
  return { error: r.error, msg: esc(r.msg || ecoErrText(r.error)) };
}
const noMoneyMsg = (coins, price = THEME_PRICE) => `💸 코인이 모자라요 (지금 ${(coins || 0).toLocaleString()}💰 / ${price.toLocaleString()}💰)`;

async function toggleWish(game, id) {
  if (useMock(game)) {
    const db = mockDb();
    db.wishes = db.wishes.includes(id) ? db.wishes.filter((x) => x !== id) : [...db.wishes, id];
    mockSave(db);
    wishes = new Set(db.wishes);
    return;
  }
  const r = await wishToggle(`theme:${id}`);
  if (r?.error) return game.toast(r.error === 'login' ? '✏️ 닉네임을 정하면 찜할 수 있어요' : '찜하지 못했어요 — 잠시 뒤 다시 해 주세요');
  if (r.on) wishes.add(id);
  else wishes.delete(id);
  game.toast(r.on ? '💗 찜했어요' : '찜을 풀었어요');
}

// ✨ 사용해 보기 (체험 모드 trial.js): 내 방·홈피 색에 60초 → 위 띠·아래 막대 [구매하기] [그만하기] → 원래 테마로
// 체험 중 저장·사진·스토리·투표는 trial.js trialBlocked 로 막힘 (home.save · openPhoto · openStory · feed.vote)
async function tryOn(game, id) {
  const t = themeOf(id);
  if (game.mapId !== 'room' || game.roomOwner) {
    game.goRoom?.();
    const until = Date.now() + 6000;
    while (Date.now() < until && !(game.mapId === 'room' && !game.roomOwner && game.mode === 'play')) await new Promise((r) => setTimeout(r, 200));
  }
  document.body.dataset.homeTheme = id; // 색 + (그림 없는 테마면) 배경 임시 색은 위 MutationObserver
  if (t.art) room2d.setTheme(id);
  const canBuy = !owned.has(id) && ((t.tier === 'coin' && !t.soon) || (t.tier === 'premium' && premiumReady(t)));
  startTrial({
    kind: 'theme',
    id,
    name: `${t.emoji} ${t.name}`,
    ms: TRY_MS,
    toast: (m) => game.toast(m),
    buyLabel: `💰 ${priceOf(t).toLocaleString()} 구매하기`,
    onBuy: canBuy ? () => buyTheme(game, id) : null,
    onBought: () => applyTheme(game, id),
    onEnd: (why) => {
      game.home?.applyTheme(); // 내 원래 테마로
      if (why === 'stop' || why === 'time') openThemeShop(game, id);
    },
  });
}
