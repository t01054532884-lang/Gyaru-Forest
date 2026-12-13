// 👗 미나 꾸미기샵 (제작자 12/11 "구매 버튼만 있고 그림이 없음 → 목록·입어 보기 먼저, 구매는 나중")
// 왼쪽 = 지금 내 모습에 고른 옷을 입힌 큰 그림(무료 미리보기), 오른쪽 = 종류 탭 · 옷 그림 카드(썸네일 = 실제 입은 그림) · 색 · [사기]
// 결제는 부르는 쪽 onBuy(id, color) → 서버 eco_buy (돈은 브라우저에서 안 바꿈)
// 열기: shop.open({ outfit:()=>지금 겉모습, coins:()=>n, owned:(id)=>bool(액세서리 이미 있음), onBuy(id,color)→{ok}|{error,msg}, onClose() })
import { CLOTHES, KIND_NAME, CLOTH_COLORS, COLOR_NAMES, hasColorPick } from './avatar.js';
import { isWinter } from './winter.js';
import { renderDoll } from './paperdoll.js';
import { thumbUrl } from './clothThumb.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const KINDS = ['top', 'bottom', 'dress', 'shoes', 'legs', 'acc', 'neck', 'hand'];
const KIND_ICON = { top: '👚', bottom: '👗', dress: '👘', shoes: '👢', legs: '🧦', acc: '🎀', neck: '📿', hand: '👜' };

const CSS = `
#cloth-shop{position:fixed;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;background:rgba(60,20,45,.35);font-family:inherit}
#cloth-shop .cs-box{display:flex;gap:14px;width:min(900px,96vw);max-height:94vh;background:#fff7fb;border:3px solid #ff9ec4;border-radius:22px;box-shadow:0 10px 30px rgba(255,79,160,.25);padding:14px;box-sizing:border-box}
#cloth-shop .cs-doll{flex:0 0 36%;display:flex;flex-direction:column;align-items:center;justify-content:center;background:linear-gradient(#ffe3ef,#fff);border-radius:16px;padding:6px}
#cloth-shop .cs-doll canvas{max-width:100%;max-height:72vh;height:auto}
#cloth-shop .cs-doll small{color:#9a6a80}
#cloth-shop .cs-side{flex:1;display:flex;flex-direction:column;min-width:0;overflow:auto}
#cloth-shop .cs-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px}
#cloth-shop .cs-head b{font-size:18px;color:#e0307e}
#cloth-shop .cs-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px}
#cloth-shop .cs-tabs button{flex:1 0 22%;border:2px solid #ffc4dd;background:#fff;border-radius:12px;padding:7px 4px;font-weight:700;color:#a04070;cursor:pointer}
#cloth-shop .cs-tabs button.on{background:#ff6fb5;border-color:#ff6fb5;color:#fff}
#cloth-shop .cs-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px}
#cloth-shop .card{position:relative;border:2px solid #ffd3e6;background:#fff;border-radius:14px;padding:6px 4px;cursor:pointer;text-align:center;font-size:12px;color:#7a3a5a}
#cloth-shop .card.on{border-color:#ff4fa0;box-shadow:0 0 0 2px #ff9ec4}
#cloth-shop .card .pic{width:80px;height:80px;margin:0 auto 4px;display:flex;align-items:center;justify-content:center;font-size:38px;background:#fff1f7;border-radius:10px}
#cloth-shop .card .pic img{width:80px;height:80px}
#cloth-shop .card .nm{font-weight:700;line-height:1.2}
#cloth-shop .card .pr{color:#e0307e;font-weight:700}
#cloth-shop .card .tag{position:absolute;top:4px;right:4px;background:#7ad3a0;color:#fff;border-radius:8px;padding:1px 5px;font-size:10px}
#cloth-shop .cs-sec{font-weight:700;color:#7a3a5a;margin:10px 0 6px;font-size:14px}
#cloth-shop .cs-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
#cloth-shop .sw{width:30px;height:30px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 2px #ffc4dd;cursor:pointer}
#cloth-shop .sw.on{box-shadow:0 0 0 3px #ff4fa0}
#cloth-shop .cs-bill{margin-top:10px;background:#fff;border:2px dashed #ffc4dd;border-radius:14px;padding:8px 10px;font-size:13px}
#cloth-shop .cs-bill .line{display:flex;justify-content:space-between;gap:8px;margin:3px 0}
#cloth-shop .cs-act{display:flex;gap:8px;margin-top:10px}
#cloth-shop .cs-act button,#cloth-shop .soft{border:none;border-radius:999px;padding:9px 14px;font-weight:700;cursor:pointer;background:#ffe3ef;color:#c0306e}
#cloth-shop .cs-act .main{flex:1;background:#ff4fa0;color:#fff}
#cloth-shop .cs-act .main:disabled{background:#f3b6cf}
#cloth-shop .cs-msg{min-height:18px;color:#7a3a5a;font-size:13px;margin-top:8px}
#cloth-shop .cs-msg:not(:empty){background:#fff;border:2px solid #ffc4dd;border-radius:14px;padding:7px 10px}
@media (max-width:640px){#cloth-shop .cs-box{flex-direction:column;padding:10px;max-height:96vh}#cloth-shop .cs-doll{flex:0 0 auto;height:30vh}#cloth-shop .cs-doll canvas{max-height:28vh;width:auto}#cloth-shop .cs-grid{grid-template-columns:repeat(3,1fr)}}
`;

