// 📸 스크린샷 장면용 가짜 데모 데이터 (2팀 12/14) — 화면에만, 서버·이 기기 저장 없음
// 친구는 개발용 가상 친구(미미·채린·하나·유리·소라)만. 실존 인물·브랜드 없음
import { ERIKA_V1 } from './erikaCoord.js';
export const SHOT_PHOTO = 'shot:ootd';

// 가상 친구들 데모 코디 (얼굴 아바타·스토리 그림) — 화장은 에리카 갸루 화장을 바탕으로 색만 조금씩
const mk = (o) => ({ ...ERIKA_V1, dress: null, legs: null, neck: null, hand: null, acc: null, ...o, makeup: { ...ERIKA_V1.makeup, ...(o.makeup || {}) } });
export const DEMO_LOOKS = {
  me: { ...ERIKA_V1 }, // '오늘의 코디' 사진과 같은 차림
  'm-mimi': mk({ skin: '#f6c7a8', hair: '#ff9fcf', hairStyle: 'two_side_up', top: { id: 'heart_tee', color: '#ff4fa0' }, bottom: { id: 'denim_mini', color: '#7fa6d6' }, shoes: { id: 'maryjane_platform', color: '#ff4fa0' }, legs: { id: 'loose_socks' }, acc: { id: 'big_ribbon', color: '#ff4fa0' }, makeup: { lens: { shape: 'glitter', color: '#b58cff', big: 'xl', ring: 'dark' } } }),
  'm-hana': mk({ skin: '#c98a5e', hair: '#3a2a33', hairStyle: 'wolf', top: { id: 'leopard_tee' }, bottom: { id: 'leather_pleats', color: '#2b2230' }, shoes: { id: 'buckle_boots', color: '#2b2230' }, neck: { id: 'choker_heart', color: '#2b2230' }, acc: { id: 'headband_pearl' } }),
  'm-sora': mk({ skin: '#ffd9c2', hair: '#e8eef8', hairStyle: 'hime', top: { id: 'off_shoulder', color: '#b58cff' }, bottom: { id: 'tennis_skirt', color: '#ffffff' }, shoes: { id: 'clear_heels' }, acc: { id: 'tiara_heart' } }),
  'm-yuri': mk({ skin: '#e0a47a', hair: '#ffe38a', hairStyle: 'high_pony', top: { id: 'corset_top', color: '#1d1620' }, bottom: { id: 'fur_mini', color: '#ff7fbf' }, shoes: { id: 'long_boots', color: '#1d1620' }, neck: { id: 'pearl_necklace', color: '#ffffff' } }),
  'm-chae': mk({ skin: '#f6c7a8', hair: '#6b3a2a', hairStyle: 'mori_curl', top: { id: 'cardigan_ribbon', color: '#ffd1e6' }, bottom: { id: 'pleats', color: '#2b2230' }, shoes: { id: 'ribbon_loafer', color: '#2b2230' }, legs: { id: 'knee_socks' } }),
  'm-official': { ...ERIKA_V1 },
}; // DM 사진 자리 → shotMode.js 가 그린 '오늘의 코디' 그림

