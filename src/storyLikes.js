// 💗 스토리 좋아요 (관리자팀 12/23 · 서버 schema-69: story_feed 의 liked·likes, story_like, story_likers)
// - 남의 스토리: 하트 버튼(빈 하트 e-heart-empty ↔ 찬 하트 ui-heart). 누르면 바로 채우고, 실패하면 되돌리고 짧게 알림. 숫자는 안 보여 줌
// - 내 스토리: '좋아요 n' → 누른 사람 목록(닉네임 data-raw · 시간은 시 단위). 0명이면 안내
// - 연달아 눌러도 꼬이지 않게 서버에 on: true/false 를 꼭 보냄 · 처리 중인 스토리는 다시 안 보냄
// - 하트를 눌러도 카드·보기 창이 같이 열리거나 닫히지 않게 (click 은 likeClick 이 먼저 받고 true 를 돌려줌)
// - 푸시·알림은 없음 (이번 범위 밖)
import { getSession, rpc } from './auth.js';
import { esc, raw } from './phoneKit.js';

async function call(fn, body) {
  const s = await getSession();
  if (!s) return { error: 'auth' };
  try {
    const r = await rpc(s, fn, body);
    return r ?? { error: 'empty' };
  } catch (e) {
    return { error: String(e?.message || 'server') };
  }
}

// 서버 대신 쓸 함수 (개발 mock·가짜 응답 시험) — setLikeServer({ like(id,on), likers(id) })
const realServer = {
  like: (id, on) => call('story_like', { id, on }),
  likers: (id) => call('story_likers', { id }),
};
let server = realServer;
export const setLikeServer = (s) => (server = { ...realServer, ...s }); // 빈 값이면 진짜 서버로 되돌아감
// 개발 mock(혼자 하기): 이 기기 안에서만 켜고 끔 (서버 없음)
export function mockLikeServer() {
  return {
    like: async (id, on) => ({ ok: true, liked: on }),
    likers: async () => [
      { uid: 'm-mimi', nick: '미미', hour: new Date(Date.now() - 3600e3).toISOString() },
      { uid: 'm-hana', nick: '하나', hour: new Date(Date.now() - 3 * 3600e3).toISOString() },
    ],
  };
}

const ERR = {
  auth: '로그인하면 좋아요를 누를 수 있어요',
  not_found: '지금은 볼 수 없는 스토리예요',
  own_story: '내 스토리에는 누를 수 없어요',
  too_many: '오늘은 좋아요를 너무 많이 눌렀어요 · 내일 다시',
};
const errText = (e) => ERR[e] || '좋아요를 못 보냈어요 · 잠시 뒤 다시';
const HEART = { off: '/icons/e-heart-empty.webp', on: '/icons/ui-heart.webp' };
const pending = new Set(); // 서버로 보내는 중인 스토리 id

// 시각: 서버가 시 단위(hour)로 줌 → '오후 3시쯤' (분은 안 보여 줌)
export function hourText(h) {
  const d = new Date(h);
  if (isNaN(d)) return '';
  const today = new Date().toDateString() === d.toDateString();
  const t = d.getHours();
  return `${today ? '' : '어제 '}${t < 12 ? '오전' : '오후'} ${t % 12 || 12}시쯤`;
}

// 버튼 HTML — 남의 스토리 = 하트 · 내 스토리 = '좋아요 n' (likes 가 null 이면 0)
export function likeHtml(s, cls = '') {
  if (!s?.id) return '';
  if (s.mine) return `<button type="button" class="lk-cnt ${cls}" data-likers="${esc(s.id)}"><img src="${HEART.on}" alt="" draggable="false"><span>좋아요 ${Number(s.likes) || 0}</span></button>`;
  const on = !!s.liked;
  return `<button type="button" class="lk-btn ${cls}${on ? ' on' : ''}" data-like="${esc(s.id)}" aria-pressed="${on}" aria-label="${on ? '좋아요 취소' : '좋아요'}"><img src="${on ? HEART.on : HEART.off}" alt="" draggable="false"></button>`;
}

function paintBtn(s) {
  for (const b of document.querySelectorAll(`[data-like="${CSS.escape(String(s.id))}"]`)) {
    b.classList.toggle('on', !!s.liked);
    b.classList.toggle('busy', pending.has(s.id));
    b.setAttribute('aria-pressed', String(!!s.liked));
    b.setAttribute('aria-label', s.liked ? '좋아요 취소' : '좋아요');
    const im = b.querySelector('img');
    if (im) im.src = s.liked ? HEART.on : HEART.off;
    if (s.liked) b.classList.remove('pop'), void b.offsetWidth, b.classList.add('pop');
  }
}

async function toggle(s, game) {
  if (pending.has(s.id)) return;
  const want = !s.liked;
  pending.add(s.id);
  s.liked = want; // 바로 채움
  paintBtn(s);
  const r = await server.like(s.id, want).catch(() => ({ error: 'server' }));
  pending.delete(s.id);
  if (r?.error || !r?.ok) {
    s.liked = !want; // 되돌림
    if (r?.error === 'not_found') s.gone = true;
    paintBtn(s);
    game?.toast?.(errText(r?.error));
    return;
  }
  s.liked = !!r.liked;
  paintBtn(s);
}

