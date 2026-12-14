// 📸 스토어 미리보기 '보여주기 장면' (?shot=…, 관리자팀·제작자 12/14) — test·admin·로컬 개발에서만
//   ?shot=room          예쁘게 꾸민 내 방 (가구·소품 가득, 풀코디)
//   ?shot=shop-outfit   미나 꾸미기샵 옷 입어 보기
//   ?shot=shop-nail     리코 네일숍 입어 보기
//   ?shot=shop-lens     세라 메이크업샵 렌즈 입어 보기
//   ?shot=erika-theme   고급 테마(블랙 갸루) 방에 에리카
// 가짜 데모 데이터로 화면에만 — 저장(localStorage)·서버 연결·결제·코인 차감 없음, 튜토리얼·안내창 안 뜸
// 메인(gyaru-forest.pages.dev)·iOS·토스판에서는 꺼짐 (shotFlag.js)
import { SHOT } from './shotFlag.js'; // 켜는 조건 (test·admin·개발만, 메인·iOS·토스는 꺼짐) — 2팀과 같이 씀
import { ERIKA_V1 } from './erikaCoord.js';
import { DEFAULT_MAKEUP } from './face.js';
import { setStageCrop } from './dollStage.js';
import { room2d } from './room2d.js';

const SCENES = new Set(['room', 'shop-outfit', 'shop-nail', 'shop-lens', 'erika-theme', 'dm', 'story', 'story-view']);
// 데모 저장(갸루나나·꾸민 방·저장 안 함·서버 안 붙음)을 쓰는 장면 — 2팀 dm·story·story-view 도 같이 씀 (2팀 장면 자체는 shotMode.js)
export const SHOT1 = SCENES.has(SHOT) ? SHOT : null;

// 나 = 블론드 하이 포니 + 블랙·핫핑크 코디 (에리카와 겹치지 않게)
const ME_LOOK = { skin: '#c98b5e', hair: '#ffe38a', hairStyle: 'high_pony', faceShape: 'vline' };
const ME_MAKEUP = {
  ...ERIKA_V1.makeup,
  lens: { shape: 'glitter', color: '#8fd3ff', big: 'xl', ring: 'dark' },
  lip: { ...ERIKA_V1.makeup.lip, color: '#ff3d7f' },
  nail: { shape: 'coffin', color: '#2b2230', art: 'rhinestone', len: 'long', artc: 'silver' },
};
// 렌즈 장면 (제작자 12/14 "얼굴이 너무 안 예쁨"): 진한 언더라인·큰 속눈썹·코 하이라이트·주얼 없이 렌즈가 잘 보이는 깔끔한 눈화장
const LENS_MAKEUP = {
  ...DEFAULT_MAKEUP,
  liner: { shape: 'cat', color: '#1f1a1d', weight: 'thin' },
  lashes: { shape: 'volume', lower: 'nolower' },
  blush: { shape: 'round', color: '#ff9ec4', amount: 60, area: 'm' },
  lip: { shape: 'glossy', color: '#ff6fb5', amount: 90, over: 'o0', inner: 'none', gloss: 'none' },
};
const ME_WEAR = [
  ['top', 'corset_top', '#2b2230'],
  ['bottom', 'leather_pleats', '#ff3d8a'],
  ['legs', 'loose_socks', '#ffffff'],
  ['shoes', 'maryjane_platform', '#2b2230'],
  ['hand', 'chain_bag', '#e8eef8'],
  ['acc', 'tiara_heart', '#e8eef8'],
  ['neck', 'choker_heart', '#2b2230'],
];

// 데모 저장 (newGame() 위에 덮음) — 튜토리얼 끝난 사람, 코인 넉넉히
export function shotState(base) {
  const s = { ...base, started: true, tut: 99, tutDone: true, lookChosen: true, name: '갸루나나', coins: 12800, day: 12 };
  s.look = { ...base.look, ...ME_LOOK };
  if (SHOT1 === 'shop-lens') s.look.hairStyle = 'long'; // 얼굴 확대: 가장자리가 깔끔한 원래 긴 머리 그림 (새 헤어는 확대하면 머리 끝 픽셀이 보임)
  s.makeup = SHOT1 === 'shop-lens' ? LENS_MAKEUP : ME_MAKEUP;
  s.items = [];
  s.nextUid = 1;
  s.wear = { top: null, bottom: null, shoes: null, acc: null, hand: null, dress: null, legs: null, neck: null };
  for (const [slot, id, color] of ME_WEAR) {
    const it = { uid: s.nextUid++, id, color };
    s.items.push(it);
    s.wear[slot] = it.uid;
  }
  s.hairUnlocked = ['long', 'high_pony', 'hime', 'side_wave'];
  s.home = { theme: SHOT1 === 'erika-theme' ? 'black_gyaru' : 'cherry_blossom', intro: '오늘도 갸루 모드 ON 💖' };
  s.askedShare = true;
  return s;
}