// 가게에서 파는 것 (가격 있고 숨김 아닌 것) — 종류별
export const shopList = (kind) => Object.entries(CLOTHES).filter(([, c]) => c.kind === kind && c.price && !c.hidden && (!c.winter || isWinter())); // ❄️ 겨울 옷은 시즌에만

export class ClothShop {
  constructor() {
    this.el = null;
  }

  get isOpen() {
    return !!this.el;
  }

  open({ outfit, coins, owned, onBuy, onClose, kind = 'top' } = {}) {
    if (this.el) return;
    if (!document.getElementById('cloth-shop-css')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'cloth-shop-css', textContent: CSS }));
    this.cb = { outfit, coins, owned, onBuy, onClose };
    this.kind = kind;
    this.pick = null; // { id, color }
    this.busy = false;
    this.confirm = false;
    const el = document.createElement('div');
    el.id = 'cloth-shop';
    el.innerHTML = `<div class="cs-box"><div class="cs-doll"><canvas width="512" height="768"></canvas><small>입어 보는 건 무료예요</small></div><div class="cs-side"></div></div>`;
    document.body.appendChild(el);
    this.el = el;
    document.body.classList.add('cloth-open');
    this.cv = el.querySelector('canvas');
    this.choose(shopList(kind)[0]?.[0]);
  }

  close() {
    if (!this.el) return;
    this.el.remove();
    this.el = null;
    document.body.classList.remove('cloth-open');
    this.cb.onClose?.();
  }

  // 옷 고르기 → 색은 지금 고른 색 유지(없으면 분홍), 액세서리는 제 색
  choose(id) {
    if (!id) return this.render();
    const c = CLOTHES[id];
    const keep = this.pick && hasColorPick(CLOTHES[this.pick.id]) ? this.pick.color : null;
    this.pick = { id, color: !hasColorPick(c) ? c.color || '#ffffff' : keep || CLOTH_COLORS.find((x) => x === '#ff7fbf') || CLOTH_COLORS[0] };
    this.confirm = false;
    this.render();
    this.drawDoll();
  }

  async drawDoll() {
    if (!this.el) return;
    const p = this.pick;
    const o = { ...(this.cb.outfit?.() || {}) };
    if (p) o[CLOTHES[p.id].kind] = { id: p.id, color: p.color };
    if (p && ['top', 'bottom'].includes(CLOTHES[p.id].kind)) o.dress = null; // 원피스 입은 채 상·하의 입어 보기
    const token = (this.drawTok = (this.drawTok || 0) + 1);
    const tmp = document.createElement('canvas');
    tmp.width = this.cv.width;
    tmp.height = this.cv.height;
    await renderDoll(tmp, o, { size: 'big' });
    if (!this.el || token !== this.drawTok) return;
    const g = this.cv.getContext('2d');
    g.clearRect(0, 0, this.cv.width, this.cv.height);
    g.drawImage(tmp, 0, 0);
  }

  render() {
    const side = this.el.querySelector('.cs-side');
    const p = this.pick, c = p && CLOTHES[p.id];
    const coins = this.cb.coins?.() ?? 0;
    const have = c && c.color && this.cb.owned?.(p.id); // 제 색 소품은 하나만 (서버 acc_colors)
    const list = shopList(this.kind);
    side.innerHTML = `
      <div class="cs-head"><b>🛍️ 미나 꾸미기샵</b><button class="soft" data-a="close">✕</button></div>
      <div style="font-size:12px;color:#9a6a80">눌러서 입어 보고, 마음에 들면 [사기] · 산 옷은 가방(🎒)에 들어가요</div>
      <div class="cs-tabs">${KINDS.map((k) => `<button data-k="${k}" class="${k === this.kind ? 'on' : ''}">${KIND_ICON[k]} ${KIND_NAME[k]}</button>`).join('')}</div>
      <div class="cs-grid">${list.map(([id, it]) => `<button class="card${p?.id === id ? ' on' : ''}" data-id="${id}">
        ${it.color && this.cb.owned?.(id) ? '<span class="tag">있음</span>' : ''}
        <div class="pic" data-pic="${id}">${esc(it.icon)}</div><div class="nm">${esc(it.name)}</div><div class="pr">${it.price}💰</div></button>`).join('')}</div>
      ${c && hasColorPick(c) ? `<div class="cs-sec">🎨 색</div><div class="cs-row">${CLOTH_COLORS.map((col) => `<button class="sw${p.color === col ? ' on' : ''}" data-c="${col}" title="${esc(COLOR_NAMES[col])}" style="background:${col}"></button>`).join('')}<span style="font-size:12px;color:#9a6a80">${esc(COLOR_NAMES[p.color] || '')}</span></div>` : ''}
      ${c ? `<div class="cs-bill"><div class="line"><span>${esc(c.icon)} ${esc(c.name)}${!hasColorPick(c) ? '' : ' · ' + esc(COLOR_NAMES[p.color] || '')}</span><b>${c.price}💰</b></div><div class="line" style="color:#9a6a80"><span>가진 돈</span><span>${coins}💰</span></div></div>` : ''}
      <div class="cs-act">${this.confirm
        ? `<button data-a="back">조금 더 볼래</button><button class="main" data-a="ok" ${this.busy ? 'disabled' : ''}>살래요! (${c.price}💰)</button>`
        : `<button data-a="close">나가기</button><button class="main" data-a="buy" ${!c || have || this.busy ? 'disabled' : ''}>${have ? '✔ 이미 가방에 있어요' : c ? `💳 ${c.price}💰 사기` : '옷을 골라 봐요'}</button>`}</div>
      <div class="cs-msg"></div>`;
    // 썸네일: 지금 고른 색(액세서리는 제 색)으로 — 다 만들어지면 이모지 자리에 넣음
    for (const [id, it] of list) {
      const col = !hasColorPick(it) ? it.color || '#ffffff' : p && hasColorPick(CLOTHES[p.id]) && CLOTHES[p.id]?.kind === it.kind ? p.color : '#ff7fbf';
      thumbUrl(id, col).then((u) => {
        const box = u && this.el?.querySelector(`[data-pic="${id}"]`);
        if (box) box.innerHTML = `<img src="${u}" alt="">`;
      });
    }
    side.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.a === 'close') return this.close();
      if (b.dataset.a === 'buy') return this.ask();
      if (b.dataset.a === 'ok') return this.buy();
      if (b.dataset.a === 'back') return ((this.confirm = false), this.render());
      if (b.dataset.k) {
        this.kind = b.dataset.k;
        this.pick = null;
        return this.choose(shopList(this.kind)[0]?.[0]);
      }
      if (b.dataset.id) return this.choose(b.dataset.id);
      if (b.dataset.c) {
        this.pick.color = b.dataset.c;
        this.confirm = false;
        this.render();
        this.drawDoll();
      }
    };
  }

  msg(t) {
    const m = this.el?.querySelector('.cs-msg');
    if (m) m.textContent = t ? `💬 미나: ${t}` : '';
  }

  ask() {
    const c = this.pick && CLOTHES[this.pick.id];
    if (!c || this.busy) return;
    if (c.price > (this.cb.coins?.() ?? 0)) return this.msg('앗 돈이 모자라~ 가든에서 꽃 팔고 다시 와! 🌷');
    this.confirm = true;
    this.render();
    this.msg(`${c.name}, ${c.price}💰이야. 이걸로 할래?`);
  }

  async buy() {
    const p = this.pick, c = p && CLOTHES[p.id];
    if (!c || this.busy) return;
    this.busy = true;
    this.render();
    const r = await this.cb.onBuy?.(p.id, p.color);
    this.busy = false;
    if (!this.el) return;
    this.confirm = false;
    this.render();
    this.msg(r?.ok ? `${c.name} 득템! 가방(🎒)에서 눌러서 바로 입어봐 💕` : r?.msg || '사지 못했어');
  }
}
