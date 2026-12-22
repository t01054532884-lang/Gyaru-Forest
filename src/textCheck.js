// ✍️ 글 검사 (운영 소식 댓글 · 1팀) — 서버 docs/supabase-schema-68-notices.sql notice_text_check 와 같은 규칙
// 관리자팀 12/22: 평범한 말(혹시 바지 · 가방 두 개 새로 · 화면이 꺼져요 · 텔레비전 · install …)을 막지 않게.
//   원칙: 뜻이 분명한 것만 막고, 애매하면 통과 (신고가 있음)
//   - 욕설: 앞이 한글이 아닌 자리에서 시작할 때만 (혹시 발 X / 시 발 O), 사이에 끼운 띄어쓰기·숫자·기호는 무시
//   - 연락처: 숫자 붙여 쓰기·한글 숫자(공일공)·전각 숫자까지 이어 붙여서 전화번호 모양일 때만
//   - 주소: 번지·호수·번길 같은 숫자가 있을 때만 · 학교는 학년 숫자나 '○○고등학교' 처럼 이름이 붙을 때만
//   - SNS: 'SNS 이름 + 아이디 모양(영문)'일 때만 (인스타 감성 · 디코 하는 사람? 은 통과)
// 결과: null(통과) | 'empty' | 'too_long' | 'private' | 'link' | 'bad'
export const TEXT_MAX = 100;

const NUM_FROM = '공영일이삼사오육칠팔구oO０１２３４５６７８９';
const NUM_TO = '00123456789' + '00' + '0123456789';
const SEP = /[\s.\-+()－·,]/g;
const SURNAME = '김이박최정강조윤장임한오서신권황안송류전홍고문양손배백허유남심노하곽성차주우구민진나지엄채원천방공현함변염여추도소석선설마길연위표명기반라왕금옥육인맹제모탁국어은편용';

// 전화번호 모양 (숫자만 남긴 글에서)
const PHONE = /(8210\d{8})|(01[016789]\d{7,8})|(0(2|[3-6][1-5])\d{7,8})/;
const RRN = /\d{6}\s*-\s*[1-4]\d{6}/; // 주민번호
const ACCOUNT = /(계좌|은행|뱅크|입금)\D{0,12}\d[\d\s-]{9,}/;
const EMAIL = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
const ADDR = new RegExp([
  '\\d+\\s*동\\s*\\d+\\s*호', // 101동 1203호
  '\\d+(-\\d+)?\\s*번지', // 123-45번지
  '\\d+\\s*번길', // 12번길
  '\\d{3,4}\\s*호(야|임|예요|에요|$|[^가-힣])', // 1502호야 · 203호 놀러와
  '[가-힣]{2,}(로|길)\\s+\\d+(\\s|$|번)', // 꽃길로 5 편의점 (새로 3개 는 통과)
].join('|'));
const SCHOOL = /([가-힣]+(초|중|고|여고|여중)(등학교|학교)?\s*[1-6]\s*학년)|([가-힣]{2,}(초등|중|고등|여자고등|여자중)학교)/;
const NAME = new RegExp(`(이름|본명|실명)\\s*(은|는|이|:)?\\s*[${SURNAME}][가-힣]{1,2}(야|이야|입니다|이에요|예요|에요|임|!|\\s|$)`);
const LINK = /(https?:\/\/)|(www\.[a-z0-9])|([a-z0-9-]{2,}\.(com|net|kr|co|me|io|gg|ly|org)(?![a-z0-9]))|(open\.kakao)|(t\.me\/)/i;
const SNS = /((인스타|insta(gram)?|디코|디스코드|discord|텔레그램|텔레|라인|카톡|ㅋㅌ|오카|kakao)\s*(아이디|아디|id|계정|주소)?\s*[:@]?\s*[a-z][a-z0-9_.#]{3,})|((카톡|ㅋㅌ|kakao|라인|디스코드|인스타)\s*(아이디|아디|id))|(오픈\s*채팅)|(@[a-z0-9_.]{3,})/i;
// 욕설 — J = 사이에 끼울 수 있는 것(한글·영문 말고 다), B = 앞이 한글이 아님
const J = '[^가-힣a-z]*', B = '(^|[^가-힣])';
const BAD = new RegExp([
  `씨${J}발`, `${B}시${J}발`, `${B}(병|븅)${J}신`, `ㅅ${J}ㅂ`, `ㅆ${J}ㅂ`, `${B}ㅂ${J}ㅅ(${J}$|[^가-힣])`, '좆', `${B}존${J}나`, `${B}닥${J}쳐`, '썅',
  '미친년', '미친놈', `${B}느금`, 'fuck', 'shit', 'bitch',
].join('|'), 'i');

export function digitsOnly(s) {
  let out = '';
  for (const ch of s) {
    const i = NUM_FROM.indexOf(ch);
    out += i >= 0 ? NUM_TO[i] : ch;
  }
  return out.replace(SEP, '');
}

export function checkComment(t) {
  const s = String(t ?? '').trim();
  if (!s) return 'empty';
  if (s.length > TEXT_MAX) return 'too_long';
  if (PHONE.test(digitsOnly(s)) || RRN.test(s) || ACCOUNT.test(s) || EMAIL.test(s) || ADDR.test(s) || SCHOOL.test(s) || NAME.test(s)) return 'private';
  if (LINK.test(s) || SNS.test(s)) return 'link';
  if (BAD.test(s)) return 'bad';
  return null;
}

// 서버 SQL(notice_text_check)을 이 규칙으로 만들고 같은지 확인할 때 씀 (server/tools/check-text-filter.mjs)
export const PATTERNS = { PHONE, RRN, ACCOUNT, EMAIL, ADDR, SCHOOL, NAME, LINK, SNS, BAD };
export const NUM_MAP = [NUM_FROM, NUM_TO];
