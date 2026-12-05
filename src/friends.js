// 💗 친구 메뉴 (기획 03): F 키 / 💗 버튼
// 친구 목록(접속·맵, 30초마다 presence) · 받은 신청(수락/거절) · 보낸 신청(취소) · 삭제 · 같은 맵으로 가기
// 서버: Supabase 함수(my_friends·send/respond/cancel_friend_request·remove_friend) + OnlineNet.requestPresence
import { on as featureOn } from './features.js';
import { getSession, rpc, rest } from './auth.js';
import { MAP_INFO } from './maps.js';
import { TUT_DONE } from './tutorial.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SEND_RESULT = {
  sent: '👋 친구 신청을 보냈어요',
  now_friends: '💗 이제 친구예요!',
  already_friends: '이미 친구예요 💗',
  unavailable: '지금은 친구 신청을 받을 수 없는 상대예요',
  my_list_full: '친구가 꽉 찼어요 (최대 100명)',
  too_many_pending: '보낸 신청이 너무 많아요 (최대 20개)',
  daily_limit: '오늘은 친구 신청을 더 보낼 수 없어요 (하루 10번)',
  invalid: '친구 신청을 보낼 수 없어요',
};

export class Friends {
  constructor(game) {
    this.game = game;
    this.net = null;
    this.list = []; // [{uid, nickname}]
    this.presence = new Map(); // uid → {online, map}
    this.incoming = []; // [{from_user, nick, message}]
    this.outgoing = []; // [{to_user, nick}]
    this.tab = 'friends';
    this.build();
  }

  get ready() {
    return !!this.net;
  }

  isFriend(uid) {
    return this.list.some((f) => f.uid === uid);
  }

  pending(uid) {
    return this.outgoing.some((o) => o.to_user === uid);
  }

  build() {
    const b = document.createElement('button');
    b.id = 'btn-friends';
    b.className = 'pill hidden';
    b.title = '친구 (F)';
    b.textContent = '💗';
    b.onclick = () => this.toggle();
    document.querySelector('.top-right').insertBefore(b, document.getElementById('minimap-btn'));
    this.btn = b;
    const p = document.createElement('div');
    p.id = 'friends';
    p.className = 'hidden';
    p.innerHTML = `<div class="pp-head"><span>💗 친구</span><button id="fr-close">✕</button></div>
      <div id="fr-tabs"></div><div id="fr-list"></div>`;
    document.body.appendChild(p);
    this.panel = p;
    p.querySelector('#fr-close').onclick = () => this.close();
    p.querySelector('#fr-tabs').onclick = (e) => {
      const t = e.target.closest('[data-t]')?.dataset.t;
      if (t) { this.tab = t; this.render(); }
    };
  }

  async attach(net) {
    if (!net?.peers) return;
    this.net = net;
    this.btn.classList.remove('hidden');
    net.on('presence', (m) => this.onPresence(m.list || []));
    // 접속 직후 + 30초마다 친구 접속 상태
    net.on('status', (s) => s.online && net.requestPresence?.());
    this.timer = setInterval(() => {
      net.requestPresence?.();
      if (this.isOpen) this.load();
    }, 30000);
    await this.load();
  }

  async load() {
    try {
      const s = await getSession();
      if (!s) return;
      this.me = s.uid;
      const [fr, inc, out] = await Promise.all([
        rpc(s, 'my_friends'),
        rest(s, `friend_requests?to_user=eq.${s.uid}&status=eq.pending&select=from_user,message,created_at`),
        rest(s, `friend_requests?from_user=eq.${s.uid}&status=eq.pending&select=to_user,created_at`),
      ]);
      this.list = (fr || []).map((f) => ({ uid: f.uid, nickname: f.nickname, official: !!f.official })); // official: 공식 운영자 '갸루' (schema-21, 맨 앞)
      const ids = [...new Set([...(inc || []).map((r) => r.from_user), ...(out || []).map((r) => r.to_user)])];
      const nick = {};
      if (ids.length) for (const p of await rest(s, `profiles?id=in.(${ids.join(',')})&select=id,nickname`)) nick[p.id] = p.nickname;
      this.incoming = (inc || []).map((r) => ({ ...r, nick: nick[r.from_user] || '(알 수 없음)' }));
      this.outgoing = (out || []).map((r) => ({ ...r, nick: nick[r.to_user] || '(알 수 없음)' }));
      this.btn.textContent = this.incoming.length ? `💗 ${this.incoming.length}` : '💗';
      this.btn.classList.toggle('has-new', this.incoming.length > 0);
      if (this.isOpen) this.render();
      this.game.phone?.refreshBadges?.(); // 📱 숫자 점 (받은 신청)
    } catch (e) {
      console.warn('친구 목록을 못 불러왔어요', e);
    }
  }

