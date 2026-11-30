import { CROPS } from './farm.js';
import { SKIN, HAIR_COLORS, CLOTH_COLORS, COLOR_NAMES, HAIR_STYLES, CLOTHES, KIND_NAME, FACE_SHAPES, BODY_PRICES, bodyChanges } from './avatar.js';
import { MAKEUP_CATS, DEFAULT_MAKEUP, BARE_MAKEUP, usedCosmetics } from './face.js';
import { FRUITS, ORES, EGGS, GRILL, GRILL_SEC, FOOD, GRILL_ENERGY, BURNT_ENERGY, ENERGY, RECIPES, BUFFS, FISH, CAMP_SHOP, STAR } from './items.js';
import { ENABLED as ONLINE } from './multiplayer.js';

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
const RESERVED_NICKS = ['운영자', '관리자', '운영팀', '관리자팀', '갸루의숲', 'gm', 'admin', '루루', '미나', '세라', '순자', '순자할머니', '레나', '하루', '유리', '유리원장', '코코', '소라'];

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
    $('btn-help').onclick = () => game.mode === 'play' && this.showHelp(true);
    $('help-close').onclick = () => this.showHelp(false);
    $('help-reset').onclick = () => {
      if (confirm('정말 처음부터 다시 시작할까요? 이 기기에 저장된 진행이 사라져요.')) game.reset();
    };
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
    $('hud-name').textContent = this.game.mapId === 'room' ? this.game.roomTitle() : s.name || '갸루의 숲';
    $('hud-coins').textContent = s.coins.toLocaleString();
    this.updateEnergy();
    const b = this.game.buff?.();
    $('hud-buff').textContent = b ? `${BUFFS[b].icon} ${BUFFS[b].name}` : '';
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
    const txt = map === 'room' ? `${this.game.roomVisText()} · 👥 ${this.game.chat?.count || 1}/8명` : map === 'camp' ? `${s.day}일째 · ${formatTime(s.time)}` : '';
    if (txt !== this.lastClock) {
      $('hud-clock').textContent = txt;
      $('hud-clock').classList.toggle('late', map === 'camp' && s.time >= 24 * 60);
      $('hud-clock').classList.toggle('hidden', !txt);
      this.lastClock = txt;
    }
  }

  // 핫바: 1~3 씨앗 칸 + 가방 버튼 (가방 속 내용은 가방을 열어야 보임)
  renderHotbar() {
    const s = this.game.state;
    const el = $('hotbar');
    el.innerHTML = '';
    // 기본 3종은 늘 보이고, 새 씨앗은 가진 것만. 폰은 씨앗 칸 최대 3개(고른 씨앗은 꼭 보임, 나머지는 가방 씨앗 탭)
    const ids = Object.keys(CROPS);
    let show = ids.filter((id, k) => k < 3 || (s.inv['seed_' + id] || 0) > 0 || s.selectedSeed === id);
    const max = innerWidth < 760 ? 3 : 6; // 폰은 3칸이어야 가방 칸이 행동 버튼에 안 가려짐
    if (show.length > max) {
      const owned = show.filter((id) => id === s.selectedSeed || (s.inv['seed_' + id] || 0) > 0);
      show = [...new Set([s.selectedSeed, ...owned, ...show])].slice(0, max).sort((a, b) => ids.indexOf(a) - ids.indexOf(b));
    }
    for (const id of show) {
      const c = CROPS[id];
      const i = ids.indexOf(id) + 1;
      const b = document.createElement('button');
      const n = s.inv['seed_' + id] || 0;
      b.className = 'slot' + (s.selectedSeed === id ? ' selected' : '') + (n ? '' : ' empty');
      b.innerHTML = `<span class="key">${i}</span><span class="emo">${c.emoji}</span><span class="lbl">${c.name}씨</span><span class="cnt">${n}</span>`;
      b.onclick = () => this.game.selectSeed(id);
      el.appendChild(b);
    }
    const bag = document.createElement('button');
    bag.className = 'slot bag-btn';
    bag.innerHTML = '<span class="key">B</span><span class="emo">🎒</span><span class="lbl">가방</span>';
    bag.onclick = () => this.game.toggleBag(true);
    el.appendChild(bag);
  }

  renderQuest() {
    const obj = this.game.objective();
    const el = $('quest');
    el.innerHTML = obj ? `📜 ${obj.text}${obj.skip ? ' <button class="q-skip">건너뛰기</button>' : ''}` : '';
    const sk = el.querySelector('.q-skip');
    if (sk) sk.onclick = () => this.game.tutSkip();
    el.classList.toggle('hidden', !obj);
  }

  // 길 안내 버튼: 화면 기준 방향 화살표 + 거리
  updateGuide(obj, playerPos) {
    const btn = $('guide-btn');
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
      b.textContent = o.label;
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
    if (show) this.firstOutfit = kind === 'first' ? { top: '#ff7fbf', bottom: '#ffffff', shoes: '#ff7fbf' } : null;
    this.nameDraft = null;
    if (!show) this.firstOutfit = null;
    $('closet').classList.toggle('hidden', !show);
    document.body.classList.toggle('closet-open', show);
    const titles = {
      first: ['👗 내 캐릭터 만들기', '한 번 정하면 샵에서만 바꿀 수 있어요'],
      hair: ['💇 헤어살롱 레나', '염색 · 헤어스타일'],
      skin: ['☀️ 태닝샵 썬샤인', '피부톤'],
      face: ['💉 뷰티클리닉', '얼굴형'],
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
      g.refreshAvatar();
      this.renderCloset();
    };
    const swatches = (title, colors, get, set) => {
      const row = section(title);
      for (const c of colors) {
        const b = document.createElement('button');
        b.className = 'sw' + (get() === c ? ' on' : '');
        b.style.background = c;
        b.title = COLOR_NAMES[c] || c;
        b.onclick = () => { set(c); rerender(); };
        row.appendChild(b);
      }
    };
    const chips = (title, table, key, priceOf) => {
      const row = section(title);
      for (const [id, v] of Object.entries(table)) {
        const b = document.createElement('button');
        b.className = 'chip' + (L[key] === id ? ' on' : '');
        const cur = s.look[key] === id && kind !== 'first';
        b.textContent = v.name + (cur ? ' (지금)' : priceOf ? ` · ${priceOf(id)}💰` : '');
        b.onclick = () => { L[key] = id; rerender(); };
        row.appendChild(b);
      }
    };

    if (kind === 'first') {
      const nameRow = section('이름');
      const inp = document.createElement('input');
      inp.maxLength = 8;
      inp.value = this.nameDraft ?? s.name;
      inp.placeholder = '한글·영문·숫자 2~8자';
      const err = document.createElement('div');
      err.className = 'name-err';
      const check = () => {
        const v = inp.value;
        this.nameDraft = v;
        const e = nameError(v);
        err.textContent = e ? '⚠️ ' + e : '';
        inp.classList.toggle('bad', !!e);
        $('closet-done').disabled = !!e;
        if (!e && v !== s.name) {
          s.name = v;
          g.refreshNameTag();
        }
      };
      let composing = false; // 한글 조합 중엔 검사 안 함 (아이폰 입력 끊김 방지)
      inp.addEventListener('compositionstart', () => (composing = true));
      inp.addEventListener('compositionend', () => { composing = false; check(); });
      inp.oninput = (e) => { if (!composing && !e.isComposing) check(); };
      if (ONLINE) {
        // 온라인이면 시작 화면에서 서버에 등록한 닉네임이 기준 → 여기선 못 바꿈
        inp.readOnly = true;
        inp.title = '서버에 등록된 닉네임이에요';
        inp.classList.add('locked');
      }
      nameRow.appendChild(inp);
      nameRow.parentNode.appendChild(err);
      setTimeout(check);
      chips('얼굴형', FACE_SHAPES, 'faceShape');
      swatches('피부톤', SKIN, () => L.skin, (c) => (L.skin = c));
      swatches('머리색', HAIR_COLORS, () => L.hair, (c) => (L.hair = c));
      chips('헤어스타일', HAIR_STYLES, 'hairStyle');
      const note = document.createElement('div');
      note.className = 'first-note';
      note.innerHTML = '🎁 <b>기본 옷 선물!</b> 색을 고르면 완성할 때 가방에 넣어줄게요';
      body.appendChild(note);
      swatches('👕 기본 티셔츠', CLOTH_COLORS, () => fo.top, (c) => (fo.top = c));
      swatches('👗 기본 치마', CLOTH_COLORS, () => fo.bottom, (c) => (fo.bottom = c));
      swatches('👢 기본 부츠', CLOTH_COLORS, () => fo.shoes, (c) => (fo.shoes = c));
      const warn = document.createElement('p');
      warn.className = 'hint';
      warn.textContent = '⚠️ 얼굴형·피부톤·머리는 완성 후엔 뷰티클리닉·태닝샵·헤어살롱에서 돈 내고 바꿔야 해요';
      body.appendChild(warn);
    } else if (kind === 'hair') {
      swatches(`머리색 (염색 ${BODY_PRICES.hair}💰)`, HAIR_COLORS, () => L.hair, (c) => (L.hair = c));
      chips('헤어스타일', HAIR_STYLES, 'hairStyle', (id) => HAIR_STYLES[id].price);
    } else if (kind === 'skin') {
      swatches(`피부톤 (${BODY_PRICES.skin}💰)`, SKIN, () => L.skin, (c) => (L.skin = c));
    } else if (kind === 'face') {
      chips(`얼굴형 (${BODY_PRICES.faceShape}💰)`, FACE_SHAPES, 'faceShape');
    }
    body.scrollTop = scroll;

    // 영수증 (샵일 때만)
    const rc = $('closet-receipt');
    const done = $('closet-done');
    if (kind === 'first') {
      rc.classList.add('hidden');
      done.textContent = '완성! 리본룸으로 ✨';
      done.disabled = !!this.nameError();
      return;
    }
    const ch = bodyChanges(s.look, L);
    const total = ch.reduce((a, c) => a + c.price, 0);
    const short = total > s.coins;
    rc.classList.remove('hidden');
    rc.innerHTML = ch.length
      ? ch.map((c) => `<div class="line"><span>${c.label}</span><span>${c.price}💰</span></div>`).join('') +
        `<div class="total"><span>합계</span><b>${total}💰</b></div>` +
        (short ? `<div class="short">보유 ${s.coins}💰 · ${total - s.coins}💰 모자라요</div>` : '')
      : '거울 보면서 골라보세요. 바꾼 것만 계산해요 💕';
    done.textContent = total ? `${total}💰 결제` : '그대로 할래';
    done.disabled = short;
  }

  // ── 가방 (마인크래프트식 칸) ─────────────────
  showBag(show) {
    $('bag').classList.toggle('hidden', !show);
    if (show) this.renderBag();
  }

  renderBag() {
    const g = this.game;
    const s = g.state;
    $('bag-coins').textContent = `💰 ${s.coins.toLocaleString()}`;
    const tabs = $('bag-tabs');
    tabs.innerHTML = '';
    for (const [id, label] of [['clothes', '👗 옷·소품'], ['seeds', '🌱 씨앗'], ['crops', '🧺 작물'], ['ores', '💎 광물']]) {
      const b = document.createElement('button');
      b.className = 'tab' + (this.bagTab === id ? ' on' : '');
      b.textContent = label;
      b.onclick = () => { this.bagTab = id; this.renderBag(); };
      tabs.appendChild(b);
    }

    const entries = [];
    if (this.bagTab === 'clothes') {
      const order = { top: 0, bottom: 1, shoes: 2, acc: 3 };
      const items = [...s.items].sort((a, b) => order[CLOTHES[a.id].kind] - order[CLOTHES[b.id].kind]);
      for (const it of items) {
        const c = CLOTHES[it.id];
        const worn = s.wear[c.kind] === it.uid;
        entries.push({
          icon: c.icon,
          color: it.color,
          badge: worn ? '착용' : '',
          on: worn,
          info: `${c.name} · ${KIND_NAME[c.kind]}${c.kind !== 'acc' ? ' · ' + (COLOR_NAMES[it.color] || '') : ''} — ${worn ? (c.kind === 'acc' ? '누르면 벗기' : '입는 중') : '누르면 입기'}`,
          fn: () => g.equip(it.uid),
        });
      }
    } else if (this.bagTab === 'seeds') {
      for (const [id, c] of Object.entries(CROPS)) {
        const n = s.inv['seed_' + id] || 0;
        if (!n) continue;
        entries.push({
          icon: c.emoji,
          count: n,
          on: s.selectedSeed === id,
          info: `${c.name}씨 ${n}개 · ${c.days}일이면 수확 — 누르면 손에 들기`,
          fn: () => { g.selectSeed(id); this.renderBag(); },
        });
      }
    } else if (this.bagTab === 'crops') {
      const STARS = { star_piece: { name: STAR.name, emoji: STAR.emoji } };
      for (const [id, c] of Object.entries({ ...CROPS, ...FRUITS, ...EGGS, ...CAMP_SHOP, ...FISH, ...STARS })) {
        const n = s.inv[id] || 0;
        if (!n) continue;
        const bbq = GRILL[id] ? ` · 캠프에서 구우면 💗+${GRILL_ENERGY[id]}` : '';
        const eat = FOOD[id] ? { label: `😋 ${c.name} 먹기 💗+${FOOD[id]}`, fn: () => g.eat(id) } : null;
        const where = FISH[id] ? '소라에게' : CAMP_SHOP[id] || STARS[id] ? null : '루루에게';
        entries.push({ icon: c.emoji, count: n, info: `${c.name} ${n}개${where ? ` · ${where} 개당 ${c.sell}💰` : STARS[id] ? ' · 모으면 특별한 걸로 바꿀 수 있어요 (준비 중)' : ''}${FOOD[id] ? ` · 먹으면 💗+${FOOD[id]}` : ' · 못 먹어요'}${bbq}`, eat });
      }
    } else {
      for (const [id, o] of Object.entries(ORES)) {
        const n = s.inv[id] || 0;
        if (!n) continue;
        entries.push({ icon: o.emoji, count: n, color: o.color, info: `${o.name} ${n}개 · ${o.sell != null ? `광산 수레에서 개당 ${o.sell}💰` : '팔 수 없어요'}${o.gem ? ' · 액세서리 재료(준비 중)' : ''}` });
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
          (e.badge ? `<span class="badge">${e.badge}</span>` : '');
        if (e.color) cell.style.background = `linear-gradient(160deg, #ffffff 35%, ${e.color})`;
        cell.onmouseenter = () => (info.textContent = e.info);
        cell.onclick = () => {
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

  // ── 메이크업 (세라 샵) ──────────────────────
  showMakeup(show) {
    $('makeup').classList.toggle('hidden', !show);
    document.body.classList.toggle('makeup-open', show);
    if (!show) return;
    this.mkTab = this.mkTab || 'lens';
    $('mk-cancel').onclick = () => this.game.closeMakeup(false);
    $('mk-pay').onclick = () => this.game.closeMakeup(true);
    $('mk-clean').onclick = () => {
      Object.assign(this.game.makeupDraft, BARE_MAKEUP);
      this.game.refreshAvatar();
      this.renderMakeup();
      this.toast('🧼 클렌징 완료! 지우는 건 무료예요');
    };
    this.renderMakeup();
  }

  renderMakeup() {
    const g = this.game;
    const draft = g.makeupDraft;
    const base = { ...DEFAULT_MAKEUP, ...g.state.makeup };
    const used = usedCosmetics(base, draft);
    const usedIds = new Set(used.map((u) => u.cat.id));

    const tabs = $('mk-tabs');
    tabs.innerHTML = '';
    for (const cat of MAKEUP_CATS) {
      const b = document.createElement('button');
      b.className = 'mk-tab' + (this.mkTab === cat.id ? ' on' : '') + (usedIds.has(cat.id) ? ' used' : '');
      b.innerHTML = `<span class="ic">${cat.icon}</span>${cat.name}`;
      b.onclick = () => { this.mkTab = cat.id; this.renderMakeup(); };
      tabs.appendChild(b);
    }

    const cat = MAKEUP_CATS.find((c) => c.id === this.mkTab);
    const body = $('mk-body');
    body.innerHTML = `<div class="mk-price">${cat.icon} ${cat.name} · 쓰면 ${cat.price}💰 (지우기는 무료)</div>`;
    const set = (key, val) => {
      draft[key] = val;
      g.refreshAvatar();
      this.renderMakeup();
    };
    for (const f of cat.fields) {
      const sec = document.createElement('div');
      sec.className = 'sec';
      sec.innerHTML = `<div class="sec-title">${f.type === 'style' ? '스타일' : '색'}</div>`;
      const row = document.createElement('div');
      row.className = 'row';
      if (f.type === 'style') {
        for (const [v, name] of Object.entries(f.options)) {
          const b = document.createElement('button');
          b.className = 'chip' + (draft[f.key] === v ? ' on' : '');
          b.textContent = name;
          b.onclick = () => set(f.key, v);
          row.appendChild(b);
        }
      } else {
        for (const o of f.options) {
          const b = document.createElement('button');
          b.className = 'sw' + (draft[f.key] === o.c ? ' on' : '');
          b.style.background = o.c;
          b.title = o.n;
          b.onclick = () => set(f.key, o.c);
          row.appendChild(b);
        }
        const nm = document.createElement('span');
        nm.className = 'hint';
        nm.textContent = f.options.find((o) => o.c === draft[f.key])?.n || '';
        row.appendChild(nm);
      }
      sec.appendChild(row);
      body.appendChild(sec);
    }

    // 영수증: 쓴 화장품 개수만큼 계산
    const total = used.reduce((a, u) => a + u.cat.price, 0);
    const short = total > g.state.coins;
    $('mk-receipt').innerHTML = used.length
      ? used.map((u) => `<div class="line"><span>${u.cat.icon} ${u.cat.name} · ${u.label}</span><span>${u.cat.price}💰</span></div>`).join('') +
        `<div class="total"><span>쓴 화장품 ${used.length}개</span><b>${total}💰</b></div>` +
        (short ? `<div class="short">보유 ${g.state.coins}💰 · ${total - g.state.coins}💰 모자라요</div>` : '')
      : '아직 바른 화장품이 없어요. 마음껏 발라보세요 💕';
    const pay = $('mk-pay');
    pay.disabled = short;
    pay.textContent = total ? `${total}💰 결제` : '완료';
  }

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
      err.textContent = touched && e ? '⚠️ ' + e : '';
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
    return this.closetKind === 'first' ? nameError(this.nameDraft ?? this.game.state.name) : '';
  }

  // ── 힐링캠프 (앉아서 불멍 · 바베큐) ─────────
  showCamp(show) {
    $('camp-panel').classList.toggle('hidden', !show);
    if (!show) return;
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
    } else if (g.burnt) st.textContent = `😵 앗, 새까맣게 타 버렸어요… (${R.name})`;
    else st.textContent = `${R.emoji} ${R.name} 완성! 타기 전에 먹어요`;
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
