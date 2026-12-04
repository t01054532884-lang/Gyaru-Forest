// 첫 10분 튜토리얼 (기획 docs/plan/10-리본룸-전환.md 7번 표) — 모든 단계 [건너뛰기] 가능
// 0 시작 화면(닉네임) → 1 옷장(첫 캐릭터 만들기에서 끝남) → 2 시작 선물 → 3 메모지 놓기 → 4 저장
// → 5 방 이름·태그 → 6 방 구경 → 7 인사 스티커 → 8 내 방으로 귀가 → 끝 "마을에도 가 볼래?"
// 5~8은 서버(방 구경·방명록)가 있어야 해서 처음엔 READY=false, 온라인 연결되면 main.js attachRoomNet 이 켬
// 보상(💰)은 서버 claim_first 로 받음 (다음 단계에서 붙임) — 화면에서 직접 더하지 않음
export const TUT_DONE = 9;
export const TUT_VERSION = 4; // 4: 5·6단계를 정원으로 (13번)

// [안내 말, 기다리는 이벤트, 말풍선]
const STEPS = {
  1: ['아래 [👗 옷장]에서 내 모습 고르기 (처음 한 번 무료)', 'closet', '오늘의 나를 골라 봐 💗'],
  2: ['내 방의 🎁 시작 선물 상자 열기', 'gift', '여기가 너의 룸이야!'],
  3: ['[🎀 꾸미기] → 🎁 작은 소품 → 딸기 메모지를 책상 위에 놓기', 'prop', '소품은 책상 위에도 놓을 수 있어요'],
  4: ['[💾 저장] 누르기', 'save', '저장해야 친구들도 볼 수 있어'],
  // 5·6 = 🌷 리본 가든 (기획 13번 6장) — 심기→물→영양제 / 수확→납품
  5: ['위 [🌷 가든] → 데이지 심고 💧 물·🧪 영양제 써 보기', 'garden', '여기가 내 정원 🌷'],
  6: ['[✂️ 수확] → [💐 납품하기]로 첫 💰 벌기', 'sell', '코스메 공방에 납품하면 💰 들어옴!'],
  7: ['위 [⚙️ 방 설정]에서 방 이름·태그 정하기 (선택)', 'roominfo', '어떤 방인지 알려 줘'],
  8: ['[💞 이웃 둘러보기]에서 코코가 추천하는 방 하나 골라 보기 (선택)', 'visit', '반짝반짝한 방 보러 갈래?'],
};
export const READY = { 1: true, 2: true, 3: true, 4: true, 5: false, 6: false, 7: false, 8: false };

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
  // v3 → v4: 5~8(방 설정·구경·스티커·귀가) 중이었으면 새 정원 단계부터
  if (s.tutVersion === 3) {
    if (s.tut >= 5 && s.tut < TUT_DONE) s.tut = 5;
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
  const total = Object.values(READY).filter(Boolean).length;
  const idx = Object.keys(READY).filter((k) => READY[k] && k <= s.tut).length;
  return { text: `튜토리얼 ${idx}/${total} · ${STEPS[s.tut][0]}`, where: null, npc: null, pos: null, place: '', arriveDist: 0, skip: true };
}

export function stepText(n) {
  return STEPS[n]?.[0] || '';
}
