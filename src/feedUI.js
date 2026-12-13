// 📰 새 소식 · 🏆 이달의 룸 (기획 24-5-1) — 서버 SQL docs/supabase-schema-34-feed-monthroom.sql (⚠️ 적용 전)
// 적용 전·서버 없음: '서버 준비 중' 안내만 (가짜 목록은 안 보여 줌)
// 서버 함수: feed_list · feed_like · feed_post · room_vote · month_rooms
import { getSession, rpc } from './auth.js';
import { trialBlocked } from './trial.js';
import { esc } from './phoneKit.js';
import { gi } from './icons.js'; // 🖼️ 소식 종류 그림 (14번 10)

async function call(fn, body) {
  const s = await getSession();
  if (!s) return { error: 'login' };
  try {
    return await rpc(s, fn, body);
  } catch (e) {
    return { error: /Could not find|does not exist|schema cache/i.test(e?.message || '') ? 'not_ready' : 'server' };
  }
}

// 다른 곳에서 내 활동 올릴 때 (방 저장·새 옷·출석·사진). 서버 준비 전엔 조용히 실패
export const feedPost = (kind, payload = {}) => call('feed_post', { kind, payload }).catch(() => null);

const KIND = {
  room_save: (p) => [gi('ui-roomsave', '🎀'), `방을 새로 꾸몄어요${p.name ? ` · ${p.name}` : ''}`],
  new_cloth: (p) => [gi('ui-newcloth', '👗'), `새 옷을 샀어요${p.item ? ` · ${p.item}` : ''}`],
  attendance: (p) => [gi('ui-attendance', '📅'), `출석 ${p.days || 1}일째!`],
  voted: () => [gi('ui-vote', '🏆'), '이달의 룸 투표를 받았어요'],
  photo: () => [gi('ui-photo', '📸'), '사진을 올렸어요'],
  month_room: (p) => [gi('ui-monthroom', '👑'), `${p.ym || '지난달'} 이달의 룸 ${p.rank}위!`],
};
const ago = (at) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(at).getTime()) / 60000));
  return m < 1 ? '방금' : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : `${Math.floor(m / 1440)}일 전`;
};
const NOT_READY = '🛠️ 서버 준비 중이에요. 곧 친구·모임 소식이 여기 모여요!';

export class FeedUI {
  constructor(game) {
    this.game = game;
    this.el = null;
  }
  shell(title, sub) {
    this.close();
    const el = document.createElement('div');
    el.className = 'feed-bg';
    el.innerHTML = `<div class="feed-card" role="dialog" aria-label="${esc(title)}"><div class="feed-head"><b>${esc(title)}</b><button class="x" data-close>✕</button></div>
      <p class="feed-sub">${esc(sub)}</p><div class="feed-list"><p class="feed-empty">불러오는 중… 💗</p></div></div>`;
    el.addEventListener('click', (e) => {
      if (e.target === el || e.target.closest('[data-close]')) this.close();
    });
    this.onKey = (e) => {
      if (e.code === 'Escape') {
        e.stopImmediatePropagation();
        this.close();
      }
    };
    addEventListener('keydown', this.onKey, true);
    document.body.appendChild(el);
    this.el = el;
    return el.querySelector('.feed-list');
  }
  close() {
    this.el?.remove();
    this.el = null;
    if (this.onKey) removeEventListener('keydown', this.onKey, true);
  }
  needServer(list) {
    if (this.game.needNick || !this.game.net?.opts) {
      list.innerHTML = `<p class="feed-empty">✏️ 닉네임을 정하고 서버에 연결되면 볼 수 있어요</p>`;
      return true;
    }
    return false;
  }
  visit(owner, nick) {
    this.close();
    this.game.visitRoom(owner, nick);
  }

