// 💬 DM (기획 19번 2·3장) — 📱 갸루 폰 안 앱
// 화면: 대화 목록(검색·고정·숨기기) · 새 대화(친구·같은 모임 멤버) · 대화방 · DM 설정
// 대화방: 글 300자 · 😊 스티커 · 📸 내 방 사진 카드([🏠 놀러 가기]) · 📷 내 폰 사진(dm_photo, 400KB·EXIF 제거·안내 카드)
//         읽음(1:1 '읽음 ✓' / 단체 '읽음 n명', 끄기) · 입력 중 · 꾹 → 반응 6개·보내기 취소·신고·차단
// 서버 모양: docs/dev2-api-request.md (dmApi.js)
import { on, FLAVOR } from './features.js';
import { openOfficialInbox } from './officialInbox.js';
import { REACTIONS, STICKERS, MAX_TEXT, stickerHtml, errText, checkText, previewText } from './dmApi.js';
// 스티커 그림을 못 불러오면(아직 안 그린 것) 그 자리에서 이모지로
if (typeof window !== 'undefined')
  addEventListener('error', (e) => {
    const im = e.target;
    if (im instanceof HTMLImageElement && im.classList.contains('stk-img')) im.replaceWith(document.createTextNode(im.alt));
  }, true);
import { prepPhoto, PREP_ERR } from './photoPrep.js';
import { photoNoticeCard, photoPreviewCard } from './photoUpload.js'; // 📷 사진 공통 길 (1팀 스토리도 같은 카드)
import { esc, raw, head, shortTime, clock, dayLabel, sheet, ask, onLongPress, emptyCard } from './phoneKit.js';
import { faceImg, badgeImg } from './avatarArt.js'; // 🖼️ 얼굴·모임 배지 그림
import { initDmSkin, applyDmBg, dmBgOf, pickDmBg } from './dmSkin.js'; // 50번: 방 배경 4종 · 갸루 말풍선
import { gi } from './icons.js';
// 대화방 아바타: 모임 = 배지 그림, 1:1 = 그 친구 코디 얼굴 (공식 = 에리카)
const avOf = (t) => (t.kind === 'group' && t.group ? badgeImg(t.group) : t.other?.uid ? faceImg(t.other.uid) : esc(t.emoji || '🙂'));

const REPORTED_KEY = 'garu-dm-reported-v1';
const SHOTS_KEY = 'garu-roomshots-v1';
const REPORT_REASONS = [
  ['bad', '욕설·괴롭힘'],
  ['private', '개인정보를 물어보거나 알려 줘요'],
  ['sexual', '성적인 내용·불법 촬영물'],
  ['scam', '돈·물건을 달라고 해요'],
  ['etc', '기타'],
];
const POLICY = [
  ['friends_groups', '친구·모임'],
  ['friends', '친구만'],
  ['nobody', '받지 않음'],
];
const loadReported = () => {
  try {
    return new Set(JSON.parse(localStorage.getItem(REPORTED_KEY) || '[]'));
  } catch {
    return new Set();
  }
};

export class DmApp {
  constructor(phone) {
    this.phone = phone;
    this.game = phone.game;
    this.conn = null;
    this.openThread = null;
    this.reported = loadReported();
    this.showHidden = false;
    this.query = '';
  }
  get api() {
    return this.phone.api;
  }
  get host() {
    return this.phone.el.querySelector('.gp-shell');
  }
  toast(t) {
    this.game.toast(t);
  }

  mount(screen, arg) {
    this.screen = screen;
    this.arg = arg;
    if (arg.thread) return this.mountThread(arg.thread, arg);
    if (arg.new) return this.renderNew(arg);
    if (arg.settings) return this.renderSettings();
    return this.renderList(arg);
  }
  unmount() {
    this.closeConn();
    this.offChange?.();
    this.offChange = null;
  }
  closeConn() {
    this.typingSend(false);
    this.conn?.close();
    this.conn = null;
    this.openThread = null;
    clearTimeout(this.typingTimer);
  }

  // 🎀 공식 운영자 '갸루' (schema-21) uid. 내가 공식 계정이면 null
  async loadOfficial() {
    if (this.officialUid !== undefined) return this.officialUid;
    const off = this.api.officialAccount ? await this.api.officialAccount() : null;
    this.officialNick = off?.nick || '갸루';
    this.meOfficial = !!off?.uid && off.uid === this.api.me && this.api.kind === 'server'; // 🎀 운영자(공식 계정)로 들어옴 → 💌 문의함
    return (this.officialUid = off?.uid && off.uid !== this.api.me ? off.uid : null);
  }
  isOfficial(uid) {
    return !!uid && uid === this.officialUid;
  }

