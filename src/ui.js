import { A51 } from './avatar51Flag.js';
import { SKIN, HAIR_COLORS, CLOTH_COLORS, COLOR_NAMES, HAIR_STYLES, CLOTHES, KIND_NAME, FACE_SHAPES, BODY_PRICES, PREMIUM_FACE_PRICE, faceShapePrice, bodyChanges, FACE_PARTS, facePart, hasColorPick, hasColorPickOld, clothColorsOf, PATTERN_NAMES, isOldColor, REMOVABLE } from './avatar.js';
import { thumbUrl } from './clothThumb.js';
import { CROPS, FRUITS, EGGS, GRILL, GRILL_SEC, FOOD, GRILL_ENERGY, BURNT_ENERGY, ENERGY, RECIPES, BUFFS, FISH, CAMP_SHOP, STAR } from './items.js';
import { ENABLED as ONLINE } from './multiplayer.js';
import { rubyHtml, refreshRuby } from './ruby.js'; // 💎 루비 합계 (2팀, schema-50 · iOS 앱은 숨김)
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
import { faceThumb, hairStandIn } from './faceThumbs.js'; // 🙂 얼굴 고르기 그림 버튼 (기획 50 3장)
import { setClosetFace } from './dollStage.js'; // 얼굴 칸 고르는 동안 큰 인형 얼굴 확대
import { gi, giSoon, iconUrl, itemIcon, bbqIcon, buffIcon } from './icons.js'; // 🖼️ 14번 그림 아이콘
import { IOS_APP, TOSS_APP } from './platform.js'; // 도움말 상점 줄 판별 (기획 47번 5-2)

// 닉네임 규칙: 한글·영문·숫자만, 띄어쓰기·특수문자 금지, 2~8자. 문제 없으면 ''
export function nameError(v) {
  if (!v) return '닉네임을 입력해줘 (2~8자)';
  if (/\s/.test(v)) return '띄어쓰기는 쓸 수 없어요';
  if (/[ㄱ-ㅎㅏ-ㅣ]/.test(v)) return 'ㄱ·ㅏ 같은 낱자 말고 완성된 글자로 써줘';
  if (/[^가-힣a-zA-Z0-9]/.test(v)) return '한글·영문·숫자만 쓸 수 있어요 (특수문자·이모지 X)';
  const n = [...v].length;
  if (n < 2) return '2자 이상으로 써줘';
  if (n > 8) return '8자까지만 돼요';
  if (RESERVED_NICKS.includes(v.toLowerCase())) return '운영자·NPC 이름은 쓸 수 없어요';
  return '';
}
// 서버 reserved_nicknames(docs/supabase-schema.sql)와 같게 유지 + 뷰티 거리 NPC
const RESERVED_NICKS = ['운영자', '관리자', '운영팀', '관리자팀', '갸루의숲', 'gm', 'admin', '루루', '미나', '세라', '순자', '순자할머니', '레나', '하루', '유리', '유리원장', '코코', '소라', '리코'];

const $ = (id) => document.getElementById(id);

