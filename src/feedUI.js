// 📰 새 소식 · 🏆 이달의 룸 (기획 24-5-1) — 서버 SQL docs/supabase-schema-34-feed-monthroom.sql (⚠️ 적용 전)
// 📢 새 소식 = [운영 소식][친구 소식] 두 탭 (기획 50 6장, 12/22) — 운영 소식·댓글·신고 서버 docs/supabase-schema-68-notices.sql (초안, 적용 전)
//   서버 함수: notice_list · notice_comments · notice_comment_add · notice_comment_delete · notice_comment_report
//   댓글은 글(notices.comments_on) + 판별 스위치 features.noticeComments 둘 다 켜져야 보임 (기본 꺼짐, 토스는 잠금)
//   화면은 이모지 대신 그림·글자
// 적용 전·서버 없음: '서버 준비 중' 안내만 (가짜 목록은 안 보여 줌)
// 서버 함수: feed_list · feed_like · feed_post · room_vote · month_rooms
import { getSession, rpc } from './auth.js';
import { trialBlocked } from './trial.js';
import { esc } from './phoneKit.js';
import { gi } from './icons.js'; // 🖼️ 소식 종류 그림 (14번 10)
import { on as featureOn } from './features.js';
import { IOS_APP, TOSS_APP } from './platform.js';
import { checkComment } from './textCheck.js'; // 서버 notice_text_check 와 같은 규칙 (관리자팀 12/22 오탐 수정)
import { blockUser } from './auth.js';

// 🧪 개발 서버 ?noticemock=1: 운영 소식·댓글 견본 (서버 schema-68 적용 전 화면 확인용, 빌드에는 안 들어감)
const MOCK = import.meta.env?.DEV && typeof location !== 'undefined' && new URLSearchParams(location.search).has('noticemock');
const MOCK_C = [{ id: 1, uid: 'mock-b', nick: '점검미나', text: '눈 내리는 방 너무 예뻐요', created_at: new Date(Date.now() - 36e5).toISOString() }, { id: 2, nick: '갸루', official: true, text: '고마워요! 겨울 소품도 곧 더 나와요', created_at: new Date(Date.now() - 18e5).toISOString() }, { id: 3, nick: '점검나', mine: true, text: '퍼 클러치 샀어요', created_at: new Date().toISOString() }];
function mockCall(fn) {
  const d = (h) => new Date(Date.now() - h * 36e5).toISOString();
  if (fn === 'notice_list') return [
    { id: 3, kind: 'event', title: '겨울 퍼 묶음이 들어왔어요', body: '퍼 레그워머 · 호피 트래퍼 · 퍼 볼레로 · 퍼 클러치를 옷가게에서 만나요.\n입어 보기는 무료예요', img: '/icons/set-winter_fur.webp', pinned: true, comments_on: true, comment_count: 3, published_at: d(2) },
    { id: 2, kind: 'maint', title: '12월 24일 새벽 점검 안내', body: '새벽 4시부터 30분 동안 서버 점검이 있어요. 점검 중에는 접속이 안 될 수 있어요', img: null, pinned: false, comments_on: false, comment_count: 0, published_at: d(26) },
    { id: 1, kind: 'update', title: '얼굴 고르기가 그림 버튼으로 바뀌었어요', body: '뷰티클리닉에서 얼굴형·눈·코·입을 내 얼굴로 보면서 골라요', img: null, pinned: false, comments_on: true, comment_count: 0, published_at: d(50) },
  ];
  if (fn === 'notice_comments') return MOCK_C;
  if (fn === 'notice_comment_report') return { ok: true, hidden: false };
  return { ok: true };
}