  // ───────── 대화 목록 ─────────
  async renderList(arg = {}) {
    await this.loadOfficial(); // 운영자면 💌 문의함 버튼 (한 번 받으면 기억)
    const pick = arg.pickFor; // 사진첩에서 '💬 DM으로 보내기'
    const s = this.screen;
    s.innerHTML = `${head(pick ? '📸 누구에게 보낼까요?' : '💬 DM', { right: pick ? '' : `${this.meOfficial ? '<button class="gp-ib" data-a="inbox" title="💌 문의함 (운영자)">💌<i class="dm-inbox-dot hidden"></i></button>' : ''}<button class="gp-ib" data-a="settings" title="DM 설정"><img class="gp-ib-ic" src="/icons/ui-settings.webp" alt="설정" draggable="false"></button><button class="gp-ib" data-a="new" title="새 대화"><span class="gp-ib-new">＋</span></button>` })}
      <div class="gp-search"><input type="search" placeholder="검색" value="${esc(this.query)}" maxlength="12" /></div>
      <div class="dm-list"><div class="gp-empty">불러오는 중…</div></div>`;
    s.querySelector('[data-a=settings]')?.addEventListener('click', () => this.phone.push('dm', { settings: true }));
    s.querySelector('[data-a=inbox]')?.addEventListener('click', () => openOfficialInbox(this));
    if (this.meOfficial) this.api.officialCounts?.().then((c) => s.querySelector('.dm-inbox-dot')?.classList.toggle('hidden', !(c?.urgent > 0)));
    s.querySelector('[data-a=new]')?.addEventListener('click', () => this.phone.push('dm', { new: true }));
    const input = s.querySelector('input');
    input.oninput = () => {
      this.query = input.value.trim();
      this.paintList(pick);
    };
    const listEl = s.querySelector('.dm-list');
    listEl.onclick = (e) => {
      if (e.target.closest('.gp-empty [data-a=new]')) return this.phone.push('dm', { new: true });
      if (e.target.closest('[data-a=go-friends]')) return this.phone.go('people', { tab: 'friends' }, true);
      if (e.target.closest('[data-a=toggle-hidden]')) {
        this.showHidden = !this.showHidden;
        return this.paintList(pick);
      }
      const id = e.target.closest('[data-t]')?.dataset.t;
      if (id) this.phone.push('dm', { thread: id, sendShot: pick?.roomshot });
    };
    if (!pick) onLongPress(listEl, '[data-t]', (row) => this.rowMenu(row.dataset.t));
    this.offChange?.();
    this.offChange = this.api.on('change', () => this.screen === s && !this.openThread && this.loadList(pick));
    await this.loadList(pick);
  }
  async loadList(pick) {
    const [r] = await Promise.all([this.api.threads(), this.loadOfficial()]);
    if (r?.error) {
      this.threads = [];
      const el = this.screen.querySelector('.dm-list');
      if (el) el.innerHTML = `<div class="gp-empty">${esc(errText(r.error))}</div>`;
      return;
    }
    this.threads = r || [];
    this.paintList(pick);
  }
  paintList(pick) {
    const el = this.screen.querySelector('.dm-list');
    if (!el || !this.threads) return;
    const q = this.query;
    let list = this.threads.filter((t) => !q || t.title.includes(q));
    if (pick) list = list.filter((t) => t.can_send);
    const hidden = list.filter((t) => t.hidden);
    const shown = list.filter((t) => !t.hidden || this.showHidden || q);
    const at = (t) => (t.last ? +new Date(t.last.at) : 0);
    shown.sort((a, b) => b.pinned - a.pinned || at(b) - at(a));
    const row = (t) => `<button class="dm-row${t.unread ? ' unread' : ''}${t.hidden ? ' is-hidden' : ''}" data-t="${esc(t.id)}">
      <span class="dm-av${t.kind === 'group' ? ' grp' : ''}" style="${t.group?.color ? `--gc:${esc(t.group.color)}` : ''}">${avOf(t)}</span>
      <span class="dm-mid"><b>${t.pinned ? '<img class="gp-bi" src="/icons/ui-pin.webp" alt="고정" draggable="false">' : ''}${esc(t.title)}${this.isOfficial(t.other?.uid) ? ' <i class="off-badge">공식</i>' : ''}${t.kind === 'group' ? ` <small>${t.group?.member_count || ''}</small>` : ''}</b>
        <small>${t.readonly_reason ? '읽기만 할 수 있어요 · ' : ''}${raw(previewText(t.last))}</small></span>
      <span class="dm-right"><small>${t.last ? shortTime(t.last.at) : ''}</small>${t.unread ? `<i class="dm-badge">${t.unread > 99 ? '99+' : t.unread}</i>` : ''}</span></button>`;
    el.innerHTML = shown.length
      ? shown.map(row).join('')
      : q
        ? '<div class="gp-empty">찾는 대화가 없어요</div>'
        : emptyCard({ img: '/icons/ui-dm.webp', title: '아직 대화가 없어요', sub: '친구나 같은 모임 멤버에게 먼저 말 걸어 봐요', btns: pick ? [] : [{ a: 'new', label: '새 대화 시작하기', main: true }, { a: 'go-friends', label: '친구 만들러 가기' }] });
    if (hidden.length && !q && !pick) el.insertAdjacentHTML('beforeend', `<button class="dm-hidden-toggle" data-a="toggle-hidden">${this.showHidden ? '숨긴 대화 접기' : `숨긴 대화 ${hidden.length}개 보기`}</button>`);
    if (!pick) el.insertAdjacentHTML('beforeend', '<p class="gp-note"><img class="gp-bi" src="/icons/ui-tip.webp" alt="" draggable="false">DM은 친구와 같은 모임 멤버끼리만 할 수 있어요. 대화를 꾹 누르면 고정·숨기기</p>');
  }
  rowMenu(id) {
    const t = this.threads?.find((x) => x.id === id);
    if (!t) return;
    sheet(this.host, {
      title: t.title,
      items: [
        { label: t.pinned ? '고정 풀기' : '맨 위에 고정', fn: () => this.api.setFlags(id, { pinned: !t.pinned }) },
        { label: t.hidden ? '다시 보이기' : '대화 숨기기 (새 메시지가 오면 다시 보여요)', fn: () => this.api.setFlags(id, { hidden: !t.hidden }) },
      ],
    });
  }

