// 💬 채팅창 3탭 (기획 01): 💬 맵 · 🌍 전체 · 💌 귓속말
// 탭 = 보는 곳 = 보내는 곳. 지름길: "/전 내용" → 전체, "/귓 닉네임 내용" → 귓속말
// 서버 형식은 docs/server-api.md (OnlineNet: sendChat · sendGlobal · sendWhisper)
import { MAP_INFO } from './maps.js';
import { settings } from './settings.js';
import { on } from './features.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// 사용자가 쓴 닉네임·글 = data-raw (emojiArt 가 이모지를 그림으로 안 바꿈 — 앞의 📢·💌 는 우리 글이라 그림으로, 1팀 12/23)
const raw = (s) => `<span data-raw>${esc(s)}</span>`;
const BLOCKED = {
  private: '⚠️ 개인정보가 노출되는 채팅은 막혀있습니다',
  bad: '⚠️ 욕설·비속어는 보낼 수 없어요',
  link: '⚠️ 링크는 보낼 수 없어요',
  fast: '⏳ 조금 천천히 말해요 (1.5초)',
  'fast-global': '⏳ 전체 채팅은 10초에 한 번만 보낼 수 있어요',
  friends_only: '💬 이 방에선 방 주인과 주인의 친구만 말할 수 있어요 — 구경·방명록·💗은 돼요',
};
// 귓속말 실패: 차단·설정·거절은 모두 같은 말 (차단 사실이 들키지 않게, 기획 01 6번)
const WHISPER_FAIL = {
  not_found: '그런 닉네임이 없어요',
  friends_only: '지금은 귓속말을 받을 수 없는 상대예요',
  unavailable: '지금은 귓속말을 받을 수 없는 상대예요',
  self: '나에게는 귓속말을 보낼 수 없어요',
  offline: '지금 접속하지 않은 상대예요',
  server: '잠시 뒤 다시 보내 주세요',
};
const TABS = [
  ['map', '💬 맵'],
  ['global', '🌍 전체'],
  ['whisper', '💌 귓속말'],
];
const MAX_LINES = 60;
// 켜진 탭만 (기능 스위치: 전체 = globalChat, 귓속말 = dm). 맵 탭은 방 안에선 '방'
const tabsNow = (game) => TABS.filter(([id]) => (id === 'global' ? on('globalChat') : id === 'whisper' ? on('oldWhisper') : true)).map(([id, n]) => (id === 'map' && game?.mapId === 'room' ? [id, '💬 방'] : [id, n]));

export class ChatBox {
  constructor(net, game) {
    this.net = net;
    this.game = game;
    this.tab = 'map';
    this.lines = { map: [], global: [], whisper: [] };
    this.unread = { map: 0, global: 0, whisper: 0 };
    this.partners = []; // 최근 귓속말 상대 (최대 5)
    this.to = '';
    this.count = 1;
    this.build();
    this.bind();
  }

  build() {
    const box = document.createElement('div');
    box.id = 'chat';
    box.innerHTML = `
      <div class="chat-head"><span id="chat-tabs"></span><span id="chat-status">연결 중…</span><button class="chat-more" type="button" title="채팅 표시 설정" aria-label="채팅 표시 설정">···</button></div>
      <div id="chat-log"></div>
      <div id="chat-to" class="hidden">💌 받는 사람: <input id="chat-to-input" maxlength="8" placeholder="닉네임" autocomplete="off" /><select id="chat-to-recent"></select></div>
      <form id="chat-form" autocomplete="off"><input id="chat-input" maxlength="40" placeholder="Enter 눌러 대화 (40자)" /><button>보내기</button></form>`;
    document.body.appendChild(box);
    this.box = box;
    this.log = box.querySelector('#chat-log');
    this.input = box.querySelector('#chat-input');
    this.toInput = box.querySelector('#chat-to-input');
    this.toRecent = box.querySelector('#chat-to-recent');
    this.status = box.querySelector('#chat-status');
    this.toInput.oninput = () => (this.to = this.toInput.value.trim());
    this.toRecent.onchange = () => {
      if (this.toRecent.value) this.whisperTo(this.toRecent.value);
    };
    // 탭 누르면 바꾸기 (헤더의 다른 곳을 누르면 main.js가 접기·펴기)
    box.querySelector('#chat-tabs').addEventListener('click', (e) => {
      const t = e.target.closest('[data-tab]')?.dataset.tab;
      if (!t) return;
      e.stopPropagation();
      this.setTab(t);
      if (box.classList.contains('collapsed')) this.input.focus(); // 접혀 있으면 펴기
    });
    // ··· 채팅 표시 설정 (기획 47번 4-2: 설정에서 옮김 · 1팀)
    box.querySelector('.chat-more').addEventListener('click', (e) => {
      e.stopPropagation();
      this.game.settings?.openItem('chat');
    });
    this.renderTabs();
  }