// 누른 사람 목록 (내 스토리만 — 서버도 주인에게만 줌)
export async function openLikers(s, game) {
  document.getElementById('lk-sheet')?.remove();
  ensureCss();
  const el = document.createElement('div');
  el.id = 'lk-sheet';
  el.innerHTML = `<div class="lk-box"><div class="lk-head"><b><img src="${HEART.on}" alt="">좋아요</b><button type="button" class="lk-x" data-a="close" aria-label="닫기">✕</button></div><div class="lk-list"><p class="lk-empty">불러오는 중…</p></div></div>`;
  document.body.appendChild(el);
  const close = () => (el.remove(), removeEventListener('keydown', onKey, true));
  const onKey = (e) => e.code === 'Escape' && (e.stopImmediatePropagation(), close());
  addEventListener('keydown', onKey, true);
  el.onclick = (e) => {
    e.stopPropagation();
    if (e.target === el || e.target.closest('[data-a="close"]')) close();
  };
  const r = await server.likers(s.id).catch(() => ({ error: 'server' }));
  if (!el.isConnected) return;
  const box = el.querySelector('.lk-list');
  if (!Array.isArray(r)) return (box.innerHTML = `<p class="lk-empty">${esc(r?.error === 'not_found' ? '지금은 볼 수 없는 스토리예요' : '목록을 못 불러왔어요 · 잠시 뒤 다시')}</p>`);
  s.likes = r.length; // 목록이 더 새것
  for (const b of document.querySelectorAll(`[data-likers="${CSS.escape(String(s.id))}"] span`)) b.textContent = `좋아요 ${r.length}`;
  box.innerHTML = r.length
    ? r.map((p) => `<div class="lk-row"><b>${raw(p.nick || '갸루')}</b><small>${esc(hourText(p.hour))}</small></div>`).join('')
    : '<p class="lk-empty">아직 좋아요가 없어요<br><small>친구들이 하트를 누르면 여기에 보여요</small></p>';
}

// click 위임: 하트·좋아요 n 을 눌렀으면 처리하고 true (부르는 쪽은 바로 return — 카드가 같이 열리지 않게)
export function likeClick(e, findStory, game) {
  const b = e.target.closest?.('[data-like],[data-likers]');
  if (!b) return false;
  e.stopPropagation();
  e.preventDefault();
  const s = findStory(b.dataset.like || b.dataset.likers);
  if (!s) return true;
  if (b.dataset.likers) openLikers(s, game);
  else toggle(s, game);
  return true;
}

const CSS_TEXT = `
.lk-btn{position:relative;display:grid;place-items:center;width:44px;height:44px;min-width:44px;padding:0;border:none;border-radius:50%;background:rgba(12,4,12,.72);box-shadow:0 2px 6px rgba(0,0,0,.35);cursor:pointer;-webkit-tap-highlight-color:transparent}
.lk-btn img{width:26px;height:26px;object-fit:contain;display:block;pointer-events:none;opacity:.92}
.lk-btn.on{background:#fff}
.lk-btn.on img{opacity:1}
.lk-btn.busy{cursor:progress}
.lk-btn.pop img{animation:lk-pop .32s ease-out}
@keyframes lk-pop{0%{transform:scale(.6)}60%{transform:scale(1.25)}100%{transform:scale(1)}}
.lk-cnt{display:inline-flex;align-items:center;gap:5px;min-height:44px;padding:0 14px;border:none;border-radius:999px;background:rgba(12,4,12,.72);color:#fff;font:inherit;font-size:13px;font-weight:800;cursor:pointer;white-space:nowrap}
.lk-cnt img{width:20px;height:20px;object-fit:contain;pointer-events:none}
.lk-cnt span{pointer-events:none}
#story-view .sv-act .lk-btn{border:2px solid #1d1418;background:#fff;padding:0;box-shadow:2px 2px 0 #1d1418}
#story-view .sv-act .lk-btn.on{background:#ffe3ef}
#story-view .sv-act .lk-cnt{border:2px solid #1d1418;background:#fff;color:#c2185b;padding:0 14px;box-shadow:2px 2px 0 #1d1418}
#story-view .sv-act{align-items:center;flex-wrap:wrap}
/* 실패 알림(toast)이 스토리 창 뒤에 가려지지 않게 — 스토리 창이 열려 있을 때만 위로 (:has 없는 옛 iOS는 그대로) */
body:has(#story-browse) #toasts,body:has(#story-view) #toasts,body:has(#lk-sheet) #toasts{z-index:100060}
#lk-sheet{position:fixed;inset:0;z-index:100050;display:flex;align-items:flex-end;justify-content:center;background:rgba(20,8,20,.5)}
#lk-sheet .lk-box{width:min(420px,100%);max-height:70vh;display:flex;flex-direction:column;background:#fff;color:#1d1418;border:2px solid #1d1418;border-bottom:none;border-radius:20px 20px 0 0;box-shadow:0 -2px 0 #1d1418;padding:12px 14px calc(14px + env(safe-area-inset-bottom))}
#lk-sheet .lk-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px}
#lk-sheet .lk-head b{display:flex;align-items:center;gap:6px;font-size:16px;color:#c2185b}
#lk-sheet .lk-head b img{width:22px;height:22px}
#lk-sheet .lk-x{width:44px;height:44px;border:none;border-radius:50%;background:#ffe3ef;color:#c2185b;font-size:16px;cursor:pointer}
#lk-sheet .lk-list{overflow:auto}
#lk-sheet .lk-row{display:flex;align-items:center;gap:10px;min-height:44px;border-bottom:1px solid #ffe0ee}
#lk-sheet .lk-row b{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px}
#lk-sheet .lk-row small{flex:none;font-size:12px;color:#9a7487}
#lk-sheet .lk-empty{margin:18px 0;text-align:center;font-size:14px;color:#7a5a6a;line-height:1.6}
#lk-sheet .lk-empty small{color:#9a7487}
`;
export function ensureCss() {
  if (document.getElementById('story-likes-css')) return;
  document.head.appendChild(Object.assign(document.createElement('style'), { id: 'story-likes-css', textContent: CSS_TEXT }));
}