  // ───────── 새 대화: 친구 + 같은 모임 멤버 ─────────
  async renderNew() {
    const s = this.screen;
    s.innerHTML = `${head('✏️ 새 대화')}<div class="dm-list"><div class="gp-empty">불러오는 중…</div></div>`;
    const [friends, groups, blocks] = await Promise.all([this.api.friends(), on('groupChat') ? this.api.groupsMine() : [], this.api.blocks()]);
    const people = new Map();
    for (const f of friends || []) people.set(f.uid, { ...f, tag: f.official ? '개선사항·문의는 여기로' : '친구' }); // 공식 갸루는 맨 앞(서버 순서)
    if (Array.isArray(groups))
      for (const g of groups) {
        const ms = await this.api.groupMembers(g.id);
        if (Array.isArray(ms)) for (const m of ms) if (!m.me && m.uid !== this.api.me && !people.has(m.uid)) people.set(m.uid, { uid: m.uid, nick: m.nick, emoji: m.emoji, tag: `모임 · ${g.name}` });
      }
    for (const b of blocks || []) people.delete(b);
    // 📵 토스 앱 친구는 흐리게 (schema-28)
    const plat = on('tossNoDm') && this.api.platformsOf ? (await this.api.platformsOf([...people.keys()].filter((u) => !people.get(u).official))) || {} : {};
    if (this.screen !== s) return;
    const el = s.querySelector('.dm-list');
    if (!el) return;
    const groupRows = Array.isArray(groups) && groups.length
      ? `<div class="gp-sec"><img class="gp-bi" src="/icons/ui-tab-groups.webp" alt="" draggable="false">모임 단체방</div>${groups.map((g) => `<button class="dm-row" data-th="${esc(g.thread_id)}"><span class="dm-av grp" style="--gc:${esc(g.color)}">${badgeImg(g)}</span><span class="dm-mid"><b>${raw(g.name)}</b><small>${g.member_count}명</small></span></button>`).join('')}`
      : '';
    const noFriend = ![...people.values()].some((p) => !p.official); // 공식 갸루만 있으면 '친구 없음' 카드도 같이
    el.innerHTML = `<div class="gp-sec"><img class="gp-bi" src="/icons/ui-tab-friends.webp" alt="" draggable="false">친구 · 같은 모임 멤버</div>${people.size
      ? [...people.values()].map((p) => `<button class="dm-row${p.official ? ' official' : ''}${plat[p.uid] === 'toss' ? ' is-hidden' : ''}" data-u="${esc(p.uid)}" ${plat[p.uid] === 'toss' ? 'data-nodm="1"' : ''}><span class="dm-av">${faceImg(p.uid)}</span><span class="dm-mid"><b>${esc(p.nick)}${p.official ? ' <i class="off-badge">공식</i>' : ''}</b><small>${esc(p.tag)}${plat[p.uid] === 'toss' ? ' · 토스 앱이라 DM을 못 받아요' : ''}</small></span></button>`).join('')
      : ''}${noFriend && !groupRows ? emptyCard({ img: '/icons/ui-friends.webp', title: '아직 DM할 친구가 없어요', sub: 'DM은 친구와 같은 모임 멤버끼리만 할 수 있어요', btns: [{ a: 'go-friends', label: '친구 초대하러 가기', main: true }] }) : ''}${groupRows}`;
    el.onclick = async (e) => {
      const th = e.target.closest('[data-th]')?.dataset.th;
      if (th) return this.phone.push('dm', { thread: th });
      if (e.target.closest('[data-a=go-friends]')) return this.phone.go('people', { tab: 'friends' }, true);
      if (e.target.closest('[data-nodm]')) return this.toast(errText('no_dm_app'));
      const u = e.target.closest('[data-u]')?.dataset.u;
      if (!u) return;
      const r = await this.api.openPair(u);
      if (r?.error) return ask(this.host, { title: errText(r.error) });
      this.phone.stack.pop(); // 새 대화 화면은 건너뛰고 뒤로 가면 목록
      this.phone.push('dm', { thread: r.thread_id });
    };
  }

  // ───────── DM 설정 ─────────
  async renderSettings() {
    const s = this.screen;
    s.innerHTML = `${head('⚙️ DM 설정')}<div class="gp-empty">불러오는 중…</div>`;
    let st = await this.api.settings();
    if (st?.error) return (s.innerHTML = `${head('⚙️ DM 설정')}<div class="gp-empty">${esc(errText(st.error))}</div>`);
    const paint = () => {
      s.innerHTML = `${head('⚙️ DM 설정')}<div class="dm-set">
        <div class="gp-sec">DM 받기</div>
        <div class="gp-seg" data-k="dm_policy">${POLICY.map(([v, n]) => `<button data-v="${v}" class="${st.dm_policy === v ? 'on' : ''}">${n}</button>`).join('')}</div>
        <p class="gp-note">모르는 사람·팔로워는 처음부터 DM을 보낼 수 없어요. 받지 않는 사람에게는 "지금은 DM을 보낼 수 없는 상대예요"만 보여요 (설정이 들키지 않음)</p>
        <label class="gp-toggle"><span>✓ 읽음 표시<small>끄면 나도 상대가 읽었는지 못 봐요</small></span><input type="checkbox" data-k="read_receipts" ${st.read_receipts ? 'checked' : ''} /></label>
        <label class="gp-toggle"><span>입력 중 표시<small>"○○가 입력 중…" 을 보내고 받기</small></span><input type="checkbox" data-k="typing" ${st.typing ? 'checked' : ''} /></label>
        <div class="gp-set-links"><button data-set="whisper">마을 귓속말 받기 설정</button></div>
        <div class="gp-sec">안전</div>
        <p class="gp-note">· 운영자는 DM을 평소에 보지 않아요. 신고한 메시지와 그 앞뒤 대화만 확인해요.<br/>· 메시지를 꾹 누르면 신고·차단할 수 있어요. 차단해도 상대에게 알림이 가지 않아요.<br/>· DM 사진은 90일 뒤 사라져요.</p>
        ${this.api.kind === 'mock' ? '<button class="gp-wide soft" data-a="reset">🧪 가짜 대화 처음으로 (개발용)</button>' : ''}</div>`;
      s.querySelector('[data-k=dm_policy]').onclick = async (e) => {
        const v = e.target.closest('[data-v]')?.dataset.v;
        if (!v) return;
        st = await this.save({ dm_policy: v }, st);
        paint();
      };
      for (const cb of s.querySelectorAll('input[type=checkbox]')) cb.onchange = async () => (st = await this.save({ [cb.dataset.k]: cb.checked }, st));
      s.querySelector('[data-set=whisper]').onclick = () => this.phone.leaveThen(() => this.phone.game.settings.openItem('whisper')); // 기획 47번 4-2 (1팀)
      s.querySelector('[data-a=reset]')?.addEventListener('click', () => {
        this.api.reset();
        this.toast('🧪 가짜 대화를 처음으로 돌렸어요');
      });
    };
    paint();
  }
  async save(patch, st) {
    const r = await this.api.setSettings(patch);
    if (r?.error) {
      this.toast(errText(r.error));
      return st;
    }
    this.toast('저장했어요');
    this.settingsCache = r;
    return r;
  }

