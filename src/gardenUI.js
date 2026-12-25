// 🌷 가든 화면 (기획 13번 3장·6장·9장, 서버 docs/server-api.md '가든')
// - 남은 시간은 서버 응답의 now·ready_at 기준 + 받은 뒤 흐른 시간(performance.now) — 기기 시계는 안 씀
// - 반짝 여부는 다 자라기 전엔 서버가 null → 화면도 모름
// - 납품은 가방에 있는 개수까지만 (서버가 다시 확인)
// - 튜토리얼 5단계(심기→물→영양제)·6단계(수확→납품)는 이 화면 안 말풍선·반짝 버튼으로 안내
import { getSession, rpc } from './auth.js';
import { adButtonHtml } from './adReward.js';
import { GARDEN_CROPS, GARDEN_RULES as R } from './garden.js';
import { gi, itemIcon } from './icons.js';
import { tierPay, tierRate } from './items.js';
import { Garden2D, gardenArt, setGardenTheme, GARDEN_THEME_DIR } from './garden2d.js';
import { startTrial, endTrial, trialActive } from './trial.js';
import { RUBY_SHOWN } from './platform.js';
import { setRuby } from './ruby.js'; // 🌷 화분은 2D 아이소 화면에 (12/14, 3D 베란다 대신)
// 🖼️ 작물은 모두 그림 아이콘(item-<id>, 반짝이는 -shiny) — 그림이 없는 작물만 이모지 (관리자팀 12/23)
const cIc = (id, shiny = false) => { const c = GARDEN_CROPS[id]; if (!c) return ''; const n = itemIcon(id, shiny); return n ? gi(n, c.icon) : c.icon; };

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`;
};
// 🎨 가든 테마 (기획 34 · schema-51): 혜택은 '가진 것 중 가장 좋은 것'(서버 g_tier) · 체험 1분은 화면만(혜택 ✕)
const GTHEMES = [
  { id: 'garden_rose', name: '🌸 로즈', perk: '기본 정원 (무료)' },
  { id: 'garden_tropical', name: '🌺 트로피컬', coin: 3000, perk: '💧 물 주면 남은 시간 40%↓ (기본 30%) · 전용 씨앗 🌺 히비스커스' },
  { id: 'garden_neon', name: '💗 네온', coin: 20000, ruby: 49, perk: '트로피컬 혜택 전부 + 🌱 성장 10% 빨라짐 · 🧪 매일 영양제 1개(3개까지 모아 둠) · 전용 씨앗 💗 네온 로즈 · ✨ 반짝 꽃 10%' },
];
const plain = (t) => t.replace(/\p{Extended_Pictographic}\uFE0F?\s*/gu, ''); // 기본 확인 창은 이모지를 그림으로 못 바꿔서 글자만
const GT_TRY_MS = 60000;
const gtThumb = (id) => `/garden/${GARDEN_THEME_DIR[id] ? GARDEN_THEME_DIR[id] + '/' : ''}garden-bg.webp`;
const GT_ERR = { no_money: '💸 코인이 모자라요', owned: '이미 가진 테마예요 ✅', not_for_sale: '지금은 살 수 없는 테마예요', bad_pay: '결제 방법이 이상해요', not_owned: '아직 안 가진 테마예요', unknown: '모르는 테마예요', login: '서버에 연결되면 테마를 바꿀 수 있어요', no_ruby: '💎 루비가 모자라요', ruby: '💎 루비가 모자라요' };
// 9장 오류 문구
const ERR = {
  unknown_crop: '모르는 씨앗이에요', bad_plot: '아직 안 열린 칸이에요', occupied: '이미 심겨 있어요', coins: '💸 돈이 모자라요',
  empty: '빈 화분이에요', ready: '벌써 다 폈어! ✂️ 수확하자', not_ready: '아직 덜 폈어요 🌱',
  plot_max: '이 칸엔 영양제 다 썼어 (2/2)', no_boost: '영양제가 없어 — 🛒 40💰에 살 수 있어',
  not_owned: '가방에 그만큼 없어요', garden_cap: '오늘 납품 끝 💐 남은 꽃은 가방에 넣어 둘게', daily_cap: '오늘은 더 팔 수 없어요',
  max: '정원이 최대(20칸)예요', qty: '개수가 이상해요', login: '서버에 연결되면 정원이 열려요',
};
async function call(fn, body = {}) {
  const s = await getSession();
  if (!s) return { error: 'login' };
  try {
    const r = await rpc(s, fn, body);
    return r && typeof r === 'object' ? r : { error: String(r || 'empty') };
  } catch (e) {
    return { error: String(e?.message || 'server') };
  }
}

const GD_BULK_CSS = `
.gd-big .gd-lb{white-space:nowrap;letter-spacing:-.3px}
.gd-big.gd-dim{opacity:.45;filter:saturate(.4)}
.gd-plant{display:grid;gap:8px}
.gd-plant .gd-act{width:100%;box-sizing:border-box;font-size:16px;padding:6px 12px;min-height:43px}
.gd-plant .gd-note{margin:0;font-size:12px;line-height:1.4;text-align:center;color:#8a5a7a}
.gd-coin{width:18px;height:18px;vertical-align:-3px;margin:0 2px 0 4px}
@media (max-height:640px) and (max-width:760px){.gd-plant{gap:6px}.gd-plant .gd-act{font-size:14px;padding:3px 10px;min-height:32px}}
@media (max-width:360px){.gd-big .gd-lb{font-size:13px;letter-spacing:-.6px}}
`;
export class GardenUI {
  constructor(game) {
    this.game = game;
    addEventListener('garu-ad-done', (e) => e.detail === 'boost' && this.isOpen && this.refresh()); // 📺 광고 영양제 → 다시
    this.st = null;
    this.sel = -1;
    this.selling = false;
    this.busy = false;
    const el = document.createElement('div');
    el.id = 'garden';
    el.className = 'hidden';
    // 🌷 12/14 제작자 시안 4번 배치: 격자(garden2d 캔버스)가 메인 · 위 = 정보·납품·?·✕ · 아래 = 큰 버튼 3개(씨앗·물주기·수확)
    //   시트(심기·물·영양제·납품 고르기)는 필요할 때만: PC 오른쪽 · 폰 버튼 위 — 격자는 남은 곳에 맞춰 작아짐 (안 가림)
    el.innerHTML = `<div class="gd-head"><span class="gd-coins"></span><span class="gd-info"></span><button class="gd-sell">💐 납품</button><button class="gd-theme" title="정원 테마">🎨</button><button class="gd-help" title="도움말"><b>?</b></button><button class="gd-x" title="닫기">✕</button></div>
      <div class="gd-tip hidden"></div>
      <div class="gd-sheet hidden"><button class="gd-shx" title="닫기">✕</button><div class="gd-sbody"></div></div>
      <div class="gd-foot"><button class="gd-big gd-seed"><img class="ic" src="${gardenArt('btn-seed')}" alt=""><span class="gd-lb">씨앗</span></button><button class="gd-big gd-water"><img class="ic" src="${gardenArt('btn-water')}" alt=""><span class="gd-lb">물주기</span></button><button class="gd-big gd-all"><img class="ic" src="${gardenArt('btn-harvest')}" alt=""><span class="gd-lb">수확</span></button></div>`;
    if (!document.getElementById('gd-bulk-css')) {
      const st = document.createElement('style');
      st.id = 'gd-bulk-css';
      st.textContent = GD_BULK_CSS;
      document.head.appendChild(st);
    }
    document.body.appendChild(el);
    this.el = el;
    this.g2d = new Garden2D(this);
    const q = (s) => el.querySelector(s);
    q('.gd-x').onclick = () => this.close();
    q('.gd-help').onclick = () => this.help();
    q('.gd-theme').onclick = () => this.themeSheet();
    q('.gd-all').onclick = () => {
      if (this.busy) return;
      if (!this.readyPlots().length) return this.game.toast('아직 다 핀 꽃이 없어요');
      this.act('garden_harvest_all', {}, (r) => this.afterHarvest(r));
    };
    q('.gd-sell').onclick = () => this.sellSheet();
    q('.gd-seed').onclick = () => this.seedBtn();
    q('.gd-water').onclick = () => this.waterBtn();
    q('.gd-shx').onclick = () => {
      this.sel = -1;
      this.selling = false;
      this.themeOpen = false;
      this.render();
      this.showSheet(false);
    };
    q('.gd-sheet').onclick = (e) => {
      const b = e.target.closest('[data-do]');
      if (b && !b.disabled) this.doAction(b.dataset.do, b.dataset);
    };
  }

  get isOpen() {
    return !this.el.classList.contains('hidden');
  }

  async open() {
    const g = this.game;
    if (g.needNick) return g.nickUI.open('정원은 서버에 내 화분을 기록해서 닉네임이 필요해요 🌷');
    if (!g.net?.opts) return g.toast('🌷 정원은 서버에 연결되면 열려요');
    if (g.mode !== 'play' || g.mapId !== 'room' || g.roomOwner) return;
    g.mode = 'garden';
    g.curMap.gardenView = true;
    document.body.classList.add('garden-open');
    this.el.classList.remove('hidden');
    this.g2d.show();
    await this.refresh();
    await this.loadTheme();
    clearInterval(this.timer);
    this.timer = setInterval(() => this.tick(), 500);
    this.tutorialStep();
  }

  close() {
    if (trialActive()?.kind === 'gtheme') endTrial('leave');
    this.themeOpen = false;
    this.el.classList.add('hidden');
    this.g2d.hide();
    document.body.classList.remove('garden-open');
    clearInterval(this.timer);
    const g = this.game;
    if (g.curMap) g.curMap.gardenView = false;
    if (g.mode === 'garden') g.mode = 'play';
    this.sel = -1;
  }

  // ── 서버 시각 기준 남은 시간 ──
  remain(i) {
    const p = this.plot(i);
    if (!p?.crop) return 0;
    return Date.parse(p.ready_at) - (this.serverNow + (performance.now() - this.t0));
  }
  total(i) {
    const p = this.plot(i);
    return p?.crop ? Date.parse(p.ready_at) - Date.parse(p.planted_at) : 1;
  }
  plot(i) {
    return (this.st?.plots || []).find((p) => p.plot === i && p.crop);
  }

  async refresh() {
    const st = await call('garden_state');
    if (st.error) {
      this.game.toast('🌷 ' + (ERR[st.error] || '정원을 못 불러왔어요'));
      return;
    }
    this.setState(st);
  }

  setState(st) {
    this.st = st;
    st.gtier = this.ts?.tier || 0; // 테마 전용 씨앗·물 미리 보기
    this.serverNow = Date.parse(st.now);
    this.t0 = performance.now();
    if (typeof st.coins === 'number') {
      this.game.state.coins = st.coins;
      this.game.ui.updateHUD();
    }
    this.render();
  }

  // 1초마다: 남은 시간 글자·3D 모양만 다시
  tick() {
    if (!this.st) return;
    this.footCounts();
    this.el.querySelectorAll('[data-rem]').forEach((s) => {
      const r = this.remain(Number(s.dataset.rem));
      s.textContent = r > 0 ? fmt(r) : '다 폈다! 🌼';
    });
    // 막 다 자란 칸이 생기면 (서버가 반짝 여부를 알려 주도록) 다시 불러오기
    const justReady = (this.st.plots || []).some((p) => p.crop && !p.ready && this.remain(p.plot) <= 0);
    if (justReady && !this.busy && performance.now() - (this.lastAuto || 0) > 3000) {
      this.lastAuto = performance.now();
      this.refresh().then(() => this.tutorialStep());
    }
  }

  render() {
    const st = this.st;
    if (!st) return;
    const bagN = Object.values(st.bag || {}).reduce((a, n) => a + n, 0);
    const t = this.tiers();
    const sellInfo = t
      ? (t.rate > 0 ? `💐 지금 ${Math.round(t.rate * 100)}% · 오늘 ${t.base}/${t.end}` : '💐 오늘 납품 끝')
      : `💐 오늘 ${st.sell_left ?? R.sellCapPerDay}${st.sell_cap ? '/' + st.sell_cap : ''}💰 남음`;
    this.el.querySelector('.gd-coins').textContent = `💰 ${(this.game.state.coins || 0).toLocaleString()}`; // 방 카드 대신 (가든에선 숨김)
    this.el.querySelector('.gd-info').innerHTML = `칸 ${st.slots} · 🧪 ${st.boosts || 0} · 👜 ${bagN} · ${sellInfo}`;
    this.footCounts();
    this.renderSheet(); // 화분 그림은 garden2d 가 매 프레임 그림
  }

  // 12/23 제작자: 한꺼번에 하는 버튼이 있는 줄 몰랐음 → 아래 버튼에 '모두 수확 7' · '모두 물주기 3' 개수 · 0개면 흐리게
  readyPlots() {
    return (this.st?.plots || []).filter((p) => p.crop && this.remain(p.plot) <= 0).map((p) => p.plot);
  }
  waterPlots() {
    return (this.st?.plots || []).filter((p) => p.crop && !p.watered && this.remain(p.plot) > 0).map((p) => p.plot);
  }
  emptyPlots() {
    const out = [];
    for (let i = 0; i < (this.st?.slots || 0); i++) if (!this.plot(i)) out.push(i);
    return out;
  }
  footCounts() {
    const set = (sel, n, word) => {
      const b = this.el.querySelector(sel);
      if (!b) return;
      const t = n ? `모두 ${word} ${n}` : word;
      const lb = b.querySelector('.gd-lb');
      if (lb.textContent !== t) lb.textContent = t;
      b.classList.toggle('gd-dim', !n || !!this.planting);
    };
    set('.gd-all', this.readyPlots().length, '수확');
    set('.gd-water', this.waterPlots().length, '물주기');
    this.el.querySelector('.gd-seed')?.classList.toggle('gd-dim', !!this.planting);
  }

  // 💐 칸 단계별 납품 상한 (schema-38, 기획 26번 9장): 서버가 sell_cap 을 줄 때만(= 적용된 뒤) 늘어나는 양을 보여 줌
  // 💐 체감 구간 (schema-39): 서버가 sell_tiers 를 줄 때만. base = 오늘 판 기준값, unit = 제값 기준 C, end = 오늘 끝
  tiers() {
    const st = this.st;
    if (!st || !Array.isArray(st.sell_tiers) || !st.sell_tiers.length || !st.sell_cap) return null;
    const unit = st.sell_cap, base = st.sell_base || 0, tiers = st.sell_tiers;
    return { tiers, unit, base, end: Math.round(tiers.at(-1)[0] * unit), rate: tierRate(base, tiers, unit) };
  }
  capOf(lv) {
    const c = this.st?.sell_caps || R.sellCaps;
    return c?.[Math.min(lv, c.length - 1)];
  }
  capUp(lv) {
    if (!this.st?.sell_cap) return 0;
    return Math.max(0, (this.capOf(lv + 1) || 0) - (this.capOf(lv) || 0));
  }

  select(i) {
    if (this.planting) return;
    this.sel = this.sel === i ? -1 : i;
    this.pick = null;
    this.selling = false;
    this.themeOpen = false;
    this.render();
  }

  showSheet(on) {
    this.el.querySelector('.gd-sheet').classList.toggle('hidden', !on);
  }

  // 🌱 씨앗 버튼: 고른 빈 화분 → 씨앗 고르기 · 없으면 첫 빈 화분을 고름
  seedBtn() {
    const st = this.st;
    if (!st) return;
    if (this.sel >= 0 && !this.plot(this.sel)) return this.renderSheet();
    for (let i = 0; i < st.slots; i++) if (!this.plot(i)) return this.select(i);
    this.game.toast('🌷 빈 화분이 없어요 · 다 핀 꽃을 ✂️ 수확하거나 칸을 넓혀 봐');
  }

  // 💧 물주기 버튼: 고른 화분 · 없으면 물 안 준 자라는 화분 전부 (물은 공짜, 심을 때마다 칸당 1번)
  async waterBtn() {
    if (this.busy) return;
    const need = this.waterPlots();
    if (!need.length) return this.game.toast('지금 물 줄 화분이 없어요');
    this.busy = true;
    let n = 0;
    for (const i of need) {
      const r = await call('garden_water', { plot: i });
      if (!r.error) n++;
    }
    this.busy = false;
    await this.refresh();
    this.game.toast(n ? `화분 ${n}개에 물 줬어! 남은 시간이 줄었어` : '물을 못 줬어요 · 잠시 뒤 다시');
    this.tutorialStep();
  }

  // 고른 화분의 할 일 (9장 '버튼 옆 남은 시간 → 줄어든 시간')
  renderSheet() {
    const sh = this.el.querySelector('.gd-sbody');
    const st = this.st;
    const i = this.sel;
    if (this.themeOpen) return;
    if (i < 0) {
      if (!this.selling) this.showSheet(false);
      return;
    }
    this.showSheet(true);
    const p = this.plot(i);
    if (!p && this.planting) {
      const { done, n } = this.planting;
      sh.innerHTML = `<div class="gd-title">빈 화분에 심는 중 ${done}/${n}</div><p class="gd-hint">다 심을 때까지 잠깐만 기다려 줘</p>`;
      return;
    }
    if (!p && this.pick && GARDEN_CROPS[this.pick]) {
      // 12/23 제작자: 씨앗 고른 뒤 [이 화분만] · [빈 화분 모두 n칸 · 코인 합계] (코인 모자라면 심을 수 있는 칸만큼)
      const c = GARDEN_CROPS[this.pick], emp = this.emptyPlots(), coins = this.game.state.coins || 0;
      const can = c.seed > 0 ? Math.min(emp.length, Math.floor(coins / c.seed)) : emp.length;
      const coin = '<img class="gd-coin" src="/ui/ui-coin.png" alt="코인">';
      // 버튼은 모두 같은 폭, 코인 안내는 버튼 밑에 따로 한 줄. 빈 화분이 1개뿐이면 '모두' 버튼은 필요 없음 (코인이 모자란 것으로 잘못 보였음)
      const many = emp.length >= 2;
      const all = !many ? ''
        : can >= 2 ? `<button class="big gd-act" data-do="plantall">빈 화분 모두 ${can}칸 · ${coin}${(can * c.seed).toLocaleString()}</button>`
          : '<button class="big gd-act" disabled>빈 화분 모두</button>';
      const note = can < 1 ? `코인이 모자라요 · 한 칸에 ${coin}${c.seed.toLocaleString()}`
        : many && can < emp.length ? `코인이 ${can}칸치만 있어요 (빈 화분 ${emp.length}칸)` : '';
      sh.innerHTML = `<div class="gd-title">${cIc(this.pick)} ${c.name} 심기</div>
        <div class="gd-plant"><button class="soft gd-act" data-do="plant1">이 화분만 · ${coin}${c.seed.toLocaleString()}</button>${all}${note ? `<p class="gd-note">${note}</p>` : ''}<button class="soft gd-act gd-back" data-do="plantback">다른 씨앗 고르기</button></div>`;
      return;
    }
    if (!p) {
      // 심기: 열린 작물 + 잠긴 작물(수확 몇 번)
      const open = new Set(st.unlocked || []);
      // 1분컷 데이지(계정당 1번)를 아직 안 썼으면 튜토리얼 단계와 상관없이 보여 줌 (관리자팀 12/5)
      const tutSeed = !st.tutorial?.seed;
      sh.innerHTML = `<div class="gd-title">🪴 ${i + 1}번 화분 · 뭐 심을까?</div><div class="gd-crops">` +
        (tutSeed ? `<button class="gd-crop tut-glow" data-do="tutseed"><span class="ic">🌼</span>데이지<small>처음이라 1분컷 ✨ · 0💰</small></button>` : '') +
        Object.entries(GARDEN_CROPS).filter(([, c]) => !c.tier || (st.gtier || 0) >= c.tier).map(([id, c]) => { // 테마 전용 씨앗은 가진 사람만
          const ok = open.has(id);
          return `<button class="gd-crop${ok ? '' : ' lock'}" data-do="plant" data-crop="${id}" ${ok ? '' : 'disabled'}><span class="ic">${ok ? cIc(id) : '🔒'}</span>${c.name}<small>${ok ? `${c.min >= 60 ? c.min / 60 + '시간' : c.min + '분'} · ${c.seed}💰 → ${c.sell}💰` : `수확 ${c.unlock}번이면 열려`}</small></button>`;
        }).join('') + '</div>';
      return;
    }
    const c = GARDEN_CROPS[p.crop];
    const rem = this.remain(i);
    if (rem <= 0) {
      sh.innerHTML = `<div class="gd-title">${cIc(p.crop, p.shiny)} ${c.name}${p.shiny ? ' ✨ 반짝!' : ''}</div><button class="big gd-act${this.tut === 'harvest' ? ' tut-glow' : ''}" data-do="harvest">✂️ 수확 · 다 폈다! 🌼</button>`;
      return;
    }
    // 💧 물
    const wTo = rem * ((st.gtier || 0) >= 1 ? 0.6 : R.water); // 트로피컬 이상 = 0.6 (서버 g_water)
    const water = p.watered
      ? `<button class="soft gd-act" disabled>💧 물 주기</button><small>이번엔 물 줬어! 다음 심을 때 또 💧</small>`
      : `<button class="soft gd-act${this.tut === 'water' ? ' tut-glow' : ''}" data-do="water">💧 물 주기</button><small>${fmt(rem)} → ${fmt(wTo)} · 공짜 💧</small>`;
    // 🧪 영양제
    const left = R.boostPerDay - (st.boost_used_today || 0);
    const bTo = Math.max(0, rem - R.boostMin * 60000);
    let boost;
    if ((p.boosts || 0) >= R.boostPerPlot) boost = `<button class="soft gd-act" disabled>🧪 영양제</button><small>이 칸엔 영양제 다 썼어 (2/2)</small>`;
    else if (left <= 0) boost = `<button class="soft gd-act" disabled>🧪 영양제</button><small>오늘 영양제 끝! 내일 또 쓰자 🌙</small>`;
    else if ((st.boosts || 0) > 0 || this.tut === 'boost') boost = `<button class="soft gd-act${this.tut === 'boost' ? ' tut-glow' : ''}" data-do="boost">🧪 영양제 ×${st.boosts || (this.tut === 'boost' ? 1 : 0)}</button><small>${bTo <= 0 ? `${fmt(rem)} → 바로 펴짐! 🌼` : `${fmt(rem)} → ${fmt(bTo)}`} · 오늘 ${left}개 더 쓸 수 있어</small>`;
    else {
      const buyLeft = R.boostBuyPerDay - (st.boost_bought_today || 0);
      boost = buyLeft > 0
        ? `<button class="soft gd-act" data-do="buy">🛒 영양제 40💰에 사기</button><small>오늘 ${buyLeft}개 더 살 수 있어</small>`
        : `<button class="soft gd-act" disabled>🛒 영양제</button><small>오늘은 더 못 사. 수확 10번마다 1개 생겨 ✨</small>`;
    }
    sh.innerHTML = `<div class="gd-title">${cIc(p.crop)} ${c.name} · 다 자라기까지 <span data-rem="${i}">${fmt(rem)}</span></div>
      <div class="gd-row">${water}</div><div class="gd-row">${boost}</div>${(st.boosts || 0) > 0 ? '' : adButtonHtml('boost', 'soft gd-act')}`; // 📺 영양제가 없을 때 광고 보고 +1 (기획 44)
  }

  // 서버 호출 공통: 연타 막기 + 오류 문구 + 상태 새로 받기
  async act(fn, body, then) {
    if (this.busy) return;
    this.busy = true;
    const r = await call(fn, body);
    this.busy = false;
    if (r.error) {
      let msg = ERR[r.error] || '잠시 뒤 다시 해 주세요 🥲';
      if (r.error === 'locked' && r.need) msg = `수확 ${r.need}번이면 열려요`;
      if (r.error === 'already') msg = fn === 'garden_water' ? '이번엔 물 줬어! 다음 심을 때 또 💧' : '이미 받았어요';
      if (r.error === 'day_max') msg = fn === 'garden_buy_boost' ? '오늘은 더 못 사. 수확 10번마다 1개 생겨 ✨' : '오늘 영양제 끝! 내일 또 쓰자 🌙';
      if (r.error === 'coins' && r.cost) msg = `💸 ${r.cost}💰가 필요해요`;
      if (r.error === 'garden_cap') msg = ERR.garden_cap + (r.left ? ` (오늘 ${r.left}어치 더 팔 수 있어)` : '');
      this.game.toast('🌷 ' + msg);
      return r;
    }
    await this.refresh();
    then?.(r);
    return r;
  }

  // 빈 화분 모두 심기: 새 SQL 없이 garden_plant 를 한 칸씩 차례로 (물주기 버튼과 같은 방식) · 중간 실패 = 멈추고 몇 칸 심었는지
  async plantAll(crop) {
    const c = GARDEN_CROPS[crop];
    if (!c || this.busy || this.planting) return;
    const first = this.sel;
    const emp = this.emptyPlots().sort((a, b) => (a === first ? -1 : b === first ? 1 : a - b));
    const coins = this.game.state.coins || 0;
    const list = emp.slice(0, c.seed > 0 ? Math.floor(coins / c.seed) : emp.length);
    if (!list.length) return this.game.toast('코인이 모자라요');
    this.busy = true;
    this.planting = { done: 0, n: list.length };
    this.footCounts();
    this.renderSheet();
    let err = null;
    for (const plot of list) {
      const r = await call('garden_plant', { plot, crop });
      if (r?.error) { err = r; break; }
      this.planting.done++;
      this.renderSheet();
    }
    const done = this.planting.done;
    this.planting = null;
    this.busy = false;
    this.pick = null;
    this.sel = -1;
    await this.refresh();
    if (done) this.game.claimFirst('first_plant');
    if (!err) this.game.toast(`${c.name} ${done}칸 심었어! 나갔다 와도 알아서 커`);
    else {
      let why = ERR[err.error] || '잠시 뒤 다시 해 주세요';
      if (err.error === 'coins') why = '코인이 모자라요';
      this.game.toast(done ? `${done}칸 심고 멈췄어요 · ${why}` : why);
    }
    this.tutorialStep();
  }

  doAction(what, d) {
    const i = this.sel;
    const g = this.game;
    if (what === 'plant' && this.tut !== 'plant' && this.emptyPlots().length >= 2) {
      this.pick = d.crop;
      return this.renderSheet();
    }
    if (what === 'plantback') {
      this.pick = null;
      return this.renderSheet();
    }
    if (what === 'plantall') return this.plantAll(this.pick);
    if (what === 'plant1') d = { crop: this.pick };
    if (what === 'plant' || what === 'plant1') return this.act('garden_plant', { plot: i, crop: d.crop }, () => {
      this.pick = null;
      g.claimFirst('first_plant');
      g.toast(`🌱 ${GARDEN_CROPS[d.crop].name} 심었어! 나갔다 와도 알아서 큼 😴`);
    });
    if (what === 'tutseed') return this.act('garden_tutorial_seed', { plot: i }, () => {
      g.claimFirst('first_plant');
      this.tutorialStep();
    });
    if (what === 'water') return this.act('garden_water', { plot: i }, () => {
      g.toast('💧 촉촉! 남은 시간이 줄었어 ✨');
      this.tutorialStep();
    });
    if (what === 'gtset') return this.setTheme(d.id);
    if (what === 'gtbuy') return this.buyTheme(d.id, d.pay);
    if (what === 'gttry') return this.tryTheme(d.id);
    if (what === 'gtdaily') return this.act('garden_daily_boost', {}, () => { g.toast('🧪 오늘 영양제 1개 받았어!'); this.loadTheme(); });
    if (what === 'boost') return this.boost(i);
    if (what === 'buy') return this.act('garden_buy_boost', { qty: 1 }, () => g.toast('🧪 영양제 1개 샀어!'));
    if (what === 'harvest') return this.act('garden_harvest', { plot: i }, (r) => this.afterHarvest(r));
    if (what === 'sell') return this.act('garden_sell', { crop: d.crop, qty: Number(d.qty), shiny: d.shiny === '1' }, (r) => {
      g.toast(`💐 납품 완료! +${r.gain}💰`);
      g.claimFirst('first_sell');
      g.tutEvent('sell');
      this.sellSheet(); // 남은 가방으로 다시
    });
  }

  // 튜토리얼 무료 영양제(계정당 1번)를 먼저 받고 쓰기
  async boost(i) {
    if (this.tut === 'boost' && !this.st.tutorial?.boost && !(this.st.boosts > 0)) {
      const t = await call('garden_tutorial_boost');
      if (t.error && t.error !== 'already') return this.game.toast('🌷 ' + (ERR[t.error] || '영양제를 못 받았어요'));
    }
    return this.act('garden_boost', { plot: i }, (r) => {
      this.game.toast(r.ready ? '🧪 와 바로 폈다 🌼 이제 따 보자' : '🧪 쑥! 1시간 줄었어');
      this.tutorialStep();
    });
  }

  afterHarvest(r) {
    const got = r.got || [];
    if (!got.length) return this.game.toast('🌷 아직 다 핀 꽃이 없어요');
    const names = got.map((x) => GARDEN_CROPS[x.crop]?.icon + (x.shiny ? '✨' : '')).join('');
    this.game.toast(`✂️ 수확! ${names}${r.bonus_boost ? ' · 수확 10번 보너스 🧪+1' : ''}`);
    this.game.claimFirst('first_harvest');
    this.game.dailyFirst?.('harvest'); // 🌞 하루 첫 활동
    this.sel = -1;
    this.render();
    this.tutorialStep();
  }

  // ── 🎨 가든 테마 ──
  async loadTheme() {
    const r = await call('garden_theme_state');
    if (r.error) return;
    this.ts = r;
    if (this.st) this.st.gtier = r.tier || 0;
    if (trialActive()?.kind !== 'gtheme') this.applyTheme(r.theme);
    if (this.themeOpen) this.themeSheet();
    else this.render();
  }
  applyTheme(id) {
    if (!setGardenTheme(id)) return;
    const f = this.el.querySelectorAll('.gd-foot .ic');
    ['btn-seed', 'btn-water', 'btn-harvest'].forEach((n, k) => f[k] && (f[k].src = gardenArt(n)));
  }
  themeSheet() {
    this.sel = -1;
    this.selling = false;
    this.themeOpen = true;
    this.showSheet(true);
    const sh = this.el.querySelector('.gd-sbody');
    const ts = this.ts;
    if (!ts) {
      sh.innerHTML = '<p class="gd-hint">🎨 테마를 불러오는 중이에요… (서버에 연결되면 보여요)</p>';
      this.loadTheme();
      return;
    }
    const own = ts.owned || {};
    const trying = trialActive()?.kind === 'gtheme' ? trialActive().id : null;
    const rows = GTHEMES.map((t) => {
      const src = t.id === 'garden_rose' ? 'free' : own[t.id];
      const using = ts.theme === t.id;
      const ruby = RUBY_SHOWN && (ts.ruby_price?.[t.id] || t.ruby);
      let btns;
      if (using) btns = '<button class="soft gd-act" disabled>✅ 쓰는 중</button>';
      else if (src) btns = `<button class="gd-act" data-do="gtset" data-id="${t.id}">쓰기</button>`;
      else btns = '';
      if (!src || src === 'legacy_free') {
        btns += `<button class="gd-act" data-do="gtbuy" data-id="${t.id}" data-pay="coin">💰 ${t.coin.toLocaleString()}</button>`;
        if (ruby) btns += `<button class="gd-act" data-do="gtbuy" data-id="${t.id}" data-pay="ruby">💎 ${ruby}</button>`;
        if (!src) btns += `<button class="soft gd-act" data-do="gttry" data-id="${t.id}" ${trying === t.id ? 'disabled' : ''}>${trying === t.id ? '체험 중' : '1분 사용해 보기'}</button>`;
      }
      const note = src === 'legacy_free' ? '<small>예전부터 쓰던 모습이라 계속 쓸 수 있어 · 혜택은 사면 생겨요</small>' : '';
      return `<div class="gd-gt${using ? ' on' : ''}"><img src="${gtThumb(t.id)}" alt=""><div><b>${t.name}</b><small>${t.perk}</small>${note}<div class="gd-gtb">${btns}</div></div></div>`;
    }).join('');
    const daily = (ts.tier || 0) >= 2
      ? `<div class="gd-row"><button class="gd-act" data-do="gtdaily" ${ts.daily ? 'disabled' : ''}>🧪 매일 영양제</button><small>${ts.daily ? '오늘은 받았어! 내일 또 🌙' : '네온 혜택 · 하루 1개 (3개까지 모아 둠)'}</small></div>`
      : '';
    sh.innerHTML = `<div class="gd-title">🎨 정원 테마</div><small class="gd-gtn">혜택은 가진 테마 중 가장 좋은 것으로 받아요 · 사용해 보기는 1분 동안 모습만 (혜택 없음)</small>${rows}${daily}`;
  }
  async setTheme(id) {
    const r = await call('garden_set_theme', { id });
    if (r.error) return this.game.toast('🎨 ' + (GT_ERR[r.error] || '테마를 못 바꿨어요'));
    if (trialActive()?.kind === 'gtheme') endTrial('replace');
    this.ts = { ...this.ts, theme: r.theme };
    this.applyTheme(r.theme);
    this.themeSheet();
    this.game.toast('🎨 정원 테마를 바꿨어!');
  }
  async buyTheme(id, pay = 'coin', fromTrial = false) {
    const t = GTHEMES.find((x) => x.id === id);
    if (!t || this.busy) return { ok: false };
    const ruby = this.ts?.ruby_price?.[id] || t.ruby;
    const price = pay === 'ruby' ? `루비 ${ruby}개` : `코인 ${t.coin.toLocaleString()}개`;
    if (!fromTrial && !confirm(plain(`${t.name} 정원 테마를 ${price}에 살까요?\n${t.perk}`))) return { ok: false };
    this.busy = true;
    const r = await call('garden_buy_theme', { id, pay });
    this.busy = false;
    if (r.error) {
      if (typeof r.coins === 'number') { this.game.state.coins = r.coins; this.game.ui.updateHUD(); }
      const msg = '🎨 ' + (r.error === 'no_money' ? `💸 코인이 모자라요 (지금 ${(r.coins ?? this.game.state.coins ?? 0).toLocaleString()}💰 / ${(r.price || t.coin).toLocaleString()}💰)` : GT_ERR[r.error] || '사지 못했어요');
      if (!fromTrial) this.game.toast(msg);
      if (r.error === 'owned') this.loadTheme();
      return { ok: false, msg };
    }
    if (typeof r.coins === 'number') { this.game.state.coins = r.coins; this.game.ui.updateHUD(); this.game.changed?.(); }
    if (typeof r.ruby === 'number') setRuby(this.game, r.ruby);
    this.ts = { ...this.ts, theme: r.theme, tier: r.tier ?? this.ts?.tier, owned: { ...(this.ts?.owned || {}), [id]: pay } };
    this.applyTheme(r.theme);
    await this.loadTheme();
    await this.refresh();
    const msg = `🎉 ${t.name} 정원 테마를 샀어! 혜택이 바로 적용돼요 ✨`;
    if (!fromTrial) { this.game.toast(msg); this.themeSheet(); }
    return { ok: true, msg };
  }
  tryTheme(id) {
    const t = GTHEMES.find((x) => x.id === id);
    if (!t) return;
    this.applyTheme(id);
    startTrial({
      kind: 'gtheme',
      id,
      name: t.name,
      label: `🎨 ${t.name} 정원 사용해 보는 중 (모습만 · 혜택 없음)`,
      ms: GT_TRY_MS,
      toast: (m) => this.game.toast(m),
      buyLabel: `💰 ${t.coin.toLocaleString()} 구매하기`,
      onBuy: () => (confirm(plain(`${t.name} 정원 테마를 코인 ${t.coin.toLocaleString()}개에 살까요?`)) ? this.buyTheme(id, 'coin', true) : Promise.resolve({ ok: false })),
      onBought: () => this.isOpen && this.themeSheet(),
      onEnd: (why) => {
        this.applyTheme(this.ts?.theme || 'garden_rose');
        if (this.isOpen && why !== 'leave') this.themeSheet();
      },
    });
    this.themeSheet();
  }

  // 💐 납품: 가방(보통·반짝 따로) → 한 종류씩 전부 (하루 남은 한도 안에서)
  sellSheet() {
    const st = this.st;
    const bag = Object.entries(st?.bag || {}).filter(([, n]) => n > 0);
    const sh = this.el.querySelector('.gd-sbody');
    this.sel = -1;
    this.selling = true;
    this.themeOpen = false;
    this.showSheet(true);
    if (!bag.length) {
      sh.innerHTML = '<p class="gd-hint">가방이 비었어. 다 핀 꽃을 ✂️ 수확해 와! 👜</p>';
      return;
    }
    const left = st.sell_left ?? R.sellCapPerDay; // 체감 구간이면 '오늘 더 팔 수 있는 기준값', 아니면 남은 코인
    const t = this.tiers();
    const fresh = this.game.buff?.() === 'fresh' ? 1.1 : 1; // ☀️ 상쾌한 아침 +10%
    const title = t
      ? `💐 코스메 공방에 납품 · 지금 ${Math.round(t.rate * 100)}% (제값 ${t.unit}어치까지, 그다음 ${t.tiers.slice(1).map(([, r]) => Math.round(r * 100) + '%').join(' → ')})`
      : `💐 코스메 공방에 납품 · 오늘 ${left}💰 남음`;
    sh.innerHTML = `<div class="gd-title">${title}</div><div class="gd-crops">` + bag.map(([k, n]) => {
      const shiny = k.endsWith('*');
      const id = shiny ? k.slice(0, -1) : k;
      const c = GARDEN_CROPS[id];
      if (!c) return '';
      const qty = Math.max(0, Math.min(n, Math.floor(left / c.sell)));
      const gain = t ? Math.ceil(tierPay(t.base, qty * c.sell, t.tiers, t.unit).pay * fresh) : qty * c.sell;
      return `<button class="gd-crop${this.tut === 'sell' ? ' tut-glow' : ''}" data-do="sell" data-crop="${id}" data-qty="${qty}" data-shiny="${shiny ? 1 : 0}" ${qty ? '' : 'disabled'}><span class="ic">${cIc(id, shiny)}${shiny ? '✨' : ''}</span>${c.name} ×${n}<small>${qty ? `${qty}개 → ${t ? '약 ' : ''}+${gain}💰` : '오늘 납품 끝 💐'}</small></button>`;
    }).join('') + '</div>';
  }

  async expand() {
    const st = this.st;
    const lv = st.level || 0, cost = R.expand[lv], next = R.slots[lv + 1];
    if (cost == null || !next) return this.game.toast('🌷 ' + ERR.max);
    const up = this.capUp(lv);
    if (!confirm(`정원을 ${next - st.slots}칸 넓힐까요? (코인 ${cost}개)${up ? `\n하루 납품도 ${this.capOf(lv)} → ${this.capOf(lv + 1)}코인으로 늘어나요` : ''}`)) return;
    this.act('garden_expand', {}, () => this.game.toast(`🌷 정원이 ${this.st.slots}칸이 됐어!`));
  }

  help() {
    this.game.toast('정원 사용법은 위 말풍선을 봐 주세요');
    const cap = this.st?.sell_cap || R.sellCapPerDay;
    const t = this.tiers();
    const capTip = (t ? ` · 그다음 ${t.end - t.unit}어치는 ${t.tiers.slice(1).map(([, r]) => Math.round(r * 100) + '%').join('→')}로 더 팔 수 있어` : '')
      + (this.st?.sell_cap ? ` · 칸을 넓히면 하루 납품도 늘어나 (${(this.st.sell_caps || R.sellCaps).join(' → ')}💰)` : '');
    this.showTip(`🌷 정원 사용법
🌱 보통 2~3시간이면 다 자라. 나갔다 와도 알아서 큼! (30분짜리, 자기 전에 심는 8시간짜리도 있어)
💧 물은 심을 때마다 1번 공짜 → 남은 시간 30% ↓
🧪 영양제는 1개에 1시간 ↓ · 한 칸에 2개, 하루 10개까지
🛒 영양제는 게임 돈(💰)으로만 살 수 있어 (하루 5개)
🌼 다 핀 꽃은 안 시들어. 편할 때 와서 따면 됨
💐 코스메 공방에 납품하면 💰 · 하루 ${cap}💰${t ? "어치까지 제값" : "까지"} (남은 건 가방에 쏙)${capTip}
✨ 가끔 반짝 꽃이 피는데 도감에 모아 봐!`, true);
  }

  showTip(text, closable) {
    const t = this.el.querySelector('.gd-tip');
    t.innerHTML = esc(text).replace(/\n/g, '<br>') + (closable ? ' <button class="link gd-tipx">닫기</button>' : '');
    t.classList.toggle('hidden', !text);
    const x = t.querySelector('.gd-tipx');
    if (x) x.onclick = () => t.classList.add('hidden');
  }

  // ── 튜토리얼 5단계(심기→물→영양제) · 6단계(수확→납품) — 9장 말풍선 ──
  tutorialStep() {
    const tut = this.game.state.tut;
    this.tut = null;
    this.glowPot = -1;
    this.el.querySelector('.gd-sell').classList.remove('tut-glow');
    if (!this.isOpen || !this.st || (tut !== 5 && tut !== 6)) return this.render();
    const p0 = this.plot(0);
    if (tut === 5) {
      if (!p0) {
        this.tut = 'plant';
        this.glowPot = 0;
        if (this.sel !== 0) this.sel = 0;
        this.showTip('여기가 내 정원 🌷 데이지 하나 심어 볼까?');
      } else if (this.remain(0) > 0 && !p0.watered) {
        this.tut = 'water';
        this.sel = 0;
        this.showTip('원래는 2~3시간 걸리는데 처음이라 1분컷 ✨\n물 주면 남은 시간 30% 줄어들어 💧 심을 때마다 한 번, 공짜!');
      } else if (this.remain(0) > 0) {
        this.tut = 'boost';
        this.sel = 0;
        this.showTip('봐봐 벌써 줄었지? ✨\n이건 영양제 🧪 1시간 줄여 줌! 첫 개는 선물이야 🎁');
      } else {
        this.game.tutEvent('garden');
        return setTimeout(() => this.tutorialStep(), 700);
      }
    } else if (tut === 6) {
      const bagN = Object.values(this.st.bag || {}).reduce((a, n) => a + n, 0);
      if (p0 && this.remain(0) <= 0) {
        this.tut = 'harvest';
        this.sel = 0;
        this.showTip('와 바로 폈다 🌼 톡 누르면 수확! 다 핀 꽃은 안 시드니까 천천히 와도 돼 💗');
      } else if (bagN > 0) {
        this.tut = 'sell';
        this.showTip('코스메 공방에 납품하면 💰 들어옴! 이 꽃으로 화장품 만든대 💄  → 아래 [💐 납품하기]');
        this.el.querySelector('.gd-sell').classList.add('tut-glow');
      } else {
        this.showTip('');
      }
    }
    this.render();
  }
}
