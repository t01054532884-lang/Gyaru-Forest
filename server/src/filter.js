// ── 채팅 필터 (기획팀 docs/plan/01-채팅-3종.md 4-1, 테스트: docs/plan/chat-filter-tests.json) ──
// 개인정보(전화번호·주소·실명·학교+반·SNS 아이디·링크·이메일·계좌)는 전송 자체를 막는다.
// 나이·학년·지역 이름 하나 정도는 통과. 막힌 내용은 저장하지 않는다.

const KDIGIT = { 공: '0', 영: '0', 일: '1', 이: '2', 삼: '3', 사: '4', 오: '5', 육: '6', 륙: '6', 칠: '7', 팔: '8', 구: '9' };
const SEP = /[\s\-.()_~·]/;

// 숫자처럼 쓴 글자(한글 숫자·전각·o/O)를 숫자로 바꿔 이어진 숫자 덩어리들을 뽑는다
function digitRuns(text) {
  const t = text.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[－–—]/g, '-');
  const runs = [];
  let cur = '';
  let words = 0; // 한글 숫자로만 된 글자 수
  const flush = () => {
    if (cur.length) runs.push({ d: cur, words });
    cur = '';
    words = 0;
  };
  const chars = [...t];
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (/[0-9]/.test(c)) cur += c;
    else if (KDIGIT[c]) {
      cur += KDIGIT[c];
      words++;
    } else if ((c === 'o' || c === 'O') && (/[0-9]/.test(chars[i - 1] || '') || /[0-9]/.test(chars[i + 1] || ''))) cur += '0';
    else if (c === '+' && /[0-9]/.test(chars[i + 1] || '')) continue;
    else if (SEP.test(c) && cur.length) continue;
    else flush();
  }
  flush();
  // 한글 숫자만으로 된 짧은 덩어리는 보통 말일 수 있어서 7자리 넘을 때만 숫자로 본다
  return runs.filter((r) => r.words < r.d.length || r.d.length >= 7).map((r) => r.d);
}

function hasPhoneOrAccount(text) {
  for (let d of digitRuns(text)) {
    if (d.startsWith('82')) d = '0' + d.slice(2);
    if (/^01[016789]\d{7,8}$/.test(d)) return true; // 휴대폰
    if (/^0\d{1,2}\d{7,8}$/.test(d)) return true; // 집 전화
    if (d.length >= 10) return true; // 계좌·카드·주민번호 같은 긴 숫자
  }
  if (/\d{6}\s?-\s?[1-4]\d{6}/.test(text)) return true; // 주민번호
  return false;
}

// 주소는 신호가 2개 이상일 때만 (지역 이름 하나만으로는 안 막음)
function addressSignals(text) {
  let n = 0;
  if (/[가-힣]{1,}(특별시|광역시|도|시|군|구)(?=[\s,]|$|[가-힣]*동)/.test(text)) n++;
  if (/[가-힣]{1,}(동|읍|면)(?=[\s,이에]|$|야)/.test(text)) n++;
  if (/[가-힣]+(로|길)\s?\d+/.test(text)) n++;
  if (/[가-힣]+(아파트|빌라|오피스텔|맨션|하이츠|빌|타워)/.test(text)) n++;
  if (/\d+\s?(층|호|동\s?\d+\s?호)/.test(text) && /\d+\s?호/.test(text)) n++;
  if (/(집\s?)?주소|사는\s?곳/.test(text)) n++;
  if (/(우리\s?집|집\s?앞|집\s?근처)/.test(text)) n++;
  return n;
}

const SURNAMES = '김이박최정강조윤장임한오서신권황안송류유전홍고문양손배백허남심노하곽성차주우구민진지엄채원천방공현함변염여추도소석선설길연위표반왕금옥육맹탁봉';
const NAME_RE = new RegExp(`(이름|본명|실명)\\s*(은|는|이|:)?\\s*[${SURNAMES}][가-힣]{1,2}(이야|야|이에요|예요|입니다|이고|임|님)?(?=[\\s!.~,?]|$)`);
const SCHOOL_RE = /[가-힣]{1,}(초등학교|중학교|고등학교|여중|여고|남중|남고)|[가-힣]{1,}(초|중|고)\s?\d\s?학년/;
const SNS_RE = /(오픈채팅|오픈톡|카톡|ㅋㅌ|카카오|인스타|인별|insta|디코|디스코드|discord|텔레그램|텔레|telegram|라인|트위터|틱톡|페북|아이디|아디)\s*(아이디|아디|id|방|주소|들어와|추가|:)?\s*@?[A-Za-z][A-Za-z0-9_.]{2,}|(아이디|아디|\bid)\s*:?\s*@?[A-Za-z0-9_.]*\d[A-Za-z0-9_.]*/i;
const LINK_RE = /(https?:\/\/|www\.|[A-Za-z0-9-]+\.(com|kr|net|org|gg|io|me|ly|co|xyz|app)\b|bit\.ly)/i;
const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.]+/;

const BAD = ['시발', '씨발', 'ㅅㅂ', '병신', 'ㅂㅅ', '좆', '존나', '개새', '미친년', '미친놈', '섹스', '야동', '보지', '자지', '느금', '니애미', '애미', '창녀', '걸레'];
const squash = (t) => t.toLowerCase().replace(/[\s.\-_*~!?,·]/g, '');

export function checkChat(text) {
  if (EMAIL_RE.test(text)) return 'private';
  if (hasPhoneOrAccount(text)) return 'private';
  if (addressSignals(text) >= 2 || /\d+(-\d+)?\s?번지/.test(text)) return 'private';
  if (NAME_RE.test(text) && !/(루루|미나|세라|레나|하루|유리|순자|코코|소라)/.test(text)) return 'private';
  if (SCHOOL_RE.test(text) && /(\d\s?반|학교|여고|여중|남고|남중|\d\s?학년)/.test(text)) return 'private';
  if (SNS_RE.test(text)) return 'private';
  if (LINK_RE.test(text)) return 'link';
  const s = squash(text);
  if (BAD.some((w) => s.includes(w))) return 'bad';
  return null;
}
