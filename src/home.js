// 🏠 내 홈피 (기획 11번 4장) + 📝 스토리 (11번 5장 · 14번) — 개발 1팀
// 홈피 = 내 룸: 방 위에 대문 카드(대문 사진·한 줄·오늘의 기분·TODAY/TOTAL·🎵) → 누르면 홈피 창
//   (프로필·친구평·방명록 / 내 홈피면 한 줄·대문 사진·테마 3종·배경음악·공개 범위·승인 대기 친구평)
// 스토리: 방 위 동그라미 줄(24시간) + 올리기 창(😊 기분 · ✍️ 글 · 📷 사진 · 📸 방 사진은 사진 모드에서)
// 서버: homeNet.js (schema-18·19). 서버가 없으면 내 홈피만 이 기기 값(state.home)으로
import * as net from './homeNet.js';
import { trialBlocked } from './trial.js';
import { POSES, MOODS, VIS, homeErrText } from './homeNet.js';
import { SONGS, FREE_SONG, songOf, ownsSong, loadOwnedSongs, openSongShop } from './songShop.js'; // 🎵 홈피 곡 상점 (12/13)
import { uploadPhotoFlow, signedUrls, markReported } from './photoUpload.js';
import { room2d } from './room2d.js';
import { on } from './features.js';
import { gi } from './icons.js';
import { storyArtUrl } from './avatarArt.js'; // 🖼️ 2팀: 기분·글 스토리 = 큰 이모지 대신 올린 사람 코디 그림 + 하는 일 배경
import { themeButtonsHtml, openThemeShop } from './themeShop.js'; // 🎨 테마 상점 (2팀, 기획 21)
import { pauseForHome, bgmPaused, setRoomSong } from './bgm.js'; // 🎵 방 곡 = 이 홈피 곡 (bgm.js 가 틀고, 여기선 곡 고르기·잠깐 끄기)
import { likeHtml, likeClick, ensureCss as likeCss } from './storyLikes.js'; // 💗 스토리 좋아요 (2팀, schema-69)

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const poseName = (p) => POSES.find(([k]) => k === p)?.[1] || '';
const BGM_OFF_KEY = 'garu-bgm-others-off';

export class HomeUI {
  constructor(game) {
    this.game = game;
    this.owner = null; // null = 내 홈피
    this.data = null;
    this.card = document.createElement('div');
    this.card.id = 'home-card';
    this.card.className = 'hidden';
    document.body.appendChild(this.card);
    this.card.onclick = (e) => {
      if (e.target.closest('[data-bgm]')) return this.toggleBgm();
      this.openPanel();
    };
    this.stories = new StoryUI(game, this);
    addEventListener('resize', () => this.data && this.place());
    setInterval(() => !this.card.classList.contains('hidden') && this.place(), 1000); // 상태 카드·할 일 높이가 바뀌면 따라감
  }

  // 방에 들어올 때: owner = 남의 방 주인 uid (내 방이면 null)
  async show(owner) {
    this.owner = owner || null;
    this.stopBgm();
    this.card.classList.remove('hidden');
    this.card.innerHTML = '<div class="hc-wait">🏠 홈피 불러오는 중…</div>';
    this.place();
    const g = this.game;
    let d = null;
    const id = owner || g.myUid;
    if (id && g.net?.ws) {
      d = await net.homeGet(id);
      if (d?.error) {
        this.card.innerHTML = `<div class="hc-wait">${d.error === 'private' ? '홈피는 주인만 볼 수 있어요' : '홈피를 못 불러왔어요'}</div>`;
        this.data = null;
        return;
      }
      if (owner) net.homeVisit(owner).then((v) => !v?.error && this.data && Object.assign(this.data, v) && this.renderCard());
    }
    if (this.owner !== (owner || null)) return; // 그사이 다른 방
    // 서버 없으면 내 홈피만 이 기기 값
    this.data = d || { owner: null, nick: g.state.name || '나', ...(g.state.home || {}), theme: g.state.home?.theme || 'ribbon_pink', today: 0, total: 0, notes: [], local: true };
    this.applyTheme();
    this.applySong();
    this.renderCard();
    this.stories.refresh();
  }
  hide() {
    this.card.classList.add('hidden');
    this.stopBgm();
    setRoomSong(null);
    document.body.removeAttribute('data-home-theme');
  }
  get mine() {
    return !this.owner;
  }
  applyTheme() {
    const t = this.data?.theme || 'ribbon_pink';
    document.body.dataset.homeTheme = t;
    room2d.setTheme(t);
  }

