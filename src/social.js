// 👥 Tab 접속자 목록 (기획 02) + 🚨 신고 · 🚫 차단 (기획 01 5번 · 05)
// 데이터: OnlineNet.peers (같은 맵·채널 사람), 신고·차단은 Supabase 표에 바로 (auth.js)
// 친구·귓속말 버튼은 서버(친구 표·중계)가 열리면 붙인다.
import { on as featureOn } from './features.js';
import * as THREE from 'three';
import { getSession, reportUser, blockUser, unblockUser, myBlocks } from './auth.js';
import { CLOTHES, COLOR_NAMES, hasColorPickOld as hasColorPick } from './avatar.js';
import { MAP_INFO } from './maps.js';

const NICKS = 'garu-blocked-nicks'; // 차단한 사람 닉네임 (차단 목록에 이름 보여 주려고 이 기기에만)
const REASONS = ['욕설', '성희롱·불쾌한 말', '도배', '외부 연락 유도', '기타'];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class Social {
  constructor(game) {
    this.game = game;
    this.net = null;
    this.blocked = new Map(); // uid → {at}
    this.nicks = JSON.parse(localStorage.getItem(NICKS) || '{}');
    this.log = []; // 이 맵 최근 채팅 (신고 증거용 20줄)
    this.reported = new Set();
    this.build();
  }

  get ready() {
    return !!this.net;
  }

  isBlocked(uid) {
    return this.blocked.has(uid);
  }

  build() {
    // 👥 버튼: 오른쪽 위 ? 와 미니맵 사이
    const b = document.createElement('button');
    b.id = 'btn-people';
    b.className = 'pill hidden';
    b.title = '같은 맵 사람들 (Tab)';
    b.onclick = () => this.toggle();
    document.querySelector('.top-right').insertBefore(b, document.getElementById('minimap-btn'));
    this.btn = b;
    const p = document.createElement('div');
    p.id = 'people';
    p.className = 'hidden';
    p.innerHTML = `<div class="pp-head"><span id="pp-title"></span><button id="pp-close">✕</button></div>
      <input id="pp-search" placeholder="🔍 닉네임 찾기" maxlength="8" autocomplete="off" />
      <div id="pp-list"></div><div id="pp-foot"></div>`;
    document.body.appendChild(p);
    this.panel = p;
    p.querySelector('#pp-close').onclick = () => this.close();
    p.querySelector('#pp-search').oninput = () => this.render();
    const m = document.createElement('div');
    m.id = 'pp-modal';
    m.className = 'overlay hidden';
    document.body.appendChild(m);
    this.modal = m;
  }

  // 온라인 연결되면 main.js가 불러 줌
  async attach(net) {
    if (!net?.peers) return;
    this.net = net;
    this.btn.classList.remove('hidden');
    // 신고 증거: 차단 필터보다 먼저 모든 채팅을 기록 / 차단한 사람 채팅은 채팅창에 안 보냄
    const emit = net.emit.bind(net);
    net.emit = (evt, data) => {
      if (evt === 'chat') {
        this.log.push({ uid: data.uid, nick: data.nick, text: data.text, at: new Date().toISOString() });
        if (this.log.length > 20) this.log.shift();
        if (this.blocked.has(data.uid)) return;
      }
      if (evt === 'global' && this.blocked.has(data?.uid)) return; // 차단한 사람 전체 채팅도 숨김
      if (evt === 'status' && data?.room) this.log = []; // 맵(방)이 바뀌면 새로
      emit(evt, data);
    };
    net.on('peers', () => this.refresh());
    try {
      const s = await getSession();
      if (s) {
        this.me = s.uid;
        for (const b of await myBlocks(s)) this.blocked.set(b.blocked, { at: b.created_at });
      }
    } catch {
      /* 오프라인이면 그냥 빈 목록 */
    }
    this.refresh();
  }

  peers() {
    return this.net ? [...this.net.peers.values()] : [];
  }

  refresh() {
    this.update(true); // 차단 바뀌면 바로 숨기기/보이기
    const n = this.peers().filter((p) => !this.blocked.has(p.uid)).length + 1;
    this.btn.textContent = `👥 ${n}`;
    if (!this.panel.classList.contains('hidden')) this.render();
  }

  toggle() {
    if (this.panel.classList.contains('hidden')) this.open();
    else this.close();
  }

  open() {
    if (!this.net || this.game.mode !== 'play') return;
    this.panel.classList.remove('hidden');
    document.body.classList.add('people-open');
    this.render();
  }

  close() {
    this.panel.classList.add('hidden');
    document.body.classList.remove('people-open');
  }

  get isOpen() {
    return !this.panel.classList.contains('hidden');
  }

  render() {
    const g = this.game;
    const q = this.panel.querySelector('#pp-search').value.trim();
    const all = this.peers();
    const shown = all.filter((p) => !this.blocked.has(p.uid) && (!q || p.nick.includes(q)));
    const hidden = all.length - all.filter((p) => !this.blocked.has(p.uid)).length;
    this.panel.querySelector('#pp-title').textContent = `${MAP_INFO[g.mapId]?.emoji || ''} ${MAP_INFO[g.mapId]?.name || ''} · 1채널 · ${all.length - hidden + 1}명`;
    const list = this.panel.querySelector('#pp-list');
    list.innerHTML = '';
    const sec = (t) => {
      const d = document.createElement('div');
      d.className = 'pp-sec';
      d.textContent = t;
      list.appendChild(d);
    };
    sec('⭐ 나');
    list.appendChild(this.row({ nick: g.state.name, outfit: g.outfit() }, true));
    const F = g.friends;
    const fr = shown.filter((p) => F?.isFriend(p.uid));
    const rest = shown.filter((p) => !F?.isFriend(p.uid));
    if (fr.length) {
      sec(`💗 친구 ${fr.length}`);
      for (const p of fr) list.appendChild(this.row(p));
    }
    shown.length = 0;
    shown.push(...rest);
    sec(`🌸 같은 맵 ${shown.length}`);
    if (!shown.length) {
      const e = document.createElement('div');
      e.className = 'pp-empty';
      e.textContent = q ? '찾는 닉네임이 없어요' : '아직 아무도 없어요. 친구를 불러 봐요 💌';
      list.appendChild(e);
    }
    for (const p of shown) list.appendChild(this.row(p));
    this.panel.querySelector('#pp-foot').textContent = hidden ? `🚫 차단한 사람 ${hidden}명은 숨겼어요` : '';
  }

  // 한 줄: 작은 그림 대신 옷·머리 색 동그라미 + 닉네임 + 버튼
  row(p, me = false) {
    const o = me ? p.outfit : this.outfitOf(p);
    const r = document.createElement('div');
    r.className = 'pp-row' + (me ? ' me' : '');
    r.innerHTML = `<span class="pp-ava" style="--hair:${o.hair || '#ffe38a'};--top:${o.top?.color || '#ff7fbf'};--skin:${o.skin || '#f6c7a8'}"><i></i><b></b></span>
      <span class="pp-nick">${esc(p.nick)}${me ? ' <small>(나)</small>' : this.game.friends?.isFriend(p.uid) ? ' <small>💗친구</small>' : this.game.friends?.pending(p.uid) ? ' <small>⏳신청중</small>' : ''}</span>`;
    if (!me && featureOn('dm')) {
      const wh = document.createElement('button');
      wh.className = 'pp-btn';
      wh.title = '귓속말';
      wh.textContent = '💌';
      wh.onclick = (e) => { e.stopPropagation(); this.close(); this.game.chat?.whisperTo(p.nick); };
      r.appendChild(wh);
      const where = document.createElement('button');
      where.className = 'pp-btn';
      where.title = '어디 있지?';
      where.textContent = '📍';
      where.onclick = (e) => { e.stopPropagation(); this.ping(p.uid); };
      const more = document.createElement('button');
      more.className = 'pp-btn';
      more.title = '더보기';
      more.textContent = '⋯';
      more.onclick = (e) => { e.stopPropagation(); this.card(p); };
      r.append(where, more);
      r.onclick = () => this.card(p);
    }
    return r;
  }

  outfitOf(p) {
    try {
      return JSON.parse(p.outfitKey || '{}');
    } catch {
      return {};
    }
  }

  // 꾸민 모습 카드 (입은 옷 이름) + 차단·신고
  card(p) {
    const o = this.outfitOf(p);
    const wear = ['dress', 'top', 'bottom', 'shoes', 'legs', 'acc', 'neck', 'hand'].filter((k) => !(o.dress && (k === 'top' || k === 'bottom'))).map((k) => o[k] && CLOTHES[o[k].id] && `${CLOTHES[o[k].id].icon} ${CLOTHES[o[k].id].name}${o[k].color && hasColorPick(CLOTHES[o[k].id]) ? ` (${COLOR_NAMES[o[k].color] || ''})` : ''}`).filter(Boolean);
    this.showModal(`
      <div class="pp-card">
        <div class="pp-card-head"><span class="pp-ava big" style="--hair:${o.hair || '#ffe38a'};--top:${o.top?.color || '#ff7fbf'};--skin:${o.skin || '#f6c7a8'}"><i></i><b></b></span><b>${esc(p.nick)}</b></div>
        <div class="pp-wear">${wear.length ? wear.join('<br>') : '꾸민 모습 정보가 아직 없어요'}</div>
        <div class="pp-actions">
          ${this.game.friends?.isFriend(p.uid) ? '<button class="soft" disabled>💗 친구</button>' : this.game.friends?.pending(p.uid) ? '<button class="soft" disabled>⏳ 신청중</button>' : '<button class="soft" data-a="friend">👋 친구 신청</button>'}
          ${this.game.openProfile ? '<button class="soft" data-a="profile">👤 프로필</button>' : ''}
          ${featureOn('dm') && this.game.phone ? '<button class="soft" data-a="dm">💬 DM</button>' : featureOn('oldWhisper') ? '<button class="soft" data-a="whisper">💌 귓속말</button>' : ''}
        </div>
        <div class="pp-actions">
          <button class="soft" data-a="ping">📍 어디 있지?</button>
          <button class="soft" data-a="block">🚫 차단</button>
          <button class="soft danger" data-a="report">🚨 신고</button>
        </div>
        ${this.inMyRoom() ? '<div class="pp-actions"><button class="soft danger" data-a="kick">🚪 내보내기</button><button class="soft danger" data-a="kickblock">🚪 내보내고 차단</button></div>' : ''}
        <button class="link" data-a="close">닫기</button>
      </div>`, {
      kick: () => this.kick(p),
      kickblock: async () => {
        if (await this.kick(p)) this.block(p);
      },
      ping: () => { this.hideModal(); this.ping(p.uid); },
      friend: async () => { this.hideModal(); await this.game.friends?.request(p.uid, p.nick); this.render(); },
      whisper: () => { this.hideModal(); this.close(); this.game.chat?.whisperTo(p.nick); },
      profile: () => { this.hideModal(); this.close(); this.game.openProfile({ uid: p.uid, nick: p.nick }); }, // 👤 1팀 프로필 카드 (2팀 연결)
      dm: () => { this.hideModal(); this.close(); this.game.phone.dmWith(p.uid); }, // 💬 DM (친구·같은 모임만 — 아니면 '보낼 수 없는 상대')
      block: () => this.block(p),
      report: () => this.reportForm(p),
      close: () => this.hideModal(),
    });
  }

  // 🚪 방 주인만: 내 방에 들어온 사람 내보내기 (서버가 24시간 재입장 막음, 상대에겐 '방 주인이 방을 정리했어요'만)
  inMyRoom() {
    return this.game.mapId === 'room' && !this.game.roomOwner;
  }
  async kick(p) {
    if (!this.inMyRoom() || !this.net?.send) return false;
    if (!confirm(`${p.nick}님을 내 방에서 내보낼까요?\n24시간 동안 다시 못 들어와요. (상대에게는 이유가 안 보여요)`)) return false;
    this.net.send({ type: 'kick', uid: p.uid });
    this.hideModal();
    this.game.toast(`🚪 ${p.nick}님을 내보냈어요`);
    return true;
  }

  showModal(html, actions) {
    this.modal.innerHTML = html;
    this.modal.classList.remove('hidden');
    this.modal.onclick = (e) => {
      if (e.target === this.modal) return this.hideModal();
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a && actions[a]) actions[a](e);
    };
  }

  hideModal() {
    this.modal.classList.add('hidden');
    this.modal.innerHTML = '';
  }

  // 📍: 목록 닫고 그 사람 머리 위에 3초간 💗 화살표
  ping(uid) {
    const p = this.net?.peers.get(uid);
    if (!p) return this.game.toast('이미 나간 사람이에요');
    this.close();
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 4), new THREE.MeshBasicMaterial({ color: '#ff4fa0' }));
    arrow.rotation.x = Math.PI;
    p.group.add(arrow);
    const t0 = performance.now();
    const tick = () => {
      const t = (performance.now() - t0) / 1000;
      arrow.position.y = 2.9 + Math.sin(t * 6) * 0.12;
      arrow.rotation.y = t * 3;
      if (t < 3 && arrow.parent) requestAnimationFrame(tick);
      else {
        arrow.parent?.remove(arrow);
        arrow.geometry.dispose();
        arrow.material.dispose();
      }
    };
    tick();
    this.game.toast(`📍 ${p.nick} 머리 위에 💗 화살표!`);
  }

  async block(p) {
    if (!confirm(`${p.nick}님을 차단할까요?\n캐릭터·말풍선·채팅이 서로 안 보이게 돼요. ⚙️ 설정 → 차단 목록에서 풀 수 있어요.`)) return;
    const s = await getSession();
    if (!s) return this.game.toast('로그인이 필요해요');
    const err = await blockUser(s, p.uid);
    if (err) return this.game.toast('⚠️ ' + err);
    this.blocked.set(p.uid, { at: new Date().toISOString() });
    this.nicks[p.uid] = p.nick;
    localStorage.setItem(NICKS, JSON.stringify(this.nicks));
    this.hideModal();
    this.refresh();
    this.render();
    this.game.toast(`🚫 ${p.nick}님을 차단했어요`);
  }

  async unblock(uid) {
    const s = await getSession();
    if (!s) return this.game.toast('로그인이 필요해요');
    const err = await unblockUser(s, uid);
    if (err) return this.game.toast('⚠️ ' + err);
    this.blocked.delete(uid);
    this.refresh();
    this.game.toast(`차단을 풀었어요 (${this.nicks[uid] || '알 수 없음'})`);
  }

  // ⚙️ 설정 → 차단 목록에서 씀
  blockedList() {
    return [...this.blocked.entries()].map(([uid, b]) => ({ uid, nick: this.nicks[uid] || '(이름 모름)', at: b.at }));
  }

  reportForm(p) {
    if (this.reported.has(p.uid)) return this.game.toast('이미 신고했어요. 운영자가 확인 중이에요 💗');
    this.showModal(`
      <div class="pp-card">
        <div class="pp-card-head"><b>🚨 ${esc(p.nick)} 신고</b></div>
        <div class="pp-reasons">${REASONS.map((r, i) => `<label><input type="radio" name="rr" value="${r}" ${i === 0 ? 'checked' : ''}/> ${r}</label>`).join('')}</div>
        <input id="rr-etc" maxlength="30" placeholder="기타 이유 (30자)" autocomplete="off" />
        <p class="hint">이 맵의 최근 대화 20줄이 같이 보내져요. 운영자만 봐요.</p>
        <div class="pp-actions">
          <button class="soft" data-a="cancel">취소</button>
          <button class="big" data-a="send">신고하기</button>
        </div>
      </div>`, {
      cancel: () => this.hideModal(),
      send: async (e) => {
        e.target.disabled = true;
        let reason = this.modal.querySelector('input[name=rr]:checked').value;
        const etc = this.modal.querySelector('#rr-etc').value.trim();
        if (reason === '기타') reason = etc ? `기타: ${etc}` : '기타';
        else if (etc) reason += ` (${etc})`;
        const s = await getSession();
        if (!s) return this.game.toast('로그인이 필요해요');
        const err = await reportUser(s, p.uid, reason, { map: this.game.mapId, lines: this.log.slice(-20) });
        if (err) {
          e.target.disabled = false;
          return this.game.toast('⚠️ ' + err);
        }
        this.reported.add(p.uid);
        this.hideModal();
        this.game.toast('신고해 줘서 고마워요. 운영자가 확인할게요 💗');
      },
    });
  }

  // 매 프레임: 차단한 사람 캐릭터(말풍선 포함) 숨김
  update(force) {
    if (!this.net || (!this.blocked.size && !force)) return;
    for (const p of this.net.peers.values()) p.group.visible = !this.blocked.has(p.uid);
  }
}