  // ───────── 대화방 ─────────
  async mountThread(id, arg) {
    this.closeConn();
    const s = this.screen;
    this.openThread = id;
    this.msgs = [];
    this.pending = new Map(); // cid → 보내는 중 메시지
    this.reads = null;
    this.more = false;
    this.typers = new Map();
    s.innerHTML = `${head('…')}<div class="dm-room"><div class="dm-msgs"><div class="gp-empty">불러오는 중…</div></div><div class="dm-typing"></div><div class="dm-compose"></div></div>`;
    const [list, st, blocks] = await Promise.all([this.api.threads(), this.settingsCache || this.api.settings(), this.api.blocks()]);
    if (this.openThread !== id) return;
    this.settingsCache = st?.error ? { read_receipts: true, typing: true } : st;
    this.blocks = new Set(blocks || []);
    this.t = Array.isArray(list) ? list.find((x) => x.id === id) : null;
    if (!this.t) {
      s.innerHTML = `${head('💬 DM')}<div class="gp-empty">${esc(list?.error ? errText(list.error) : '대화방을 찾을 수 없어요')}</div>`;
      return;
    }
    const t = this.t;
    await this.loadOfficial();
    if (this.openThread !== id) return;
    t.official = t.kind === 'pair' && this.isOfficial(t.other?.uid);
    const sub = t.kind === 'group' ? `<small>${t.group?.member_count || ''}명</small>` : t.official ? '<i class="off-badge">공식</i>' : '';
    s.querySelector('.gp-head').outerHTML = head(`<span class="dm-av sm${t.kind === 'group' ? ' grp' : ''}" style="${t.group?.color ? `--gc:${esc(t.group.color)}` : ''}">${avOf(t)}</span> ${esc(t.title)} ${sub}`, { right: '<button class="gp-ib" data-a="menu" title="더 보기">⋯</button>' });
    s.querySelector('[data-a=menu]').onclick = () => this.threadMenu();
    if (t.kind === 'pair' && t.other) {
      const ti = s.querySelector('.gp-title');
      ti.classList.add('tappable');
      ti.title = '프로필 보기';
      ti.onclick = () => this.phone.openProfile(t.other.uid, t.other.nick); // 👤 프로필 카드
    }
    initDmSkin();
    applyDmBg(s.querySelector('.dm-room'), dmBgOf(id)); // 50번: 이 방 배경 (이 기기)
    this.box = s.querySelector('.dm-msgs');
    this.typingEl = s.querySelector('.dm-typing');
    this.buildCompose(s.querySelector('.dm-compose'));
    this.box.onclick = (e) => this.onMsgClick(e);
    onLongPress(this.box, '[data-seq]', (el) => this.msgMenu(+el.dataset.seq));
    this.box.addEventListener('scroll', () => {
      if (this.box.scrollTop < 30 && this.more && !this.loadingOld && this.msgs.length) {
        this.loadingOld = true;
        this.conn?.send({ type: 'history', before: this.msgs[0].seq, limit: 50 });
      }
    });
    this.conn = this.api.connect(id, (m) => this.openThread === id && this.onEvent(m));
    this.conn.send({ type: 'hello', since: 0 });
    if (arg.sendShot) this.sendRoomShot(arg.sendShot);
  }

  onEvent(m) {
    if (m.type === 'history') {
      const keep = this.box.scrollHeight - this.box.scrollTop;
      const seen = new Set(this.msgs.map((x) => x.seq));
      const add = m.msgs.filter((x) => !seen.has(x.seq));
      const older = m.older || this.loadingOld; // 서버는 older 표시가 없어서 '위로 불러오는 중'으로 구분
      this.msgs = older ? [...add, ...this.msgs] : [...this.msgs, ...add];
      this.msgs.sort((a, b) => a.seq - b.seq);
      this.more = !!m.more;
      if ('reads' in m) this.reads = m.reads;
      this.fillPhotos(add);
      this.paint();
      if (older) {
        this.box.scrollTop = this.box.scrollHeight - keep;
        this.loadingOld = false;
      } else this.toBottom(true);
      this.markRead();
    } else if (m.type === 'msg') {
      const x = m.msg;
      if (x.cid) this.pending.delete(x.cid);
      if (!this.msgs.some((y) => y.seq === x.seq)) this.msgs.push(x);
      else this.msgs = this.msgs.map((y) => (y.seq === x.seq ? x : y)); // 신고로 사진 만료 등 바뀐 메시지
      this.fillPhotos([x]);
      this.typers.delete(x.nick);
      this.paintTyping();
      const near = this.box.scrollHeight - this.box.scrollTop - this.box.clientHeight < 120;
      this.paint();
      if (near || x.from === this.api.me) this.toBottom();
      this.markRead();
    } else if (m.type === 'send-fail') {
      const p = m.cid && this.pending.get(m.cid);
      if (p) {
        p.failed = m.reason;
        this.paint();
      }
      if (m.reason === 'not_ready' || m.reason === 'offline' || m.reason === 'not_member') {
        this.box.innerHTML = `<div class="gp-empty">${esc(errText(m.reason))}</div>`;
      } else this.toast(errText(m.reason));
    } else if (m.type === 'react') {
      const x = this.msgs.find((y) => y.seq === m.seq);
      if (x) {
        x.reactions = m.reactions || {};
        if ('mine' in m) x.mine_reaction = m.mine;
        const near = this.box.scrollHeight - this.box.scrollTop - this.box.clientHeight < 60;
        this.paint();
        if (near) this.toBottom(true);
      }
    } else if (m.type === 'unsent') {
      this.msgs = this.msgs.filter((y) => y.seq !== m.seq);
      this.paint();
    } else if (m.type === 'reads') {
      this.reads = m.reads;
      this.paint();
    } else if (m.type === 'typing') {
      if (!this.settingsCache?.typing) return;
      if (m.official) this.erikaTyping = !!m.on; // 🎀 '에리카가 입력 중…'
      if (m.on) this.typers.set(m.nick, Date.now());
      else this.typers.delete(m.nick);
      this.paintTyping();
    } else if (m.type === 'report-ok') {
      this.reportWait?.(m);
    } else if (m.type === 'protect') {
      this.protectUntil = m.until;
      this.toast(errText('temp_protect'));
    }
  }

