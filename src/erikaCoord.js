// 👗 에리카 코디 카드 (기획 28번 2-6 · 3-3, 관리자팀 12/14 — 개발 2팀)
// 여는 곳: 📱 🎀 공식 갸루 앱 · 공식 갸루 DM 맨 위 안내 · 에리카 프로필 카드 → game.openErikaCoord()
// 에리카 차림 = 공식 계정(is_official)에 실제 저장된 몸·화장·입은 옷 (서버 profile_look) — 비어 있을 때만 기본 프리셋 ERIKA_V1 (28번 2장 표)
// 줄마다 ✅ 가짐 / [입어 보기] · [✨ 전부 입어 보기] = 체험 모드(trial.js, 60초) · [🛍️ 안 가진 것 사러 가기]
//   1차: 옷만 [한 번에 사기] (판매 중인 것만 — 겨울 옷은 시즌에만) · 몸(헤어·피부·얼굴형)·화장 해금·시술비는 가게 길 안내
import { getSession, rpc } from './auth.js';
import { CLOTHES, HAIR_STYLES, FACE_SHAPES, BODY_PRICES, faceShapePrice, COLOR_NAMES, KIND_NAME, clothColorsOf } from './avatar.js';
import { MAKEUP_CATS, normalizeMakeup, lockedInUse, unlockPrice, usedCosmetics, valueName } from './face.js';
import { renderDoll } from './paperdoll.js';
import { isWinter } from './winter.js';
import { pay, isOnline } from './eco.js';
import { startTrial, endTrial, trialActive } from './trial.js';
import { esc } from './phoneKit.js';

// ── 기본 프리셋 erika_v1 (제작자 12/14 새 기준: "이쁜 머리 + 코인 비싼 것/루비 상품, 갸루스럽고 화려하게") ──
// 옷 = 1년 내내 파는 것 중 칸마다 가장 비싸고 화려한 것 (겨울 한정 없음 → 1/7 에도 안 바꿔도 돼요) · 색 = 아트 가이드 핫핑크·블랙 + 호피
// 옷 색은 clothColors.js 파는 색 안에서만 (schema-53: 목록 밖 색은 서버가 사기 거절, 12/16)
// 루비 옷은 아직 게임에 없어요 (루비 = 고급 테마·방 넓히기·곡뿐) → 생기면 여기 넣고 카드에 💎 로 표시
export const ERIKA_V1 = {
  skin: '#e0a47a', hair: '#fff3c4', hairStyle: 'side_wave', faceShape: 'vline',
  makeup: {
    lens: { shape: 'glitter', color: '#ff6fb5', big: 'xl', ring: 'dark' }, // 글리터 렌즈 = 해금 150 (가장 비싼 렌즈)
    shadow: { shape: 'grad3', color: '#ff9ec4', amount: 80, dir: 'tail', pearl: 'sparkle' },
    liner: { shape: 'gyaru', color: '#1f1a1d', weight: 'bold' },
    lashes: { shape: 'gyarufull', lower: 'dolllow' },
    brow: { shape: 'gyaru', color: '#b0703f', amount: 100, size: 1, pos: 1, texture: 'powder', fade: false },
    blush: { shape: 'yopparai', color: '#ff9ec4', amount: 100, area: 'm' },
    lip: { shape: 'glossy', color: '#ff6fb5', amount: 100, over: 'o1', inner: 'deep', gloss: 'gglitter' },
    aegyo: { shape: 'line', amount: 100 },
    highlight: { shape: 'all', amount: 100 },
    nose: { shape: 'gyarunose', amount: 100 },
    contour: { shape: 'both', amount: 100 },
    foundation: { shape: 'dewy' },
    mole: { shape: 'under' },
    glitter: { shape: 'on', color: '#e8eef8', where: 'undereye' }, // 실버 글리터
    jewel: { shape: 'rhinestone_line' },
    nail: { shape: 'stiletto', color: '#ff3d7f', art: 'rhinestone', len: 'long', artc: 'silver' }, // 핫핑크 롱 스틸레토 + 실버 라인스톤
    piercing: { shape: 'ear_triple', face: 'nose_stud' },
  },
  top: { id: 'fur_collar_jacket', color: '#2b2230' }, // 퍼 카라 숏재킷 180 · 블랙
  bottom: { id: 'fur_mini', color: '#ffffff' }, // 퍼 미니 140 · 화이트 (핑크는 파는 색이 아님 → 12/16 화이트)
  legs: { id: 'fishnet' }, // 망사 스타킹 70
  shoes: { id: 'long_boots', color: '#2b2230' }, // 니하이 롱부츠 180 · 블랙
  hand: { id: 'leopard_tote' }, // 호피 토트 160
  acc: { id: 'tiara' }, // 티아라 500 (게임에서 가장 비싼 옷·잡화)
  neck: { id: 'pearl_necklace', color: '#ffffff' }, // 진주 목걸이 120
};
const SLOTS = ['dress', 'top', 'bottom', 'legs', 'shoes', 'hand', 'acc', 'neck'];

