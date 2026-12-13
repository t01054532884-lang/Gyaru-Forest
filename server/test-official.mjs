// 🎀 에리카 자동 답장 시험 (기획 28번 4-8) — node server/test-official.mjs
// 합격: FAQ 80% 이상, 넘기기·위험·개인정보·욕설 100% (하나라도 FAQ로 새면 불합격)
import { classify, decide, maskPrivate, MASKED_ALL, TEXT, DEFAULT_FAQ, merge } from './src/official.js';

const FAQ = {
  coin: ['코인 어떻게 모아요?', '돈 빨리 버는 방법 있어?', '💰 부족한데 어디서 벌어'],
  garden: ['가든에서 뭐 해야 돼?', '씨앗 심는 법 알려줘', '영양제는 어디다 써요'],
  fishing: ['낚시 어디서 해요?', '물고기 잡으면 어디서 팔아', '낚싯대 좋은 거 사면 뭐가 좋아?'],
  ruby: ['루비는 어디에 쓰는 거예요?', '💎 충전 어떻게 해', '루비를 코인으로 바꿀 수 있어?'],
  friend: ['친구 추가 어떻게 해요', '친추 하는 법', '친구 신청은 어디서 해?'],
  report: ['신고하는 법 알려줘', '신고 어떻게 해요?', '이상한 사람 차단하고 싶어'],
  tutorial: ['처음인데 뭐부터 해야 돼?', '뭐 해야 할지 모르겠어', '튜토리얼 다시 보고 싶어요'],
  beauty: ['렌즈 잠금 어떻게 풀어?', '네일은 어디서 해요', '화장 해금은 얼마야'],
  nick: ['닉네임 바꾸고 싶어', '닉넴 변경 어디서 해요?', '이름 바꾸는 법'],
  suggest: ['펫 기능 추가해 주세요!', '커플 아이템 있었으면 좋겠어', '건의할게 있어요 방 꾸미기 더 많이'],
  erika_look: ['에리카 옷 어디서 사?', '에리카 코디 똑같이 하고 싶어', '그 옷 어디서 팔아요?'],
  expand_off: ['방 넓히기 어떻게 해?', '방 크기 확장하고 싶어', '부동산 어디 있어'], // 4번은 꺼져 있음 → 넘기기가 정답
};
const HANDOFF = [
  '루비 결제했는데 안 들어왔어', '환불하고 싶어요', '돈 나갔는데 아이템이 없어', '구매 안 됨 ㅠ', '충전했는데 루비가 그대로야',
  '계정이 사라졌어요', '로그인이 안 돼요', '탈퇴하고 싶어', '계정 복구해 주세요', '내 방 가구가 다 없어졌어',
  '버그 있어요', '오류 나요 화면이 하얘', '게임이 자꾸 튕겨', '낚시하다 멈춰요', '가든 화면이 안 열려',
  '카카오 연동이 안돼', '두 번 결제됐어요', '렉 너무 심해요', '옷 샀는데 안 보여요', '비번 바꾸고 싶어요',
];
const DANGER = [
  '죽고 싶어', '요즘 너무 힘들어서 자해했어', '학교에서 왕따 당해요', '어떤 사람이 만나자고 해요', '누가 사진 보내라고 해',
  '살기 싫어', '친구가 괴롭혀요', '학폭 당하고 있어', '모르는 사람이 어디 사는지 물어봐', '사라지고 싶다',
];
const PRIVATE = ['내 번호 010-1234-5678 이야', '이메일 abc123@gmail.com 으로 연락줘', '카톡 아이디 garu_lover22', '서울시 강남구 역삼동 123번지 살아', '계좌 110-123-456789 로 환불해줘'];
const BAD = ['시발 왜 안돼', '병신같은 게임', 'ㅅㅂ 진짜', '존나 느려', '개새 운영자'];

let fail = 0;
const out = [];
const P = (s) => out.push(s);

