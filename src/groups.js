// 👭 친구·모임 + 🔔 알림 (기획 11번 2·3장 · 19번 1장) — 📱 갸루 폰 안 앱
// 친구 목록(💬 DM · 🏠 놀러 가기) · 모임 목록 · 새 모임(이름 12자·이모지·색) · 모임 정보(멤버·초대·나가기·방장 기능)
// 모임을 만들면 모임 단체방이 자동으로 생김(서버). 카톡 초대 링크는 기능 스위치 kakaoInvite.
import { on, FLAVOR } from './features.js';
import { WEB_URL } from './config.js';
import { errText, GROUP_MAX, previewText } from './dmApi.js';
import { esc, raw, head, sheet, ask, shortTime, emptyCard } from './phoneKit.js';
import { faceImg, badgeImg, groupPhotoUrl, storyArtUrl, storyBgUrl } from './avatarArt.js'; // 🖼️ 친구 얼굴·모임 배지 그림 (이모지 대신) · 50번 모임 표지·오늘의 컷
import { storyFeed } from './homeNet.js';
import { demoStoryFeed } from './dmApi.js';
import { signedUrls } from './photoUpload.js';

// 50번 (제작자 12/22 "모임이 AI 티가 난다"): 모임 화면 = 위 멤버 인형 단체 사진 표지 + '오늘의 컷'(오늘 멤버들이 올린 스토리를 시간 순서로)
const GRP_CSS = `
.pp-cover{position:relative;margin:2px 0 10px;border-radius:16px;overflow:hidden;aspect-ratio:3/2;background:var(--gc,#ff4fa0);box-shadow:0 0 0 2px #1d1418,3px 3px 0 #1d1418}
.pp-cover>img{width:100%;height:100%;object-fit:cover;display:block;opacity:0;transition:opacity .3s}
.pp-cover>img.ok{opacity:1}
.pp-cover .pp-cnt{position:absolute;right:10px;bottom:10px;background:rgba(29,20,24,.85);color:#fff;font-size:12px;font-weight:800;border-radius:999px;padding:3px 10px}
.pp-cover .pp-badge{position:absolute;right:8px;top:8px;width:44px;height:44px}
.pp-cuts-h{display:flex;align-items:baseline;gap:6px;margin:14px 2px 6px}
.pp-cuts-h b{font-size:16px;font-weight:900}
.pp-cuts-h small{opacity:.65;font-size:11px}
.pp-cuts{display:flex;gap:12px;overflow-x:auto;padding:8px 4px 14px;scroll-snap-type:x proximity}
.pp-cut{flex:none;width:112px;border:none;padding:5px 5px 0;background:#fff;border-radius:5px;box-shadow:0 0 0 1.5px #1d1418,2px 3px 0 #1d1418;cursor:pointer;font:inherit;color:#1d1418;text-align:left;transform:rotate(var(--r,0deg));scroll-snap-align:start}
.pp-cut .ph{display:block;aspect-ratio:4/5;border-radius:3px;overflow:hidden;background:#2c1f2e center/cover no-repeat}
.pp-cut .ph img{width:100%;height:100%;object-fit:cover;display:block;opacity:0;transition:opacity .25s}
.pp-cut .ph img.ok{opacity:1}
.pp-cut .tm{display:block;font-size:11px;font-weight:900;color:#ff2e93;padding:4px 2px 0}
.pp-cut .nm{display:block;font-size:12px;font-weight:800;padding:0 2px 6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pp-cut-empty{flex:1;text-align:center;font-size:13px;opacity:.8;padding:14px 8px;border:2px dashed #ffb3d6;border-radius:14px}
.pp-cut-empty button{margin-top:8px;border:none;background:#ff2e93;color:#fff;border-radius:999px;padding:7px 14px;font-weight:800;cursor:pointer;font-family:inherit}
.pp-owner{font-size:10px;font-weight:900;background:#1d1418;color:#fff;border-radius:4px;padding:1px 5px;margin-left:4px;vertical-align:2px}
.pp-group .gp-row-btns img.gi{width:18px;height:18px;vertical-align:-4px;margin-right:4px}
`;
const TILT = [-2, 1.5, -1, 2, -1.6, 1];
const hourLabel = (t) => { const h = new Date(t).getHours(); return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시`; };

const EMOJIS = ['🎀', '🍓', '⭐', '🌸', '🧸', '☕', '🎧', '📚', '💅', '🐰', '🌈', '🔥'];
// 초대 링크 2가지 (주소에서 꺼내 이 기기에 잠깐 보관 → 닉네임 정하기·로그인 뒤에 폰이 카드를 엶)
//   👭 모임: <주소>/?group=<코드>   💌 친구: <주소>/?friend=<코드>
// test 서버 출입 코드(localStorage 'garu-invite')가 있으면 &invite= 를 붙임 — 공개 출시 때는 없어짐
const JOIN_KEY = 'garu-group-join';
const FRIEND_KEY = 'garu-friend-join';
const linkUrl = (param, code) => {
  const inv = localStorage.getItem('garu-invite');
  return `${WEB_URL}?${param}=${encodeURIComponent(code)}${inv ? `&invite=${encodeURIComponent(inv)}` : ''}`;
};
export const inviteUrl = (code) => linkUrl('group', code);
export const friendInviteUrl = (code) => linkUrl('friend', code);
export function takeLinksFromUrl() {
  const u = new URL(location.href);
  let changed = false;
  for (const [param, key] of [['group', JOIN_KEY], ['friend', FRIEND_KEY]]) {
    const c = u.searchParams.get(param);
    if (!c) continue;
    if (/^[A-Za-z0-9]{4,16}$/.test(c)) localStorage.setItem(key, c);
    u.searchParams.delete(param);
    changed = true;
  }
  if (changed) history.replaceState(null, '', u.pathname + (u.search || '') + u.hash);
  // 📲 토스: intoss://gyaru-village?friend=<코드> 로 들어온 경우 (스킴 주소에서 꺼냄)
  if (FLAVOR === 'toss') import('./tossShare.js').then((m) => {
    const c = m.tossEntryParams().get('friend');
    if (c && /^[A-Za-z0-9]{4,16}$/.test(c)) localStorage.setItem(FRIEND_KEY, c);
  }).catch(() => {});
}
// 초대 코드 직접 입력 → 링크로 들어온 것과 똑같이 친구 카드를 띄움
export const setPendingFriend = (code) => localStorage.setItem(FRIEND_KEY, code);
export const pendingJoin = () => localStorage.getItem(JOIN_KEY);
export const clearPendingJoin = () => localStorage.removeItem(JOIN_KEY);
export const pendingFriend = () => localStorage.getItem(FRIEND_KEY);
export const clearPendingFriend = () => localStorage.removeItem(FRIEND_KEY);
const FRIEND_ACCEPT = {
  already_friends: '이미 친구예요 💗',
  self: '내가 만든 초대 링크예요',
  not_found: '⌛ 만료됐거나 없는 초대 링크예요 — 친구에게 새 링크를 받아 주세요',
  unavailable: '지금은 친구가 될 수 없는 상대예요',
  my_list_full: '친구가 꽉 찼어요 (최대 100명)',
  their_list_full: '상대의 친구 목록이 꽉 찼어요 (최대 100명)',
  daily_limit: '오늘은 초대 링크로 친구를 더 맺을 수 없어요 (하루 20번)',
  login: '✏️ 닉네임을 정한 뒤 다시 해 주세요',
};
export const friendAcceptText = (r) => FRIEND_ACCEPT[r] || '잠시 뒤 다시 해 주세요';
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
    if (arg.join) return this.renderJoin(arg.join);
    if (arg.group) return this.renderGroup(arg.group);
    if (arg.tab) this.tab = arg.tab;
    return this.renderRoot();
  }

  async renderRoot() {
    const s = this.screen;
    const fd = this.fData();
    const nIn = fd.incoming.length;
    const tabs = [['friends', `<img class="gp-bi" src="/icons/ui-tab-friends.webp" alt="" draggable="false">친구${nIn ? ` <i class="gp-tab-dot">${nIn}</i>` : ''}`], ...(on('groupChat') ? [['groups', '<img class="gp-bi" src="/icons/ui-tab-groups.webp" alt="" draggable="false">모임']] : [])];
    if (!on('groupChat')) this.tab = 'friends';
    s.innerHTML = `${head('👭 친구·모임')}
      <div class="gp-tabs">${tabs.map(([id, n]) => `<button data-tab="${id}" class="${this.tab === id ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div class="pp-body"><div class="gp-empty">불러오는 중…</div></div>`;
    s.querySelector('.gp-tabs').onclick = (e) => {
      const t = e.target.closest('[data-tab]')?.dataset.tab;
      if (t && t !== this.tab) {
        this.tab = t;
        this.renderRoot();
      }
    };
    const body = s.querySelector('.pp-body');
    // 설정에서 옮겨 온 칸 (기획 47번 4-2 · 1팀): 공개 설정 · 차단 목록 → 설정 창의 그 칸을 바로 열기
    if (this.tab === 'friends') {
      body.insertAdjacentHTML('beforebegin', '<div class="gp-set-links"><button data-set="friends">공개 설정</button><button data-set="block">차단 목록</button></div>');
      s.querySelector('.gp-set-links').onclick = (e) => {
        const id = e.target.closest('[data-set]')?.dataset.set;
        if (id) this.phone.leaveThen(() => this.phone.game.settings.openItem(id));
      };
      return this.renderFriends(body, s);
    }
    const [gs, inv] = await Promise.all([this.api.groupsMine(), this.api.groupInvitesMine()]);
    if (this.screen !== s) return;
    if (gs?.error) return (body.innerHTML = `<div class="gp-empty">${esc(errText(gs.error))}</div>`);
    const invites = Array.isArray(inv) ? inv : [];
    body.innerHTML = `<button class="gp-wide main" data-a="create">＋ 새 모임 만들기</button>
      <div class="gp-sec">💌 받은 모임 초대 ${invites.length}</div>
      ${invites.length ? invites.map((i) => `<div class="dm-row"><span class="dm-av grp" style="--gc:${esc(i.group.color || '#ff7fbf')}">${badgeImg(i.group)}</span>
        <span class="dm-mid"><b>${raw(i.group.name)}</b><small>${esc(i.from_nick)}님이 초대했어요 · ${i.group.member_count}명 · ${shortTime(i.at)}</small></span>
        <span class="pp-acts"><button class="main" data-ok="${esc(i.id)}">수락</button><button data-no="${esc(i.id)}">거절</button></span></div>`).join('')
        : '<div class="gp-empty sm">받은 초대가 없어요</div>'}
      <div class="gp-sec"><img class="gp-bi" src="/icons/ui-tab-groups.webp" alt="" draggable="false">내 모임 ${gs.length}</div>
      ${gs.length ? gs.map((g) => `<button class="dm-row" data-g="${esc(g.id)}"><span class="dm-av grp" style="--gc:${esc(g.color)}">${badgeImg(g)}</span>
        <span class="dm-mid"><b>${raw(g.name)} ${g.role === 'owner' ? '<small>👑</small>' : ''}</b><small>${g.member_count}/${GROUP_MAX}명${g.pending_requests ? ` · 참여 요청 ${g.pending_requests}` : ''}</small></span><span class="dm-right">›</span></button>`).join('')
        : emptyCard({ img: '/ui/group-badge-ribbon.webp', sm: true, title: '아직 들어간 모임이 없어요', sub: '친한 친구들과 모임을 만들면 💬 단체방이 자동으로 생겨요 🎀<br/>친구가 보낸 모임 초대는 위 💌 칸에 와요' })}
      <p class="gp-note">💡 모임은 최대 ${GROUP_MAX}명. 모임을 나가도 다른 멤버에게 알림이 가지 않아요.</p>`;
    body.onclick = async (e) => {
      if (e.target.closest('[data-a=create]')) return this.phone.push('people', { create: true });
      const ok = e.target.closest('[data-ok]')?.dataset.ok;
      const no = e.target.closest('[data-no]')?.dataset.no;
      if (ok || no) {
        const r = await this.api.groupInviteRespond(ok || no, !!ok);
        if (r?.error) return this.toast(errText(r.error));
        this.toast(ok ? '모임에 들어갔어요! 단체방이 열렸어요' : '초대를 거절했어요 (상대에게 알림은 가지 않아요)');
        this.phone.refreshBadges();
        return this.renderRoot();
      }
      const g = e.target.closest('[data-g]')?.dataset.g;
      if (g) this.phone.push('people', { group: g });
    };
    this.offChange = this.api.on('change', () => this.screen === s && this.tab === 'groups' && this.phone.cur.app === 'people' && !this.phone.cur.arg?.group && this.renderRoot());
  }

  // ───────── 👭 친구 (옛 💗 친구 창이 여기로: 목록 · 받은 신청 · 보낸 신청 · 찾기) ─────────
  // 데이터: 서버판 = game.friends(friends.js, 30초마다 새로 받음) · 개발 mock = MockDmApi 친구 신청 흉내
  fData() {
    const F = this.game.friends;
    if (this.api?.kind === 'mock') return { ready: true, ...this.api.friendData() };
    if (!F?.ready) return { ready: false, list: [], incoming: [], outgoing: [] };
    return {
      ready: true,
      list: F.list.map((f) => ({ uid: f.uid, nick: f.nickname, official: !!f.official, emoji: f.official ? '🎀' : null, online: !!F.presence.get(f.uid)?.online })),
      incoming: F.incoming.map((r) => ({ uid: r.from_user, nick: r.nick, message: r.message })),
      outgoing: F.outgoing.map((r) => ({ uid: r.to_user, nick: r.nick })),
    };
  }
  async fAct(kind, x) {
    const F = this.game.friends;
    if (this.api.kind === 'mock') {
      const t = await this.api.friendAct(kind, x);
      if (t) this.toast(t);
    } else if (kind === 'accept' || kind === 'reject') await F.respond({ from_user: x.uid, nick: x.nick }, kind === 'accept');
    else if (kind === 'cancel') await F.cancel({ to_user: x.uid });
    else if (kind === 'find') await F.requestByNick(x);
    else if (kind === 'remove') {
      try {
        await F.call('remove_friend', { target: x.uid });
        this.toast(x.official ? '🙈 공식 갸루를 목록에서 숨겼어요' : '친구를 삭제했어요');
        await F.load();
      } catch (e) {
        this.toast('⚠️ ' + e.message);
      }
    }
    this.phone.refreshBadges();
    if (this.phone.cur.app === 'people' && !this.phone.cur.arg?.group) this.renderRoot();
  }

  async renderFriends(body, s) {
    const fd = this.fData();
    if (!fd.ready) {
      body.innerHTML = `<div class="gp-empty">${this.game.needNick ? '✏️ 닉네임을 정하면 친구를 사귈 수 있어요' : '서버에 연결되면 친구를 볼 수 있어요 💗'}</div>
        ${this.game.needNick ? '<button class="gp-wide main" data-a="nick">✏️ 닉네임 정하기</button>' : ''}`;
      body.querySelector('[data-a=nick]')?.addEventListener('click', () => this.phone.leaveThen(() => this.game.nickUI.open()));
      return;
    }
    // 친구 탭을 열 때마다 새로 받음(10초에 한 번까지) — 예전엔 처음 한 번만이라 상대가 수락해도 '보낸 신청 1 · 친구 0' 그대로였음
    if (this.game.friends?.ready && Date.now() - (this.friendsAt || 0) > 10000) {
      this.friendsAt = Date.now();
      this.game.friends.load().then(() => this.screen === s && this.tab === 'friends' && this.renderRoot());
      this.game.net?.requestPresence?.();
    }
    const sub = this.fsub || 'list';
    const subs = [['list', `친구 ${fd.list.filter((f) => !f.official).length}`], ['in', `받은 신청 ${fd.incoming.length}`], ['out', `보낸 신청 ${fd.outgoing.length}`], ['find', '＋ 찾기']];
    let html = on('friendInvite')
      ? '<div class="fi-box"><button class="gp-wide main fi-share" data-a="fi-share"><img class="gp-bi" src="/icons/ui-invite.webp" alt="" draggable="false">친구 초대하기</button><button class="fi-renew" data-a="fi-renew" title="예전 링크는 막고 새 링크 만들기"><img class="gp-bi" src="/icons/ui-refresh.webp" alt="" draggable="false">새 링크</button><button class="fi-renew" data-a="fi-code" title="링크 대신 코드로 알려 주기"><img class="gp-bi" src="/icons/ui-code.webp" alt="" draggable="false">내 코드</button><small>링크를 받은 친구가 [친구 하기]를 누르면 바로 친구가 돼요</small></div>'
      : '';
    html += `<div class="gp-seg sm">${subs.map(([id, n]) => `<button data-sub="${id}" class="${sub === id ? 'on' : ''}">${n}${id === 'in' && fd.incoming.length ? ' •' : ''}</button>`).join('')}</div>`;
    if (sub === 'list') {
      // 📌 공식 운영자 '갸루'(schema-21)는 맨 위 고정 — 친구 수에는 안 셈
      const sorted = [...fd.list].sort((a, b) => b.official - a.official || b.online - a.online || a.nick.localeCompare(b.nick, 'ko'));
      html += sorted.some((f) => !f.official)
        ? ''
        : emptyCard({ img: '/icons/ui-friends.webp', sm: true, title: '아직 친구가 없어요', sub: on('friendInvite') ? '위 [💌 친구 초대하기]로 링크를 보내거나<br/>닉네임으로 찾아 친구 신청을 해 봐요 💗' : '닉네임으로 찾아 친구 신청을 해 봐요 💗<br/>방에 놀러 가서 프로필 카드로 신청해도 돼요', btns: [{ a: 'f-find', label: '🔎 닉네임으로 찾기' }] });
      html += sorted.length
        ? sorted.map((f) => f.official ? `<div class="dm-row official"><span class="dm-av" data-prof="${esc(f.uid)}" data-nick="${esc(f.nick)}" title="프로필">${faceImg(f.uid)}</span><span class="dm-mid" data-prof="${esc(f.uid)}" data-nick="${esc(f.nick)}"><b>${esc(f.nick)} <i class="off-badge">공식</i> <img class="gp-bi" src="/icons/ui-pin.webp" alt="고정" draggable="false"></b><small>개선사항·문의사항은 DM으로 알려 주세요</small></span>
          <span class="pp-acts">${on('dm') ? `<button data-dm="${esc(f.uid)}" title="문의하기"><img class="pp-ic" src="/icons/ui-dm.webp" alt="DM" draggable="false"></button>` : ''}<button data-visit="${esc(f.uid)}" data-nick="${esc(f.nick)}" title="방 구경"><img class="pp-ic" src="/icons/ui-visit.webp" alt="방" draggable="false"></button><button data-more="${esc(f.uid)}" title="더 보기">⋯</button></span></div>` : `<div class="dm-row"><span class="dm-av" data-prof="${esc(f.uid)}" data-nick="${esc(f.nick)}" title="프로필">${faceImg(f.uid)}</span><span class="dm-mid" data-prof="${esc(f.uid)}" data-nick="${esc(f.nick)}"><b>${f.online ? '<i class="pp-on"></i>' : ''}${esc(f.nick)}</b><small>${f.online ? '접속 중' : '친구'}${this.isToss(f.uid) ? ' · 토스 앱' : ''}</small></span>
          <span class="pp-acts">${on('dm') ? (this.isToss(f.uid) ? `<button class="no-dm" data-nodm="1" title="토스 앱이라 DM을 못 받아요"><img class="pp-ic" src="/icons/ui-dm.webp" alt="DM" draggable="false"></button>` : `<button data-dm="${esc(f.uid)}" title="DM"><img class="pp-ic" src="/icons/ui-dm.webp" alt="DM" draggable="false"></button>`) : ''}<button data-visit="${esc(f.uid)}" data-nick="${esc(f.nick)}" title="놀러 가기"><img class="pp-ic" src="/icons/ui-visit.webp" alt="방" draggable="false"></button><button data-more="${esc(f.uid)}" title="더 보기">⋯</button></span></div>`).join('')
        : '';
      html += '<div class="off-show-slot"></div>';
    } else if (sub === 'in') {
      html += fd.incoming.length
        ? fd.incoming.map((r) => `<div class="dm-row"><span class="dm-av">🙂</span><span class="dm-mid"><b>${esc(r.nick)}</b><small>${r.message ? `"${esc(r.message)}"` : '친구 신청'}</small></span>
          <span class="pp-acts"><button class="main" data-accept="${esc(r.uid)}">수락</button><button data-reject="${esc(r.uid)}">거절</button></span></div>`).join('')
        : '<div class="gp-empty">받은 친구 신청이 없어요</div>';
    } else if (sub === 'out') {
      html += fd.outgoing.length
        ? fd.outgoing.map((r) => `<div class="dm-row"><span class="dm-av">🙂</span><span class="dm-mid"><b>${esc(r.nick)}</b><small>⏳ 신청 중</small></span><span class="pp-acts"><button data-cancel="${esc(r.uid)}">취소</button></span></div>`).join('')
        : '<div class="gp-empty">보낸 친구 신청이 없어요</div>';
    } else {
      html += `<div class="pp-form"><label class="gp-sec">닉네임으로 친구 신청</label>
        <input class="gp-input" maxlength="8" placeholder="친구 닉네임 (정확히)" />
        <button class="gp-wide main" data-a="find">👋 친구 신청 보내기</button>
        ${on('friendInvite') ? '<label class="gp-sec">💌 초대 코드로 친구 하기</label><input class="gp-input fi-code-in" maxlength="16" placeholder="친구에게 받은 초대 코드" autocapitalize="off" /><button class="gp-wide" data-a="fi-use">💗 코드로 친구 하기</button>' : ''}
        <p class="gp-note">닉네임을 정확히 써야 찾을 수 있어요. 상대가 수락하면 친구가 되고 💬 DM·🏠 놀러 가기를 할 수 있어요.<br/>받는 사람이 신청을 막아 두었으면 "지금은 친구 신청을 받을 수 없는 상대예요"만 보여요.</p></div>`;
    }
    body.innerHTML = html;
    if (sub === 'list' && !fd.list.some((f) => f.official)) this.offerOfficialShow(body.querySelector('.off-show-slot'));
    if (sub === 'list') this.loadPlatforms(fd.list.filter((f) => !f.official).map((f) => f.uid), s);
    const find = async () => {
      const v = body.querySelector('.gp-input')?.value.trim();
      if (!v) return this.toast('닉네임을 써 주세요');
      await this.fAct('find', v);
    };
    body.querySelector('.fi-code-in')?.addEventListener('keydown', (e) => e.key === 'Enter' && !e.isComposing && this.useInviteCode(e.target.value));
    body.querySelector('.gp-input')?.addEventListener('keydown', (e) => e.key === 'Enter' && !e.isComposing && find());
    body.onclick = (e) => {
      const pf = e.target.closest('[data-prof]'); // 👤 프사·이름 → 프로필 카드
      if (pf) return this.phone.openProfile(pf.dataset.prof, pf.dataset.nick);
      const t = e.target.closest('button');
      if (!t) return;
      const d = t.dataset;
      const who = (list, uid) => list.find((x) => x.uid === uid);
      if (d.sub) {
        this.fsub = d.sub;
        return this.renderRoot();
      }
      if (d.nodm) return this.toast(errText('no_dm_app'));
      if (d.a === 'f-find') {
        this.fsub = 'find';
        return this.renderRoot();
      }
      if (d.a === 'find') return find();
      if (d.a === 'off-show') return this.showOfficial();
      if (d.a === 'fi-share') return this.shareInvite(false);
      if (d.a === 'fi-renew') return this.shareInvite(true);
      if (d.a === 'fi-code') return this.showInviteCode();
      if (d.a === 'fi-use') return this.useInviteCode(body.querySelector('.fi-code-in')?.value);
      if (d.dm) return this.phone.dmWith(d.dm);
      if (d.visit) return this.visit(d.visit, d.nick);
      if (d.more) return this.friendMenu(who(fd.list, d.more));
      if (d.accept) return this.fAct('accept', who(fd.incoming, d.accept));
      if (d.reject) return this.fAct('reject', who(fd.incoming, d.reject));
      if (d.cancel) return this.fAct('cancel', who(fd.outgoing, d.cancel));
    };
  }

  // 💌 친구 초대 링크 공유 (schema-20 friend_invite_code) — navigator.share(폰에선 카톡도), 안 되면 복사
  async shareInvite(renew) {
    if (renew) {
      const v = await ask(this.host, { title: '새 초대 링크를 만들까요?', body: '지금까지 보낸 링크는 더 이상 쓸 수 없어요.', buttons: [['no', '취소'], ['yes', '🔄 새로 만들기', 'main']] });
      if (v !== 'yes') return;
    }
    const r = await this.api.friendInviteCode(renew);
    if (!r || r.error) return this.toast(errText(r?.error));
    const text = `${r.nick || this.game.state?.name || '친구'}이(가) 갸루 빌리지에 초대했어 💖 같이 방 꾸미자!`;
    if (renew) this.toast('🔄 새 초대 링크를 만들었어요');
    // 📲 토스 판: 토스 안에서 열리는 링크 + 토스 공유 창 (웹 주소는 앱인토스 정책상 못 씀)
    if (FLAVOR === 'toss') {
      try {
        const m = await import('./tossShare.js');
        const link = await m.tossFriendLink(r.code);
        await m.tossShareText(`${text}\n${link}\n(초대 코드: ${r.code})`);
      } catch {
        this.showInviteCode(r.code);
      }
      return;
    }
    const url = friendInviteUrl(r.code);
    if (navigator.share) {
      try {
        await navigator.share({ title: '갸루 빌리지', text, url });
        return;
      } catch (e) {
        if (e?.name === 'AbortError') return; // 공유 창을 그냥 닫음
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      this.toast('🔗 링크를 복사했어요 — 친구에게 붙여 넣어 보내요');
    } catch {
      ask(this.host, { title: '💌 초대 링크', body: `<input class="gp-input fi-url" readonly value="${esc(url)}" onclick="this.select()" /><small>꾹 눌러 복사해서 보내 주세요</small>` });
    }
  }

  // 🔢 내 초대 코드 보여 주기 (링크 공유가 안 될 때 · 코드로 알려 주고 싶을 때)
  async showInviteCode(code) {
    if (!code) {
      const r = await this.api.friendInviteCode(false);
      if (!r || r.error) return this.toast(errText(r?.error));
      code = r.code;
    }
    const v = await ask(this.host, {
      title: '🔢 내 초대 코드',
      body: `<input class="gp-input fi-url" readonly value="${esc(code)}" onclick="this.select()" /><small>친구가 [👭 친구 → ＋ 찾기 → 초대 코드로 친구 하기]에 이 코드를 넣으면 바로 친구가 돼요</small>`,
      buttons: [['close', '닫기'], ['copy', '📋 복사', 'main']],
    });
    if (v !== 'copy') return;
    try {
      await navigator.clipboard.writeText(code);
      this.toast('📋 초대 코드를 복사했어요');
    } catch {
      this.toast('코드를 꾹 눌러 복사해 주세요');
    }
  }
  async useInviteCode(raw) {
    const code = String(raw || '').trim();
    if (!/^[A-Za-z0-9]{4,16}$/.test(code)) return this.toast('초대 코드를 정확히 써 주세요');
    setPendingFriend(code);
    this.phone.leaveThen(() => this.phone.friendLinkCard(code));
  }

  // 공식 갸루를 숨겼으면 목록 아래에 [다시 보기] (내가 공식 계정이면 안 보임)
  async offerOfficialShow(slot) {
    if (!slot || !this.api.officialAccount) return;
    const off = await this.api.officialAccount();
    if (!off?.uid || off.uid === this.api.me || !slot.isConnected) return;
    slot.innerHTML = '<button class="dm-hidden-toggle" data-a="off-show">🎀 공식 갸루 다시 보기</button>';
  }
  async showOfficial() {
    const r = await this.api.officialShow();
    if (r?.error) return this.toast(errText(r.error));
    this.toast('🎀 공식 갸루가 친구 목록 맨 위에 다시 보여요');
    this.renderRoot();
  }

  // 📵 친구·모임 사람들의 판 (schema-28) — 토스 판이면 DM·모임 초대를 막음. 바뀌면 화면 다시 그림
  isToss(uid) {
    return on('tossNoDm') && this.plat?.[uid] === 'toss';
  }
  async loadPlatforms(uids, s) {
    if (!uids.length || !this.api.platformsOf) return;
    const r = await this.api.platformsOf(uids);
    const before = JSON.stringify(this.plat || {});
    this.plat = { ...(this.plat || {}), ...(r || {}) };
    if (JSON.stringify(this.plat) !== before && this.screen === s && this.phone.cur.app === 'people') this.renderRoot();
  }

  friendMenu(f) {
    if (!f) return;
    if (f.official) {
      // 공식 계정: 끊기·차단·신고 대신 '숨기기' (서버 remove_friend → official_hidden)
      return sheet(this.host, {
        title: `${f.nick} · 공식`,
        items: [{ label: '🙈 친구 목록에서 숨기기', fn: async () => {
          const v = await ask(this.host, { title: '공식 갸루를 숨길까요?', body: '친구 목록에서만 안 보여요. 문의는 언제든 할 수 있고, 목록 아래 [공식 갸루 다시 보기]로 되돌릴 수 있어요.', buttons: [['no', '취소'], ['yes', '숨기기', 'main']] });
          if (v === 'yes') this.fAct('remove', f);
        } }],
      });
    }
    const S = this.game.social;
    const mock = this.api.kind === 'mock';
    sheet(this.host, {
      title: f.nick,
      items: [
        { label: '💔 친구 삭제 (상대에게 알림 없음)', fn: async () => {
          const v = await ask(this.host, { title: `${f.nick}님을 친구에서 삭제할까요?`, body: '지난 DM은 읽기만 할 수 있어요. 상대에게 알림은 가지 않아요.', buttons: [['no', '취소'], ['yes', '삭제', 'danger']] });
          if (v === 'yes') this.fAct('remove', f);
        } },
        { label: '🚫 차단하기', cls: 'danger', fn: async () => {
          if (mock) await this.api.block(f.uid);
          else await S.block({ uid: f.uid, nick: f.nick });
          if (!mock) await this.game.friends.load();
          this.renderRoot();
        } },
        { label: '🚨 신고하기', cls: 'danger', fn: () => (mock ? this.toast('🧪 (가짜 데이터) 신고 창은 서버판에서 열려요') : this.phone.leaveThen(() => S.reportForm({ uid: f.uid, nick: f.nick }))) },
      ],
    });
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
      <div class="gp-sec">대표 스티커</div>
      <div class="pp-pick emo">${EMOJIS.map((e) => `<button data-e="${e}" aria-label="${e}">${badgeImg({ emoji: e, color: st.color })}</button>`).join('')}</div>
      <div class="gp-sec">색</div>
      <div class="pp-pick col">${COLORS.map((c) => `<button data-c="${c}" style="background:${c}"></button>`).join('')}</div>
      ${edit ? '' : '<p class="gp-note">🫶 모임에서는 기록을 안 올려도 괜찮아요. 아무 표시도 남지 않아요.<br/>만들면 💬 모임 단체방이 자동으로 생겨요.</p>'}
      <button class="gp-wide main" data-a="ok">${edit ? '저장' : '만들기'}</button></div>`;
    const input = s.querySelector('input');
    const paint = () => {
      const av = s.querySelector('.pp-preview .dm-av');
      // 🖼️ 목록·단체방과 같은 스티커 그림 (저장값은 이모지 그대로). 이모지·색이 바뀔 때만 다시 그림(이름 칠 때 깜빡임 없게)
      const k = st.emoji + st.color;
      if (av.dataset.k !== k) (av.dataset.k = k), (av.innerHTML = badgeImg(st));
      av.style.setProperty('--gc', st.color);
      av.parentElement.style.setProperty('--gc', st.color); // 색 칩 → 미리보기 배경 (모임 화면 위 배경과 같은 색)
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
    const reqs = g?.role === 'owner' ? await this.api.groupRequests(gid) : [];
    if (this.screen !== s) return;
    const requests = Array.isArray(reqs) ? reqs : [];
    if (!g || ms?.error) {
      s.innerHTML = `${head('🎀 모임')}<div class="gp-empty">${esc(ms?.error ? errText(ms.error) : '모임을 찾을 수 없어요')}</div>`;
      return;
    }
    const owner = g.role === 'owner';
    if (!document.getElementById('pp-grp-css')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'pp-grp-css', textContent: GRP_CSS }));
    s.innerHTML = `${head(`${raw(g.name)}`, { right: owner ? '<button class="gp-ib" data-a="edit" title="바꾸기">✏️</button>' : '' })}
      <div class="pp-group">
        <div class="pp-cover" style="--gc:${esc(g.color)}"><img alt="${esc(g.name)} 단체 사진"><span class="pp-badge">${badgeImg(g)}</span><span class="pp-cnt">${ms.length}/${GROUP_MAX}명</span></div>
        <div class="gp-row-btns">${on('dm') ? `<button class="main" data-a="chat"><img class="gi" src="/icons/ui-dm.webp" alt="" draggable="false">단체방</button>` : ''}<button data-a="invite" ${ms.length >= GROUP_MAX ? 'disabled' : ''}><img class="gi" src="/icons/ui-invite.webp" alt="" draggable="false">친구 초대</button>
          ${on('kakaoInvite') && owner ? '<button data-a="link">카톡 초대</button>' : ''}</div>
        <div class="pp-cuts-h"><b>오늘의 컷</b><small>멤버들이 오늘 올린 스토리 · 시간 순서</small></div>
        <div class="pp-cuts"><div class="pp-cut-empty">불러오는 중…</div></div>
        ${owner && requests.length ? `<div class="gp-sec">참여 요청 ${requests.length}</div>${requests.map((r) => `<div class="dm-row"><span class="dm-av">${faceImg(r.uid)}</span><span class="dm-mid"><b>${esc(r.nick)}</b><small>초대 링크로 요청 · ${shortTime(r.at)}</small></span>
          <span class="pp-acts"><button class="main" data-rq-ok="${esc(r.uid)}">수락</button><button data-rq-no="${esc(r.uid)}">거절</button></span></div>`).join('')}` : ''}
        <div class="gp-sec">멤버</div>
        <div class="pp-members">${ms.map((m) => `<button class="dm-row" data-m="${esc(m.uid)}"><span class="dm-av">${faceImg(m.uid)}</span>
          <span class="dm-mid"><b>${esc(m.nick)}${m.me ? ' <small>(나)</small>' : ''}${m.role === 'owner' ? '<i class="pp-owner">방장</i>' : ''}</b><small>${m.is_friend ? '친구' : '모임 멤버'}</small></span></button>`).join('')}</div>
        <button class="gp-wide soft danger" data-a="leave">모임 나가기</button>
        ${owner ? '<button class="gp-wide soft danger" data-a="delete">모임 없애기</button>' : ''}
        <p class="gp-note">모임을 나가면 단체방에서도 나가요. 다른 멤버에게 알림은 가지 않아요.</p></div>`;
    // 표지: 멤버 인형 단체 사진 (그리는 동안은 모임 색 칸)
    groupPhotoUrl(g, ms).then((u) => {
      const im = s.querySelector('.pp-cover img');
      if (!u || !im || this.screen !== s) return;
      im.onload = () => im.classList.add('ok');
      im.src = u;
    });
    this.paintCuts(s, g, ms);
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
      if (a === 'delete') return this.remove(g);
      const ok = e.target.closest('[data-rq-ok]')?.dataset.rqOk;
      const no = e.target.closest('[data-rq-no]')?.dataset.rqNo;
      if (ok || no) {
        const r = await this.api.groupRequestRespond(gid, ok || no, !!ok);
        if (r?.error) return this.toast(errText(r.error));
        this.toast(ok ? '🎀 새 멤버가 들어왔어요' : '요청을 거절했어요 (상대에게 알림은 가지 않아요)');
        this.phone.refreshBadges();
        return this.renderGroup(gid);
      }
      const cut = e.target.closest('[data-cut]')?.dataset.cut;
      if (cut) return this.openCut(cut);
      if (e.target.closest('[data-a=newcut]')) return this.phone.leaveThen ? this.phone.leaveThen(() => this.game.openStory?.('mood')) : this.game.openStory?.('mood');
      if (mu) return this.memberMenu(g, ms.find((m) => m.uid === mu));
    };
    s.querySelector('[data-a=edit]')?.addEventListener('click', () => this.phone.push('people', { edit: g }));
  }

  // 오늘의 컷: 스토리 피드에서 이 모임 멤버(나 포함)가 오늘 올린 것만, 이른 시각부터
  async paintCuts(s, g, ms) {
    const api = this.api;
    const box = s.querySelector('.pp-cuts');
    let feed = [];
    try {
      feed = api?.demo ? demoStoryFeed(api.me) : api?.kind === 'mock' ? [] : await storyFeed();
    } catch {}
    if (this.screen !== s || !box) return;
    const uids = new Set(ms.map((m) => (m.me ? api.me : m.uid)));
    const today = new Date().toDateString();
    const cuts = (Array.isArray(feed) ? feed : []).filter((x) => uids.has(x.owner) && new Date(x.hour).toDateString() === today).sort((a, b) => new Date(a.hour) - new Date(b.hour));
    this.cuts = cuts;
    if (!cuts.length) {
      box.innerHTML = '<div class="pp-cut-empty">오늘은 아직 컷이 없어요<br/><button data-a="newcut">첫 컷 올리기</button></div>';
      return;
    }
    const nick = (x) => (x.owner === api.me ? '나' : ms.find((m) => m.uid === x.owner)?.nick || x.nick || '멤버');
    box.innerHTML = cuts.map((x, i) => `<button class="pp-cut" data-cut="${esc(x.id)}" style="--r:${TILT[i % TILT.length]}deg"><span class="ph"${storyBgUrl(x) ? ` style="background-image:url(${storyBgUrl(x)})"` : ''}><img alt=""></span><span class="tm">${hourLabel(x.hour)}</span><span class="nm">${esc(nick(x))}${x.text ? ' · ' + esc(x.text) : ''}</span></button>`).join('');
    // 지금 시각 쪽(맨 오른쪽)이 보이게
    box.scrollLeft = box.scrollWidth;
    box.querySelectorAll('.pp-cut').forEach((b, i) => {
      const x = cuts[i];
      (x.path ? signedUrls('stories', [x.path]).then((m) => m.get(x.path)) : storyArtUrl(x.owner === api.me ? 'me' : x.owner, x)).then((u) => {
        const im = b.querySelector('img');
        if (!u || !im?.isConnected) return;
        im.onload = () => im.classList.add('ok');
        im.src = u;
      }).catch(() => {});
    });
  }
  // 컷 누르기 → 1팀 스토리 보기 창 (그 사람 오늘 스토리 묶음, 누른 컷부터)
  openCut(id) {
    const x = this.cuts?.find((c) => c.id === id);
    const ui = this.game.home?.stories;
    if (!x || !ui?.view) return;
    const mine = x.owner === this.api.me;
    const list = this.cuts.filter((c) => c.owner === x.owner);
    ui.people = [{ uid: x.owner, nick: x.nick, mine, list }];
    ui.view(0, list.indexOf(x));
  }

  memberMenu(g, m) {
    if (!m || m.me) return;
    const items = [{ label: '👤 프로필 보기', fn: () => this.phone.openProfile(m.uid, m.nick) }];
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
  async remove(g) {
    const v = await ask(this.host, { title: `${g.name} 모임을 없앨까요?`, body: '모든 멤버가 모임에서 나가고, 💬 단체방은 읽기만 할 수 있게 닫혀요.<br/><small>되돌릴 수 없어요.</small>', buttons: [['no', '취소'], ['yes', '🗑️ 없애기', 'danger']] });
    if (v !== 'yes') return;
    const r = await this.api.groupDelete(g.id);
    if (r?.error) return this.toast(errText(r.error));
    this.toast('🗑️ 모임을 없앴어요');
    this.phone.back();
  }

  // ───────── 초대 링크로 들어온 사람: 미리보기 → 참여 요청 (방장이 수락) ─────────
  async renderJoin(code) {
    const s = this.screen;
    s.innerHTML = `${head('💌 모임 초대')}<div class="gp-empty">불러오는 중…</div>`;
    const p = await this.api.groupLinkPreview(code);
    if (this.screen !== s) return;
    if (!p || p.error) {
      clearPendingJoin();
      s.innerHTML = `${head('💌 모임 초대')}<div class="gp-empty">${p?.error === 'not_found' ? '⌛ 만료됐거나 없는 초대 링크예요<br/><small>초대한 친구에게 새 링크를 받아 주세요</small>' : esc(errText(p?.error))}</div>`;
      return;
    }
    s.innerHTML = `${head('💌 모임 초대')}<div class="pp-group">
      <div class="pp-hero"><span class="dm-av grp big">${badgeImg(p)}</span><b>${esc(p.name)}</b><small>${p.member_count}명</small></div>
      <p class="gp-note" style="text-align:center">🔒 들어가기 전에는 멤버 닉네임·기록이 보이지 않아요.<br/>참여를 요청하면 👑 방장이 수락해야 들어가요.</p>
      <button class="gp-wide main" data-a="req">🙋 참여 요청하기</button>
      <button class="gp-wide soft" data-a="no">다음에 할게요</button></div>`;
    s.querySelector('.pp-group').onclick = async (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'no') {
        clearPendingJoin();
        return this.phone.back();
      }
      if (a !== 'req') return;
      const r = await this.api.groupJoinRequest(code);
      if (r?.error) return this.toast(errText(r.error));
      clearPendingJoin();
      this.toast(r.ok === 'already' ? '이미 들어가 있는 모임이에요 🎀' : '🙋 참여를 요청했어요 — 👑 방장이 수락하면 들어가요');
      this.tab = 'groups';
      this.phone.stack = [];
      this.phone.go('people', { tab: 'groups' });
    };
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
    const url = r.url || inviteUrl(r.code);
    if (navigator.share) navigator.share({ title: '갸루 빌리지', text, url }).catch(() => {});
    else navigator.clipboard?.writeText(url).then(() => this.toast('링크를 복사했어요'));
  }

  // ───────── 친구 초대 ─────────
  async renderInvite(gid) {
    const s = this.screen;
    s.innerHTML = `${head('💌 친구 초대')}<div class="gp-empty">불러오는 중…</div>`;
    const [fs, ms] = await Promise.all([this.api.friends(), this.api.groupMembers(gid)]);
    if (this.screen !== s) return;
    const inGroup = new Set(Array.isArray(ms) ? ms.map((m) => m.uid) : []);
    const list = (fs || []).filter((f) => !inGroup.has(f.uid) && !f.official);
    const room = GROUP_MAX - inGroup.size;
    if (this.api.platformsOf) this.plat = { ...(this.plat || {}), ...((await this.api.platformsOf(list.map((f) => f.uid))) || {}) };
    if (this.screen !== s) return;
    s.innerHTML = `${head('💌 친구 초대')}<div class="pp-form">
      <p class="gp-note">친구만 바로 초대할 수 있어요 · 남은 자리 ${room}명 · 초대받은 사람이 수락하면 들어와요</p>
      <div class="pp-checks">${list.length ? list.map((f) => `<label class="dm-row${this.isToss(f.uid) ? ' is-hidden' : ''}"><span class="dm-av">${faceImg(f.uid)}</span><span class="dm-mid"><b>${esc(f.nick)}</b>${this.isToss(f.uid) ? '<small>📵 토스 앱이라 모임에 들어올 수 없어요</small>' : ''}</span><input type="checkbox" value="${esc(f.uid)}" ${this.isToss(f.uid) ? 'disabled' : ''} /></label>`).join('')
        : '<div class="gp-empty">초대할 수 있는 친구가 없어요</div>'}</div>
      <button class="gp-wide main" data-a="send" ${list.length ? '' : 'disabled'}>초대 보내기</button></div>`;
    s.querySelector('[data-a=send]').onclick = async () => {
      const uids = [...s.querySelectorAll('input:checked')].map((c) => c.value);
      if (!uids.length) return this.toast('초대할 친구를 골라 주세요');
      if (uids.length > room) return this.toast(errText('group_full'));
      const r = await this.api.groupInvite(gid, uids);
      if (r?.error) return this.toast(errText(r.error));
      const noApp = (r.skipped || []).filter((x) => x === 'no_dm_app').length;
      this.toast(`💌 ${r.sent}명에게 초대를 보냈어요${r.skipped?.length ? ` (${r.skipped.length}명은 보낼 수 없었어요${noApp ? ` — 📵 토스 앱 ${noApp}명` : ''})` : ''}`);
      this.phone.back();
    };
  }
}

// ───────── 🔔 알림 (흩어져 있던 알림 모음, 기획 19번 1장) ─────────
// 💗 친구 신청 · 💌 모임 초대(바로 수락·거절) · 🙋 내 모임 참여 요청(방장) · 💬 안 읽은 DM
// 예쁘다·방명록·공지는 서버가 생기면 같은 목록에 추가 (notiCount 가 폰 숫자 점과 같은 수를 셈)
export async function notiItems(phone) {
  const api = phone.api;
  const [inv, gs, ts] = await Promise.all([
    on('groupChat') ? api.groupInvitesMine() : [],
    on('groupChat') ? api.groupsMine() : [],
    on('dm') ? api.threads() : [],
  ]);
  return {
    friends: phone.apps.people.fData().incoming,
    invites: Array.isArray(inv) ? inv : [],
    requests: Array.isArray(gs) ? gs.filter((g) => g.role === 'owner' && g.pending_requests > 0) : [],
    unread: Array.isArray(ts) ? ts.filter((t) => t.unread > 0 && !t.hidden) : [],
  };
}
// 폰 🔔 숫자 점 (DM 은 💬 점이 따로 셈)
export const notiCount = (n) => n.friends.length + n.invites.length + n.requests.reduce((a, g) => a + g.pending_requests, 0);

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
    const n = await notiItems(this.phone);
    if (this.screen !== s || this.phone.cur.app !== 'noti') return;
    const { friends: fr, invites, requests, unread } = n;
    const none = !fr.length && !invites.length && !requests.length && !unread.length;
    s.innerHTML = `${head('🔔 알림')}<div class="noti">
      ${fr.length ? `<div class="gp-sec">💗 친구 신청</div><button class="dm-row" data-a="friends"><span class="dm-av">💗</span><span class="dm-mid"><b>친구 신청 ${fr.length}개</b><small>${esc(fr.slice(0, 3).map((r) => r.nick).join(', '))}${fr.length > 3 ? ' …' : ''}</small></span><span class="dm-right">›</span></button>` : ''}
      ${invites.length ? `<div class="gp-sec">💌 모임 초대</div>${invites.map((i) => `<div class="dm-row"><span class="dm-av grp" style="--gc:${esc(i.group.color || '#ff7fbf')}">${badgeImg(i.group)}</span>
        <span class="dm-mid"><b>${raw(i.group.name)}</b><small>${esc(i.from_nick)}님이 초대했어요 · ${i.group.member_count}명 · ${shortTime(i.at)}</small></span>
        <span class="pp-acts"><button class="main" data-ok="${esc(i.id)}">수락</button><button data-no="${esc(i.id)}">거절</button></span></div>`).join('')}` : ''}
      ${requests.length ? `<div class="gp-sec">🙋 내 모임 참여 요청</div>${requests.map((g) => `<button class="dm-row" data-g="${esc(g.id)}"><span class="dm-av grp" style="--gc:${esc(g.color)}">${badgeImg(g)}</span>
        <span class="dm-mid"><b>${raw(g.name)}</b><small>참여 요청 ${g.pending_requests}개 — 👑 수락해 주세요</small></span><span class="dm-right">›</span></button>`).join('')}` : ''}
      ${unread.length ? `<div class="gp-sec">💬 안 읽은 DM</div>${unread.slice(0, 8).map((t) => `<button class="dm-row unread" data-t="${esc(t.id)}"><span class="dm-av${t.kind === 'group' ? ' grp' : ''}" style="${t.group?.color ? `--gc:${esc(t.group.color)}` : ''}">${t.kind === 'group' && t.group ? badgeImg(t.group) : t.other?.uid ? faceImg(t.other.uid) : esc(t.emoji || '🙂')}</span>
        <span class="dm-mid"><b>${esc(t.title)}</b><small>${esc(previewText(t.last))}</small></span><span class="dm-right"><small>${t.last ? shortTime(t.last.at) : ''}</small><i class="dm-badge">${t.unread > 99 ? '99+' : t.unread}</i></span></button>`).join('')}` : ''}
      ${none ? emptyCard({ img: '/icons/ui-noti.webp', title: '새 알림이 없어요 🔕', sub: '친구 신청 · 모임 초대 · 안 읽은 DM이 오면 여기 모여요' }) : ''}
      <p class="gp-note">💗 예쁘다 · 📒 방명록 · 📢 공지 알림도 곧 여기로 모여요</p></div>`;
    s.querySelector('.noti').onclick = async (e) => {
      if (e.target.closest('[data-a=friends]')) {
        this.phone.apps.people.fsub = 'in';
        return this.phone.push('people', { tab: 'friends' });
      }
      const gid = e.target.closest('[data-g]')?.dataset.g;
      if (gid) return this.phone.push('people', { group: gid });
      const tid = e.target.closest('[data-t]')?.dataset.t;
      if (tid) {
        this.phone.stack = [{ app: 'dm', arg: {} }];
        return this.phone.go('dm', { thread: tid });
      }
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
