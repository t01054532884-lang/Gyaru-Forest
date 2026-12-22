// 💬 DM · 👭 모임 서버 길 (기획 19번 · 요청서 docs/dev2-api-request.md)
// 같은 모양의 두 구현:
//   MockDmApi   — 개발 서버(npm run dev) 또는 ?dmmock=1 에서만. localStorage + 가짜 친구·모임, 답장·입력 중 흉내
//   ServerDmApi — 배포 빌드. Supabase 함수 + 방 서버 dm:<id>. 서버 함수가 아직 없으면 error 'not_ready'
// 화면(dm.js · groups.js · phone.js)은 createDmApi(game) 가 준 것만 씀.
import { checkComment, TEXT_MAX } from './textCheck.js';
import { getSession, rpc, blockUser, myBlocks } from './auth.js';
import { PLAZA_SERVER } from './config.js';
import { IOS_APP } from './platform.js';
import { SHOT } from './shotFlag.js'; // 📸 스크린샷 장면: 가짜 데모 대화만 (서버·저장 없음)
import { dmShotSeed, storyShotFeed } from './shotData.js'; // 📱 iOS 앱: 에리카 답에서 루비 말 빼 달라고 서버에 알림
import { storageUpload, signedUrls, cachedSignedUrl } from './photoUpload.js';
import { classify, decide, noRuby, ERIKA } from '../server/src/official.js'; // 🎀 서버 에리카 자동 답장과 같은 규칙 (가짜 대화에서도)