  // 서버 판: 사진 path → 서명 주소 받아서 다시 그림
  async fillPhotos(list) {
    if (!this.api.resolvePhotos) return;
    const id = this.openThread;
    await this.api.resolvePhotos(list); // 새로 받은 게 없어도(이미 기억한 서명 주소) 아래에서 채움 — 예전엔 false 면 그냥 나가서 방을 다시 열면 '만료된 사진'
    if (this.openThread !== id) return;
    let n = 0;
    for (const x of this.msgs)
      if (x.photo && !x.photo.url && !x.photo.expired) {
        const url = this.api.photoUrl(x.photo);
        if (url) (x.photo = { ...x.photo, url }), n++;
      }
    if (n) this.paint();
  }

  markRead() {
    const last = this.msgs.at(-1);
    if (!last || !this.phone.isOpen) return;
    this.conn?.send({ type: 'read', seq: last.seq });
  }
  toBottom(now) {
    const go = () => (this.box.scrollTop = this.box.scrollHeight);
    go();
    if (!now) requestAnimationFrame(go);
    setTimeout(go, 60); // 사진이 늦게 그려질 때
  }
  paintTyping() {
    const names = [...this.typers.entries()].filter(([, at]) => Date.now() - at < 6000).map(([n]) => n);
    this.typingEl.textContent = names.length === 1 && this.erikaTyping ? `${names[0]}가 입력 중…` : names.length ? `${names.slice(0, 2).join(', ')}${names.length > 2 ? ` 외 ${names.length - 2}명` : ''}이(가) 입력 중…` : '';
    clearTimeout(this.typingClear);
    if (names.length) this.typingClear = setTimeout(() => this.paintTyping(), 6000);
  }

  // 메시지 그리기
  paint() {
    const me = this.api.me;
    const isGroup = this.t.kind === 'group';
    const all = [...this.msgs, ...[...this.pending.values()]];
    let html = '';
    if (this.more) html += '<div class="dm-more">위로 올리면 지난 대화</div>';
    // 🎀 공식 갸루 방: 맨 위 고정 안내 (화면 카드 — 서버 메시지 아님)
    if (this.t.official && !this.more)
      html += `<div class="dm-official-intro"><span class="dm-av sm">${this.t.other?.uid ? faceImg(this.t.other.uid) : '<img class="av-face" src="/icons/ui-official.webp" alt="" draggable="false">'}</span><div><div class="dm-nick">${esc(this.t.title)} <i class="off-badge">공식</i></div><div class="dm-bub">안녕! 갸루 빌리지 공식 운영자 에리카야! 개선사항이나 궁금한 건 편하게 알려 줘! 자주 묻는 건 1~3분 안에 자동 안내로, 어려운 건 운영팀이 보통 하루 안에 답해 줄게.</div><div class="dm-official-note">보낸 내용은 답장을 위해 운영팀이 볼 수 있어요 · 비밀번호·카드 번호는 절대 묻지 않아요</div><button class="dm-coord" data-erika="1">${gi('ui-closet', '', 'dm-ic')}에리카 코디 보기</button></div></div>`;
    let lastDay = '', prevFrom = null;
    // 읽음: 내 마지막 메시지 아래 한 번만
    const myLast = [...this.msgs].reverse().find((x) => x.from === me && x.kind !== 'system');
    for (const x of all) {
      const day = new Date(x.at).toDateString();
      if (day !== lastDay) {
        html += `<div class="dm-day">${dayLabel(x.at)}</div>`;
        lastDay = day;
        prevFrom = null;
      }
      if (x.kind === 'system') {
        html += `<div class="dm-sys">${esc(x.text)}</div>`;
        prevFrom = null;
        continue;
      }
      const mine = x.from === me;
      const blocked = !mine && this.blocks.has(x.from);
      const reported = this.reported.has(`${this.t.id}:${x.seq}`);
      const first = prevFrom !== x.from;
      prevFrom = x.from;
      let body;
      if (blocked) body = '<div class="dm-bub masked">차단한 사용자의 메시지예요</div>';
      else if (x.kind === 'sticker') body = `<div class="dm-stk">${stickerHtml(x.sticker)}</div>`;
      else if (x.kind === 'roomshot' || x.kind === 'photo') {
        const url = x.local || x.photo?.url;
        const img = url && !x.photo?.expired ? `<img src="${esc(url)}" alt="${x.kind === 'roomshot' ? '방 사진' : '사진'}" style="aspect-ratio:${x.photo?.w || 4}/${x.photo?.h || 5}" />` : '<div class="dm-expired">만료된 사진</div>';
        const visit = x.kind === 'roomshot' && x.room
          ? `<div class="dm-card-foot"><span>${gi('ui-home', '', 'dm-ic')}${esc(x.room.nick || x.nick)}의 룸</span>${x.room.owner && x.room.can_visit !== false ? `<button data-visit="${esc(x.room.owner)}" data-nick="${esc(x.room.nick || x.nick)}">${gi('ui-visit', '', 'dm-ic')}놀러 가기</button>` : ''}</div>` : '';
        body = `<div class="dm-card ${x.kind}">${img}${visit}</div>`;
      } else body = `<div class="dm-bub" data-raw>${esc(x.text)}</div>`;
      const reacts = Object.entries(x.reactions || {}).filter(([, n]) => n > 0);
      const rx = reacts.length ? `<div class="dm-rx">${reacts.map(([e, n]) => `<span class="${x.mine_reaction === e ? 'mine' : ''}">${e}${n > 1 ? n : ''}</span>`).join('')}</div>` : '';
      let foot = '';
      if (x.auto && !mine) foot = '<div class="dm-foot auto">자동 안내</div>';
      else if (x.failed) foot = `<div class="dm-foot fail" data-cid="${esc(x.cid)}">${esc(errText(x.failed))} · 눌러서 지우기</div>`;
      else if (x.cid && !x.seq) foot = '<div class="dm-foot">보내는 중…</div>';
      else if (mine && x === myLast && Array.isArray(this.reads)) {
        const n = this.reads.filter((r) => r >= x.seq).length;
        if (isGroup && n) foot = `<div class="dm-foot">읽음 ${n}명</div>`;
        else if (!isGroup && n) foot = '<div class="dm-foot">읽음 ✓</div>';
      }
      const who = !mine && isGroup && first ? (blocked ? '<div class="dm-nick">차단한 사용자</div>' : `<div class="dm-nick tappable" data-prof="${esc(x.from)}" data-nick="${esc(x.nick)}">${esc(x.nick)}</div>`) : '';
      html += `<div class="dm-msg ${mine ? 'me' : 'them'}${first ? ' first' : ''}${reported ? ' reported' : ''}" ${x.seq ? `data-seq="${x.seq}"` : ''}>
        ${who}<div class="dm-line">${body}<span class="dm-time">${clock(x.at)}</span></div>${rx}${foot}
        ${reported ? '<div class="dm-reported-cover">신고한 메시지예요 · 눌러서 보기</div>' : ''}</div>`;
    }
    this.box.innerHTML = html || '<div class="gp-empty">첫 메시지를 보내 봐요</div>';
  }

