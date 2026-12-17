import { on as featureOn } from './features.js'; // 하단 바 4칸(phone) 때 내 방 툴바에 👗·📦
// 🎀 방 구경 화면 · 방 툴바 · 📒 방명록 · ⚙️ 방 설정 (기획 10번 4번, server-api 7번)
// 화면은 game.mode = 'panel' 동안 열려 있고, Esc 는 game.panel.close()
import { CHAR2D } from './paperdoll.js';
import { gi, giSoon } from './icons.js'; // 🖼️ 방 툴바 그림 (14번 10)
import { listRooms, roomsOnline, myFavorites, setFavorite, myInterestTags, readGuestbook, writeGuestbook, hideGuestbook, setRoomInfo, setRoomOptions, ROOM_TAGS, GB_STICKERS, VIS_TEXT, errText } from './roomNet.js';

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const STICKER = Object.fromEntries(GB_STICKERS);
const CAP = 8;

function overlay(id) {
  const el = document.createElement('div');
  el.id = id;
  el.className = 'overlay hidden';
  document.body.appendChild(el);
  return el;
}

// 공용: 패널 열기/닫기
class Panel {
  constructor(game, id) {
    this.game = game;
    this.el = overlay(id);
    this.el.addEventListener('click', (e) => {
      if (e.target === this.el || e.target.closest('[data-close]')) this.close();
    });
  }
  show() {
    const g = this.game;
    if (g.mode !== 'play' && g.panel !== this) return false;
    g.panel?.hide?.();
    g.mode = 'panel';
    g.panel = this;
    this.el.classList.remove('hidden');
    return true;
  }
  hide() {
    this.el.classList.add('hidden');
  }
  close() {
    this.hide();
    if (this.game.panel === this) {
      this.game.panel = null;
      this.game.mode = 'play';
    }
  }
}

// ── 💞 방 구경 ─────────────────────────────
const TABS = [['talk', '💬 지금 대화 중'], ['pick', '✨ 취향 추천'], ['new', '🏠 새로운 방'], ['friends', '👭 친구 방']];
export class VisitUI extends Panel {
  constructor(game) {
    super(game, 'visit');
    this.tab = 'new';
    this.tag = null;
    this.el.innerHTML = `<div class="card vs-card">
      <div class="vs-head"><b>🏘️ 이웃 둘러보기</b><button class="x" data-close>✕</button></div>
      <div class="vs-tabs"></div><div class="vs-tags"></div><div class="vs-list"></div></div>`;
    this.el.querySelector('.vs-tabs').onclick = (e) => {
      const t = e.target.closest('[data-t]')?.dataset.t;
      if (t) {
        this.tab = t;
        this.load();
      }
    };
    this.el.querySelector('.vs-tags').onclick = (e) => {
      const b = e.target.closest('[data-tag]');
      if (!b) return;
      this.tag = b.dataset.tag || null;
      this.load();
    };
    this.el.querySelector('.vs-list').onclick = (e) => {
      const fav = e.target.closest('[data-fav]');
      if (fav) return this.toggleFav(fav.dataset.fav, fav);
      const go = e.target.closest('[data-go]');
      if (go && !go.disabled) {
        this.close();
        this.game.visitRoom(go.dataset.go, go.dataset.nick);
      }
    };
  }

  open() {
    if (!this.game.net?.ws) return this.game.toast('💞 이웃 둘러보기는 서버에 연결되면 열려요');
    if (!this.show()) return;
    this.load();
  }

