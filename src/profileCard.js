// 👤 프로필 카드 = 캐릭터 상세보기 (기획 11번 '프로필 꾸미기' · 제작자 12/7 "네일이 티가 안 난다")
// - 큰 2D 인형(상반신 확대 ↔ 전신) · 닉네임 · 한 줄 소개 · 오늘 기분 · 관심 태그 · 💅 손 확대 칸(네일 했을 때만)
// - 여는 곳: 마을·방에서 캐릭터 누르기, 내 홈피 카드, (2팀) 친구 목록·DM·Tab → game.openProfile({ uid, nick, outfit? })
// - 모습: 나 = 지금 차림, 같은 맵에 있는 사람 = 보이는 차림, 없으면 서버 profile_look(owner) (있을 때만) → 없으면 글만
// - 테마: 그 사람 홈피 테마 색 (기본 3종은 여기 색표, 코인 테마는 2팀 themeShop 색을 body 변수로)
import { renderDoll, BIG } from './paperdoll.js';
import { drawHand, nailArtReady, normalizeMakeup } from './face.js';
import { homeGet, POSES } from './homeNet.js';
import { getSession, rpc } from './auth.js';

const poseName = (p) => POSES.find(([k]) => k === p)?.[1] || '';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const THEME = {
  ribbon_pink: ['#ff4fa0', '#fff3f8', '#ffd1e6', '#5a2a45'],
  black_gyaru: ['#ff2d8a', '#1f1a22', '#3a2a33', '#ffe6f2'],
  y2k_glitter: ['#6aa8ff', '#f2f8ff', '#c9e2ff', '#2a3550'],
};
const CSS = `
#profile-card{position:fixed;inset:0;z-index:31;display:flex;align-items:center;justify-content:center;background:rgba(40,15,30,.4)}
#profile-card .pc-box{--a:var(--hp-a,#ff4fa0);--b:var(--hp-b,#fff3f8);--c:var(--hp-c,#ffd1e6);--ink:var(--hp-ink,#5a2a45);
  width:min(420px,94vw);max-height:94vh;overflow:auto;background:var(--b);color:var(--ink);border:3px solid var(--a);border-radius:24px;box-shadow:0 12px 32px rgba(0,0,0,.25);padding:12px;box-sizing:border-box;position:relative}
#profile-card .pc-x{position:absolute;right:10px;top:10px;border:none;background:var(--c);color:var(--ink);border-radius:50%;width:32px;height:32px;font-size:16px;cursor:pointer;z-index:2}
#profile-card .pc-doll{position:relative;background:linear-gradient(var(--c),var(--b));border-radius:18px;overflow:hidden;display:flex;justify-content:center;align-items:flex-end;height:min(46vh,360px);cursor:zoom-in}
#profile-card .pc-doll.full{cursor:zoom-out}
#profile-card .pc-doll canvas{height:100%;width:auto}
#profile-card .pc-doll.eyes{align-items:center}
#profile-card .pc-doll.eyes canvas{width:100%;height:auto}
#profile-card .pc-doll .pc-tip{position:absolute;left:8px;bottom:6px;font-size:11px;opacity:.7}
#profile-card .pc-doll .pc-wait,#profile-card .pc-doll .pc-none{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:13px;opacity:.75;text-align:center;padding:16px}
#profile-card .pc-views{display:flex;gap:6px;margin-top:6px}
#profile-card .pc-views button{flex:1;white-space:nowrap;border:2px solid var(--c);background:var(--b);color:var(--ink);border-radius:999px;padding:6px 4px;font-size:13px;font-weight:700;cursor:pointer}
#profile-card .pc-views button.on{background:var(--a);border-color:var(--a);color:#fff}
#profile-card .pc-name{font-size:20px;font-weight:800;margin:10px 4px 2px;color:var(--a)}
#profile-card .pc-intro{margin:0 4px 6px;font-size:14px}
#profile-card .pc-mood{margin:0 4px 6px;font-size:13px;opacity:.85}
#profile-card .pc-tags{display:flex;flex-wrap:wrap;gap:5px;margin:0 4px 8px}
#profile-card .pc-tags span{background:var(--c);border-radius:999px;padding:3px 9px;font-size:12px}
#profile-card .pc-hand{display:flex;align-items:center;gap:10px;background:var(--c);border-radius:16px;padding:8px 10px;margin-top:6px}
#profile-card .pc-hand canvas{width:min(170px,42vw);height:auto;flex:none}
#profile-card .pc-hand b{color:var(--a)}
#profile-card .pc-act{display:flex;gap:8px;margin-top:10px}
#profile-card .pc-act button{flex:1;border:none;border-radius:999px;padding:9px;font-weight:700;background:var(--a);color:#fff;cursor:pointer}
#profile-card .pc-act button.soft{background:var(--c);color:var(--ink)}
`;

