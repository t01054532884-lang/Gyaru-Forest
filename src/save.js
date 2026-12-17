import { DEFAULT_LOOK } from './avatar.js';
import { DEFAULT_MAKEUP } from './face.js';

const KEY = 'garu-forest-save-v2';

export function newGame() {
  return {
    version: 2,
    started: false,
    tut: 0, // 0: 첫 꾸미기 전, 1~7: 튜토리얼 단계, 8: 완료
    name: '',
    look: { ...DEFAULT_LOOK }, // 몸 (피부·머리)
    makeup: { ...DEFAULT_MAKEUP }, // 세라 샵에서 바꾸는 화장
    items: [], // 가방 속 옷·액세서리 {uid, id, color}
    nextUid: 1,
    wear: { top: null, bottom: null, shoes: null, acc: null, hand: null, belt: null }, // 입은 아이템 uid (hand = 손에 드는 것, 나나 곰인형 가방)
    hairUnlocked: ['long'],
    coins: 100,
    energy: 100, // 💗 기력 (최대 100)
    day: 1,
    time: 6 * 60,
    inv: {}, // 캠프 재료·생선·별조각 (정원 가방은 서버)
    rod: 0, // 🎣 낚싯대 단계 (혼자 하기용 — 온라인은 서버 claims.rod)
    quests: {},
    pos: [0, 0, 4.5], // 지금 맵 안의 위치
    mapId: 'room', // 지금 있는 맵: room | plaza | camp
    maps: { camp: {}, room: {} }, // 맵마다 따로 저장
  };
}

export function loadGame() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.version === 2) return { ...newGame(), ...s };
  } catch {
    /* 깨진 저장은 무시 */
  }
  return null;
}

export function saveGame(s) {
  localStorage.setItem(KEY, JSON.stringify(s));
}

export function resetGame() {
  localStorage.removeItem(KEY);
}