  onPresence(list) {
    const before = this.presence;
    this.presence = new Map(list.map((p) => [p.uid, { online: p.online, map: p.map, nick: p.nick }]));
    // 💗 친구 접속 알림 (처음 받은 목록은 알림 안 함)
    if (this.gotPresence && this.game.settings?.server?.friend_login_toast !== false) {
      const came = list.filter((p) => p.online && !before.get(p.uid)?.online);
      if (came.length === 1) this.game.toast(`💗 ${came[0].nick} 님이 접속했어요`);
      else if (came.length > 1) this.game.toast(`💗 친구 ${came.length}명이 접속했어요`);
    }
    this.gotPresence = true;
    if (this.isOpen) this.render();
  }

  get isOpen() {
    return !this.panel.classList.contains('hidden');
  }

  toggle() {
    if (this.viaPhone) {
      const ph = this.game.phone;
      return ph.isOpen && ph.cur.app === 'people' ? ph.close() : this.open();
    }
    if (this.isOpen) this.close();
    else this.open();
  }

  // 📱 폰이 켜진 판(phone 스위치)에서는 친구 화면이 폰 👭 친구 탭 하나뿐 (관리자팀 12/6 — 같은 화면 두 곳 관리 안 함)
  get viaPhone() {
    return featureOn('phone') && !!this.game.phone;
  }

  open() {
    if (this.viaPhone) return this.game.phone.open('people', { tab: 'friends' });
    if (!this.net || this.game.mode !== 'play') return;
    this.game.social?.close();
    this.panel.classList.remove('hidden');
    document.body.classList.add('people-open');
    this.render();
    this.load();
    this.net.requestPresence?.();
  }

  close() {
    this.panel.classList.add('hidden');
    if (!this.game.social?.isOpen) document.body.classList.remove('people-open');
  }

  render() {
    const tabs = [['friends', `친구 ${this.list.length}`], ['in', `받은 신청 ${this.incoming.length}${this.incoming.length ? '•' : ''}`], ['out', `보낸 신청 ${this.outgoing.length}`]];
    this.panel.querySelector('#fr-tabs').innerHTML = tabs.map(([t, n]) => `<button class="tab${this.tab === t ? ' on' : ''}" data-t="${t}">${n}</button>`).join('');
    const el = this.panel.querySelector('#fr-list');
    el.innerHTML = '';
    const sec = (t) => {
      const d = document.createElement('div');
      d.className = 'pp-sec';
      d.textContent = t;
      el.appendChild(d);
    };
    const empty = (t) => {
      const d = document.createElement('div');
      d.className = 'pp-empty';
      d.textContent = t;
      el.appendChild(d);
    };
    const row = (nick, sub, btns) => {
      const r = document.createElement('div');
      r.className = 'pp-row';
      r.innerHTML = `<span class="fr-dot">${sub.on ? '🟢' : '⚪'}</span><span class="pp-nick">${esc(nick)}<small>${esc(sub.text || '')}</small></span>`;
      for (const [label, title, fn, off] of btns) {
        const b = document.createElement('button');
        b.className = 'pp-btn';
        b.textContent = label;
        b.title = title;
        b.disabled = !!off;
        b.onclick = (e) => { e.stopPropagation(); fn(); };
        r.appendChild(b);
      }
      el.appendChild(r);
    };

    if (this.tab === 'friends') {
      if (!this.list.length) return empty('아직 친구가 없어요. Tab 목록에서 👋 친구 신청을 보내 봐요');
      const withP = this.list.map((f) => ({ ...f, p: this.presence.get(f.uid) || { online: false } }));
      const on = withP.filter((f) => f.p.online).sort((a, b) => a.nickname.localeCompare(b.nickname, 'ko'));
      const off = withP.filter((f) => !f.p.online).sort((a, b) => a.nickname.localeCompare(b.nickname, 'ko'));
      sec(`🟢 접속 중 ${on.length}`);
      for (const f of on) {
        const where = f.p.map && MAP_INFO[f.p.map] ? `${MAP_INFO[f.p.map].emoji} ${MAP_INFO[f.p.map].name}` : '접속 중';
        row(f.nickname, { on: true, text: ' · ' + where }, [
          ...(featureOn('dm') ? [['💌', '귓속말', () => { this.close(); this.game.chat?.whisperTo(f.nickname); }]] : []),
          ['🚶', '같은 맵으로 가기', () => this.goTo(f), !f.p.map],
          ['⋯', '더보기', () => this.more(f)],
        ]);
      }
      sec(`⚪ 오프라인 ${off.length}`);
      for (const f of off) row(f.nickname, { on: false, text: '' }, [['⋯', '더보기', () => this.more(f)]]);
    } else if (this.tab === 'in') {
      if (!this.incoming.length) return empty('받은 친구 신청이 없어요');
      for (const r of this.incoming) {
        row(r.nick, { on: false, text: r.message ? ` "${r.message}"` : '' }, [
          ['수락', '수락', () => this.respond(r, true)],
          ['거절', '거절', () => this.respond(r, false)],
        ]);
      }
    } else {
      if (!this.outgoing.length) return empty('보낸 친구 신청이 없어요');
      for (const r of this.outgoing) row(r.nick, { on: false, text: ' ⏳ 신청중' }, [['취소', '신청 취소', () => this.cancel(r)]]);
    }
  }

