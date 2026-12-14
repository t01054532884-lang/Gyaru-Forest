// 👀 스토리 구경하기 (제작자 12/14 — 개발 2팀): 하단 바 ➕ 스토리 시트에서 열어요
// 1팀이 방 위 '내 스토리' 줄을 빼서, 친구·모임 스토리를 보는 입구가 여기로 와요
// 24시간 스토리(story_feed) → [💞 친구]·[🎀 모임] 탭으로 나눠요 (서버가 관계를 안 줘서: 친구 목록 · 내 모임 멤버로 나눔)
// 한 사람을 누르면 1팀 스토리 보기 창(home.stories.view — 넘기기·지우기·신고 그대로)
import { storyFeed } from './homeNet.js';
import { esc } from './phoneKit.js';
import { demoStoryFeed } from './dmApi.js';
import { faceImg, badgeImg } from './avatarArt.js'; // 🖼️ 친구 코디 얼굴 · 모임 배지 그림 // 📸 스크린샷 장면 (?shot=story)

const CSS = `
#story-browse{position:fixed;inset:0;z-index:23;background:rgba(60,30,60,.4);display:grid;place-items:center;padding:12px;padding-bottom:calc(12px + var(--bar-lift,0px))}
#story-browse .sb-box{width:min(420px,100%);max-height:calc(100vh - 40px);overflow:auto;background:var(--hp-b,#fff7fb);color:var(--hp-ink,#5a2a44);border:4px solid var(--hp-c,#ffb3d6);border-radius:22px;padding:14px}
#story-browse .sb-head{display:flex;align-items:center;gap:8px;margin-bottom:10px}
#story-browse .sb-head b{flex:1;font-size:17px}
#story-browse .x{border:none;background:#ffe3f0;color:#b3306e;width:34px;height:34px;border-radius:50%;font-size:15px;cursor:pointer}
#story-browse .sb-tabs{display:flex;gap:6px;margin-bottom:8px}
#story-browse .sb-tabs button{flex:1;border:2px solid #ffb3d6;background:#fff;color:#b3306e;border-radius:999px;padding:8px;font-weight:800;font-size:14px;cursor:pointer}
#story-browse .sb-tabs button.on{background:#ff4fa0;border-color:#ff4fa0;color:#fff}
#story-browse .sb-chips{display:flex;gap:6px;overflow-x:auto;padding-bottom:6px;margin-bottom:4px}
#story-browse .sb-chips button{flex:none;border:1.5px solid #ffcfe4;background:#fff;color:#8a4a6a;border-radius:999px;padding:4px 10px;font-size:12px;font-weight:700;cursor:pointer}
#story-browse .sb-chips button.on{background:#ffe3f0;border-color:#ff7fbf;color:#b3306e}
#story-browse .sb-row{display:flex;align-items:center;gap:10px;width:100%;border:none;background:#fff;border-radius:16px;padding:8px 10px;margin-bottom:6px;cursor:pointer;text-align:left;color:inherit;font:inherit;box-shadow:0 1px 0 #ffd6ea}
#story-browse .ring{flex:none;width:46px;height:46px;border-radius:50%;padding:3px;background:#e8d8e0;display:grid;place-items:center}
#story-browse .sb-row.unseen .ring{background:conic-gradient(#ff4fa0,#ffb36b,#b58cff,#ff4fa0)}
#story-browse .ring i{width:100%;height:100%;border-radius:50%;background:#fff;display:grid;place-items:center;font-style:normal;font-size:20px;overflow:hidden}
#story-browse .sb-nm{flex:1;min-width:0}
#story-browse .sb-nm b{display:block;font-size:14px}
#story-browse .sb-nm small{display:block;font-size:11px;opacity:.7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#story-browse .sb-new{font-size:11px;font-weight:800;color:#ff4fa0;white-space:nowrap}
#story-browse .sb-empty{text-align:center;padding:26px 8px;font-size:14px;opacity:.85;line-height:1.6}
#story-browse .sb-empty button{margin-top:10px;border:none;background:#ff4fa0;color:#fff;border-radius:999px;padding:8px 16px;font-weight:800;cursor:pointer}
`;

