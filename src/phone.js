// 📱 갸루 폰 (기획 19번 1장) — 하단 바 [📱 폰] · P 키로 열기
// 앱 8개: 💬 DM · 📔 하루로그 · 📷 스토리 · 🖼️ 사진첩 · 👭 친구·모임 · 🔔 알림 · 🎀 공식 갸루 · ⚙️ 설정
// 아직 없는 앱은 '준비 중'. 새 DM·알림이 있으면 하단 바 📱 에 숫자 점.
// 화면 안 이동: 스택(뒤로 ‹ · Esc). 게임은 뒤에 그대로 (game.mode = 'phone' 동안 걷기·단축키 멈춤)
import './phone.css';
import { on, onFeatures, FLAVOR } from './features.js';
import { createDmApi, errText } from './dmApi.js';
import { esc, head, soon, ask, clock } from './phoneKit.js';
import { gi, giSoon } from './icons.js';
import { CLOTHES } from './avatar.js';
import { dollCanvas } from './avatarArt.js';
import { DmApp } from './dm.js';
import { openErikaCoord, warmOfficial } from './erikaCoord.js'; // 👗 에리카 코디 카드 (28번 2-6)
import { KokGuide } from './kokGuide.js'; // 👆 콕 가이드 UI 틀 (27번 2-1)
import { IOS_APP } from './platform.js';
import { initAvatarArt } from './avatarArt.js'; // 🖼️ 친구 얼굴·모임 배지 그림 (이모지 대신) // 📱 iOS 앱이면 판을 'ios' 로
import { PeopleApp, NotiApp, takeLinksFromUrl, pendingJoin, pendingFriend, clearPendingFriend, friendAcceptText, notiItems, notiCount } from './groups.js';

// [id, 이모지, 이름, 그림 아이콘] — 그림은 14번 아이콘, ui-dm·ui-haru·ui-noti·ui-official 은 그림이 오면 저절로 (없으면 이모지)
const APPS = [
  ['dm', '💬', 'DM', 'ui-dm'],
  ['haru', '📔', '하루로그', 'ui-haru'],
  ['story', '📷', '스토리', 'ui-story'],
  ['album', '🖼️', '사진첩', 'ui-photo'],
  ['people', '👭', '친구·모임', 'ui-friends'],
  ['noti', '🔔', '알림', 'ui-noti'],
  ['attend', '📅', '출석', 'ui-attendance'], // 📅 7일 출석판 (1팀 attendance7.js — 관리자팀 12/18) · 그림 ui-attendance 있음
  ['official', '🎀', '공식 갸루', 'ui-official'],
  ['settings', '⚙️', '설정', 'ui-settings'],
];
const SHOTS_KEY = 'garu-roomshots-v1'; // 📸 사진 모드 보관함 (photoMode.js)

export class Phone {
  constructor(game) {
    this.game = game;
    this.api = createDmApi(game);
    initAvatarArt(game);
    this.stack = [];
    this.badges = { dm: 0, noti: 0 };
    this.apps = { dm: new DmApp(this), people: new PeopleApp(this), noti: new NotiApp(this) };
    this.build();
    this.bindKeys();
    if (this.api) {
      this.api.on('change', () => this.refreshBadges());
      this.api.on('notify', (m) => this.onNotify(m));
      this.refreshBadges();
      // 서버 판: 온라인 연결(OnlineNet)이 생기면 'dm-notify' 를 받음. 연결이 바뀌어도 다시 붙음
      if (this.api.attachNet) setInterval(() => this.api.attachNet(game.net), 2000);
      setInterval(() => !this.isOpen && this.refreshBadges(), 60000);
    }
    onFeatures(() => this.isOpen && this.render());
    // 👗 에리카 코디 카드: 어디서든 game.openErikaCoord() (프로필 카드·DM·공식 갸루 앱)
    game.openErikaCoord = (o) => openErikaCoord(game, this, o);
    // 👆 콕 가이드: game.kok.show({ target:'bar.garden', text, step, total, hint, onTap, onSkip }) — 단계 진행·서버는 나중에
    game.kok = new KokGuide(game);
    if (import.meta.env.DEV && new URLSearchParams(location.search).get('kok') === 'demo') setTimeout(() => game.kok.demo(), 2500);
    if (this.api?.kind === 'mock') warmOfficial(game, this.api);
    // 👭 모임 초대 링크(?group=코드)로 들어왔으면: 닉네임·로그인 뒤 게임 화면에서 미리보기를 한 번 엶
    // 🏘️ 마을에서 만날 친구가 없으면 한 번 안내 (OnlineNet 'village' — 연결이 바뀌어도 다시 붙음)
    setInterval(() => this.watchNet(), 2000);
    takeLinksFromUrl();
    this.joinTimer = setInterval(() => this.checkJoin(), 2000);
  }

