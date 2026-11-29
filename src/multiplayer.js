// 온라인 붙이기: 닉네임 서버 등록 → 광장 서버 연결 → 맵 채팅창.
// 설정(config.js)이 비어 있으면 예전처럼 혼자 하기(OfflineNet)로 돌아간다.
import { ONLINE, getSession, signInGuest, myProfile, createProfile } from './auth.js';
import { OnlineNet, SERVER } from './online.js';
import { OfflineNet } from './net.js';
import { MAP_INFO } from './maps.js';

export const ENABLED = ONLINE && !!SERVER;

export function inviteCode() {
  const c = new URL(location.href).searchParams.get('invite');
  if (c) localStorage.setItem('garu-invite', c);
  return c || localStorage.getItem('garu-invite') || '';
}

// 시작 화면에서 닉네임을 서버에 등록. { nick } 또는 { error }
export async function registerNickname(name) {
  if (!ENABLED) return { nick: name };
  try {
    let s = await getSession();
    if (!s) s = await signInGuest();
    const p = await myProfile(s);
    if (p) return { nick: p.nickname }; // 이 기기는 이미 등록됨 → 서버 닉네임 사용
    const err = await createProfile(s, name);
    return err ? { error: err } : { nick: name };
  } catch (e) {
    return { error: e.message || '서버에 연결하지 못했어요' };
  }
}

const BLOCKED = {
  private: '⚠️ 개인정보가 노출되는 채팅은 막혀있습니다',
  bad: '⚠️ 욕설·비속어는 보낼 수 없어요',
  link: '⚠️ 링크는 보낼 수 없어요',
  fast: '⏳ 조금 천천히 말해요 (1.5초)',
};

function chatUI(net, game) {
  const box = document.createElement('div');
  box.id = 'chat';
  box.innerHTML = `
    <div class="chat-head"><span class="chat-tab on">💬 맵 채팅</span><span id="chat-status">연결 중…</span></div>
    <div id="chat-log"></div>
    <form id="chat-form" autocomplete="off"><input id="chat-input" maxlength="40" placeholder="Enter 눌러 대화 (40자)" /><button>보내기</button></form>`;
  document.body.appendChild(box);
  const log = box.querySelector('#chat-log');
  const input = box.querySelector('#chat-input');
  const status = box.querySelector('#chat-status');
  const add = (html, cls = '') => {
    const d = document.createElement('div');
    d.className = 'chat-line ' + cls;
    d.innerHTML = html;
    log.appendChild(d);
    while (log.children.length > 40) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let count = 0;
  const showStatus = (txt) => (status.textContent = txt);
  net.on('status', (s) => {
    if (s.online) showStatus(`🟢 ${MAP_INFO[game.mapId]?.name || ''} 1채널`);
    else showStatus(s.code === 4000 ? '🔴 다른 곳에서 접속했어요' : `🟠 ${s.reason || '다시 연결 중…'}`);
  });
  net.on('peers', (list) => {
    count = list.length + 1;
    showStatus(`🟢 ${MAP_INFO[game.mapId]?.name || ''} 1채널 · ${count}명`);
  });
  net.on('system', (t) => add(esc(t), 'sys'));
  net.on('chat', (m) => add(`<b>${esc(m.nick)}</b> ${esc(m.text)}`, m.uid === net.me ? 'me' : ''));
  net.on('chat-blocked', (r) => {
    add(esc(BLOCKED[r] || '보낼 수 없는 메시지예요'), 'warn');
    game.toast(BLOCKED[r] || '보낼 수 없는 메시지예요');
  });
  box.querySelector('#chat-form').onsubmit = (e) => {
    e.preventDefault();
    const t = input.value.trim();
    if (t && net.sendChat(t)) input.value = '';
    input.blur();
  };
  addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && document.activeElement !== input && game.mode === 'play' && e.target.tagName !== 'INPUT') {
      e.preventDefault();
      input.focus();
    } else if (e.key === 'Escape' && document.activeElement === input) input.blur();
  });
}

// 이미 닉네임이 등록된 사람이면 서버에 연결해서 OnlineNet을 돌려준다
export async function startOnline(scene, game) {
  if (!ENABLED) return new OfflineNet();
  const s = await getSession();
  if (!s) return new OfflineNet();
  const p = await myProfile(s);
  if (!p) return new OfflineNet();
  if (game.state.name !== p.nickname) {
    game.state.name = p.nickname; // 서버 닉네임이 기준
    game.refreshNameTag();
  }
  const net = new OnlineNet(scene);
  chatUI(net, game);
  net.connect({ getToken: async () => (await getSession())?.access_token, invite: inviteCode(), map: game.mapId, ch: 1 });
  return net;
}