  onMsgClick(e) {
    if (e.target.closest('[data-erika]')) return this.game.openErikaCoord?.(); // 👗 에리카 코디 카드
    const pf = e.target.closest('[data-prof]');
    if (pf) return this.phone.openProfile(pf.dataset.prof, pf.dataset.nick); // 👤 단체방 닉네임
    const v = e.target.closest('[data-visit]');
    if (v) return this.visit(v.dataset.visit, v.dataset.nick);
    const f = e.target.closest('.dm-foot.fail');
    if (f) {
      this.pending.delete(f.dataset.cid);
      return this.paint();
    }
    const cover = e.target.closest('.dm-reported-cover');
    if (cover) return cover.parentElement.classList.add('peek');
    const img = e.target.closest('.dm-card img:not(.dm-ic)'); // 카드 아이콘은 확대 안 함
    if (img) {
      const el = document.createElement('div');
      el.className = 'gp-sheet-bg center dm-zoom';
      el.innerHTML = `<img src="${img.src}" alt="" />`;
      el.onclick = () => el.remove();
      this.host.appendChild(el);
    }
  }

  visit(owner, nick) {
    const g = this.game;
    if (owner === this.api.me || owner === 'me') return this.phone.leaveThen(() => g.goRoom());
    if (this.api.kind === 'mock' && owner.startsWith('m-')) return this.toast(`🧪 (가짜 데이터) ${nick}의 룸 — 서버가 연결되면 진짜로 놀러 가요`);
    this.phone.leaveThen(() => g.visitRoom(owner, nick));
  }

  threadMenu() {
    const t = this.t;
    const items = [];
    if (t.kind === 'pair') {
      items.push({ label: `${t.title}의 룸 놀러 가기`, fn: () => this.visit(t.other.uid, t.other.nick) });
      items.push({ label: t.pinned ? '고정 풀기' : '맨 위에 고정', fn: async () => { await this.api.setFlags(t.id, { pinned: !t.pinned }); t.pinned = !t.pinned; } });
      items.push({ label: '대화방 배경 바꾸기', fn: () => pickDmBg(this.host, t.id, (b) => applyDmBg(this.screen.querySelector('.dm-room'), b)) });
      items.push({ label: '대화 숨기기', fn: async () => { await this.api.setFlags(t.id, { hidden: true }); this.phone.back(); } });
      if (!t.official) {
        items.push({ label: '신고하기', cls: 'danger', fn: () => this.reportFlow(this.lastOf(t.other.uid)?.seq, t.other) });
        items.push({ label: '차단하기', cls: 'danger', fn: () => this.blockFlow(t.other) });
      }
    } else {
      items.push({ label: '멤버·모임 정보', fn: () => this.phone.go('people', { group: t.group?.id }) });
      items.push({ label: t.pinned ? '고정 풀기' : '맨 위에 고정', fn: async () => { await this.api.setFlags(t.id, { pinned: !t.pinned }); t.pinned = !t.pinned; } });
      items.push({ label: '대화방 배경 바꾸기', fn: () => pickDmBg(this.host, t.id, (b) => applyDmBg(this.screen.querySelector('.dm-room'), b)) });
      items.push({ label: '대화 숨기기', fn: async () => { await this.api.setFlags(t.id, { hidden: true }); this.phone.back(); } });
    }
    sheet(this.host, { title: t.title, items });
  }
  lastOf(uid) {
    return [...this.msgs].reverse().find((x) => x.from === uid);
  }

  msgMenu(seq) {
    const x = this.msgs.find((y) => y.seq === seq);
    if (!x || x.kind === 'system') return;
    const mine = x.from === this.api.me;
    const top = `<div class="dm-rx-pick">${REACTIONS.map((e) => `<button data-r="${e}" class="${x.mine_reaction === e ? 'on' : ''}">${e}</button>`).join('')}</div>`;
    const items = [];
    if (x.kind === 'text') items.push({ label: '복사', fn: () => navigator.clipboard?.writeText(x.text).then(() => this.toast('복사했어요')) });
    if (mine) items.push({ label: '보내기 취소', cls: 'danger', fn: () => this.unsend(x) });
    else if (!this.blocks.has(x.from) && !this.isOfficial(x.from)) {
      items.push({ label: '신고하기', cls: 'danger', fn: () => this.reportFlow(x.seq, { uid: x.from, nick: x.nick }) });
      items.push({ label: '차단하기', cls: 'danger', fn: () => this.blockFlow({ uid: x.from, nick: x.nick }) });
    }
    const sh = sheet(this.host, { top, items });
    sh.el.querySelector('.dm-rx-pick').onclick = (e) => {
      const r = e.target.closest('[data-r]')?.dataset.r;
      if (!r) return;
      sh.close();
      this.conn?.send({ type: 'react', seq, emoji: x.mine_reaction === r ? null : r });
    };
  }

  async unsend(x) {
    const v = await ask(this.host, { title: '보내기를 취소할까요?', body: '양쪽 화면에서 사라져요.<br/><small>신고에 대비해 서버에 7일 동안 숨겨 보관한 뒤 지워요.</small>', buttons: [['no', '아니요'], ['yes', '보내기 취소', 'danger']] });
    if (v === 'yes') this.conn?.send({ type: 'unsend', seq: x.seq });
  }