// ── 가게 (마을 plaza 위치 = npcs.js) ──
const SHOPS = {
  cloth: { label: '미나 꾸미기샵', x: -9, z: 8 },
  hair: { label: '레나 헤어살롱', x: -6.5, z: 14.2 },
  skin: { label: '하루 태닝샵', x: 1.3, z: 16.2 },
  face: { label: '유리 원장 뷰티클리닉', x: 6.5, z: 14.2 },
  makeup: { label: '세라 메이크업샵', x: 10.2, z: -1.4 },
  nail: { label: '리코 네일숍', x: 13, z: 14.2 },
};

// ── 에리카 실제 차림 읽기 ──
let cache = null; // { at, look, source }
export async function loadErikaLook(game, api) {
  if (cache && Date.now() - cache.at < 120000) return cache;
  let look = null, source = 'preset';
  try {
    const off = api?.officialAccount ? await api.officialAccount() : null;
    if (off?.uid) game.officialUid = off.uid;
    const s = off?.uid && api?.kind !== 'mock' ? await getSession() : null;
    const r = s ? await rpc(s, 'profile_look', { owner: off.uid }) : null;
    // 저장된 값이 있을 때만 (몸 칸이 하나라도 있거나 옷이 하나라도) — 서버가 안 주는 칸(dress·legs·neck)은 프리셋으로 채움
    if (r && typeof r === 'object' && (r.hairStyle || r.skin || SLOTS.some((k) => r[k]))) {
      look = { ...ERIKA_V1 };
      for (const [k, v] of Object.entries(r)) if (k in look || SLOTS.includes(k)) look[k] = v;
      if (r.makeup) look.makeup = r.makeup;
      if (!('dress' in r) && (r.top || r.bottom)) look.dress = null; // schema-45 전: 상의·하의를 입었으면 프리셋 원피스는 겹치지 않게
      source = 'server';
    }
  } catch {}
  if (!look) look = ERIKA_V1;
  cache = { at: Date.now(), look: { ...look, makeup: normalizeMakeup(look.makeup || {}) }, source };
  return cache;
}
export const isErika = (game, uid) => !!uid && uid === game.officialUid;

const onSale = (id) => {
  const c = CLOTHES[id];
  return !!c?.price && !c.hidden && !c.event && (!c.winter || isWinter());
};
const colorOf = (it) => it?.color || CLOTHES[it?.id]?.color || CLOTHES[it?.id]?.defColor;
// 색별 상품(clothColors.js)인 옷은 id + 색이 같아야 '가짐' (다른 색으로 가진 옷은 그 색을 따로 살 수 있어요) · 색 고정 옷은 id 만
const sameColor = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase();
const owns = (game, id, color) => (game.state.items || []).some((i) => i.id === id && (!clothColorsOf(id) || sameColor(i.color, color)));
// 그 색을 지금 파는지 (색별 상품이 아니면 늘 OK) — 서버 저장 코디가 '옛 색'이면 한 번에 사기에서 뺌
const colorOnSale = (id, color) => !clothColorsOf(id) || clothColorsOf(id).some((c) => sameColor(c, color));