  async renderCard() {
    const d = this.data;
    if (!d) return;
    const m = d.mood;
    const bgmOff = !this.mine && localStorage.getItem(BGM_OFF_KEY) === '1';
    this.card.innerHTML = `
      <div class="hc-banner">${d.banner_path ? '<img alt="">' : '<img class="hc-def" src="/icons/ui-official.webp" alt="" draggable="false">'}</div>
      <div class="hc-body">
        <div class="hc-nick">${esc(d.nick)}의 홈피</div>
        <div class="hc-intro">${esc(d.intro || (this.mine ? '눌러서 한 줄 소개를 써 봐요' : ''))}</div>
        <div class="hc-mood">${m ? `${esc(m.emoji || '')} ${esc(poseName(m.pose))} ${esc(m.text || '')}` : this.mine ? '오늘의 기분을 올려 봐요' : ''}</div>
      </div>
      <div class="hc-pill" title="TODAY">${m?.emoji ? esc(m.emoji) + ' · ' : ''}<img class="hc-ic" src="/icons/ui-visit.webp" alt="오늘 방문" draggable="false"> <b>${d.today | 0}</b></div>
      <div class="hc-side"><div class="hc-count">TODAY <b>${d.today | 0}</b> · TOTAL <b>${d.total | 0}</b></div>
        ${d.bgm && !bgmOff ? `<button data-bgm title="배경음악 잠깐 끄기/켜기">${this.bgmOn ? '⏸' : '▶'} ${esc(songOf(d.bgm)?.name || songOf(FREE_SONG).name)}</button>` : ''}</div>`;
    this.place();
    if (d.banner_path) {
      const urls = await signedUrls('banners', [d.banner_path]);
      const img = this.card.querySelector('.hc-banner img');
      if (img && urls.get(d.banner_path)) img.src = urls.get(d.banner_path);
    }
  }

