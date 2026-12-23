// 🎀 루루팬시숍 (제작자 12/11 "잘 안 보이고 그림 없이 구매함") — 방 소품을 그림 카드로 보고 고른 뒤 사기
// 왼쪽 = 고른 소품 큰 그림 · 설명, 오른쪽 = 종류 탭(신상·가구·러그·벽·위에 올리기·바닥 소품·찜) · 그림 카드 · [사기]
// 산 것은 방 [🎀 꾸미기·소품함]에 들어감. 결제는 부르는 쪽 onBuy(code) → 서버 eco_buy
// 열기: shop.open({ coins:()=>n, owned:(code)=>n, wished:(code)=>bool, onWish(code), onBuy(code)→{ok}|{error,msg}, onClose() })
import { ROOM_ITEMS, isOpen, isNewRoom } from './roomItems.js';
import { adButtonHtml } from './adReward.js';
import { itemThumb } from './room2d.js';
import { themeOf } from './themes.js';
import { RUBY_SHOWN } from './platform.js';
import { RUBY_BUY } from './eco.js';
// 💎 루비 소품 (roomItems ruby 칸, 기획 50 라인스톤 화장대 💎25 · 12/23): 코인으로는 안 팖 · 📱 iOS 앱(RUBY_SHOWN=false)은 목록·찜 어디에도 안 나옴
//   [💎 25 구매] → 한 번 더 [💎 25 결제하기] (테마 상점과 같이 두 번 누름) · 루비 결제가 안 열린 판(RUBY_BUY=false)은 '(준비 중)'
const rubyOf = (d) => (d?.ruby && RUBY_SHOWN ? d.ruby : 0);
const priceTag = (d) => (d.ruby ? `💎${d.ruby}` : `${d.price}💰`);
// 🎁 테마 보너스 소품 (제작자 12/14): 상점에도 보이되 가격 대신 '🎁 ○○ 테마를 사면 받아요' · 직접 구매·찜은 막음 (서버도 'bonus' 라 eco_buy 로 못 삼)
const bonusOf = (d) => (d?.theme ? themeOf(d.theme) : null);

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const FANCY_KINDS = [['new', '✨ 신상'], ['floor', '🪑 가구'], ['rug', '🧵 러그'], ['wall', '🖼️ 벽'], ['top', '🎁 위에 올리기'], ['small', '👜 바닥 소품'], ['wish', '💗 찜']];