export function formatTime(min) {
  const h24 = Math.floor(min / 60) % 24;
  const m = Math.floor((min % 60) / 10) * 10;
  const ampm = h24 < 12 ? '오전' : '오후';
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${ampm} ${h}:${String(m).padStart(2, '0')}`;
}

const BAG_SLOTS = 24;

export class UI {
  constructor(game) {
    this.game = game;
    this.lastClock = null;
    this.lastAction = null;
    this.lastGuide = '';
    this.typer = null;
    this.bagTab = 'clothes';
    this.firstOutfit = null; // 첫 꾸미기에서 고르는 기본 옷 색
    $('nick-chip').onclick = () => this.game.nickUI.open();
    $('btn-help').onclick = () => game.mode === 'play' && this.showHelp(true);
    $('help-close').onclick = () => this.showHelp(false);
    // (처음부터 다시하기는 설정 > 내 계정 맨 아래로 옮김 — 기획 47번 4-2)
    $('action-btn').onclick = () => game.interact();
    $('guide-btn').onclick = () => game.followGuide();
    $('bag-close').onclick = () => game.toggleBag(false);
    $('dialog-text').onclick = () => this.finishTyping();
    // 퀘스트 카드는 상태 카드(이름·날짜·돈·기력·효과) 바로 아래에 붙임 — 줄 수·글꼴·화면 크기가 바뀌어도 안 겹치게
    const stats = document.querySelector('#hud .stats');
    const placeQuest = () => {
      const b = stats.getBoundingClientRect();
      if (b.height) $('quest').style.top = `${Math.round(b.bottom + 8)}px`;
    };
    new ResizeObserver(placeQuest).observe(stats);
    addEventListener('resize', placeQuest);
  }

  // ── HUD ───────────────────────────────────
  updateHUD() {
    const s = this.game.state;
    // 리본룸: 방 안 = "OO의 리본룸" + 공개 방·n/8명, 마을 = 닉네임 (+💰). 시계는 캠프에서만
    $('hud-name').textContent = this.game.mapId === 'room' ? this.game.roomTitle() : s.name || '갸루 빌리지';
    $('hud-coins').textContent = s.coins.toLocaleString();
    this.updateEnergy();
    const b = this.game.buff?.();
    $('hud-buff').innerHTML = b ? `${gi(buffIcon(b), BUFFS[b].icon)} ${BUFFS[b].name}` : '';
    $('hud-buff').title = b ? BUFFS[b].desc : '';
    $('hud-buff').classList.toggle('hidden', !b);
    document.body.classList.toggle('has-buff', !!b); // 퀘스트 카드를 한 줄 아래로
    this.lastClock = null;
    this.updateClock();
    this.renderHotbar();
    this.renderQuest();
    if (this.game.mode === 'bag') this.renderBag();
  }

  updateEnergy() {
    const e = Math.round(this.game.state.energy);
    if (e === this.lastEnergy) return;
    this.lastEnergy = e;
    $('hud-energy').textContent = `${e}/${ENERGY.max}`;
    $('hud-ebar').style.width = `${(e / ENERGY.max) * 100}%`;
    $('hud-ebar').classList.toggle('low', e < 20);
  }

  updateClock() {
    const s = this.game.state;
    const map = this.game.mapId;
    // 첫 10분 HUD 이모지 → 그림·글자 (관리자팀 12/18): 공개 범위는 글자만(앞 이모지 뺌) · 사람 수는 ui-friends 그림
    const vis = this.game.roomInfo?.visibility || 'private';
    const txt = map === 'room' ? `<span class="hc-seg">${vis === 'private' ? giSoon('ui-lock', '') + ' ' : ''}${esc(String(this.game.roomVisText() || '').replace(/^\S+\s/, ''))}</span> · <span class="hc-seg">${gi('ui-friends', '')} ${this.game.chat?.count || 1}/8명</span>` : map === 'camp' ? `${s.day}일째 · ${formatTime(s.time)}` : '';
    if (txt !== this.lastClock) {
      $('hud-clock').innerHTML = txt;
      $('hud-clock').classList.toggle('late', map === 'camp' && s.time >= 24 * 60);
      $('hud-clock').classList.toggle('hidden', !txt);
      this.lastClock = txt;
    }
  }

  // 핫바: 가방 버튼만 (예전 씨앗 칸은 기획 13번대로 지움 — 정원은 🌷 가든)
  renderHotbar() {
    const el = $('hotbar');
    el.innerHTML = '';
    const bag = document.createElement('button');
    bag.className = 'slot bag-btn';
    bag.innerHTML = '<span class="key">B</span><span class="emo">' + gi('ui-bag', '') + '</span><span class="lbl">가방</span>';
    bag.onclick = () => this.game.toggleBag(true);
    el.appendChild(bag);
  }

  renderQuest() {
    const obj = this.game.objective();
    const el = $('quest');
    // 토스 검토(12/17): 진행 카드가 작고 배경과 겹쳐 안 읽힘 → '필수 1/3' 같은 단계는 분홍 칸으로 따로, 본문은 크게·진하게 (style.css #quest)
    const m = obj && /^(\S*\s*\d+\/\d+)\s*·\s*([\s\S]*)$/.exec(obj.text);
    const body = m ? `<span class="q-step">${m[1]}</span><span class="q-text">${m[2]}</span>` : `<span class="q-text">📜 ${obj?.text || ''}</span>`;
    el.innerHTML = obj ? `${body}${obj.skip ? '<button class="q-skip">건너뛰기</button>' : ''}` : '';
    const sk = el.querySelector('.q-skip');
    if (sk) sk.onclick = () => this.game.tutSkip();
    el.classList.toggle('hidden', !obj);
  }

  // 길 안내 버튼: 화면 기준 방향 화살표 + 거리
  updateGuide(obj, playerPos) {
    const btn = $('guide-btn');
    if (!btn) return; // (?dolltest 화면처럼 게임 UI 가 없을 때)
    let show = false;
    if (obj && obj.pos) {
      const dx = obj.pos.x - playerPos.x, dz = obj.pos.z - playerPos.z;
      const d = Math.hypot(dx, dz);
      show = d > obj.arriveDist;
      if (show) {
        const deg = (Math.atan2(dx, -dz) * 180) / Math.PI; // 카메라가 -z를 보므로 화면 위 = -z
        $('guide-arrow').style.transform = `rotate(${deg.toFixed(0)}deg)`;
        const txt = `${obj.place}까지 ${Math.round(d)}m`;
        if (txt !== this.lastGuide) {
          $('guide-text').textContent = txt;
          this.lastGuide = txt;
        }
      }
    }
    btn.classList.toggle('hidden', !show);
  }

  setAction(label) {
    if (label === this.lastAction) return;
    this.lastAction = label;
    const b = $('action-btn');
    b.classList.toggle('hidden', !label);
    b.innerHTML = label ? `${label}<small>E / 스페이스</small>` : '';
  }

  toast(msg) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    $('toasts').appendChild(t);
    setTimeout(() => t.classList.add('out'), 2600);
    setTimeout(() => t.remove(), 3100);
  }

  // ── 대화창 ─────────────────────────────────
  dialog(speaker, text, options, { grid = false } = {}) {
    const box = $('dialog');
    box.classList.remove('hidden');
    document.body.classList.add('dialog-open');
    // 제작자 12/24: NPC 와 말하는 중이면 오른쪽 위 ✕ 로 언제든 나가기 (주민 대화엔 닫는 단추가 없었음). 튜토리얼 안내 창은 자기 단추로만
    const x = $('dialog-x');
    const npcTalk = !!this.game?.talkingTo;
    x.classList.toggle('hidden', !npcTalk);
    box.classList.toggle('has-x', npcTalk);
    x.onclick = () => this.game.endTalk();
    $('dialog-speaker').textContent = speaker;
    const tEl = $('dialog-text');
    clearInterval(this.typer);
    let i = 0;
    tEl.textContent = '';
    this.fullText = text;
    this.typer = setInterval(() => {
      i += 2;
      tEl.textContent = text.slice(0, i);
      if (i >= text.length) clearInterval(this.typer);
    }, 22);
    const oEl = $('dialog-options');
    oEl.className = grid ? 'grid' : '';
    oEl.innerHTML = '';
    for (const o of options) {
      const b = document.createElement('button');
      if (o.html) b.innerHTML = o.html; // 그림 아이콘이 든 단추 (코드 안 글자만)
      else b.textContent = o.label;
      if (iconUrl(o.icon)) { // 🖼️ 그림 아이콘 (label 앞)
        const im = document.createElement('img');
        Object.assign(im, { className: 'gi', src: iconUrl(o.icon), alt: '', draggable: false });
        b.prepend(im);
      }
      b.disabled = !!o.disabled;
      if (o.swatch) {
        b.classList.add('sw-opt');
        b.style.setProperty('--sw', o.swatch);
      }
      b.onclick = () => {
        this.finishTyping();
        o.fn();
      };
      oEl.appendChild(b);
    }
  }

  finishTyping() {
    clearInterval(this.typer);
    if (this.fullText != null) $('dialog-text').textContent = this.fullText;
  }

  closeDialog() {
    clearInterval(this.typer);
    $('dialog').classList.add('hidden');
    document.body.classList.remove('dialog-open');
  }

  // ── 몸 꾸미기: 처음 만들기(first) / 헤어살롱(hair) / 태닝샵(skin) / 뷰티클리닉(face) ──
  showCloset(show, kind = 'first') {
    this.closetKind = kind;
    // 💇 무료 다시 고르기 (튜토리얼 중·24시간) = 처음 만들기 화면을 다시 — 기본 옷 선물은 한 번만
    this.closetRepick = show && kind === 'first' && !!this.game.state.lookChosen;
    if (show) this.closetMore = false; // ✨ 더 꾸미기 접힘 (기획 45 4-A-3)
    if (show) this.closetFace = false; // 🙂 얼굴 칸을 누르기 전엔 전신 (뷰티클리닉은 늘 얼굴)
    if (show) this.firstOutfit = kind === 'first' && !this.closetRepick ? { top: '#ff7fbf', bottom: '#ffffff', shoes: '#ffffff' } : null; // 🎨 기획 41: 시작 옷도 허용 색만 (부츠 = 블랙·화이트·브라운)
    this.nameDraft = null;
    if (!show) this.firstOutfit = null;
    $('closet').classList.toggle('hidden', !show);
    document.body.classList.toggle('closet-open', show);
    const titles = {
      first: [gi('ui-closet', '') + ' 내 캐릭터 만들기', '튜토리얼 끝날 때까지(최대 24시간) 무료로 몇 번이든 바꿀 수 있어요'], // 첫 10분 화면 이모지 → 그림·글자 (관리자팀 12/18) // 기획 45 4-A-3: 실제 규칙과 같게
      hair: ['헤어살롱 레나', '염색 · 헤어스타일'],
      skin: ['태닝샵 썬샤인', '피부톤'],
      face: ['뷰티클리닉', '얼굴형'],
    }[kind];
    document.querySelector('#closet .closet-head').innerHTML = `${titles[0]} <span id="closet-sub">${titles[1]}</span>`;
    $('closet-cancel').classList.toggle('hidden', kind === 'first');
    $('closet-cancel').onclick = () => this.game.closeCloset(false);
    $('closet-done').onclick = () => this.game.closeCloset(true);
    if (show) this.renderCloset();
  }

  renderCloset() {
    const g = this.game;
    const s = g.state;
    const kind = this.closetKind;
    const L = g.lookDraft;
    const fo = this.firstOutfit;
    const body = $('closet-body');
    const scroll = body.scrollTop;
    body.innerHTML = '';

    const section = (title) => {
      const sec = document.createElement('div');
      sec.className = 'sec';
      sec.innerHTML = `<div class="sec-title">${title}</div>`;
      const row = document.createElement('div');
      row.className = 'row';
      sec.appendChild(row);
      body.appendChild(sec);
      return row;
    };
    const rerender = () => {
      setClosetFace(kind === 'face' || !!this.closetFace);
      g.refreshAvatar();
      this.renderCloset();
    };
    setClosetFace(kind === 'face' || !!this.closetFace);
    const swatches = (title, colors, get, set) => {
      const row = section(title);
      for (const c of colors) {
        const b = document.createElement('button');
        b.className = 'sw' + (get() === c ? ' on' : '');
        b.style.background = c;
        b.title = COLOR_NAMES[c] || c;
        b.onclick = () => { set(c); this.closetFace = false; rerender(); };
        row.appendChild(b);
      }
    };
    const chips = (title, table, key, priceOf, curOf = (o) => o?.[key]) => {
      const row = section(title);
      for (const [id, v] of Object.entries(table)) {
        if (v.retired && curOf(s.look) !== id) continue; // 🙅 판매 끝난 선택지: 지금 그걸 쓰는 사람한테만 '(지금)'으로 보임
        if (kind === 'first' && v.isNew && !v.first) continue; // 💇 기획 31: 처음 고르기엔 새 헤어 중 first(히메컷·하이 포니)만
        const b = document.createElement('button');
        b.className = 'chip' + (curOf(L) === id ? ' on' : '');
        const cur = curOf(s.look) === id && kind !== 'first';
        if (v.ready === false) {
          // 그림이 아직 없는 선택지: 보이기만 하고 잠금
          b.innerHTML = `${giSoon('ui-lock', '')} ${esc(v.name)}${v.isNew ? ' · 준비 중' : ''}`; // 🔒 → 하트 자물쇠 그림 (41d1322)
          b.disabled = true;
          b.title = '준비 중이에요';
          b.style.opacity = '0.5';
        } else {
          b.textContent = v.name + (cur ? ' (지금)' : priceOf ? ` · ${priceOf(id)}💰` : '');
          if (v.isNew) b.insertAdjacentHTML('afterbegin', '<span class="new-tag">NEW</span>'); // 🆕 이모지 대신 글자 딱지
          b.onclick = () => { L[key] = id; this.closetFace = false; rerender(); };
        }
        row.appendChild(b);
      }
    };
    // 🙂 얼굴형·눈·코·입 = 내 얼굴이 들어간 작은 그림 버튼 + 이름은 아래 작게 (기획 50 3장, 관리자팀 12/22)
    //   그림은 faceThumbs.js 가 한 장씩 만들고 다시 씀 · 누르면 큰 인형이 얼굴로 확대 (setClosetFace)
    const thumbBase = { ...g.outfit(), faceShape: s.look?.faceShape || 'round', eyes: facePart(s.look, 'eyes'), nose: facePart(s.look, 'nose'), lips: facePart(s.look, 'lips') };
    const faceChips = (title, table, key, curOf = (o) => o?.[key], { priceOf, zoom = true } = {}) => {
      const row = section(title);
      row.classList.add('face-row', 'fr-' + key);
      for (const [id, v] of Object.entries(table)) {
        if (v.retired && curOf(s.look) !== id && !(A51 && id === 'updo' && kind === 'hair')) continue; // 올림머리: 새 캐릭터에선 살롱에서 다시 팖 (제작자 12/29 · 서버 가격 = schema-72). 처음 고르기는 서버가 안 받아서 뺌
        if (v.premium && (!A51 || kind === 'first')) continue; // 프리미엄 얼굴형: 새 아바타(test)의 뷰티클리닉에서만 (가진 사람도 옛 화면엔 안 보임)
        if (kind === 'first' && v.isNew && !v.first) continue; // 💇 처음 고르기엔 새 헤어 중 first 만
        const b = document.createElement('button');
        b.className = 'fchip' + (curOf(L) === id ? ' on' : '');
        const cur = curOf(s.look) === id && kind !== 'first';
        const lock = v.ready === false;
        b.innerHTML = `<span class="fc-pic"><img alt="" draggable="false"></span><span class="fc-name">${lock ? giSoon('ui-lock', '') + ' ' : ''}${esc(v.name)}${priceOf && !cur && !lock ? `<small class="fc-pr">${priceOf(id)}💰</small>` : ''}</span>${cur ? '<span class="fc-now">지금</span>' : v.isNew || v.premium ? '<span class="fc-new">NEW</span>' : ''}`;
        const im = b.querySelector('img');
        const url = lock ? null : faceThumb(thumbBase, key, id, (u) => { if (u && im.isConnected) im.src = u; }); // 그림 없는 헤어(준비 중)는 안 그림
        if (url) im.src = url;
        else if (!lock && key === 'hairStyle' && A51) { const pic = b.querySelector('.fc-pic'); pic.classList.add('ld'); im.onload = () => pic.classList.remove('ld'); } // 51: 미리 구운 그림은 옛 인형 머리라 안 씀 → 그려질 때까지 은은한 로딩 모양
        else if (!lock && key === 'hairStyle') { const st = hairStandIn(id, thumbBase.hair); if (st) im.src = st; } // ⚡ 내 얼굴 그림 오기 전 미리 구운 헤어
        if (lock) { b.disabled = true; b.title = '준비 중이에요'; }
        else b.onclick = () => { L[key] = id; this.closetFace = zoom; rerender(); };
        row.appendChild(b);
      }
    };
    const faceParts = (paid) => {
      for (const k of ['eyes', 'nose', 'lips']) {
        const P = FACE_PARTS[k];
        const soon = !Object.values(P.list).some((v, i) => v.ready && Object.keys(P.list)[i] !== P.def);
        faceChips(`${P.title}${paid ? ` (${BODY_PRICES[k]}💰)` : ''}${soon ? ' · 준비 중' : ''}`, P.list, k, (o) => facePart(o, k));
      }
    };

    if (kind === 'first' && fo) {
      // 👗 코디 3개 중 하나 (13번 6장 ①) — 누르면 기본 옷 색·머리가 한 번에
      const PRESETS = [
        ['리본 핑크', { top: '#ff7fbf', bottom: '#ffffff', shoes: '#ffffff' }, { hair: '#ffe38a', hairStyle: 'twin' }],
        ['블랙 갸루', { top: '#2b2230', bottom: '#2b2230', shoes: '#ffffff' }, { hair: '#fff3c4', hairStyle: HAIR_STYLES.hime.ready === false ? 'long' : 'hime' }], // 기획 31: 블랙 갸루 = 히메컷 (그림 오면 자동)
        ['Y2K 반짝이', { top: '#ffffff', bottom: '#ff7fbf', shoes: '#8a5533' }, // 🎨 기획 41: 라벤더 티·하늘 치마 → 허용 색 (화이트 티·핑크 치마·브라운 부츠)
        { hair: '#ffb3d9', hairStyle: 'bob' }],
      ];
      const row = section(gi('ui-closet', '') + ' 오늘의 코디 (하나 골라 봐)');
      for (const [name, clothes, hair] of PRESETS) {
        const b = document.createElement('button');
        const on = fo.top === clothes.top && fo.bottom === clothes.bottom && fo.shoes === clothes.shoes;
        b.className = 'chip' + (on ? ' on' : '');
        b.textContent = name;
        b.onclick = () => {
          Object.assign(fo, clothes);
          Object.assign(L, hair);
          rerender();
        };
        row.appendChild(b);
      }
    }
    if (kind === 'first') {
      // 이름 칸 없음: 닉네임은 ✏️ 닉네임 정하기(nick.js)에서 따로
      // 기획 45 4-A-3: 첫 화면 = 코디 3개 + 머리만. 얼굴·피부·기본 옷 색은 [✨ 더 꾸미기]로 접기 (광고로 온 첫 화면이 무겁지 않게)
      faceChips('헤어스타일', HAIR_STYLES, 'hairStyle', undefined, { zoom: false }); // 💇 글자 칩 → 내 얼굴·머리색 그림 버튼 (관리자팀 12/23)
      swatches('머리색', HAIR_COLORS, () => L.hair, (c) => (L.hair = c));
      const more = document.createElement('button');
      more.className = 'chip closet-more' + (this.closetMore ? ' on' : '');
      more.textContent = this.closetMore ? '더 꾸미기 접기 ▲' : '더 꾸미기 (얼굴·피부·옷 색) ▼';
      more.onclick = () => { this.closetMore = !this.closetMore; this.renderCloset(); };
      body.appendChild(more);
    }
    if (kind === 'first' && this.closetMore) {
      faceChips('얼굴형', FACE_SHAPES, 'faceShape');
      faceParts(false);
      swatches('피부톤', SKIN, () => L.skin, (c) => (L.skin = c));
      if (fo) {
        const note = document.createElement('div');
        note.className = 'first-note';
        note.innerHTML = giSoon('gift-box-closed', '') + ' <b>기본 옷 선물!</b> 색을 고르면 완성할 때 가방에 넣어줄게요';
        body.appendChild(note);
        swatches('기본 티셔츠', clothColorsOf('tee'), () => fo.top, (c) => (fo.top = c)); // 🎨 기획 41: 허용 색만
        swatches('기본 치마', clothColorsOf('skirt'), () => fo.bottom, (c) => (fo.bottom = c));
        swatches('기본 부츠', clothColorsOf('boots'), () => fo.shoes, (c) => (fo.shoes = c));
      }
    }
    if (kind === 'first') {
      const warn = document.createElement('p');
      warn.className = 'hint';
      warn.textContent = '튜토리얼이 끝날 때까지(또는 처음 고른 뒤 24시간) 몇 번이든 무료로 다시 고를 수 있어요. 그 뒤엔 뷰티클리닉·태닝샵·헤어살롱에서 바꿔요';
      body.appendChild(warn);
    } else if (kind === 'hair') {
      swatches(`머리색 (염색 ${BODY_PRICES.hair}💰)`, HAIR_COLORS, () => L.hair, (c) => (L.hair = c));
      faceChips('헤어스타일', HAIR_STYLES, 'hairStyle', undefined, { priceOf: (id) => HAIR_STYLES[id].price, zoom: false });
      if (g.freeUpdo?.()) {
        const note = document.createElement('p');
        note.className = 'hint';
        note.textContent = '올림머리가 쉬어 가요! 레나 살롱에서 새 머리 하나 무료로 골라 봐';
        body.appendChild(note);
      }
    } else if (kind === 'skin') {
      swatches(`피부톤 (${BODY_PRICES.skin}💰)`, SKIN, () => L.skin, (c) => (L.skin = c));
    } else if (kind === 'face') {
      faceChips(A51 ? `얼굴형 (${BODY_PRICES.faceShape}💰 · 프리미엄 ${PREMIUM_FACE_PRICE}💰)` : `얼굴형 (${BODY_PRICES.faceShape}💰)`, FACE_SHAPES, 'faceShape', undefined, A51 ? { priceOf: faceShapePrice } : {});
      faceParts(true);
    }
    body.scrollTop = scroll;

    // 영수증 (샵일 때만)
    const rc = $('closet-receipt');
    const done = $('closet-done');
    if (kind === 'first') {
      rc.classList.add('hidden');
      done.textContent = '완성! 내 룸으로';
      done.disabled = !!this.nameError();
      return;
    }
    const ch = bodyChanges(s.look, L, { freeUpdo: g.freeUpdo?.() });
    const total = ch.reduce((a, c) => a + c.price, 0);
    const short = total > s.coins;
    rc.classList.remove('hidden');
    rc.innerHTML = ch.length
      ? ch.map((c) => `<div class="line"><span>${c.label}</span><span>${c.price}💰</span></div>`).join('') +
        `<div class="total"><span>합계</span><b>${total}💰</b></div>` +
        (short ? `<div class="short">보유 ${s.coins}💰 · ${total - s.coins}💰 모자라요</div>` : '')
      : '거울 보면서 골라보세요. 바꾼 것만 계산해요';
    done.textContent = total ? `${total}💰 결제` : ch.length ? '무료로 바꾸기' : '그대로 할래'; // 올림머리 무료 1회 등 0💰 변경
    done.disabled = short;
    const FS = FACE_SHAPES[L.faceShape];
    if (FS?.premium && s.look?.faceShape !== L.faceShape && !g.premiumFaceReady?.()) { // 서버 가격표(schema-71)가 오기 전: 입어 보기만
      rc.innerHTML = `<div class="line"><span>${FS.name} · 프리미엄 얼굴형</span><span>곧 열려요</span></div>`;
      done.textContent = '지금은 미리보기만 돼요';
      done.disabled = true;
    }
  }

  // ── 가방 (마인크래프트식 칸) ─────────────────
  showBag(show) {
    $('bag').classList.toggle('hidden', !show);
    if (show) this.renderBag();
  }

  renderBag() {
    const g = this.game;
    const s = g.state;
    // 💇 외모 무료 다시 고르기 (튜토리얼 중·24시간)
    let rp = document.getElementById('bag-repick');
    if (g.canRepickLook?.()) {
      if (!rp) {
        rp = document.createElement('button');
        rp.id = 'bag-repick';
        rp.textContent = '외모 다시 고르기 (무료)';
        rp.onclick = () => { g.toggleBag(false); g.openCloset('first'); };
        document.querySelector('#bag .bag-head')?.after(rp);
      }
    } else rp?.remove();
    $('bag-coins').innerHTML = `💰 ${s.coins.toLocaleString()}${rubyHtml(g)}`;
    refreshRuby(g);
    // 😊 평소 표정 (제작자 12/13: 마을·프로필에서 보이는 내 표정을 직접 고르기, 무료)
    let ex = document.getElementById('bag-expr');
    if (!ex) {
      ex = document.createElement('div');
      ex.id = 'bag-expr';
      ex.onclick = (e) => {
        const b = e.target.closest('[data-e]');
        if (b) { g.setExpr(b.dataset.e); this.renderBag(); }
      };
      $('bag-tabs').before(ex);
    }
    const cur = s.expr || 'basic';
    ex.innerHTML = '<span>평소 표정</span>' + [['basic', '기본'], ['smile', '웃음'], ['wink', '윙크']].map(([v, n]) => `<button data-e="${v}" class="${cur === v ? 'on' : ''}"><img class="face-ic" src="/icons/face-${v}.webp" alt="" draggable="false">${n}</button>`).join('');
    const tabs = $('bag-tabs');
    tabs.innerHTML = '';
    for (const [id, label] of [['clothes', gi('ui-closet', '') + ' 옷·소품'], ['crops', '재료']]) {
      const b = document.createElement('button');
      b.className = 'tab' + (this.bagTab === id ? ' on' : '');
      b.innerHTML = label; // 그림 아이콘(gi) 포함 — 코드 안 글자만
      b.onclick = () => { this.bagTab = id; this.renderBag(); };
      tabs.appendChild(b);
    }

    const entries = [];
    if (this.bagTab === 'clothes') {
      const order = { top: 0, bottom: 1, dress: 2, shoes: 3, legs: 4, belt: 5, acc: 6, neck: 7, hand: 8 };
      const items = [...s.items].sort((a, b) => order[CLOTHES[a.id].kind] - order[CLOTHES[b.id].kind]);
      // 🎨 기획 41: 같은 옷 여러 색은 한 칸에 색 점으로 묶음 · 목록 밖 색은 '🌟 옛 색'
      const groups = new Map();
      for (const it of items) { const k = clothColorsOf(it.id) ? it.id : it.uid; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(it); }
      for (const list of groups.values()) {
        const c = CLOTHES[list[0].id];
        const wornIt = list.find((it) => s.wear[c.kind] === it.uid);
        const it = wornIt || list[0];
        const worn = !!wornIt;
        const many = list.length > 1;
        const old = (x) => !x.pattern && isOldColor(x.id, x.color); // 🐆 무늬 옷(흰 바탕)은 옛 색 아님
        const cname = (x) => (x.pattern ? PATTERN_NAMES[x.pattern] || '무늬' : (old(x) ? '옛 색 ' : '') + (COLOR_NAMES[x.color] || ''));
        entries.push({
          icon: c.icon,
          thumb: [it.id, it.color || c.color || c.defColor, 128, it.pattern || null], // 제작자 12/11: 아이콘 = 실제 입은 그림 (🐆 무늬 옷은 무늬로)
          color: many || it.pattern ? null : it.color,
          dots: many ? list.map((x) => ({ uid: x.uid, color: x.color, pattern: x.pattern, on: x === it, old: old(x) })) : null,
          badge: old(it) ? '옛 색' : worn ? '착용' : '',
          on: worn,
          info: `${c.name} · ${KIND_NAME[c.kind]}${hasColorPickOld(c) || clothColorsOf(it.id) ? ' · ' + list.map(cname).join(' / ') : ''} — ${many ? '색 점을 눌러 그 색으로 입기 · ' : ''}${worn ? (REMOVABLE.has(c.kind) ? '누르면 벗기' : '입는 중') : '누르면 입기'}`,
          fn: () => g.equip(it.uid),
        });
      }
    } else {
      const STARS = { star_piece: { name: STAR.name, emoji: STAR.emoji } };
      for (const [id, c] of Object.entries({ ...CROPS, ...FRUITS, ...EGGS, ...CAMP_SHOP, ...FISH, ...STARS })) {
        const n = s.inv[id] || 0;
        if (!n) continue;
        const bbq = GRILL[id] ? ` · 캠프에서 구우면 💗+${GRILL_ENERGY[id]}` : '';
        const eat = FOOD[id] ? { label: `${c.name} 먹기 💗+${FOOD[id]}`, fn: () => g.eat(id) } : null;
        const where = FISH[id] ? '소라에게' : null; // 예전 작물·과일·달걀은 이제 못 팔아요 (기획 13번)
        entries.push({ icon: gi(itemIcon(id), c.emoji), count: n, info: `${c.name} ${n}개${where ? ` · ${where} 개당 ${c.sell}💰` : STARS[id] ? ' · 모으면 특별한 걸로 바꿀 수 있어요 (준비 중)' : ''}${FOOD[id] ? ` · 먹으면 💗+${FOOD[id]}` : ' · 못 먹어요'}${bbq}`, eat });
      }
    }

    const grid = $('bag-grid');
    grid.innerHTML = '';
    const info = $('bag-info');
    info.textContent = entries.length ? '칸에 마우스를 올리거나 눌러보세요' : '비어 있어요';
    for (let i = 0; i < Math.max(BAG_SLOTS, entries.length); i++) {
      const e = entries[i];
      const cell = document.createElement('button');
      cell.className = 'cell' + (e ? '' : ' blank') + (e?.on ? ' on' : '');
      if (e) {
        cell.innerHTML =
          `<span class="emo">${e.icon}</span>` +
          (e.color ? `<span class="dot" style="background:${e.color}"></span>` : '') +
          (e.count ? `<span class="cnt">${e.count}</span>` : '') +
          (e.dots ? `<span class="cdots" style="position:absolute;left:2px;right:2px;bottom:2px;display:flex;gap:3px;justify-content:center;z-index:2">${e.dots.map((d) => `<i data-uid="${d.uid}" title="${d.old ? '옛 색' : ''}" style="width:13px;height:13px;border-radius:50%;background:${d.pattern ? `url(/doll/pattern-${d.pattern}.png) center/260%` : d.color};border:2px solid ${d.on ? '#ff4fa0' : '#fff'};box-shadow:0 0 0 1px #c9a0b8;font-size:8px;line-height:10px;font-style:normal;text-align:center">${d.old ? '🌟' : ''}</i>`).join('')}</span>` : '') +
          (e.badge ? `<span class="badge">${e.badge}</span>` : '');
        if (e.color) cell.style.background = `linear-gradient(160deg, #ffffff 35%, ${e.color})`;
        if (e.thumb) thumbUrl(...e.thumb).then((u) => {
          const emo = u && cell.querySelector('.emo');
          if (emo) emo.innerHTML = `<img src="${u}" alt="" style="width:100%;height:100%;object-fit:contain">`;
        });
        cell.onmouseenter = () => (info.textContent = e.info);
        cell.onclick = (ev) => {
          const dot = ev?.target?.closest?.('[data-uid]'); // 🎨 기획 41: 묶인 칸의 색 점 = 그 색으로 입기
          if (dot) { info.textContent = e.info; const di = s.items.find((x) => String(x.uid) === dot.dataset.uid); return di && g.equip(di.uid); }
          info.textContent = e.info;
          if (e.eat) {
            // 먹을 수 있는 칸: 정보 아래 [먹기] 버튼 (실수로 먹지 않게 한 번 더 누름)
            const b = document.createElement('button');
            b.className = 'eat-btn';
            b.textContent = e.eat.label;
            b.onclick = () => e.eat.fn();
            info.appendChild(document.createElement('br'));
            info.appendChild(b);
          }
          e.fn?.();
        };
      } else cell.disabled = true;
      grid.appendChild(cell);
    }
  }

  // 메이크업 화면은 src/makeupPanel.js (독립 패널)

  // ── 시작 / 도움말 / 페이드 ─────────────────
  showStart(onStart) {
    const el = $('start');
    el.classList.remove('hidden');
    const inp = $('start-name');
    const err = $('start-err');
    const btn = $('start-go');
    inp.focus();
    let touched = false;
    const check = () => {
      const e = nameError(inp.value);
      err.textContent = touched && e ? e : '';
      inp.classList.toggle('bad', touched && !!e);
      btn.disabled = !!e;
      return e;
    };
    // 한글 조합 중(ㅌ→테)에는 검사로 칸 모양을 바꾸지 않는다. 아이폰은 조합 중에 칸이 바뀌면 글자가 지워짐
    let composing = false;
    inp.addEventListener('compositionstart', () => (composing = true));
    inp.addEventListener('compositionend', () => { composing = false; touched = true; check(); });
    inp.oninput = (e) => { if (composing || e.isComposing) return; touched = true; check(); };
    check();
    const go = () => {
      touched = true;
      if (check()) return inp.focus();
      el.classList.add('hidden');
      onStart(inp.value);
    };
    btn.onclick = go;
    inp.onkeydown = (e) => e.key === 'Enter' && !e.isComposing && go();
  }

  // 캐릭터 만들기 이름 칸 검사
  nameError() {
    return ''; // 첫 꾸미기에는 이름 칸이 없음 (닉네임은 nick.js)
  }
  // ✏️ 닉네임 아직 없으면 상태 카드 아래 안내 버튼
  updateNickChip() {
    $('nick-chip').classList.toggle('hidden', !this.game.needNick);
  }

  // ── 힐링캠프 (앉아서 불멍 · 바베큐) ─────────
  showCamp(show, { hammock = false, status = '' } = {}) {
    $('camp-panel').classList.toggle('hidden', !show);
    if (!show) return;
    // 🛏️ 해먹: 바베큐 버튼 없이 '일어나기'만
    for (const id of ['camp-grill', 'camp-eat', 'camp-bar']) $(id).classList.toggle('hidden', hammock || (id !== 'camp-grill'));
    if (hammock) {
      $('camp-status').textContent = status || '🌙 해먹에 누워 밤하늘 구경 중… 별이 반짝반짝';
      $('camp-up').onclick = () => this.game.standUp();
      return;
    }
    $('camp-grill').onclick = () => this.game.openGrill();
    $('camp-eat').onclick = () => this.game.eatGrill();
    $('camp-up').onclick = () => this.game.standUp();
  }

  campUpdate(g) {
    const st = $('camp-status');
    const bar = $('camp-bar');
    $('camp-grill').classList.toggle('hidden', !!g);
    $('camp-eat').classList.toggle('hidden', !g?.done);
    bar.classList.toggle('hidden', !g || g.done);
    const R = g && RECIPES[g.id];
    if (!g) st.textContent = '🔥 타닥타닥… 불멍 중. 재료가 있으면 구워 먹어요';
    else if (!g.done) {
      st.textContent = `🍢 ${R.name} 굽는 중…`;
      $('camp-prog').style.width = `${Math.min(100, (g.t / GRILL_SEC) * 100).toFixed(0)}%`;
    } else if (g.burnt) st.innerHTML = `${gi('item-burnt', '😵')} 앗, 새까맣게 타 버렸어요… (${R.name})`;
    else st.innerHTML = `${gi(bbqIcon(g.id), R.emoji)} ${R.name} 완성! 타기 전에 먹어요`;
  }

  // 🎣 낚시 패널 (bite=true면 [당기기]가 반짝)
  showFish(show, text, bite) {
    $('fish-panel').classList.toggle('hidden', !show);
    document.body.classList.toggle('fish-open', !!show);
    if (!show) return;
    $('fish-status').textContent = text;
    $('fish-pull').classList.toggle('bite', !!bite);
    $('fish-pull').onclick = () => this.game.pullFish();
    $('fish-stop').onclick = () => this.game.stopFishing();
  }

  showHelp(show) {
    // 마을 센터 줄은 NPC가 놓인 뒤에만 (2팀이 game.shopNpcReady · game.attendNpcReady 를 켬) · 판마다 상점 내용 (기획 47번 5-2)
    if (show) {
      $('help-shop-line').classList.toggle('hidden', !this.game.shopNpcReady);
      $('help-attend-line').classList.toggle('hidden', !this.game.attendNpcReady);
      $('help-shop-what').textContent = IOS_APP ? '(광고 보고 받기)' : TOSS_APP ? '(루비, 광고 보고 받기)' : '(루비)';
    }
    $('help').classList.toggle('hidden', !show);
    this.game.mode = show ? 'help' : 'play';
  }

  fade(mid, done) {
    const f = $('fade');
    f.classList.add('on');
    setTimeout(() => {
      mid();
      setTimeout(() => {
        f.classList.remove('on');
        setTimeout(done, 600);
      }, 500);
    }, 650);
  }
}
