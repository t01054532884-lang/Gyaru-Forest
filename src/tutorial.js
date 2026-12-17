// 튜토리얼 + 선택 체크리스트 (기획 13번 6장 · 18번 → 45번 4장 구성) — 모든 단계 [건너뛰기] 가능
// 보상(💰)은 서버 claim_first 로만 — 화면에서 직접 더하지 않음 (건너뛰어도 그 행동을 하면 받음)
// 🐣 v6 (기획 45번 2장 · 2팀 12/18): 첫 10분 4장 — ① 방 꾸미기 ② 옷 입기 ③ 빌리지 구경 ④ 🎁 졸업 선물(모모)
//   (맨 앞 '내 모습 고르기' = 준비 단계, 장 수에 안 셈) · 📸 방 사진은 처음 해 보기 체크리스트로 옮김
export const TUT_DONE = 10;
export const TUT_VERSION = 6;

// [안내 말, 기다리는 이벤트, 말풍선]
const STEPS = {
  1: ['[👗 옷장]에서 오늘의 스타일 고르기 (코디 3개 중 하나)', 'closet', '오늘의 나 골라 봐 💗 튜토리얼 끝날 때까지 몇 번이든 다시 골라도 돼'],
  2: ['내 룸의 🎁 선물 3개 열기', 'gift', '선물 열어 봐! 🎁'],
  3: ['[🎀 꾸미기] → 하트 책상 놓고 하트 스탠드를 위에 올리기', 'prop', '소품은 책상 위에도 올릴 수 있어'],
  4: ['보보 포스터도 벽에 걸고 [💾 저장]', 'save', '저장하면 완성!'],
  5: ['👗 에리카 코디에서 옷 하나 [입어 보기] (무료)', 'tryon', '이번엔 옷! 마음에 드는 거 하나 입어 봐 💗 체험이라 무료야'],
  6: ['아래 [🏘️ 빌리지] → [🚶 마을 가기]', 'village', '이제 밖으로 나가 볼까? 갸루 빌리지 구경 가자 🏘️'],
  7: ['🏠 주민 갸루를 눌러 [👗 코디 보기]', 'resident', '빌리지엔 주민 갸루들이 살아! 누구 코디가 제일 예쁜지 봐 봐'],
  8: ['오른쪽 위 🗺️ 지도 열어 보기', 'map', '지도 누르면 가게랑 사람이 다 보여 🗺️'],
  9: ['🎁 모모에게 졸업 선물 받기', 'graduate', '다 했다! 모모가 졸업 선물 들고 기다려 🎁'],
};
// 몇 장인지 (1 = 준비, 2~4 = ①, 5 = ②, 6~8 = ③, 9 = ④)
const MAJOR = { 1: 0, 2: 1, 3: 1, 4: 1, 5: 2, 6: 3, 7: 3, 8: 3, 9: 4 };
export const CHAPTER = (n) => MAJOR[n] ?? 0;
export const CHAPTER_NAME = ['준비', '방 꾸미기', '옷 입기', '빌리지 구경', '졸업 선물'];
export const READY = { 1: true, 2: true, 3: true, 4: true, 5: true, 6: true, 7: true, 8: true, 9: true };
// 🎁 졸업 선물 (45번 2-2 · 제작자 12/18 ✅): 💰300 + 옷 1개 고르기 + 🧪 영양제 2 — 서버 claim_first('tutorial_done') (1팀)
export const GRAD_GIFT = { coins: 300, boosts: 2, pick: [['leopard_tee', null, '🐆 호피 티'], ['pleats', '#ff3d9a', '💗 플리츠 미니 (핫핑크)'], ['tiara_heart', '#ff3d9a', '👑 하트 티아라']] };
// ✨ 처음 해 보기 체크리스트 — [이름, claim_first 이름(다 했는지), 어디로, 보상 💰(서버 claim_first 표 그대로 — 보여 주기만)]
export const CHECKLIST = [
  ['📸 방 사진 한 장 저장하기', 'first_roomshot', 'photo', 50], // 45번: 튜토리얼에서 옮겨 옴
  ['🌷 정원: 데이지 심기 → 물 → 영양제 → 수확 → 납품', 'first_sell', 'garden', 130],
  ['💄 첫 눈썹 바꾸기 (무료)', 'free:brow', 'makeup', 0], // 첫 눈썹 무료를 쓰면 eco_state claims 에 'free:brow'
  ['🏠 방 이름·태그 정하기', 'room_info', 'roominfo', 50],
  ['🛒 상점에서 하나 사서 방에 놓기', 'first_buy', 'village', 50],
  ['🎀 이웃 방 구경 가기', 'first_visit', 'visit', 50],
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
  // v5 → v6: 1~4 같음 · 5(📸 사진) → 5(옷 입어 보기) · 6(완료) → 완료
  if (s.tutVersion === 5) {
    if (s.tut >= 6) s.tut = TUT_DONE;
    s.tutVersion = TUT_VERSION;
    return;
  }
  // v3·v4 → v5: 1~4 는 같음, 5~8(정원·방 설정·구경) 중이었으면 📸 사진 단계, 9(완료) 는 완료
  if (s.tutVersion === 3 || s.tutVersion === 4) {
    if (s.tut >= 9) s.tut = TUT_DONE;
    else if (s.tut >= 5) s.tut = 5; // (v5 의 📸 자리 = v6 의 옷 입기)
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
  const ch = MAJOR[s.tut];
  return { text: `첫10분 ${ch}/4 · ${CHAPTER_NAME[ch]} — ${STEPS[s.tut][0]}`, where: null, npc: null, pos: null, place: '', arriveDist: 0, skip: true };
}

export function stepText(n) {
  return STEPS[n]?.[0] || '';
}