  get isOpen() {
    return !this.el.classList.contains('hidden');
  }
  get cur() {
    return this.stack.at(-1) || { app: 'home' };
  }

  build() {
    const el = document.createElement('div');
    el.id = 'gphone';
    el.className = 'hidden';
    el.innerHTML = `<div class="gp-shell" role="dialog" aria-label="갸루 폰">
      <div class="gp-status"><span class="gp-time"></span><b>갸루 폰</b><span class="gp-charm"><img src="/icons/ui-like.webp" alt="" draggable="false"></span></div>
      <div class="gp-screen"></div>
      <button class="gp-handle" aria-label="폰 닫기"><i></i></button></div>`;
    document.body.appendChild(el);
    this.el = el;
    this.screen = el.querySelector('.gp-screen');
    this.shell = el.querySelector('.gp-shell');
    el.addEventListener('click', (e) => {
      if (e.target === el) return this.close(); // 바깥(어두운 곳) 누르면 닫기
      if (e.target.closest('.gp-handle')) return this.close();
      const nav = e.target.closest('[data-nav]')?.dataset.nav;
      if (nav === 'back') return this.back();
      const w = e.target.closest('[data-w]:not([disabled])')?.dataset.w;
      if (w === 'closet') return this.leaveThen(() => (this.game.state.lookChosen === false ? this.game.openCloset('first') : this.game.toggleBag(true)));
      if (w === 'nick') return this.leaveThen(() => this.game.nickUI?.open());
      if (w === 'attend') this.attAt = 0; // 도장 찍고 다시 열면 새로
      const app = w === 'attend' ? 'attend' : e.target.closest('[data-app]')?.dataset.app;
      if (app === 'attend') {
        this.close();
        return setTimeout(() => (this.game.openAttendance7 ? this.game.openAttendance7() : this.game.toast('출석판은 곧 열려요')), 250);
      }
      if (app) this.go(app);
    });
    // 손잡이를 아래로 쓸면 닫기
    let y0 = null;
    const handle = el.querySelector('.gp-handle');
    handle.addEventListener('pointerdown', (e) => (y0 = e.clientY));
    addEventListener('pointerup', (e) => {
      if (y0 != null && e.clientY - y0 > 40) this.close();
      y0 = null;
    });
    // 폰 안 입력이 게임 단축키로 새지 않게
    el.addEventListener('keydown', (e) => e.code !== 'Escape' && e.stopPropagation());
  }

  bindKeys() {
    addEventListener(
      'keydown',
      (e) => {
        if (this.isOpen && e.code === 'Escape') {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (this.el.querySelector('.gp-sheet-bg')) return this.el.querySelector('.gp-sheet-bg').remove();
          return this.back();
        }
        const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
        if (e.code === 'KeyP' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey && on('phone')) {
          if (this.isOpen) this.close();
          else if (this.game.mode === 'play') this.open();
        }
      },
      true,
    );
  }

  open(app, arg) {
    const g = this.game;
    if (!this.isOpen) {
      if (g.mode !== 'play') return;
      g.mode = 'phone';
      this.el.classList.remove('hidden');
      document.body.classList.add('phone-open');
      this.stack = [];
      this.clock = setInterval(() => this.tick(), 15000);
      this.tick();
    }
    if (app && app !== 'home') this.go(app, arg, true);
    else {
      this.stack = [];
      this.render();
    }
  }

