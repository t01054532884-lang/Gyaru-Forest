// 👭 친구·모임 + 🔔 알림 (기획 11번 2·3장 · 19번 1장) — 📱 갸루 폰 안 앱
// 단짝 목록(💬 DM · 🏠 놀러 가기) · 모임 목록 · 새 모임(이름 12자·이모지·색) · 모임 정보(멤버·초대·나가기·방장 기능)
// 모임을 만들면 모임 단체방이 자동으로 생김(서버). 카톡 초대 링크는 기능 스위치 kakaoInvite.
import { on } from './features.js';
import { errText, GROUP_MAX } from './dmApi.js';
import { esc, head, sheet, ask, shortTime } from './phoneKit.js';

const EMOJIS = ['🎀', '🍓', '⭐', '🌸', '🧸', '☕', '🎧', '📚', '💅', '🐰', '🌈', '🔥'];
const COLORS = ['#ff7fbf', '#ff9a3c', '#ffd54a', '#7fd6a4', '#7fb8ff', '#b58cff'];

export class PeopleApp {
  constructor(phone) {
    this.phone = phone;
    this.game = phone.game;
    this.tab = 'friends';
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
  unmount() {
    this.offChange?.();
    this.offChange = null;
  }
  mount(screen, arg) {
    this.screen = screen;
    this.offChange?.();
    this.offChange = null;
    if (arg.create) return this.renderCreate();
    if (arg.edit) return this.renderCreate(arg.edit);
    if (arg.invite) return this.renderInvite(arg.invite);
    if (arg.group) return this.renderGroup(arg.group);
    if (arg.tab) this.tab = arg.tab;
    return this.renderRoot();
  }

  async renderRoot() {
    const s = this.screen;
    const tabs = [['friends', '💞 단짝'], ...(on('groupChat') ? [['groups', '🎀 모임']] : [])];
    if (!on('groupChat')) this.tab = 'friends';
    s.innerHTML = `${head('👭 친구·모임', { right: this.game.friends?.ready ? '<button class="gp-ib" data-a="manage" title="친구 신청 관리">💗</button>' : '' })}
      <div class="gp-tabs">${tabs.map(([id, n]) => `<button data-tab="${id}" class="${this.tab === id ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div class="pp-body"><div class="gp-empty">불러오는 중…</div></div>`;
    s.querySelector('.gp-tabs').onclick = (e) => {
      const t = e.target.closest('[data-tab]')?.dataset.tab;
      if (t && t !== this.tab) {
        this.tab = t;
        this.renderRoot();
      }
    };
    s.querySelector('[data-a=manage]')?.addEventListener('click', () => this.phone.leaveThen(() => this.game.friends.open()));
    const body = s.querySelector('.pp-body');
    if (this.tab === 'friends') {
      const fs = await this.api.friends();
      if (this.screen !== s) return;
      body.innerHTML = `<button class="dm-row official" data-app="official"><span class="dm-av">🎀</span><span class="dm-mid"><b>공식 갸루 <small>📌</small></b><small>공식 계정 방·스토리</small></span></button>
        ${fs?.length ? fs.map((f) => `<div class="dm-row"><span class="dm-av">${esc(f.emoji || '🙂')}</span><span class="dm-mid"><b>${esc(f.nick)}</b><small>💞 단짝</small></span>
          <span class="pp-acts">${on('dm') ? `<button data-dm="${esc(f.uid)}" title="DM">💬</button>` : ''}<button data-visit="${esc(f.uid)}" data-nick="${esc(f.nick)}" title="놀러 가기">🏠</button></span></div>`).join('')
          : '<div class="gp-empty">아직 단짝이 없어요<br/><small>이웃 방에 놀러 가서 💗 친구 신청을 해 봐요 (서로 수락하면 단짝)</small></div>'}`;
      body.onclick = (e) => {
        const d = e.target.closest('[data-dm]')?.dataset.dm;
        if (d) return this.phone.dmWith(d);
        const v = e.target.closest('[data-visit]');
        if (v) return this.visit(v.dataset.visit, v.dataset.nick);
      };
      return;
    }
    const [gs, inv] = await Promise.all([this.api.groupsMine(), this.api.groupInvitesMine()]);
    if (this.screen !== s) return;
    if (gs?.error) return (body.innerHTML = `<div class="gp-empty">${esc(errText(gs.error))}</div>`);
    body.innerHTML = `${Array.isArray(inv) && inv.length ? `<button class="pp-banner" data-app="noti">💌 받은 모임 초대 ${inv.length}개</button>` : ''}
      <button class="gp-wide main" data-a="create">＋ 새 모임 만들기</button>
      ${gs.length ? gs.map((g) => `<button class="dm-row" data-g="${esc(g.id)}"><span class="dm-av grp" style="--gc:${esc(g.color)}">${esc(g.emoji)}</span>
        <span class="dm-mid"><b>${esc(g.name)} ${g.role === 'owner' ? '<small>👑</small>' : ''}</b><small>${g.member_count}/${GROUP_MAX}명${g.pending_requests ? ` · 참여 요청 ${g.pending_requests}` : ''}</small></span><span class="dm-right">›</span></button>`).join('')
        : '<div class="gp-empty">아직 들어간 모임이 없어요<br/><small>친한 친구들과 모임을 만들면 단체방이 자동으로 생겨요 🎀</small></div>'}
      <p class="gp-note">💡 모임은 최대 ${GROUP_MAX}명. 모임을 나가도 다른 멤버에게 알림이 가지 않아요.</p>`;
    body.onclick = (e) => {
      if (e.target.closest('[data-a=create]')) return this.phone.push('people', { create: true });
      const g = e.target.closest('[data-g]')?.dataset.g;
      if (g) this.phone.push('people', { group: g });
    };
    this.offChange = this.api.on('change', () => this.screen === s && this.tab === 'groups' && this.phone.cur.app === 'people' && !this.phone.cur.arg?.group && this.renderRoot());
  }

  visit(uid, nick) {
    if (this.api.kind === 'mock' && uid.startsWith('m-')) return this.toast(`🧪 (가짜 데이터) ${nick}의 룸 — 서버가 연결되면 진짜로 놀러 가요`);
    this.phone.leaveThen(() => this.game.visitRoom(uid, nick));
  }

  // ───────── 새 모임 ─────────
  renderCreate(edit) {
    const s = this.screen;
    const st = { name: edit?.name || '', emoji: edit?.emoji || EMOJIS[0], color: edit?.color || COLORS[0] };
    s.innerHTML = `${head(edit ? '✏️ 모임 바꾸기' : '🎀 새 모임 만들기')}<div class="pp-form">
      <div class="pp-preview"><span class="dm-av grp big"></span><b></b></div>
      <label class="gp-sec">모임 이름 <small>12자</small></label>
      <input class="gp-input" maxlength="12" placeholder="예: 과제지옥탈출단" value="${esc(st.name)}" />
      <div class="gp-sec">대표 이모지</div>
      <div class="pp-pick emo">${EMOJIS.map((e) => `<button data-e="${e}">${e}</button>`).join('')}</div>
      <div class="gp-sec">색</div>
      <div class="pp-pick col">${COLORS.map((c) => `<button data-c="${c}" style="background:${c}"></button>`).join('')}</div>
      ${edit ? '' : '<p class="gp-note">🫶 모임에서는 기록을 안 올려도 괜찮아요. 아무 표시도 남지 않아요.<br/>만들면 💬 모임 단체방이 자동으로 생겨요.</p>'}
      <button class="gp-wide main" data-a="ok">${edit ? '저장' : '만들기'}</button></div>`;
    const input = s.querySelector('input');
    const paint = () => {
      const av = s.querySelector('.pp-preview .dm-av');
      av.textContent = st.emoji;
      av.style.setProperty('--gc', st.color);
      s.querySelector('.pp-preview b').textContent = st.name || '모임 이름';
      s.querySelectorAll('[data-e]').forEach((b) => b.classList.toggle('on', b.dataset.e === st.emoji));
      s.querySelectorAll('[data-c]').forEach((b) => b.classList.toggle('on', b.dataset.c === st.color));
    };
    paint();
    input.oninput = () => {
      st.name = input.value;
      paint();
    };
    s.querySelector('.pp-form').onclick = async (e) => {
      const em = e.target.closest('[data-e]')?.dataset.e;
      const c = e.target.closest('[data-c]')?.dataset.c;
      if (em) st.emoji = em;
      if (c) st.color = c;
      if (em || c) return paint();
      if (!e.target.closest('[data-a=ok]')) return;
      const name = st.name.trim();
      if (name.length < 2) return this.toast('모임 이름을 2자 이상 써 주세요');
      const btn = e.target.closest('[data-a=ok]');
      btn.disabled = true;
      const r = edit ? await this.api.groupUpdate(edit.id, { name, emoji: st.emoji, color: st.color }) : await this.api.groupCreate(name, st.emoji, st.color);
      btn.disabled = false;
      if (r?.error) return this.toast(errText(r.error));
      if (edit) {
        this.toast('바꿨어요 💗');
        return this.phone.back();
      }
      this.toast(`🎀 ${name} 모임을 만들었어요!`);
      this.phone.stack.pop();
      this.phone.push('people', { group: r.id });
    };
  }

  // ───────── 모임 정보 ─────────
  async renderGroup(gid) {
    const s = this.screen;
    s.innerHTML = `${head('🎀 모임')}<div class="gp-empty">불러오는 중…</div>`;
    const [gs, ms] = await Promise.all([this.api.groupsMine(), this.api.groupMembers(gid)]);
    if (this.screen !== s) return;
    const g = Array.isArray(gs) && gs.find((x) => x.id === gid);
    if (!g || ms?.error) {
      s.innerHTML = `${head('🎀 모임')}<div class="gp-empty">${esc(ms?.error ? errText(ms.error) : '모임을 찾을 수 없어요')}</div>`;
      return;
    }
    const owner = g.role === 'owner';
    s.innerHTML = `${head(`${esc(g.emoji)} ${esc(g.name)}`, { right: owner ? '<button class="gp-ib" data-a="edit" title="바꾸기">✏️</button>' : '' })}
      <div class="pp-group">
        <div class="pp-hero" style="--gc:${esc(g.color)}"><span class="dm-av grp big" style="--gc:${esc(g.color)}">${esc(g.emoji)}</span><b>${esc(g.name)}</b><small>${ms.length}/${GROUP_MAX}명</small></div>
        <div class="gp-row-btns">${on('dm') ? '<button class="main" data-a="chat">💬 단체방</button>' : ''}<button data-a="invite" ${ms.length >= GROUP_MAX ? 'disabled' : ''}>💌 단짝 초대</button>
          ${on('kakaoInvite') && owner ? '<button data-a="link">🔗 카톡 초대</button>' : ''}</div>
        <div class="gp-sec">👥 멤버</div>
        <div class="pp-members">${ms.map((m) => `<button class="dm-row" data-m="${esc(m.uid)}"><span class="dm-av">${esc(m.emoji || '🙂')}</span>
          <span class="dm-mid"><b>${esc(m.nick)}${m.me ? ' <small>(나)</small>' : ''} ${m.role === 'owner' ? '👑' : ''}</b><small>${m.is_friend ? '💞 단짝' : '🎀 모임 멤버'}</small></span></button>`).join('')}</div>
        <button class="gp-wide soft danger" data-a="leave">🚪 모임 나가기</button>
        <p class="gp-note">모임을 나가면 단체방에서도 나가요. 다른 멤버에게 알림은 가지 않아요.</p></div>`;
    s.querySelector('.pp-group').onclick = async (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      const mu = e.target.closest('[data-m]')?.dataset.m;
      if (a === 'chat') {
        this.phone.stack = [{ app: 'dm', arg: {} }];
        return this.phone.go('dm', { thread: g.thread_id });
      }
      if (a === 'invite') return this.phone.push('people', { invite: gid });
      if (a === 'link') return this.linkInvite(gid);
      if (a === 'leave') return this.leave(g);
      if (mu) return this.memberMenu(g, ms.find((m) => m.uid === mu));
    };
    s.querySelector('[data-a=edit]')?.addEventListener('click', () => this.phone.push('people', { edit: g }));
  }

  memberMenu(g, m) {
    if (!m || m.me) return;
    const items = [];
    if (on('dm')) items.push({ label: '💬 1:1 DM', fn: () => this.phone.dmWith(m.uid) });
    items.push({ label: '🏠 방 놀러 가기', fn: () => this.visit(m.uid, m.nick) });
    if (g.role === 'owner') {
      items.push({ label: '👑 방장 넘기기', fn: () => this.transfer(g, m) });
      items.push({ label: '🚪 내보내기', cls: 'danger', fn: () => this.kick(g, m) });
    }
    sheet(this.host, { title: m.nick, items });
  }
  async transfer(g, m) {
    const v = await ask(this.host, { title: `${m.nick}님에게 방장을 넘길까요?`, buttons: [['no', '취소'], ['yes', '넘기기', 'main']] });
    if (v !== 'yes') return;
    const r = await this.api.groupTransfer(g.id, m.uid);
    if (r?.error) return this.toast(errText(r.error));
    this.toast('👑 방장을 넘겼어요');
    this.renderGroup(g.id);
  }
  async kick(g, m) {
    const v = await ask(this.host, { title: `${m.nick}님을 내보낼까요?`, body: '단체방에서도 나가요.', buttons: [['no', '취소'], ['yes', '내보내기', 'danger']] });
    if (v !== 'yes') return;
    const r = await this.api.groupKick(g.id, m.uid);
    if (r?.error) return this.toast(errText(r.error));
    this.renderGroup(g.id);
  }
  async leave(g) {
    const v = await ask(this.host, { title: `${g.name}에서 나갈까요?`, body: `단체방에서도 나가요. 다른 멤버에게 알림은 가지 않아요.${g.role === 'owner' ? '<br/><small>👑 방장은 가장 먼저 들어온 멤버에게 넘어가요.</small>' : ''}`, buttons: [['no', '취소'], ['yes', '나가기', 'danger']] });
    if (v !== 'yes') return;
    const r = await this.api.groupLeave(g.id);
    if (r?.error) return this.toast(errText(r.error));
    this.toast('🚪 모임에서 나왔어요');
    this.phone.back();
  }
  async linkInvite(gid) {
    const r = await this.api.groupLinkCreate(gid);
    if (r?.error) return this.toast(errText(r.error));
    const v = await ask(this.host, {
      title: '🔗 카톡 초대 링크',
      body: `<div class="pp-code">${esc(r.code)}</div><small>7일 동안 쓸 수 있어요 · 받은 사람이 참여 요청하면 👑 방장이 수락해요<br/>들어오기 전엔 멤버 닉네임·기록이 보이지 않아요</small>`,
      buttons: [['no', '닫기'], ['share', '💌 보내기', 'main']],
    });
    if (v !== 'share') return;
    const text = '갸루 빌리지 모임에 초대할게 🎀';
    if (navigator.share) navigator.share({ title: '갸루 빌리지', text, url: r.url }).catch(() => {});
    else navigator.clipboard?.writeText(r.url).then(() => this.toast('링크를 복사했어요'));
  }

  // ───────── 단짝 초대 ─────────
  async renderInvite(gid) {
    const s = this.screen;
    s.innerHTML = `${head('💌 단짝 초대')}<div class="gp-empty">불러오는 중…</div>`;
    const [fs, ms] = await Promise.all([this.api.friends(), this.api.groupMembers(gid)]);
    if (this.screen !== s) return;
    const inGroup = new Set(Array.isArray(ms) ? ms.map((m) => m.uid) : []);
    const list = (fs || []).filter((f) => !inGroup.has(f.uid));
    const room = GROUP_MAX - inGroup.size;
    s.innerHTML = `${head('💌 단짝 초대')}<div class="pp-form">
      <p class="gp-note">💞 단짝만 바로 초대할 수 있어요 · 남은 자리 ${room}명 · 초대받은 사람이 수락하면 들어와요</p>
      <div class="pp-checks">${list.length ? list.map((f) => `<label class="dm-row"><span class="dm-av">${esc(f.emoji || '🙂')}</span><span class="dm-mid"><b>${esc(f.nick)}</b></span><input type="checkbox" value="${esc(f.uid)}" /></label>`).join('')
        : '<div class="gp-empty">초대할 수 있는 단짝이 없어요</div>'}</div>
      <button class="gp-wide main" data-a="send" ${list.length ? '' : 'disabled'}>초대 보내기</button></div>`;
    s.querySelector('[data-a=send]').onclick = async () => {
      const uids = [...s.querySelectorAll('input:checked')].map((c) => c.value);
      if (!uids.length) return this.toast('초대할 단짝을 골라 주세요');
      if (uids.length > room) return this.toast(errText('group_full'));
      const r = await this.api.groupInvite(gid, uids);
      if (r?.error) return this.toast(errText(r.error));
      this.toast(`💌 ${r.sent}명에게 초대를 보냈어요${r.skipped?.length ? ` (${r.skipped.length}명은 보낼 수 없었어요)` : ''}`);
      this.phone.back();
    };
  }
}

// ───────── 🔔 알림 ─────────
export class NotiApp {
  constructor(phone) {
    this.phone = phone;
    this.game = phone.game;
  }
  get api() {
    return this.phone.api;
  }
  async mount(screen) {
    const s = (this.screen = screen);
    s.innerHTML = `${head('🔔 알림')}<div class="gp-empty">불러오는 중…</div>`;
    const inv = on('groupChat') ? await this.api.groupInvitesMine() : [];
    if (this.screen !== s || this.phone.cur.app !== 'noti') return;
    const fr = this.game.friends?.incoming || [];
    const invites = Array.isArray(inv) ? inv : [];
    s.innerHTML = `${head('🔔 알림')}<div class="noti">
      ${fr.length ? `<button class="pp-banner" data-a="friends">💗 단짝 신청 ${fr.length}개 — 눌러서 보기</button>` : ''}
      ${invites.length ? `<div class="gp-sec">💌 모임 초대</div>${invites.map((i) => `<div class="dm-row"><span class="dm-av grp" style="--gc:${esc(i.group.color || '#ff7fbf')}">${esc(i.group.emoji)}</span>
        <span class="dm-mid"><b>${esc(i.group.name)}</b><small>${esc(i.from_nick)}님이 초대했어요 · ${i.group.member_count}명 · ${shortTime(i.at)}</small></span>
        <span class="pp-acts"><button class="main" data-ok="${esc(i.id)}">수락</button><button data-no="${esc(i.id)}">거절</button></span></div>`).join('')}` : ''}
      ${!fr.length && !invites.length ? '<div class="gp-empty">새 알림이 없어요 🔕</div>' : ''}
      <p class="gp-note">💗 예쁘다 · 📒 방명록 · 📢 공지 알림도 곧 여기로 모여요</p></div>`;
    s.querySelector('.noti').onclick = async (e) => {
      if (e.target.closest('[data-a=friends]')) return this.phone.leaveThen(() => this.game.friends.open());
      const ok = e.target.closest('[data-ok]')?.dataset.ok;
      const no = e.target.closest('[data-no]')?.dataset.no;
      if (!ok && !no) return;
      const r = await this.api.groupInviteRespond(ok || no, !!ok);
      if (r?.error) return this.game.toast(errText(r.error));
      this.game.toast(ok ? '🎀 모임에 들어갔어요! 단체방이 열렸어요' : '초대를 거절했어요 (상대에게 알림은 가지 않아요)');
      this.phone.refreshBadges();
      this.mount(s);
    };
  }
}