// 카드에 보일 줄 만들기
function rowsOf(game, look) {
  const me = game.outfit();
  const L = game.state.look || {};
  const rows = [];
  // 몸·헤어 — '가짐' = 지금 내 모습이 같음
  const body = [
    ['hairStyle', '💇 헤어', HAIR_STYLES[look.hairStyle]?.name || look.hairStyle, HAIR_STYLES[look.hairStyle]?.price ?? BODY_PRICES.hair, 'hair'],
    ['hair', '🎨 머리색', COLOR_NAMES[look.hair] || '머리색', BODY_PRICES.hair, 'hair'],
    ['skin', '☀️ 피부', '피부색', BODY_PRICES.skin, 'skin'],
    ['faceShape', '💉 얼굴형', FACE_SHAPES[look.faceShape]?.name || look.faceShape, faceShapePrice(look.faceShape), 'face'],
  ];
  for (const [k, ic, name, price, shop] of body) {
    if (!look[k]) continue;
    const [emo, lab] = ic.split(' ');
    const soon = k === 'hairStyle' && HAIR_STYLES[look[k]]?.ready === false; // 그림 오기 전 머리 = 헤어살롱에서 '🔒 준비 중' (안 팔아요)
    rows.push({ group: 'body', key: k, icon: emo, name: name === lab || name.endsWith('색') ? lab : `${lab} · ${name}`, sub: soon ? '그림 준비 중 — 헤어살롱에 나오면 살 수 있어요' : '', soon, price, shop, have: L[k] === look[k], swatch: k === 'hair' || k === 'skin' ? look[k] : null, apply: (o) => ({ ...o, [k]: look[k] }) });
  }
  // 옷 (판매 중인 것만 사기 · 시즌 밖이면 표시만)
  for (const k of SLOTS) {
    const it = look[k];
    if (!it?.id || !CLOTHES[it.id]) continue;
    const c = CLOTHES[it.id];
    rows.push({ group: 'cloth', key: k, id: it.id, icon: c.icon || '👗', name: c.name, sub: KIND_NAME[c.kind] || '', price: c.price || 0, shop: 'cloth', have: owns(game, it.id, colorOf(it)), sale: onSale(it.id) && colorOnSale(it.id, colorOf(it)), oldColor: !colorOnSale(it.id, colorOf(it)), winter: !!c.winter, color: colorOf(it), apply: (o) => ({ ...o, [k]: { id: it.id, color: colorOf(it) }, ...(k === 'dress' ? { top: null, bottom: null } : k === 'top' || k === 'bottom' ? { dress: null } : {}) }) });
  }
  // 화장 — 종류마다 한 줄 (해금 필요한 옵션·시술비)
  const em = normalizeMakeup(look.makeup || {});
  const locks = lockedInUse(em, game.makeupUnlocks || new Set());
  const fees = usedCosmetics(me.makeup || {}, em);
  for (const cat of MAKEUP_CATS) {
    const v = em[cat.id];
    if (!v || v.shape === 'none' || v.shape === 'noart') continue;
    const myLocks = locks.filter((l) => l.cat.id === cat.id);
    const fee = fees.find((f) => f.cat.id === cat.id);
    const same = JSON.stringify(normalizeMakeup(me.makeup || {})[cat.id]) === JSON.stringify(v);
    rows.push({ group: 'makeup', key: cat.id, icon: cat.icon || '💄', name: `${cat.name} · ${valueName(cat, v)}`, price: fee?.price || 0, locks: myLocks, lockCost: myLocks.reduce((a, l) => a + unlockPrice(l.key), 0), shop: cat.id === 'nail' ? 'nail' : 'makeup', have: same, apply: (o) => ({ ...o, makeup: { ...normalizeMakeup(o.makeup || {}), [cat.id]: v } }) });
  }
  return rows;
}

