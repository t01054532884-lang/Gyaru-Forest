// 📸 스크린샷 장면용 가짜 데모 데이터 (2팀 12/14) — 화면에만, 서버·이 기기 저장 없음
// 친구는 개발용 가상 친구(미미·채린·하나·유리·소라)만. 실존 인물·브랜드 없음
export const SHOT_PHOTO = 'shot:ootd'; // DM 사진 자리 → shotMode.js 가 그린 '오늘의 코디' 그림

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
          msg(2, ME, 40 * M, 'text', { text: 'ㅋㅋㅋ 새로 산 퍼 재킷이야 🐆✨' }),
          msg(3, ME, 40 * M - 2000, 'photo', { photo: { mock: SHOT_PHOTO, w: 4, h: 5 }, reactions: { '💗': ['m-mimi'], '🔥': ['m-mimi'] } }),
          msg(4, 'm-mimi', 38 * M, 'sticker', { sticker: 'wow' }),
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
        msgs: [msg(1, 'm-yuri', 5 * H, 'text', { text: '내일 광장에서 만나 ⭐' }), msg(2, ME, 4 * H, 'sticker', { sticker: 'ok' })],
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
    { id: 'ss0', owner: me, nick: '나', kind: 'mood', emoji: '💖', pose: 'shop', text: '오늘의 코디 🐆', hour: h - 0.2 * H, seen: true },
  ].map((s) => ({ ...s, mine: s.owner === me }));
}