  // 좁은 화면(600px 이하): 알약 모양으로 접어서 왼쪽 위 상태 카드 바로 아래 (오른쪽 방 툴바와 안 겹치게)
  // 자리 (제작자 12/6): 하단 바 📱 폰 버튼 옆 빈 핑크 공간 — 미니맵·채팅·방 툴바·하단 바와 안 겹치게
  //  넓으면 하단 바 오른쪽에 카드(바닥 맞춤), 바 옆 자리가 좁으면(폰) 알약으로 접어 바 바로 위 오른쪽(📱 위)
  //  하단 바는 --bar-lift(safe-area·브라우저 툴바)만큼 올라가 있으니 바 위치를 재서 맞추면 그대로 따라감
  place() {
    const st = this.card.style;
    const mbEl = document.querySelector('#menubar');
    const mb = mbEl?.getClientRects().length ? mbEl.getBoundingClientRect() : null;
    const room = mb ? innerWidth - mb.right - 24 : 0;
    const pill = !mb || room < 230;
    this.card.classList.toggle('pill', pill);
    st.top = 'auto';
    if (!pill) {
      Object.assign(st, { left: `${Math.round(mb.right + 12)}px`, right: 'auto', bottom: `${Math.round(innerHeight - mb.bottom)}px`, maxWidth: `${Math.round(room)}px` });
    } else {
      Object.assign(st, { left: 'auto', right: '8px', maxWidth: '', bottom: `${Math.round((mb ? innerHeight - mb.top : 90) + 8)}px` });
    }
    // 겹치면 그 위로 한 칸씩 (채팅 알약·방 툴바·체크리스트·설정 등)
    for (let k = 0; k < 5; k++) {
      const c = this.card.getBoundingClientRect();
      let hit = null;
      for (const sel of ['#chat', '#room-bar', '#checklist', '#btn-settings', '#guide-btn', '#action-btn', '#minimap']) {
        const e = document.querySelector(sel);
        if (!e || !e.getClientRects().length || getComputedStyle(e).display === 'none') continue;
        const r = e.getBoundingClientRect();
        if (r.left < c.right && c.left < r.right && r.top < c.bottom && c.top < r.bottom) {
          hit = r;
          break;
        }
      }
      if (!hit) break;
      st.bottom = `${Math.round(innerHeight - hit.top + 6)}px`;
    }
  }
  // 🎵 배경음악 (12/13 제작자 확정): 방에 들어오면 이 홈피 곡이 맵 배경음악으로 바로 나옴 (bgm.js, 첫 터치 뒤)
  //  카드 ⏸/▶ · 턴테이블 = 잠깐 끄기/켜기. 다른 홈피 곡 끄기를 켠 손님은 기본 곡
  applySong() {
    const d = this.data;
    const off = !this.mine && localStorage.getItem(BGM_OFF_KEY) === '1';
    setRoomSong(d?.bgm && !off && songOf(d.bgm) ? d.bgm : null); // 곡 없음·곡 파일 없는 번호(예전 bgm_01)·끄기 = 기본 곡
  }
  get bgmOn() {
    return !!this.data?.bgm && !bgmPaused();
  }
  toggleBgm() {
    if (!this.data?.bgm) return;
    pauseForHome(!bgmPaused());
    this.renderCard();
  }
  stopBgm() {
    pauseForHome(false);
  }