// ── 화면 ──
const CSS = `
#erika-coord{position:fixed;inset:0;z-index:32;display:flex;align-items:center;justify-content:center;padding:12px;padding-bottom:calc(12px + var(--bar-lift,0px));background:rgba(40,15,30,.42)}
#erika-coord .ec-box{width:min(560px,100%);max-height:calc(100vh - 24px - var(--bar-lift,0px));overflow:auto;background:#1f1a22;color:#ffe6f2;border:3px solid #ff2d8a;border-radius:22px;padding:12px;box-shadow:0 0 0 3px #3a2a33,0 14px 34px rgba(0,0,0,.4)}
#erika-coord .ec-head{display:flex;align-items:center;gap:8px;margin-bottom:8px}
#erika-coord .ec-head b{flex:1;font-size:17px;color:#ff8ac4}
#erika-coord .ec-x{border:none;background:#3a2a33;color:#ffe6f2;width:34px;height:34px;border-radius:50%;font-size:16px;cursor:pointer}
#erika-coord .ec-top{display:grid;grid-template-columns:150px 1fr;gap:10px}
#erika-coord canvas{width:150px;height:225px;border-radius:14px;background:linear-gradient(180deg,#3a2a33,#1f1a22)}
#erika-coord .ec-sum{font-size:12px;line-height:1.6;opacity:.9}
#erika-coord .ec-sum b{color:#ffd54a}
#erika-coord .ec-sec{margin:10px 0 4px;font-weight:800;font-size:13px;color:#ff8ac4}
#erika-coord .ec-row{display:flex;align-items:center;gap:8px;padding:6px 4px;border-bottom:1px dashed #3a2a33;font-size:13px}
#erika-coord .ec-row .ic{width:24px;text-align:center}
#erika-coord .ec-hic{width:26px;height:26px;object-fit:contain;vertical-align:-7px;margin-right:6px}
#erika-coord .ec-row .nm{flex:1;min-width:0}
#erika-coord .ec-row .nm small{display:block;opacity:.75;font-size:12px}
#erika-coord .ec-row .pr{white-space:nowrap;font-size:12px;opacity:.85}
#erika-coord .ec-row .ok{color:#7fe0a4;font-weight:800;font-size:12px;white-space:nowrap}
#erika-coord .sw{display:inline-block;width:11px;height:11px;border-radius:50%;border:1px solid #fff8;vertical-align:-1px;margin-right:3px}
#erika-coord button.t{border:1px solid #ff2d8a;background:transparent;color:#ff8ac4;border-radius:999px;padding:4px 9px;font-size:12px;cursor:pointer;white-space:nowrap}
#erika-coord .ec-foot{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}
#erika-coord .ec-foot button{flex:1;min-width:140px;border:none;border-radius:999px;padding:11px;font-weight:800;font-size:14px;cursor:pointer;background:#3a2a33;color:#ffe6f2}
#erika-coord .ec-foot button.main{background:linear-gradient(135deg,#ff2d8a,#b5179e);color:#fff}
#erika-coord .ec-done{margin-top:10px;text-align:center;font-weight:800;color:#ffd54a}
#erika-coord .ec-msg{margin-top:8px;padding:8px;border-radius:12px;background:#3a2a33;font-size:12px;text-align:center}
#erika-coord .lock{color:#ffd54a;font-size:12px}
@media (max-width:480px){#erika-coord .ec-top{grid-template-columns:110px 1fr}#erika-coord canvas{width:110px;height:165px}}
`;
let el = null;

