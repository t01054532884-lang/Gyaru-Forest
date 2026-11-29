import * as THREE from 'three';
import './style.css';
import { buildWorld } from './world.js';
import { createAvatar, buildAvatar, animateAvatar, setHeld, CLOTHES, AVATAR_SCALE, DEFAULT_LOOK, bodyChanges } from './avatar.js';
import { Farm, CROPS } from './farm.js';
import { createNPCs, updateNPCs } from './npcs.js';
import { talkTo } from './dialogue.js';
import { UI, formatTime } from './ui.js';
import { getObjective, stepText, TUT_DONE } from './tutorial.js';
import { DEFAULT_MAKEUP, usedCosmetics } from './face.js';
import { loadGame, saveGame, newGame, resetGame } from './save.js';
import { OfflineNet } from './net.js';
import { textSprite, angleLerp, heartGeometry } from './util.js';

const GAME_MIN_PER_SEC = 2; // 실제 1초 = 게임 2분 → 하루(06:00~02:00) 약 10분
const DAY_START = 6 * 60;
const DAY_END = 26 * 60;
const SPEED = 4.2;
const PLAYER_R = 0.4;
const S = AVATAR_SCALE; // 캐릭터 크기 배율
const WORLD_LIMIT = 32;

// ── 렌더러 / 씬 ────────────────────────────────
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#bfe6ff');
scene.fog = new THREE.Fog('#bfe6ff', 45, 110);
const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 300);

const hemi = new THREE.HemisphereLight('#fff0f8', '#9ad19a', 1.1);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffffff', 2.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 80 });
sun.shadow.bias = -0.0005;
scene.add(sun, sun.target);
// 꾸미기·메이크업 때 얼굴을 정면에서 비추는 조명
const faceLight = new THREE.DirectionalLight('#fff4f8', 0);
scene.add(faceLight, faceLight.target);

const world = buildWorld(scene);
let state = loadGame() || newGame();
const farm = new Farm(scene, world.farmOrigin, state);
const SEED_COLOR = { strawberry: '#ff3d5a', carrot: '#ff9a3c', tulip: '#ff7fbf' };
const player = createAvatar({ ...state.look });
player.position.set(...state.pos);
scene.add(player);
const npcs = createNPCs(scene);
const net = new OfflineNet();

// 길 안내 3D 화살표 (목적지 위에서 통통)
const marker = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 4), new THREE.MeshBasicMaterial({ color: '#ff4fa0' }));
marker.rotation.x = Math.PI;
marker.visible = false;
scene.add(marker);