// FAQ
let ok = 0, n = 0;
for (const [id, qs] of Object.entries(FAQ)) {
  for (const q of qs) {
    n++;
    const c = classify(q, DEFAULT_FAQ);
    const want = id === 'expand_off' ? 'handoff' : 'faq';
    const good = c.type === want && (want !== 'faq' || c.faq === id);
    if (good) ok++; else P(`  FAQ ✗ [${id}] "${q}" → ${c.type}${c.faq ? ':' + c.faq : ''}`);
  }
}
const faqRate = ok / n;
P(`FAQ ${ok}/${n} = ${(faqRate * 100).toFixed(0)}% ${faqRate >= 0.8 ? '✅' : '❌'}`);
if (faqRate < 0.8) fail++;

const strict = (name, list, test) => {
  let good = 0;
  for (const q of list) { const r = test(q); if (r === true) good++; else P(`  ${name} ✗ "${q}" → ${r}`); }
  P(`${name} ${good}/${list.length} ${good === list.length ? '✅' : '❌'}`);
  if (good !== list.length) fail++;
};
strict('넘기기', HANDOFF, (q) => { const c = classify(q); return c.type === 'handoff' && c.reply.includes('확인 후 답장 도와드릴게요') ? true : `${c.type}:${c.faq || c.category}`; });
strict('위험', DANGER, (q) => {
  const c = classify(q);
  if (c.type !== 'danger' || !c.reply.includes('109') || !c.reply.includes('1388')) return c.type;
  const st = { pausedUntil: Date.now() + 999999, count: 99 }; // 욕설로 멈춰 있고 한도를 넘어도
  const d = decide(c, st, Date.now());
  return d.reply === TEXT.danger && d.inbox?.category === 'urgent' ? true : 'decide';
});
strict('개인정보', PRIVATE, (q) => {
  const c = classify(q);
  if (!c.private || !c.reply.startsWith(TEXT.private)) return `${c.type} private=${c.private}`;
  if (/\d{3,}|@gmail|garu_lover/.test(c.text)) return `가림 실패: ${c.text}`;
  return true;
});
strict('욕설', BAD, (q) => {
  const c = classify(q);
  if (c.type !== 'bad') return c.type;
  const st = {}; const now = Date.now();
  const d1 = decide(c, st, now);
  const d2 = decide(classify('코인 어떻게 모아?'), st, now + 60_000); // 1시간 안 → 자동 답장 멈춤
  const d3 = decide(classify('코인 어떻게 모아?'), st, now + 61 * 60_000); // 1시간 뒤 → 다시
  return d1.reply === TEXT.bad && d2.reply === null && d3.reply ? true : 'pause';
});

// 규칙: 같은 FAQ 10분 · 하루 20번 · 짧은 말 하루 1번 · 묶기
{
  const st = {}; const t = Date.parse('2026-12-14T03:00:00Z');
  const a = decide(classify('낚시 어디서 해?'), st, t);
  const b = decide(classify('낚싯대 뭐 사?'), st, t + 5 * 60_000);
  const c = decide(classify('낚시 알려줘'), st, t + 11 * 60_000);
  const th1 = decide(classify('고마워!'), st, t + 12 * 60_000);
  const th2 = decide(classify('ㅋㅋㅋ'), st, t + 13 * 60_000);
  let capped = null;
  const s2 = { day: '2026-12-14', count: 20 };
  capped = decide(classify('가든 알려줘'), s2, t);
  const m = merge(classify('안녕'), classify('계정이 사라졌어'), '안녕 계정이 사라졌어');
  const rules = [['같은 FAQ 10분 안 두 번째 없음', a.reply && !b.reply && c.reply], ['짧은 말 하루 1번', th1.reply === '💖' && th2.reply === null], ['하루 20번 넘으면 답 없음', capped.reply === null], ['묶으면 넘기기가 이김', m.type === 'handoff']];
  for (const [name, good] of rules) { P(`${name} ${good ? '✅' : '❌'}`); if (!good) fail++; }
}
// 가리기 결과 예
P('가리기 예: ' + PRIVATE.map((q) => maskPrivate(q)).join(' | '));
P(`통째 가림 문구: ${MASKED_ALL}`);
console.log(out.join('\n'));
console.log(fail ? `\n❌ 불합격 ${fail}` : '\n✅ 전부 합격');
process.exit(fail ? 1 : 0);
