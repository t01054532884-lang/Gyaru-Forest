// 마을 센터 NPC (기획 47번 1·3장 — 개발 2팀 12/18)
// - 광장 분수 옆 '갸루 상점' 부스 + 상점 갸루 벨라 → 누르면 game.openGyaruShop() (1팀 상점 창)
// - 분수 반대쪽 출석 게시판 + 출석 갸루 하나 → 누르면 7일 출석판 (attendance7.js)
//   오늘 도장 안 찍었으면 하나 머리 위에 도장 말풍선이 통통 (온라인일 때만)
// - 스위치 centerNpc (features.js, 기본 꺼짐) — 켜지면 game.shopNpcReady · game.attendNpcReady 도 켜짐 (1팀 도움말 줄)
// - 둘 다 돌아다니지 않음 (wander 0) · 이름표는 주민 이름표 그림 그대로 (residents.js)
import * as THREE from 'three';
import { on, onFeatures } from './features.js';
import { isOnline } from './eco.js';
import { shopTabs } from './gyaruShop.js';
// 벨라 아래 줄 = 판마다 상점 창 탭과 같게 (1팀 shopTabs): iOS '광고 · 쿠폰' · 웹 '루비 · 쿠폰' · 토스 '루비 · 광고 · 쿠폰' (쿠폰 칸은 모든 판) · 개발 서버 ?gshop=ios|toss 로 미리 보기
// (gyaruShop → … → centerNpc 순환 import 라 모듈 맨 위에서 부르면 PREVIEW 초기화 전 — 이름표 그릴 때 부름)
export const shopSub = () => {
  const t = shopTabs();
  return [t.some((k) => k === 'charge' || k === 'buy') && '루비', t.includes('ads') && '광고', '쿠폰'].filter(Boolean).join(' · ');
};

// 분수(F) 기준 자리. 부스 = 분수 왼쪽 앞(큰 트리 쪽) · 게시판 = 분수 오른쪽 앞(반대쪽)
export const centerSpots = (F) => ({
  booth: [F[0] - 4.4, F[1] + 3.4],
  board: [F[0] + 1.8, F[1] + 4.3], // 분수 오른쪽 앞 · 대로 가 화분 나무(-4.1, 21) 왼쪽 — 화분 뒤에 두면 가려짐
});
// 도시 마을 분수 (world.js CITY.fountain) — residents.js 의 home 과 같은 좌표계
const CITY_F = [-7, 15];
const S = centerSpots(CITY_F);

const MK_BELLA = { lens: '#7a4a2a', shadow: 'deep', shadowColor: '#5a3a4a', liner: 'gyaru', lashes: 'volume', blush: 'round', blushColor: '#ff9ec4', lip: 'glossy', lipColor: '#c0306e', glitter: 'on', sticker: 'star' };
const MK_HANA = { lens: '#ff6fb5', liner: 'cat', lashes: 'doll', blush: 'round', blushColor: '#ff9ec4', lip: 'glossy', lipColor: '#ff6fb5', glitter: 'on', sticker: 'heart' };
// 기획 47번 N1 · N2 (지금 몸 · 옷 조합)
export const CENTER_NPCS = [
  {
    id: 'res_bella', key: 'bella', name: '벨라', center: 'shop', tag: '갸루 상점 · 벨라', style: '', sub: shopSub,
    home: [S.booth[0] + 1.15, 0, S.booth[1] + 0.85], wander: 0, // 부스 카운터 오른쪽 앞 (부스를 안 가리게)
    look: { skin: '#e8b48a', hair: '#fff3c4', hairStyle: 'long', faceShape: 'vline', top: { id: 'corset_top', color: '#1c1018' }, bottom: { id: 'leather_pleats', color: '#1c1018' }, shoes: { id: 'platform', color: '#1c1018' }, neck: { id: 'cross_chain' }, makeup: MK_BELLA },
    lines: ['어서 와~ 갸루 상점이야', '루비 충전도 광고 보상도 여기서!', '쿠폰 있으면 나한테 넣어 줘'],
  },
  {
    id: 'res_hana', key: 'hana', name: '하나', center: 'attend', tag: '출석 · 하나', style: '7일 출석판',
    home: [S.board[0] - 1.2, 0, S.board[1] + 0.7], wander: 0, // 게시판 왼쪽 앞
    look: { skin: '#ffe6d8', hair: '#2b2230', hairStyle: 'twin', faceShape: 'round', top: { id: 'knit_crop', color: '#ff3d9a' }, bottom: { id: 'pleats', color: '#1c1018' }, shoes: { id: 'maryjane_platform', color: '#1c1018' }, hand: { id: 'mini_bag_heart', color: '#ff3d9a' }, makeup: MK_HANA },
    lines: ['오늘 도장 아직이지? 찍고 가', '7일 다 모으면 한정 옷 준대'],
  },
];