export const REACTIONS = ['💗', '😂', '😮', '😢', '👏', '🔥'];
export const MAX_TEXT = 300;
export const DAILY_PHOTOS = 30;
export const GROUP_MAX = 12;
// 기본 스티커 (누구나). 가진 스티커(시즌·구경 보상)는 서버가 생기면 추가
export const STICKERS = [
  ['heart', '💖'], ['ribbon', '🎀'], ['sparkle', '✨'], ['crown', '👑'], ['bunny', '🐰'], ['bear', '🧸'],
  ['cherry', '🍒'], ['lip', '💋'], ['nail', '💅'], ['cry', '🥹'], ['wow', '😳'], ['ok', '👌'],
];
export const stickerEmoji = (id) => STICKERS.find(([k]) => k === id)?.[1] || '💖';
// 🖼️ 스티커 그림 (2팀 12/14 — 이모지 대신 우리 그림). 있는 그림: 하트·반짝이(아이콘) · 리본·왕관·체리(화장 스티커)
//  나머지는 public/ui/sticker-<id>.webp 를 넣으면 바로 그림, 없으면 이모지 (dm.js 가 못 불러온 그림을 이모지로 바꿈)
const STICKER_ART = {
  heart: '/icons/ui-like.webp', sparkle: '/icons/ui-buff-sparkle.webp',
  ribbon: '/makeup/sticker/ribbon.png', crown: '/makeup/sticker/crown.png', cherry: '/makeup/sticker/cherry.png',
};
const escA = (s) => String(s ?? '').replace(/[&"<>]/g, (c) => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' })[c]);
export const stickerHtml = (id) => {
  const e = stickerEmoji(id);
  if (!STICKERS.some(([k]) => k === id)) return escA(e);
  return `<img class="stk-img" src="${STICKER_ART[id] || `/ui/sticker-${id}.webp`}" alt="${escA(e)}" draggable="false">`;
};

export const ERR_TEXT = {
  unavailable: '지금은 DM을 보낼 수 없는 상대예요',
  not_member: '이 대화방의 멤버가 아니에요',
  private: '⚠️ 개인정보가 노출되는 메시지는 막혀있습니다',
  bad: '⚠️ 욕설·비속어는 보낼 수 없어요',
  link: '⚠️ 링크·SNS 아이디는 보낼 수 없어요',
  fast: '⏳ 조금 천천히 보내요 (1초)',
  repeat: '같은 말은 연달아 보낼 수 없어요',
  too_long: `${MAX_TEXT}자까지 보낼 수 있어요`,
  daily_photo_limit: `오늘 보낼 수 있는 사진(${DAILY_PHOTOS}장)을 다 썼어요`,
  too_big: '사진이 너무 커요 (400KB)',
  temp_protect: '🛡️ 신고가 접수돼 이 대화방은 잠시(1시간) 쉬어요',
  chat_banned: '🔇 운영 정책 위반으로 채팅이 잠시 제한됐어요 (⚙️ 설정 › 제재·이의 신청)',
  feature_off: '이 버전에서는 쓸 수 없어요',
  group_full: `모임은 ${GROUP_MAX}명까지예요`,
  too_many_groups: '모임은 10개까지 들어갈 수 있어요',
  readonly: '지금은 읽기만 할 수 있는 대화방이에요',
  not_owner: '👑 방장만 할 수 있어요',
  no_dm_app: '📵 이 친구는 토스 앱이라 DM을 못 받아요',
  no_profile: '✏️ 닉네임을 먼저 정해 주세요',
  not_found: '찾을 수 없어요 (만료됐거나 없어졌어요)',
  not_ready: '🛠️ DM 서버를 준비하고 있어요 — 조금만 기다려 주세요',
  server: '잠시 뒤 다시 해 주세요',
  offline: '서버에 연결되면 쓸 수 있어요',
  login: '닉네임을 정하고 서버에 연결되면 쓸 수 있어요',
};
export const errText = (e) => ERR_TEXT[e] || ERR_TEXT.server;

// 화면 쪽 미리 거르기 (진짜 검사는 서버). 걸리면 오류 코드
// 관리자팀 12/22: 평범한 말(화면이 꺼져요 · 텔레비전 · install · 디코 말고 · 인스타 감성 · 혹시 친구 서로 방문하면)을 막던 옛 규칙 대신
// 1팀 textCheck.js(운영 소식 댓글과 같은 규칙, 57afc15)를 씀. 글자 수만 DM 값(MAX_TEXT)
// 숫자 없는 주소(무지개구 햇살동 …)는 DM 에서만 계속 막음 — 1:1 대화라 신고로 걸러지지 않음. 서버(server/src/filter.js)도 막는 문장
//   '○○구/군 + 띄어쓰기 + ○○동/읍/면' 모양만 (친구·야구 같은 흔한 말은 뺌 → '혹시 친구 서로 방문하면' 은 통과)
const DM_ADDR = /(?:^|[^가-힣])(?!친구|입구|출구|연구|가구|도구|야구|배구|농구|족구|탁구|축구|요구|문구|창구|장군|국군|공군|해군|육군)[가-힣]{2,}(구|군)\s+[가-힣]{1,4}(동|읍|면)(?=[\s,.!?~]|$|이|야|에)/;
export function checkText(t) {
  const s = String(t || '').trim();
  if (!s) return 'empty';
  if (s.length > MAX_TEXT) return 'too_long';
  // textCheck 는 100자(댓글 길이)까지만 보므로 긴 DM 은 100자씩, 경계에 걸친 번호도 잡게 20자 겹쳐서 검사
  for (let i = 0; i < s.length; i += TEXT_MAX - 20) {
    const r = checkComment(s.slice(i, i + TEXT_MAX));
    if (r && r !== 'empty' && r !== 'too_long') return r;
    if (i + TEXT_MAX >= s.length) break;
  }
  if (DM_ADDR.test(s)) return 'private';
  return null;
}

export const previewText = (last) => {
  if (!last) return '';
  const pre = last.from_me ? '나: ' : '';
  if (last.kind === 'photo') return pre + '사진을 보냈어요';
  if (last.kind === 'roomshot') return pre + '방 사진을 보냈어요';
  if (last.kind === 'sticker') return pre + '스티커를 보냈어요';
  if (last.kind === 'unsent') return '보내기를 취소했어요';
  return pre + (last.preview || '');
};

class Emitter {
  constructor() {
    this.ls = {};
  }
  on(ev, fn) {
    (this.ls[ev] ||= new Set()).add(fn);
    return () => this.ls[ev].delete(fn);
  }
  emit(ev, d) {
    for (const fn of this.ls[ev] || []) fn(d);
  }
}

export function createDmApi(game) {
  const q = new URLSearchParams(location.search);
  if (SHOT) return new MockDmApi(game, { demo: true });
  if (q.has('dmmock') || (import.meta.env.DEV && !q.has('dmserver'))) return new MockDmApi(game);
  if (game.serverOn) return new ServerDmApi(game);
  return null; // 완전 혼자 하기 빌드
}

// ───────────────────────────── 가짜 (mock) ─────────────────────────────
const MOCK_KEY = 'garu-dm-mock-v1';
const ME = 'me';
const BOTS = {
  'm-mimi': { nick: '미미', emoji: '🐰', receipts: true, lines: ['헐 대박 💗', 'ㅋㅋㅋㅋ 귀여워', '나도 오늘 방 바꿨어!', '내일 놀러 갈게 🏠', '그 원피스 어디서 났어?!'] },
  'm-chae': { nick: '채린', emoji: '🌸', receipts: false, lines: ['ㅇㅇ 좋아', '오 진짜?', '😂😂', '나 지금 과제 중…'] },
  'm-hana': { nick: '하나', emoji: '🍓', receipts: true, lines: ['ㅋㅋㅋ', '모임 사진 올리자', '오늘 기분 🌈', '다들 뭐 해?'] },
  'm-yuri': { nick: '유리', emoji: '⭐', receipts: true, lines: ['안녕 💫', '좋아좋아', '🎀🎀'] },
  'm-sora': { nick: '소라', emoji: '🫧', receipts: true, lines: ['반가워!', 'ㅎㅎ', '나도 끼워 줘'] },
  'm-official': { nick: '갸루', emoji: '🎀', receipts: true, official: true, lines: ['알려 줘서 고마워요 💗 확인하고 답장할게요!', '좋은 의견이에요 🎀 운영팀에 전할게요'] },
};
const OFFICIAL = 'm-official';
const nickOf = (uid, myNick) => (uid === ME ? myNick : BOTS[uid]?.nick || '알 수 없음');

// 가짜 방 사진 (방 사진 모드 그림 대신 분홍 카드)
const fakeShots = new Map();
function fakeRoomShot(owner) {
  if (fakeShots.has(owner)) return fakeShots.get(owner);
  const cv = document.createElement('canvas');
  cv.width = 400;
  cv.height = 500;
  const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 400, 500);
  g.addColorStop(0, '#ffe3f1');
  g.addColorStop(1, '#ffb3d6');
  c.fillStyle = g;
  c.fillRect(0, 0, 400, 500);
  c.fillStyle = '#fff6fb';
  c.beginPath();
  c.moveTo(200, 140); c.lineTo(370, 240); c.lineTo(200, 340); c.lineTo(30, 240); c.closePath();
  c.fill();
  c.font = '64px serif';
  c.textAlign = 'center';
  c.fillText('🛏️', 140, 250); c.fillText('🪞', 260, 220); c.fillText('🧸', 220, 300);
  c.font = 'bold 26px sans-serif';
  c.fillStyle = '#d6337f';
  c.fillText(`${BOTS[owner]?.nick || '나'}의 룸 💗`, 200, 430);
  const url = cv.toDataURL('image/jpeg', 0.8);
  fakeShots.set(owner, url);
  return url;
}

// 📸 스크린샷 장면 사진 (shotMode.js 가 그려서 넣음)
export const shotPhotos = new Map();
export const demoStoryFeed = (me) => storyShotFeed(me);

function seed() {
  const now = Date.now(), H = 3600e3;
  const msg = (seq, from, at, kind, extra = {}) => ({ seq, from, at, kind, reactions: {}, ...extra });
  return {
    v: 1,
    settings: { dm_policy: 'friends_groups', read_receipts: true, typing: true, photo_notice_at: null, minor: true },
    friends: ['m-mimi', 'm-chae', 'm-hana', 'm-yuri'],
    blocks: [],
    photosToday: { day: new Date().toDateString(), n: 0 },
    groups: [{ id: 'g-1', name: '과제지옥단', emoji: '🎀', color: '#ff7fbf', owner: 'm-hana', members: ['m-hana', ME, 'm-mimi', 'm-sora'], thread: 't-g1' }],
    invites: [{ id: 'i-1', group: { id: 'g-2', name: '주말카페단', emoji: '☕', color: '#c9a27e', member_count: 3 }, from: 'm-yuri', at: now - 2 * H }],
    nextGroup: 3,
    threads: {
      't-mimi': {
        id: 't-mimi', kind: 'pair', other: 'm-mimi', members: [ME, 'm-mimi'], pinned: false, hidden: false,
        reads: { [ME]: 2, 'm-mimi': 3 },
        msgs: [
          msg(1, 'm-mimi', now - 5 * H, 'text', { text: '어제 꾸민 방 봐 봐!' }),
          msg(2, 'm-mimi', now - 5 * H + 1000, 'roomshot', { photo: { mock: 'room:m-mimi', w: 400, h: 500 }, room: { owner: 'm-mimi', nick: '미미', can_visit: true }, reactions: { '💗': [ME] } }),
          msg(3, ME, now - 4 * H, 'text', { text: '대박 예쁘다 💗' }),
          msg(4, 'm-mimi', now - 20 * 60e3, 'text', { text: '사진 또 찍었어 ㅎㅎ' }),
        ],
      },
      't-g1': {
        id: 't-g1', kind: 'group', group: 'g-1', members: ['m-hana', ME, 'm-mimi', 'm-sora'], pinned: true, hidden: false,
        reads: { [ME]: 2, 'm-hana': 5, 'm-mimi': 4, 'm-sora': 3 },
        msgs: [
          msg(1, 'm-hana', now - 26 * H, 'system', { text: '하나 님이 모임을 만들었어요' }),
          msg(2, ME, now - 3 * H, 'text', { text: '다들 과제 몇 시까지 해?' }),
          msg(3, 'm-sora', now - 2 * H, 'sticker', { sticker: 'cry' }),
          msg(4, 'm-mimi', now - 90 * 60e3, 'text', { text: '나 새벽까지… 🥲' }),
          msg(5, 'm-hana', now - 60 * 60e3, 'text', { text: 'ㅋㅋㅋ 끝나면 방 놀러 와' }),
        ],
      },
      't-chae': {
        id: 't-chae', kind: 'pair', other: 'm-chae', members: [ME, 'm-chae'], pinned: false, hidden: false,
        reads: { [ME]: 2, 'm-chae': 2 },
        msgs: [msg(1, ME, now - 30 * H, 'text', { text: '내일 학교 같이 가자', }), msg(2, 'm-chae', now - 29 * H, 'sticker', { sticker: 'ok', reactions: { '🔥': [ME] } })],
      },
    },
  };
}

export class MockDmApi extends Emitter {
  constructor(game, { demo = false } = {}) {
    super();
    this.game = game;
    this.kind = 'mock';
    this.demo = demo;
    this.me = ME;
    this.photoUrls = new Map(); // 이번 접속에서 보낸 사진 (새로고침하면 '만료된 사진')
    this.conns = new Map(); // thread_id → onEvent
    try {
      this.db = JSON.parse(localStorage.getItem(MOCK_KEY)) || seed();
    } catch {
      this.db = seed();
    }
    if (this.db.v !== 1) this.db = seed();
    if (demo) this.db = dmShotSeed(ME); // 📸 스크린샷: 이 기기 가짜 대화도 안 건드림
    // 새 DM 알림 흉내: 처음 한 번만, 25초 뒤 미미가 (대화방을 안 열고 있으면 폰 버튼 숫자)
    if (!this.db.pinged)
      setTimeout(() => {
        this.db.pinged = true;
        this.botSay('t-mimi', 'm-mimi', '지금 뭐 해? 🎀');
      }, 25000);
  }
  get myNick() {
    return this.game.state?.name || '나';
  }
  save() {
    if (this.demo) return; // 📸 스크린샷 장면은 저장 안 함
    try {
      localStorage.setItem(MOCK_KEY, JSON.stringify(this.db));
    } catch {}
  }
  reset() {
    this.db = seed();
    this.save();
    this.emit('change');
  }
  wait(ms = 120) {
    return new Promise((r) => setTimeout(r, ms));
  }
  blocked(uid) {
    return this.db.blocks.includes(uid);
  }
  groupOf(id) {
    return this.db.groups.find((g) => g.id === id);
  }

  // ── 목록 ──
  threadView(t) {
    const last = [...t.msgs].reverse().find((m) => !m.unsent && !(m.from !== ME && this.blocked(m.from)));
    const myRead = t.reads[ME] || 0;
    const unread = t.msgs.filter((m) => m.seq > myRead && m.from !== ME && !m.unsent && m.kind !== 'system').length;
    const base = { id: t.id, kind: t.kind, pinned: t.pinned, hidden: t.hidden, unread, can_send: true, readonly_reason: null };
    base.last = last ? { seq: last.seq, at: last.at, kind: last.kind, preview: (last.text || '').slice(0, 30), from_me: last.from === ME } : null;
    if (t.kind === 'pair') {
      const b = BOTS[t.other];
      Object.assign(base, { title: b.nick, emoji: b.emoji, other: { uid: t.other, nick: b.nick }, group: null });
      const groupMate = this.db.groups.some((g) => g.members.includes(t.other));
      if (t.other !== OFFICIAL && !this.db.friends.includes(t.other) && !groupMate) Object.assign(base, { can_send: false, readonly_reason: 'not_friend' });
    } else {
      const g = this.groupOf(t.group);
      if (!g) Object.assign(base, { title: '(없어진 모임)', emoji: '🎀', can_send: false, readonly_reason: 'left', group: null });
      else Object.assign(base, { title: g.name, emoji: g.emoji, other: null, group: { id: g.id, name: g.name, emoji: g.emoji, color: g.color, member_count: g.members.length } });
      if (g && !g.members.includes(ME)) Object.assign(base, { can_send: false, readonly_reason: 'left' });
    }
    return base;
  }
  async threads() {
    await this.wait();
    return Object.values(this.db.threads)
      .filter((t) => !(t.kind === 'pair' && this.blocked(t.other)))
      .filter((t) => t.kind === 'pair' || this.groupOf(t.group)?.members.includes(ME))
      .map((t) => this.threadView(t));
  }
  async openPair(uid) {
    await this.wait();
    const mate = uid === OFFICIAL || this.db.friends.includes(uid) || this.db.groups.some((g) => g.members.includes(uid) && g.members.includes(ME));
    if (!mate || this.blocked(uid) || !BOTS[uid]) return { error: 'unavailable' };
    if (uid === 'm-yuri') return { error: 'no_dm_app' }; // 📵 흉내
    let t = Object.values(this.db.threads).find((x) => x.kind === 'pair' && x.other === uid);
    if (!t) {
      t = { id: 't-' + uid, kind: 'pair', other: uid, members: [ME, uid], pinned: false, hidden: false, reads: { [ME]: 0, [uid]: 0 }, msgs: [] };
      this.db.threads[t.id] = t;
    }
    t.hidden = false;
    this.save();
    return { thread_id: t.id };
  }
  async setFlags(id, { pinned, hidden }) {
    const t = this.db.threads[id];
    if (!t) return { error: 'not_member' };
    if (pinned != null) t.pinned = pinned;
    if (hidden != null) t.hidden = hidden;
    this.save();
    this.emit('change');
    return { ok: true };
  }
  async markRead(id, seq) {
    const t = this.db.threads[id];
    if (t && seq > (t.reads[ME] || 0)) {
      t.reads[ME] = seq;
      this.save();
      this.emit('change');
    }
    return { ok: true };
  }
  async settings() {
    await this.wait(60);
    return { ...this.db.settings };
  }
  async setSettings(p) {
    const s = this.db.settings;
    for (const k of ['dm_policy', 'read_receipts', 'typing']) if (k in p) s[k] = p[k];
    if (p.photo_notice_seen) s.photo_notice_at = Date.now();
    this.save();
    return { ...s };
  }
  // 공식 운영자 '갸루' (schema-21): 모두의 친구 목록 맨 앞 (친구 관계 아님) · 숨길 수 있음
  officialRow() {
    return this.db.officialHidden ? [] : [{ uid: OFFICIAL, nick: BOTS[OFFICIAL].nick, emoji: '🎀', official: true, online: true }];
  }
  async friends() {
    return [...this.officialRow(), ...this.db.friends.filter((u) => !this.blocked(u)).map((uid) => ({ uid, nick: BOTS[uid].nick, emoji: BOTS[uid].emoji }))];
  }
  async officialAccount() {
    return { uid: OFFICIAL, nick: BOTS[OFFICIAL].nick };
  }
  // 📵 판 흉내: 유리 = 토스 앱 (schema-28)
  setPlatform() {}
  async platformsOf(uids) {
    return Object.fromEntries((uids || []).map((u) => [u, u === 'm-yuri' ? 'toss' : 'web']));
  }
  async officialShow() {
    this.db.officialHidden = false;
    this.save();
    this.emit('change');
    return { ok: true };
  }
  async blocks() {
    return [...this.db.blocks];
  }
  // 👭 친구 신청 흉내 (서버판은 friends.js 가 함)
  get freq() {
    return (this.db.freq ||= { incoming: [{ uid: 'm-sora', message: '같이 방 꾸미자!' }], outgoing: [] });
  }
  friendData() {
    const pres = (u) => ['m-mimi', 'm-hana'].includes(u);
    return {
      list: [...this.officialRow(), ...this.db.friends.filter((u) => !this.blocked(u)).map((uid) => ({ uid, nick: BOTS[uid].nick, emoji: BOTS[uid].emoji, online: pres(uid) }))],
      incoming: this.freq.incoming.map((r) => ({ ...r, nick: BOTS[r.uid]?.nick || '?' })),
      outgoing: this.freq.outgoing.map((r) => ({ ...r, nick: BOTS[r.uid]?.nick || '?' })),
    };
  }
  async friendAct(kind, x) {
    await this.wait();
    const f = this.freq;
    let t = '';
    if (kind === 'accept' || kind === 'reject') {
      f.incoming = f.incoming.filter((r) => r.uid !== x.uid);
      if (kind === 'accept' && !this.db.friends.includes(x.uid)) this.db.friends.push(x.uid);
      t = kind === 'accept' ? `💗 ${x.nick} 님과 이제 친구예요!` : '거절했어요';
    } else if (kind === 'cancel') {
      f.outgoing = f.outgoing.filter((r) => r.uid !== x.uid);
      t = '신청을 취소했어요';
    } else if (kind === 'remove' && x.uid === OFFICIAL) {
      this.db.officialHidden = true;
      t = '🙈 공식 갸루를 목록에서 숨겼어요';
    } else if (kind === 'remove') {
      this.db.friends = this.db.friends.filter((u) => u !== x.uid);
      t = '친구를 삭제했어요';
    } else if (kind === 'find') {
      const uid = Object.keys(BOTS).find((u) => BOTS[u].nick === x);
      if (!uid) t = '그런 닉네임이 없어요';
      else if (this.db.friends.includes(uid)) t = '이미 친구예요 💗';
      else if (f.outgoing.some((r) => r.uid === uid)) t = '이미 신청했어요';
      else if (f.incoming.some((r) => r.uid === uid)) {
        f.incoming = f.incoming.filter((r) => r.uid !== uid);
        this.db.friends.push(uid);
        t = '💗 이제 친구예요!';
      } else {
        f.outgoing.push({ uid });
        t = '👋 친구 신청을 보냈어요';
      }
    }
    this.save();
    this.emit('change');
    return t;
  }
  async block(uid) {
    if (!this.db.blocks.includes(uid)) this.db.blocks.push(uid);
    this.save();
    this.emit('change');
    return null;
  }
  async unblock(uid) {
    this.db.blocks = this.db.blocks.filter((u) => u !== uid);
    this.save();
    this.emit('change');
    return null;
  }
  async report(tid, seq, reason) {
    await this.wait();
    const t = this.db.threads[tid];
    const m = t?.msgs.find((x) => x.seq === seq);
    console.info('[DM mock] 신고', { tid, seq, reason, from: m?.from, context: t?.msgs.filter((x) => Math.abs(x.seq - seq) <= 20).length });
    return { ok: true, protected: false };
  }

  // ── 사진 ──
  async uploadPhoto(tid, kind, blob) {
    await this.wait(300);
    const d = this.db.photosToday;
    if (d.day !== new Date().toDateString()) Object.assign(d, { day: new Date().toDateString(), n: 0 });
    if (d.n >= DAILY_PHOTOS) return { error: 'daily_photo_limit' };
    if (blob.size > 400 * 1024) return { error: 'too_big' };
    d.n++;
    this.save();
    const key = `dm/${tid}/${Date.now().toString(36)}.jpg`;
    this.photoUrls.set(key, URL.createObjectURL(blob));
    return { key };
  }
  photoUrl(p) {
    if (!p) return null;
    if (p.mock?.startsWith('shot:')) return shotPhotos.get(p.mock) || fakeRoomShot('me');
    if (p.mock) return fakeRoomShot(p.mock.split(':')[1]);
    return this.photoUrls.get(p.key) || null;
  }

  // ── 대화방 연결 (방 서버 dm:<id> 흉내) ──
  connect(tid, onEvent) {
    const t = this.db.threads[tid];
    const conn = {
      send: (o) => setTimeout(() => this.handle(tid, o, onEvent), 40),
      close: () => this.conns.get(tid) === onEvent && this.conns.delete(tid),
    };
    this.conns.set(tid, onEvent);
    if (!t) setTimeout(() => onEvent({ type: 'send-fail', reason: 'not_member' }), 0);
    return conn;
  }
  view(m) {
    const out = { ...m, nick: nickOf(m.from, this.myNick) };
    if (m.photo) out.photo = { ...m.photo, url: this.photoUrl(m.photo), expired: !this.photoUrl(m.photo) };
    const counts = {};
    let mine = null;
    for (const [e, us] of Object.entries(m.reactions || {})) {
      if (us.length) counts[e] = us.length;
      if (us.includes(ME)) mine = e;
    }
    out.reactions = counts;
    out.mine_reaction = mine;
    return out;
  }
  readsOf(t) {
    if (!this.db.settings.read_receipts) return null;
    return Object.entries(t.reads)
      .filter(([u]) => u !== ME && BOTS[u]?.receipts && !this.blocked(u))
      .map(([, s]) => s);
  }
  handle(tid, o, ev) {
    const t = this.db.threads[tid];
    if (!t) return;
    if (o.type === 'hello' || o.type === 'history') {
      const live = t.msgs.filter((m) => !m.unsent);
      const before = o.type === 'history' ? o.before : Infinity;
      const older = live.filter((m) => m.seq < before);
      const page = older.slice(-50);
      return ev({ type: 'history', msgs: page.map((m) => this.view(m)), more: older.length > page.length, reads: this.readsOf(t), me_read: t.reads[ME] || 0, older: o.type === 'history' });
    }
    if (o.type === 'send') {
      const v = this.threadView(t);
      if (!v.can_send) return ev({ type: 'send-fail', cid: o.cid, reason: 'readonly' });
      const now = Date.now();
      let erikaText = null; // 🎀 공식 방: 서버처럼 가려서 받음
      if (o.kind === 'text' && t.kind === 'pair' && t.other === OFFICIAL && checkText(o.text) && !['too_long', 'empty'].includes(checkText(o.text))) {
        const c = classify(o.text);
        erikaText = c.type === 'bad' ? '🙊 (나쁜 말이 있어서 가렸어요)' : c.text;
      }
      if (o.kind === 'text' && !erikaText) {
        const bad = checkText(o.text);
        if (bad) return ev({ type: 'send-fail', cid: o.cid, reason: bad });
        const prev = [...t.msgs].reverse().find((m) => m.from === ME);
        if (prev && now - prev.at < 1000) return ev({ type: 'send-fail', cid: o.cid, reason: 'fast' });
        if (prev?.kind === 'text' && prev.text === o.text.trim() && now - prev.at < 30000) return ev({ type: 'send-fail', cid: o.cid, reason: 'repeat' });
      }
      const seq = (t.msgs.at(-1)?.seq || 0) + 1;
      const m = { seq, from: ME, at: now, kind: o.kind, reactions: {} };
      if (o.kind === 'text') m.text = erikaText || o.text.trim();
      if (erikaText) m.raw = o.text.trim(); // 가짜 대화에서 에리카가 원문으로 판단 (서버도 원문으로 판단 후 가린 글만 저장)
      if (o.kind === 'sticker') m.sticker = o.sticker;
      if (o.photo) m.photo = { key: o.photo.key, w: o.photo.w, h: o.photo.h };
      if (o.kind === 'roomshot') m.room = { owner: o.room?.owner || ME, nick: this.myNick, can_visit: true };
      t.msgs.push(m);
      t.reads[ME] = seq;
      for (const u of t.members) if (u !== ME && t.kind === 'pair') t.hidden = false;
      this.save();
      ev({ type: 'msg', msg: { ...this.view(m), cid: o.cid } });
      this.emit('change');
      this.botReact(tid);
      return;
    }
    if (o.type === 'react') {
      const m = t.msgs.find((x) => x.seq === o.seq);
      if (!m) return;
      for (const us of Object.values(m.reactions)) {
        const i = us.indexOf(ME);
        if (i >= 0) us.splice(i, 1);
      }
      if (o.emoji) (m.reactions[o.emoji] ||= []).push(ME);
      this.save();
      const v = this.view(m);
      return ev({ type: 'react', seq: m.seq, reactions: v.reactions, mine: v.mine_reaction });
    }
    if (o.type === 'unsend') {
      const m = t.msgs.find((x) => x.seq === o.seq && x.from === ME);
      if (!m) return;
      m.unsent = true; // 서버에선 7일 숨김 보관 후 삭제
      this.save();
      this.emit('change');
      return ev({ type: 'unsent', seq: m.seq });
    }
    if (o.type === 'read') {
      if (o.seq > (t.reads[ME] || 0)) t.reads[ME] = o.seq;
      this.save();
      this.emit('change');
    }
  }
  // 가짜 상대: 읽고 → 입력 중 → 답장
  botReact(tid) {
    const t = this.db.threads[tid];
    const bots = t.members.filter((u) => u !== ME && BOTS[u] && !this.blocked(u));
    if (!bots.length) return;
    const who = t.kind === 'pair' ? bots[0] : bots[Math.floor(Math.random() * bots.length)];
    const last = t.msgs.at(-1).seq;
    setTimeout(() => {
      for (const b of t.kind === 'pair' ? bots : bots.slice(0, 2)) t.reads[b] = last;
      this.save();
      this.conns.get(tid)?.({ type: 'reads', reads: this.readsOf(t) });
    }, 900);
    if (t.kind === 'group' && Math.random() < 0.4) return;
    if (who === OFFICIAL) return this.erikaMock(tid);
    setTimeout(() => this.db.settings.typing && this.conns.get(tid)?.({ type: 'typing', nick: BOTS[who].nick, on: true }), 1400);
    setTimeout(() => this.botSay(tid, who), 3200);
  }
  // 🎀 가짜 공식 계정: 서버와 같은 분류(server/src/official.js)로 ⚡ 자동 안내. 서버는 1~3분, 여기는 5초 (개발용)
  erikaMock(tid) {
    const t = this.db.threads[tid];
    const last = t.msgs.at(-1);
    if (last?.kind !== 'text') return;
    const c0 = classify(last.raw || last.text);
    const d = decide(c0, (this.db.erikaSt ||= {}), Date.now());
    if (d.reply && IOS_APP) d.reply = noRuby(d.reply, c0.faq); // 📱 서버와 같게
    delete last.raw;
    this.save();
    if (!d.reply) return this.save();
    setTimeout(() => this.db.settings.typing && this.conns.get(tid)?.({ type: 'typing', nick: ERIKA, on: true, official: true }), 1500);
    setTimeout(() => {
      this.conns.get(tid)?.({ type: 'typing', nick: ERIKA, on: false, official: true });
      this.botSay(tid, OFFICIAL, d.reply, true);
    }, 5000);
  }
  botSay(tid, who, text, auto = false) {
    const t = this.db.threads[tid];
    if (!t || this.blocked(who) || !t.members.includes(who)) return;
    const lines = BOTS[who].lines;
    const seq = (t.msgs.at(-1)?.seq || 0) + 1;
    const m = { seq, from: who, at: Date.now(), kind: 'text', text: text || lines[Math.floor(Math.random() * lines.length)], reactions: {}, ...(auto ? { auto: true } : {}) };
    t.msgs.push(m);
    t.reads[who] = seq;
    t.hidden = false;
    this.save();
    const ev = this.conns.get(tid);
    if (ev) {
      ev({ type: 'typing', nick: BOTS[who].nick, on: false });
      ev({ type: 'msg', msg: this.view(m) });
    } else this.emit('notify', { thread_id: tid, seq, from_nick: BOTS[who].nick, kind: 'text', preview: m.text.slice(0, 30) });
    this.emit('change');
  }

  // ── 👭 모임 ──
  async groupsMine() {
    await this.wait();
    return this.db.groups
      .filter((g) => g.members.includes(ME))
      .map((g) => ({ id: g.id, name: g.name, emoji: g.emoji, color: g.color, role: g.owner === ME ? 'owner' : 'member', member_count: g.members.length, thread_id: g.thread, pending_requests: g.owner === ME ? (g.requests || (g.members.includes('m-yuri') ? [] : [1])).length : 0 }));
  }
  async groupCreate(name, emoji, color) {
    await this.wait();
    const bad = checkText(name);
    if (bad) return { error: bad };
    if (this.db.groups.filter((g) => g.members.includes(ME)).length >= 10) return { error: 'too_many_groups' };
    const id = 'g-' + this.db.nextGroup++;
    const tid = 't-' + id;
    this.db.groups.push({ id, name: name.trim().slice(0, 12), emoji, color, owner: ME, members: [ME], thread: tid });
    this.db.threads[tid] = { id: tid, kind: 'group', group: id, members: [ME], pinned: false, hidden: false, reads: { [ME]: 1 }, msgs: [{ seq: 1, from: ME, at: Date.now(), kind: 'system', text: `${this.myNick} 님이 모임을 만들었어요`, reactions: {} }] };
    this.save();
    this.emit('change');
    return { id, thread_id: tid };
  }
  async groupMembers(gid) {
    await this.wait();
    const g = this.groupOf(gid);
    if (!g || !g.members.includes(ME)) return { error: 'not_member' };
    return g.members.map((uid) => ({ uid, nick: nickOf(uid, this.myNick), emoji: uid === ME ? '🙂' : BOTS[uid]?.emoji, role: uid === g.owner ? 'owner' : 'member', is_friend: this.db.friends.includes(uid), me: uid === ME }));
  }
  sys(g, text) {
    const t = this.db.threads[g.thread];
    if (!t) return;
    t.msgs.push({ seq: (t.msgs.at(-1)?.seq || 0) + 1, from: ME, at: Date.now(), kind: 'system', text, reactions: {} });
    t.members = [...g.members];
    for (const u of g.members) t.reads[u] ??= 0;
  }
  async groupInvite(gid, uids) {
    await this.wait();
    const g = this.groupOf(gid);
    if (!g) return { error: 'not_member' };
    let sent = 0;
    const skipped = [];
    for (const u of uids) {
      if (g.members.length >= GROUP_MAX) { skipped.push('group_full'); continue; }
      if (!this.db.friends.includes(u) || g.members.includes(u)) { skipped.push('unavailable'); continue; }
      if (u === 'm-yuri') { skipped.push('no_dm_app'); continue; } // 📵 흉내
      // 가짜: 초대받은 친구는 2초 뒤 바로 수락
      sent++;
      setTimeout(() => {
        if (g.members.includes(u) || g.members.length >= GROUP_MAX) return;
        g.members.push(u);
        this.sys(g, `${BOTS[u].nick} 님이 모임에 들어왔어요`);
        this.save();
        this.emit('change');
      }, 2000);
    }
    return { sent, skipped };
  }
  async groupInvitesMine() {
    await this.wait();
    return this.db.invites.map((i) => ({ id: i.id, group: i.group, from_nick: BOTS[i.from]?.nick || '?', at: i.at }));
  }
  async groupInviteRespond(id, accept) {
    await this.wait();
    const i = this.db.invites.find((x) => x.id === id);
    if (!i) return { error: 'server' };
    this.db.invites = this.db.invites.filter((x) => x !== i);
    if (accept) {
      const gid = i.group.id, tid = 't-' + gid;
      const g = { id: gid, name: i.group.name, emoji: i.group.emoji, color: i.group.color, owner: i.from, members: [i.from, 'm-sora', 'm-chae', ME], thread: tid };
      this.db.groups.push(g);
      this.db.threads[tid] = { id: tid, kind: 'group', group: gid, members: [...g.members], pinned: false, hidden: false, reads: { [ME]: 0 }, msgs: [] };
      this.sys(g, `${this.myNick} 님이 모임에 들어왔어요`);
    }
    this.save();
    this.emit('change');
    return { ok: true, group_id: i.group.id };
  }
  async groupLeave(gid) {
    await this.wait();
    const g = this.groupOf(gid);
    if (!g) return { error: 'not_member' };
    g.members = g.members.filter((u) => u !== ME);
    if (g.owner === ME) g.owner = g.members[0];
    if (!g.members.length) this.db.groups = this.db.groups.filter((x) => x !== g);
    // 알림 없음 (기획 11번) — 단체방에 안내도 안 남김
    const t = this.db.threads[g.thread];
    if (t) t.members = [...g.members];
    this.save();
    this.emit('change');
    return { ok: true };
  }
  async groupKick(gid, uid) {
    const g = this.groupOf(gid);
    if (!g || g.owner !== ME) return { error: 'not_member' };
    g.members = g.members.filter((u) => u !== uid);
    const t = this.db.threads[g.thread];
    if (t) t.members = [...g.members];
    this.save();
    this.emit('change');
    return { ok: true };
  }
  async groupUpdate(gid, p) {
    const g = this.groupOf(gid);
    if (!g || g.owner !== ME) return { error: 'not_member' };
    if (p.name) {
      const bad = checkText(p.name);
      if (bad) return { error: bad };
      g.name = p.name.trim().slice(0, 12);
    }
    if (p.emoji) g.emoji = p.emoji;
    if (p.color) g.color = p.color;
    this.save();
    this.emit('change');
    return { ok: true };
  }
  async groupTransfer(gid, uid) {
    const g = this.groupOf(gid);
    if (!g || g.owner !== ME || !g.members.includes(uid)) return { error: 'not_member' };
    g.owner = uid;
    this.save();
    this.emit('change');
    return { ok: true };
  }
  // 초대 링크 흉내: 아무 8글자 코드 → '주말카페단' 미리보기 · 내 모임엔 요청 1개(유리)
  async groupLinkPreview(code) {
    await this.wait();
    return code === 'EXPIRED0' ? { error: 'not_found' } : { name: '주말카페단', emoji: '☕', member_count: 3 };
  }
  async groupJoinRequest() {
    await this.wait();
    return { ok: 'requested' };
  }
  async groupRequests(gid) {
    const g = this.groupOf(gid);
    if (!g || g.owner !== ME) return { error: 'not_owner' };
    return (g.requests ||= g.members.includes('m-yuri') ? [] : [{ uid: 'm-yuri', at: Date.now() - 3600e3 }]).map((r) => ({ ...r, nick: BOTS[r.uid].nick }));
  }
  async groupRequestRespond(gid, uid, accept) {
    const g = this.groupOf(gid);
    if (!g || g.owner !== ME) return { error: 'not_owner' };
    g.requests = (g.requests || []).filter((r) => r.uid !== uid);
    if (accept) {
      if (g.members.length >= GROUP_MAX) return { error: 'group_full' };
      g.members.push(uid);
      this.sys(g, `${BOTS[uid].nick} 님이 모임에 들어왔어요`);
    }
    this.save();
    this.emit('change');
    return { ok: true };
  }
  async groupDelete(gid) {
    const g = this.groupOf(gid);
    if (!g || g.owner !== ME) return { error: 'not_owner' };
    this.db.groups = this.db.groups.filter((x) => x !== g);
    this.save();
    this.emit('change');
    return { ok: true };
  }
  // 💌 친구 초대 링크 흉내: 내 코드 MOCKME01 · 아무 코드나 '소라'의 링크 (MOCKME01 = 내 링크, EXPIRED0 = 없음)
  async friendInviteCode(renew) {
    await this.wait();
    if (renew || !this.db.myInvite) this.db.myInvite = 'M' + Math.random().toString(36).slice(2, 9).toUpperCase();
    this.save();
    return { code: this.db.myInvite, nick: this.myNick };
  }
  async friendInvitePreview(code) {
    await this.wait();
    if (code === 'EXPIRED0') return { error: 'not_found' };
    if (code === this.db.myInvite) return { nick: this.myNick, me: true, already: false };
    return { nick: '소라', me: false, already: this.db.friends.includes('m-sora') };
  }
  async friendInviteAccept(code) {
    await this.wait();
    if (code === 'EXPIRED0') return { result: 'not_found' };
    if (code === this.db.myInvite) return { result: 'self' };
    if (this.db.friends.includes('m-sora')) return { result: 'already_friends', uid: 'm-sora', nick: '소라' };
    this.db.friends.push('m-sora');
    this.freq.incoming = this.freq.incoming.filter((r) => r.uid !== 'm-sora');
    this.save();
    this.emit('change');
    return { result: 'now_friends', uid: 'm-sora', nick: '소라' };
  }
  async groupLinkCreate(gid) {
    await this.wait();
    const code = Math.random().toString(36).slice(2, 10).toUpperCase();
    return { code, url: `${location.origin}/?group=${code}`, expires_at: Date.now() + 7 * 86400e3, gid };
  }
}

// ───────────────────────────── 진짜 서버 ─────────────────────────────
// 함수 이름·모양: docs/dev2-api-request.md + 관리자팀 차이점(docs/server-api.md 'DM · 모임', schema-15·16):
//  · 사진: dm_photo_upload → { path } → Supabase Storage 'dm' 에 직접 올림, 볼 때 서명 주소(1시간, 멤버만)
//  · 신고: 방 서버 WS { type:'report', seq, reason, detail } → { type:'report-ok', seq, ok }
//  · dm_set_settings({ p: {...} }) · 접속 주소에 &invite=
// 서버 함수가 아직 없으면 'not_ready'
export class ServerDmApi extends Emitter {
  constructor(game) {
    super();
    this.game = game;
    this.kind = 'server';
    this.reportOverWs = true;
  }
  photoUrl(p) {
    if (!p || p.expired) return null;
    return p.url || (p.path && cachedSignedUrl('dm', p.path)) || null;
  }
  // 받은 메시지의 사진 path → 서명 주소(photoUpload.js). 새로 받은 게 있으면 true (화면이 다시 그림)
  async resolvePhotos(msgs) {
    const need = msgs.filter((m) => m.photo?.path && !m.photo.expired && !this.photoUrl(m.photo)).map((m) => m.photo.path);
    if (!need.length) return false;
    return (await signedUrls('dm', need)).size > 0;
  }
  get me() {
    return this.game.myUid;
  }
  // Supabase 함수 부르기 — 12/5 f78b6e5 사진 정리 때 같이 지워졌던 것 되살림(관리자팀 12/7): 이게 없으면 서버 DM·모임이 전부 멈춤
  async call(fn, body) {
    const s = await getSession();
    if (!s) return { error: 'offline' };
    try {
      const r = await rpc(s, fn, body);
      return r ?? { ok: true };
    } catch (e) {
      const m = String(e.message || '');
      if (/Could not find the function|does not exist|PGRST202/i.test(m)) return { error: 'not_ready' };
      return { error: m in ERR_TEXT ? m : 'server' };
    }
  }
  attachNet(net) {
    if (!net?.on || net === this.net) return;
    this.net = net;
    net.on('dm-notify', (m) => {
      this.emit('notify', m);
      this.emit('change');
    });
  }
  threads() { return this.call('dm_threads'); }
  openPair(uid) { return this.call('dm_open_pair', { target: uid }); }
  async setFlags(id, { pinned = null, hidden = null }) {
    const r = await this.call('dm_set_flags', { thread_id: id, pinned, hidden });
    this.emit('change');
    return r;
  }
  markRead(id, seq) { return this.call('dm_mark_read', { thread_id: id, seq }); }
  settings() { return this.call('dm_settings'); }
  setSettings(p) { return this.call('dm_set_settings', { p }); }
  async friends() {
    return (this.game.friends?.list || []).map((f) => ({ uid: f.uid, nick: f.nickname, emoji: f.official ? '🎀' : null, official: !!f.official }));
  }
  // 공식 운영자 '갸루' (schema-21) — 한 번 받으면 기억
  async officialAccount() {
    if (this._official) return this._official;
    const r = await this.call('official_account');
    if (r?.uid) this._official = r;
    return r?.uid ? r : null;
  }
  // 📵 내 판 남기기 · 친구·모임 사람들의 판 (schema-28). 서버에 아직 없으면 조용히 넘어감 → 다 web 으로 봄
  setPlatform(p) {
    return this.call('set_platform', { p });
  }
  async platformsOf(uids) {
    this._plat ||= new Map(); // uid → { p, at }
    const now = Date.now();
    const need = [...new Set(uids || [])].filter((u) => !(this._plat.get(u)?.at > now - 300000));
    if (need.length) {
      const r = await this.call('platforms_of', { uids: need.slice(0, 200) });
      for (const u of need) this._plat.set(u, { p: (r && !r.error && r[u]) || 'web', at: now });
    }
    return Object.fromEntries((uids || []).map((u) => [u, this._plat.get(u)?.p || 'web']));
  }
  async officialShow() {
    const r = await this.call('official_show');
    await this.game.friends?.load?.();
    this.emit('change');
    return r;
  }
  async blocks() {
    const s = await getSession();
    return s ? (await myBlocks(s)).map((b) => b.blocked) : [];
  }
  async block(uid) {
    const s = await getSession();
    const e = s ? await blockUser(s, uid) : 'offline';
    this.emit('change');
    return e;
  }
  // 신고는 방 서버로 (dm.js 가 연결로 보냄). 혹시 연결 없이 부르면 실패
  report() {
    return { error: 'server' };
  }
  async uploadPhoto(tid, kind, blob) {
    const mime = blob.type || 'image/jpeg';
    const r = await this.call('dm_photo_upload', { thread_id: tid, kind, bytes: blob.size, mime });
    if (r.error) return r;
    const e = await storageUpload(r.bucket || 'dm', r.path, blob);
    return e ? { error: e } : { key: r.key || r.path, path: r.path };
  }
  connect(tid, onEvent) {
    let ws = null, closed = false, tries = 0, opened = false;
    const queue = [];
    const open = async () => {
      const s = await getSession();
      if (!s || closed) return onEvent({ type: 'send-fail', reason: 'offline' });
      ws = new WebSocket(`${PLAZA_SERVER.replace(/^http/, 'ws')}/dm/${encodeURIComponent(tid)}?token=${encodeURIComponent(s.access_token)}&invite=${encodeURIComponent(localStorage.getItem('garu-invite') || import.meta.env.VITE_INVITE_CODE || '')}`);
      ws.onopen = () => {
        if (opened) ws.send(JSON.stringify({ type: 'hello', since: 0 })); // 다시 연결: 놓친 메시지 (화면이 seq 로 겹침 정리)
        opened = true;
        tries = 0;
        while (queue.length) ws.send(JSON.stringify(queue.shift()));
      };
      ws.onmessage = (e) => {
        try {
          onEvent(JSON.parse(e.data));
        } catch {}
      };
      ws.onclose = (e) => {
        if (closed) return;
        if (e.code === 4404 || tries > 4) return onEvent({ type: 'send-fail', reason: tries > 4 ? 'server' : 'not_ready' });
        tries++;
        setTimeout(open, 1000 * tries);
      };
    };
    open();
    return {
      send: (o) => {
        if (IOS_APP && o?.type === 'send') o = { ...o, ios: true }; // 서버 dm.js → official.js noRuby
        return ws?.readyState === 1 ? ws.send(JSON.stringify(o)) : queue.push(o);
      },
      close: () => {
        closed = true;
        ws?.close();
      },
    };
  }
  groupsMine() { return this.call('groups_mine'); }
  groupCreate(name, emoji, color) { return this.call('group_create', { name, emoji, color }); }
  async groupMembers(gid) {
    const r = await this.call('group_members', { group_id: gid });
    return Array.isArray(r) ? r.map((m) => ({ ...m, me: m.uid === this.me })) : r;
  }
  groupInvite(gid, uids) { return this.call('group_invite', { group_id: gid, uids }); }
  groupInvitesMine() { return this.call('group_invites_mine'); }
  groupInviteRespond(id, accept) { return this.call('group_invite_respond', { invite_id: id, accept }); }
  groupLeave(gid) { return this.call('group_leave', { group_id: gid }); }
  groupKick(gid, uid) { return this.call('group_kick', { group_id: gid, uid }); }
  groupUpdate(gid, p) { return this.call('group_update', { group_id: gid, ...p }); }
  groupTransfer(gid, uid) { return this.call('group_transfer', { group_id: gid, uid }); }
  groupLinkCreate(gid) { return this.call('group_link_create', { group_id: gid }); }
  groupLinkPreview(code) { return this.call('group_link_preview', { code }); }
  groupJoinRequest(code) { return this.call('group_join_request', { code }); }
  groupRequests(gid) { return this.call('group_requests', { group_id: gid }); }
  groupRequestRespond(gid, uid, accept) { return this.call('group_request_respond', { group_id: gid, uid, accept }); }
  groupDelete(gid) { return this.call('group_delete', { group_id: gid }); }
  // 🎀 운영자(공식 계정) 💌 문의함·FAQ (schema-40) — 서버에 없으면 not_ready
  officialInbox(status = 'open') { return this.call('admin_official_inbox', { status_filter: status, lim: 100 }); }
  officialCounts() { return this.call('admin_official_counts'); }
  officialClose(id, st = 'closed') { return this.call('admin_official_close', { inbox_id: id, st }); }
  faqList() { return this.call('admin_faq_list'); }
  faqSave(p) { return this.call('admin_faq_save', { p }); }
  // 답장은 Worker 가 공식 계정 이름으로 대화방에 넣음 (/admin/official-reply)
  async officialReply(threadId, text, inboxId = null) {
    const s = await getSession();
    if (!s) return { error: 'offline' };
    try {
      const r = await fetch(`${PLAZA_SERVER}/admin/official-reply`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${s.access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ thread_id: threadId, text, inbox_id: inboxId }),
      });
      if (r.status === 404) return { error: 'not_ready' };
      return await r.json().catch(() => ({ error: 'server' }));
    } catch {
      return { error: 'server' };
    }
  }
  // 💌 친구 초대 링크 (schema-20)
  friendInviteCode(renew = false) { return this.call('friend_invite_code', { renew }); }
  friendInvitePreview(code) { return this.call('friend_invite_preview', { code }); }
  friendInviteAccept(code) { return this.call('friend_invite_accept', { code }); }
}