// 🏠 주민 갸루(residents.js)도 같은 카드: { look, who, title } 을 주면 에리카 차림 대신 그 차림 (기획 45 4장)
export async function openErikaCoord(game, phone, { view = 'list', look: given = null, who = '에리카', title = '' } = {}) {
  const ctx = { look: given, who, title };
  if (el?.isConnected) return;
  if (!document.getElementById('erika-coord-css')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'erika-coord-css', textContent: CSS }));
  el = document.createElement('div');
  el.id = 'erika-coord';
  el.innerHTML = `<div class="ec-box"><div class="ec-head"><b><img class="ec-hic" src="/icons/ui-closet.webp" alt="" draggable="false">${esc(title || '에리카의 이번 시즌 코디')}</b><button class="ec-x" data-a="close" aria-label="닫기">✕</button></div><div class="ec-body">불러오는 중…</div></div>`;
  document.body.appendChild(el);
  const st = { view, msg: '' };
  const close = () => {
    el?.remove();
    el = null;
    removeEventListener('keydown', onKey, true);
    setTimeout(() => game.tutPrompt?.(), 300); // 첫 10분 ③④ 다음 안내 (카드 위엔 안 띄움)
  };
  const onKey = (e) => {
    if (e.code === 'Escape' && el) {
      e.stopImmediatePropagation();
      close();
    }
  };
  addEventListener('keydown', onKey, true);
  const { look, source } = given ? { look: given, source: 'resident' } : await loadErikaLook(game, phone?.api);
  if (!el) return;
  const body = el.querySelector('.ec-body');
  const paint = () => {
    const rows = rowsOf(game, look);
    const missCloth = rows.filter((r) => r.group === 'cloth' && !r.have);
    const buyable = missCloth.filter((r) => r.sale);
    const missOther = rows.filter((r) => r.group !== 'cloth' && !r.soon && (!r.have || r.locks?.length)); // 준비 중 머리는 길 안내 안 함
    const lockCost = rows.reduce((a, r) => a + (r.lockCost || 0), 0);
    const all = rows.every((r) => r.have && !r.locks?.length);
    const sum = `<div class="ec-sum">${source === 'server' ? '지금 에리카가 입은 그대로예요' : source === 'resident' ? `${esc(who)}의 오늘 코디예요` : '에리카 기본 코디예요'}<br/>옷 <b>💰${rows.filter((r) => r.group === 'cloth').reduce((a, r) => a + r.price, 0).toLocaleString()}</b> · 화장 해금 <b>💰${lockCost.toLocaleString()}</b><br/>안 가진 옷 ${missCloth.length}개 · 해금 ${rows.reduce((a, r) => a + (r.locks?.length || 0), 0)}개</div>`;
    const row = (r) => `<div class="ec-row"><span class="nm">${r.swatch || r.color ? `<i class="sw" style="background:${esc(r.swatch || r.color)}"></i>` : ''}${esc(r.name)}${r.sub ? `<small>${esc(r.sub)}${r.group === 'cloth' && !r.sale ? (r.oldColor ? ' · 🌟 이 색은 지금 안 팔아요 (꾸미기샵에서 다른 색)' : r.winter ? ' · ❄️ 겨울 시즌(12/15~1/6)에 팔아요' : ' · 지금은 안 팔아요') : ''}</small>` : ''}${r.locks?.length ? `<small class="lock">🔒 해금 ${r.locks.map((l) => esc(l.name)).join(', ')} · 💰${r.lockCost}</small>` : ''}</span>
      <span class="pr">${r.price ? `💰${r.price}` : ''}</span>${r.have && !r.locks?.length ? '<span class="ok">가짐</span>' : `<button class="t" data-try="${r.group}:${r.key}">입어 보기</button>`}</div>`;
    if (st.view === 'cart') {
      body.innerHTML = `<div class="ec-sec">안 가진 옷 ${missCloth.length}개</div>${missCloth.map(row).join('') || '<div class="ec-sum">옷은 다 가졌어요</div>'}
        ${buyable.length ? `<div class="ec-foot"><button class="main" data-a="buyall">옷 ${buyable.length}개 한 번에 사기 · 💰${buyable.reduce((a, r) => a + r.price, 0).toLocaleString()}</button><button data-go="cloth">${esc(SHOPS.cloth.label)} 가기</button></div>` : ''}
        <div class="ec-sec">몸·화장은 가게에서</div>
        ${missOther.length ? Object.entries(groupBy(missOther, (r) => r.shop)).map(([shop, rs]) => `<div class="ec-row"><span class="nm">${esc(SHOPS[shop].label)}<small>${rs.map((r) => esc(r.name.split(' · ')[0])).join(' · ')}${rs.some((r) => r.locks?.length) ? ' — 🔒 해금은 화장대에서 열어요' : ''}</small></span><button class="t" data-go="${shop}">가게로 가기</button></div>`).join('') : '<div class="ec-sum">몸·화장도 다 똑같아요 ✅</div>'}
        <div class="ec-foot"><button data-a="list">‹ 코디 목록</button></div>
        ${st.msg ? `<div class="ec-msg">${st.msg}</div>` : ''}`;
    } else {
      body.innerHTML = `<div class="ec-top"><canvas width="512" height="768"></canvas>${sum}</div>
        <div class="ec-sec">몸·헤어</div>${rows.filter((r) => r.group === 'body').map(row).join('')}
        <div class="ec-sec">옷·잡화</div>${rows.filter((r) => r.group === 'cloth').map(row).join('')}
        <div class="ec-sec">화장·네일</div>${rows.filter((r) => r.group === 'makeup').map(row).join('')}
        <div class="ec-foot"><button class="main" data-a="tryall">전부 입어 보기</button><button data-a="cart">안 가진 것 사러 가기</button></div>
        ${all ? `<div class="ec-done">💕 ${esc(who)}랑 커플 코디 완성!</div>` : ''}
        ${st.msg ? `<div class="ec-msg">${st.msg}</div>` : ''}`;
      renderDoll(body.querySelector('canvas'), look, { size: 'big' }).catch(() => {});
    }
  };
  el.onclick = async (e) => {
    if (e.target === el) return close();
    const a = e.target.closest('[data-a]')?.dataset.a;
    const go = e.target.closest('[data-go]')?.dataset.go;
    const tr = e.target.closest('[data-try]')?.dataset.try;
    if (a === 'close') return close();
    if (a === 'cart' || a === 'list') {
      st.view = a === 'cart' ? 'cart' : 'list';
      st.msg = '';
      return paint();
    }
    if (tr || a === 'tryall') {
      const rows = rowsOf(game, look);
      const pick = a === 'tryall' ? rows : rows.filter((r) => `${r.group}:${r.key}` === tr);
      close();
      return tryOn(game, phone, pick, look, ctx);
    }
    if (go) {
      close();
      return guide(game, phone, go);
    }
    if (a === 'buyall') {
      e.target.disabled = true;
      st.msg = await buyClothes(game, rowsOf(game, look).filter((r) => r.group === 'cloth' && !r.have && r.sale));
      return paint();
    }
  };
  paint();
}
const groupBy = (arr, f) => arr.reduce((m, x) => ((m[f(x)] ||= []).push(x), m), {});

