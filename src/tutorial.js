import * as THREE from 'three';
import { QUESTS } from './dialogue.js';
import { CROPS } from './farm.js';

export const TUT_DONE = 8;

const STEPS = {
  1: ['순자 할머니에게 말 걸기', 'sunja'],
  2: ['밭에서 땅 갈기 ⛏️', 'farm'],
  3: ['1번 키로 딸기씨를 손에 들고 심기 🍓', 'farm'],
  4: ['심은 씨앗에 물 주기 💧', 'farm'],
  5: ['씨앗가게 루루에게 인사하기', 'lulu'],
  6: ['꾸미기샵 미나에게 인사하기', 'mina'],
  7: ['집 문 앞에서 잠자기 💤', 'door'],
};

const PLACE_NAME = { sunja: '순자 할머니', lulu: '루루', mina: '미나', farm: '밭', door: '우리 집' };

// 지금 해야 할 일 + 길 안내 목적지
export function getObjective(game) {
  const s = game.state;
  const make = (text, where) => {
    const npc = game.npcs.find((n) => n.def.id === where) || null;
    let pos;
    if (npc) pos = npc.group.position;
    else if (where === 'farm') pos = game.farm.plotCenter(0).clone().add(new THREE.Vector3(2.75, 0, 1.65));
    else if (where === 'door') pos = game.houseDoor;
    // 다른 맵에 있으면 길 안내 화살표 대신 "광장에서" 표시
    if (game.mapId && game.mapId !== 'plaza') return { text: `${text} (광장 섬에서)`, where, npc, pos: null, place: PLACE_NAME[where], arriveDist: 0 };
    return { text, where, npc, pos, place: PLACE_NAME[where], arriveDist: where === 'farm' ? 3.2 : 2.6 };
  };
  if (s.tut < 1) return null;
  if (s.tut < TUT_DONE) {
    const [text, where] = STEPS[s.tut];
    return make(`튜토리얼 ${s.tut}/7 · ${text}`, where);
  }
  if (!s.quests.q1) return make('순자 할머니가 부탁이 있대요', 'sunja');
  for (const id of ['q1', 'q2']) {
    if (s.quests[id] !== 'active') continue;
    const q = QUESTS[id];
    const have = Math.min(s.inv[q.item] || 0, q.count);
    if (have >= q.count) return make(`${q.title} — 할머니께 가져가기`, 'sunja');
    return make(`${q.title} ${have}/${q.count} — ${CROPS[q.item].name} 키우기`, 'farm');
  }
  if (s.quests.q1 === 'done' && !s.quests.q2) return make('순자 할머니가 또 부탁이 있대요', 'sunja');
  return null;
}

export function stepText(n) {
  return STEPS[n]?.[0] || '';
}