  // 📰 새 소식
  async openFeed() {
    const list = this.shell('📰 새 소식', '친구·모임 멤버의 최근 7일 활동이에요. 내 활동 공개는 ⚙️ 설정에서 바꿀 수 있어요.');
    if (this.needServer(list)) return;
    const rows = await call('feed_list', { lim: 40 });
    if (!this.el) return;
    if (!Array.isArray(rows)) {
      list.innerHTML = `<p class="feed-empty">${rows?.error === 'not_ready' ? NOT_READY : '잠시 뒤 다시 열어 주세요 🥲'}</p>`;
      return;
    }
    if (!rows.length) {
      list.innerHTML = '<p class="feed-empty">아직 새 소식이 없어요. 친구를 사귀거나 모임에 들어가 봐요 💞</p>';
      return;
    }
    list.innerHTML = rows.map((r) => {
      const [ic, text] = (KIND[r.kind] || (() => ['✨', '새 기록']))(r.payload || {});
      return `<div class="feed-row" data-id="${r.id}"><span class="feed-ic">${ic}</span><div class="feed-txt"><b>${esc(r.nick || '이웃')}</b> ${esc(text)}<small>${ago(r.at)}</small></div>
        <button class="feed-like ${r.liked ? 'on' : ''}" data-like="${r.id}">${gi('ui-like', '💗')} ${r.likes || 0}</button>
        ${r.mine ? '' : `<button class="feed-go" data-go="${esc(r.uid)}" data-nick="${esc(r.nick || '')}">${gi('ui-visit', '🏠')}</button>`}</div>`;
    }).join('');
    list.onclick = async (e) => {
      const go = e.target.closest('[data-go]');
      if (go) return this.visit(go.dataset.go, go.dataset.nick);
      const lk = e.target.closest('[data-like]');
      if (!lk) return;
      const r = await call('feed_like', { id: +lk.dataset.like });
      if (!r?.ok) return this.game.toast('잠시 뒤 다시 해 주세요 🥲');
      const n = parseInt(lk.textContent.replace(/\D/g, ''), 10) || 0;
      lk.classList.toggle('on', r.liked);
      lk.textContent = `💗 ${Math.max(0, n + (r.liked ? 1 : -1))}`;
    };
  }

  // 🏆 이달의 룸 — 처음엔 'TOP 10' 대신 '이번 달 인기 방 모아 보기'
  async openMonthRoom() {
    const now = new Date();
    const list = this.shell(`🏆 이달의 룸 · ${now.getMonth() + 1}월`, '이번 달 인기 방 모아 보기예요. 공개 방에 놀러 가서 [🏆 투표] (하루 3표 · 같은 방 하루 1표). 매달 1일에 지난달 TOP 10 발표!');
    if (this.needServer(list)) return;
    const rows = await call('month_rooms', {});
    if (!this.el) return;
    if (!Array.isArray(rows)) {
      list.innerHTML = `<p class="feed-empty">${rows?.error === 'not_ready' ? '🛠️ 서버 준비 중이에요. 곧 이번 달 인기 방이 여기 모여요!' : '잠시 뒤 다시 열어 주세요 🥲'}</p>`;
      return;
    }
    if (!rows.length) {
      list.innerHTML = '<p class="feed-empty">아직 이번 달 투표가 없어요. 💞 이웃 둘러보기에서 예쁜 방에 첫 표를 줘 봐요!</p>';
      return;
    }
    const medal = (i) => ['🥇', '🥈', '🥉'][i] || `${i + 1}`;
    list.innerHTML = rows.map((r, i) => `<div class="feed-row"><span class="feed-ic feed-rank">${medal(i)}</span><div class="feed-txt"><b>${esc(r.name || '리본룸')}</b> · ${esc(r.nick || '')}<small>🏆 ${r.votes}표${r.voted_today ? ' · 오늘 투표함' : ''}</small></div>
      <button class="feed-go" data-go="${esc(r.owner)}" data-nick="${esc(r.nick || '')}">🏠 놀러 가기</button></div>`).join('');
    list.onclick = (e) => {
      const go = e.target.closest('[data-go]');
      if (go) this.visit(go.dataset.go, go.dataset.nick);
    };
  }

  // 놀러 간 방에서 [🏆 투표]
  async vote(owner) {
    if (!owner || trialBlocked((t) => this.game.toast(t), '투표할')) return;
    const r = await call('room_vote', { owner });
    const msg = {
      not_ready: '🛠️ 이달의 룸 투표는 서버 준비 중이에요',
      already: '🏆 이 방엔 오늘 이미 투표했어요',
      no_votes: '🏆 오늘 3표를 다 썼어요. 내일 또 투표해요!',
      not_public: '🔒 공개 방만 투표할 수 있어요',
      mine: '내 방에는 투표할 수 없어요',
      login: '✏️ 닉네임을 정하면 투표할 수 있어요',
    };
    if (r?.ok) return this.game.toast(`🏆 투표했어요! 오늘 남은 표 ${r.left ?? 0}개`);
    this.game.toast(msg[r?.error] || '잠시 뒤 다시 해 주세요 🥲');
  }
}