  close() {
    if (!this.isOpen) return;
    this.unmountCur();
    this.el.classList.add('hidden');
    document.body.classList.remove('phone-open');
    clearInterval(this.clock);
    this.el.querySelectorAll('.gp-sheet-bg').forEach((x) => x.remove());
    if (this.game.mode === 'phone') this.game.mode = 'play';
    this.refreshBadges();
  }

  toggle() {
    this.isOpen ? this.close() : this.open();
  }

  // 폰 닫고 게임 쪽 일 하기 (놀러 가기·설정 열기)
  leaveThen(fn) {
    this.close();
    setTimeout(fn, 0);
  }

  tick() {
    this.el.querySelector('.gp-time').textContent = clock(Date.now()).replace(/^오[전후] /, '');
  }

  go(app, arg, fromOutside) {
    if (app === 'settings') return this.leaveThen(() => this.game.settings.open());
    if (fromOutside) this.stack = [];
    this.unmountCur();
    this.stack.push({ app, arg });
    this.render();
  }

  // 앱 안 화면 바꾸기 (같은 앱에서 대화방 열기 등)
  push(app, arg) {
    this.go(app, arg);
  }

  back() {
    const c = this.apps[this.cur.app];
    if (c?.back?.()) return; // 앱이 스스로 처리 (예: 열린 시트)
    this.unmountCur();
    this.stack.pop();
    this.render();
  }

  unmountCur() {
    const c = this.apps[this.cur.app];
    c?.unmount?.();
  }

  render() {
    const { app, arg } = this.cur;
    this.screen.className = `gp-screen app-${app}`;
    const c = this.apps[app];
    if (app !== 'home' && c) {
      if (app === 'dm' && !on('dm')) return (this.screen.innerHTML = this.off('💬 DM', '이 버전에서는 DM을 쓸 수 없어요'));
      if (!this.api) return (this.screen.innerHTML = this.off(app === 'dm' ? '💬 DM' : '👭 친구·모임', '서버에 연결되면 쓸 수 있어요 💗'));
      return c.mount(this.screen, arg || {});
    }
    if (app === 'home') return this.renderHome();
    if (app === 'album') return this.renderAlbum(arg);
    if (app === 'official') return this.renderOfficial();
    const a = APPS.find(([id]) => id === app);
    const hint = {
      haru: '날짜별 다이어리가 여기에 생겨요 📔',
      story: '방 사진은 내 방 툴바의 [📸 사진]에서 찍을 수 있어요',
    }[app];
    this.screen.innerHTML = soon(a?.[2] || app, a?.[1] || '🎀', hint);
  }

  off(title, text) {
    return `${head(title)}<div class="gp-soon"><div class="gp-soon-ic">🔒</div><b>${esc(text)}</b><p>친구와의 이야기는 방에 놀러 가서 말풍선으로 나눠요 💬</p></div>`;
  }