// 서버에서 다른 사람 모습 (관리자팀 함수가 있을 때만 — 없으면 null)
async function fetchLook(uid) {
  try {
    const s = await getSession();
    if (!s) return null;
    const r = await rpc(s, 'profile_look', { owner: uid });
    return r && typeof r === 'object' && !r.error ? r : null;
  } catch {
    return null;
  }
}

export class ProfileCard {
  constructor(game) {
    this.game = game;
    this.el = null;
  }

  // who = { uid?, nick?, outfit?, me? }
  async open(who = {}) {
    this.close();
    const g = this.game;
    const mine = who.me || (who.uid && who.uid === g.myUid) || (!who.uid && !who.nick);
    const uid = mine ? g.myUid : who.uid;
    if (!document.getElementById('profile-card-css')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'profile-card-css', textContent: CSS }));
    const el = document.createElement('div');
    el.id = 'profile-card';
    el.innerHTML = `<div class="pc-box"><button class="pc-x" data-a="close">✕</button>
      <div class="pc-doll"><div class="pc-wait">모습 불러오는 중…</div></div>
      <div class="pc-views"></div>
      <div class="pc-name">${esc(mine ? g.state.name || '나' : who.nick || '친구')}</div>
      <div class="pc-info"></div>
      <div class="pc-hand-slot"></div>
      <div class="pc-act"></div></div>`;
    document.body.appendChild(el);
    this.el = el;
    const seq = (this.seq = (this.seq || 0) + 1);
    el.onclick = (e) => {
      if (e.target === el) return this.close();
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'close') return this.close();
      if (a === 'home') return this.close(), mine ? g.home?.openPanel?.() : g.visitRoom?.(uid, who.nick);
      if (a === 'zoom') return this.setView(this.view === 'upper' ? 'full' : 'upper');
      if (a?.startsWith('view:')) return this.setView(a.slice(5));
      if (a === 'expr') return this.setExpr(this.expr === 'basic' ? 'smile' : 'basic');
    };
    // 홈피 글 (소개·기분·태그·테마)
    const infoP = uid || mine ? homeGet(uid).catch(() => null) : Promise.resolve(null);
    // 모습
    let outfit = mine ? g.outfit() : who.outfit || null;
    if (!outfit && uid) outfit = await fetchLook(uid);
    if (seq !== this.seq) return;
    this.outfit = outfit;
    // 제작자 12/13: 웃는 얼굴은 눈이 감겨 눈 모양·렌즈가 안 보임 → 기본은 눈 뜬 얼굴(basic), 버튼으로 웃음
    this.view = 'upper';
    this.expr = 'basic';
    this.drawDoll();
    this.drawHandSlot(outfit?.makeup);
    const d0 = await infoP;
    if (seq !== this.seq) return;
    const d = d0 && !d0.error ? d0 : mine ? { ...(g.state.home || {}), theme: g.state.home?.theme } : null;
    this.renderInfo(d, mine, uid);
  }

  renderInfo(d, mine, uid) {
    const box = this.el.querySelector('.pc-box');
    const t = THEME[d?.theme];
    if (t) [['--a', 0], ['--b', 1], ['--c', 2], ['--ink', 3]].forEach(([k, i]) => box.style.setProperty(k, t[i]));
    const m = d?.mood;
    this.el.querySelector('.pc-info').innerHTML = `
      ${d?.intro ? `<div class="pc-intro">${esc(d.intro)}</div>` : mine ? '<div class="pc-intro" style="opacity:.6">홈피에서 한 줄 소개를 써 봐요 ✏️</div>' : ''}
      ${m ? `<div class="pc-mood">💭 ${esc(m.emoji || '')} ${esc(poseName(m.pose))} ${esc(m.text || '')}</div>` : ''}
      ${d?.tags?.length ? `<div class="pc-tags">${d.tags.slice(0, 3).map((x) => `<span>#${esc(x)}</span>`).join('')}</div>` : ''}`;
    this.el.querySelector('.pc-act').innerHTML = mine
      ? '<button data-a="home">🏠 내 홈피</button><button class="soft" data-a="close">닫기</button>'
      : uid ? '<button data-a="home">🏠 방 놀러 가기</button><button class="soft" data-a="close">닫기</button>' : '<button class="soft" data-a="close">닫기</button>';
  }

  // 큰 인형: 처음엔 상반신 확대(얼굴·화장이 잘 보이게), 누르면 전신
  async drawDoll() {
    const wrap = this.el?.querySelector('.pc-doll');
    if (!wrap) return;
    if (!this.outfit) {
      wrap.innerHTML = '<div class="pc-none">마을이나 방에서 만나면 모습이 보여요 👀</div>';
      return;
    }
    if (!this.big) {
      this.big = document.createElement('canvas');
      this.big.width = BIG.w;
      this.big.height = BIG.h;
      await renderDoll(this.big, this.outfit, { size: 'big', expr: this.expr });
      if (!this.el) return;
    }
    const v = document.createElement('canvas');
    if (this.view === 'eyes') {
      // 👀 눈·렌즈 확대: 두 눈(412·612, 510) 둘레
      const sx = 312, sy = 420, sw = 400, sh = 230;
      v.width = sw * 1.5;
      v.height = sh * 1.5;
      v.getContext('2d').drawImage(this.big, sx, sy, sw, sh, 0, 0, v.width, v.height);
    } else if (this.view === 'full') {
      v.width = BIG.w / 2;
      v.height = BIG.h / 2;
      v.getContext('2d').drawImage(this.big, 0, 0, v.width, v.height);
    } else {
      // 상반신: 머리~허리 (큰 그림 위쪽 약 55%)
      const sw = BIG.w * 0.78, sh = BIG.h * 0.55, sx = (BIG.w - sw) / 2, sy = BIG.h * 0.04;
      v.width = Math.round(sw / 2);
      v.height = Math.round(sh / 2);
      v.getContext('2d').drawImage(this.big, sx, sy, sw, sh, 0, 0, v.width, v.height);
    }
    wrap.classList.toggle('full', this.view === 'full');
    wrap.classList.toggle('eyes', this.view === 'eyes');
    wrap.dataset.a = 'zoom';
    wrap.innerHTML = '';
    wrap.append(v, Object.assign(document.createElement('div'), { className: 'pc-tip', textContent: this.view === 'upper' ? '눌러서 전신 보기' : '눌러서 상반신' }));
    const views = this.el.querySelector('.pc-views');
    const b = (a, label, on) => `<button data-a="${a}" class="${on ? 'on' : ''}">${label}</button>`;
    views.innerHTML = b('view:upper', '💁 상반신', this.view === 'upper') + b('view:full', '🧍 전신', this.view === 'full') + b('view:eyes', '👀 눈·렌즈', this.view === 'eyes')
      + b('expr', this.expr === 'basic' ? '😊 웃음' : '🙂 기본', false);
  }

  setView(v) {
    this.view = v;
    this.drawDoll();
  }

  setExpr(e) {
    this.expr = e;
    this.big = null; // 표정이 바뀌면 다시 그림
    this.drawDoll();
  }

  // 💅 손 확대 칸 — 네일 안 했으면 숨김
  async drawHandSlot(makeup) {
    const slot = this.el?.querySelector('.pc-hand-slot');
    if (!slot) return;
    const nail = makeup ? normalizeMakeup(makeup).nail : null;
    if (!nail || nail.shape === 'none') return (slot.innerHTML = '');
    await nailArtReady();
    if (!this.el) return;
    const c = document.createElement('canvas');
    c.width = 220;
    c.height = 330;
    drawHand(c, nail);
    slot.innerHTML = '<div class="pc-hand"><div><b>💅 오늘의 네일</b><div style="font-size:12px;margin-top:4px;opacity:.8">네일숍 리코에서 했어요</div></div></div>';
    slot.querySelector('.pc-hand').prepend(c);
  }

  close() {
    this.seq = (this.seq || 0) + 1;
    this.el?.remove();
    this.el = null;
    this.big = null;
  }
}
