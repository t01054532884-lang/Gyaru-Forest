// 👀 스토리 구경하기 (제작자 12/14 — 개발 2팀): 하단 바 ➕ 스토리 시트에서 열어요
// 1팀이 방 위 '내 스토리' 줄을 빼서, 친구·모임 스토리를 보는 입구가 여기로 와요
// 24시간 스토리(story_feed) → [💞 친구]·[🎀 모임] 탭으로 나눠요 (서버가 관계를 안 줘서: 친구 목록 · 내 모임 멤버로 나눔)
// 한 사람을 누르면 1팀 스토리 보기 창(home.stories.view — 넘기기·지우기·신고 그대로)
import { storyFeed } from './homeNet.js';
import { esc, raw } from './phoneKit.js';
import { likeHtml, likeClick, ensureCss as likeCss, setLikeServer, mockLikeServer } from './storyLikes.js'; // 💗 좋아요 (schema-69, 12/23)
import { demoStoryFeed } from './dmApi.js';
import { badgeImg, storyCardUrl, storyBgUrl, prefetchLooks } from './avatarArt.js';
import { signedUrls } from './photoUpload.js'; // 사진 스토리 = 올린 사진 (1팀 보기 창과 같은 서명 주소) // 🖼️ 친구 코디 얼굴 · 모임 배지 그림 // 📸 스크린샷 장면 (?shot=story)

