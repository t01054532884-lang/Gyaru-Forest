// 💄 메이크업 패널 (기획 12번 1번 '메이크업샵 화면') — 어디서든 열 수 있는 독립 패널
// 지금은 세라 메이크업샵에서 열고, 셋로그 전환 뒤엔 메뉴 상점에서도 같은 패널을 씀.
// 열기: panel.open({ base, coins, onPreview(draft), onDone(draft, used, total), onCancel })
//   - 미리보기는 무료, [결제] 때 바뀐 카테고리 수만큼 (지우기·맨얼굴 무료)
//   - 진하기 슬라이더 · 3단계(두께·높이) · 질감 · 앞머리 흐림 · 전/후 비교 · 되돌리기(30) · 화장 저장 3칸
//   - 🔒 잠긴 옵션(기획 21번 2-3): 미리보기는 무료, [결제] 전에 처음 한 번 100💰 해금 → 계속 사용 (onUnlock(key) → 서버 eco_makeup_unlock)
import { MAKEUP_CATS, BARE_MAKEUP, normalizeMakeup, usedCosmetics, drawBrowIcon, isLocked, lockedInUse, lockKey, UNLOCK_PRICE, unlockPrice, LENS_DESIGNS, lensDesignUrl, faceArtReady, nailArtReady, drawHand } from './face.js';
import { DrawEditor } from './makeupDraw.js';
import { setStageDraw } from './dollStage.js';
import { adButtonHtml } from './adReward.js';
import { StickerMover } from './stickerMove.js';
import { GAL_LOOKS } from './galLooks.js'; // 갸루 원탭 룩 4개 (기획 48 5장 · 데이터 3팀)