const CSS = `
#fancy-shop{position:fixed;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;background:rgba(60,20,45,.35);font-family:inherit}
#fancy-shop .fs-box{display:flex;gap:14px;width:min(920px,96vw);height:min(620px,94vh);background:#fff7fb;border:3px solid #ff9ec4;border-radius:22px;box-shadow:0 10px 30px rgba(255,79,160,.25);padding:14px;box-sizing:border-box}
#fancy-shop .fs-pick{flex:0 0 32%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;background:linear-gradient(#ffe3ef,#fff);border-radius:16px;padding:10px;text-align:center;color:#7a3a5a}
#fancy-shop .fs-pick canvas{width:200px;height:200px;max-width:100%;height:auto;image-rendering:auto}
#fancy-shop .fs-pick b{font-size:17px;color:#e0307e}
#fancy-shop .fs-side{flex:1;display:flex;flex-direction:column;min-width:0;min-height:0}
#fancy-shop .fs-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px}
#fancy-shop .fs-head b{font-size:18px;color:#e0307e}
#fancy-shop .fs-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px}
#fancy-shop .fs-tabs button{border:2px solid #ffc4dd;background:#fff;border-radius:999px;padding:6px 11px;font-weight:700;color:#a04070;cursor:pointer;font-size:13px}
#fancy-shop .fs-tabs button.on{background:#ff6fb5;border-color:#ff6fb5;color:#fff}
#fancy-shop .fs-grid{flex:1;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(108px,1fr));gap:8px;align-content:start;padding:2px}
#fancy-shop .card{position:relative;border:2px solid #ffd3e6;background:#fff;border-radius:14px;padding:6px 4px;cursor:pointer;text-align:center;font-size:12px;color:#7a3a5a}
#fancy-shop .card.on{border-color:#ff4fa0;box-shadow:0 0 0 2px #ff9ec4}
#fancy-shop .card canvas,#fancy-shop .card .ph{width:80px;height:80px;display:block;margin:0 auto 4px;background:#fff1f7;border-radius:10px}
#fancy-shop .card .nm{font-weight:700;line-height:1.2}
#fancy-shop .card .pr{color:#e0307e;font-weight:700}
#fancy-shop .card .tag{position:absolute;top:4px;left:4px;background:#7ad3a0;color:#fff;border-radius:8px;padding:1px 5px;font-size:10px}
#fancy-shop .card .new{position:absolute;top:4px;right:4px;background:#ffcf3f;color:#7a4a00;border-radius:8px;padding:1px 5px;font-size:10px}
#fancy-shop .fs-act{display:flex;gap:8px;margin-top:10px;width:100%}
#fancy-shop .fs-act button,#fancy-shop .soft{border:none;border-radius:999px;padding:9px 14px;font-weight:700;cursor:pointer;background:#ffe3ef;color:#c0306e}
#fancy-shop .fs-act .main{flex:1;background:#ff4fa0;color:#fff}
#fancy-shop .fs-act .fs-heart{padding:9px 11px;background:#fff;border:1.5px solid #ffc2dc}
#fancy-shop .fs-act .main:disabled{background:#f3b6cf}
#fancy-shop .fs-msg{min-height:18px;color:#7a3a5a;font-size:13px}
#fancy-shop .fs-msg:not(:empty){background:#fff;border:2px solid #ffc4dd;border-radius:14px;padding:7px 10px}
@media (max-width:640px){#fancy-shop .fs-box{flex-direction:column;padding:10px;height:96vh}#fancy-shop .fs-pick{flex:0 0 auto;flex-direction:row;flex-wrap:wrap;padding:6px}#fancy-shop .fs-pick canvas{width:90px;height:90px}#fancy-shop .fs-grid{grid-template-columns:repeat(3,1fr)}}
`;

const KIND_NAME = { floor: '가구', rug: '러그', wall: '벽 장식', top: '위에 올리는 소품', small: '바닥 소품' };

export class FancyShop {
  constructor() {
    this.el = null;
    addEventListener('garu-ad-done', () => this.isOpen && this.render()); // 📺 광고 코인 → 가진 돈 다시
  }

  get isOpen() {
    return !!this.el;
  }

  list() {
    const all = Object.entries(ROOM_ITEMS).filter(([, d]) => d.art && (((d.ruby ? rubyOf(d) > 0 : d.price > 0) && isOpen(d)) || (d.theme && bonusOf(d)?.id === d.theme && !themeOf(d.theme).hidden)));
    if (this.kind === 'wish') return all.filter(([code, d]) => !d.theme && this.cb.wished?.(code));
    // 🆕 새 상품(newUntil)은 [신상] 탭과 종류 탭 맨 앞
    const newFirst = (l) => [...l.filter(([, d]) => isNewRoom(d)), ...l.filter(([, d]) => !isNewRoom(d))];
    if (this.kind === 'new') return newFirst(all.filter(([, d]) => (d.newLine || isNewRoom(d)) && !d.theme));
    return newFirst(all.filter(([, d]) => d.kind2d === this.kind));
  }

