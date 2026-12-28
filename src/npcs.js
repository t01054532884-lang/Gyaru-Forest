import * as THREE from 'three';
import { createAvatar, animateAvatar } from './avatar.js';
import { A51_LIFT } from './avatar51Flag.js';
import { textSprite, angleLerp, NPC_NAME_COLOR } from './util.js';

export const NPC_DEFS = [
  {
    id: 'lulu',
    name: '루루',
    role: '팬시숍',
    home: [9.2, 0, 6.2],
    wander: 1.4,
    look: { skin: '#ffe6d8', hair: '#ffb3d9', hairStyle: 'twin', top: { id: 'heart_tee', color: '#ffffff' }, bottom: { id: 'pleats', color: '#ff7fbf' }, shoes: { id: 'boots', color: '#ff4d6d' }, acc: { id: 'ribbon' }, makeup: { lens: '#ff6fb5', liner: 'cat', lashes: 'volume', blush: 'round', blushColor: '#ff9ec4', lip: 'glossy', lipColor: '#ff6fb5', sticker: 'heart' } },
  },
  {
    id: 'mina',
    name: '미나',
    role: '꾸미기샵',
    home: [-9, 0, 8],
    wander: 1.6,
    look: { skin: '#b9784c', hair: '#fff3c4', hairStyle: 'long', top: { id: 'jersey', color: '#2b2230' }, bottom: { id: 'tutu', color: '#ff7fbf' }, shoes: { id: 'platform', color: '#ffffff' }, acc: { id: 'sunglasses' }, makeup: { lens: '#7a4a2a', shadow: 'deep', shadowColor: '#c98a5e', liner: 'gyaru', lashes: 'doll', brow: 'thin', browColor: '#e8c070', blush: 'nose', blushColor: '#ff8a7a', lip: 'gradient', lipColor: '#d9a08a', glitter: 'on', sticker: 'tear' } },
  },
  {
    id: 'sera',
    name: '세라',
    role: '메이크업샵',
    home: [10.2, 0, -1.4],
    wander: 1.1,
    look: {
      skin: '#e0a47a', hair: '#ff7fbf', hairStyle: 'bob',
      top: { id: 'heart_tee', color: '#2b2230' }, bottom: { id: 'pleats', color: '#2b2230' }, shoes: { id: 'platform', color: '#ff7fbf' }, acc: { id: 'tiara' },
      makeup: { lens: '#9b6bff', shadow: 'deep', shadowColor: '#c9a0ff', liner: 'gyaru', lashes: 'doll', brow: 'thin', browColor: '#3a2a33', blush: 'nose', blushColor: '#ff9ec4', lip: 'glossy', lipColor: '#ff6fb5', glitter: 'on', sticker: 'hearts' },
    },
  },
  {
    id: 'rena',
    name: '레나',
    role: '헤어살롱',
    home: [-6.5, 0, 14.2],
    wander: 1.0,
    look: {
      skin: '#f6c7a8', hair: '#c9a0ff', hairStyle: 'twin', faceShape: 'vline',
      top: { id: 'jersey', color: '#9b6bff' }, bottom: { id: 'pleats', color: '#ffffff' }, shoes: { id: 'boots', color: '#2b2230' }, acc: null,
      makeup: { lens: '#9b6bff', shadow: 'soft', shadowColor: '#c9a0ff', liner: 'cat', lashes: 'volume', blush: 'slant', blushColor: '#c9a0ff', lip: 'gradient', lipColor: '#ff6fb5' },
    },
  },
  {
    id: 'haru',
    name: '하루',
    role: '태닝샵',
    home: [1.3, 0, 16.2],
    wander: 0.9,
    look: {
      skin: '#8a5533', hair: '#ffffff', hairStyle: 'long', faceShape: 'oval',
      top: { id: 'tee', color: '#ffe38a' }, bottom: { id: 'pleats', color: '#ff9a3c' }, shoes: { id: 'platform', color: '#ffffff' }, acc: { id: 'sunglasses' },
      makeup: { lens: '#4aa3ff', shadow: 'deep', shadowColor: '#ffd54a', liner: 'gyaru', lashes: 'doll', brow: 'thin', browColor: '#e8c070', blush: 'nose', blushColor: '#ff8a7a', lip: 'glossy', lipColor: '#d9a08a', glitter: 'on', sticker: 'star' },
    },
  },
  {
    id: 'yuri',
    name: '유리 원장',
    role: '뷰티클리닉',
    home: [6.5, 0, 14.2],
    wander: 1.0,
    look: {
      skin: '#ffe6d8', hair: '#3a2a33', hairStyle: 'bun', faceShape: 'oval',
      top: { id: 'tee', color: '#ffffff' }, bottom: { id: 'skirt', color: '#4fc3c8' }, shoes: { id: 'boots', color: '#ffffff' }, acc: null,
      makeup: { lens: '#7a4a2a', liner: 'basic', lashes: 'volume', blush: 'round', blushColor: '#ffb38a', lip: 'matte', lipColor: '#e0607e' },
    },
  },
  {
    // 💅 네일숍 리코 (제작자 12/7 · 기획 21번 2-4) — 손끝 장인, 반짝이 덕후
    id: 'riko',
    name: '리코',
    role: '네일숍',
    home: [13, 0, 14.2],
    wander: 0.9,
    look: {
      skin: '#f6c7a8', hair: '#2b2230', hairStyle: 'bob',
      top: { id: 'heart_tee', color: '#ffffff' }, bottom: { id: 'skirt', color: '#ff5aa8' }, shoes: { id: 'platform', color: '#2b2230' }, acc: { id: 'gem_nail' },
      makeup: { lens: '#ff6fb5', liner: 'gyaru', lashes: 'volume', blush: 'round', blushColor: '#ff9ec4', lip: 'glossy', lipColor: '#ff6fb5', glitter: 'on', sticker: 'star' },
    },
  },
  {
    id: 'sunja',
    name: '순자 할머니',
    role: '레트로 카페',
    home: [1.6, 0, -5.6],
    wander: 1.5,
    look: { skin: '#f6c7a8', hair: '#e8e8e8', hairStyle: 'bun', top: { id: 'tee', color: '#b6f0c2' }, bottom: { id: 'skirt', color: '#b0703f' }, shoes: { id: 'boots', color: '#8a5533' }, acc: null, makeup: { liner: 'none', blush: 'round', blushColor: '#ff8a7a', brow: 'natural', browColor: '#b0b0b0' } },
  },
];