const UNDO_MAX = 30;
const clone = (o) => JSON.parse(JSON.stringify(o));
// 👁️ 렌즈 디자인 칩 (기획 24 5-3): 기본 + 데일리 10 · 갸루 왕눈 7 · 포인트 5, 흑백 그림 × 지금 렌즈 색 미리보기
function lensChips(sec, v, set, lockOf) {
  const groups = [['daily', '👁️ 데일리 렌즈'], ['gal', '💖 갸루 왕눈'], ['point', '✨ 포인트']];
  const chip = (row, val, name) => {
    const b = document.createElement('button');
    const locked = val !== 'basic' && lockOf('shape', val);
    b.className = 'chip lens-chip' + (v.shape === val ? ' on' : '') + (locked ? ' locked' : '');
    const url = lensDesignUrl(val);
    b.innerHTML = `<span class="lens-swatch" style="background:${v.color}">${url ? `<img src="${url}" alt="">` : ''}</span><span>${esc(name)}${locked ? ' 🔒' : ''}</span>`;
    if (locked) b.title = `🔒 ${unlockPrice(lockKey('lens', 'shape', val))}💰 해금 · 미리보기는 무료`;
    b.onclick = () => set(val);
    row.appendChild(b);
  };
  chip(sec('✏️ 디자인'), 'basic', '기본(무늬 없음)');
  for (const [g, title] of groups) {
    const row = sec(title);
    for (const [val, [name, gg]] of Object.entries(LENS_DESIGNS)) if (gg === g) chip(row, val, name);
  }
}
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const LOOK_CSS = `
#makeup .mk-looks{display:flex;gap:6px;align-items:center;overflow-x:auto;padding:4px 2px 6px;scrollbar-width:none}
#makeup .mk-looks:empty{display:none}
#makeup .mk-looks-t{font-size:12px;font-weight:800;color:#c0306e;white-space:nowrap}
#makeup .mk-look{display:inline-flex;flex-direction:column;align-items:center;gap:2px;white-space:nowrap;min-height:44px;padding:4px 8px;border-color:#ff9ec4;font-size:12px}
#makeup .mk-look.on{background:#ff4fa0;color:#fff;border-color:#ff4fa0}
#makeup .mk-look img{width:auto;height:48px;max-width:96px;object-fit:contain}
`;
export class MakeupPanel {
  constructor(game) {
    this.game = game;
    if (!document.getElementById('mk-look-css')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'mk-look-css', textContent: LOOK_CSS }));
    this.el = document.getElementById('makeup');
    this.el.innerHTML = `
      <div class="closet-head">💄 세라 메이크업 <span>발라보고 마음에 들면 결제</span></div>
      <div class="mk-ad"></div>
      <div class="mk-looks"></div>
      <div id="mk-tabs"></div>
      <div id="mk-body"></div>
      <div class="mk-slots"></div>
      <div id="mk-receipt"></div>
      <div class="mk-actions">
        <button class="soft" data-a="undo" title="되돌리기">↶</button>
        <button class="soft" data-a="compare" title="전/후 비교">◐ 전/후</button>
        <button class="soft" data-a="clean">🧼 클렌징</button>
        <button class="soft" data-a="cancel">취소</button>
        <button class="big" data-a="pay">결제</button>
      </div>`;
    this.tab = 'brow';
    this.el.querySelector('.mk-actions').onclick = (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a) this[a]();
    };
    // 갸루 원탭 룩: 누르면 무료로 입혀 보기 → [결제] 때 지금 규칙대로 칸마다 값 (룩 자체 값 없음)
    this.el.querySelector('.mk-looks').onclick = (e) => {
      const id = e.target.closest('[data-look]')?.dataset.look;
      if (id) this.applyLook(id);
    };
    this.el.querySelector('.mk-slots').onclick = (e) => {
      const b = e.target.closest('[data-slot]');
      if (b) this.slot(Number(b.dataset.slot), b.dataset.op);
    };
  }

  get isOpen() {
    return !this.el.classList.contains('hidden');
  }

  open({ base, onPreview, onDone, onCancel, onUnlock, unlocks, freeBrow = false }) {
    this.freeBrow = freeBrow;
    this.unlocks = unlocks || new Set();
    this.base = normalizeMakeup(base);
    this.draft = clone(this.base);
    this.look = null;
    this.undoStack = [];
    this.comparing = false;
    this.drawMode = false; // 🖌️ 열 때는 일반 설정부터
    this.cb = { onPreview, onDone, onCancel, onUnlock };
    this.el.classList.remove('hidden');
    document.body.classList.add('makeup-open');
    this.render();
    faceArtReady().then(() => !this.el.classList.contains('hidden') && this.preview()); // 스티커·주얼 그림 다 불러진 뒤 한 번 더
  }

  close() {
    if (this.drawMode) { this.drawMode = false; setStageDraw(null); }
    this.el.classList.add('hidden');
    document.body.classList.remove('makeup-open');
  }

  preview() {
    this.cb.onPreview?.(this.comparing ? this.base : this.draft);
  }

  // 값 바꾸기 (되돌리기 기록 → 미리보기)
  change(fn, { rerender = true, record = true } = {}) {
    if (record) {
      this.undoStack.push(clone(this.draft));
      if (this.undoStack.length > UNDO_MAX) this.undoStack.shift();
    }
    fn(this.draft[this.tab]);
    this.look = null; // 손으로 바꾸면 룩 표시 끔
    this.comparing = false;
    this.preview();
    if (rerender) this.render();
    else this.renderReceipt();
  }

  undo() {
    const s = this.undoStack.pop();
    if (!s) return this.game.toast('더 되돌릴 게 없어요');
    this.draft = s;
    this.comparing = false;
    this.preview();
    this.render();
  }

  // ◐ 누를 때마다 바르기 전 ↔ 지금 바꾸기
  compare() {
    this.comparing = !this.comparing;
    this.preview();
    this.el.querySelector('[data-a=compare]').classList.toggle('on', this.comparing);
    this.el.querySelector('[data-a=compare]').textContent = this.comparing ? '◑ 바르기 전' : '◐ 전/후';
  }

  clean() {
    this.undoStack.push(clone(this.draft));
    this.draft = clone(BARE_MAKEUP);
    this.comparing = false;
    this.preview();
    this.render();
    this.game.toast('🧼 클렌징 완료! 지우는 건 무료예요');
  }

  cancel() {
    this.close();
    this.cb.onCancel?.();
  }

  // 🔓 해금 (처음 한 번 100💰)
  async unlock(key) {
    if (this.unlocking) return;
    this.unlocking = true;
    const r = await this.cb.onUnlock?.(key);
    this.unlocking = false;
    if (r?.ok) {
      this.unlocks.add(key);
      this.game.toast('🔓 해금! 이제 계속 쓸 수 있어요 (쓸 때만 시술비)');
    } else if (r) this.game.toast(r.msg || '해금하지 못했어요');
    this.render();
  }

  pay() {
    if (lockedInUse(this.draft, this.unlocks, this.base).length) return this.game.toast('잠긴 화장품은 먼저 해금해요 (미리보기는 무료)');
    // 연타 막기: 결제 처리 중엔 다시 안 받음 (서버도 행 잠금으로 1번만)
    if (this.paying) return;
    this.paying = true;
    setTimeout(() => (this.paying = false), 1500);
    const used = usedCosmetics(this.base, this.draft, { freeBrow: this.freeBrow });
    const total = used.reduce((a, u) => a + u.price, 0);
    const out = normalizeMakeup(this.draft);
    out.draw = out.draw || ''; // 🖌️ 다 지웠으면 '' 로 보내야 서버도 지움 (안 보내면 예전 그림 유지)
    out.stickerAt = out.stickerAt || null; // 💗 처음 자리면 null (서버도 지움)
    out.stickerSize = out.stickerSize || 0; // 💗 보통 = 0
    this.cb.onDone?.(out, used, total);
  }

  applyLook(id) {
    const look = GAL_LOOKS.find((l) => l.id === id);
    if (!look) return;
    this.undoStack.push(clone(this.draft));
    if (this.undoStack.length > UNDO_MAX) this.undoStack.shift();
    const next = clone(this.draft);
    for (const [cat, v] of Object.entries(look.makeup)) next[cat] = { ...(BARE_MAKEUP[cat] || {}), ...v };
    this.draft = normalizeMakeup(next);
    this.look = id;
    this.comparing = false;
    this.preview();
    this.render();
    this.game.toast(`${look.name} 룩을 입혀 봤어요 · 입어 보기는 무료, 마음에 들면 [결제]`);
  }

  renderLooks() {
    const box = this.el.querySelector('.mk-looks');
    if (!GAL_LOOKS.length || this.drawMode) return void (box.innerHTML = '');
    box.innerHTML = `<span class="mk-looks-t">갸루 원탭 룩</span>${GAL_LOOKS.map((l) => `<button class="chip mk-look${this.look === l.id ? ' on' : ''}" data-look="${l.id}"><img src="/icons/ui-look-${l.id}.webp" alt="" draggable="false" onerror="this.remove()">${esc(l.name)}</button>`).join('')}`;
  }

  // 💾 화장 저장 3칸: 저장된 칸 누르면 불러오기(지금과 다른 카테고리만 결제), 💾 = 지금 화장 저장
  slot(i, op) {
    const s = this.game.state;
    s.makeupSlots ||= [null, null, null];
    if (op === 'save') {
      s.makeupSlots[i] = { name: `내 화장 ${i + 1}`, makeup: normalizeMakeup(this.draft) };
      this.game.changed();
      this.game.toast(`💾 내 화장 ${i + 1}에 저장했어요 (결제는 [결제] 때만)`);
    } else {
      const sl = s.makeupSlots[i];
      if (!sl) return this.game.toast('비어 있어요 — 💾로 지금 화장을 저장해요');
      this.undoStack.push(clone(this.draft));
      this.draft = normalizeMakeup(sl.makeup);
      this.comparing = false;
      this.preview();
      this.game.toast(`📂 ${sl.name}을 불러왔어요 · 지금과 다른 화장품만 결제`);
    }
    this.render();
  }

  render() {
    dispatchEvent(new CustomEvent('garu-mk-tab', { detail: this.tab })); // 🔍 큰 그림이 이 종류 자리로 확대 (dollStage FOCUS)
    this.el.querySelector('.mk-ad').innerHTML = adButtonHtml('shop'); // 📺 광고 보고 100💰 (기획 44)
    const used = usedCosmetics(this.base, this.draft, { freeBrow: this.freeBrow });
    const usedIds = new Set(used.map((u) => u.cat.id));
    const tabs = this.el.querySelector('#mk-tabs');
    // 💅 네일은 마을 네일숍에서 (제작자 12/7) — 화장 창엔 안내만
    tabs.innerHTML = MAKEUP_CATS.filter((c) => !c.hand).map((c) => `<button class="mk-tab${this.tab === c.id ? ' on' : ''}${usedIds.has(c.id) ? ' used' : ''}" data-tab="${c.id}"><span class="ic">${c.icon}</span>${c.name}${c.id === 'liner' || c.id === 'brow' ? '<i class="new">🖌️</i>' : ''}</button>`).join('') + '<span class="mk-tab" style="opacity:.75;cursor:default" title="마을 뷰티 거리 네일숍"><span class="ic">💅</span>네일은 네일숍에서</span>';
    const sl = this.tabScroll || 0; // 폰 가로 스크롤 자리 유지 (다시 그려도 안 튀게)
    tabs.scrollLeft = sl;
    tabs.onscroll = () => (this.tabScroll = tabs.scrollLeft);
    tabs.onclick = (e) => {
      const t = e.target.closest('[data-tab]')?.dataset.tab;
      if (t) {
        this.tab = t;
        if (this.drawMode) { this.drawMode = false; setStageDraw(null); } // 다른 탭 = 그리기 끝
        this.render();
      }
    };
    this.renderLooks();
    this.renderBody();
    this.renderSlots();
    this.renderReceipt(used);
  }

  renderBody() {
    this.el.querySelector('#mk-body').onclick = null; // 🖌️ 직접 그리기 화면이 몸통에 단 클릭(붓 크기 data-size)이 다른 탭(스티커 크기)에 남지 않게
    // 🖌️ 직접 그리기 중 (12/17) — 위쪽 얼굴에 그리고, 여기엔 도구만
    if (this.drawMode) return (this.drawEd ||= new DrawEditor(this)).render(this.el.querySelector('#mk-body'));
    const cat = MAKEUP_CATS.find((c) => c.id === this.tab);
    const v = this.draft[cat.id];
    const body = this.el.querySelector('#mk-body');
    body.innerHTML = `<div class="mk-price">${cat.icon} ${cat.name} · 쓰면 ${cat.price}💰 (몇 번을 바꿔도 1번 · 지우기는 무료) · 🔒 = 처음 한 번 ${cat.id === 'lens' ? '100~150' : UNLOCK_PRICE}💰 해금, 미리보기는 무료</div>`;
    // 🖌️ 직접 그리기 버튼 (제작자 12/17: 따로 탭 말고 직접 그리면 좋은 탭 안에) — 아이라인·눈썹 = 크게, 아이섀도 = 작게(설정이 더 편해서)
    const DRAW_KIND = { liner: 'l', brow: 'b', shadow: 's' }[cat.id];
    if (DRAW_KIND) {
      const big = DRAW_KIND !== 's';
      const go = Object.assign(document.createElement('button'), { className: 'chip mk-go-draw', textContent: big ? (cat.id === 'brow' ? '직접 그리기 — 위 얼굴에 눈썹을 손가락으로' : '아이라인 꼬리 그리기 — 눈꼬리에서 끌기만') : '섀도도 직접 그리기' });
      go.style.cssText = big ? 'display:block;width:100%;margin:6px 0 4px;padding:10px;background:#ff4fa0;color:#fff;border:0;font-weight:800;font-size:14px' : 'margin:4px 0 2px;border-color:#ff9ec4;color:#c0306e;font-size:12px';
      go.onclick = () => (this.drawEd ||= new DrawEditor(this)).start(DRAW_KIND);
      body.appendChild(go);
    }
    // 💅 손에 하는 화장(네일)은 얼굴 대신 손 그림으로 미리보기
    if (cat.hand) {
      const cv = document.createElement('canvas');
      cv.width = 220;
      cv.height = 300;
      cv.className = 'mk-hand';
      cv.style.cssText = 'display:block;margin:6px auto;max-height:34vh;width:auto';
      body.appendChild(cv);
      nailArtReady().then(() => drawHand(cv, this.draft[cat.id]));
    }
    const lockOf = (field, val) => isLocked(cat.id, field, val) && !this.unlocks.has(lockKey(cat.id, field, val));
    const sec = (title) => {
      const d = document.createElement('div');
      d.className = 'sec';
      d.innerHTML = `<div class="sec-title">${title}</div><div class="row"></div>`;
      body.appendChild(d);
      return d.querySelector('.row');
    };
    const chips = (title, options, cur, set, field) => {
      const row = sec(title);
      for (const [val, name] of options) {
        const b = document.createElement('button');
        const locked = field && lockOf(field, val);
        b.className = 'chip' + (cur === val ? ' on' : '') + (locked ? ' locked' : '');
        b.textContent = name + (locked ? ' 🔒' : '');
        b.onclick = () => this.change((c) => set(c, val));
        row.appendChild(b);
      }
      return row;
    };
    if (cat.shape) {
      if (cat.id === 'brow') {
        // 눈썹 모양은 그림 칩
        const row = sec('✏️ 모양');
        for (const [val, name] of Object.entries(cat.shape)) {
          const b = document.createElement('button');
          b.className = 'chip brow-chip' + (v.shape === val ? ' on' : '');
          const cv = document.createElement('canvas');
          cv.width = 88;
          cv.height = 40;
          drawBrowIcon(cv, val, v.color);
          b.append(cv, Object.assign(document.createElement('span'), { textContent: name }));
          b.onclick = () => this.change((c) => (c.shape = val));
          row.appendChild(b);
        }
      } else if (cat.id === 'lens') lensChips(sec, v, (x) => this.change((c) => (c.shape = x)), lockOf);
      else chips('✏️ 스타일', Object.entries(cat.shape), v.shape, (c, x) => (c.shape = x), 'shape');
    }
    if (cat.colors) {
      const row = sec('🎨 색');
      for (const o of cat.colors) {
        const b = document.createElement('button');
        const locked = lockOf('color', o.c);
        b.className = 'sw' + (v.color === o.c ? ' on' : '') + (locked ? ' locked' : '');
        b.style.background = o.c;
        b.title = o.n + (locked ? ` · 🔒 ${unlockPrice(lockKey(cat.id, 'color', o.c))}💰 해금` : '');
        b.onclick = () => this.change((c) => (c.color = o.c));
        row.appendChild(b);
      }
      row.insertAdjacentHTML('beforeend', `<span class="hint">${esc(cat.colors.find((o) => o.c === v.color)?.n || '')}</span>`);
    }
    if (cat.amount) {
      const row = sec('💧 진하기');
      row.innerHTML = `<input type="range" class="mk-amount" min="0" max="100" step="5" value="${v.amount}"><b class="mk-amount-v">${v.amount}</b>`;
      const rng = row.querySelector('input');
      let first = true;
      rng.oninput = () => {
        this.change((c) => (c.amount = Number(rng.value)), { rerender: false, record: first });
        first = false;
        row.querySelector('.mk-amount-v').textContent = rng.value;
      };
      rng.onchange = () => (first = true);
    }
    if (cat.size) chips('📏 두께', cat.size.map((n, i) => [i, n]), v.size, (c, x) => (c.size = x));
    if (cat.pos) chips('↕️ 높이', cat.pos.map((n, i) => [i, n]), v.pos, (c, x) => (c.pos = x));
    if (cat.texture) chips('✨ 질감', Object.entries(cat.texture), v.texture, (c, x) => (c.texture = x));
    if (cat.fade) chips('🌫️ ' + cat.fade, [[false, '끄기'], [true, '켜기']], v.fade, (c, x) => (c.fade = x));
    for (const g of cat.groups || []) chips(g.name, Object.entries(g.opts), v[g.key], (c, x) => (c[g.key] = x), g.key);
    // 💗 스티커 자리 옮기기 (12/17) — 확대 얼굴에서 끌어 옮김, 무료
    if (cat.id === 'sticker' && v.shape !== 'none') (this.stickerMv ||= new StickerMover(this)).render(body);
  }

  renderSlots() {
    const sl = this.game.state.makeupSlots || [null, null, null];
    this.el.querySelector('.mk-slots').innerHTML = [0, 1, 2].map((i) => `<span class="mk-slot${sl[i] ? ' full' : ''}"><button data-slot="${i}" data-op="load">${sl[i] ? '📂 ' + esc(sl[i].name) : `빈 칸 ${i + 1}`}</button><button data-slot="${i}" data-op="save" title="지금 화장 저장">💾</button></span>`).join('');
  }

  renderReceipt(used = usedCosmetics(this.base, this.draft, { freeBrow: this.freeBrow })) {
    const coins = this.game.state.coins;
    const total = used.reduce((a, u) => a + u.price, 0);
    const short = total > coins;
    const locked = lockedInUse(this.draft, this.unlocks, this.base);
    const lockHtml = locked.map((l) => `<div class="line lock"><span>🔒 ${l.cat.icon} ${l.cat.name} · ${esc(l.name)} 해금 필요</span><button class="soft" data-unlock="${esc(l.key)}">💗 ${unlockPrice(l.key)}으로 열기</button></div>`).join('');
    this.el.querySelector('#mk-receipt').innerHTML = lockHtml + (used.length
      ? used.map((u) => `<div class="line"><span>${u.cat.icon} ${u.cat.name} · ${esc(u.label)}</span><span>${u.free ? '<b class="mk-free">0💰</b>' : u.price + '💰'}</span></div>`).join('') +
        `<div class="total"><span>쓴 화장품 ${used.length}개</span><b>${total}💰</b></div>` +
        (short ? `<div class="short">보유 ${coins}💰 · ${total - coins}💰 모자라요</div>` : '')
      : '아직 바른 화장품이 없어요. 마음껏 발라보세요 💕');
    this.el.querySelectorAll('[data-unlock]').forEach((b) => (b.onclick = () => this.unlock(b.dataset.unlock)));
    const pay = this.el.querySelector('[data-a=pay]');
    pay.disabled = short || locked.length > 0;
    pay.textContent = total ? `${total}💰 결제` : '완료';
    this.el.querySelectorAll('.mk-tab').forEach((b) => b.classList.toggle('used', used.some((u) => u.cat.id === b.dataset.tab)));
  }
}
