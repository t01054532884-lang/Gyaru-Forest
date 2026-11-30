// 튜토리얼 (리본룸 전환): 농사 단계를 빼고 "인사 → 옷 → 내 방 → 방 꾸미기" 4단계
// 순자 할머니 딸기·튤립 퀘스트는 농사와 함께 숨김 (코드는 dialogue.js에 남아 있음, 나중에 정리)
export const TUT_DONE = 5;
export const TUT_VERSION = 2; // 예전(농사 7단계) 저장을 한 번만 옮기기 위한 표시

const STEPS = {
  1: ['마을의 순자 할머니에게 인사하기', 'sunja'],
  2: ['꾸미기샵 미나에게 인사하기 (옷은 가방에!)', 'mina'],
  3: ['아래 [🏠 내 방] 눌러서 내 방 가 보기', 'room'],
  4: ['[🎀 꾸미기]로 가구 하나 놓고 저장하기', 'decor'],
};

const PLACE_NAME = { sunja: '순자 할머니', mina: '미나' };

// 예전 저장 옮기기: 농사 튜토리얼 중이었으면 미나 단계부터, 다 끝냈으면 완료
export function migrateTutorial(s) {
  if (s.tutVersion === TUT_VERSION) return;
  if (s.tut >= 8) s.tut = TUT_DONE;
  else if (s.tut >= 2) s.tut = 2;
  s.tutVersion = TUT_VERSION;
}

// 지금 해야 할 일 + 길 안내 목적지 (NPC는 마을에 있음)
export function getObjective(game) {
  const s = game.state;
  if (s.tut < 1 || s.tut >= TUT_DONE) return null;
  const [text, where] = STEPS[s.tut];
  const label = `튜토리얼 ${s.tut}/${TUT_DONE - 1} · ${text}`;
  const npc = game.npcs.find((n) => n.def.id === where) || null;
  if (!npc) return { text: label, where, npc: null, pos: null, place: '', arriveDist: 0 };
  // 마을이 아니면 화살표 대신 "마을에서"
  if (game.mapId !== 'plaza') return { text: `${label} (마을에서)`, where, npc, pos: null, place: PLACE_NAME[where], arriveDist: 0 };
  return { text: label, where, npc, pos: npc.group.position, place: PLACE_NAME[where], arriveDist: 2.6 };
}

export function stepText(n) {
  return STEPS[n]?.[0] || '';
}