// 코코: 마을 광장의 방 구경 입구 안내원 (예전 광산 보석상 역할은 기획 13번대로 지움)
NPC_DEFS.push({
  id: 'koko_guide',
  name: '코코',
  role: '이웃 둘러보기 안내',
  home: [-3.4, 0, 4.4],
  wander: 0.7,
  look: {
    skin: '#e0a47a', hair: '#9b6bff', hairStyle: 'bob', faceShape: 'vline',
    top: { id: 'jersey', color: '#2b2230' }, bottom: { id: 'pleats', color: '#c9a0ff' }, shoes: { id: 'boots', color: '#ffd54a' }, acc: { id: 'tiara' },
    makeup: { lens: '#8fe8ff', shadow: 'deep', shadowColor: '#c9a0ff', liner: 'gyaru', lashes: 'doll', blush: 'nose', blushColor: '#ff9ec4', lip: 'glossy', lipColor: '#ff6fb5', glitter: 'on', sticker: 'star' },
  },
});

// 🏠 키라: 하우스 메이커 샵 실장 (기획 25 5-3) — 방 테마·방 넓히기. 도시에선 부동산 문 옆(maps.js), 섬(?island=1)에선 코코 옆 임시 부동산
NPC_DEFS.push({
  id: 'kira',
  name: '키라',
  role: '하우스 메이커 샵 실장',
  home: [-5.6, 0, 3.0],
  wander: 0.6,
  look: {
    skin: '#f3c09a', hair: '#ffd27a', hairStyle: 'long', faceShape: 'oval',
    top: { id: 'heart_tee', color: '#ffb3d9' }, bottom: { id: 'pleats', color: '#c9a0ff' }, shoes: { id: 'platform', color: '#ffffff' }, acc: { id: 'ribbon' },
    makeup: { lens: '#c9a0ff', liner: 'gyaru', lashes: 'volume', blush: 'round', blushColor: '#ff9ec4', lip: 'glossy', lipColor: '#ff6fb5', glitter: 'on', sticker: 'heart' },
  },
});

