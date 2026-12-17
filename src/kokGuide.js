// 👆 콕 가이드 UI 틀 (기획 27번 2-1 · 3장 — 개발 2팀 12/14). 서버·단계 진행 연결은 나중에 (지금은 화면 틀만)
// 쓰는 법: game.kok.show({ target:'bar.garden', text:'🌷 가든을 눌러 봐!', step:4, total:8, hint:'아래 🌷 버튼 보여? 그거 눌러 봐!', onTap, onSkip, onQuit })
//   target = data-tut 표지 이름 · DOM 요소 · {x,y,w,h} · () => {x,y,w,h} (3D NPC·가게는 나중에 game.kokResolve(target) 로)
//   dim:false = 어둡게 안 함 (걸어서 가는 단계: 손가락 + 말풍선만, 화면은 그대로 움직여요)
// 규칙: 밝게 뚫린 곳만 눌림 · 어두운 곳 누르면 손가락 흔들 + 말풍선 통통 · 3번이면 어둡게 하기 걷고 목표 카드만
//       목표 카드 [📍 보여 줘] = 다시 짚기 · 20초 가만히 = 다시 짚기 · 60초 = 힌트 2단계 문구
import { renderDoll } from './paperdoll.js';
import { ERIKA_V1 } from './erikaCoord.js';
import { esc } from './phoneKit.js';

const STYLE = `
.kok-blk{position:fixed;z-index:60;background:rgba(0,0,0,.45);touch-action:none}
#kok-ring{position:fixed;z-index:61;pointer-events:none;border-radius:16px;box-shadow:0 0 0 3px #fff,0 0 0 6px #ff4fa0,0 0 18px 6px rgba(255,79,160,.7);animation:kokRing 1.2s ease-in-out infinite}
@keyframes kokRing{50%{box-shadow:0 0 0 3px #fff,0 0 0 9px #ff8ac4,0 0 26px 10px rgba(255,79,160,.45)}}
#kok-finger{position:fixed;z-index:62;pointer-events:none;width:44px;height:44px;filter:drop-shadow(0 3px 4px rgba(0,0,0,.35));animation:kokTap .8s ease-in-out infinite}
#kok-finger img{width:100%;height:100%;object-fit:contain;display:block}
#kok-finger.down img{transform:scaleY(-1)}
#kok-finger .ar{display:block;width:0;height:0;margin:6px auto 0;border-left:16px solid transparent;border-right:16px solid transparent;border-bottom:28px solid #ff3d9a;filter:drop-shadow(0 0 0 #fff) drop-shadow(0 0 2px #fff)}
#kok-finger.down .ar{transform:scaleY(-1)}
#kok-finger.down{animation-name:kokTapDown}
@keyframes kokTap{50%{transform:translateY(-10px) scale(.92)}}
@keyframes kokTapDown{50%{transform:translateY(10px) scale(.92)}}
#kok-finger.shake{animation:kokShake .4s}
@keyframes kokShake{25%{transform:translateX(-9px) rotate(-12deg)}75%{transform:translateX(9px) rotate(12deg)}}
#kok-bub{position:fixed;z-index:62;left:50%;transform:translateX(-50%);width:min(360px,calc(100vw - 24px));display:flex;gap:10px;align-items:flex-end;background:#fff;border:3px solid #ff7fbf;border-radius:20px;padding:10px 12px 8px;box-shadow:0 8px 22px rgba(120,40,90,.3);color:#5a2a44}
#kok-bub.bounce{animation:kokBounce .45s}
@keyframes kokBounce{30%{transform:translateX(-50%) translateY(-10px)}60%{transform:translateX(-50%) translateY(2px)}}
#kok-bub .kb-face{flex:none;width:58px;height:58px;border-radius:50%;overflow:hidden;background:linear-gradient(180deg,#ffd6ea,#ffb3d6);position:relative}
#kok-bub .kb-face canvas{position:absolute;width:170px;height:255px;left:-56px;top:-38px}
#kok-bub .kb-main{flex:1;min-width:0}
#kok-bub .kb-name{font-size:12px;font-weight:800;color:#d6337f}
#kok-bub .kb-text{font-size:15px;font-weight:800;line-height:1.35;margin:2px 0 4px;word-break:keep-all}
#kok-bub .kb-foot{display:flex;align-items:center;gap:8px;font-size:12px;color:#b07a96}
#kok-bub .kb-foot span{flex:1}
#kok-bub button{border:none;background:none;color:#b07a96;font-size:12px;font-weight:700;cursor:pointer;padding:4px 2px}
#kok-goal{position:fixed;z-index:59;left:10px;top:calc(var(--kok-goal-top,150px));max-width:min(300px,calc(100vw - 20px));background:#fff;border:2px solid #ffb3d6;border-radius:16px;padding:8px 10px;box-shadow:0 4px 14px rgba(120,40,90,.2);font-size:14px;font-weight:700;color:#3a1a2e;line-height:1.4;word-break:keep-all}
#kok-goal .kg-row{display:flex;gap:6px;margin-top:6px;flex-wrap:wrap}
#kok-goal button{border:none;border-radius:999px;padding:5px 10px;font-size:12px;font-weight:800;cursor:pointer;background:#ffe3f0;color:#b3306e}
#kok-goal button.main{background:#ff4fa0;color:#fff}
#kok-goal .kg-menu{margin-top:6px;display:flex;flex-direction:column;gap:4px}
`;
const PRAISE = ['꺄 완전 잘했어!', '센스 미쳤다!', '역시 갸루 재능 있어~', '오케이 완벽!'];