// 개발 mock(혼자 하기): 가짜 스토리 몇 개 (친구 미미·채아, 모임 하나·소라)
function mockFeed(api) {
  const h = Date.now() - 3600e3;
  return [
    { id: 'ms1', owner: 'm-mimi', nick: '미미', kind: 'mood', emoji: '🥰', pose: 'cafe', text: '오늘 카페 투어 중~', hour: h, seen: false },
    { id: 'ms2', owner: 'm-mimi', nick: '미미', kind: 'text', text: '새 네일 했어 💅 완전 맘에 들어', hour: h - 7200e3, seen: false },
    { id: 'ms3', owner: 'm-hana', nick: '하나', kind: 'text', text: '과제 끝!! 다들 화이팅 🔥', hour: h, seen: false },
    { id: 'ms4', owner: 'm-sora', nick: '소라', kind: 'mood', emoji: '😴', pose: 'sleep', text: '', hour: h - 3600e3, seen: true },
    { id: 'ms5', owner: 'm-chae', nick: '채아', kind: 'mood', emoji: '✨', pose: 'shop', text: '쇼핑 다녀옴', hour: h - 10800e3, seen: true },
  ].map((s) => ({ ...s, mine: s.owner === api.me }));
}

export async function openStoryBrowse(game) {
  document.getElementById('story-browse')?.remove();
  if (!document.getElementById('story-browse-css')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'story-browse-css', textContent: CSS }));
  const api = game.phone?.api;
  const mock = api?.kind === 'mock';
  const el = document.createElement('div');
  el.id = 'story-browse';
  el.innerHTML = '<div class="sb-box"><div class="sb-head"><b>👀 스토리 구경하기</b><button class="x" data-a="close" aria-label="닫기">✕</button></div><div class="sb-body"><div class="sb-empty">불러오는 중…</div></div></div>';
  document.body.appendChild(el);
  const body = el.querySelector('.sb-body');
  const st = { tab: 'friend', group: 'all' };
  const onKey = (e) => {
    if (e.code === 'Escape' && !document.getElementById('story-view')) {
      e.stopImmediatePropagation();
      close();
    }
  };
  const close = () => {
    el.remove();
    obs.disconnect();
    removeEventListener('keydown', onKey, true);
  };
  addEventListener('keydown', onKey, true);
  // 1팀 보기 창이 닫히면 '봤어요' 표시 다시 그리기
  const obs = new MutationObserver(() => {
    if (!document.getElementById('story-view') && st.viewing) {
      st.viewing = false;
      paint();
    }
  });
  obs.observe(document.body, { childList: true });

  // 온라인이 아니면 (닉네임 전 · 서버 없음) 안내만
  if (!mock && !game.net?.ws) {
    body.innerHTML = `<div class="sb-empty">친구·모임 스토리는 서버에 연결되면 볼 수 있어요 💗${game.needNick ? '<br/><button data-a="nick">✏️ 닉네임 정하기</button>' : ''}</div>`;
  } else {
    // 스토리 · 친구 · 내 모임 멤버 한꺼번에
    const [feed, friends, groups] = await Promise.all([
      api?.demo ? demoStoryFeed(api.me) : mock ? mockFeed(api) : storyFeed().catch(() => []),
      api?.friends ? api.friends().catch(() => []) : Promise.resolve((game.friends?.list || []).map((f) => ({ uid: f.uid }))),
      api?.groupsMine ? api.groupsMine().catch(() => []) : Promise.resolve([]),
    ]);
    if (!el.isConnected) return;
    st.friendSet = new Set((Array.isArray(friends) ? friends : []).map((f) => f.uid));
    for (const f of game.friends?.list || []) st.friendSet.add(f.uid);
    st.groups = Array.isArray(groups) ? groups : [];
    const mem = await Promise.all(st.groups.map((g) => api.groupMembers(g.id).catch(() => [])));
    if (!el.isConnected) return;
    st.groupOf = new Map(); // uid → [모임]
    st.groups.forEach((g, i) => {
      for (const m of Array.isArray(mem[i]) ? mem[i] : []) {
        if (m.me || m.uid === api?.me) continue;
        if (!st.groupOf.has(m.uid)) st.groupOf.set(m.uid, []);
        st.groupOf.get(m.uid).push(g);
      }
    });
    // 사람별로 묶기 (최신 먼저)
    const by = new Map();
    for (const s of Array.isArray(feed) ? feed : []) {
      if (!by.has(s.owner)) by.set(s.owner, { uid: s.owner, nick: s.nick, mine: !!s.mine, list: [] });
      by.get(s.owner).list.push(s);
    }
    st.people = [...by.values()];
  }
  const unseen = (p) => p.list.some((s) => !s.seen && !s.mine);
  const ago = (t) => {
    const m = Math.max(1, Math.round((Date.now() - new Date(t).getTime()) / 60000));
    return m < 60 ? `${m}분 전` : `${Math.round(m / 60)}시간 전`;
  };
  const preview = (s) => (s.text ? s.text : s.path ? '📸 사진' : s.kind === 'mood' ? `${s.emoji || ''} 기분` : '스토리');
  function paint() {
    if (!st.people) return;
    const mine = st.people.find((p) => p.mine);
    let list = st.people.filter((p) => !p.mine);
    if (st.tab === 'friend') list = list.filter((p) => st.friendSet.has(p.uid));
    else list = list.filter((p) => st.groupOf.has(p.uid) && (st.group === 'all' || st.groupOf.get(p.uid).some((g) => g.id === st.group)));
    list.sort((a, b) => unseen(b) - unseen(a) || new Date(b.list[0].hour) - new Date(a.list[0].hour));
    const row = (p) => {
      const sub = [p.list.length > 1 ? `${p.list.length}개` : '', ago(p.list[0].hour), preview(p.list[0])].filter(Boolean).join(' · ');
      const gs = st.tab === 'group' ? st.groupOf.get(p.uid) || [] : [];
      const tag = gs.map((g) => g.name).join(' · ');
      return `<button class="sb-row${unseen(p) ? ' unseen' : ''}" data-u="${esc(p.uid)}"><span class="ring"><i>${faceImg(p.mine ? 'me' : p.uid)}</i></span><span class="sb-nm"><b>${esc(p.mine ? '내 스토리' : p.nick || '친구')}</b><small>${gs.length ? badgeImg(gs[0], 'av-mini') : ''}${esc(tag ? `${tag} · ${sub}` : sub)}</small></span>${unseen(p) ? '<span class="sb-new">NEW</span>' : ''}</button>`;
    };
    const nF = st.people.filter((p) => !p.mine && st.friendSet.has(p.uid)).length, nG = st.people.filter((p) => !p.mine && st.groupOf.has(p.uid)).length;
    body.innerHTML = `<div class="sb-tabs"><button data-t="friend" class="${st.tab === 'friend' ? 'on' : ''}">💞 친구 ${nF || ''}</button><button data-t="group" class="${st.tab === 'group' ? 'on' : ''}">🎀 모임 ${nG || ''}</button></div>
      ${st.tab === 'group' && st.groups.length > 1 ? `<div class="sb-chips"><button data-g="all" class="${st.group === 'all' ? 'on' : ''}">전체</button>${st.groups.map((g) => `<button data-g="${esc(g.id)}" class="${st.group === g.id ? 'on' : ''}">${badgeImg(g, 'av-mini')}${esc(g.name)}</button>`).join('')}</div>` : ''}
      ${mine ? row(mine) : ''}
      ${list.map(row).join('') || `<div class="sb-empty">아직 올라온 스토리가 없어요 🌙${st.tab === 'group' && !st.groups.length ? '<br/>모임에 들어가면 모임 사람들 스토리도 여기 보여요' : ''}<br/><button data-a="new">➕ 내 스토리 올리기</button></div>`}`;
  }
  paint();
  el.onclick = (e) => {
    if (e.target === el) return close();
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'close') return close();
    if (a === 'new') return close(), game.openStory?.('mood');
    if (a === 'nick') return close(), game.nickUI?.open();
    const t = e.target.closest('[data-t]')?.dataset.t;
    if (t) return (st.tab = t), paint();
    const g = e.target.closest('[data-g]')?.dataset.g;
    if (g) return (st.group = g), paint();
    const u = e.target.closest('[data-u]')?.dataset.u;
    if (u) {
      const ui = game.home?.stories;
      const p = st.people.find((x) => x.uid === u);
      if (!ui?.view || !p) return;
      ui.people = [p]; // 1팀 보기 창은 people[i] 를 봐요 — 이 사람만 넘겨 줌
      st.viewing = true;
      ui.view(0, 0);
    }
  };
}