  async load() {
    const seq = (this.seq = (this.seq || 0) + 1);
    this.el.querySelector('.vs-tabs').innerHTML = TABS.map(([t, n]) => `<button class="${t === this.tab ? 'on' : ''}" data-t="${t}">${n}</button>`).join('');
    this.el.querySelector('.vs-tags').innerHTML = `<span>태그:</span>` + [['', '전체'], ...ROOM_TAGS.map((t) => [t, t])].map(([v, n]) => `<button class="${(this.tag || '') === v ? 'on' : ''}" data-tag="${v}">${n}</button>`).join('');
    const list = this.el.querySelector('.vs-list');
    list.innerHTML = '<p class="vs-empty">불러오는 중… 💗</p>';
    const [online, favs] = await Promise.all([roomsOnline(), this.favs ? Promise.resolve(this.favs) : myFavorites()]);
    this.favs = favs;
    let rooms = [];
    let empty = '아직 구경할 방이 없어요';
    if (this.tab === 'friends') {
      rooms = await listRooms('friends', this.tag, 50);
      rooms.sort((a, b) => (online[b.owner] || 0) - (online[a.owner] || 0));
      empty = '친구 방이 아직 없어요 — 💗 친구를 사귀어 봐요';
    } else {
      rooms = await listRooms('new', this.tag, 50);
      if (this.tab === 'talk') {
        rooms = rooms.filter((r) => (online[r.owner] || 0) >= 2);
        rooms.sort((a, b) => {
          const na = online[a.owner] || 0, nb = online[b.owner] || 0;
          return (na >= CAP) - (nb >= CAP) || nb - na;
        });
        empty = '지금 대화 중인 방이 없어요 — 🏠 새로운 방을 구경해 봐요';
      } else if (this.tab === 'pick') {
        const mine = await myInterestTags();
        if (!mine.length) empty = '관심 태그가 아직 없어요 — ⚙️ 방 설정에서 내 방 태그를 골라 봐요';
        const score = (r) => (r.tags || []).filter((t) => mine.includes(t)).length;
        rooms = rooms.filter((r) => score(r) > 0).sort((a, b) => score(b) - score(a) || new Date(b.last_active) - new Date(a.last_active));
        if (mine.length) empty = '취향이 겹치는 방이 아직 없어요';
      }
    }
    if (seq !== this.seq) return;
    list.innerHTML = rooms.length ? rooms.map((r) => this.card(r, online[r.owner] || 0)).join('') : `<p class="vs-empty">${empty}</p>`;
  }