// ── 게임 공용 객체 (UI·대화가 이걸로 게임을 조작) ──
const game = {
  get state() { return state; },
  player,
  farm,
  npcs,
  houseDoor: world.houseDoor,
  mode: 'start', // play | dialog | closet | bag | help | fade | start
  talkingTo: null,
  ui: null,
  toast: (m) => game.ui.toast(m),
  changed() {
    game.ui.updateHUD();
    game.save();
  },
  save() {
    state.pos = [player.position.x, 0, player.position.z];
    saveGame(state);
  },
  reset() {
    resetGame();
    game.save = () => {};
    location.reload();
  },
  // 몸 + 입은 아이템 → 아바타 옷차림
  outfit() {
    const look = game.lookDraft || state.look;
    const fo = game.ui?.firstOutfit;
    if (fo) return { ...look, top: { id: 'tee', color: fo.top }, bottom: { id: 'skirt', color: fo.bottom }, shoes: { id: 'boots', color: fo.shoes }, acc: null };
    const worn = (k) => {
      const it = state.items.find((i) => i.uid === state.wear[k]);
      return it ? { id: it.id, color: it.color } : null;
    };
    const makeup = game.makeupDraft || state.makeup;
    return { ...look, makeup, top: worn('top'), bottom: worn('bottom'), shoes: worn('shoes'), acc: worn('acc') };
  },
  // ── 메이크업 (세라 샵) ──
  makeupDraft: null,
  openMakeup() {
    game.mode = 'makeup';
    moveTarget = null;
    game.makeupDraft = { ...DEFAULT_MAKEUP, ...state.makeup };
    if (player.userData.tag) player.userData.tag.visible = false;
    game.ui.showMakeup(true);
  },
  // pay=true: 쓴 화장품 값 내고 저장 / false: 취소(원래 얼굴로)
  closeMakeup(pay) {
    if (pay) {
      const used = usedCosmetics({ ...DEFAULT_MAKEUP, ...state.makeup }, game.makeupDraft);
      const total = used.reduce((a, u) => a + u.cat.price, 0);
      if (total > state.coins) return game.toast('💸 돈이 모자라요! 몇 개 빼거나 작물을 팔고 와요');
      state.coins -= total;
      state.makeup = game.makeupDraft;
      game.toast(total ? `💄 화장품 ${used.length}개 · ${total}💰 결제 완료! 완전 예뻐 💖` : '💄 메이크업 완료!');
      fx('harvest', player.position.clone().setY(1.2));
    }
    game.makeupDraft = null;
    game.ui.showMakeup(false);
    if (player.userData.tag) player.userData.tag.visible = true;
    game.mode = 'play';
    game.refreshAvatar();
    game.changed();
  },
  refreshAvatar() {
    buildAvatar(player, game.outfit());
  },
  refreshNameTag() {
    if (player.userData.tag) {
      player.remove(player.userData.tag);
      player.userData.tag.material.map.dispose();
      player.userData.tag.material.dispose();
    }
    const tag = textSprite(state.name || '나', '', { scale: 0.8 });
    tag.position.y = 2.0;
    tag.visible = game.mode !== 'closet';
    player.add(tag);
    player.userData.tag = tag;
    game.ui?.updateHUD();
  },
  addItem(id, color) {
    const it = { uid: state.nextUid++, id, color: color || CLOTHES[id].color || '#ffffff' };
    state.items.push(it);
    return it;
  },
  equip(uid) {
    const it = state.items.find((i) => i.uid === uid);
    if (!it) return;
    const kind = CLOTHES[it.id].kind;
    if (state.wear[kind] === uid) {
      if (kind !== 'acc') return; // 옷은 다른 옷으로만 갈아입기
      state.wear.acc = null;
    } else state.wear[kind] = uid;
    game.refreshAvatar();
    fx('harvest', player.position);
    game.changed();
  },
  // 손에 든 물건: 고른 씨앗 주머니
  updateHeld() {
    if (player.userData.swing > 0) return;
    setHeld(player, state.started ? { type: 'seed', color: SEED_COLOR[state.selectedSeed] } : null);
  },
  flashTool(type) {
    setHeld(player, { type });
    player.userData.swing = 0.6;
    clearTimeout(game._toolT);
    game._toolT = setTimeout(() => game.updateHeld(), 650);
  },
  selectSeed(id) {
    state.selectedSeed = id;
    game.updateHeld();
    game.ui.renderHotbar();
    const n = state.inv['seed_' + id] || 0;
    game.toast(`${CROPS[id].emoji} ${CROPS[id].name}씨를 손에 들었어요 (${n}개)`);
  },
  toggleBag(show = game.mode !== 'bag') {
    if (show && game.mode !== 'play') return;
    if (!show && game.mode !== 'bag') return;
    game.mode = show ? 'bag' : 'play';
    moveTarget = null;
    document.body.classList.toggle('bag-open', show);
    game.ui.showBag(show);
  },
  // kind: 'first'(처음 만들기, 무료) | 'hair' | 'skin' | 'face' (샵, 유료)
  lookDraft: null,
  openCloset(kind = 'first') {
    game.mode = 'closet';
    if (player.userData.tag) player.userData.tag.visible = false;
    moveTarget = null;
    game.lookDraft = { ...DEFAULT_LOOK, ...state.look };
    game.ui.showCloset(true, kind);
    game.refreshAvatar();
  },
  closeCloset(pay = true) {
    const kind = game.ui.closetKind;
    const fo = game.ui.firstOutfit;
    if (kind !== 'first' && pay) {
      const ch = bodyChanges({ ...DEFAULT_LOOK, ...state.look }, game.lookDraft);
      const total = ch.reduce((a, c) => a + c.price, 0);
      if (total > state.coins) return game.toast('💸 돈이 모자라요!');
      state.coins -= total;
      state.look = game.lookDraft;
      if (total) {
        game.toast(`✨ ${total}💰 결제 완료! 완전 잘 어울려 💖`);
        fx('harvest', player.position.clone().setY(1.5));
      }
    }
    if (kind === 'first') state.look = game.lookDraft; // 처음 만든 몸으로 확정
    game.lookDraft = null;
    game.ui.showCloset(false);
    if (player.userData.tag) player.userData.tag.visible = true;
    game.mode = 'play';
    if (fo) {
      // 첫 꾸미기 완성 → 고른 색의 기본 옷 3벌을 가방에 넣고 입혀줌
      state.wear.top = game.addItem('tee', fo.top).uid;
      state.wear.bottom = game.addItem('skirt', fo.bottom).uid;
      state.wear.shoes = game.addItem('boots', fo.shoes).uid;
      state.tut = 1;
      game.toast('🎒 기본 옷 3벌이 가방에 들어갔어요!');
      setTimeout(() => game.toast('➡️ 아래 화살표 버튼을 눌러 순자 할머니께 가봐요'), 1200);
    }
    game.refreshAvatar();
    game.updateHeld();
    game.changed();
  },
  objective: () => getObjective(game),
  objectiveText: () => stepText(state.tut),
  tutAdvance() {
    state.tut++;
    game.changed();
    if (state.tut >= TUT_DONE) {
      setTimeout(() => game.toast('🎉 튜토리얼 완료! 이제 자유롭게 섬 생활을 즐겨요'), 600);
    } else {
      setTimeout(() => game.toast(`✅ 다음: ${stepText(state.tut)}`), 600);
    }
  },
  tutEvent(ev) {
    const need = { 2: 'till', 3: 'plant', 4: 'water', 7: 'sleep' }[state.tut];
    if (need === ev) game.tutAdvance();
  },
  followGuide() {
    if (game.mode !== 'play') return;
    const obj = game.objective();
    if (!obj?.pos) return;
    const dest = new THREE.Vector3(obj.pos.x, 0, obj.pos.z);
    waypoints = [];
    if (obj.where === 'farm' && !insideFarm(player.position)) {
      moveTarget = FARM_GATE.clone();
      waypoints = [dest];
    } else moveTarget = dest;
    pendingTalk = obj.npc;
  },
  startTalk(npc) {
    game.mode = 'dialog';
    game.talkingTo = npc;
    moveTarget = null;
    pendingTalk = null;
    const p = npc.group.position;
    player.rotation.y = Math.atan2(p.x - player.position.x, p.z - player.position.z);
    talkTo(npc, game);
  },
  endTalk() {
    game.ui.closeDialog();
    game.talkingTo = null;
    game.mode = 'play';
  },
  interact() {
    if (game.mode !== 'play' || !target) return;
    if (target.type === 'npc') game.startTalk(target.npc);
    else if (target.type === 'door') askSleep();
    else if (target.type === 'plot') doPlot(target.i);
  },
  fx,
};
game.ui = new UI(game);
game.refreshAvatar();
game.updateHeld();
game.refreshNameTag();
game.ui.updateHUD();

