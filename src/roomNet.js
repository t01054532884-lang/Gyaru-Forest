// 🎀 리본룸 서버 호출 모음 (docs/server-api.md 7번). 화면 코드는 이 함수들만 쓴다.
// 실패하면 { error: '코드' } 로 돌려줌 (throw 안 함) — 화면에서 안내 문구로 바꿈
import { getSession, rpc, rest } from './auth.js';
import { SERVER } from './online.js';

const errOf = (e) => {
  const m = String(e?.message || e || 'server');
  for (const k of ['conflict', 'too_many', 'too_big', 'daily_limit', 'closed', 'friends_only', 'unavailable', 'too_long', 'empty', 'self', 'not_owned', 'owned']) if (m.includes(k)) return k;
  return m;
};
// 서버 함수 결과가 'ok' · {ok} · {error} · '오류코드' 어느 모양이어도 같게
function norm(r) {
  if (r === 'ok' || r === true) return { ok: true };
  if (typeof r === 'string') return { error: r };
  if (r && r.error) return r; // conflict 면 {error, version}
  return r ?? { error: 'empty' };
}
async function call(fn, body) {
  const s = await getSession();
  if (!s) return { error: 'login' };
  try {
    return norm(await rpc(s, fn, body));
  } catch (e) {
    return { error: errOf(e) };
  }
}

export async function myUid() {
  return (await getSession())?.uid || null;
}

// 방 읽기: 못 보면 null
export async function getRoom(owner) {
  const s = await getSession();
  if (!s) return null;
  try {
    const r = await rpc(s, 'get_room', { o: owner });
    return r && !r.error ? r : null;
  } catch {
    return null;
  }
}

export const saveRoom = (layout, expected_version) => call('save_room', { layout, expected_version });
export const setRoomInfo = (info) => call('set_room_info', info);
export const setRoomOptions = (opt) => call('set_room_options', opt);

export async function listRooms(tab, tag, lim = 30) {
  const s = await getSession();
  if (!s) return [];
  try {
    return (await rpc(s, 'list_rooms', { tab, ...(tag ? { tag } : {}), lim })) || [];
  } catch {
    return [];
  }
}

// 지금 사람이 있는 방 {주인uid: 인원}
export async function roomsOnline() {
  try {
    const r = await fetch(`${SERVER}/rooms-online`);
    return r.ok ? await r.json() : {};
  } catch {
    return {};
  }
}

// 방명록
export async function readGuestbook(owner) {
  const s = await getSession();
  if (!s) return [];
  try {
    const rows = await rest(s, `guestbook?owner=eq.${owner}&select=id,writer,body,sticker,hidden,created_at&order=created_at.desc&limit=50`);
    // 쓴 사람 닉네임
    const ids = [...new Set(rows.map((r) => r.writer))];
    const names = {};
    if (ids.length) {
      const ps = await rest(s, `profiles?id=in.(${ids.join(',')})&select=id,nickname`).catch(() => []);
      for (const p of ps) names[p.id] = p.nickname;
    }
    return rows.map((r) => ({ ...r, nick: names[r.writer] || '누군가' }));
  } catch {
    return [];
  }
}
export const writeGuestbook = (owner_id, msg, sticker_id) => call('write_room_guestbook', { owner_id, msg, ...(sticker_id ? { sticker_id } : {}) });
export const hideGuestbook = (entry, hide = true) => call('hide_guestbook', { entry, hide });

// 찜 (방 주인에게 알림 없음)
export async function myFavorites() {
  const s = await getSession();
  if (!s) return new Set();
  try {
    return new Set((await rest(s, `room_favorites?user_id=eq.${s.uid}&select=owner`)).map((r) => r.owner));
  } catch {
    return new Set();
  }
}
export async function setFavorite(owner, on) {
  const s = await getSession();
  if (!s) return { error: 'login' };
  try {
    if (on) await rest(s, 'room_favorites', { method: 'POST', body: { user_id: s.uid, owner } });
    else await rest(s, `room_favorites?user_id=eq.${s.uid}&owner=eq.${owner}`, { method: 'DELETE' });
    return { ok: true };
  } catch (e) {
    return { error: errOf(e) };
  }
}

// 내 관심 태그 (취향 추천용)
export async function myInterestTags() {
  const s = await getSession();
  if (!s) return [];
  try {
    return (await rest(s, `profiles?id=eq.${s.uid}&select=interest_tags`))[0]?.interest_tags || [];
  } catch {
    return [];
  }
}

export const ROOM_TAGS = ['갸루', '다꾸', '파스텔', '빈티지', '블랙핑크', '수집', '수다'];
export const GB_STICKERS = [['wave', '👋'], ['heart', '💗'], ['star', '⭐'], ['ribbon', '🎀'], ['sparkle', '✨'], ['flower', '🌸']];
export const VIS_TEXT = { public: '🌸 공개 방', friends: '💗 친구만', private: '🔒 비공개' };
export const ERR_TEXT = {
  conflict: '다른 곳에서 방이 먼저 저장됐어요',
  too_many: '물건이 너무 많아요 (200개까지)',
  too_big: '방 정보가 너무 커요',
  daily_limit: '이 방엔 오늘 이미 남겼어요 (하루 1개)',
  closed: '방명록이 닫혀 있어요',
  friends_only: '친구만 남길 수 있는 방명록이에요',
  unavailable: '남길 수 없어요',
  too_long: '40자까지 쓸 수 있어요',
  empty: '스티커나 글을 골라 주세요',
  self: '내 방명록에는 못 남겨요',
  login: '서버에 연결되면 쓸 수 있어요',
  not_owned: '가진 것보다 많이 놓았어요',
};
export const errText = (e) => ERR_TEXT[e] || '잠시 뒤 다시 해 주세요 🥲';