  // 홈피 창
  async openPanel() {
    const d = this.data;
    if (!d) return;
    if (this.mine) await loadOwnedSongs(this.game); // 🎵 가진 곡만 고르게
    document.getElementById('home-panel')?.remove();
    const el = document.createElement('div');
    el.id = 'home-panel';
    const notes = (d.notes || []).map((n) => `<li><b>${esc(n.author_nick)}</b> ${esc(n.text)}</li>`).join('') || '<li class="empty">아직 친구평이 없어요</li>';
    el.innerHTML = `<div class="hp-box">
      <div class="hp-head"><b>🏠 ${esc(d.nick)}의 홈피</b><button class="x" data-a="close">✕</button></div>
      <div class="hp-sec">💭 오늘의 기분</div>
      <div class="hp-mood">${d.mood ? `${esc(d.mood.emoji || '')} ${esc(poseName(d.mood.pose))} ${esc(d.mood.text || '')}` : '—'}${this.mine ? ' <button data-a="mood">😊 기분 올리기</button>' : ''}</div>
      ${d.tags?.length ? `<div class="hp-tags">${d.tags.map((t) => `#${esc(t)}`).join(' ')}</div>` : ''}
      <div class="hp-sec">💌 친구평</div><ul class="hp-notes">${notes}</ul>
      ${d.can_note ? `<div class="hp-row"><input data-i="note" maxlength="20" placeholder="친구평 20자 (주인이 승인하면 보여요)" value="${esc(d.my_note?.text || '')}"><button data-a="note">남기기</button></div>${d.my_note ? `<small>내 친구평: ${d.my_note.status === 'approved' ? '✅ 보이는 중' : '⏳ 승인 대기'}</small>` : ''}` : ''}
      <div class="hp-row"><button data-a="gb">📒 방명록</button>${!this.mine && d.bgm ? `<label class="hp-chk"><input type="checkbox" data-a="bgmoff" ${localStorage.getItem(BGM_OFF_KEY) === '1' ? 'checked' : ''}> 다른 홈피 배경음악 끄기</label>` : ''}</div>
      ${this.mine ? this.mineHtml(d) : ''}
      <div class="hp-msg"></div></div>`;
    document.body.appendChild(el);
    const msg = (t) => (el.querySelector('.hp-msg').textContent = t);
    el.onclick = async (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (e.target === el || a === 'close') return el.remove();
      // 🔒 잠긴 테마·🎨 상점 → 하우스 메이커 샵으로 이동할지 물어봄 (기획 25 5-3 — 테마는 부동산 키라에게서 삼)
      if (a === 'theme-shop') return el.remove(), this.game.askRealty ? this.game.askRealty() : openThemeShop(this.game, e.target.closest('[data-v]')?.dataset.v);
      if (a === 'songs') return el.remove(), openSongShop(this.game, this.data?.bgm);
      if (a === 'gb') return el.remove(), this.game.guestbook?.open(this.owner || this.game.myUid, this.owner ? this.game.roomOwnerName : null, this.mine);
      if (a === 'mood') return el.remove(), this.stories.compose('mood');
      if (a === 'note') {
        const r = await net.noteWrite(this.owner, el.querySelector('[data-i=note]').value.trim());
        return msg(r.error ? homeErrText(r.error) : '💌 남겼어요 — 주인이 승인하면 보여요');
      }
      if (a === 'bgmoff') {
        localStorage.setItem(BGM_OFF_KEY, e.target.checked ? '1' : '0');
        this.applySong();
        return this.renderCard();
      }
      if (a === 'theme' || a === 'bgm' || a === 'vis') {
        const v = e.target.closest('[data-v]')?.dataset.v ?? e.target.value;
        const key = a === 'vis' ? 'visibility' : a;
        const r = await this.save({ [key]: v });
        if (r) msg('✅ 바꿨어요');
        if (a === 'theme') this.applyTheme();
        if (a === 'bgm') this.applySong();
        return this.openPanel();
      }
      if (a === 'intro') {
        const r = await this.save({ intro: el.querySelector('[data-i=intro]').value.trim() });
        return r && msg('✅ 한 줄 소개를 바꿨어요');
      }
      if (a === 'banner') return this.changeBanner(msg);
      if (a === 'approve' || a === 'hide') {
        const r = await net.noteSet(+e.target.dataset.id, a);
        if (!r.error) e.target.closest('li')?.remove();
        return msg(r.error ? homeErrText(r.error) : a === 'approve' ? '✅ 보이게 했어요' : '🙈 숨겼어요');
      }
    };
    el.querySelector('select[data-a=bgm]')?.addEventListener('change', (e) => el.onclick({ target: e.target }));
    if (this.mine && !d.local) {
      const pend = await net.notePending();
      const ul = el.querySelector('.hp-pending');
      if (ul) ul.innerHTML = pend.map((n) => `<li><b>${esc(n.author_nick)}</b> ${esc(n.text)} <button data-a="approve" data-id="${n.id}">✅</button><button data-a="hide" data-id="${n.id}">🙈</button></li>`).join('') || '<li class="empty">없어요</li>';
    }
  }
  mineHtml(d) {
    return `<div class="hp-sec">✏️ 내 홈피 꾸미기</div>
      <div class="hp-row"><input data-i="intro" maxlength="30" placeholder="한 줄 소개 30자" value="${esc(d.intro || '')}"><button data-a="intro">저장</button></div>
      <div class="hp-row"><button data-a="banner">🖼️ 대문 사진 바꾸기</button></div>
      <div class="hp-sec">🎨 홈피 테마 <small>(홈피 + 방 벽지·바닥)</small></div>
      <div class="hp-row">${themeButtonsHtml(d.theme, this.game)}</div>
      <div class="hp-sec">🎵 배경음악</div>
      <div class="hp-row"><select data-a="bgm"><option value="">없음</option>${SONGS.filter((x) => ownsSong(x.id) || d.bgm === x.id).map((x) => `<option value="${x.id}" ${d.bgm === x.id ? 'selected' : ''}>${x.emoji} ${esc(x.name)}</option>`).join('')}</select><button data-a="songs">🛍️ 곡 상점 · 🎧 미리 듣기</button></div>
      <div class="hp-sec"><img class="ui-lock-ic" src="/icons/ui-lock.webp" alt="" draggable="false">홈피 공개 범위</div>
      <div class="hp-row">${VIS.map(([k, n]) => `<button data-a="vis" data-v="${k}" class="${(d.visibility || 'private') === k ? 'on' : ''}">${n}</button>`).join('')}</div>
      ${d.local ? '' : '<div class="hp-sec">⏳ 승인 대기 친구평</div><ul class="hp-pending"><li class="empty">불러오는 중…</li></ul>'}`;
  }
  async save(info) {
    if (trialBlocked((t) => this.game.toast(t))) return false; // ✨ 체험 중 저장 막기
    const d = this.data;
    if (d.local) {
      // 서버 없음: 이 기기 값
      if (info.bgm === '') info.bgm = null;
      this.game.state.home = { ...(this.game.state.home || {}), ...info };
      Object.assign(d, info);
      this.game.changed();
      this.renderCard();
      return true;
    }
    const r = await net.homeSet(info);
    if (r.error) {
      this.game.toast(homeErrText(r.error));
      return false;
    }
    Object.assign(d, info);
    if (info.visibility) this.game.onRoomInfoSaved?.({ visibility: info.visibility });
    this.renderCard();
    return true;
  }
  async changeBanner(msg) {
    if (this.data.local) return msg('🖼️ 대문 사진은 서버에 연결되면 바꿀 수 있어요');
    const r = await uploadPhotoFlow({ purpose: 'story', reserve: net.bannerReserve, title: '대문 사진으로 할까요?', okLabel: '바꾸기', notice: { seen: !!this.game.state.photoNoticeSeen, onSeen: () => (this.game.state.photoNoticeSeen = true) } });
    if (!r) return;
    if (r.error) return msg(r.error === 'daily_photo_limit' ? '오늘 대문 사진은 5번까지 바꿀 수 있어요' : r.text || homeErrText(r.error));
    if (await this.save({ banner_path: r.path })) msg('🖼️ 대문 사진을 바꿨어요');
  }
}