// ── 하루 / 잠 ───────────────────────────────
function newDay(passedOut) {
  state.day++;
  state.time = DAY_START;
  const grew = farm.newDay();
  player.position.copy(world.houseDoor).add(new THREE.Vector3(0, 0, 0.6));
  player.rotation.y = 0;
  game.changed();
  game.toast(passedOut ? '😵 너무 늦게까지 놀았어요… 집에서 눈을 떴어요' : `☀️ ${state.day}일째 아침! 굿모닝~`);
  if (grew) setTimeout(() => game.toast(`🌱 물 준 작물 ${grew}칸이 자랐어요`), 900);
  game.tutEvent('sleep');
}

function sleep(passedOut = false) {
  game.ui.closeDialog();
  game.talkingTo = null;
  game.mode = 'fade';
  moveTarget = null;
  game.ui.fade(() => newDay(passedOut), () => (game.mode = 'play'));
}

function askSleep() {
  game.mode = 'dialog';
  game.ui.dialog('🏠 우리 집', `지금 ${state.day}일째 ${formatTime(state.time)}이에요. 오늘은 이만 잘까요?\n자고 나면 물 준 작물이 자라요.`, [
    { label: '잘래 💤', fn: () => sleep(false) },
    { label: '더 놀래', fn: () => game.endTalk() },
  ]);
}

