// 💅 네일숍 (기획 12번 L·v8 · 제작자 12/7 "네일숍 따로 만들어") — 마을 뷰티 거리의 새 가게
// - 큰 2D 손 그림(public/makeup/nail/hand.png) 위에 모양 4×길이 3 (기획 23 N-1 마스크) · 색 8 · 아트 12 (기획 23 N-2 텍스처) (face.js drawHand)
// - 미리보기는 무료 → [결제] 때 시술비(makeup:nail 40, 지우기는 무료) = 서버 eco_makeup 의 nail 칸
// - 잠긴 아트는 🔒 → [💗 100으로 열기] = eco_makeup_unlock (처음 한 번, 그 뒤 계속 사용)
// 열기: shop.open({ base: makeup, unlocks:Set, coins:()=>n, onUnlock(key)→{ok}|{error,msg}, onPay(nail, cost)→{ok}|{error,msg}, onClose(), skin, gem })
//   gem = 큐빅 네일(gem_nail) 착용 중 → 51 손(A51)에서만 고른 손톱 위에 큐빅을 얹어 보임 (3팀 12/24). 꺼짐이면 안 씀
import { MAKEUP_CATS, BARE_MAKEUP, isLocked, lockKey, UNLOCK_PRICE, nailArtReady, drawHand, normalizeMakeup, HAND_TIPS_BOX } from './face.js';
import { A51 } from './avatar51Flag.js';
// 💅 51 새 손 (test · A51 일 때만, 3팀 12/24): 두 손 · 손톱 10개 · 피부색. 꺼지면 import 도 안 함 → 지금 손 그대로
let p51 = null;
const N51_W = 600; // 두 손이라 가로로 넓게 (세로는 보이는 칸 비율로)

const CAT = MAKEUP_CATS.find((c) => c.id === 'nail');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const same = (a, b) => a.shape === b.shape && a.color === b.color && a.art === b.art && (a.len || 'mid') === (b.len || 'mid') && (a.artc || 'orig') === (b.artc || 'orig');
const G = (k) => CAT.groups.find((g) => g.key === k);

const CSS = `
#nail-shop{position:fixed;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;background:rgba(60,20,45,.35);font-family:inherit}
#nail-shop .ns-box{display:flex;gap:14px;width:min(860px,96vw);max-height:94vh;background:#fff7fb;border:3px solid #ff9ec4;border-radius:22px;box-shadow:0 10px 30px rgba(255,79,160,.25);padding:14px;box-sizing:border-box}
#nail-shop .ns-hand{position:relative;flex:0 0 42%;display:flex;align-items:center;justify-content:center;background:linear-gradient(#ffe3ef,#fff);border-radius:16px}
#nail-shop .ns-hand canvas{max-width:100%;max-height:80vh;height:auto}
#nail-shop .ns-hand.n51{overflow:hidden}
#nail-shop .ns-hand.n51 canvas{-webkit-mask-image:linear-gradient(#000 74%,transparent 99%);mask-image:linear-gradient(#000 74%,transparent 99%)}
#nail-shop .ns-hand.n51wait canvas{visibility:hidden}
#nail-shop .ns-zoom{position:absolute;left:8px;bottom:8px;border:2px solid #f3c2da;background:#fff;border-radius:999px;padding:5px 10px;font-size:13px;font-weight:700;color:#c0306e;cursor:pointer}
#nail-shop .ns-zoom.on{border-color:#ff4fa0;box-shadow:0 0 0 3px #ffd1e6}
#nail-shop .ns-side{flex:1;display:flex;flex-direction:column;min-width:0;overflow:auto}
#nail-shop .ns-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px}
#nail-shop .ns-head b{font-size:18px;color:#e0307e}
#nail-shop .ns-sec{font-weight:700;color:#7a3a5a;margin:10px 0 6px;font-size:14px}
#nail-shop .ns-row{display:flex;flex-wrap:wrap;gap:6px}
#nail-shop .chip{border:2px solid #ffc4dd;background:#fff;border-radius:999px;padding:6px 11px;font-size:13px;cursor:pointer}
#nail-shop .chip.on{background:#ff6fb5;border-color:#ff6fb5;color:#fff}
#nail-shop .chip.locked{opacity:.85}
#nail-shop .sw{width:30px;height:30px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 2px #ffc4dd;cursor:pointer}
#nail-shop .sw.on{box-shadow:0 0 0 3px #ff4fa0}
#nail-shop .ns-bill{margin-top:12px;background:#fff;border:2px dashed #ffc4dd;border-radius:14px;padding:8px 10px;font-size:13px}
#nail-shop .ns-bill .line{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:3px 0}
#nail-shop .ns-act{display:flex;gap:8px;margin-top:10px}
#nail-shop .ns-act button,#nail-shop .soft{border:none;border-radius:999px;padding:9px 14px;font-weight:700;cursor:pointer;background:#ffe3ef;color:#c0306e}
#nail-shop .ns-act .main{flex:1;background:#ff4fa0;color:#fff}
#nail-shop .ns-act .main:disabled{background:#f3b6cf}
#nail-shop .ns-msg{min-height:18px;color:#7a3a5a;font-size:13px;margin-top:8px}
#nail-shop .ns-msg:not(:empty){background:#fff;border:2px solid #ffc4dd;border-radius:14px;padding:7px 10px}
@media (max-width:640px){#nail-shop .ns-box{flex-direction:column;padding:10px;max-height:96vh}#nail-shop .ns-hand{flex:0 0 auto;height:36vh}#nail-shop .ns-hand canvas{max-height:35vh;width:auto}}
`;