// ── 📝 스토리 ──
// 📸 스토리 줄 (인스타처럼 화면 위 가로 동그라미, 제작자 12/14): 마을·내 방(남의 방 포함)에서 늘 보임
//  맨 앞 '내 스토리'(+ 로 올리기) → 친구·모임 사람마다 동그라미. 안 본 스토리 = 핑크·골드 테두리, 다 봤으면 회색. 24시간 (서버 story_feed)
//  올리기 버튼은 오른쪽 위 기둥(👥·💗 줄)에 '스토리' — 방 테마 그림에 가리지 않게 (예전 방 위 ➕ 대신)
const STORY_MAPS = new Set(['room', 'plaza']);
class StoryUI {
  constructor(game, home) {
    this.game = game;
    this.home = home;
    this.strip = document.createElement('div');
    this.strip.id = 'story-strip';
    this.strip.className = 'hidden';
    document.body.appendChild(this.strip);
    this.strip.onclick = (e) => {
      if (e.target.closest('[data-new]')) return this.game.openStory?.('mood');
      const i = e.target.closest('[data-i]')?.dataset.i;
      if (i != null) this.view(+i);
    };
    // 올리기 버튼: 오른쪽 위 기둥, 미니맵 바로 위 (👥·💗 와 같은 줄)
    const b = document.createElement('button');
    b.id = 'btn-story';
    b.className = 'pill hidden';
    b.title = '스토리 올리기';
    b.innerHTML = `${gi('ui-story', '📷')}<span>스토리 올리기</span>`;
    b.onclick = () => this.game.openStory?.('mood');
    document.querySelector('.top-right')?.insertBefore(b, document.getElementById('minimap-btn'));
    this.btn = b;
    this.feed = [];
    this.people = [];
    this.shown = false;
    this.lastFetch = 0;
    setInterval(() => this.tick(), 1000);
  }
  // 1초마다: 마을·방 + 서버 연결이면 보이기 (처음 보일 때·1분마다 새로 받기), 아니면 숨김
  // 🙈 제작자 12/14: 위 가운데 '내 스토리' 줄이 위 메뉴(꾸미기·소품함)를 가림 → 줄은 안 보임. 올리기 = 오른쪽 [📖 스토리 올리기],
  //  친구·모임 스토리 보기 = 2팀 ➕ 스토리 시트 [👀 스토리 구경하기] (storyBrowse.js 가 people 을 채우고 view() 를 부름 — view·people 모양은 그대로)
  tick() {
    const want = !!this.game.net?.ws && STORY_MAPS.has(this.game.mapId);
    this.btn.classList.toggle('hidden', !want);
    if (!want) this.hide();
  }
  hide() {
    this.shown = false;
    this.strip.classList.add('hidden');
  }
  // 24시간 스토리 받기 → people 채우기 (줄은 숨김 — 보기 창 넘기기용)
  async refresh() {
    if (!this.game.net?.ws) return this.hide();
    this.shown = true;
    this.lastFetch = Date.now();
    const feed = await net.storyFeed();
    if (Array.isArray(feed)) this.render(feed);
  }
  render(feed) {
    this.feed = feed;
    const by = new Map();
    for (const s of feed) {
      const k = s.owner;
      if (!by.has(k)) by.set(k, { nick: s.nick, mine: s.mine, list: [] });
      by.get(k).list.push(s);
    }
    // 내 스토리 맨 앞 → 안 본 게 있는 사람 → 다 본 사람
    const unseen = (p) => p.list.some((s) => !s.seen);
    this.people = [...by.values()].sort((a, b) => !!b.mine - !!a.mine || unseen(b) - unseen(a));
    const face = (p) => esc(p.list[0].emoji || (p.list[0].kind === 'text' ? '✍️' : '📸'));
    const me = this.people[0]?.mine ? this.people[0] : null;
    const meBtn = me
      ? `<button data-i="0" class="st-p st-me has"><span class="ring"><i>${face(me)}</i></span><b class="st-plus" data-new title="스토리 올리기">+</b><small>내 스토리</small></button>`
      : `<button data-new class="st-p st-me"><span class="ring"><i>${esc(this.game.state?.home?.mood?.emoji || '🎀')}</i></span><b class="st-plus">+</b><small>내 스토리</small></button>`;
    this.strip.innerHTML = meBtn + this.people.map((p, i) => (p.mine ? '' : `<button data-i="${i}" class="st-p${unseen(p) ? ' unseen' : ''}"><span class="ring"><i>${face(p)}</i></span><small>${esc(p.nick)}</small></button>`)).join('');
  }
  async view(pi, si = 0) {
    const p = this.people?.[pi];
    const s = p?.list[si];
    if (!s) return;
    document.getElementById('story-view')?.remove();
    const el = document.createElement('div');
    el.id = 'story-view';
    const when = s.hour ? new Date(s.hour).getHours() : null;
    el.innerHTML = `<div class="sv-box">
      <div class="sv-head"><b>${esc(p.mine ? '내 스토리' : p.nick)}</b> <small>${when != null ? `${when < 12 ? '오전' : '오후'} ${when % 12 || 12}시쯤` : ''} · ${si + 1}/${p.list.length}</small><button class="x" data-a="close">✕</button></div>
      <div class="sv-body">${s.path ? '<img alt="스토리 사진">' : '<img class="sv-art" alt="" style="display:block;width:100%;max-height:46vh;object-fit:contain;border-radius:18px">'}
        ${s.pose ? `<div class="sv-pose">${esc(poseName(s.pose))}</div>` : ''}${s.text ? `<div class="sv-text">${esc(s.text)}</div>` : ''}</div>
      <div class="sv-act">${likeHtml(s, 'sv-lk')}${si > 0 ? '<button data-a="prev">◀</button>' : ''}${si < p.list.length - 1 ? '<button data-a="next">▶</button>' : ''}
        ${s.mine ? '<button data-a="del">🗑️ 지우기</button><button data-a="more">➕ 더 올리기</button>' : s.path ? '<button data-a="report">🚨 신고</button>' : ''}</div></div>`;
    likeCss();
    document.body.appendChild(el);
    if (!s.path) // 2팀 storyArtUrl — 못 그리면 예전처럼 큰 이모지
      storyArtUrl(p.mine ? 'me' : p.uid, s).then((u) => {
        const im = el.querySelector('.sv-art');
        if (!im) return;
        if (u) im.src = u;
        else im.outerHTML = `<div class="sv-big">${esc(s.emoji || '✍️')}</div>`;
      });
    if (s.path) {
      const urls = await signedUrls('stories', [s.path]);
      const img = el.querySelector('.sv-body img');
      if (img) img.src = urls.get(s.path) || '';
    }
    if (!s.mine && !s.seen) {
      s.seen = true;
      net.storySeen(s.id);
    }
    el.onclick = async (e) => {
      if (likeClick(e, () => s, this.game)) return; // 💗 하트·좋아요 n (2팀 storyLikes) — 창은 그대로
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (e.target === el || a === 'close') return el.remove(), this.refresh();
      if (a === 'prev') return this.view(pi, si - 1);
      if (a === 'next') return this.view(pi, si + 1);
      if (a === 'more') return el.remove(), this.game.openStory?.('mood');
      if (a === 'del') {
        if (!confirm('이 스토리를 지울까요? (서버에서도 바로 지워져요)')) return;
        const r = await net.storyDelete(s.id);
        if (r.error) return this.game.toast(homeErrText(r.error));
        el.remove();
        this.game.toast('🗑️ 지웠어요');
        return this.refresh();
      }
      if (a === 'report') {
        const sexual = confirm('신고할까요?\n[확인] 야하거나 불쾌한 사진 (바로 가려져요) · [취소] 그만두기');
        if (!sexual) return;
        const r = await net.storyPhotoReport(s.path, 'sexual');
        markReported(el.querySelector('.sv-body img'));
        this.game.toast(r.error ? '신고를 못 보냈어요 — 잠시 뒤 다시' : '🚨 신고했어요. 고마워요');
      }
    };
  }

