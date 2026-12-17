// 🏠 내 홈피 · 📝 스토리 서버 함수 (관리자팀 schema-18·19, 개발 1팀 요청서 dev1-home-story-request.md)
// 화면은 여기만 부름 — 이름이 바뀌면 이 파일만 고침. 배열을 돌려주는 함수(story_feed 등)도 그대로 받음
import { getSession, rpc } from './auth.js';
import { THEME_LIST } from './themes.js';

async function call(fn, body = {}) {
  const s = await getSession();
  if (!s) return { error: 'login' };
  try {
    const r = await rpc(s, fn, body);
    return r ?? { error: 'empty' };
  } catch (e) {
    return { error: String(e?.message || 'server') };
  }
}
const list = async (fn, body) => {
  const r = await call(fn, body);
  return Array.isArray(r) ? r : [];
};

// 홈피
export const homeGet = (owner) => call('home_get', { owner });
export const homeSet = (info) => call('home_set', { info });
export const homeVisit = (owner) => call('home_visit', { owner });
export const bannerReserve = (blob) => call('banner_photo_upload', { bytes: blob.size, mime: blob.type });
export const noteWrite = (owner, text) => call('note_write', { owner, text });
export const notePending = () => list('note_pending');
export const noteSet = (id, action) => call('note_set', { id, action });

// 스토리: kind 'mood' | 'text' | 'room' | 'photo', audience { groups?:[id], friends, followers }
export const storyCreate = (s) => call('story_create', { s });
export const storyFeed = () => list('story_feed');
export const storySeen = (id) => call('story_seen', { id });
export const storyDelete = (id) => call('story_delete', { id });
export const storyMine = (day = null) => list('story_mine', day ? { day } : {});
export const storyPhotoReserve = (blob) => call('story_photo_upload', { bytes: blob.size, mime: blob.type });
export const storyPhotoReport = (path, reason, detail) => call('story_photo_report', { path, reason, detail });

// 배열 응답 그대로 (찜 목록 등)
export const callList = list;

// 화면 문구
// 🎨 홈피 테마: 기본 3종 무료 + 코인 4종(2,000, 잠금) — 목록·가격·잠금은 themes.js (기획 21, 2팀 테마 상점 themeShop.js)
export const THEMES = THEME_LIST.filter((t) => !t.hidden && !t.soon && (t.tier === 'free' || t.tier === 'coin')).map((t) => [t.id, `${t.emoji} ${t.name}`, t.tier === 'coin' ? t.price : 0]);
export const POSES = [
  ['study', '📚 공부'], ['cafe', '☕ 카페'], ['lying', '🛌 누움'], ['meal', '🍚 밥'], ['workout', '🏃 운동'], ['outing', '🚶 외출'],
  ['makeup', '💄 화장 중'], ['sleeping', '😴 자는 중'], ['party', '🎉 파티'], ['shopping', '🛍️ 쇼핑'], ['music', '🎧 음악'], ['gaming', '🎮 게임'],
];
export const MOODS = ['😊', '🥰', '😴', '😎', '🥺', '😤', '🤩', '😵‍💫', '🫠', '💖'];
// 🎵 홈피 배경음악: 12/13부터 곡 목록은 src/songs.js (곡 상점 songShop.js) — 아래 BGMS 는 예전 이름, 지금은 안 씀
// 서버는 bgm_01~12 를 받지만 곡 파일이 있는 것만 고를 수 있게 보여 줌. 유료 음악은 아직 안 함(제작자 12/7).
export const DEFAULT_BGM = 'bgm_03';
export const BGMS = [['bgm_03', 'Y2K 갸루팝']];
export const VIS = [['public', '전체'], ['friends', '친구'], ['private', '<img class="ui-lock-ic" src="/icons/ui-lock.webp" alt="" draggable="false">나만']]; // 라벨은 HTML (홈피 공개 범위 칩) — 자물쇠 = ui-lock 그림
export function homeErrText(e) {
  return (
    {
      private: '전화번호·이메일·링크 같은 개인정보는 쓸 수 없어요',
      daily_limit: '오늘 올릴 수 있는 만큼 다 올렸어요',
      daily_photo_limit: '오늘 올릴 수 있는 사진을 다 썼어요',
      too_long: '글이 너무 길어요',
      unavailable: '지금은 쓸 수 없어요',
      locked: '아직 열리지 않은 테마예요',
      login: '서버에 연결되면 할 수 있어요',
    }[e] || '잠시 뒤 다시 해 봐요'
  );
}