async function call(fn, body) {
  if (MOCK && fn.startsWith('notice_')) return mockCall(fn, body);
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
const NOT_READY = '서버 준비 중이에요. 곧 친구·모임 소식이 여기 모여요';
// 📢 운영 소식
const PLATFORM = IOS_APP ? 'ios' : TOSS_APP ? 'toss' : (import.meta.env?.VITE_FLAVOR || 'web');
const NOTICE_KIND = { update: '업데이트', maint: '점검', event: '이벤트', info: '안내' };
const NOTICE_NOT_READY = '운영 소식은 준비 중이에요. 업데이트·점검·이벤트 소식이 곧 여기에 올라와요';
const C_MAX = 100;
const C_ERR = {
  bad: '나쁜 말이 있어서 올릴 수 없어요', link: '링크·SNS 아이디는 쓸 수 없어요', private: '전화번호·주소 같은 개인정보는 쓸 수 없어요',
  too_long: `댓글은 ${C_MAX}자까지예요`, empty: '댓글을 써 주세요', rate: '댓글을 너무 자주 썼어요. 조금 뒤에 다시 써 주세요',
  daily: '오늘 댓글을 다 썼어요. 내일 다시 써 주세요', banned: '지금은 댓글을 쓸 수 없어요 (운영 정책)', closed: '이 소식은 댓글이 닫혀 있어요',
  login: '닉네임을 정하고 서버에 연결되면 쓸 수 있어요', not_ready: '댓글은 준비 중이에요', already: '이미 신고했어요', mine: '내 댓글은 신고할 수 없어요',
};
const cErr = (e) => C_ERR[e] || '잠시 뒤 다시 해 주세요';
const SEEN_KEY = 'garu-notice-seen';
const seenId = () => { try { return +localStorage.getItem(SEEN_KEY) || 0; } catch { return 0; } };
const setSeen = (id) => { try { if (id > seenId()) localStorage.setItem(SEEN_KEY, String(id)); } catch {} };
const ymd = (at) => { const d = new Date(at); return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`; };
let latestNotice = 0; // 서버에서 본 가장 새 소식 id (빨간 점)
// 안 읽은 운영 소식이 있나 (다른 화면에서 빨간 점 붙일 때)
export const noticeUnread = () => latestNotice > seenId();
export async function refreshNoticeDot() {
  const r = await call('notice_list', { p_platform: PLATFORM, lim: 1 });
  if (Array.isArray(r) && r[0]) latestNotice = Math.max(latestNotice, +r[0].id || 0);
  return noticeUnread();
}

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
      <p class="feed-sub">${esc(sub)}</p><div class="feed-list"><p class="feed-empty">불러오는 중…</p></div></div>`;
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
      list.innerHTML = `<p class="feed-empty">닉네임을 정하고 서버에 연결되면 볼 수 있어요</p>`;
      return true;
    }
    return false;
  }
  visit(owner, nick) {
    this.close();
    this.game.visitRoom(owner, nick);
  }

  // 📢 새 소식 = [운영 소식][친구 소식] (기획 50 6장)
  async openFeed(tab = 'notice') {
    const list = this.shell('새 소식', '');
    const card = this.el.querySelector('.feed-card');
    card.classList.add('feed-tabbed');
    card.querySelector('.feed-head b').innerHTML = `${gi('ui-news', '')} 새 소식`;
    const tabs = document.createElement('div');
    tabs.className = 'feed-tabs';
    tabs.innerHTML = `<button data-tab="notice">운영 소식<i class="feed-dot hidden"></i></button><button data-tab="friends">친구 소식</button>`;
    card.querySelector('.feed-sub').before(tabs);
    tabs.onclick = (e) => {
      const b = e.target.closest('[data-tab]');
      if (b && b.dataset.tab !== this.tab) this.showTab(b.dataset.tab);
    };
    refreshNoticeDot().then((u) => this.el && tabs.querySelector('.feed-dot').classList.toggle('hidden', !u || this.tab === 'notice'));
    this.showTab(tab);
  }
  showTab(tab) {
    if (!this.el) return;
    this.tab = tab;
    this.el.querySelectorAll('.feed-tabs [data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    const list = this.el.querySelector('.feed-list');
    list.onclick = null;
    list.innerHTML = '<p class="feed-empty">불러오는 중…</p>';
    if (tab === 'notice') return this.openNotices(list);
    return this.openFriends(list);
  }
  // 📢 운영 소식 (읽기는 로그인 없이도 — 서버 함수가 anon 허용)
  async openNotices(list) {
    this.el.querySelector('.feed-sub').textContent = '갸루 빌리지 운영팀이 올리는 업데이트·점검·이벤트 소식이에요';
    const rows = await call('notice_list', { p_platform: PLATFORM, lim: 30 });
    if (!this.el || this.tab !== 'notice') return;
    if (!Array.isArray(rows)) {
      list.innerHTML = `<p class="feed-empty">${rows?.error === 'not_ready' ? NOTICE_NOT_READY : rows?.error === 'login' ? '서버에 연결되면 운영 소식을 볼 수 있어요' : '잠시 뒤 다시 열어 주세요'}</p>`;
      return;
    }
    if (!rows.length) {
      list.innerHTML = '<p class="feed-empty">아직 운영 소식이 없어요</p>';
      return;
    }
    const seen = seenId();
    latestNotice = Math.max(latestNotice, ...rows.map((r) => +r.id || 0));
    setSeen(latestNotice);
    this.el.querySelector('.feed-dot')?.classList.add('hidden');
    const cOn = featureOn('noticeComments');
    list.innerHTML = rows.map((n) => `<article class="nt-card${n.pinned ? ' pinned' : ''}" data-n="${+n.id}">
      <div class="nt-top"><span class="nt-kind k-${esc(n.kind)}">${NOTICE_KIND[n.kind] || '안내'}</span>${n.pinned ? '<span class="nt-pin">고정</span>' : ''}${+n.id > seen ? '<span class="nt-new">NEW</span>' : ''}<small>${ymd(n.published_at)}</small></div>
      <b class="nt-title">${esc(n.title)}</b>
      ${n.img ? `<img class="nt-img" src="${esc(n.img)}" alt="" loading="lazy" draggable="false">` : ''}
      <p class="nt-body">${esc(n.body)}</p>
      ${cOn && n.comments_on ? `<button class="nt-cbtn" data-cmt="${+n.id}">댓글 ${+n.comment_count || 0}</button><div class="nt-cmts hidden"></div>` : ''}
    </article>`).join('') + '<p class="nt-contact">문의 · 신고는 설정 › 문의하기 또는 공식 갸루 계정 DM으로 보내 주세요</p>';
    list.onclick = (e) => {
      const b = e.target.closest('[data-cmt]');
      if (b) return this.toggleComments(b.closest('.nt-card'));
      const rp = e.target.closest('[data-rep]');
      if (rp) return this.askReport(rp);
      const why = e.target.closest('[data-why]');
      if (why) return this.reportComment(why);
      const del = e.target.closest('[data-del]');
      if (del) return this.askDelete(del);
      const yes = e.target.closest('[data-delok]');
      if (yes) return this.deleteComment(yes);
      if (e.target.closest('[data-ask-x]')) return e.target.closest('.nt-ask')?.remove();
      const blk = e.target.closest('[data-blk]');
      if (blk) return this.askBlock(blk);
      const bok = e.target.closest('[data-blkok]');
      if (bok) return this.blockAuthor(bok);
      const send = e.target.closest('[data-send]');
      if (send) return this.addComment(send.closest('.nt-card'));
    };
  }
  async toggleComments(card, force) {
    const box = card.querySelector('.nt-cmts');
    if (!force && !box.classList.contains('hidden')) return box.classList.add('hidden');
    box.classList.remove('hidden');
    box.innerHTML = '<p class="feed-empty">불러오는 중…</p>';
    const rows = await call('notice_comments', { p_notice: +card.dataset.n, p_platform: PLATFORM, lim: 50 });
    if (!box.isConnected) return;
    if (!Array.isArray(rows)) return void (box.innerHTML = `<p class="feed-empty">${cErr(rows?.error)}</p>`);
    const canWrite = !this.game.needNick && !!this.game.net?.opts;
    box.innerHTML = (rows.length ? rows.map((c) => `<div class="nt-c" data-c="${+c.id}" data-u="${esc(c.uid || '')}"><b>${c.official ? '<span class="nt-op">운영자</span>' : ''}${esc(c.nick || '이웃')}</b><span class="nt-ct">${esc(c.text)}</span><small>${ago(c.created_at)}</small>${c.mine ? `<button data-del="${+c.id}">삭제</button>` : c.official ? '' : `<button data-rep="${+c.id}">신고</button><button data-blk="${esc(c.uid || '')}" data-nick="${esc(c.nick || '')}">차단</button>`}</div>`).join('') : '<p class="feed-empty">첫 댓글을 남겨 봐요</p>') +
      (canWrite ? `<div class="nt-write"><input maxlength="${C_MAX}" placeholder="댓글 ${C_MAX}자 · 링크·연락처는 못 써요" enterkeyhint="send"><button data-send="1">등록</button></div>` : '<p class="nt-need">닉네임을 정하면 댓글을 쓸 수 있어요</p>');
    const inp = box.querySelector('.nt-write input');
    if (inp) inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); this.addComment(card); } };
    const cnt = card.querySelector('.nt-cbtn');
    if (cnt) cnt.textContent = `댓글 ${rows.length}`;
  }
  async addComment(card) {
    const inp = card.querySelector('.nt-write input');
    const text = String(inp?.value || '').trim();
    const bad = checkComment(text); // 화면에서 먼저 거름 (진짜 검사는 서버)
    if (bad) return this.game.toast(cErr(bad));
    if (trialBlocked((t) => this.game.toast(t), '댓글을 쓸')) return;
    const r = await call('notice_comment_add', { p_notice: +card.dataset.n, p_text: text, p_platform: PLATFORM });
    if (!r?.ok) return this.game.toast(cErr(r?.error));
    this.toggleComments(card, true);
  }
  // 확인·신고 이유는 댓글 아래 작은 줄로 (토스 웹뷰에서 confirm·prompt 창이 막힐 수 있어서)
  ask(btn, html) {
    const row = btn.closest('.nt-c');
    row.parentElement.querySelectorAll('.nt-ask').forEach((x) => x.remove());
    row.insertAdjacentHTML('afterend', `<div class="nt-ask">${html}<button data-ask-x="1">그만두기</button></div>`);
  }
  askDelete(btn) {
    this.ask(btn, `<span>내 댓글을 지울까요?</span><button class="on" data-delok="${+btn.dataset.del}">지우기</button>`);
  }
  askReport(btn) {
    this.ask(btn, `<span>신고 이유</span>${['욕설', '개인정보', '광고', '기타'].map((w) => `<button data-why="${w}" data-id="${+btn.dataset.rep}">${w}</button>`).join('')}`);
  }
  // 🚫 차단 (Apple 1.2) — 기존 차단(blocks 표, 친구·DM 과 같은 차단)을 쓰고, 그 사람 댓글은 바로 화면에서 지움
  askBlock(btn) {
    if (!btn.dataset.blk) return this.game.toast('지금은 차단할 수 없어요');
    this.ask(btn, `<span>${esc(btn.dataset.nick || '이 사람')} 님을 차단할까요? 댓글·DM·친구 신청이 서로 안 보여요</span><button class="on" data-blkok="${esc(btn.dataset.blk)}">차단</button>`);
  }
  async blockAuthor(btn) {
    const uid = btn.dataset.blkok, s = await getSession();
    if (!s) return this.game.toast(cErr('login'));
    const err = await blockUser(s, uid);
    if (err) return this.game.toast('차단하지 못했어요. 잠시 뒤 다시 해 주세요');
    this.el?.querySelectorAll(`.nt-c[data-u="${CSS.escape(uid)}"]`).forEach((x) => x.remove());
    btn.closest('.nt-ask')?.remove();
    this.game.toast('차단했어요. 설정 › 차단 목록에서 풀 수 있어요');
  }
  async deleteComment(btn) {
    const r = await call('notice_comment_delete', { p_id: +btn.dataset.delok });
    if (!r?.ok) return this.game.toast(cErr(r?.error));
    this.toggleComments(btn.closest('.nt-card'), true);
  }
  async reportComment(btn) {
    const id = +btn.dataset.id, ask = btn.closest('.nt-ask');
    const r = await call('notice_comment_report', { p_id: id, p_reason: btn.dataset.why });
    ask?.remove();
    if (!r?.ok) return this.game.toast(cErr(r?.error));
    this.game.toast(r.hidden ? '신고했어요. 이 댓글은 숨겨졌고 운영자가 확인해요' : '신고했어요. 운영자가 확인할게요');
    if (r.hidden) this.el?.querySelector(`.nt-c[data-c="${id}"]`)?.remove();
  }
  // 👭 친구 소식 (예전 새 소식)
  async openFriends(list) {
    this.el.querySelector('.feed-sub').textContent = '친구·모임 멤버의 최근 7일 활동이에요. 내 활동 공개는 설정에서 바꿀 수 있어요';
    if (this.needServer(list)) return;
    const rows = await call('feed_list', { lim: 40 });
    if (!this.el || this.tab !== 'friends') return;
    if (!Array.isArray(rows)) {
      list.innerHTML = `<p class="feed-empty">${rows?.error === 'not_ready' ? NOT_READY : '잠시 뒤 다시 열어 주세요'}</p>`;
      return;
    }
    if (!rows.length) {
      list.innerHTML = '<p class="feed-empty">아직 친구 소식이 없어요. 친구를 사귀거나 모임에 들어가 봐요</p>';
      return;
    }
    list.innerHTML = rows.map((r) => {
      const [ic, text] = (KIND[r.kind] || (() => [gi('ui-news', ''), '새 기록']))(r.payload || {});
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
      if (!r?.ok) return this.game.toast('잠시 뒤 다시 해 주세요');
      const n = parseInt(lk.textContent.replace(/\D/g, ''), 10) || 0;
      lk.classList.toggle('on', r.liked);
      lk.innerHTML = `${gi('ui-like', '')} ${Math.max(0, n + (r.liked ? 1 : -1))}`;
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
      not_public: '공개 방만 투표할 수 있어요',
      mine: '내 방에는 투표할 수 없어요',
      login: '✏️ 닉네임을 정하면 투표할 수 있어요',
    };
    if (r?.ok) return this.game.toast(`🏆 투표했어요! 오늘 남은 표 ${r.left ?? 0}개`);
    this.game.toast(msg[r?.error] || '잠시 뒤 다시 해 주세요 🥲');
  }
}