  // 올리기 창: kind 'mood' | 'text' | 'photo'
  compose(kind = 'mood') {
    const g = this.game;
    if (!g.net?.ws) return g.toast('📝 스토리는 서버에 연결되면 올릴 수 있어요');
    document.getElementById('story-compose')?.remove();
    const el = document.createElement('div');
    el.id = 'story-compose';
    const st = { kind, emoji: '😊', pose: 'cafe', text: '', friends: true };
    const draw = () => {
      el.innerHTML = `<div class="sc-box">
        <div class="hp-head"><b>➕ 스토리 올리기</b><button class="x" data-a="close">✕</button></div>
        <div class="hp-row">${[['mood', '😊 기분'], ['text', '✍️ 글'], ...(on('photoUpload') ? [['photo', '📷 사진']] : [])].map(([k, n]) => `<button data-k="${k}" class="${st.kind === k ? 'on' : ''}">${n}</button>`).join('')}<button data-a="room">📸 방 사진</button></div>
        ${st.kind === 'mood' ? `<div class="hp-sec">기분</div><div class="hp-row">${MOODS.map((m) => `<button data-e="${m}" class="${st.emoji === m ? 'on' : ''}">${m}</button>`).join('')}</div>
          <div class="hp-sec">지금 하는 일</div><div class="hp-row">${POSES.map(([k, n]) => `<button data-p="${k}" class="${st.pose === k ? 'on' : ''}">${n}</button>`).join('')}</div>` : ''}
        ${st.kind === 'photo' ? '<p class="hp-note">사진을 고르면 위치 정보는 빠지고 작게 줄여서 올려요 · 하루 10장</p>' : ''}
        <textarea data-i="text" maxlength="${st.kind === 'mood' ? 30 : 100}" placeholder="${st.kind === 'mood' ? '한 줄 (30자, 안 써도 돼요)' : st.kind === 'text' ? '오늘 이야기 (100자)' : '사진에 한 줄 (선택)'}">${esc(st.text)}</textarea>
        <div class="hp-sec">누가 봐요?</div>
        <div class="hp-row"><label class="hp-chk"><input type="checkbox" checked disabled> 🎀 내 모임 전부</label><label class="hp-chk"><input type="checkbox" data-a="friends" ${st.friends ? 'checked' : ''}> 💞 친구</label></div>
        <div class="hp-row"><button class="main" data-a="post">올리기 ✨</button></div><div class="hp-msg"></div></div>`;
    };
    draw();
    document.body.appendChild(el);
    el.oninput = (e) => {
      if (e.target.dataset.i === 'text') st.text = e.target.value;
    };
    el.onclick = async (e) => {
      const t = e.target.closest('button,input');
      if (e.target === el || t?.dataset.a === 'close') return el.remove();
      if (!t) return;
      if (t.dataset.k) (st.kind = t.dataset.k), draw();
      else if (t.dataset.e) (st.emoji = t.dataset.e), draw();
      else if (t.dataset.p) (st.pose = t.dataset.p), draw();
      else if (t.dataset.a === 'friends') st.friends = t.checked;
      else if (t.dataset.a === 'room') {
        el.remove();
        if (g.mapId !== 'room') g.goRoom();
        return g.openPhoto?.();
      } else if (t.dataset.a === 'post') {
        const msg = (m) => (el.querySelector('.hp-msg').textContent = m);
        t.disabled = true;
        const r = await this.post(st, msg);
        t.disabled = false;
        if (r) el.remove();
      }
    };
  }
  // 올리기 (사진이면 2팀 공통 길로 먼저 올림)
  async post(st, msg) {
    const g = this.game;
    const s = { kind: st.kind, text: st.text.trim(), audience: { friends: st.friends, followers: false } };
    if (st.kind === 'mood') Object.assign(s, { emoji: st.emoji, pose: st.pose });
    if (st.kind === 'photo') {
      const up = await uploadPhotoFlow({ purpose: 'story', reserve: net.storyPhotoReserve, title: '스토리에 올릴까요?', okLabel: '올리기', notice: { seen: !!g.state.photoNoticeSeen, onSeen: () => (g.state.photoNoticeSeen = true) } });
      if (!up) return false;
      if (up.error) return msg(up.error === 'daily_photo_limit' ? '오늘 올릴 수 있는 스토리 사진(10장)을 다 썼어요' : up.text || homeErrText(up.error)), false;
      s.path = up.path;
    }
    return this.create(s, msg);
  }
  async create(s, msg = (t) => this.game.toast(t)) {
    const r = await net.storyCreate(s);
    if (r.error) {
      msg(r.error === 'daily_limit' ? (s.kind === 'room' || s.kind === 'photo' ? '오늘 올릴 수 있는 스토리 사진(10장)을 다 썼어요' : '오늘 글·기분 스토리는 20개까지예요') : homeErrText(r.error));
      return false;
    }
    this.game.toast('✨ 스토리를 올렸어요 (24시간 동안 보여요)');
    this.game.dailyFirst?.('story');
    if (s.kind === 'mood' && this.home.mine && this.home.data) {
      this.home.data.mood = { emoji: s.emoji, pose: s.pose, text: s.text };
      this.home.renderCard();
    }
    this.refresh();
    return true;
  }
  // 📸 사진 모드 → 스토리 (방 사진 = kind 'room', 같은 하루 10장)
  async shareRoomShot(dataUrl) {
    const { prepPhoto } = await import('./photoPrep.js');
    const { uploadPrepared } = await import('./photoUpload.js');
    const prep = await prepPhoto(dataUrl);
    const up = await uploadPrepared(prep, net.storyPhotoReserve);
    if (up.error) return this.game.toast(up.error === 'daily_photo_limit' ? '오늘 올릴 수 있는 스토리 사진(10장)을 다 썼어요' : homeErrText(up.error)), false;
    return this.create({ kind: 'room', path: up.path, text: '', audience: { friends: true, followers: false } });
  }
}