export class KokGuide {
  constructor(game) {
    this.game = game;
    this.o = null;
    this.els = [];
    this.raf = 0;
  }

  get isOn() {
    return !!this.o;
  }

  // 표지 → 화면 사각형 (안 보이면 null)
  rectOf(t) {
    if (!t) return null;
    if (typeof t === 'function') return t();
    if (typeof t === 'object' && 'x' in t) return t;
    let el = t instanceof Element ? t : null;
    if (!el && typeof t === 'string') {
      if (/^(npc|shop):/.test(t)) return this.game.kokResolve?.(t) || null; // 3D 대상은 나중에 (main.js 쪽 좌표 변환)
      el = [...document.querySelectorAll(`[data-tut="${CSS.escape(t)}"]`)].find((e) => e.offsetParent || e.getClientRects().length);
    }
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (!r.width && !r.height) return null;
    this.targetEl = el;
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  }

  show(o) {
    this.hide(true);
    if (!document.getElementById('kok-css')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'kok-css', textContent: STYLE }));
    this.o = { dim: true, ...o };
    this.misses = 0;
    this.released = false;
    this.mk();
    this.idle();
    // 뚫린 곳을 누르면 onTap (진짜 버튼 클릭은 그대로 통과)
    this.onDown = (e) => {
      if (!this.o || !this.targetEl) return;
      if (this.targetEl.contains(e.target)) {
        const o = this.o;
        setTimeout(() => o.onTap?.(), 0);
      }
    };
    addEventListener('click', this.onDown, true);
    const loop = () => {
      this.place();
      this.raf = requestAnimationFrame(loop);
    };
    loop();
    return this;
  }

  mk() {
    const o = this.o;
    const add = (html, attrs = {}) => {
      const d = Object.assign(document.createElement('div'), attrs);
      if (html) d.innerHTML = html;
      document.body.appendChild(d);
      this.els.push(d);
      return d;
    };
    this.blk = [];
    if (o.dim && !this.released) {
      for (let i = 0; i < 4; i++) {
        const b = add('', { className: 'kok-blk' });
        b.addEventListener('pointerdown', (e) => this.miss(e), true);
        b.addEventListener('click', (e) => (e.preventDefault(), e.stopPropagation()), true);
        this.blk.push(b);
      }
    }
    this.ring = add('', { id: 'kok-ring' });
    this.finger = add('<img src="/icons/kok-finger.webp" alt="" draggable="false" />', { id: 'kok-finger' }); // 45a C1 갸루 손가락 (없으면 화살표)
    const fi = this.finger.querySelector('img');
    fi.onerror = () => fi.replaceWith(Object.assign(document.createElement('i'), { className: 'ar' }));
    if (fi.complete && !fi.naturalWidth) fi.onerror(); // 이미 실패해 캐시된 경우
    this.bub = add(`<div class="kb-face"><canvas width="512" height="768"></canvas></div><div class="kb-main"><div class="kb-name">에리카 · 공식 운영자</div><div class="kb-text">${esc(o.text || '')}</div>
      <div class="kb-foot"><span>${o.step ? `${o.step}/${o.total || '?'}` : ''}</span>${o.onSkip !== null ? '<button data-k="skip">건너뛰기 ›</button>' : ''}</div></div>`, { id: 'kok-bub' });
    this.bub.onclick = (e) => {
      if (e.target.closest('[data-k=skip]')) this.skip();
    };
    renderDoll(this.bub.querySelector('canvas'), { ...ERIKA_V1, expr: 'smile' }, { size: 'big' }).catch(() => {});
  }

  // 위치 맞추기 (매 프레임 — 창 크기·스크롤·패널 열림에도 따라감)
  place() {
    if (!this.o) return;
    // 3D 대상(주민·가게)인데 폰·지도·코디 창이 위에 떠 있으면 짚지 않음 (빈 곳을 짚던 것, 360폭 점검 12/18)
    const t3d = typeof this.o.target === 'function' || (typeof this.o.target === 'string' && /^(npc|shop):/.test(this.o.target));
    // 덮는 창 아래에 있는 대상은 짚지 않음: 폰은 아래 단추 줄(#menubar)이 보이니 그건 짚고, 지도·코디 카드는 다 덮음
    const phone = document.querySelector('#gphone:not(.hidden)'), full = document.querySelector('#map-view, #erika-coord');
    const te = t3d ? null : this.targetEl;
    const covered = !!full && (t3d || (te && !full.contains(te))) || !!phone && (t3d || (te && !phone.contains(te) && !te.closest('#menubar')));
    for (const el of this.els) el.style.visibility = covered ? 'hidden' : '';
    if (covered) return;
    const r = this.rectOf(this.o.target);
    const W = innerWidth, H = innerHeight, pad = 6;
    const vis = !!r && !this.hidden;
    for (const el of [this.ring, this.finger]) el.style.display = vis ? '' : 'none';
    if (!r) {
      // 대상이 아직 없음 (패널이 안 열림 등): 화면 전체 어둡게 + 말풍선만 가운데
      this.blk.forEach((b, i) => Object.assign(b.style, i ? { display: 'none' } : { display: '', left: 0, top: 0, width: '100%', height: '100%' }));
      Object.assign(this.bub.style, { top: `${H / 2 - 50}px`, bottom: '' });
      return;
    }
    const x = Math.max(0, r.x - pad), y = Math.max(0, r.y - pad), w = Math.min(W - x, r.w + pad * 2), h = Math.min(H - y, r.h + pad * 2);
    const [t, b, l, rr] = this.blk;
    if (t) {
      Object.assign(t.style, { display: '', left: 0, top: 0, width: '100%', height: `${y}px` });
      Object.assign(b.style, { display: '', left: 0, top: `${y + h}px`, width: '100%', height: `${Math.max(0, H - y - h)}px` });
      Object.assign(l.style, { display: '', left: 0, top: `${y}px`, width: `${x}px`, height: `${h}px` });
      Object.assign(rr.style, { display: '', left: `${x + w}px`, top: `${y}px`, width: `${Math.max(0, W - x - w)}px`, height: `${h}px` });
    }
    Object.assign(this.ring.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
    // 손가락: 대상이 화면 아래쪽이면 위에서 👇, 위쪽이면 아래에서 👆
    const low = y + h / 2 > H * 0.55;
    this.finger.classList.toggle('down', low);
    Object.assign(this.finger.style, { left: `${x + w / 2 - 20}px`, top: low ? `${y - 50}px` : `${y + h + 6}px` });
    // 말풍선: 대상 반대쪽
    const bh = this.bub.offsetHeight || 90;
    if (low) Object.assign(this.bub.style, { top: `${Math.max(8, y - 60 - bh)}px`, bottom: '' });
    else Object.assign(this.bub.style, { top: `${Math.min(H - bh - 8, y + h + 56)}px`, bottom: '' });
  }

  // 어두운 곳 누름: 흔들·통통, 3번이면 어둡게 하기 걷고 목표 카드만
  miss(e) {
    e.preventDefault();
    e.stopPropagation();
    this.misses++;
    this.idle();
    for (const [el, c] of [[this.finger, 'shake'], [this.bub, 'bounce']]) {
      el.classList.remove(c);
      void el.offsetWidth;
      el.classList.add(c);
      setTimeout(() => el.classList.remove(c), 460);
    }
    if (this.misses >= 3) this.release();
  }

  release() {
    this.released = true;
    for (const b of this.blk) b.remove();
    this.blk = [];
    this.hidden = true;
    this.bub.style.display = 'none';
    this.goal();
  }

  // 왼쪽 위 목표 카드 (#quest 자리 아래) — [📍 보여 줘] · [건너뛰기] · [⋯ 그만하기]
  goal() {
    this.goalEl?.remove();
    const o = this.o;
    const q = document.getElementById('quest');
    const qb = q && !q.classList.contains('hidden') ? q.getBoundingClientRect() : null;
    const g = (this.goalEl = document.createElement('div'));
    g.id = 'kok-goal';
    if (qb?.height) g.style.setProperty('--kok-goal-top', `${Math.round(qb.bottom + 6)}px`);
    g.innerHTML = `${o.step ? `${o.step}/${o.total || '?'} ` : ''}${esc(o.text || '')}
      <div class="kg-row"><button class="main" data-k="show">보여 줘</button>${o.onSkip !== null ? '<button data-k="skip">건너뛰기</button>' : ''}<button data-k="more">⋯</button></div>`;
    g.onclick = (e) => {
      const k = e.target.closest('[data-k]')?.dataset.k;
      if (k === 'show') return this.reshow();
      if (k === 'skip') return this.skip();
      if (k === 'more') {
        if (g.querySelector('.kg-menu')) return g.querySelector('.kg-menu').remove();
        g.insertAdjacentHTML('beforeend', '<div class="kg-menu"><button data-k="quit">튜토리얼 그만하기</button></div>');
      }
      if (k === 'quit') {
        const f = o.onQuit;
        this.hide();
        f?.();
        this.game.toast?.('나중에 ? 버튼에서 다시 볼 수 있어요');
      }
    };
    document.body.appendChild(g);
    this.els.push(g);
  }

  // 다시 짚기 (목표 카드 · 20초 가만히)
  reshow() {
    if (!this.o) return;
    const o = this.o;
    this.show({ ...o, dim: o.dim });
  }

  // 20초 = 다시 짚기, 60초 = 힌트 문구 (가만히 있을 때)
  idle() {
    clearTimeout(this.t20);
    clearTimeout(this.t60);
    this.t20 = setTimeout(() => this.released && this.reshow(), 20000);
    this.t60 = setTimeout(() => {
      if (!this.o?.hint) return;
      if (this.released) this.reshow();
      const tx = this.bub?.querySelector('.kb-text');
      if (tx) tx.textContent = this.o.hint;
    }, 60000);
  }

  skip() {
    const f = this.o?.onSkip;
    this.hide();
    f?.();
  }

  // 해냈을 때: 짧은 칭찬 (+ 다음 예고) 후 닫기
  praise(next = '') {
    const tx = this.bub?.querySelector('.kb-text');
    if (!tx) return this.hide();
    tx.textContent = `${PRAISE[Math.floor(Math.random() * PRAISE.length)]}${next ? ` ${next}` : ''}`;
    for (const b of this.blk) b.remove();
    this.blk = [];
    this.ring.style.opacity = this.finger.style.opacity = '0';
    this.hidden = true;
    return new Promise((res) => setTimeout(() => (this.hide(), res()), 1100));
  }

  hide(keepOpts) {
    cancelAnimationFrame(this.raf);
    clearTimeout(this.t20);
    clearTimeout(this.t60);
    if (this.onDown) removeEventListener('click', this.onDown, true);
    for (const e of this.els) e.remove();
    this.els = [];
    this.blk = [];
    this.hidden = false;
    this.targetEl = null;
    if (!keepOpts) this.o = null;
  }

  // 🧪 개발용 시연: game.kok.demo() — 하단 바 가든 → 폰 → 폰 안 DM 앱 (진짜 단계 진행은 서버 연결 때)
  demo() {
    const steps = [
      { target: 'bar.garden', text: '🌷 가든을 눌러 봐!', hint: '아래 🌷 버튼 보여? 그거 눌러 봐!' },
      { target: 'bar.phone', text: '📱 폰을 열어 봐!', hint: '오른쪽 아래 📱 버튼이야!' },
      { target: 'phone.dm', text: '💬 DM 앱을 눌러 봐!', hint: '폰 화면의 💬 아이콘!' },
    ];
    const go = (i) => {
      if (i >= steps.length) return this.game.toast?.('👆 콕 가이드 시연 끝!');
      this.show({ ...steps[i], step: i + 1, total: steps.length, onTap: () => this.praise(i + 1 < steps.length ? '다음 단계!' : '').then(() => setTimeout(() => go(i + 1), 400)), onSkip: () => go(i + 1) });
    };
    go(0);
  }
}