  open({ coins, owned, wished, onWish, onBuy, onTry, onClose, kind, code } = {}) {
    if (this.el) return;
    if (!document.getElementById('fancy-shop-css')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'fancy-shop-css', textContent: CSS }));
    this.cb = { coins, owned, wished, onWish, onBuy, onTry, onClose };
    this.busy = false;
    this.confirm = false;
    const el = document.createElement('div');
    el.id = 'fancy-shop';
    el.innerHTML = `<div class="fs-box"><div class="fs-pick"></div><div class="fs-side"></div></div>`;
    document.body.appendChild(el);
    this.el = el;
    el.onclick = (e) => this.click(e);
    // 처음: 신상이 있으면 신상, 없으면 가구
    this.kind = kind || 'new';
    if (!this.list().length) this.kind = 'floor';
    this.code = this.list()[0]?.[0] || null;
    if (code && ROOM_ITEMS[code] && (!ROOM_ITEMS[code].ruby || rubyOf(ROOM_ITEMS[code]))) this.code = code; // 📱 iOS 는 루비 소품으로 열지 않음 // 체험 끝나고 돌아오면 그 물건
    this.render();
  }

  close() {
    if (!this.el) return;
    this.el.remove();
    this.el = null;
    this.cb.onClose?.();
  }

  render() {
    const coins = this.cb.coins?.() ?? 0;
    const list = this.list();
    const side = this.el.querySelector('.fs-side');
    side.innerHTML = `
      <div class="fs-head"><b>🎀 루루 팬시숍</b><button class="soft" data-a="close">✕</button></div>
      <div style="font-size:12px;color:#9a6a80">그림을 눌러 구경하고 [사기] · 산 건 내 방 [🎀 꾸미기·소품함]에서 놓아요 · 가진 돈 ${coins}💰</div>${adButtonHtml('shop')}
      <div class="fs-tabs">${FANCY_KINDS.map(([k, n]) => `<button data-k="${k}" class="${k === this.kind ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div class="fs-grid">${list.length ? list.map(([code, d]) => {
        const n = this.cb.owned?.(code) || 0;
        return `<button class="card${code === this.code ? ' on' : ''}" data-code="${esc(code)}">${n ? `<span class="tag">${n}개 있음</span>` : ''}${isNewRoom(d) ? '<span class="new">NEW</span>' : d.newLine && this.kind !== 'new' ? '<span class="new">신상</span>' : ''}<span class="ph" data-th="${esc(code)}"></span><div class="nm">${this.cb.wished?.(code) ? '💗 ' : ''}${esc(d.name)}</div><div class="pr">${d.theme ? `🎁 ${esc(bonusOf(d).name)}` : priceTag(d)}</div></button>`;
      }).join('') : `<div style="grid-column:1/-1;color:#9a6a80;padding:20px;text-align:center">${this.kind === 'wish' ? '아직 찜한 게 없어요 — 마음에 드는 걸 골라 💗 눌러 둬요' : '아직 없어요'}</div>`}</div>`;
    for (const ph of side.querySelectorAll('[data-th]')) {
      const c = itemThumb(ph.dataset.th, 160);
      if (c) ph.replaceWith(c);
    }
    this.renderPick();
  }

  renderPick() {
    const box = this.el.querySelector('.fs-pick');
    const d = this.code && ROOM_ITEMS[this.code];
    if (!d) {
      box.innerHTML = '<div>오른쪽 그림을 눌러 골라 봐! 💖</div>';
      return;
    }
    const coins = this.cb.coins?.() ?? 0;
    const n = this.cb.owned?.(this.code) || 0;
    const wish = this.cb.wished?.(this.code);
    const bt = bonusOf(d);
    if (bt) {
      box.innerHTML = `<span data-big></span><b>${esc(d.name)}</b><div style="font-size:13px">${esc(KIND_NAME[d.kind2d] || '')}${n ? ` · 지금 ${n}개 있음` : ''}</div>
        <div style="font-size:15px;font-weight:800;color:#e0307e">🎁 ${esc(bt.emoji)} ${esc(bt.name)} 테마를 사면 받아요</div>
        <div style="font-size:12px;opacity:.8">테마 전용 보너스 소품이라 따로 팔지 않아요 · 테마는 홈피 [🎨 테마 상점]에서</div>
        <div class="fs-act">${this.cb.onTry ? '<button data-a="try">✨ 놓아 보기</button>' : ''}</div><div class="fs-msg"></div>`;
      const big0 = itemThumb(this.code, 400);
      if (big0) box.querySelector('[data-big]').replaceWith(big0);
      return;
    }
    const rb = rubyOf(d);
    if (rb) {
      const btn = !RUBY_BUY
        ? `<button class="main" disabled title="루비 준비 중">💎 ${rb} (준비 중)</button>`
        : this.confirm
          ? `<button data-a="back">그만두기</button><button class="main" data-a="ok" ${this.busy ? 'disabled' : ''}>💎 ${rb} 결제하기</button>`
          : `<button class="main" data-a="buy" ${this.busy ? 'disabled' : ''}>💎 ${rb} 구매</button>`;
      box.innerHTML = `<span data-big></span><b>${esc(d.name)}</b><div style="font-size:13px">${esc(KIND_NAME[d.kind2d] || '')}${n ? ` · 지금 ${n}개 있음` : ''}</div><div style="font-size:18px;font-weight:800;color:#e0307e">💎 ${rb}</div>
        <div style="font-size:12px;opacity:.8">루비 소품이에요 · 코인으로는 안 팔아요</div>
        <div class="fs-act">${btn}${this.confirm ? '' : (this.cb.onTry ? '<button data-a="try">✨ 놓아 보기</button>' : '') + `<button class="fs-heart" data-a="wish" title="${wish ? '찜 빼기' : '찜'}">${wish ? '💗' : '🤍'}</button>`}</div>
        <div class="fs-msg"></div>`;
      const bigR = itemThumb(this.code, 400);
      if (bigR) box.querySelector('[data-big]').replaceWith(bigR);
      return;
    }
    box.innerHTML = `<span data-big></span><b>${esc(d.name)}</b><div style="font-size:13px">${esc(KIND_NAME[d.kind2d] || '')}${n ? ` · 지금 ${n}개 있음` : ''}</div><div style="font-size:18px;font-weight:800;color:#e0307e">${d.price}💰</div>
      <div class="fs-act">${this.confirm
        ? `<button data-a="back">더 볼래</button><button class="main" data-a="ok" ${this.busy ? 'disabled' : ''}>살래요!</button>`
        : `<button class="main" data-a="buy" ${this.busy || coins < d.price ? 'disabled' : ''}>${coins < d.price ? '돈이 모자라요' : `💳 ${d.price}💰 구매하기`}</button>${this.cb.onTry ? '<button data-a="try">✨ 놓아 보기</button>' : ''}<button class="fs-heart" data-a="wish" title="${wish ? '찜 빼기' : '찜'}">${wish ? '💗' : '🤍'}</button>`}</div>
      <div class="fs-msg"></div>`;
    const big = itemThumb(this.code, 400);
    const slot = box.querySelector('[data-big]');
    if (big) slot.replaceWith(big);
  }

  msg(t) {
    const m = this.el?.querySelector('.fs-msg');
    if (m) m.textContent = t ? `💬 루루: ${t}` : '';
  }

  async click(e) {
    const b = e.target.closest('button');
    if (!b || !this.el) return;
    if (b.dataset.a === 'close') return this.close();
    if (b.dataset.k) {
      this.kind = b.dataset.k;
      this.code = this.list()[0]?.[0] || null;
      this.confirm = false;
      return this.render();
    }
    if (b.dataset.code) {
      this.code = b.dataset.code;
      this.confirm = false;
      for (const c of this.el.querySelectorAll('.card')) c.classList.toggle('on', c.dataset.code === this.code);
      return this.renderPick();
    }
    const d = this.code && ROOM_ITEMS[this.code];
    if (!d) return;
    if (b.dataset.a === 'try') return this.cb.onTry?.(this.code); // ✨ 내 방에 3분 놓아 보기 (main.tryRoomItem)
    if (d.theme && b.dataset.a !== 'try') return; // 🎁 보너스 소품: 구매·찜 없음
    if (b.dataset.a === 'wish') {
      await this.cb.onWish?.(this.code);
      return this.render();
    }
    if (b.dataset.a === 'buy') {
      this.confirm = true;
      this.renderPick();
      return this.msg(rubyOf(d) ? `${d.name}, 💎${rubyOf(d)} 루비야. 한 번 더 누르면 결제돼` : `${d.name}, ${d.price}💰이야. 살래?`);
    }
    if (b.dataset.a === 'back') {
      this.confirm = false;
      return this.renderPick();
    }
    if (b.dataset.a === 'ok' && !this.busy) {
      this.busy = true;
      this.renderPick();
      const r = await this.cb.onBuy?.(this.code);
      this.busy = false;
      this.confirm = false;
      if (!this.el) return;
      this.render();
      this.msg(r?.ok ? `${d.name} 득템! 💖 내 방 [🎀 꾸미기·소품함]에서 놓아 봐` : r?.msg || '사지 못했어');
    }
  }
}