export function dmShotSeed(ME) {
  const now = Date.now(), M = 60e3, H = 3600e3;
  const msg = (seq, from, ago, kind, extra = {}) => ({ seq, from, at: now - ago, kind, reactions: {}, ...extra });
  return {
    v: 1,
    demo: true,
    pinged: true, // 25초 뒤 새 DM 흉내 끔
    settings: { dm_policy: 'friends_groups', read_receipts: true, typing: true, photo_notice_at: Date.now(), minor: false },
    friends: ['m-mimi', 'm-chae', 'm-hana', 'm-yuri', 'm-sora'],
    blocks: [],
    photosToday: { day: new Date().toDateString(), n: 0 },
    groups: [
      { id: 'g-1', name: '갸루단', emoji: '🎀', color: '#ff7fbf', owner: 'm-hana', members: ['m-hana', ME, 'm-mimi', 'm-sora'], thread: 't-g1' },
      { id: 'g-2', name: '주말카페단', emoji: '☕', color: '#c9a27e', owner: ME, members: [ME, 'm-yuri', 'm-chae'], thread: 't-g2' },
    ],
    invites: [],
    nextGroup: 3,
    threads: {
      't-mimi': {
        id: 't-mimi', kind: 'pair', other: 'm-mimi', members: [ME, 'm-mimi'], pinned: true, hidden: false,
        reads: { [ME]: 9, 'm-mimi': 9 },
        msgs: [
          msg(1, 'm-mimi', 42 * M, 'text', { text: '헐 오늘 코디 뭐야?? 완전 갸루 그 자체 💖' }),
          msg(2, ME, 40 * M, 'text', { text: 'ㅋㅋㅋ 새로 산 코르셋 탑이야 🖤✨' }),
          msg(3, ME, 40 * M - 2000, 'photo', { photo: { mock: SHOT_PHOTO, w: 4, h: 5 }, reactions: { '💗': ['m-mimi'], '🔥': ['m-mimi'] } }),
          msg(4, 'm-mimi', 38 * M, 'sticker', { sticker: 'crown' }),
          msg(5, 'm-mimi', 38 * M - 1500, 'text', { text: '나도 같은 거 살래!! 우리 커플 코디 하자 💕' }),
          msg(6, ME, 35 * M, 'text', { text: '콜콜 🎀 네일도 맞추자 💅' }),
          msg(7, 'm-mimi', 33 * M, 'sticker', { sticker: 'heart' }),
          msg(8, 'm-mimi', 33 * M - 1500, 'text', { text: '이따 너네 방 놀러 갈게 🏠✨' }),
          msg(9, ME, 30 * M, 'text', { text: '웅웅 기다릴게 💗💗' }),
        ],
      },
      't-g1': {
        id: 't-g1', kind: 'group', group: 'g-1', members: ['m-hana', ME, 'm-mimi', 'm-sora'], pinned: true, hidden: false,
        reads: { [ME]: 3, 'm-hana': 4, 'm-mimi': 4, 'm-sora': 4 },
        msgs: [
          msg(1, 'm-hana', 26 * H, 'system', { text: '하나 님이 모임을 만들었어요' }),
          msg(2, 'm-sora', 3 * H, 'text', { text: '오늘 다들 스토리 올려 줘 📸' }),
          msg(3, 'm-hana', 2 * H, 'sticker', { sticker: 'sparkle' }),
          msg(4, 'm-mimi', 10 * M, 'text', { text: '나 지금 네일숍 ㅎㅎ 💅' }),
        ],
      },
      't-yuri': {
        id: 't-yuri', kind: 'pair', other: 'm-yuri', members: [ME, 'm-yuri'], pinned: false, hidden: false,
        reads: { [ME]: 2, 'm-yuri': 2 },
        msgs: [msg(1, 'm-yuri', 5 * H, 'text', { text: '내일 광장에서 만나 ⭐' }), msg(2, ME, 4 * H, 'sticker', { sticker: 'ribbon' })],
      },
    },
  };
}

// 👀 스토리 구경하기 — 모임 친구들 스토리 (story_feed 모양)
export function storyShotFeed(me) {
  const h = Date.now() - 20 * 60e3, H = 3600e3;
  return [
    { id: 'ss1', owner: 'm-mimi', nick: '미미', kind: 'mood', emoji: '💅', pose: 'shop', text: '새 네일 완성!! 반짝반짝 ✨', hour: h, seen: false },
    { id: 'ss2', owner: 'm-mimi', nick: '미미', kind: 'text', text: '커플 코디 하기로 함 💕', hour: h - H, seen: false },
    { id: 'ss3', owner: 'm-hana', nick: '하나', kind: 'mood', emoji: '🥰', pose: 'cafe', text: '갸루단 카페 모임 ☕🎀', hour: h - 0.5 * H, seen: false },
    { id: 'ss4', owner: 'm-sora', nick: '소라', kind: 'text', text: '오늘 방 꾸미기 끝 🏠💗 놀러 와~', hour: h - 2 * H, seen: false },
    { id: 'ss5', owner: 'm-yuri', nick: '유리', kind: 'mood', emoji: '⭐', pose: 'cafe', text: '주말 카페 어디 갈까?', hour: h - 3 * H, seen: true },
    { id: 'ss6', owner: 'm-chae', nick: '채린', kind: 'mood', emoji: '🎶', pose: 'sleep', text: '노래 듣는 중', hour: h - 5 * H, seen: true },
    { id: 'ss0', owner: me, nick: '나', kind: 'mood', emoji: '💖', pose: 'shop', text: '오늘의 코디 🖤', hour: h - 0.2 * H, seen: true },
  ].map((s) => ({ ...s, mine: s.owner === me }));
}
