// 🖤 갸루 크리스마스 스위치 (기획 45 7-1 · 46 2장, 제작자 확정 12/18) — winter.js(12/15~1/6 눈·겨울 옷)와 따로
// - 판매(새 옷 6 · 소품 6, 표시 gyaruXmas: true) · 시작 방 무료 소품 3 · 출석 7일째 옷이 같이 씀
// - 12/20 ~ 2/28 (해를 넘김). 3/1부터 상점에서 내림 · 산 것은 그대로
// - 상점 줄 이름: 1/6까지 '갸루 크리스마스' → 1/7부터 '갸루 윈터' (상품 같음). 줄 아이콘은 45a D1·D2 그림 (key: xmas / winter)
// - 테스트: 주소 뒤 ?gxmas=1 (켜기) / ?gxmas=0 (끄기) · ?gxdate=0107 (날짜 흉내 — 줄 이름 확인용)
// three 를 안 부름 (상점·출석판에서 가볍게)
export const GYARU_XMAS = { from: [12, 20], to: [2, 28], winterName: [1, 7] }; // [월, 일]

const q = (k) => (typeof location !== 'undefined' ? new URLSearchParams(location.search).get(k) : null);
const md = (d) => {
  const fake = q('gxdate');
  if (fake && /^\d{4}$/.test(fake)) return +fake;
  return (d.getMonth() + 1) * 100 + d.getDate();
};
const n = ([m, dd]) => m * 100 + dd;

export function isGyaruXmas(d = new Date()) {
  const f = q('gxmas');
  if (f === '1') return true;
  if (f === '0') return false;
  const x = md(d);
  return x >= n(GYARU_XMAS.from) || x <= n(GYARU_XMAS.to);
}

// 상점 줄 { name, icon } — icon 은 줄 아이콘 그림 key (그림은 관리자팀 45a D1 크리스마스 · D2 윈터)
export function gyaruRow(d = new Date()) {
  const x = md(d);
  const winter = x >= n(GYARU_XMAS.winterName) && x <= n(GYARU_XMAS.to);
  return winter ? { name: '갸루 윈터', icon: 'winter' } : { name: '갸루 크리스마스', icon: 'xmas' };
}