  card(r, n) {
    const full = n >= CAP;
    const tags = (r.tags || []).map((t) => `#${esc(t)}`).join(' ');
    const hue = [...(r.owner || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
    return `<div class="vs-room">
      <button class="vs-fav ${this.favs.has(r.owner) ? 'on' : ''}" data-fav="${r.owner}" title="찜 (주인에게 알림 없음)">${this.favs.has(r.owner) ? '♥' : '♡'}</button>
      <div class="vs-photo" style="background:linear-gradient(135deg,hsl(${hue} 90% 88%),hsl(${(hue + 40) % 360} 90% 93%))">${r.photo ? `<img src="${esc(r.photo)}" alt="">` : '🎀'}</div>
      <div class="vs-nick">🙂 ${esc(r.nick)}</div>
      <div class="vs-name">${esc(r.name || `${r.nick}의 룸`)}</div>
      <div class="vs-meta">👥 ${n}/${CAP} ${r.visibility === 'friends' ? '💗' : ''} <span>${tags}</span></div>
      <button class="big vs-go" data-go="${r.owner}" data-nick="${esc(r.nick)}" ${full ? 'disabled' : ''}>${full ? '가득 찼어요' : '방문하기 ▶'}</button>
    </div>`;
  }

  async toggleFav(owner, btn) {
    const on = !this.favs.has(owner);
    const r = await setFavorite(owner, on);
    if (r.error) return this.game.toast(errText(r.error));
    on ? this.favs.add(owner) : this.favs.delete(owner);
    btn.classList.toggle('on', on);
    btn.textContent = on ? '♥' : '♡';
  }
}

// ── 📒 방명록 ─────────────────────────────
export class GuestbookUI extends Panel {
  constructor(game) {
    super(game, 'guestbook');
    this.sticker = null;
    this.el.innerHTML = `<div class="card gb-card">
      <div class="vs-head"><b class="gb-title">📒 방명록</b><button class="x" data-close>✕</button></div>
      <div class="gb-write">
        <div class="gb-stickers">${GB_STICKERS.map(([id, e]) => `<button data-st="${id}">${e}</button>`).join('')}</div>
        <div class="gb-row"><input class="gb-input" maxlength="40" placeholder="한 줄 남기기 (40자, 스티커만도 OK)"><button class="big gb-send">남기기</button></div>
        <small class="gb-note">한 방에 하루 1개 · 스티커만 남겨도 충분해 💌</small>
      </div>
      <div class="gb-list"></div></div>`;
    const q = (s) => this.el.querySelector(s);
    q('.gb-stickers').onclick = (e) => {
      const b = e.target.closest('[data-st]');
      if (!b) return;
      this.sticker = this.sticker === b.dataset.st ? null : b.dataset.st;
      for (const x of q('.gb-stickers').children) x.classList.toggle('on', x.dataset.st === this.sticker);
    };
    q('.gb-send').onclick = () => this.send();
    q('.gb-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) this.send();
      e.stopPropagation();
    });
    q('.gb-list').onclick = async (e) => {
      const b = e.target.closest('[data-hide]');
      if (!b) return;
      const r = await hideGuestbook(Number(b.dataset.hide), b.dataset.v === '1');
      if (r.error) return this.game.toast(errText(r.error));
      this.load();
    };
  }

  // owner = 방 주인 uid, mine = 내 방인지
  open(owner, nick, mine, focusSticker) {
    if (!this.game.net?.ws) return this.game.toast('📒 방명록은 서버에 연결되면 열려요');
    if (!this.show()) return;
    this.owner = owner;
    this.mine = mine;
    this.el.querySelector('.gb-title').textContent = `📒 ${mine ? '내' : `${nick}의`} 방명록`;
    this.el.querySelector('.gb-write').classList.toggle('hidden', mine);
    this.sticker = focusSticker ? 'wave' : null;
    for (const x of this.el.querySelector('.gb-stickers').children) x.classList.toggle('on', x.dataset.st === this.sticker);
    this.el.querySelector('.gb-input').value = '';
    this.load();
  }

  async load() {
    const list = this.el.querySelector('.gb-list');
    list.innerHTML = '<p class="vs-empty">불러오는 중… 💗</p>';
    const rows = await readGuestbook(this.owner);
    list.innerHTML = rows.length
      ? rows.map((r) => `<div class="gb-entry ${r.hidden ? 'hid' : ''}"><span class="st">${STICKER[r.sticker] || '💬'}</span><div><b>${esc(r.nick)}</b> <small>${new Date(r.created_at).toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' })}</small><p>${esc(r.body) || ''}</p></div>${this.mine ? `<button class="soft" data-hide="${r.id}" data-v="${r.hidden ? 0 : 1}">${r.hidden ? '보이기' : '숨기기'}</button>` : ''}</div>`).join('')
      : `<p class="vs-empty">${this.mine ? '아직 방명록이 없어요 — 친구를 초대해 봐요 💌' : '첫 방명록을 남겨 봐요 💌'}</p>`;
  }

  async send() {
    const input = this.el.querySelector('.gb-input');
    const msg = input.value.trim();
    if (!msg && !this.sticker) return this.game.toast(errText('empty'));
    const btn = this.el.querySelector('.gb-send');
    btn.disabled = true;
    const r = await writeGuestbook(this.owner, msg, this.sticker);
    btn.disabled = false;
    if (r.error) return this.game.toast(`📒 ${errText(r.error)}`);
    input.value = '';
    this.game.toast('💌 방명록을 남겼어요!');
    this.game.onGuestbookWritten?.(!!this.sticker);
    this.load();
  }
}

// ── ⚙️ 방 설정 (이름·공개 범위·태그·방명록 받기·조용히 구경) ──
export class RoomInfoUI extends Panel {
  constructor(game) {
    super(game, 'roominfo');
    this.el.innerHTML = `<div class="card ri-card">
      <div class="vs-head"><b>⚙️ 내 방 설정</b><button class="x" data-close>✕</button></div>
      <label>방 이름 <input class="ri-name" maxlength="20" placeholder="예: 나나의 핑크 다꾸방"></label>
      <div class="ri-sec">공개 범위</div><div class="ri-vis ri-opts"></div>
      <div class="ri-sec">방 태그 (최대 5개)</div><div class="ri-tags ri-opts"></div>
      <div class="ri-sec">방명록 받기</div><div class="ri-gb ri-opts"></div>
      <label class="ri-check"><input type="checkbox" class="ri-quiet"> 💬 조용히 구경 허용</label>
      <div class="pp-actions"><button class="big ri-save">저장</button><button class="soft" data-close>닫기</button></div></div>`;
    const pick = (sel, multi, max) => {
      this.el.querySelector(sel).onclick = (e) => {
        const b = e.target.closest('[data-v]');
        if (!b) return;
        if (!multi) for (const x of b.parentElement.children) x.classList.toggle('on', x === b);
        else if (b.classList.contains('on') || b.parentElement.querySelectorAll('.on').length < max) b.classList.toggle('on');
        else this.game.toast(`태그는 ${max}개까지 골라요`);
      };
    };
    pick('.ri-vis');
    pick('.ri-tags', true, 5);
    pick('.ri-gb');
    this.el.querySelector('.ri-name').addEventListener('keydown', (e) => e.stopPropagation());
    this.el.querySelector('.ri-save').onclick = () => this.save();
  }