// 50번 (제작자 12/22 "스토리가 AI 티가 난다"): 흰 둥근 줄 목록 → 살짝 기운 사진 카드 더미
// · 판은 검정 + 핫핑크 (연분홍 X) · 무늬는 CSS·SVG로 직접 그린 호피 점 (그림 생성 없음)
// · 카드 = 그 사람 최근 스토리 한 장 (사진이면 사진, 기분·글이면 코디 그림) · 이름·시각·한 줄 글은 사진 위 (아래쪽 어둡게 깔아 읽기)
// · 모서리 = 기분 이모지 스티커(이용자가 고른 것) · 장 수 · NEW 테이프 · 안 본 것은 핫핑크 테두리, 본 것은 흰 테두리
const LEO = "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><g fill='none' stroke='%23ff2e93' stroke-width='4' stroke-linecap='round' opacity='.16'><path d='M14 18c6-6 15-4 17 3'/><path d='M60 10c7 2 9 10 4 15'/><path d='M96 22c-5 6-3 14 4 16'/><path d='M30 60c-6 4-5 13 2 15'/><path d='M74 54c6-5 15-2 16 5'/><path d='M104 78c-7 0-11 8-6 13'/><path d='M18 100c5 5 14 4 16-3'/><path d='M60 96c6-4 14 0 13 7'/></g><g fill='%23ff2e93' opacity='.12'><circle cx='24' cy='24' r='3'/><circle cx='66' cy='18' r='2.5'/><circle cx='100' cy='30' r='3'/><circle cx='36' cy='68' r='2.5'/><circle cx='82' cy='62' r='3'/><circle cx='100' cy='86' r='2.5'/><circle cx='26' cy='104' r='3'/><circle cx='68' cy='102' r='2.5'/></g></svg>\")";
const CSS = `
#story-browse{position:fixed;inset:0;z-index:23;background:rgba(20,8,16,.55);display:grid;place-items:center;padding:12px;padding-bottom:calc(12px + var(--bar-lift,0px))}
#story-browse .sb-box{width:min(440px,100%);max-height:calc(100vh - 40px);overflow:auto;background:${LEO} 0 0/120px 120px,#17101a;color:#fff;border:2px solid #ff2e93;border-radius:20px;padding:14px 12px 20px;box-shadow:0 10px 30px rgba(0,0,0,.45)}
#story-browse .sb-head{display:flex;align-items:flex-end;gap:8px;margin:0 4px 10px}
#story-browse .sb-head b{font-size:22px;font-weight:900;letter-spacing:-.5px;line-height:1}
#story-browse .sb-head small{flex:1;font-size:11px;color:#ffb3d6;opacity:.8;padding-bottom:2px}
#story-browse .x{border:none;background:#2c1f2e;color:#ff7fbf;width:34px;height:34px;border-radius:50%;font-size:15px;cursor:pointer;align-self:center}
#story-browse .sb-tabs{display:flex;gap:18px;margin:0 6px 10px;border-bottom:1px solid #3a2a3c}
#story-browse .sb-tabs button{border:none;background:none;color:#a98aa0;padding:6px 0 8px;font-weight:800;font-size:15px;cursor:pointer;border-bottom:3px solid transparent;margin-bottom:-1px;font-family:inherit}
#story-browse .sb-tabs button.on{color:#fff;border-bottom-color:#ff2e93}
#story-browse .sb-tabs i{font-style:normal;font-size:12px;color:#ff7fbf;margin-left:3px}
#story-browse .sb-chips{display:flex;gap:6px;overflow-x:auto;padding:0 4px 8px;margin-bottom:2px}
#story-browse .sb-chips button{flex:none;border:1px solid #4a3349;background:transparent;color:#d9bfd0;border-radius:999px;padding:4px 10px;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit}
#story-browse .sb-chips button.on{background:#ff2e93;border-color:#ff2e93;color:#fff}
#story-browse .sb-deck{display:grid;grid-template-columns:1fr 1fr;gap:0 12px;padding:6px 6px 22px}
#story-browse .sb-card{position:relative;aspect-ratio:4/5;border:none;padding:0;margin:0 0 -6px;background:#fff;border-radius:6px;cursor:pointer;color:#fff;font:inherit;text-align:left;box-shadow:0 8px 16px rgba(0,0,0,.5);transform:rotate(var(--r,0deg)) translateY(var(--y,0px));transition:transform .15s}
#story-browse .sb-card:active{transform:rotate(0deg) scale(.97)}
#story-browse .sb-card.unseen{background:#ff2e93}
#story-browse .sb-ph{position:absolute;inset:5px;border-radius:3px;overflow:hidden;background:#2c1f2e center/cover no-repeat}
#story-browse .sb-ph img{width:100%;height:100%;object-fit:cover;display:block;opacity:0;transition:opacity .25s}
#story-browse .sb-ph img.ok{opacity:1}
#story-browse .sb-cap{position:absolute;left:10px;bottom:12px;max-width:calc(100% - 20px);padding:5px 8px 6px;border-radius:8px;background:rgba(12,4,12,.74);text-shadow:0 1px 1px rgba(0,0,0,.5)}
#story-browse .sb-l1{display:flex;align-items:baseline;gap:5px;white-space:nowrap;overflow:hidden}
#story-browse .sb-cap b{flex:0 1 auto;min-width:2.5em;max-width:58%;font-size:13.5px;font-weight:900;line-height:1.2;overflow:hidden;text-overflow:ellipsis}
#story-browse .sb-cap small{flex:1 1 auto;min-width:0;display:flex;align-items:baseline;gap:3px;font-size:10.5px;color:#ffc9e3;overflow:hidden}
#story-browse .sb-g{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#story-browse .sb-dot,#story-browse .sb-t{flex:none}
#story-browse .sb-l2{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px;line-height:1.3;margin-top:1px;font-weight:700}
#story-browse .sb-cap img.av-badge.av-mini{width:15px;height:15px;vertical-align:-3px}
#story-browse .sb-mood{position:absolute;top:-8px;right:-8px;width:38px;height:38px;border-radius:50%;background:#fff;display:grid;place-items:center;font-size:21px;box-shadow:0 3px 6px rgba(0,0,0,.4);transform:rotate(10deg)}
#story-browse .sb-cnt{position:absolute;top:12px;left:12px;background:rgba(12,4,12,.75);color:#fff;font-size:11px;font-weight:800;border-radius:999px;padding:2px 8px}
#story-browse .sb-new{position:absolute;top:-7px;left:50%;transform:translateX(-50%) rotate(-3deg);background:#111;color:#ff2e93;border:1.5px solid #ff2e93;font-size:11px;font-weight:900;letter-spacing:1px;padding:1px 9px;border-radius:3px}
#story-browse .sb-lk{position:absolute;right:8px;top:38px;z-index:3} /* 💗 기분 스티커 아래 — 글 칸은 그대로 넓게 */
#story-browse .sb-card.mine-lk .sb-lk{right:auto;left:4px;top:4px;min-height:44px;background:none;padding:0 4px} /* 얼굴을 안 가리게 왼쪽 위 */
#story-browse .sb-card.mine-lk .sb-lk span{padding:3px 9px;border-radius:999px;background:rgba(12,4,12,.78)}
#story-browse .sb-card:focus-visible{outline:3px solid #ffd84d;outline-offset:2px}
#story-browse .sb-add{background:transparent;box-shadow:none;border:2px dashed #ff7fbf}
#story-browse .sb-add .sb-ph{background:rgba(255,46,147,.08);display:grid;place-items:center;align-content:center;gap:8px;color:#ffb3d6;font-weight:800;font-size:13px}
#story-browse .sb-plus{width:44px;height:44px;border-radius:50%;background:#ff2e93;position:relative}
#story-browse .sb-plus::before,#story-browse .sb-plus::after{content:'';position:absolute;left:50%;top:50%;width:20px;height:3px;border-radius:2px;background:#fff;transform:translate(-50%,-50%)}
#story-browse .sb-plus::after{transform:translate(-50%,-50%) rotate(90deg)}
#story-browse .sb-empty{grid-column:1/-1;text-align:center;padding:22px 8px 6px;font-size:14px;color:#e9d3df;line-height:1.6}
#story-browse .sb-empty button{margin-top:10px;border:none;background:#ff2e93;color:#fff;border-radius:999px;padding:9px 18px;font-weight:800;cursor:pointer;font-family:inherit}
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
  likeCss();
  setLikeServer(mock || api?.demo ? mockLikeServer() : null); // 가짜 스토리엔 가짜 좋아요 · 진짜면 꼭 진짜 서버로 (체험 뒤 로그인해도)
  const el = document.createElement('div');
  el.id = 'story-browse';
  el.innerHTML = '<div class="sb-box"><div class="sb-head"><b>스토리</b><small>24시간 동안만 보여요</small><button class="x" data-a="close" aria-label="닫기">✕</button></div><div class="sb-body"><div class="sb-deck"><div class="sb-empty">불러오는 중…</div></div></div></div>';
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
    body.innerHTML = `<div class="sb-empty">친구·모임 스토리는 서버에 연결되면 볼 수 있어요${game.needNick ? '<br/><button data-a="nick">닉네임 정하기</button>' : ''}</div>`;
  } else {
    // 스토리 · 친구 · 내 모임 멤버 한꺼번에
    const [feed, friends, groups] = await Promise.all([
      api?.demo ? demoStoryFeed(api.me) : mock ? (import.meta.env.DEV && window.__sbFeed) || mockFeed(api) : storyFeed().catch(() => []), // 개발 시험: window.__sbFeed 로 가짜 피드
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
    prefetchLooks(st.people.filter((p) => !p.list[0].path).map((p) => (p.mine ? 'me' : p.uid))); // 옷 그림 파일 한꺼번에 미리 받기
  }
  const unseen = (p) => p.list.some((s) => !s.seen && !s.mine);
  const ago = (t) => {
    const m = Math.max(1, Math.round((Date.now() - new Date(t).getTime()) / 60000));
    return m < 60 ? `${m}분 전` : `${Math.round(m / 60)}시간 전`;
  };
  const POSE_KO = { study: '공부', cafe: '카페', lying: '뒹굴', meal: '밥', workout: '운동', outing: '외출', makeup: '화장 중', sleeping: '자는 중', sleep: '자는 중', party: '파티', shopping: '쇼핑', shop: '쇼핑', music: '음악', gaming: '게임' };
  const preview = (s) => s.text || (s.pose && POSE_KO[s.pose]) || (s.path ? '사진' : '');
  // 카드마다 조금씩 다르게 기울이기 (±2도) · 오른쪽 줄은 살짝 내려서 겹쳐 쌓인 느낌
  const TILT = [-2, 1.6, 1.1, -1.7, -0.9, 2, 1.4, -1.3];
  // 카드 그림: 사진 스토리 = 올린 사진 / 기분·글 = 올린 사람 코디 + 하는 일 배경 (avatarArt, 한 번 그리면 다시 씀)
  st.art = st.art || new Map(); // 스토리 id → Promise<url>
  const artOf = (p) => {
    const s = p.list[0];
    if (!st.art.has(s.id)) {
      const job = s.path ? signedUrls('stories', [s.path]).then((m) => m.get(s.path) || null) : storyCardUrl(p.mine ? 'me' : p.uid, s);
      st.art.set(s.id, job.catch(() => null));
    }
    return st.art.get(s.id);
  };
  function paint() {
    if (!st.people) return;
    const mine = st.people.find((p) => p.mine);
    let list = st.people.filter((p) => !p.mine);
    if (st.tab === 'friend') list = list.filter((p) => st.friendSet.has(p.uid));
    else list = list.filter((p) => st.groupOf.has(p.uid) && (st.group === 'all' || st.groupOf.get(p.uid).some((g) => g.id === st.group)));
    list.sort((a, b) => unseen(b) - unseen(a) || new Date(b.list[0].hour) - new Date(a.list[0].hour));
    let k = 0;
    const tilt = () => {
      const i = k++;
      return `--r:${TILT[i % TILT.length]}deg;--y:${i % 2 ? 18 : 0}px;z-index:${i + 1}`;
    };
    const card = (p) => {
      const s = p.list[0];
      const gs = st.tab === 'group' ? st.groupOf.get(p.uid) || [] : [];
      // 시각은 늘 다 보이게, 좁으면 모임 이름만 줄임 (관리자팀 12/22 · 360px 에서 '2시…' 로 잘리던 것)
      const when = (gs.length ? `<span class="sb-g">${badgeImg(gs[0], 'av-mini')}${raw(gs.map((g) => g.name).join(' · '))}</span><span class="sb-dot">·</span>` : '') + `<span class="sb-t">${esc(ago(s.hour))}</span>`;
      const line = preview(s);
      // 카드 안에 하트 버튼이 들어가서 카드는 button 대신 role=button (button 안에 button 은 안 됨)
      return `<div class="sb-card${unseen(p) ? ' unseen' : ''} has-lk${p.mine ? ' mine-lk' : ''}" role="button" tabindex="0" data-u="${esc(p.uid)}" style="${tilt()}">
        <span class="sb-ph"${storyBgUrl(s) ? ` style="background-image:url(${storyBgUrl(s)})"` : ''}><img data-sa="${esc(p.uid)}" alt=""></span>
        ${p.list.length > 1 ? `<span class="sb-cnt">${p.list.length}장</span>` : ''}
        ${s.emoji ? `<span class="sb-mood">${esc(s.emoji)}</span>` : ''}
        ${unseen(p) ? '<span class="sb-new">NEW</span>' : ''}
        <span class="sb-cap"><span class="sb-l1"><b>${esc(p.mine ? '내 스토리' : p.nick || '친구')}</b><small>${when}</small></span>${line ? `<span class="sb-l2" data-raw>${esc(line)}</span>` : ''}</span>
        ${likeHtml(s, 'sb-lk')}</div>`;
    };
    const add = () => `<button class="sb-card sb-add" data-a="new" style="${tilt()}"><span class="sb-ph"><span class="sb-plus"></span>내 스토리 올리기</span></button>`;
    const nF = st.people.filter((p) => !p.mine && st.friendSet.has(p.uid)).length, nG = st.people.filter((p) => !p.mine && st.groupOf.has(p.uid)).length;
    const empty = list.length ? '' : `<div class="sb-empty">아직 올라온 스토리가 없어요${st.tab === 'group' && !st.groups.length ? '<br/>모임에 들어가면 모임 사람들 스토리도 여기 보여요' : ''}</div>`;
    body.innerHTML = `<div class="sb-tabs"><button data-t="friend" class="${st.tab === 'friend' ? 'on' : ''}">친구<i>${nF || ''}</i></button><button data-t="group" class="${st.tab === 'group' ? 'on' : ''}">모임<i>${nG || ''}</i></button></div>
      ${st.tab === 'group' && st.groups.length > 1 ? `<div class="sb-chips"><button data-g="all" class="${st.group === 'all' ? 'on' : ''}">전체</button>${st.groups.map((g) => `<button data-g="${esc(g.id)}" class="${st.group === g.id ? 'on' : ''}">${badgeImg(g, 'av-mini')}${raw(g.name)}</button>`).join('')}</div>` : ''}
      <div class="sb-deck">${mine ? card(mine) : add()}${list.map(card).join('')}${empty}</div>`;
    // 그림 채우기 (그리는 동안은 어두운 칸 → 다 되면 서서히)
    for (const im of body.querySelectorAll('img[data-sa]')) {
      const p = st.people.find((x) => x.uid === im.dataset.sa);
      if (!p) continue;
      artOf(p).then((u) => {
        if (!u || !im.isConnected) return;
        im.onload = () => im.classList.add('ok');
        im.src = u;
      });
    }
  }
  paint();
  const storyById = (id) => { for (const p of st.people || []) for (const s of p.list) if (String(s.id) === id) return s; return null; };
  el.onkeydown = (e) => {
    const c = (e.code === 'Enter' || e.code === 'Space') && e.target.classList?.contains('sb-card') && e.target;
    if (c) (e.preventDefault(), c.click());
  };
  el.onclick = (e) => {
    if (likeClick(e, storyById, game)) return; // 하트 = 카드 안 열림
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