function doPlot(i) {
  const c = farm.plotCenter(i);
  player.rotation.y = Math.atan2(c.x - player.position.x, c.z - player.position.z);
  const kind = farm.act(i, game);
  if (kind) {
    if (kind === 'till') game.flashTool('hoe');
    else if (kind === 'water') game.flashTool('can');
    else player.userData.swing = 0.6;
    fx(kind, c);
    game.changed();
    game.tutEvent(kind);
  }
}

// ── 이펙트 (하트·물방울·흙) ──────────────────────
const particles = [];
const fxGeo = { heart: heartGeometry(0.16, 0.06), ball: new THREE.SphereGeometry(0.05, 6, 5) };
const fxMats = {};
const fxMat = (c) => (fxMats[c] ||= new THREE.MeshBasicMaterial({ color: c, transparent: true }));
function fx(kind, pos) {
  const conf = {
    till: { geo: 'ball', colors: ['#9c6a46', '#c98a5e'], n: 8, up: 2.2 },
    plant: { geo: 'ball', colors: ['#7ed957', '#b6f0c2'], n: 6, up: 2 },
    water: { geo: 'ball', colors: ['#7fd0ff', '#bfe9ff'], n: 10, up: 1.2 },
    harvest: { geo: 'heart', colors: ['#ff4fa0', '#ff9ec4', '#ffe38a'], n: 8, up: 1.4, float: true },
    coin: { geo: 'ball', colors: ['#ffd54a', '#fff27a'], n: 10, up: 2.6 },
  }[kind];
  if (!conf) return;
  for (let k = 0; k < conf.n; k++) {
    const m = new THREE.Mesh(fxGeo[conf.geo], fxMat(conf.colors[k % conf.colors.length]).clone());
    m.position.set(pos.x, (pos.y || 0) + 0.3, pos.z);
    const a = Math.random() * Math.PI * 2;
    m.userData = {
      v: new THREE.Vector3(Math.cos(a) * 1.2, conf.up * (0.7 + Math.random() * 0.6), Math.sin(a) * 1.2),
      life: 1,
      float: conf.float,
    };
    scene.add(m);
    particles.push(m);
  }
}
function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const m = particles[i];
    const u = m.userData;
    u.life -= dt * 1.2;
    if (u.life <= 0) {
      scene.remove(m);
      m.material.dispose();
      particles.splice(i, 1);
      continue;
    }
    if (u.float) u.v.multiplyScalar(0.95);
    else u.v.y -= 9 * dt;
    m.position.addScaledVector(u.v, dt);
    m.rotation.y += dt * 4;
    m.material.opacity = u.life;
    m.scale.setScalar(0.5 + u.life * 0.5);
  }
}

// ── 입력 ──────────────────────────────────────
const keys = new Set();
let moveTarget = null;
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (e.code === 'Escape') {
    if (game.mode === 'dialog') game.endTalk();
    else if (game.mode === 'closet' && game.ui.closetKind !== 'first') game.closeCloset(false);
    else if (game.mode === 'help') game.ui.showHelp(false);
    else if (game.mode === 'bag') game.toggleBag(false);
    else if (game.mode === 'makeup') game.closeMakeup(false);
    return;
  }
  if ((e.code === 'KeyB' || e.code === 'KeyI') && (game.mode === 'play' || game.mode === 'bag')) {
    game.toggleBag();
    return;
  }
  if (game.mode !== 'play') return;
  keys.add(e.code);
  if (e.code === 'KeyE' || e.code === 'Space') {
    e.preventDefault();
    game.interact();
  }
  const seedKeys = { Digit1: 'strawberry', Digit2: 'carrot', Digit3: 'tulip' };
  if (seedKeys[e.code]) game.selectSeed(seedKeys[e.code]);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