  async reportFlow(seq, who) {
    if (!seq) return this.toast('신고할 메시지가 없어요');
    const reason = await new Promise((ok) => {
      const sh = sheet(this.host, { title: '무엇이 문제인가요?', items: REPORT_REASONS.map(([v, n]) => ({ label: n, fn: () => ok(v) })) });
      sh.el.addEventListener('click', (e) => (e.target === sh.el || e.target.dataset.i === 'x') && ok(null));
    });
    if (!reason) return;
    const r = this.api.reportOverWs ? await this.reportWs(seq, reason) : await this.api.report(this.t.id, seq, reason, '');
    if (r?.error) return this.toast(errText(r.error));
    this.reported.add(`${this.t.id}:${seq}`);
    try {
      localStorage.setItem(REPORTED_KEY, JSON.stringify([...this.reported].slice(-300)));
    } catch {}
    this.paint();
    if (r?.protected) this.toast('여러 명이 신고해서 이 대화방을 잠시 멈췄어요');
    const v = await ask(this.host, { title: '신고했어요', body: '운영자가 신고된 메시지와 앞뒤 대화만 확인해요.<br/>이 사람을 <b>차단</b>도 할까요?', buttons: [['no', '괜찮아요'], ['block', '차단하기', 'danger']] });
    if (v === 'block') this.blockFlow(who, true);
  }

  reportWs(seq, reason) {
    if (!this.conn) return { error: 'offline' };
    return new Promise((ok) => {
      const t = setTimeout(() => {
        this.reportWait = null;
        ok({ error: 'server' });
      }, 8000);
      this.reportWait = (m) => {
        if (m.seq !== seq) return;
        clearTimeout(t);
        this.reportWait = null;
        ok(m.ok === false ? { error: m.reason || 'server' } : { ok: true, protected: !!m.protected });
      };
      this.conn.send({ type: 'report', seq, reason, detail: '' });
    });
  }

  async blockFlow(who, sure) {
    if (!sure) {
      const v = await ask(this.host, { title: `${who.nick}님을 차단할까요?`, body: '서로 DM을 보낼 수 없고, 모임 단체방에선 서로의 메시지가 가려져요.<br/><small>상대에게 알림은 가지 않아요. 설정에서 풀 수 있어요.</small>', buttons: [['no', '취소'], ['yes', '차단', 'danger']] });
      if (v !== 'yes') return;
    }
    const e = await this.api.block(who.uid);
    if (e) return this.toast(typeof e === 'string' ? e : '차단하지 못했어요');
    this.blocks.add(who.uid);
    this.toast(`${who.nick}님을 차단했어요`);
    if (this.t.kind === 'pair') this.phone.back();
    else this.paint();
  }