// 광장 소품 (maps.js 도시 마을에서 부름) — 스위치 따라 보이기 · 부딪힘 켜고 끄기
export function addCenterProps(m, root, F) {
  const sp = centerSpots(F);
  const art = (file, w, ratio) => {
    const t = new THREE.TextureLoader().load(`/room2d/props/${file}.webp`);
    t.colorSpace = THREE.SRGBColorSpace;
    const h = w * ratio, geo = new THREE.PlaneGeometry(w, h);
    geo.translate(0, h / 2, 0);
    return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.4 }));
  };
  const booth = art('prop-shop-booth', 3.0, 512 / 434);
  booth.position.set(sp.booth[0], 0, sp.booth[1]);
  const board = art('prop-attend-board', 2.2, 512 / 414);
  board.position.set(sp.board[0], 0, sp.board[1]);
  const cols = [{ x: sp.booth[0], z: sp.booth[1], r: 1.1 }, { x: sp.board[0], z: sp.board[1], r: 0.55 }];
  const apply = () => {
    const v = on('centerNpc');
    for (const o of [booth, board]) {
      if (v && !o.parent) root.add(o);
      if (!v && o.parent) root.remove(o);
    }
    for (const c of cols) {
      const i = m.colliders.indexOf(c);
      if (v && i < 0) m.colliders.push(c);
      if (!v && i >= 0) m.colliders.splice(i, 1);
    }
  };
  apply();
  onFeatures(apply);
}

// 누르기 (residents.js residentTalk → 여기)
export function centerTalk(npc, game) {
  game.kok?.hide();
  const r = npc.def;
  if (r.center === 'shop') return game.openGyaruShop?.();
  if (r.center === 'attend') {
    if (!isOnline(game)) return game.toast(`${r.name}: ${r.lines[0]} (출석판은 로그인하면 볼 수 있어요)`);
    game.toast(`${r.name}: ${r.lines[Math.floor(Math.random() * r.lines.length)]}`);
    return game.openAttendance7?.();
  }
}

// 하나 머리 위 도장 말풍선 (오늘 안 찍었으면) — 30초마다 출석 상태 확인 · 통통 튀기
export function initCenterNpcs(game, npcs) {
  const hana = npcs.find((n) => n.def.center === 'attend');
  let bub = null;
  if (hana) {
    const t = new THREE.TextureLoader().load('/icons/ui-stamp-bubble.webp');
    t.colorSpace = THREE.SRGBColorSpace;
    bub = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
    bub.scale.set(0.55, 0.55, 1);
    bub.position.set(0.55, 2.55, 0);
    bub.visible = false;
    hana.group.add(bub);
  }
  const ready = () => {
    const v = on('centerNpc');
    game.shopNpcReady = v;
    game.attendNpcReady = v;
  };
  ready();
  onFeatures(ready);
  const check = async () => {
    if (!bub || !on('centerNpc') || !isOnline(game) || !game.attendTodo) return (bub && (bub.visible = false));
    bub.visible = !!(await game.attendTodo());
  };
  setInterval(check, 30000);
  setTimeout(check, 4000);
  game.refreshAttendBubble = check;
  let t0 = 0;
  const tick = (t) => {
    if (bub?.visible) {
      // 이름표 위 (이름표는 화면 글자 크기 따라 커졌다 작아졌다 함 — residents.js sizeTags)
      const tag = hana.group.children.find((o) => o.userData?.badge);
      const top = tag ? tag.position.y + tag.scale.y / 2 : 2.3;
      const s = Math.max(0.55, (tag?.scale.y || 0.576) * 0.95);
      bub.scale.set(s, s, 1);
      bub.material.opacity = tag?.userData.fade ?? 1; // 이름표가 HUD 에 걸쳐 반투명이면 같이
      bub.position.x = 0; // 하나가 나를 보느라 돌아도 이름표 바로 위 가운데
      bub.position.y = top + s * 0.4 + Math.abs(Math.sin((t - t0) / 260)) * 0.12;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame((t) => ((t0 = t), tick(t)));
}
