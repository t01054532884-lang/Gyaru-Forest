// 🎵 홈피 곡 상점 (제작자 확정 12/13) — 산 곡은 홈피(내 방) 배경음악으로, 손님이 내 방에 오면 그 곡이 나옴 (bgm.js setRoomSong)
// - 곡 목록·가격: SONGS (아래). 기본 곡 bgm_03 은 모두 가짐. 코인 곡 = 서버 eco_buy_bgm (docs/supabase-schema-37-bgm-shop.sql, 제작자 OK 뒤 적용)
// - 🎧 미리 듣기 18초 (사기 전에 꼭 들어 볼 수 있게 — 체험 규칙)
// - 💎 루비 곡 칸: tier 'ruby' 곡을 SONGS 에 넣으면 칸에 나옴 (지금은 '준비 중' 카드만)
// - 서버 홈피 bgm 은 bgm_01~12 만 받음 → 새 곡도 그 안에서 번호를 씀 (07~12 남음)
import './themeShop.css';
import { RUBY_SHOWN } from './platform.js';
import { rubyHtml, refreshRuby } from './ruby.js'; // 💎 루비 합계 (2팀) // 📱 iOS 앱은 💎 루비 곡 칸 숨김
import { getSession, rpc } from './auth.js';
import { pay, isOnline, ecoErrText } from './eco.js';
import { esc } from './phoneKit.js';
import { previewSong, stopPreview, previewingId } from './bgm.js';

import { FREE_SONG, SONGS, songOf } from './songs.js';
export { FREE_SONG, SONGS, songOf };

const MOCK = import.meta.env.DEV; // 개발 서버 + 닉네임 전: 이 기기에서만 가진 걸로 (코인은 안 건드림)
const MOCK_KEY = 'garu-songs-mock-v1';
const mockDb = () => {
  try {
    return JSON.parse(localStorage.getItem(MOCK_KEY)) || [];
  } catch {
    return [];
  }
};
let owned = new Set([FREE_SONG]);
let serverReady = true; // my_bgms 가 서버에 없으면(SQL 적용 전) false → 사기 버튼 '곧 열려요'
let loadedAt = 0;

export async function loadOwnedSongs(game, force) {
  if (!force && Date.now() - loadedAt < 30000) return owned;
  loadedAt = Date.now();
  if (MOCK && !isOnline(game)) {
    owned = new Set([FREE_SONG, ...mockDb()]);
    return owned;
  }
  try {
    const s = getSession();
    const r = s ? await rpc(s, 'my_bgms', {}) : null;
    if (r && Array.isArray(r.owned)) {
      owned = new Set([FREE_SONG, ...r.owned]);
      serverReady = true;
    } else if (r) serverReady = false;
  } catch {
    serverReady = false;
  }
  return owned;
}
export const ownsSong = (id) => owned.has(id);