  async call(fn, body) {
    const s = await getSession();
    if (!s) throw new Error('로그인이 필요해요');
    return rpc(s, fn, body);
  }

  // Tab 목록 카드의 👋
  async request(uid, nick) {
    try {
      const r = await this.call('send_friend_request', { target: uid });
      this.game.toast(SEND_RESULT[r] || SEND_RESULT.invalid);
      if (r === 'now_friends') this.game.fx('harvest', this.game.player.position.clone().setY(1.8));
      await this.load();
    } catch (e) {
      this.game.toast('⚠️ ' + e.message);
    }
  }

  // 👭 폰 친구 탭 '찾기': 닉네임 정확히 → 친구 신청
  async requestByNick(nick) {
    try {
      const s = await getSession();
      if (!s) throw new Error('로그인이 필요해요');
      const rows = await rest(s, `profiles?nickname=eq.${encodeURIComponent(nick)}&select=id,nickname`);
      const p = rows?.[0];
      if (!p) return this.game.toast('그런 닉네임이 없어요');
      if (p.id === s.uid) return this.game.toast('나에게는 친구 신청을 할 수 없어요');
      return this.request(p.id, p.nickname);
    } catch (e) {
      this.game.toast('⚠️ ' + e.message);
    }
  }

  async respond(r, accept) {
    try {
      const res = await this.call('respond_friend_request', { sender: r.from_user, accept });
      if (res === 'now_friends') {
        this.game.toast(`💗 ${r.nick} 님과 이제 친구예요!`);
        this.game.fx('harvest', this.game.player.position.clone().setY(1.8));
      } else if (res === 'my_list_full') this.game.toast(SEND_RESULT.my_list_full);
      else this.game.toast(accept ? '신청이 사라졌어요' : '거절했어요');
      await this.load();
      this.net.requestPresence?.();
    } catch (e) {
      this.game.toast('⚠️ ' + e.message);
    }
  }

  async cancel(r) {
    try {
      await this.call('cancel_friend_request', { target: r.to_user });
      this.game.toast('신청을 취소했어요');
      await this.load();
    } catch (e) {
      this.game.toast('⚠️ ' + e.message);
    }
  }

  // ⋯ 더보기: 친구 삭제 · 차단 · 신고 (Tab 카드와 같은 창)
  more(f) {
    const S = this.game.social;
    S.showModal(`
      <div class="pp-card">
        <div class="pp-card-head"><b>💗 ${esc(f.nickname)}</b></div>
        <div class="pp-actions">
          ${featureOn('dm') ? '<button class="soft" data-a="whisper">💌 귓속말</button>' : ''}
          <button class="soft" data-a="remove">💔 친구 삭제</button>
        </div>
        <div class="pp-actions">
          <button class="soft" data-a="block">🚫 차단</button>
          <button class="soft danger" data-a="report">🚨 신고</button>
        </div>
        <button class="link" data-a="close">닫기</button>
      </div>`, {
      whisper: () => { S.hideModal(); this.close(); this.game.chat?.whisperTo(f.nickname); },
      remove: async () => {
        if (!confirm(`${f.nickname} 님을 친구에서 삭제할까요? (상대에게 알림은 가지 않아요)`)) return;
        S.hideModal();
        try {
          await this.call('remove_friend', { target: f.uid });
          this.game.toast('친구를 삭제했어요');
          await this.load();
        } catch (e) {
          this.game.toast('⚠️ ' + e.message);
        }
      },
      block: async () => { await S.block({ uid: f.uid, nick: f.nickname }); await this.load(); },
      report: () => S.reportForm({ uid: f.uid, nick: f.nickname }),
      close: () => S.hideModal(),
    });
  }

  // 🚶 같은 맵으로 가기 (광산은 입구로, 월드맵 텔레포트와 같은 5초)
  goTo(f) {
    const map = f.p?.map;
    if (!map || !MAP_INFO[map]) return this.game.toast('친구 위치를 알 수 없어요');
    if (this.game.state.tut < TUT_DONE) return this.game.toast('🔒 튜토리얼을 마치면 갈 수 있어요');
    this.close();
    if (map === this.game.mapId) return this.game.toast(`${f.nickname} 님은 같은 맵에 있어요! Tab에서 📍로 찾아봐요`);
    this.game.startTeleport(map);
  }
}