  // 📱 첫 화면 위젯 A (관리자팀 12/23): 오늘 코디 + 출석 — 실제 데이터만 (지어낸 숫자 ✕) · 로그인 전 출석 칸은 안내
  lookWidget() {
    const look = this.game.outfit?.() || {};
    const names = ['dress', 'top', 'bottom', 'shoes', 'acc', 'neck', 'hand', 'legs', 'belt'].map((k) => CLOTHES[look[k]?.id]?.name).filter(Boolean);
    const key = JSON.stringify(look);
    if (this.dollKey !== key) {
      this.dollKey = key;
      this.dollUrl = '';
      dollCanvas(look).then((c) => {
        if (this.dollKey !== key) return;
        // 512×768 종이인형 → 머리~무릎 (위 72%)
        const o = document.createElement('canvas');
        o.width = 160;
        o.height = 176;
        o.getContext('2d').drawImage(c, 56, 10, 400, 440, 0, 0, 160, 176);
        this.dollUrl = o.toDataURL('image/png');
        const im = this.screen.querySelector('.gp-wg-doll');
        if (im) im.src = this.dollUrl;
      }, () => {});
    }
    const list = names.length ? names.slice(0, 4).map((n) => `<li>${esc(n)}</li>`).join('') + (names.length > 4 ? `<li class="more">외 ${names.length - 4}개</li>` : '') : '<li class="more">아직 입은 옷이 없어요</li>';
    return `<button class="gp-wg gp-wg-look" data-w="closet"><span class="gp-wg-pic"><img class="gp-wg-doll" src="${this.dollUrl || 'data:image/gif;base64,R0lGODlhAQABAAAAACw='}" alt="" /></span>
      <span class="gp-wg-body"><b>${gi('ui-closet', '', 'gp-wg-ic')}오늘 코디</b><ul>${list}</ul><small>옷장 열기 ›</small></span></button>`;
  }
  attWidget() {
    const st = this.att;
    const g = this.game;
    if (!this.attAt || Date.now() - this.attAt > 60000) {
      this.attAt = Date.now();
      Promise.resolve(g.attend7State ? g.attend7State() : { error: 'server' }).then((r) => {
        this.att = r || { error: 'server' };
        if (this.isOpen && this.cur.app === 'home') this.renderHome();
      });
    }
    const title = `<b>${gi('ui-attendance', '', 'gp-wg-ic')}7일 출석</b>`;
    if (!st) return `<button class="gp-wg gp-wg-att" data-w="attend" disabled>${title}<small>불러오는 중…</small></button>`;
    if (st.error === 'login' || g.needNick) return `<button class="gp-wg gp-wg-att" data-w="nick">${title}<p>로그인하면 매일 도장을 찍고 선물을 받아요</p><small>닉네임 정하기 ›</small></button>`;
    if (st.error) return `<button class="gp-wg gp-wg-att" disabled>${title}<p>출석판은 곧 열려요</p></button>`;
    // 7일째를 찍으면 서버 day 가 0(다음 판)으로 돌아감 → 그날은 7칸 다 찍은 모습으로
    const day = st.today_done && !st.day ? 7 : Math.max(0, Math.min(7, st.day | 0)), now = st.today_done ? -1 : day;
    const cells = Array.from({ length: 7 }, (_, i) => `<i class="${i < day ? 'on' : i === now ? 'now' : ''}">${i + 1}</i>`).join('');
    return `<button class="gp-wg gp-wg-att${st.today_done ? '' : ' todo'}" data-w="attend">${title}<span class="gp-wg-days">${cells}</span>
      <small>${st.today_done ? `오늘 도장 완료 · ${day}/7칸` : `오늘 도장 찍기 · ${day + 1}일째 ›`}</small></button>`;
  }

  renderHome() {
    const badge = (id) => (this.badges[id] ? `<i class="gp-dot">${this.badges[id] > 99 ? '99+' : this.badges[id]}</i>` : '');
    this.screen.innerHTML = `<div class="gp-home">
      <div class="gp-hello">💗 ${esc(this.game.state?.name || '갸루')}의 폰</div>
      <div class="gp-widgets">${this.lookWidget()}${this.attWidget()}</div>
      <div class="gp-grid">${APPS.map(([id, ic, nm, img]) => {
        const offApp = id === 'dm' && !on('dm');
        return `<button class="gp-app${offApp ? ' off' : ''}" data-app="${id}" data-tut="phone.${id}"><span class="gp-ic">${giSoon(img, ic)}${badge(id)}</span><span>${nm}</span></button>`;
      }).join('')}</div></div>`;
  }