// 👀 입어 보기 = 체험 모드 (60초 · 저장·사진 막힘 그대로) — game.outfit() 을 잠깐 감쌌다가 끝나면 원래대로
function tryOn(game, phone, rows, look, ctx = {}) {
  const who = ctx.who || '에리카';
  const map0 = game.mapId;
  if (game.mode !== 'play' && game.mode !== 'phone') return game.toast('창을 닫고 다시 해 봐요');
  phone?.close?.();
  if (trialActive()) endTrial('replace');
  const orig = game.outfit;
  const base = orig.call(game);
  const worn = rows.reduce((o, r) => r.apply(o), base);
  game.outfit = () => ({ ...worn, expr: base.expr });
  game.refreshAvatar();
  game.tutEvent?.('tryon'); // 👆 튜토리얼 ② 입어 보기 (기획 45)
  const missing = rows.filter((r) => r.group === 'cloth' && !r.have && r.sale);
  startTrial({
    kind: 'outfit', id: ctx.look ? 'resident' : 'erika', name: rows.length > 1 ? `${who} 코디` : rows[0]?.name || `${who} 코디`, label: `${rows.length > 1 ? `${who} 코디` : rows[0]?.name || ''} 입어 보는 중`,
    ms: 60000,
    buyLabel: missing.length ? `옷 ${missing.length}개 사기` : '',
    onBuy: missing.length ? async () => ({ ok: true, msg: (await buyClothes(game, missing)).replace(/<[^>]+>/g, '') }) : null,
    onBought: () => {
      game.outfit = orig;
      game.refreshAvatar();
    },
    onEnd: () => {
      game.outfit = orig;
      game.refreshAvatar();
      if (game.mapId === map0) setTimeout(() => openErikaCoord(game, phone, ctx), 300); // 다시 카드로 (맵을 옮겼으면 안 염 — 튜토리얼 ③ 빌리지 도착 때 카드가 다시 떴음) (마음에 들면 사러 가기)
    },
    toast: (t) => game.toast(t),
  });
}

// 🛍️ 옷 한 번에 사기 (판매 중인 것만, 서버 eco_buy cloth:<id> — 하나씩, 돈 모자라면 거기서 멈춤)
async function buyClothes(game, rows) {
  if (!rows.length) return '살 옷이 없어요';
  const total = rows.reduce((a, r) => a + r.price, 0);
  if ((game.state.coins || 0) < total) return `💸 코인이 모자라요 (필요 💰${total.toLocaleString()} · 지금 💰${(game.state.coins || 0).toLocaleString()}) — 🌷 가든에서 모아요`;
  let n = 0;
  for (const r of rows) {
    const c = CLOTHES[r.id];
    const res = await pay(game, 'eco_buy', { sku: `cloth:${r.id}`, qty: 1, color: r.color }, () => void (game.state.coins -= c.price));
    if (res.error) return n ? `${n}개 샀어요 — ${esc(res.msg || '그다음은 사지 못했어요')}` : esc(res.msg || '사지 못했어요');
    if (res.item) game.addServerItem?.(res.item);
    else if (res.local) game.addItem?.(r.id, r.color);
    n++;
  }
  game.changed?.();
  return `🎉 옷 ${n}개를 샀어요! 가방(👗 옷장)에서 입어 봐요`;
}

// 🧭 가게로 길 안내 (마을이 아니면 마을로 간 뒤)
function guide(game, phone, key) {
  const shop = SHOPS[key];
  if (!shop) return;
  phone?.close?.();
  const start = () => game.guideTo?.(shop.x, shop.z, shop.label);
  if (game.mapId === 'plaza') return start();
  game.goVillage?.();
  const until = Date.now() + 8000;
  const t = setInterval(() => {
    if (game.mapId === 'plaza' && game.mode === 'play') {
      clearInterval(t);
      start();
    } else if (Date.now() > until) clearInterval(t);
  }, 250);
}

// 프로필 카드·DM 등에서 '에리카인가?' 를 바로 알 수 있게 공식 uid 미리 받아 둠
export async function warmOfficial(game, api) {
  if (game.officialUid || !api?.officialAccount || !isOnline(game) && api.kind !== 'mock') return;
  const off = await api.officialAccount().catch(() => null);
  if (off?.uid) game.officialUid = off.uid;
}