let shopEl = null;
export async function openSongShop(game, focusId) {
  shopEl?.remove();
  stopPreview();
  const el = document.createElement('div');
  el.id = 'theme-shop'; // 테마 상점과 같은 창 모양
  el.className = 'song-shop';
  shopEl = el;
  document.body.appendChild(el);
  const st = { msg: '' };
  const close = () => {
    stopPreview();
    el.remove();
    if (shopEl === el) shopEl = null;
  };
  const card = (s) => {
    const has = owned.has(s.id);
    const cur = game.home?.mine && game.home?.data?.bgm === s.id;
    const playing = previewingId() === s.id;
    let btns = `<button data-a="pv" data-v="${s.id}">${playing ? '⏹ 그만 듣기' : '🎧 미리 듣기'}</button>`;
    if (has) btns += cur ? '<button class="ts-on" disabled>✅ 홈피 곡</button>' : `<button class="main" data-a="use" data-v="${s.id}">홈피에 걸기</button>`;
    else if (s.tier === 'coin') btns += `<button class="main" data-a="buy" data-v="${s.id}">💰 ${s.price.toLocaleString()} 구매하기</button>`;
    else if (s.tier === 'ruby' && RUBY_SHOWN) btns += '<button class="main" disabled title="루비 준비 중">💎 구매하기</button>';
    return `<div class="ts-card ${cur ? 'on' : ''} ${has ? '' : 'locked'}" ${focusId === s.id ? 'data-focus' : ''}>
      <div class="ts-sw" style="--a:#ffb3d9;--b:#fff0f7;--c:#ffd1e6"><span class="ts-em">${playing ? '🎶' : s.emoji}</span>${has ? '' : '<span class="ts-lock">🔒</span>'}</div>
      <b>${esc(s.name)}</b><small>${esc(s.desc)}${s.tier === 'free' ? ' · 무료' : ''}</small>
      <div class="ts-btns">${btns}</div></div>`;
  };
  const paint = () => {
    const coin = SONGS.filter((s) => s.tier !== 'ruby');
    const ruby = SONGS.filter((s) => s.tier === 'ruby');
    const rubyBlock = RUBY_SHOWN;
    refreshRuby(game); // 💎 30초에 한 번 서버 합계
    el.innerHTML = `<div class="ts-box">
      <div class="ts-head"><b>🎵 홈피 곡 상점</b><span class="ts-coins">💰 ${(game.state.coins || 0).toLocaleString()}${rubyHtml(game)}</span><button class="ts-x" data-a="close">✕</button></div>
      <div class="ts-note">산 곡은 내 방 배경음악으로 걸 수 있어요. 친구가 내 방에 오면 이 곡이 나와요 🎶 · 🎧 사기 전에 18초 들어 봐요</div>
      <div class="ts-grid">${coin.map(card).join('')}</div>
      ${rubyBlock ? `<div class="ts-note" style="margin-top:12px">💎 루비 곡</div>
      <div class="ts-grid">${ruby.map(card).join('') || '<div class="ts-card locked"><div class="ts-sw" style="--a:#d9c2ff;--b:#f6f0ff;--c:#e6d6ff"><span class="ts-em">💎</span></div><b>스트릿 갸루 곡</b><small>곧 들어와요</small></div>'}</div>` : ''}
      ${st.msg ? `<div class="ts-msg">${st.msg}</div>` : ''}</div>`;
  };
  el.onclick = async (e) => {
    const btn = e.target.closest('[data-a]');
    const a = btn?.dataset.a;
    const id = btn?.dataset.v;
    if (e.target === el || a === 'close') return close();
    if (a === 'pv') {
      if (previewingId() === id) stopPreview();
      else {
        const ok = await previewSong(id, { onEnd: () => shopEl === el && paint() });
        if (!ok) st.msg = '🎧 곡을 못 불러왔어요 — 잠시 뒤 다시 해 봐요';
      }
      return paint();
    }
    if (a === 'use') {
      const r = await useSong(game, id);
      if (r) st.msg = `✅ ${esc(songOf(id).name)} — 내 방 배경음악으로 걸었어요`;
      return paint();
    }
    if (a === 'buy') {
      btn.disabled = true;
      const r = await buySong(game, id);
      st.msg = r.msg;
      if (r.ok) await useSong(game, id); // 산 뒤 바로 걸기
      return paint();
    }
  };
  paint();
  await loadOwnedSongs(game, true);
  if (shopEl === el) paint();
}

// 홈피 곡으로 저장 (home_set — 서버가 보유 확인)
async function useSong(game, id) {
  const h = game.home;
  if (!h?.data || !h.mine) {
    game.toast('🏠 내 방에 가면 홈피 곡을 바꿀 수 있어요');
    return false;
  }
  const r = await h.save({ bgm: id });
  if (r) h.applySong();
  return !!r;
}

async function buySong(game, id) {
  const s = songOf(id);
  if (!s || s.tier !== 'coin') return { error: 'not_for_sale', msg: '코인으로 살 수 없는 곡이에요' };
  if (MOCK && !isOnline(game)) {
    localStorage.setItem(MOCK_KEY, JSON.stringify([...new Set([...mockDb(), id])]));
    owned.add(id);
    return { ok: true, msg: `🎉 ${esc(s.name)} 곡을 샀어요! (🧪 개발용: 이 기기에서만, 코인은 그대로)` };
  }
  if (!isOnline(game)) return { error: 'login', msg: '✏️ 닉네임을 정하면 곡을 살 수 있어요' };
  if (!serverReady) return { error: 'unavailable', msg: '🎵 곡 상점은 곧 열려요 — 지금은 미리 듣기만 돼요' };
  const r = await pay(game, 'eco_buy_bgm', { id });
  if (r.ok) {
    owned.add(id);
    return { ok: true, msg: `🎉 ${esc(s.name)} 곡을 샀어요!` };
  }
  if (r.error === 'no_money') return { error: r.error, msg: `💸 코인이 모자라요 (지금 ${(r.coins ?? game.state.coins ?? 0).toLocaleString()}💰 / ${s.price.toLocaleString()}💰)` };
  if (r.error === 'owned') {
    owned.add(id);
    return { error: r.error, msg: '이미 가진 곡이에요 ✅' };
  }
  return { error: r.error, msg: esc(r.msg || ecoErrText(r.error)) };
}