renderer.domElement.addEventListener('pointerdown', (e) => {
  if (game.mode !== 'play') return;
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  // NPC 클릭
  const hitN = raycaster.intersectObjects(npcs.map((n) => n.group), true)[0];
  if (hitN) {
    const npc = npcs.find((n) => { let o = hitN.object; while (o) { if (o === n.group) return true; o = o.parent; } return false; });
    if (npc && npc.group.position.distanceTo(player.position) < 3.3) return game.startTalk(npc);
    if (npc) { moveTarget = npc.group.position.clone(); pendingTalk = npc; return; }
  }
  const hit = raycaster.intersectObjects(world.groundMeshes, false)[0];
  if (!hit) return;
  const p = hit.point;
  // 작은 캐릭터도 누르기 쉽게: 땅을 눌러도 NPC 근처면 대화
  const near = npcs.find((n) => n.group.position.distanceTo(p) < 1.1);
  if (near) {
    if (near.group.position.distanceTo(player.position) < 3.3) return game.startTalk(near);
    moveTarget = near.group.position.clone();
    pendingTalk = near;
    return;
  }
  const i = farm.plotAt(p);
  if (i >= 0 && farm.plotCenter(i).distanceTo(player.position) < 2.2) return doPlot(i);
  if (world.houseDoor.distanceTo(p) < 1.2 && world.houseDoor.distanceTo(player.position) < 2.2) return askSleep();
  moveTarget = new THREE.Vector3(p.x, 0, p.z);
  pendingTalk = null;
});
let pendingTalk = null;
let waypoints = []; // 자동 이동 경유지 (밭은 울타리 문으로 돌아 들어감)
const FARM_GATE = new THREE.Vector3(6.8, 0, -6.0);
const insideFarm = (p) => p.x > 3.2 && p.x < 10.3 && p.z > -11.8 && p.z < -6.9;
let stuckT = 0;
const lastPos = new THREE.Vector3();

let zoom = 1;
addEventListener('wheel', (e) => {
  if (game.mode !== 'play') return;
  zoom = THREE.MathUtils.clamp(zoom + Math.sign(e.deltaY) * 0.1, 0.55, 1.6);
}, { passive: true });

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ── 플레이어 이동 / 충돌 ──────────────────────────
const dir = new THREE.Vector3();
let moving = false;
function updatePlayer(dt) {
  dir.set(0, 0, 0);
  if (keys.has('KeyW') || keys.has('ArrowUp')) dir.z -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) dir.z += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) dir.x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) dir.x += 1;
  if (dir.lengthSq() > 0) {
    moveTarget = null;
    pendingTalk = null;
    waypoints = [];
  } else if (moveTarget) {
    dir.subVectors(moveTarget, player.position).setY(0);
    const stopDist = pendingTalk ? 1.9 : 0.12;
    if (dir.length() < stopDist) {
      moveTarget = waypoints.shift() || null;
      if (moveTarget) return;
      dir.set(0, 0, 0);
      if (pendingTalk) {
        const n = pendingTalk;
        pendingTalk = null;
        game.startTalk(n);
        return;
      }
    }
  }
  moving = dir.lengthSq() > 0;
  // 자동 이동 중 막혀서 못 가면 포기
  if (moving && moveTarget) {
    stuckT = player.position.distanceTo(lastPos) < SPEED * dt * 0.25 ? stuckT + dt : 0;
    if (stuckT > 0.8) { moveTarget = null; pendingTalk = null; waypoints = []; stuckT = 0; }
  }
  lastPos.copy(player.position);
  if (moving) {
    dir.normalize();
    const pos = player.position;
    pos.addScaledVector(dir, SPEED * dt);
    const cols = world.colliders;
    for (let pass = 0; pass < 2; pass++) {
      for (const c of cols) pushOut(pos, c.x, c.z, c.r);
      for (const n of npcs) pushOut(pos, n.group.position.x, n.group.position.z, 0.45);
    }
    const r = Math.hypot(pos.x, pos.z);
    if (r > WORLD_LIMIT) pos.multiplyScalar(WORLD_LIMIT / r);
    pos.y = 0;
    player.rotation.y = angleLerp(player.rotation.y, Math.atan2(dir.x, dir.z), 1 - Math.exp(-dt * 14));
  }
}
function pushOut(pos, x, z, r) {
  const dx = pos.x - x, dz = pos.z - z;
  const d = Math.hypot(dx, dz);
  const min = r + PLAYER_R;
  if (d < min && d > 1e-4) {
    pos.x = x + (dx / d) * min;
    pos.z = z + (dz / d) * min;
  }
}