  // ───────── 보내기 ─────────
  buildCompose(el) {
    const t = this.t;
    if (!t.can_send) {
      el.innerHTML = `<div class="dm-readonly">${t.readonly_reason === 'left' ? '모임을 나가서 읽기만 할 수 있어요' : '지금은 메시지를 보낼 수 없어요 (지난 대화는 읽기만)'}</div>`;
      return;
    }
    el.innerHTML = `<div class="dm-tray hidden"></div>
      <form class="dm-form" autocomplete="off">
        <button type="button" class="dm-plus" data-a="plus" title="더 보내기">＋</button>
        <button type="button" data-a="shot" title="내 방 사진"><img class="gp-bi" src="/icons/ui-photo.webp" alt="방 사진" draggable="false"></button>
        ${on('dm_photo') ? '<button type="button" data-a="photo" title="내 폰 사진"><img class="gp-bi" src="/icons/ui-camera.webp" alt="폰 사진" draggable="false"></button>' : ''}
        <button type="button" data-a="sticker" title="스티커"><img class="gp-bi" src="/icons/ui-sticker.webp" alt="" draggable="false"></button>
        <textarea rows="1" maxlength="${MAX_TEXT}" placeholder="메시지…" enterkeyhint="send"></textarea>
        <button class="dm-send" title="보내기">↑</button>
        <span class="dm-count"></span>
        <input type="file" accept="image/*" hidden />
      </form>`;
    const form = el.querySelector('form');
    const ta = el.querySelector('textarea');
    const count = el.querySelector('.dm-count');
    this.tray = el.querySelector('.dm-tray');
    const grow = () => {
      ta.style.height = 'auto';
      ta.style.height = Math.min(ta.scrollHeight, 96) + 'px';
      ta.style.overflowY = ta.scrollHeight > 96 ? 'auto' : 'hidden';
      const n = ta.value.length;
      count.textContent = n >= MAX_TEXT - 50 ? `${n}/${MAX_TEXT}` : '';
    };
    ta.addEventListener('input', () => {
      grow();
      this.typingPing();
    });
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        form.requestSubmit();
      }
    });
    ta.addEventListener('focus', () => this.tray.classList.add('hidden'));
    form.onsubmit = (e) => {
      e.preventDefault();
      const text = ta.value.trim();
      if (!text) return;
      const bad = checkText(text);
      // 🎀 공식 갸루 방은 개인정보·나쁜 말도 서버가 가려서 받고 에리카가 안내해요 (28번 4-6)
      if (bad && !(this.t.official && bad !== 'too_long' && bad !== 'empty')) return this.toast(errText(bad));
      if (!this.sendNow({ kind: 'text', text })) return;
      ta.value = '';
      grow();
      this.typingSend(false);
    };
    const file = el.querySelector('input[type=file]');
    file.onchange = () => {
      const f = file.files[0];
      file.value = '';
      if (f) this.sendPhonePhoto(f);
    };
    form.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (!a) return;
      if (a === 'photo') return this.photoNotice().then((ok) => ok && this.pickPhone());
      const next = a === 'plus' ? (this.trayKind ? null : 'more') : this.trayKind === a ? null : a;
      this.openTray(next);
    });
  }
  openTray(kind) {
    this.trayKind = kind;
    const tr = this.tray;
    tr.classList.toggle('hidden', !kind);
    if (!kind) return;
    if (kind === 'more') {
      tr.innerHTML = `<div class="dm-more-row"><button data-k="shot"><img class="gp-mi" src="/icons/ui-photo.webp" alt="" draggable="false"><small>내 방 사진</small></button>${on('dm_photo') ? '<button data-k="photo"><img class="gp-mi" src="/icons/ui-camera.webp" alt="" draggable="false"><small>내 폰 사진</small></button>' : ''}<button data-k="sticker"><img class="gp-mi" src="/icons/ui-sticker.webp" alt="" draggable="false"><small>스티커</small></button></div>`;
      tr.onclick = (e) => {
        const k = e.target.closest('[data-k]')?.dataset.k;
        if (k === 'photo') this.photoNotice().then((ok) => ok && this.pickPhone());
        else if (k) this.openTray(k);
      };
    } else if (kind === 'sticker') {
      tr.innerHTML = `<div class="dm-stk-grid">${STICKERS.map(([id]) => `<button data-s="${id}">${stickerHtml(id)}</button>`).join('')}</div><small class="dm-tray-note">시즌·구경 보상 스티커는 곧 추가돼요</small>`;
      tr.onclick = (e) => {
        const id = e.target.closest('[data-s]')?.dataset.s;
        if (id && this.sendNow({ kind: 'sticker', sticker: id })) this.openTray(null);
      };
    } else if (kind === 'shot') {
      let shots = [];
      try {
        shots = JSON.parse(localStorage.getItem(SHOTS_KEY) || '[]');
      } catch {}
      tr.innerHTML = shots.length
        ? `<div class="dm-shot-grid">${shots.map((s, i) => `<button data-i="${i}"><img src="${s.url}" alt="" loading="lazy" /></button>`).join('')}</div><small class="dm-tray-note">사진 모드로 찍은 내 방 사진 · 받는 사람은 [놀러 가기]로 내 방에 올 수 있어요</small>`
        : '<div class="gp-empty sm">아직 찍은 방 사진이 없어요<br/><small>내 방 툴바의 [사진]에서 찍어 봐요</small></div>';
      tr.onclick = (e) => {
        const i = e.target.closest('[data-i]')?.dataset.i;
        if (i == null) return;
        this.openTray(null);
        this.sendRoomShot(shots[+i].url);
      };
    }
  }

  cid() {
    return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }
  sendNow(o, local) {
    if (!this.conn) return false;
    if (this.protectUntil && Date.now() < this.protectUntil) {
      this.toast(errText('temp_protect'));
      return false;
    }
    const cid = this.cid();
    this.pending.set(cid, { cid, from: this.api.me, nick: '나', at: Date.now(), kind: o.kind, text: o.text, sticker: o.sticker, local, photo: o.photo, room: o.room && { ...o.room, nick: '나' }, reactions: {} });
    this.paint();
    this.toBottom();
    this.conn.send({ type: 'send', cid, ...o });
    return true;
  }

  async sendRoomShot(dataUrl) {
    try {
      const p = await prepPhoto(dataUrl);
      const up = await this.api.uploadPhoto(this.t.id, 'roomshot', p.blob);
      if (up.error) return URL.revokeObjectURL(p.url), this.toast(errText(up.error)); // 실패하면 미리보기 주소도 풀기
      this.sendNow({ kind: 'roomshot', photo: { key: up.key, path: up.path, w: p.w, h: p.h }, room: { owner: this.api.me, nick: this.game.state?.name } }, p.url);
    } catch (e) {
      this.toast(PREP_ERR[e.message] || '사진을 보내지 못했어요');
    }
  }

  // 내 폰 사진 첫 안내 카드 (만 14~18세는 매번, 기획 14·19) — photoUpload.js 공통 카드
  photoNotice() {
    const st = this.settingsCache || {};
    return photoNoticeCard({
      host: this.host,
      purpose: 'dm',
      seen: !!st.photo_notice_at,
      minor: st.minor !== false,
      onSeen: async () => {
        const r = await this.api.setSettings({ photo_notice_seen: true });
        if (r && !r.error) this.settingsCache = r;
      },
    });
  }

  // 📷 내 폰 사진 고르기: 웹·iOS 는 파일 고르기, 앱인토스는 토스 앨범 API (권한 photos:read — tossPhoto.js)
  async pickPhone() {
    if (FLAVOR !== 'toss') return this.screen.querySelector('input[type=file]')?.click();
    const { pickTossPhoto, TOSS_PHOTO_ERR } = await import('./tossPhoto.js');
    const r = await pickTossPhoto();
    if (!r) return;
    if (r.error) return this.toast(TOSS_PHOTO_ERR[r.error] || TOSS_PHOTO_ERR.failed);
    this.sendPhonePhoto(r);
  }

  async sendPhonePhoto(file) {
    if (!on('dm_photo')) return this.toast(errText('feature_off'));
    let p;
    try {
      p = await prepPhoto(file);
    } catch (e) {
      return this.toast(PREP_ERR[e.message] || '사진을 읽지 못했어요');
    }
    if (!(await photoPreviewCard({ host: this.host, prep: p }))) return URL.revokeObjectURL(p.url);
    const up = await this.api.uploadPhoto(this.t.id, 'photo', p.blob);
    if (up.error) return URL.revokeObjectURL(p.url), this.toast(errText(up.error)); // 실패하면 미리보기 주소도 풀기
    this.sendNow({ kind: 'photo', photo: { key: up.key, path: up.path, w: p.w, h: p.h } }, p.url);
  }

  // 입력 중 (3초에 한 번만 알리고, 4초 쉬면 끔)
  typingPing() {
    if (!this.settingsCache?.typing) return;
    const now = Date.now();
    if (!this.typingOn || now - this.typingAt > 3000) {
      this.typingOn = true;
      this.typingAt = now;
      this.conn?.send({ type: 'typing', on: true });
    }
    clearTimeout(this.typingTimer);
    this.typingTimer = setTimeout(() => this.typingSend(false), 4000);
  }
  typingSend(v) {
    if (!v && this.typingOn) {
      this.typingOn = false;
      this.conn?.send({ type: 'typing', on: false });
    }
  }
}