  open(info) {
    if (!this.game.net?.ws) return this.game.toast('⚙️ 방 설정은 서버에 연결되면 바꿀 수 있어요');
    if (!this.show()) return;
    const i = info || {};
    const opts = (sel, list, cur) => (this.el.querySelector(sel).innerHTML = list.map(([v, n]) => `<button class="${[].concat(cur).includes(v) ? 'on' : ''}" data-v="${v}">${n}</button>`).join(''));
    this.el.querySelector('.ri-name').value = i.name || '';
    opts('.ri-vis', Object.entries(VIS_TEXT), i.visibility || 'public');
    opts('.ri-tags', ROOM_TAGS.map((t) => [t, `#${t}`]), i.tags || []);
    opts('.ri-gb', [['all', '모두'], ['friends', '친구만'], ['closed', '닫기']], i.guestbook_policy || 'all');
    this.el.querySelector('.ri-quiet').checked = i.allow_quiet !== false;
  }

  async save() {
    const on = (sel) => [...this.el.querySelectorAll(`${sel} .on`)].map((b) => b.dataset.v);
    const info = { room_name: this.el.querySelector('.ri-name').value.trim(), vis: on('.ri-vis')[0] || 'public', room_tags: on('.ri-tags') };
    const opt = { quiet: this.el.querySelector('.ri-quiet').checked, gb: on('.ri-gb')[0] || 'all' };
    const [a, b] = await Promise.all([setRoomInfo(info), setRoomOptions(opt)]);
    const err = a.error || b.error;
    if (err) return this.game.toast(`⚙️ ${errText(err)}`);
    this.close();
    this.game.toast('⚙️ 방 설정을 저장했어요 💗');
    this.game.onRoomInfoSaved?.({ name: info.room_name, visibility: info.vis, tags: info.room_tags, allow_quiet: opt.quiet, guestbook_policy: opt.gb });
  }
}

// ── 방 툴바 (내 방: 꾸미기·방명록·방 설정 / 남의 방: 방명록·인사 스티커) ──
export class RoomBar {
  constructor(game) {
    this.game = game;
    const el = document.createElement('div');
    el.id = 'room-bar';
    el.className = 'hidden';
    document.body.appendChild(el);
    el.onclick = (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (!a || game.mode !== 'play') return;
      const own = !game.roomOwner;
      if (a === 'decor') game.openDecor();
      else if (a === 'garden') game.gardenUI.open();
      else if (a === 'gb') game.guestbook.open(game.roomOwner || game.myUid, game.roomOwnerName, own);
      else if (a === 'hi') game.guestbook.open(game.roomOwner, game.roomOwnerName, false, true);
      else if (a === 'vote') game.feed?.vote(game.roomOwner); // 🏆 이달의 룸 투표 (기획 24-5-1)
      else if (a === 'info') game.roomInfoUI.open(game.myRoomInfo);
      else if (a === 'photo') game.openPhoto?.();
      else if (a === 'closet') game.state.lookChosen === false ? game.openCloset('first') : game.toggleBag(true); // 👗 하단 바에서 옮겨 옴 (C·B 키 그대로)
      else if (a === 'trinkets') game.openDecor(); // 📦 소품함 = 가진 소품 목록 = 꾸미기 화면 (1팀 12/11, 같은 기능이라 합침)
    };
    this.el = el;
  }
  update(mapId) {
    const inRoom = mapId === 'room';
    this.el.classList.toggle('hidden', !inRoom);
    if (!inRoom) return;
    const photo = CHAR2D ? `<button data-a="photo">${gi('ui-photo', '📸')} 사진</button>` : ''; // 2D 방에서만
    this.el.innerHTML = this.game.roomOwner
      ? `<button data-a="gb">${giSoon('ui-guestbook', '')} 방명록</button><button data-a="hi">${giSoon('ui-hello', '')} 인사 스티커</button><button data-a="vote">${gi('ui-vote', '🏆')} 투표</button>` + photo
      : `<button data-a="decor" class="main">${gi('ui-bag', '')} 꾸미기·소품함</button>` + (featureOn('phone') ? `<button data-a="closet">${gi('ui-closet', '👗')} 옷장</button>` : '') + photo + (featureOn('phone') ? '' : `<button data-a="garden">${gi('ui-garden', '🌷')} 가든</button>`) + '<button data-a="gb">' + giSoon('ui-guestbook', '') + ' 방명록</button><button data-a="info">' + gi('ui-settings', '⚙️') + ' 방 설정</button>';
  }
}