// ── 상호작용 대상 찾기 ──────────────────────────
let target = null;
const front = new THREE.Vector3();
function findTarget() {
  const p = player.position;
  let best = null, bd = 2.1;
  for (const n of npcs) {
    const d = n.group.position.distanceTo(p);
    if (d < bd) { bd = d; best = n; }
  }
  if (best) return { type: 'npc', npc: best, label: `💬 ${best.def.name}와 대화` };
  if (world.houseDoor.distanceTo(p) < 1.5) return { type: 'door', label: '💤 잠자기' };
  front.set(Math.sin(player.rotation.y), 0, Math.cos(player.rotation.y)).multiplyScalar(1.05).add(p);
  let i = farm.plotAt(front);
  if (i < 0) i = farm.plotAt(p);
  if (i >= 0) {
    const label = farm.actionLabel(i);
    const icon = { '밭 갈기': '⛏️', '씨 심기': CROPS[state.selectedSeed].emoji, '물 주기': '💧', '수확하기': '🧺', '자라는 중': '🌱' }[label];
    return { type: 'plot', i, label: `${icon} ${label}` };
  }
  return null;
}

// ── 시간 / 조명 ────────────────────────────────
const SKY = [
  [6, '#ffcfb0', 1.0, 0.7],
  [8.5, '#bfe6ff', 2.2, 1.1],
  [16, '#bfe6ff', 2.2, 1.1],
  [18.5, '#ffb5a0', 1.4, 0.85],
  [20, '#7a6aae', 0.6, 0.55],
  [26, '#2e2b58', 0.3, 0.4],
];
const cA = new THREE.Color(), cB = new THREE.Color();
function updateLighting() {
  const h = state.time / 60;
  let k = 0;
  while (k < SKY.length - 2 && h > SKY[k + 1][0]) k++;
  const a = SKY[k], b = SKY[k + 1];
  const f = THREE.MathUtils.clamp((h - a[0]) / (b[0] - a[0]), 0, 1);
  cA.set(a[1]).lerp(cB.set(b[1]), f);
  scene.background.copy(cA);
  scene.fog.color.copy(cA);
  sun.intensity = a[2] + (b[2] - a[2]) * f;
  hemi.intensity = a[3] + (b[3] - a[3]) * f;
  const ang = THREE.MathUtils.clamp((h - 6) / 14, 0, 1) * Math.PI;
  sun.position.set(player.position.x + Math.cos(ang) * 22, 10 + Math.sin(ang) * 18, player.position.z + 12);
  sun.target.position.copy(player.position);
}

function updateTime(dt) {
  state.time += dt * GAME_MIN_PER_SEC;
  if (state.time >= DAY_END) {
    state.time = DAY_END;
    sleep(true);
  }
  game.ui.updateClock();
}

