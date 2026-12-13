// 🎵 홈피 곡 목록 (순수 데이터 — server/gen-catalog.mjs 도 읽음). 상점 화면은 songShop.js, 서버는 docs/supabase-schema-37-bgm-shop.sql
// 서버 홈피 bgm 은 bgm_01~12 만 받음 → 새 곡도 그 안에서 번호를 씀 (07~12 남음). 파일 = public/bgm/<id>.mp3
export const FREE_SONG = 'bgm_03';
export const SONG_PRICE = 2000; // ⚠️ 초안: 코인 테마(2,000)와 같은 선 — 기획팀 기준 나오면 바꿈
export const SONGS = [
  { id: 'bgm_03', name: 'Y2K 갸루팝', emoji: '💿', tier: 'free', desc: '기본 곡' },
  { id: 'bgm_04', name: '반짝 아이돌', emoji: '✨', tier: 'coin', price: SONG_PRICE, desc: '아이돌 J-pop' },
  { id: 'bgm_05', name: '시부야 갸루', emoji: '🛍️', tier: 'coin', price: SONG_PRICE, desc: '시부야 갸루 J-pop' },
  { id: 'bgm_06', name: '핑크방 로파이', emoji: '🎀', tier: 'coin', price: SONG_PRICE, desc: '핑크방 로파이 J-pop' },
  // 💎 루비 곡 (2000년대 갸루 힙합·J-pop 랩 — 곡 오면): { id: 'bgm_07', name: '…', emoji: '💎', tier: 'ruby', ruby: 0, desc: '…' },
];
export const songOf = (id) => SONGS.find((s) => s.id === id);
