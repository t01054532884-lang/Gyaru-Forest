// 📺 광고 보상 흐름 (기획 44) — 버튼 하나 = adButtonHtml(place), 누르면 watchAd
// ① 서버 ad_start(place, plat) → 표 번호(nonce)·오늘 남은 횟수 (상한이면 limit)
// ② 광고 (src/ads.js) — 끝까지 안 보면 보상·횟수 없음
// ③ 토스·웹 시험: ad_claim(nonce) (서버가 15초·5분·1번만 확인) / iOS: AdMob SSV → Worker → 서버가 지급 → ad_claim 은 '받았는지' 확인만 (몇 번 다시 물어봄)
// ④ 코인·영양제는 서버 값으로 다시 (eco_state) · 버튼들 '오늘 n/5' 새로
import { ads, AD_PLACES } from './ads.js';
import { adStart, adClaim, adToday, ecoState, applyEco, isOnline, ecoErrText } from './eco.js';
import { getSession, myAccount } from './auth.js';

const used = { shop: 0, boost: 0, daily2x: 0 }; // 오늘 받은 횟수 (서버 ad_today 값)
let game = null, busy = false, day = '';
// 버튼은 서버가 켜졌을 때만 (schema-58 적용 전엔 ad_today 가 없음 → 안 보임) · 토스판은 '토스로 로그인한 계정'만 (schema-58 보강: toss_only)
let serverOk = false;
const kstDay = () => new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);

export function initAdReward(g) {
  game = g;
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-ad]');
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    watchAd(b.dataset.ad);
  }, true);
  refreshAdCounts();
}

// 서버에서 오늘 횟수 (날짜가 바뀌면 0부터)
export async function refreshAdCounts() {
  if (!game || !isOnline(game) || !Object.keys(AD_PLACES).some((p) => ads.supported(p))) return;
  const r = await adToday();
  if (r.error) { serverOk = false; return; }
  if (ads.plat === 'toss') {
    const a = await myAccount().catch(() => null);
    if (!a?.providers?.includes('toss')) { serverOk = false; return; }
  }
  serverOk = true;
  for (const p of Object.keys(used)) used[p] = r[p] || 0;
  day = kstDay();
  paintAdButtons();
}

// 버튼 HTML (이 판에 광고가 없으면 '' — 웹 출시본·광고 ID 없는 토스 빌드)
// daily2x 는 오늘 첫 활동 보상을 받은 뒤에만 (main.js dailyFirst 알림 안)
export function adButtonHtml(place, cls = 'soft') {
  if (!serverOk || !ads.supported(place)) return '';
  return `<button class="${cls} ad-btn" data-ad="${place}">${btnText(place)}</button>`;
}
function btnText(place) {
  const m = AD_PLACES[place], n = day === kstDay() ? used[place] : 0;
  if (n >= m.max) return `📺 오늘 광고 보상 끝 (${m.max}/${m.max})`;
  return `${m.label} <small>(오늘 ${n}/${m.max})</small>`;
}
export function paintAdButtons() {
  document.querySelectorAll('[data-ad]').forEach((b) => {
    const p = b.dataset.ad, m = AD_PLACES[p];
    b.innerHTML = btnText(p);
    const n = day === kstDay() ? used[p] : 0;
    b.disabled = n >= (m?.max || 0);
    b.classList.toggle('dim', !ads.ready(p));
    b.title = ads.ready(p) ? '광고를 끝까지 보면 보상' : '지금은 볼 광고가 없어요';
  });
}

export async function watchAd(place) {
  if (!game || busy || !AD_PLACES[place]) return;
  if (!isOnline(game)) return game.toast('📺 광고 보상은 로그인하면 받을 수 있어요');
  if (!ads.ready(place)) return game.toast('📺 지금은 볼 광고가 없어요 · 조금 뒤에 다시 눌러 봐요');
  busy = true;
  try {
    const t = await adStart(place, ads.plat);
    if (t.error) {
      if (t.error === 'limit') { used[place] = AD_PLACES[place].max; paintAdButtons(); return game.toast('📺 오늘 이 광고 보상은 다 받았어요 · 내일 또 만나요 🌙'); }
      if (t.error === 'toss_only') return game.toast('📺 토스로 로그인하면 광고 보상을 받을 수 있어요');
      if (t.error === 'wait') return game.toast('📺 조금 뒤에 다시 볼 수 있어요 (1분)');
      if (t.error === 'no_daily') return game.toast('🌞 오늘 첫 활동 보상을 먼저 받아요 (방 저장·정원 수확)');
      return game.toast(ecoErrText(t.error));
    }
    const s = ads.plat === 'ios' ? await getSession() : null;
    const res = await ads.show(place, s ? { userId: s.user?.id, customData: t.nonce } : undefined);
    if (res === 'cancelled') return game.toast('📺 끝까지 봐야 보상을 받아요');
    if (res !== 'rewarded') return game.toast('📺 지금은 볼 광고가 없어요 · 조금 뒤에 다시 눌러 봐요');
    // 보상 받기 — iOS 는 AdMob 서버 확인이 오기까지 조금 기다림
    let c = await adClaim(t.nonce);
    for (let i = 0; c.pending && i < 8; i++) {
      await new Promise((r) => setTimeout(r, 1500));
      c = await adClaim(t.nonce);
    }
    if (c.pending) return game.toast('📺 보상을 확인하고 있어요 · 잠시 뒤 코인이 들어와요');
    if (c.error) return game.toast(c.error === 'too_fast' ? '📺 광고를 끝까지 봐야 해요' : ecoErrText(c.error));
    used[place] = c.used ?? used[place] + 1;
    day = kstDay();
    const st = await ecoState();
    if (!st.error) applyEco(game, st);
    game.changed?.();
    game.toast(AD_PLACES[place].done);
    dispatchEvent(new CustomEvent('garu-ad-done', { detail: place })); // 상점·가든 화면이 코인·영양제 다시 그림
  } finally {
    busy = false;
    paintAdButtons();
  }
}

// 🌞 오늘 첫 활동 보상 받은 직후: '📺 광고 보고 한 번 더 받기' 작은 카드 (12초 뒤 사라짐 · 광고 없는 판은 안 나옴)
export function offerDaily2x(amount, boosts) {
  if (!serverOk || !ads.supported('daily2x')) return;
  document.getElementById('ad-daily')?.remove();
  const d = document.createElement('div');
  d.id = 'ad-daily';
  d.style.cssText = 'position:fixed;left:50%;bottom:110px;transform:translateX(-50%);z-index:60;background:#fff;border:2px solid #ff9ec4;border-radius:16px;padding:10px 12px;box-shadow:0 6px 18px rgba(224,48,126,.25);display:flex;gap:8px;align-items:center;font-size:13px;color:#7a3a5a;max-width:92vw';
  d.innerHTML = `<span>🌞 오늘 첫 활동 +${amount}💰 · 🧪+${boosts}</span>${adButtonHtml('daily2x', 'main')}<button class="soft" data-x="1" aria-label="닫기">✕</button>`;
  document.body.appendChild(d);
  paintAdButtons();
  const off = () => d.remove();
  d.querySelector('[data-x]').onclick = off;
  addEventListener('garu-ad-done', off, { once: true });
  setTimeout(off, 12000);
}