// 캠프 매점 (힐링캠프에만 있음)
export const SORA = {
  id: 'sora',
  name: '소라',
  role: '캠프 매점',
  home: [-5.6, 0, 7.6],
  wander: 0.9,
  look: {
    skin: '#b9784c', hair: '#3a2a33', hairStyle: 'long', faceShape: 'oval',
    top: { id: 'tee', color: '#2f8f6a' }, bottom: { id: 'skirt', color: '#c98a5e' }, shoes: { id: 'boots', color: '#3a2a33' }, acc: { id: 'sunglasses' },
    makeup: { lens: '#7a4a2a', liner: 'cat', lashes: 'volume', blush: 'slant', blushColor: '#ff8a7a', lip: 'matte', lipColor: '#c9603f', sticker: 'star' },
  },
};

export function createNPC(def, scene) {
  const group = createAvatar(def.look);
  group.position.set(...def.home);
  const tag = textSprite(def.tagName || def.name, def.role, { scale: 0.8, color: NPC_NAME_COLOR }); // 🏠 주민은 tagName = '🏠 주민 · 이름'
  tag.position.y = 2.0 + A51_LIFT; // 51 새 인형(?a51=1)은 머리가 높아 이름표를 올림 (3팀 59d219d · 꺼짐이면 0)
  group.add(tag);
  scene.add(group);
  return { def, group, target: null, idle: Math.random() * 3 };
}

export function createNPCs(scene) {
  return NPC_DEFS.map((def) => createNPC(def, scene));
}

const tmp = new THREE.Vector3();

export function updateNPCs(npcs, dt, t, playerPos, talkingTo) {
  for (const n of npcs) {
    const pos = n.group.position;
    const dp = pos.distanceTo(playerPos);
    let moving = false;
    if (talkingTo === n || dp < 2.6) {
      let a = Math.atan2(playerPos.x - pos.x, playerPos.z - pos.z);
      // 12/23 센터 NPC(벨라 · 하나): 뒤에서 말 걸어도 등 돌리지 않게 옆모습까지만 (카메라는 늘 앞쪽)
      if (n.def.center) a = Math.max(-1.3, Math.min(1.3, a));
      n.group.rotation.y = angleLerp(n.group.rotation.y, a, 1 - Math.exp(-dt * 8));
    } else if (n.def.center) {
      n.group.rotation.y = angleLerp(n.group.rotation.y, 0, 1 - Math.exp(-dt * 4)); // 멀어지면 다시 앞
    } else if (n.idle > 0) {
      n.idle -= dt;
    } else {
      if (!n.target) {
        const a = Math.random() * Math.PI * 2, r = Math.random() * n.def.wander;
        n.target = new THREE.Vector3(n.def.home[0] + Math.cos(a) * r, 0, n.def.home[2] + Math.sin(a) * r);
      }
      tmp.subVectors(n.target, pos);
      const d = tmp.length();
      if (d < 0.08) {
        n.target = null;
        n.idle = 2 + Math.random() * 4;
      } else {
        tmp.normalize();
        pos.addScaledVector(tmp, Math.min(d, dt * 1.1));
        n.group.rotation.y = angleLerp(n.group.rotation.y, Math.atan2(tmp.x, tmp.z), 1 - Math.exp(-dt * 8));
        moving = true;
      }
    }
    animateAvatar(n.group, t, moving, dt);
  }
}