export class NailShop {
  constructor() {
    this.el = null;
  }

  get isOpen() {
    return !!this.el;
  }

  async open({ base, unlocks, coins, onUnlock, onPay, onClose, skin, gem = false } = {}) {
    if (this.el) return;
    if (!document.getElementById('nail-shop-css')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'nail-shop-css', textContent: CSS }));
    this.cb = { coins, onUnlock, onPay, onClose };
    this.unlocks = unlocks || new Set();
    this.base = { ...BARE_MAKEUP.nail, ...normalizeMakeup(base).nail };
    this.draft = { ...this.base };
    // 처음 들어오면 맨손이 아니라 기본 모양으로 바로 보여 줌 (미리보기라 무료)
    if (this.draft.shape === 'none') this.draft.shape = 'almond';
    this.busy = false;
    this.confirm = false;
    const el = document.createElement('div');
    el.id = 'nail-shop';
    el.innerHTML = `<div class="ns-box"><div class="ns-hand"><canvas width="460" height="476"></canvas><button class="ns-zoom on" title="손끝 확대 ↔ 손 전체">🔍 손끝</button></div><div class="ns-side"></div></div>`;
    document.body.appendChild(el);
    this.el = el;
    document.body.classList.add('nail-open');
    this.cv = el.querySelector('canvas');
    this.zoom = true; // 💅 손끝부터 크게 (제작자 12/13) — 🔍 로 손 전체
    this.skin = skin;
    this.gem = !!(A51 && gem);
    this.n51 = null;
    el.querySelector('.ns-zoom').onclick = (e) => {
      this.zoom = !this.zoom;
      if (this.n51) this.size51();
      else Object.assign(this.cv, this.zoom ? { width: 460, height: 476 } : { width: 420, height: 640 });
      e.currentTarget.classList.toggle('on', this.zoom);
      e.currentTarget.textContent = this.zoom ? '🔍 손끝' : '🖐 손 전체';
      this.drawHand();
    };
    this.render();
    const hb = this.el.querySelector('.ns-hand');
    if (A51) hb.classList.add('n51wait'); // 새 손이 올 때까지 옛 손을 안 보임
    await Promise.all([nailArtReady(), A51 && this.load51()]);
    hb.classList.remove('n51wait');
    this.drawHand();
  }

  // 51 새 손 불러오기 — 실패하면 지금 손으로 (n51 = null)
  async load51() {
    try {
      const m = await (p51 ||= import('./nail51.js'));
      await m.nail51Ready();
      if (!this.el) return;
      this.n51 = m;
      this.el.querySelector('.ns-hand').classList.add('n51'); // 51 손은 칸 가운데, 손목 쪽은 배경으로 스르르 사라지게 (제작자 12/24: "손 가운데로")
      this.size51();
    } catch (e) {
      p51 = null;
      console.warn('[a51] 새 손 그림 실패 → 지금 손으로', e);
    }
  }

  size51() {
    Object.assign(this.cv, { width: N51_W, height: Math.round(N51_W / this.n51.nail51Aspect(this.zoom)) });
  }

  close(paid = false) {
    if (!this.el) return;
    this.el.remove();
    this.el = null;
    this.n51?.release51();
    this.n51 = null;
    document.body.classList.remove('nail-open');
    this.cb.onClose?.(paid);
  }

  drawHand() {
    if (!this.el) return;
    if (this.n51) {
      const nail = this.draft;
      if (this.gem) this.n51.nail51GemReady(nail).then(() => { if (this.el && this.draft === nail) this.n51?.drawHand51(this.cv, nail, { zoom: this.zoom, skin: this.skin, gem: true }); }); // 큐빅 그림(그 모양 · 길이 4장)이 오면 다시 그림
      this.n51.drawHand51(this.cv, nail, { zoom: this.zoom, skin: this.skin, gem: this.gem });
    }
    else drawHand(this.cv, this.draft, this.zoom ? HAND_TIPS_BOX : null);
  }

  locked(field, val) {
    return isLocked('nail', field, val) && !this.unlocks.has(lockKey('nail', field, val));
  }

  // 시술비: 바꾼 게 있고 지우기(맨손)가 아니면 1회
  cost() {
    if (same(this.draft, this.base) || this.draft.shape === 'none') return 0;
    return CAT.price;
  }

  lockedNow() {
    const d = this.draft;
    if (d.shape === 'none') return [];
    return [['art', d.art]].filter(([f, v]) => this.locked(f, v)).map(([f, v]) => ({ key: lockKey('nail', f, v), name: G('art').opts[v] }));
  }

  set(field, val) {
    this.draft[field] = val;
    if (field !== 'shape' && this.draft.shape === 'none') this.draft.shape = 'almond';
    this.confirm = false;
    this.render();
    this.drawHand();
    // 리코 말풍선 (기획 21번 2-4)
    if (field === 'art' && val === 'french') this.msg('프렌치는 처음부터 열려 있어. 깔끔하게 시작하기 딱 좋아!');
    else if (field === 'art' && this.locked('art', val)) this.msg(`이 아트는 처음 한 번만 ${UNLOCK_PRICE}💰 내면 계속 쓸 수 있어. 열어 줄까?`);
  }

  // 💬 리코 말풍선
  msg(t) {
    const m = this.el?.querySelector('.ns-msg');
    if (m) m.textContent = t ? `💬 리코: ${t}` : '';
  }

  render() {
    const d = this.draft;
    const side = this.el.querySelector('.ns-side');
    // 🖌️ 아트 '없음'이면 아트 색은 눌러도 변화 없음 → 흐리게 + 안내 (관리자팀 12/18, 3팀 버튼 전수 검사)
    const noArt = !d.art || d.art === 'noart';
    const chip = (field, val, name) => {
      const lk = this.locked(field, val);
      return `<button class="chip${d[field] === val ? ' on' : ''}${lk ? ' locked' : ''}" data-f="${field}" data-v="${esc(val)}">${esc(name)}${lk ? ` 🔒${UNLOCK_PRICE}` : ''}</button>`;
    };
    const cost = this.cost();
    const locks = this.lockedNow();
    const coins = this.cb.coins?.() ?? 0;
    const changed = !same(d, this.base);
    side.innerHTML = `
      <div class="ns-head"><b>💅 네일숍 리코</b><button class="soft" data-a="close">✕</button></div>
      <div style="font-size:12px;color:#9a6a80">손에 대 보는 건 무료 · 마음에 들면 [결제] 때 시술비 ${CAT.price}💰 · 지우기는 무료 · 🔒 아트는 처음 한 번 ${UNLOCK_PRICE}💰</div>
      <div class="ns-sec">💅 모양</div>
      <div class="ns-row">${Object.entries(CAT.shape).map(([v, n]) => chip('shape', v, v === 'none' ? '맨손(지우기)' : n)).join('')}</div>
      <div class="ns-sec">🎨 색</div>
      <div class="ns-row">${CAT.colors.map((o) => `<button class="sw${d.color === o.c ? ' on' : ''}" data-f="color" data-v="${o.c}" title="${esc(o.n)}" style="background:${o.c}"></button>`).join('')}<span style="align-self:center;font-size:12px;color:#9a6a80">${esc(CAT.colors.find((o) => o.c === d.color)?.n || '')}</span></div>
      <div class="ns-sec">✨ 아트</div>
      <div class="ns-row">${Object.entries(G('art').opts).map(([v, n]) => chip('art', v, n)).join('')}</div>
      <div class="ns-sec">🖌️ 아트 색 <small style="color:#9a6a80">${noArt ? '(아트를 먼저 골라요)' : '(검정 바탕 + 골드 호피처럼 섞어 봐요)'}</small></div>
      <div class="ns-row"${noArt ? ' style="opacity:.4;pointer-events:none" aria-disabled="true"' : ''}>${Object.entries(G('artc').opts).map(([v, n]) => chip('artc', v, n)).join('')}</div>
      <div class="ns-sec">📏 길이</div>
      <div class="ns-row">${Object.entries(G('len').opts).map(([v, n]) => chip('len', v, n)).join('')}</div>
      <div class="ns-bill">
        ${locks.map((l) => `<div class="line"><span>🔒 ${esc(l.name)} 아트는 아직 잠겨 있어요</span><button class="soft" data-unlock="${esc(l.key)}">💗 ${UNLOCK_PRICE}으로 열기</button></div>`).join('')}
        <div class="line"><span>${changed ? (d.shape === 'none' ? '💅 네일 지우기' : `💅 ${esc(CAT.shape[d.shape])} · ${esc(CAT.colors.find((o) => o.c === d.color)?.n || '')} · ${esc(G('art').opts[d.art])}${d.art !== 'noart' && d.artc && d.artc !== 'orig' ? ` (${esc(G('artc').opts[d.artc])})` : ''} · ${esc(G('len').opts[d.len || 'mid'])}`) : '지금 네일 그대로'}</span><b>${cost}💰</b></div>
        <div class="line" style="color:#9a6a80"><span>가진 돈</span><span>${coins}💰</span></div>
      </div>
      <div class="ns-act">${this.confirm
        ? `<button data-a="back">조금 더 볼래</button><button class="main" data-a="ok" ${this.busy ? 'disabled' : ''}>좋아요! (${cost}💰)</button>`
        : `<button data-a="cancel">취소</button><button class="main" data-a="pay" ${locks.length || this.busy ? 'disabled' : ''}>${changed && !cost ? '💅 지우기 (무료)' : `💳 ${cost || CAT.price}💰 결제`}</button>`}
      </div>
      <div class="ns-msg"></div>`;
    side.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.unlock) return this.unlock(b.dataset.unlock);
      if (b.dataset.a === 'close' || b.dataset.a === 'cancel') return this.close(false);
      if (b.dataset.a === 'pay') return this.ask();
      if (b.dataset.a === 'ok') return this.pay();
      if (b.dataset.a === 'back') return ((this.confirm = false), this.render());
      if (b.dataset.f) this.set(b.dataset.f, b.dataset.v);
    };
  }

  async unlock(key) {
    if (this.busy) return;
    this.busy = true;
    const r = await this.cb.onUnlock?.(key);
    this.busy = false;
    if (!this.el) return;
    if (r?.ok) this.unlocks.add(key);
    this.render();
    this.msg(r?.ok ? `열렸다! 이제 이 아트는 언제든 네 거야 ✨ 시술비는 따로 ${CAT.price}💰이야.` : r?.error === 'no_money' ? `앗, ${UNLOCK_PRICE}💰이 조금 모자라~ 가든에서 꽃 팔고 다시 와! 🌷` : r?.msg || '열지 못했어');
  }

  // [결제] → 바꾼 게 없으면 안내, 지우기는 바로(무료), 아니면 "이대로 할까?" 한 번 묻기
  ask() {
    if (this.busy || this.lockedNow().length) return;
    if (same(this.draft, this.base)) return this.msg('아무것도 안 바꿨는데? 그대로도 예뻐~');
    const cost = this.cost();
    if (!cost) return this.pay();
    if (cost > (this.cb.coins?.() ?? 0)) return this.msg('앗, 코인이 조금 모자라~ 가든에서 모아서 다시 와! 🌷');
    this.confirm = true;
    this.render();
    this.msg(`시술비 ${cost}💰이야. 이대로 할까?`);
  }

  async pay() {
    if (this.busy || this.lockedNow().length) return;
    const cost = this.cost();
    if (cost > (this.cb.coins?.() ?? 0)) return this.msg('앗, 코인이 조금 모자라~ 가든에서 모아서 다시 와! 🌷');
    if (!cost) this.msg('지우는 건 공짜야. 맨손도 귀여워!');
    this.busy = true;
    this.render();
    const r = await this.cb.onPay?.({ ...this.draft }, cost);
    this.busy = false;
    if (!this.el) return;
    if (r?.ok) return this.close(true);
    this.confirm = false;
    this.render();
    this.msg(r?.msg || '결제하지 못했어요');
  }
}