// ── 카메라 ────────────────────────────────────
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), lookCur = new THREE.Vector3().copy(player.position);
camera.position.set(player.position.x, 11, player.position.z + 13);
function updateCamera(dt) {
  const p = player.position;
  if (game.mode === 'closet' && game.ui.closetKind !== 'face') {
    const mobile = innerWidth < 760;
    camPos.set(p.x + (mobile ? 0 : 0.75 * S), p.y + (mobile ? 1.0 : 1.3) * S, p.z + (mobile ? 4.4 : 3.4) * S);
    camLook.set(p.x + (mobile ? 0 : 0.75 * S), p.y + (mobile ? 0.35 : 0.95) * S, p.z);
    player.rotation.y = angleLerp(player.rotation.y, 0, 1 - Math.exp(-dt * 8));
  } else if (game.mode === 'makeup' || game.mode === 'closet') {
    // 얼굴 클로즈업 (PC: 얼굴 왼쪽, 폰: 얼굴 위쪽)
    const mobile = innerWidth < 760;
    const hy = p.y + 1.17 * S;
    camPos.set(p.x + (mobile ? 0 : 0.32 * S), hy + (mobile ? -0.12 : 0.02) * S, p.z + (mobile ? 1.75 : 1.2) * S);
    camLook.set(p.x + (mobile ? 0 : 0.32 * S), hy - (mobile ? 0.42 : 0.02) * S, p.z);
    player.rotation.y = angleLerp(player.rotation.y, 0, 1 - Math.exp(-dt * 8));
  } else {
    const z = zoom * (camera.aspect < 0.8 ? 1.35 : 1); // 세로 화면(폰)은 조금 더 멀리
    camPos.set(p.x, p.y + 11 * z, p.z + 13 * z);
    camLook.set(p.x, p.y + 0.8, p.z);
  }
  const k = 1 - Math.exp(-dt * 6);
  camera.position.lerp(camPos, k);
  lookCur.lerp(camLook, k);
  camera.lookAt(lookCur);
  const close = game.mode === 'makeup' || game.mode === 'closet';
  faceLight.intensity += ((close ? 2.2 : 0) - faceLight.intensity) * k;
  faceLight.position.copy(camera.position);
  faceLight.target.position.set(p.x, p.y + 1.1 * S, p.z);
}

// ── 길 안내 (버튼 + 3D 화살표) ─────────────────────
let guideT = 0, guideObj = null;
function updateGuide(t) {
  guideT -= 1;
  if (guideT <= 0) { guideObj = game.objective(); guideT = 15; } // 15프레임마다 목표 재계산
  game.ui.updateGuide(guideObj, player.position);
  if (guideObj?.pos) {
    marker.visible = true;
    const h = guideObj.npc ? 2.0 * S + 0.6 : guideObj.where === 'door' ? 2.6 : 1.4;
    marker.position.set(guideObj.pos.x, h + Math.sin(t * 4) * 0.12, guideObj.pos.z);
    marker.rotation.y = t * 2;
  } else marker.visible = false;
}

// ── 메인 루프 ──────────────────────────────────
const clock = new THREE.Clock();
let saveTimer = 0;
function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  if (game.mode === 'play') {
    updatePlayer(dt);
    updateTime(dt);
    target = findTarget();
    farm.setCursor(target?.type === 'plot' ? target.i : -1);
    game.ui.setAction(target?.label || null);
    updateGuide(t);
    saveTimer += dt;
    if (saveTimer > 10) { saveTimer = 0; game.save(); }
  } else {
    moving = false;
    farm.setCursor(-1);
    game.ui.setAction(null);
    marker.visible = false;
  }
  animateAvatar(player, t, moving, dt);
  updateNPCs(npcs, dt, t, player.position, game.talkingTo);
  farm.update(t);
  world.update(t, dt);
  updateParticles(dt);
  updateLighting();
  updateCamera(dt);
  net.sendPlayerState({ pos: player.position, rot: player.rotation.y, outfit: game.outfit(), name: state.name });
  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
tick();

// ── 시작 ──────────────────────────────────────
if (state.started && state.tut >= 1) {
  game.mode = 'play';
  game.toast(`💖 ${state.name}, 다시 왔구나! ${state.day}일째`);
} else if (state.started) {
  game.openCloset('first'); // 첫 꾸미기 도중에 나갔던 경우
} else {
  game.ui.showStart((name) => {
    state.name = name;
    state.started = true;
    game.refreshNameTag();
    game.openCloset('first');
    game.toast('👗 먼저 피부톤·머리색이랑 기본 옷 색을 골라요!');
  });
}
addEventListener('beforeunload', () => game.save());
if (import.meta.env.DEV) window.__game = game;
