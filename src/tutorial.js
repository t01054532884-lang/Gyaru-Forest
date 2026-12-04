// 튜토리얼 = 필수 3단계 + 선택 체크리스트 (기획 13번 6장 · 18번 Top ②③, 2D 방 기준) — 모든 단계 [건너뛰기] 가능
// ① 스타일 고르기(코디 3개·전신 미리보기) → ② 🎁 선물 3개 열기 → 꾸미기: 테이블 놓고 스탠드 올리기 → 포스터 걸고 💾 저장
// → ③ 📸 방 사진 저장. 끝나면 '처음 해 보기' 체크리스트 (정원·눈썹·구매·이웃 등, 보상 그대로)
// 보상(💰)은 서버 claim_first 로만 — 화면에서 직접 더하지 않음 (건너뛰어도 그 행동을 하면 받음)
export const TUT_DONE = 6;
export const TUT_VERSION = 5; // 5: 필수 3단계 (12/6)

// [안내 말, 기다리는 이벤트, 말풍선]
const STEPS = {
  1: ['[👗 옷장]에서 오늘의 스타일 고르기 (코디 3개 중 하나)', 'closet', '오늘의 나 골라 봐 💗 튜토리얼 끝날 때까지 몇 번이든 다시 골라도 돼'],
  2: ['내 룸의 🎁 선물 3개 열기', 'gift', '선물 열어 봐! 🎁'],
  3: ['[🎀 꾸미기] → 하트 책상 놓고 하트 스탠드를 위에 올리기', 'prop', '소품은 책상 위에도 올릴 수 있어'],
  4: ['보보 포스터도 벽에 걸고 [💾 저장]', 'save', '저장하면 완성!'],
  5: ['[📸 사진]으로 예쁘게 한 장 저장하기', 'roomshot', '완성! 📸 예쁘게 한 장 남기자'],
};
// 필수 몇 번째인지 (2~4 = ②)
const MAJOR = { 1: 1, 2: 2, 3: 2, 4: 2, 5: 3 };
export const READY = { 1: true, 2: true, 3: true, 4: true, 5: true };
// ✨ 처음 해 보기 체크리스트 — [이름, claim_first 이름(다 했는지), 어디로]
export const CHECKLIST = [
  ['🌷 정원: 데이지 심기 → 물 → 영양제 → 수확 → 납품', 'first_sell', 'garden'],
  ['💄 첫 눈썹 바꾸기 (무료)', 'free:brow', 'makeup'], // 첫 눈썹 무료를 쓰면 eco_state claims 에 'free:brow'
  ['🏠 방 이름·태그 정하기', 'room_info', 'roominfo'],
  ['🛒 상점에서 하나 사서 방에 놓기', 'first_buy', 'village'],
  ['🎀 이웃 방 구경 가기', 'first_visit', 'visit'],
];
// 선물 3개 (시작 지급 세트를 나눠 담음 — 개수·값은 그대로, 2D 그림 있는 것)
export const GIFTS = [
  ['🎁 가구', '하트 책상 · 하트 의자 · 하트 협탁 · 케이크 사이드 테이블'],
  ['🎁 작은 소품', '하트 스탠드 · 보보 인형 · 쇼핑백'],
  ['🎁 벽 장식', '보보 포스터'],
];

// n부터 준비된 다음 단계 (없으면 완료)
export function nextReady(n) {
  while (n < TUT_DONE && !READY[n]) n++;
  return n;
}
export function stepEvent(n) {
  return STEPS[n]?.[1];
}
export function stepBubble(n) {
  return STEPS[n]?.[2] || '';
}

// 예전 저장 옮기기: v1(농사 7단계, 8=완료) · v2(인사 4단계, 5=완료) → v3
// 캐릭터를 이미 만들었으면(1 이상) 옷장 단계는 끝난 것 → 시작 선물부터
export function migrateTutorial(s) {
  if (s.tutVersion === TUT_VERSION) return;
  // v3·v4 → v5: 1~4 는 같음, 5~8(정원·방 설정·구경) 중이었으면 📸 사진 단계, 9(완료) 는 완료
  if (s.tutVersion === 3 || s.tutVersion === 4) {
    if (s.tut >= 9) s.tut = TUT_DONE;
    else if (s.tut >= 5) s.tut = 5;
    s.tutVersion = TUT_VERSION;
    return;
  }
  const done = s.tutVersion === 2 ? s.tut >= 5 : s.tut >= 8;
  if (done) s.tut = TUT_DONE;
  else if (s.tut >= 1) s.tut = 2;
  s.tutVersion = TUT_VERSION;
}

// 지금 해야 할 일 (NPC 길 안내 없음 — 리본룸 튜토리얼은 버튼 안내)
export function getObjective(game) {
  const s = game.state;
  if (s.tut < 1 || s.tut >= TUT_DONE) return null;
  return { text: `필수 ${MAJOR[s.tut] || 1}/3 · ${STEPS[s.tut][0]}`, where: null, npc: null, pos: null, place: '', arriveDist: 0, skip: true };
}

export function stepText(n) {
  return STEPS[n]?.[0] || '';
}