// 꾸민 방 배치 (8×8, room2d v:2) — 놓을 수 없는 자리는 toRoom2D 가 알아서 뺌
let uid = 0;
const F = (id, x, z, flip = false) => ({ uid: ++uid, id, kind: 'furniture', x, z, rot: 0, flip });
const P = (id, on) => ({ uid: ++uid, id, kind: 'prop', on });
const W = (id, wall, u, v) => ({ uid: ++uid, id, kind: 'wall', wall, u, v });
export function shotLayout() {
  uid = 0;
  if (SHOT1 === 'erika-theme') {
    const bed = F('FUR_BG_Bed_Leopard_A', 0, 0), van = F('FUR_BG_Vanity_Black_A', 4, 0), tab = F('FUR_BG_Table_Lacquer_A', 5, 6);
    return { v: 2, floor: 'FLR_Tile_Pink', wallpaper: 'WP_Pink_Plain', items: [
      bed, van, F('FUR_BG_Rack_Black_A', 6, 0), F('FUR_BG_Stool_Velvet_A', 4, 1), tab, F('RUG_Leopard_A', 2, 3), F('FUR_Mirror_Full_A', 0, 4),
      P('PROP_Perfume_Collection_A', van.uid), P('PROP_LipSet_A', van.uid), P('PROP_JewelryBox_A', tab.uid),
      F('SMALL_Bag_Leopard_A', 6, 3), F('SMALL_Heels_A', 7, 3),
      W('WALL_Neon_Heart_A', 'back', 2, 1), W('WALL_Frame_Leopard_A', 'left', 3, 1), W('WALL_Neon_Star_A', 'back', 6, 2),
    ] };
  }
  const bed = F('FUR_Bed_Leopard_A', 0, 0), van = F('FUR_Vanity_Hollywood_A', 4, 0), cake = F('FUR_Table_Cake_A', 3, 5);
  return { v: 2, floor: 'FLR_Tile_Pink', wallpaper: 'WP_Pink_Plain', items: [
    bed, van, F('FUR_Rack_Clothes_A', 6, 0), F('FUR_Stool_Vanity_A', 4, 1), F('RUG_Leopard_A', 2, 3), F('FUR_Sofa_Heart_A', 0, 5),
    cake, F('FUR_Beanbag_Fur_A', 6, 4), F('FUR_Mirror_Full_A', 0, 3), F('FUR_Plant_Monstera_A', 7, 7), F('FUR_Turntable_A', 7, 2),
    P('PROP_Perfume_Collection_A', van.uid), P('PROP_LipSet_A', van.uid), P('PROP_Cake_Strawberry_A', cake.uid), P('PROP_Bear_Plush_A', bed.uid),
    F('SMALL_Bag_Leopard_A', 5, 5), F('SMALL_Heels_A', 6, 6), F('SMALL_Bag_Shopping_A', 2, 6),
    W('WALL_Neon_Heart_A', 'back', 2, 1), W('WALL_Board_Polaroid_A', 'back', 5, 1), W('WALL_FairyLights_A', 'left', 1, 3), W('WALL_Frame_Leopard_A', 'left', 5, 1),
  ] };
}

// 장면 띄우기 (게임 시작 직후 1번)
export async function runShot(game, { getPeopleExtra } = {}) {
  document.body.classList.add('shot-mode');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  game.ui.closeDialog?.();
  if (game.makeupUnlocks) game.makeupUnlocks.has = () => true; // 데모: 렌즈·네일 디자인 전부 열린 사람 (🔒·'해금 필요' 안 보이게)
  if (SHOT1 === 'erika-theme') {
    getPeopleExtra?.([{ key: 'erika', x: 4.6, z: 4.8, outfit: { ...ERIKA_V1, expr: 'smile' }, label: '갸루 에리카 ✔', bubble: '블랙 갸루 방 최고 🖤' }]);
  }
  // 나는 방 가운데 앞쪽 (에리카 옆)
  game.player.position.set(SHOT1 === 'erika-theme' ? 2.9 - 4 : 4.3 - 4, 0, SHOT1 === 'erika-theme' ? 5.2 - 4 : 4.0 - 4);
  await wait(600);
  if (SHOT1 === 'erika-theme') {
    // 에리카가 방의 절반쯤 크게: 에리카·나 사이를 2배로 당김 + 고급 테마 이름표
    for (let i = 0; i < 40 && !room2d.visible; i++) await wait(150);
    document.body.classList.add('shot-tall'); // 방 그림을 화면 세로 가득 (양옆은 잘림)
    room2d.shotView(2.2, 4.15, 4.9, -150);
    const tag = document.createElement('div');
    tag.id = 'shot-theme-tag';
    tag.innerHTML = '<b>✨ 고급 테마</b><span>🖤 블랙 갸루</span><small>방 그림 + 보너스 소품 5종 세트</small>';
    document.body.appendChild(tag);
    await wait(900);
  }
  if (SHOT1 === 'shop-outfit') {
    game.openClothShop('top');
    await wait(400);
    const cs = game.clothShop;
    cs.choose('fur_collar_jacket');
    cs.pick.color = '#2b2230'; // 블랙 퍼 카라 (갸루 아트 가이드)
    cs.render();
    cs.drawDoll();
  } else if (SHOT1 === 'shop-nail') {
    game.openNailShop();
    await wait(400);
    const n = game.nailShop;
    for (const [k, v] of [['shape', 'stiletto'], ['len', 'long'], ['color', '#ff3d7f'], ['art', 'rhinestone']]) n.set?.(k, v);
  } else if (SHOT1 === 'shop-lens') {
    document.body.classList.add('shot-lens'); // 표정 버튼 숨김
    game.openMakeup();
    await wait(400);
    const mp = game.makeupPanel;
    mp.tab = 'lens';
    mp.render();
    setStageCrop([332, 372, 360, 351]); // 두 눈 + 앞머리·볼까지 (렌즈 확대 270 보다 덜 당김)
    mp.change((l) => Object.assign(l, { shape: 'heart', color: '#ff6fb5', big: 'l', ring: 'noring' })); // 무늬가 잘 보이는 하트 렌즈 (관리자팀 12/14: 글리터는 은은함)
    await wait(300);
    [...(mp.el?.querySelectorAll('.on') || [])].find((b) => b.textContent.includes('하트'))?.scrollIntoView({ block: 'center' }); // 고른 렌즈가 보이게
  }
  document.body.dataset.shotReady = '1'; // 캡처 쪽에서 기다릴 표시
}