  // 🎀 공식 갸루: 운영자 계정(schema-21 official_account) — 💬 문의하기 · 🏠 방 구경 · 숨겼으면 다시 보기
  async renderOfficial() {
    const s = this.screen;
    s.innerHTML = `${head('🎀 공식 갸루')}<div class="gp-empty">불러오는 중…</div>`;
    const off = this.api?.officialAccount ? await this.api.officialAccount() : null;
    if (this.screen !== s || this.cur.app !== 'official') return;
    if (!off?.uid) return (s.innerHTML = `${head('🎀 공식 갸루')}<div class="gp-empty">서버에 연결되면 볼 수 있어요 💗</div>`);
    const me = off.uid === this.api.me;
    const hidden = !me && !this.apps.people.fData().list.some((f) => f.official);
    s.innerHTML = `${head('🎀 공식 갸루')}<div class="off-wrap"><div class="off-card">
      <span class="dm-av big grp" style="--gc:#ff7fbf">🎀</span>
      <b>${esc(off.nick)} <i class="off-badge">공식 ✔</i></b>
      <p>${me ? '내가 공식 운영자 계정이에요 🎀<br/>이용자들의 문의는 💬 DM 목록으로 와요.' : '갸루 빌리지 운영자예요 💗<br/>개선사항이나 문의사항은 DM으로 알려 주세요!'}</p></div>
      <div class="gp-row-btns">${!me && on('dm') ? '<button class="main" data-a="ask">💬 문의하기</button>' : ''}<button data-a="visit">🏠 방 구경</button></div>
      <button class="gp-wide soft" data-a="coord">👗 에리카 코디 보기 — 입어 보고 따라 사기</button>
      ${hidden ? '<button class="gp-wide soft" data-a="show">👭 친구 목록에 다시 보이기</button>' : ''}
      <button class="gp-wide soft" data-a="appeal">신고·제재·이의 신청</button>
      <p class="gp-note">운영자는 친구 공개 글을 보지 않아요. DM은 문의 답변에만 써요.</p></div>`;
    s.querySelector('.off-wrap').onclick = async (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'ask') return this.dmWith(off.uid);
      if (a === 'coord') return this.game.openErikaCoord();
      if (a === 'appeal') return this.leaveThen(() => this.game.settings.openItem('appeal')); // 기획 47번 4-2 (1팀)
      if (a === 'visit') {
        if (this.api.kind === 'mock') return this.game.toast('🧪 (가짜 데이터) 공식 갸루의 룸 — 서버가 연결되면 진짜로 구경 가요');
        return this.leaveThen(() => this.game.visitRoom(off.uid, off.nick));
      }
      if (a === 'show') {
        const r = await this.api.officialShow();
        if (r?.error) return this.game.toast('잠시 뒤 다시 해 주세요');
        this.game.toast('🎀 공식 갸루가 친구 목록 맨 위에 다시 보여요');
        this.renderOfficial();
      }
    };
  }

  // 🖼️ 사진첩: 📸 사진 모드 보관함(이 기기 최근 12장) · 크게 보기 · 📱 폰에 저장 · 💬 DM으로 보내기
  shots() {
    try {
      return JSON.parse(localStorage.getItem(SHOTS_KEY) || '[]');
    } catch {
      return [];
    }
  }
  renderAlbum(arg = {}) {
    const list = this.shots();
    if (arg.view != null && list[arg.view]) {
      const s = list[arg.view];
      this.screen.innerHTML = `${head('🖼️ 사진')}<div class="gp-photo-view"><img src="${s.url}" alt="방 사진" />
        <small>${new Date(s.at).toLocaleString('ko-KR')}</small>
        <div class="gp-row-btns"><button data-a="save">📱 폰에 저장</button>${on('dm') && this.api ? '<button class="main" data-a="dm">💬 DM으로 보내기</button>' : ''}</div></div>`;
      this.screen.querySelector('[data-a=save]').onclick = () => {
        const a = document.createElement('a');
        a.download = `gyaru-village-${new Date(s.at).toISOString().slice(0, 10)}.jpg`;
        a.href = s.url;
        a.click();
      };
      const d = this.screen.querySelector('[data-a=dm]');
      if (d) d.onclick = () => this.go('dm', { pickFor: { roomshot: s.url } });
      return;
    }
    this.screen.innerHTML = `${head('🖼️ 사진첩')}
      <div class="gp-sec">📸 내 방 사진 <small>이 기기에 최근 12장</small></div>
      ${list.length ? `<div class="gp-album">${list.map((s, i) => `<button data-i="${i}"><img src="${s.url}" alt="" loading="lazy" /></button>`).join('')}</div>`
        : '<div class="gp-empty">아직 찍은 방 사진이 없어요<br/><small>내 방 툴바의 [📸 사진]에서 찍어 봐요</small></div>'}
      <p class="gp-note">💡 DM으로 받은 사진은 90일 뒤 사라져요. 남기고 싶은 사진은 [📱 폰에 저장]으로!</p>`;
    this.screen.querySelector('.gp-album')?.addEventListener('click', (e) => {
      const i = e.target.closest('[data-i]')?.dataset.i;
      if (i != null) this.go('album', { view: +i });
    });
  }

  // ── 숫자 점 ──
  async refreshBadges() {
    if (!this.api) return this.paintBadges();
    try {
      const n = await notiItems(this);
      this.badges.dm = on('dm') ? n.unread.reduce((a, t) => a + (t.unread || 0), 0) : 0;
      this.badges.noti = notiCount(n);
    } catch {}
    this.paintBadges();
  }
  paintBadges() {
    const n = this.badges.dm + this.badges.noti;
    const btn = document.querySelector('#menubar [data-m=phone] .ic');
    if (btn) {
      let dot = btn.querySelector('.mb-dot');
      if (!dot) {
        dot = document.createElement('i');
        dot.className = 'mb-dot';
        btn.appendChild(dot);
      }
      dot.textContent = n > 99 ? '99+' : n;
      dot.hidden = !n;
    }
    if (this.isOpen && this.cur.app === 'home') this.renderHome();
  }
  onNotify(m) {
    const inRoom = this.isOpen && this.cur.app === 'dm' && this.apps.dm.openThread === m.thread_id;
    if (!inRoom) this.game.toast(`💬 ${m.from_nick}: ${m.kind === 'text' ? m.preview : '사진·스티커를 보냈어요'}`);
    this.refreshBadges();
  }

  watchNet() {
    const net = this.game.net;
    // 📵 접속하면 내 판(web·ios·android·toss)을 서버에 한 번 남김 → 토스 판 친구에게 DM 안 보내게 (schema-28)
    if (net?.opts && this.api?.setPlatform && !this.platformSent) {
      this.platformSent = true;
      this.api.setPlatform(IOS_APP ? 'ios' : FLAVOR); // 웹 빌드를 iOS 앱에 넣어도 ios 로
    }
    if (net?.opts && !this.offWarm) {
      this.offWarm = true; // 공식(에리카) uid 미리 받기 — 프로필 카드에 [👗 코디 보기]
      warmOfficial(this.game, this.api);
    }
    if (!net?.on || net === this.netSeen) return;
    this.netSeen = net;
    net.on('village', (m) => !m.circle && this.villageAlone());
  }
  // 친구가 없으면 마을에선 혼자 (친구 + 친구의 친구만 보임) — 하루 한 번만
  async villageAlone() {
    const day = new Date().toDateString();
    if (this.aloneShown || localStorage.getItem('garu-village-alone') === day) return;
    this.aloneShown = true;
    localStorage.setItem('garu-village-alone', day);
    const host = document.createElement('div');
    host.className = 'gp-float';
    document.body.appendChild(host);
    const v = await ask(host, {
      title: '🏘️ 마을에는 친구와 친구의 친구만 보여요',
      body: '아직 마을에서 만날 친구가 없어요.<br/>친구를 초대하면 마을에서 만날 수 있어요 💌',
      buttons: [['later', '나중에'], ...(on('friendInvite') ? [['invite', '💌 친구 초대', 'main']] : [['friends', '👭 친구 찾기', 'main']])],
    });
    host.remove();
    if (v === 'invite' || v === 'friends') {
      this.open('people', { tab: 'friends' });
      if (v === 'invite' && this.isOpen) this.apps.people.shareInvite(false);
    }
  }

  // 초대 링크로 들어왔으면 (닉네임·로그인 뒤 게임 화면에서) 한 번: 💌 친구 카드 먼저, 그다음 👭 모임 미리보기
  checkJoin() {
    const friend = on('friendInvite') && pendingFriend();
    const group = on('groupChat') && pendingJoin();
    if (!friend && !group) return clearInterval(this.joinTimer);
    const g = this.game;
    const ready = this.api && g.mode === 'play' && (this.api.kind === 'mock' || (!g.needNick && g.myUid));
    if (!ready || this.isOpen || this.linkBusy) return;
    if (friend) return this.friendLinkCard(friend);
    clearInterval(this.joinTimer);
    this.open('people', { join: group });
  }

  async friendLinkCard(code) {
    this.linkBusy = true;
    try {
      const p = await this.api.friendInvitePreview(code);
      if (!p || p.error || p.me || p.already) {
        clearPendingFriend();
        if (p?.error === 'not_found') this.game.toast(friendAcceptText('not_found'));
        else if (p?.already) this.game.toast(`💗 ${p.nick}님과는 이미 친구예요`);
        return;
      }
      const host = document.createElement('div');
      host.className = 'gp-float';
      document.body.appendChild(host);
      const v = await ask(host, {
        title: `💌 ${p.nick}님이 초대했어요`,
        body: on('dm') ? '친구가 되면 💬 DM을 주고받고 🏠 서로의 방에 놀러 갈 수 있어요.' : '친구가 되면 🏠 서로의 방에 놀러 가고 마을에서 만날 수 있어요.',
        buttons: [['later', '나중에'], ['ok', '💗 친구 하기', 'main']],
      });
      host.remove();
      if (v !== 'ok') {
        clearPendingFriend();
        return this.game.toast('받은 링크를 다시 누르면 언제든 친구가 될 수 있어요');
      }
      const r = await this.api.friendInviteAccept(code);
      const res = r?.result || r?.error;
      if (res === 'login') return this.game.toast(friendAcceptText('login')); // 코드는 남겨 둠 (닉네임 뒤 다시)
      clearPendingFriend();
      if (res === 'now_friends') {
        this.game.toast(`💗 ${r.nick || p.nick}님과 친구가 됐어요!`);
        this.game.fx?.('harvest', this.game.player.position.clone().setY(1.8));
        await this.game.friends?.load?.();
        this.refreshBadges();
      } else this.game.toast(friendAcceptText(res));
    } finally {
      this.linkBusy = false;
    }
  }

  // 👤 프로필 카드 (1팀 profileCard.js — 폰 위에 뜸, z 31). 친구 목록·DM·모임에서 닉네임·프사를 누르면
  openProfile(uid, nick) {
    if (!uid) return;
    if (!this.game.openProfile) return this.game.toast('👤 프로필 카드는 곧 열려요');
    const g = this.game;
    // 폰이 열린 채면 게임이 'phone' 상태라 카드의 [🏠 방 놀러 가기]·[내 홈피]가 안 먹음 → 카드가 떠 있는 동안만 '폰 닫고 하기'로 감쌈
    if (this.isOpen && !this.cardWrap) {
      const orig = { visitRoom: g.visitRoom, openPanel: g.home?.openPanel };
      const closeThen = (fn, self) => (...a) => (this.close(), fn?.apply(self, a));
      g.visitRoom = closeThen(orig.visitRoom, g);
      if (g.home && orig.openPanel) g.home.openPanel = closeThen(orig.openPanel, g.home);
      this.cardWrap = true;
      const restore = () => {
        g.visitRoom = orig.visitRoom;
        if (g.home && orig.openPanel) g.home.openPanel = orig.openPanel;
        this.cardWrap = false;
      };
      const mo = new MutationObserver(() => {
        if (!document.getElementById('profile-card')) {
          mo.disconnect();
          restore();
        }
      });
      setTimeout(() => (document.getElementById('profile-card') ? mo.observe(document.body, { childList: true }) : restore()), 0);
    }
    if (uid === this.api?.me) return g.openProfile({ me: true });
    g.openProfile({ uid, nick });
  }

  // 다른 곳(친구 화면·방)에서 바로 1:1 DM 열기
  async dmWith(uid) {
    if (!this.api || !on('dm')) return this.game.toast('💬 이 버전에서는 DM을 쓸 수 없어요');
    if (!this.isOpen) this.open();
    if (!this.isOpen) return;
    const r = await this.api.openPair(uid);
    if (r?.error) return ask(this.el.querySelector('.gp-shell'), { title: r.error === 'no_dm_app' ? errText('no_dm_app') : '지금은 DM을 보낼 수 없는 상대예요', body: r.error === 'no_dm_app' ? '이 친구가 웹이나 아이폰 앱으로 들어오면 다시 보낼 수 있어요.' : '' });
    this.unmountCur();
    this.stack = [{ app: 'dm', arg: {} }];
    this.go('dm', { thread: r.thread_id });
  }
}
