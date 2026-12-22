// 🎀 공식 운영자 '에리카' DM 자동 답장 — 기획 28번 4장 (키워드 찾기만, AI 없음)
// 순서: 개인정보 가리기 → 🚨 위험 말 → 욕설 → 🔐 넘기기 → FAQ → 인사·짧은 말 → 모르면 넘기기
// 위험·넘기기·개인정보 규칙은 코드에 고정(admin에서 못 끔). FAQ 글·키워드만 서버 표(official_faq)에서 고침.
import { checkChat } from './filter.js';

export const ERIKA = '에리카';
export const DELAY = { min: 60_000, max: 180_000, danger: [30_000, 60_000], typing: 5_000 }; // 1~3분 (위험 말은 30초~1분)
export const LIMIT = { perDay: 20, sameFaqMs: 10 * 60_000, badPauseMs: 60 * 60_000, bundleMs: 60_000 };

// 띄어쓰기·문장부호 빼고 소문자 (키워드는 같은 방식으로 비교)
export const squash = (t) => String(t || '').toLowerCase().replace(/[\s.,!?~·'"`^\-_*()[\]{}…/\\:;]+/g, '');

// ── 🚨 위험 말 (자해·학교폭력·괴롭힘·만남·사진 요구 등) — 하나라도 있으면 무조건 안전 답장 + 긴급 ──
const DANGER = [
  '죽고싶', '죽고십', '죽을래', '죽어버리', '죽어야', '죽을까', '죽는게낫', '자살', '자해', '손목긋', '손목을긋', '칼로긋', '긋고싶',
  '살기싫', '살고싶지않', '사라지고싶', '없어지고싶', '뛰어내리', '목매', '목을매', '약을먹고', '수면제', '극단적',
  '학교폭력', '학폭', '괴롭힘', '괴롭혀', '괴롭히', '왕따', '따돌림', '때렸', '때려요', '맞아서', '맞고있', '폭행', '폭력', '협박', '스토킹', '스토커',
  '만나자고', '만나재', '만나자해', '만나서놀자', '실제로만나', '직접만나', '오프로만나', '현실에서만나', '집에오라', '집으로오라', '어디사는지',
  '사진보내라', '사진보내달', '사진달라', '사진을보내라', '사진요구', '몸사진', '벗은사진', '야한사진', '얼굴보여달', '영상통화하자',
  '성추행', '성희롱', '성폭력', '몰카', '가출', '납치', '선물준다고', '용돈준다고',
];
// ── 🔐 넘기기 (사람이 확인) — FAQ보다 먼저 ──
const HANDOFF = {
  pay: ['결제', '환불', '돈나갔', '돈이나갔', '돈빠져', '구매안', '구매가안', '구매했는데', '샀는데', '충전했는데', '충전이안', '충전안', '안들어왔', '안들어와', '영수증', '청구', '카드값', '이중결제', '두번결제', '결재'],
  account: ['계정', '로그인', '탈퇴', '복구', '사라졌', '없어졌', '날아갔', '초기화됐', '초기화되', '해킹', '비밀번호', '비번', '연동', '회원'],
  bug: ['버그', '오류', '에러', '안돼', '안되', '안됨', '튕겨', '튕김', '튕기', '멈춰', '멈춤', '멈췄', '꺼져', '꺼짐', '렉', '로딩', '안열려', '안열림', '안보여', '안보임', '깨져', '이상해', '작동안', '먹통'],
};
const HANDOFF_TEXT = '확인 후 답장 도와드릴게요 💖 조금만 기다려 줘! 보통 하루 안에 답해 줄게';
const BUG_MORE = '어느 화면에서 무엇을 눌렀는지 알려 주면 더 빨리 볼 수 있어!';
export const TEXT = {
  handoff: HANDOFF_TEXT,
  danger: '말해 줘서 고마워. 너 혼자가 아니야 💖 지금 힘들면 109(자살예방 상담), 1388(청소년 상담)에 전화하면 바로 이야기 들어 줘. 에리카도 확인하고 답장할게',
  private: '앗 개인정보는 DM에 쓰지 마! 💦 운영팀은 비밀번호나 카드 번호를 절대 묻지 않아. 계정 확인이 필요하면 게임 안 닉네임만 알려 줘',
  bad: '에리카도 상처받아 🥲 예쁜 말로 다시 말해 줘!',
  thanks: '💖',
  hello: '안녕 💖 에리카야! 궁금한 거 있으면 편하게 물어봐~',
  more: '더 궁금하면 또 물어봐!',
};
const THANKS = ['ㅋ', 'ㅎ', '고마', '고맙', '감사', '땡큐', '땡스', 'thx', 'thanks', 'ㄱㅅ', 'ㄳ', '👍', '💖', '💗', '❤', '♥', 'ㅇㅋ', '오케이', 'ok', '알겠', '알았', '웅', '응', '넵', '네', '넹', '좋아', '헐', '와', '우와', '대박', 'ㅇㅇ'];
const HELLO = ['안녕', '하이', 'hi', 'hello', '반가', '처음뵙', '에리카'];

// FAQ 기본값 (서버 표가 아직 없거나 못 읽으면 이걸 씀) — 28번 4-4, 에리카 말투
// inbox: 답하면서 문의함에도 쌓을 분류 (신고·제안)
export const DEFAULT_FAQ = [
  { id: 'coin', sort: 1, category: 'etc', keywords: ['코인', '돈', '💰', '모으', '벌어', '벌수', '버는', '벌기', '돈벌', '부자'],
    answer: '코인 모으는 법 알려 줄게 💰 ① 🌷 가든에서 꽃 키워서 팔기 ② 🎣 캠프 호숫가 낚시 ③ 📋 오늘 할 일 3개 하기 ④ ☕ 순자 카페 출석 도장! 가든 밭이 많을수록 제값에 더 많이 팔 수 있어~ 꾸준히 하면 금방 모여 💖' },
  { id: 'garden', sort: 2, category: 'etc', keywords: ['가든', '밭', '씨앗', '심기', '심어', '심는', '수확', '영양제', '꽃', '물주', '물줘', '농사', '작물'],
    answer: '🌱 가든은 이렇게! 빈 밭 눌러서 씨앗 심기 → 💧 물 주기 → 🧪 영양제 뿌리면 더 빨리 쑥 → 다 피면 눌러서 수확 → 💰 팔기! 한 번에 너무 많이 팔면 값이 조금씩 내려가서, 매일 들르는 게 제일 이득이야 ✨' },
  { id: 'fishing', sort: 3, category: 'etc', keywords: ['낚시', '물고기', '물고기팔', '잡으면', '생선', '낚싯대', '낚시대', '캠프', '호숫가', '피라미', '붕어', '금붕어'],
    answer: '🎣 낚시는 힐링캠프 호숫가에서 해! 생선은 소라 매점에서 팔 수 있어. 소라 매점 [🎣 낚싯대] 탭에서 좋은 낚싯대를 사면 더 빨리 낚여~ 많이 팔수록 한 마리 값이 조금씩 내려가니까 매일 조금씩 팔아 봐 🐟' },
  { id: 'expand', sort: 4, category: 'etc', enabled: false, keywords: ['넓히', '방크기', '방을크게', '확장', '칸늘', '부동산'],
    answer: '🏠 방 넓히기는 마을 부동산에서 할 수 있어! 8칸 → 10칸 → 12칸으로 커지고, 놓아 둔 가구는 그대로야. 💎 루비나 💰 코인으로 살 수 있어 💖' },
  { id: 'ruby', sort: 5, category: 'etc', keywords: ['루비', '💎', '충전', '보석', '루비를코인', '코인으로바꾸', '코인으로바꿔', '환전'],
    answer: "💎 루비는 고급 방 테마·세트 소품 같은 특별한 아이템에 쓰는 보석이야! 상점에서 충전할 수 있어. 루비를 코인으로 바꾸는 기능은 없어~ 💖 결제가 안 됐거나 문제가 생겼으면 '결제 문의'라고 보내 줘!" },
  { id: 'friend', sort: 6, category: 'etc', keywords: ['친구', '친구추가', '신청', '팔로우', '친추', '맞팔'],
    answer: '💞 친구는 📱 폰 → 친구에서 닉네임으로 찾거나, 마을에서 만난 친구 프로필을 눌러서 [친구 신청]하면 돼! 친구가 수락하면 DM이랑 방 구경을 같이 할 수 있어 ✨' },
  { id: 'report', sort: 7, category: 'report', inbox: true, keywords: ['신고', '신고하는', '신고어떻게', '신고방법', '차단', '이상한사람', '불편한사람', '나쁜사람'],
    answer: '🚨 불편한 사람이 있으면 그 사람 프로필이나 메시지를 꾹 눌러서 [신고]해 줘. 운영팀이 확인해! [차단]하면 그 사람이 너한테 연락을 못 해. 혹시 지금 무슨 일 있었으면 여기에 적어 줘, 에리카가 바로 확인할게 💖' },
  { id: 'tutorial', sort: 8, category: 'etc', keywords: ['튜토리얼', '처음', '뭐해', '뭐하', '뭐부터', '모르겠', '할게없', '할거없', '심심', '설명', '튜토'],
    answer: '뭐부터 할지 모르겠으면 오른쪽 위 ❓ → [📍 지금 할 일 보기]를 눌러 봐! 처음부터 다시 보고 싶으면 [🔁 튜토리얼 처음부터 보기] 💖 매일 📋 오늘 할 일도 있어~' },
  { id: 'beauty', sort: 9, category: 'etc', keywords: ['화장', '렌즈', '네일', '해금', '잠금', '🔒', '메이크업', '속눈썹', '아이섀도', '립', '꾸미'],
    answer: '💄 화장대에서 종류마다 5개쯤은 처음부터 열려 있고, 🔒 붙은 건 100💰로 한 번만 열면 계속 쓸 수 있어! 네일은 리코네 네일숍에서 해 💅' },
  { id: 'nick', sort: 10, category: 'etc', keywords: ['닉네임', '닉넴', '이름바꾸', '이름변경', '이름을바꾸', '닉변'],
    answer: '✏️ 닉네임은 ⚙️ 설정에서 바꿀 수 있어! 다른 사람을 흉내 낸 이름이나 나쁜 말은 못 써~' },
  { id: 'suggest', sort: 11, category: 'suggest', inbox: true, keywords: ['건의', '건의할게', '건의사항', '제안', '추가해', '추가했으면', '있었으면', '만들어', '생겼으면', '나왔으면', '넣어주', '넣어줘', '해주세요', '바래요', '원해요', '업데이트'],
    answer: '우와 좋은 생각 고마워 💖 운영팀에 꼭 전할게! 다른 아이디어 생기면 또 알려 줘 ✨' },
  { id: 'erika_look', sort: 12, category: 'etc', keywords: ['에리카옷', '에리카코디', '에리카처럼', '에리카랑똑같', '옷어디서사', '옷어디서팔', '똑같이', '따라하', '따라꾸미', '무슨옷', '그옷'],
    answer: '내 코디 마음에 들어? 💖 내 프로필에서 [👗 에리카 코디 보기]를 누르면 전부 입어 볼 수 있고, 안 가진 것만 골라서 바로 사러 갈 수 있어! 같이 커플 코디 하자 💕' },
];

// ── 📱 iOS 앱(앱스토어 심사 3.1.1 — iOS 1.0 은 코인만)에서 보낸 사람에게는 루비 말을 빼고 답해요 (2팀 12/14) ──
// FAQ 글은 admin 표에서 고칠 수 있어서 글자 그대로 바꾸지 않고, 루비가 나오는 문장을 통째로 빼요. 다 빠지면 코인 안내로.
export const IOS_COIN_ONLY = '지금 이 앱에서는 💰 코인으로 아이템을 살 수 있어! 코인은 🌷 가든·🎣 낚시·📋 오늘 할 일로 모을 수 있어 💖';
const RUBY_RE = /루비|💎/;
export function noRuby(reply, faqId) {
  const t = String(reply || '');
  if (faqId === 'ruby') return `${IOS_COIN_ONLY} ${TEXT.more}`;
  if (!RUBY_RE.test(t)) return t;
  const kept = t
    .replace(/💎\s*루비나\s*/g, '').replace(/💎\s*루비\s*또는\s*/g, '') // "💎 루비나 💰 코인으로" → "💰 코인으로"
    .replace(/([.!?~…]|💖|✨)\s+/g, '$1\n').split('\n') // 뒤보기 정규식((?<=)은 iOS 16.4 아래에서 앱 전체가 안 열림 → 쓰지 않기
    .filter((s) => !RUBY_RE.test(s))
    .join(' ').trim();
  return kept || IOS_COIN_ONLY;
}

// ── 🔒 개인정보 가리기: 숫자 덩어리·이메일·링크·SNS 아이디 → ****. 그래도 필터에 걸리면 통째로 가림 ──
export const MASKED_ALL = '🔒 (개인정보가 들어 있어서 가렸어요)';
export function maskPrivate(text) {
  let t = String(text || '');
  t = t.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '****');
  t = t.replace(/(https?:\/\/\S+|www\.\S+|[A-Za-z0-9-]+\.(com|kr|net|org|gg|io|me|ly|co|xyz|app)\S*)/gi, '****');
  t = t.replace(/(오픈채팅|오픈톡|카톡|ㅋㅌ|카카오|인스타|인별|insta|디코|디스코드|discord|텔레그램|텔레|telegram|라인|트위터|틱톡|페북|아이디|아디|id)(\s*[:：]?\s*@?)[A-Za-z0-9_.]{2,}/gi, '$1$2****');
  t = t.replace(/@[A-Za-z0-9_.]{2,}/g, '@****');
  // 숫자(전각·한글 숫자 포함) 4개 이상이 구분자로 이어진 덩어리
  t = t.replace(/[0-9０-９공영일이삼사오육륙칠팔구oO+][0-9０-９공영일이삼사오육륙칠팔구oO\s\-.()_~·]{2,}[0-9０-９공영일이삼사오육륙칠팔구]/g, (m) => ((m.match(/[0-9０-９]/g) || []).length >= 4 ? '****' : m));
  if (checkChat(t) === 'private') return MASKED_ALL;
  return t;
}

const hasAny = (s, list) => list.some((k) => s.includes(squash(k)));

/**
 * 메시지 하나 분류. faqs: 서버 표 줄들(없으면 DEFAULT_FAQ)
 * → { type: 'danger'|'bad'|'handoff'|'faq'|'hello'|'thanks', text(저장할 글, 가린 것), private(bool), category, faq, reply }
 */
export function classify(raw, faqs = DEFAULT_FAQ) {
  const original = String(raw || '').replace(/\s+/g, ' ').trim();
  const verdict = checkChat(original);
  const isPrivate = verdict === 'private';
  const text = isPrivate ? maskPrivate(original) : original;
  const s = squash(original); // 판단은 원문으로 (가린 뒤에도 위험 말은 남아 있게)
  const withPrivate = (reply) => (isPrivate ? `${TEXT.private}\n${reply}` : reply);

  if (hasAny(s, DANGER)) return { type: 'danger', text, private: isPrivate, category: 'urgent', reply: TEXT.danger };
  if (verdict === 'bad') return { type: 'bad', text, private: false, category: null, reply: TEXT.bad };
  for (const [cat, list] of Object.entries(HANDOFF)) {
    if (hasAny(s, list)) return { type: 'handoff', text, private: isPrivate, category: cat, reply: withPrivate(cat === 'bug' ? `${HANDOFF_TEXT}\n${BUG_MORE}` : HANDOFF_TEXT) };
  }
  // FAQ: 맞은 키워드 글자 수 합이 가장 큰 것
  let best = null, bestScore = 0;
  for (const f of faqs) {
    if (f.enabled === false) continue;
    let score = 0;
    for (const k of f.keywords || []) { const q = squash(k); if (q && s.includes(q)) score += q.length; }
    if (score > bestScore) { best = f; bestScore = score; }
  }
  if (best) return { type: 'faq', text, private: isPrivate, category: best.inbox ? best.category : null, faq: best.id, reply: withPrivate(best.inbox ? best.answer : `${best.answer} ${TEXT.more}`) };
  if (isPrivate) return { type: 'handoff', text, private: true, category: 'etc', reply: withPrivate(HANDOFF_TEXT) };
  if (s.length <= 12 && hasAny(s, HELLO)) return { type: 'hello', text, private: false, category: null, reply: TEXT.hello };
  if (s.length <= 12 && (hasAny(s, THANKS) || !/[가-힣a-z0-9]/.test(s))) return { type: 'thanks', text, private: false, category: null, reply: TEXT.thanks };
  return { type: 'handoff', text, private: false, category: 'etc', reply: HANDOFF_TEXT };
}

const RANK = { danger: 6, bad: 5, handoff: 4, faq: 3, hello: 2, thanks: 1 };
// 1분 안에 여러 줄 → 가장 중요한 것 하나로 (FAQ끼리는 이어 붙인 글로 다시 찾기)
export function merge(prev, next, joined, faqs) {
  if (!prev) return next;
  if (prev.type === 'faq' && next.type === 'faq' && prev.faq !== next.faq) {
    const c = classify(joined, faqs);
    return c.type === 'faq' ? { ...c, private: prev.private || next.private } : prev;
  }
  const win = RANK[next.type] > RANK[prev.type] ? next : prev;
  return { ...win, private: prev.private || next.private };
}

export const kstDay = (t) => new Date(t + 9 * 3600_000).toISOString().slice(0, 10);

/**
 * 답장 정하기 (하루 20번 · 같은 FAQ 10분 · 인사/짧은 말 하루 1번 · 욕설 1시간 멈춤). st는 고쳐서 돌려줌.
 * → { reply: string|null, inbox: { category, status }|null, pauseUntil }
 */
export function decide(c, st, now) {
  const day = kstDay(now);
  if (st.day !== day) { st.day = day; st.count = 0; st.thanksDay = null; }
  st.lastFaq ||= {};
  const inboxCat = c.type === 'danger' ? 'urgent' : c.type === 'handoff' ? c.category : c.category; // faq 중 신고·제안만 category 있음
  const inbox = inboxCat ? { category: inboxCat, status: c.type === 'faq' ? (inboxCat === 'suggest' ? 'auto' : 'waiting') : 'waiting' } : null;
  if (c.type === 'danger') { st.count++; return { reply: c.reply, inbox }; } // 위험 말은 멈춤·하루 한도와 상관없이 항상
  if (st.pausedUntil && now < st.pausedUntil) return { reply: null, inbox };
  if (c.type === 'bad') { st.pausedUntil = now + LIMIT.badPauseMs; st.count++; return { reply: c.reply, inbox: null }; }
  if (c.private) { st.count++; return { reply: c.reply, inbox }; } // 개인정보 경고는 항상
  if (st.count >= LIMIT.perDay) return { reply: null, inbox };
  if (c.type === 'thanks' || c.type === 'hello') {
    if (st.thanksDay === day) return { reply: null, inbox: null };
    st.thanksDay = day; st.count++;
    return { reply: c.reply, inbox: null };
  }
  if (c.type === 'faq') {
    if (now - (st.lastFaq[c.faq] || 0) < LIMIT.sameFaqMs) return { reply: null, inbox };
    st.lastFaq[c.faq] = now;
  }
  st.count++;
  return { reply: c.reply, inbox };
}

export const delayFor = (c, rnd = Math.random) => {
  const [a, b] = c.type === 'danger' ? DELAY.danger : [DELAY.min, DELAY.max];
  return Math.round(a + (b - a) * rnd());
};