  bind() {
    const { net, game } = this;
    net.on('status', (s) => {
      if (s.online) this.setStatus();
      else this.status.textContent = s.code === 4000 ? '🔴 다른 곳에서 접속했어요' : `🟠 ${s.reason || '다시 연결 중…'}`;
      // 맵(방)이 바뀌면 맵 탭은 새로 시작 + 구분선
      if (s.online && s.room && s.room !== this.room) {
        this.room = s.room;
        this.lines.map = [];
        const info = MAP_INFO[game.mapId];
        const where = game.mapId === 'room' ? `💗 ${game.roomTitle()}` : `${info?.emoji || ''} ${info?.name || ''} 1채널`;
        this.push('map', `── ${where}에 들어왔어요 ──`, 'sys divider');
      }
    });
    net.on('peers', (list) => {
      this.count = list.length + 1;
      this.setStatus();
    });
    // 들어옴·나감 줄(online.js '닉 님이 …')은 닉네임만 data-raw (1팀 12/23)
    const sysHtml = (t) => { const m = /^(.+) 님이 (들어왔어요|나갔어요)$/.exec(String(t)); return m ? `${raw(m[1])} 님이 ${m[2]}` : esc(t); };
    net.on('system', (t) => this.push('map', sysHtml(t), 'sys'));
    net.on('chat', (m) => this.push('map', `<b>${raw(m.nick)}</b> ${raw(m.text)}`, m.uid === net.me ? 'me' : ''));
    net.on('global', (m) => {
      const html = `📢 <b>${raw(m.nick)}</b>${m.map && MAP_INFO[m.map] ? `<small>${MAP_INFO[m.map].emoji}</small>` : ''} ${raw(m.text)}`;
      this.push('global', html, 'global' + (m.uid === net.me ? ' me' : ''));
      if (settings.globalInMap) this.push('map', html, 'global', true);
    });
    net.on('whisper', (m) => {
      const other = m.mine ? m.toNick : m.fromNick;
      this.remember(other);
      const html = m.mine ? `💌 나 → <b>${raw(m.toNick)}</b> ${raw(m.text)}` : `💌 <b>${raw(m.fromNick)}</b> → 나 ${raw(m.text)}`;
      this.push('whisper', html, 'whisper' + (m.mine ? ' me' : ''));
      if (!m.mine && this.tab !== 'whisper') game.toast(`💌 ${m.fromNick}: ${m.text}`);
    });
    net.on('whisper-fail', (f) => {
      const t = `💌 ${f.to ? raw(f.to) + ' — ' : ''}${WHISPER_FAIL[f.reason] || WHISPER_FAIL.server}`;
      this.push('whisper', t, 'warn');
      game.toast(WHISPER_FAIL[f.reason] || WHISPER_FAIL.server);
    });
    net.on('chat-blocked', (r) => {
      const t = BLOCKED[r] || '보낼 수 없는 메시지예요';
      this.push(this.tab, esc(t), 'warn');
      game.toast(t);
    });
    this.box.querySelector('#chat-form').onsubmit = (e) => {
      e.preventDefault();
      this.send();
    };
    addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing && document.activeElement !== this.input && game.mode === 'play' && e.target.tagName !== 'INPUT') {
        e.preventDefault();
        this.input.focus();
      } else if (e.key === 'Escape' && (document.activeElement === this.input || document.activeElement === this.toInput)) {
        document.activeElement.blur();
      }
    });
  }

  setStatus() {
    const g = this.game;
    this.status.textContent = g.mapId === 'room' ? `🟢 ${g.roomTitle()} · ${this.count}/8명` : `🟢 ${MAP_INFO[g.mapId]?.name || ''} 1채널 · ${this.count}명`;
    g.ui.updateClock(); // 방 상태 카드의 n/8명
  }

  // 1차 범위(기획 17번 12/6): 방 = 방 말풍선 스위치 + (내 방이거나 주인의 단짝), 마을 = 맵 채팅 스위치
  canTalk() {
    const g = this.game;
    if (g.mapId === 'room') return on('roomChat') && (!g.roomOwner || !!g.friends?.isFriend(g.roomOwner));
    return on('mapChat');
  }
  // 말할 수 있는 곳이 없으면 채팅창 자체를 숨김 (전체·귓속말이 켜진 판이면 보임)
  updateAccess() {
    const show = this.canTalk() || on('globalChat') || on('oldWhisper');
    if (show !== this.shown) {
      this.shown = show;
      this.box.classList.toggle('chat-off', !show);
      document.body.classList.toggle('has-chat', show);
    }
    const key = this.game.mapId + (this.game.roomOwner || '');
    if (key !== this.tabKey) {
      this.tabKey = key;
      if (!tabsNow(this.game).some(([id]) => id === this.tab)) this.tab = 'map';
      this.renderTabs();
    }
  }
  renderTabs() {
    this.box.querySelector('#chat-tabs').innerHTML = tabsNow(this.game).map(([id, name]) => {
      const n = this.unread[id];
      const badge = n ? (id === 'whisper' ? ` <i>${n}</i>` : ' <i>•</i>') : '';
      return `<span class="chat-tab${this.tab === id ? ' on' : ''}" data-tab="${id}">${name}${badge}</span>`;
    }).join('');
  }

  setTab(t) {
    this.tab = t;
    this.unread[t] = 0;
    this.box.querySelector('#chat-to').classList.toggle('hidden', t !== 'whisper');
    this.input.placeholder = { map: 'Enter 눌러 맵 채팅 (40자)', global: '📢 전체 채팅 · 10초에 한 번 (40자)', whisper: '💌 귓속말 (40자)' }[t];
    this.renderTabs();
    this.redraw();
  }

  // 한 줄 추가 (mirror=true면 맵 탭에 섞어 보여 주는 전체 글: 안 읽음 표시 안 함)
  push(tab, html, cls = '', mirror = false) {
    const arr = this.lines[tab];
    arr.push({ html, cls });
    if (arr.length > MAX_LINES) arr.shift();
    if (tab === this.tab) this.append({ html, cls });
    else if (!mirror && !cls.includes('sys')) {
      this.unread[tab]++;
      this.renderTabs();
    }
  }

  append({ html, cls }) {
    const d = document.createElement('div');
    d.className = 'chat-line ' + cls;
    d.innerHTML = html;
    this.log.appendChild(d);
    while (this.log.children.length > MAX_LINES) this.log.firstChild.remove();
    this.log.scrollTop = this.log.scrollHeight;
  }

  redraw() {
    this.log.innerHTML = '';
    for (const l of this.lines[this.tab]) this.append(l);
    if (!this.lines[this.tab].length) {
      const hint = { map: '같은 맵 사람들과 이야기해요', global: '📢 모든 맵에 보이는 확성기예요 (10초에 한 번)', whisper: '💌 Tab 목록·친구 창에서 [귓속말]을 누르거나 "/귓 닉네임 내용"' }[this.tab];
      this.append({ html: esc(hint), cls: 'sys' });
    }
  }

  remember(nick) {
    if (!nick) return;
    this.partners = [nick, ...this.partners.filter((n) => n !== nick)].slice(0, 5);
    this.toRecent.innerHTML = '<option value="">최근 ▾</option>' + this.partners.map((n) => `<option>${esc(n)}</option>`).join('');
  }

  // Tab 목록·친구 창에서 [💌 귓속말]
  whisperTo(nick) {
    this.to = nick;
    this.toInput.value = nick;
    this.remember(nick);
    this.setTab('whisper');
    this.box.classList.remove('collapsed');
    document.body.classList.add('chat-open');
    this.input.focus();
  }

  send() {
    let t = this.input.value.trim();
    if (!t) return this.input.blur();
    let tab = this.tab;
    let to = this.to;
    // 지름길
    const g = t.match(/^\/전\s+(.+)/);
    const w = t.match(/^\/귓\s+(\S+)\s+(.+)/);
    if (g && on('globalChat')) { tab = 'global'; t = g[1]; }
    else if (w && on('oldWhisper')) { tab = 'whisper'; to = w[1]; t = w[2]; }
    if ((tab === 'global' && !on('globalChat')) || (tab === 'whisper' && !on('oldWhisper'))) tab = 'map';
    if (tab === 'map' && !this.canTalk()) return this.game.toast('💬 이 방에선 방 주인과 주인의 친구만 말할 수 있어요 — 구경·방명록·💗은 돼요');
    let ok;
    if (tab === 'global') ok = this.net.sendGlobal(t);
    else if (tab === 'whisper') {
      if (!to) {
        this.game.toast('💌 받는 사람 닉네임을 적어 주세요');
        return this.toInput.focus();
      }
      this.remember(to);
      ok = this.net.sendWhisper(to, t);
    } else {
      ok = this.net.sendChat(t);
      if (ok !== false) this.game.onMyChat?.(t); // 2D 방: 내 머리 위 말풍선
    }
    if (ok === false) return this.game.toast('🟠 서버에 연결 중이에요. 잠시만요');
    this.input.value = '';
    this.input.blur();
  }
}
