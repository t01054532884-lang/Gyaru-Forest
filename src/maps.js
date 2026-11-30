// 맵 목록: 광장 섬(기존) · 농장 · 광산 · 힐링캠프
// 맵마다 root 그룹 하나에 씬을 만들고, 지금 맵만 보이게 켠다.
// 맵 공통 모양: { id, name, emoji, root, colliders, groundMeshes, pickables, npcs, farms, targets,
//                spawn, spawnRot, clamp(pos), sky, update(t,dt), newDay(state), mini }
// targets: 다가가면 행동 버튼이 뜨는 것들 {type, pos, r, obj, label(), active?(), act(game)}
import * as THREE from 'three';
import { mat, mesh, rng, signTexture } from './util.js';
import { Farm } from './farm.js';
import { createNPC, KOKO, SORA } from './npcs.js';
import { pay } from './eco.js';
import { FRUITS, FRUIT_START_DAYS, FRUIT_MAX, FIELD_COLS, FIELD_ROWS, FIELD_FREE_ROWS, FIELD_EXPAND, ORES, ENERGY, CHICKEN, STAR } from './items.js';

export const MAP_INFO = {
  room: { name: '내 방', emoji: '🏠', desc: '내가 꾸민 리본룸' },
  plaza: { name: '마을', emoji: '⛲', desc: '이웃들과 샵이 모인 파스텔 마을' },
  farm: { name: '농장', emoji: '🌾', desc: '넓은 밭(최대 36칸) + 과일나무' },
  mine: { name: '광산', emoji: '⛏️', desc: '곡괭이로 바위 캐고 광물 모으기' },
  camp: { name: '힐링캠프', emoji: '🔥', desc: '밤하늘 아래 불멍 · 바베큐' },
};
// 리본룸 전환: 농장·광산은 월드맵에서 숨김 (코드·저장은 남김, 나중에 정리)
export const MAP_ORDER = ['room', 'plaza', 'camp'];

const clampN = THREE.MathUtils.clamp;
const rectClamp = (x0, x1, z0, z1) => (p) => {
  p.x = clampN(p.x, x0, x1);
  p.z = clampN(p.z, z0, z1);
};
const circleClamp = (R) => (p) => {
  const r = Math.hypot(p.x, p.z);
  if (r > R) p.multiplyScalar(R / r);
};

function baseMap(id) {
  const root = new THREE.Group();
  root.visible = false;
  const m = {
    id,
    ...MAP_INFO[id],
    root,
    colliders: [],
    groundMeshes: [],
    pickables: [],
    npcs: [],
    farms: [],
    targets: [],
    updaters: [],
    sky: null,
    spawn: new THREE.Vector3(0, 0, 8),
    spawnRot: Math.PI,
    update(t, dt) {
      for (const u of m.updaters) u(t, dt);
    },
    newDay() {},
  };
  return m;
}

function ground(m, w, d, color, y = 0) {
  const g = new THREE.Mesh(new THREE.BoxGeometry(w, 2, d), mat(color));
  g.position.y = y - 1;
  g.receiveShadow = true;
  m.root.add(g);
  m.groundMeshes.push(g);
  return g;
}

function signBoard(text, bg, fg, w = 2.2) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.4, 8), '#c98a5e', -w * 0.4, 0.7, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.4, 8), '#c98a5e', w * 0.4, 0.7, 0));
  const s = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.25), new THREE.MeshBasicMaterial({ map: signTexture(text, bg, fg), side: THREE.DoubleSide }));
  s.position.y = 1.35;
  g.add(s);
  return g;
}

function tree(color, s = 1, pine = false) {
  const t = new THREE.Group();
  t.scale.setScalar(s);
  if (pine) {
    t.add(mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.6, 8), '#7a5a43', 0, 0.3, 0));
    for (let k = 0; k < 3; k++) t.add(mesh(new THREE.ConeGeometry(0.95 - k * 0.22, 1.0, 8), color, 0, 0.85 + k * 0.6, 0));
  } else {
    t.add(mesh(new THREE.CylinderGeometry(0.13, 0.18, 1.3, 8), '#b98a63', 0, 0.65, 0));
    t.add(mesh(new THREE.SphereGeometry(0.9, 14, 12), color, 0, 1.75, 0));
    t.add(mesh(new THREE.SphereGeometry(0.6, 12, 10), color, 0.45, 2.2, 0.2));
    t.add(mesh(new THREE.SphereGeometry(0.55, 12, 10), color, -0.45, 2.1, -0.2));
  }
  return t;
}

function addTarget(m, t) {
  m.targets.push(t);
  if (t.obj) {
    t.obj.userData.tgt = t;
    m.pickables.push(t.obj);
  }
  return t;
}

// ── 광장 섬 (기존 world.js 씬을 감싼다) ─────────────────
export function plazaMap(root, world, farm, npcs) {
  const m = baseMap('plaza');
  m.root = root;
  m.colliders = world.colliders;
  m.groundMeshes = world.groundMeshes;
  m.npcs = npcs;
  m.farms = []; // 리본룸 전환: 광장 밭 숨김
  farm.group.visible = false;
  m.spawn = new THREE.Vector3(0, 0, 4.5);
  m.spawnRot = 0;
  m.clamp = circleClamp(32);
  m.update = (t, dt) => world.update(t, dt);
  addTarget(m, { type: 'door', pos: world.houseDoor, r: 1.5, label: () => '💤 잠자기', act: (g) => g.askSleep('home') });
  m.mini = {
    x0: -34, x1: 34, z0: -34, z1: 34,
    draw(ctx, P, sc) {
      ctx.fillStyle = '#8fdcff';
      ctx.fillRect(0, 0, 999, 999);
      circle(ctx, P(0, 0), 33 * sc, '#ffe9c2');
      circle(ctx, P(0, 0), 30 * sc, '#9be08a');
      ctx.strokeStyle = '#f6e2c0';
      ctx.lineCap = 'round';
      for (const p of world.paths) {
        ctx.lineWidth = p.w * sc;
        ctx.beginPath();
        ctx.moveTo(...P(p.x1, p.z1));
        ctx.lineTo(...P(p.x2, p.z2));
        ctx.stroke();
      }
      circle(ctx, P(0, 0), 4.2 * sc, '#f7e3c4');
      rect(ctx, P, 3.2, -11.8, 10.3, -6.9, '#c98a5e');
    },
    icons: [
      [0, 0, '⛲'], [-9, -9, '🏠'], [10.5, 4, '🌱'], [-11, 5, '👗'], [13, -2.5, '💄'],
      [-6.5, 17, '💇'], [0, 19, '☀️'], [6.5, 17, '💉'], [6.8, -9.4, '🌾'],
    ],
  };
  return m;
}

// ── 농장: 넓은 밭(8×6) + 과일나무 ──────────────────────
export function farmMap(state) {
  const m = baseMap('farm');
  const R = m.root;
  const hold = state.maps.farm;
  const rand = rng(4242);
  ground(m, 120, 120, '#9be08a');
  m.clamp = rectClamp(-16.5, 16.5, -12.5, 11.5);
  m.spawn = new THREE.Vector3(0, 0, 9);

  // 길
  const path = (x1, z1, x2, z2, w = 1.6) => {
    const p = mesh(new THREE.BoxGeometry(w, 0.02, Math.hypot(x2 - x1, z2 - z1)), '#f6e2c0', (x1 + x2) / 2, 0.011, (z1 + z2) / 2, { cast: false, receive: true });
    p.rotation.y = Math.atan2(x2 - x1, z2 - z1);
    R.add(p);
  };
  path(0, 11, 0, 2.5);
  path(0, 2.5, 7.8, 2.5);
  path(7.8, 2.5, 7.8, -8.5);

  // 밭 6×6: 처음 2줄(12칸) 무료, 표지판에서 2줄씩 넓히기
  const origin = new THREE.Vector3(-6.95, 0, -6.2);
  hold.fieldRows ||= FIELD_FREE_ROWS;
  R.add(mesh(new THREE.BoxGeometry(FIELD_COLS * 1.1 + 0.9, 0.02, FIELD_ROWS * 1.1 + 0.9), '#e8cfa4', origin.x + (FIELD_COLS - 1) * 0.55, 0.012, origin.z + (FIELD_ROWS - 1) * 0.55, { cast: false, receive: true }));
  const farm = new Farm(R, origin, state, { cols: FIELD_COLS, rows: FIELD_ROWS, holder: hold, openRows: () => hold.fieldRows });
  m.farms = [farm];
  const fsign = signBoard('밭 넓히기', '#8a5533', '#ffffff', 1.6);
  fsign.position.set(origin.x - 1.5, 0, origin.z + 2.5);
  fsign.rotation.y = Math.PI / 2;
  R.add(fsign);
  m.colliders.push({ x: fsign.position.x, z: fsign.position.z, r: 0.35 });
  const expandStep = () => (hold.fieldRows - FIELD_FREE_ROWS) / 2;
  addTarget(m, {
    type: 'expand', pos: fsign.position, r: 1.6, obj: fsign,
    label: () => (expandStep() < FIELD_EXPAND.length ? `🚧 밭 넓히기 · ${FIELD_EXPAND[expandStep()]}💰` : '🌾 밭이 다 넓어졌어요'),
    act: (game) => {
      const k = expandStep();
      if (k >= FIELD_EXPAND.length) return game.toast('🌾 밭이 이미 최대(36칸)예요!');
      const cost = FIELD_EXPAND[k];
      game.mode = 'dialog';
      game.ui.dialog('🚧 밭 넓히기', `밭을 12칸 더 넓힐까요? (${cost}💰 · 지금 ${game.state.coins}💰)\n지금 ${hold.fieldRows * FIELD_COLS}칸 → ${(hold.fieldRows + 2) * FIELD_COLS}칸`, [
        {
          label: `넓힐래! ${cost}💰`,
          disabled: game.state.coins < cost,
          fn: async () => {
            const r = await pay(game, 'eco_buy', { sku: `field:${k + 1}`, qty: 1 }, () => void (game.state.coins -= cost));
            if (r.error) return game.toast(r.msg);
            hold.fieldRows += 2;
            farm.refreshAll();
            game.endTalk();
            game.fx('harvest', fsign.position.clone().setY(1));
            game.toast(`🌾 밭이 ${hold.fieldRows * FIELD_COLS}칸이 됐어요!`);
            game.changed();
          },
        },
        { label: '다음에', fn: () => game.endTalk() },
      ]);
    },
  });

  // 과일나무 자리 6곳: 묘목 사서 심기 → FRUIT_START_DAYS일 뒤부터 매일 1개
  const SPOTS = [[5.6, -7.5], [10, -7.5], [5.6, -3.2], [10, -3.2], [5.6, 1.0], [10, 1.0]];
  if (!Array.isArray(hold.trees) || hold.trees.length !== SPOTS.length || hold.trees.some((t) => t && !FRUITS[t.id])) hold.trees = SPOTS.map(() => null);
  const trees = SPOTS.map(([x, z], i) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const mound = mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.12, 14), '#c98a5e', 0, 0.06, 0, { cast: false, receive: true });
    g.add(mound);
    const kinds = {};
    for (const [fid, F] of Object.entries(FRUITS)) {
      const body = tree(F.leaf, 1);
      const fruits = [];
      for (let k = 0; k < FRUIT_MAX; k++) {
        const a = (k / FRUIT_MAX) * Math.PI * 2 + 0.6;
        const f = mesh(new THREE.SphereGeometry(0.17, 10, 8), F.color, Math.cos(a) * 0.85, 1.6 + (k % 2) * 0.35, Math.sin(a) * 0.85);
        body.add(f);
        fruits.push(f);
      }
      g.add(body);
      kinds[fid] = { body, fruits };
    }
    R.add(g);
    const col = { x, z, r: 0 };
    m.colliders.push(col);
    return { g, kinds, col, shake: 0 };
  });
  const refreshTree = (i) => {
    const st = hold.trees[i], T = trees[i];
    T.col.r = st ? 0.5 : 0;
    for (const [fid, k] of Object.entries(T.kinds)) {
      k.body.visible = st?.id === fid;
      if (!k.body.visible) continue;
      k.body.scale.setScalar(0.4 + 0.65 * Math.min(1, st.age / FRUIT_START_DAYS)); // 자라는 동안 커짐
      k.fruits.forEach((f, n) => (f.visible = n < st.fruit));
    }
  };
  trees.forEach((_, i) => refreshTree(i));
  m.updaters.push((t, dt) => {
    for (const T of trees) {
      if (T.shake <= 0) continue;
      T.shake = Math.max(0, T.shake - dt);
      for (const k of Object.values(T.kinds)) k.body.rotation.z = Math.sin(T.shake * 40) * 0.08 * T.shake;
    }
  });
  trees.forEach((T, i) => addTarget(m, {
    type: 'tree', pos: T.g.position, r: 1.7, obj: T.g,
    label: () => {
      const st = hold.trees[i];
      if (!st) return '🌱 묘목 심기';
      const F = FRUITS[st.id];
      if (st.fruit > 0) return `${F.emoji} ${F.name} 따기 (${st.fruit})`;
      if (st.age < FRUIT_START_DAYS) return `🌳 ${F.name}나무 · ${FRUIT_START_DAYS - st.age}일 뒤부터 열매`;
      return `🌳 ${F.name}나무 · 내일 또 열려요`;
    },
    act: (game) => {
      const st = hold.trees[i];
      if (!st) {
        game.mode = 'dialog';
        const opts = Object.entries(FRUITS).map(([fid, F]) => ({
          label: `${F.emoji} ${F.name} 묘목 · ${F.sapling}💰`,
          disabled: game.state.coins < F.sapling,
          fn: async () => {
            const r = await pay(game, 'eco_buy', { sku: `sapling:${fid}`, qty: 1 }, () => void (game.state.coins -= F.sapling));
            if (r.error) return game.toast(r.msg);
            hold.trees[i] = { id: fid, age: 0, fruit: 0 };
            refreshTree(i);
            game.endTalk();
            game.fx('plant', T.g.position);
            game.toast(`🌱 ${F.name} 묘목을 심었어요! ${FRUIT_START_DAYS}일 뒤부터 매일 열려요`);
            game.changed();
          },
        }));
        opts.push({ label: '다음에', fn: () => game.endTalk() });
        game.ui.dialog('🌱 과일나무 자리', `묘목을 심으면 ${FRUIT_START_DAYS}일 뒤부터 매일 열매가 1개씩 열려요 (지금 ${game.state.coins}💰)`, opts);
        return;
      }
      const F = FRUITS[st.id];
      T.shake = 0.6;
      if (!st.fruit) return game.toast(st.age < FRUIT_START_DAYS ? `🌳 아직 어린 나무예요. ${FRUIT_START_DAYS - st.age}일만 기다려요` : `🌳 ${F.name}는 내일 또 열려요`);
      const n = st.fruit;
      game.state.inv[st.id] = (game.state.inv[st.id] || 0) + n;
      st.fruit = 0;
      refreshTree(i);
      game.fx('harvest', T.g.position.clone().setY(1.6));
      game.toast(`${F.emoji} ${F.name} ${n}개 똑똑! 가방에 쏙`);
      game.changed();
    },
  }));
  m.newDay = () => {
    hold.trees.forEach((st, i) => {
      if (!st) return;
      st.age++;
      if (st.age >= FRUIT_START_DAYS) st.fruit = Math.min(FRUIT_MAX, st.fruit + 1);
      refreshTree(i);
    });
  };

  // 🐔 닭장: 닭 사기(최대 4) · 매일 달걀 · 쓰다듬으면 가끔 큰 달걀
  hold.chickens ||= [];
  hold.nest ||= { egg: 0, egg_big: 0 };
  const coop = new THREE.Group();
  coop.position.set(-15, 0, -1.2);
  coop.rotation.y = Math.PI / 2; // 정면이 마당(동쪽)을 보게
  coop.add(mesh(new THREE.BoxGeometry(2.4, 1.6, 1.8), '#fff3c4', 0, 0.8, 0, { receive: true }));
  const croof = mesh(new THREE.ConeGeometry(1.9, 1.0, 4), '#ff9a3c', 0, 2.1, 0);
  croof.rotation.y = Math.PI / 4;
  croof.scale.set(1, 1, 0.8);
  coop.add(croof);
  coop.add(mesh(new THREE.BoxGeometry(0.7, 0.9, 0.08), '#c98a5e', -0.5, 0.45, 0.92));
  // 둥지 상자 (달걀이 보임)
  const nestBox = new THREE.Group();
  nestBox.position.set(0.6, 0, 1.05);
  nestBox.add(mesh(new THREE.BoxGeometry(0.8, 0.35, 0.5), '#e8c79a', 0, 0.45, 0));
  nestBox.add(mesh(new THREE.CylinderGeometry(0.3, 0.25, 0.08, 12), '#f2d98a', 0, 0.66, 0));
  const eggMeshes = [];
  for (let k = 0; k < 6; k++) {
    const e = mesh(new THREE.SphereGeometry(0.07, 10, 8), '#fff6ea', (k % 3 - 1) * 0.16, 0.74, (Math.floor(k / 3) - 0.5) * 0.14);
    e.scale.y = 1.3;
    nestBox.add(e);
    eggMeshes.push(e);
  }
  coop.add(nestBox);
  const coopSign = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.35), new THREE.MeshBasicMaterial({ map: signTexture('꼬꼬 닭장', '#ff9a3c', '#ffffff'), side: THREE.DoubleSide }));
  coopSign.position.set(0, 1.45, 0.92);
  coop.add(coopSign);
  R.add(coop);
  m.colliders.push({ x: -15, z: -1.9, r: 1.1 }, { x: -15, z: -0.5, r: 1.1 });
  // 마당 울타리 (낮은 장식, 출입 자유)
  const yard = { x0: -13.4, x1: -10.2, z0: -4.2, z1: 1.8 };
  for (const [x1, z1, x2, z2] of [[yard.x0, yard.z0, yard.x1, yard.z0], [yard.x0, yard.z1, yard.x1, yard.z1], [yard.x1, yard.z0, yard.x1, -2], [yard.x1, -0.4, yard.x1, yard.z1]]) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const rail = mesh(new THREE.BoxGeometry(0.05, 0.06, len), '#fff6ea', (x1 + x2) / 2, 0.3, (z1 + z2) / 2);
    rail.rotation.y = Math.atan2(x2 - x1, z2 - z1);
    R.add(rail);
    const n = Math.max(1, Math.round(len / 0.8));
    for (let i = 0; i <= n; i++) R.add(mesh(new THREE.BoxGeometry(0.08, 0.45, 0.08), '#fff6ea', x1 + ((x2 - x1) * i) / n, 0.22, z1 + ((z2 - z1) * i) / n));
  }
  const refreshNest = () => {
    const n = (hold.nest.egg || 0) + (hold.nest.egg_big || 0);
    eggMeshes.forEach((e, k) => {
      e.visible = k < n;
      e.material = mat(k < (hold.nest.egg_big || 0) ? '#ffe9c2' : '#fff6ea');
      e.scale.setScalar(k < (hold.nest.egg_big || 0) ? 1.35 : 1).y *= 1.3;
    });
  };
  // 닭 모양
  const makeChicken = (i) => {
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    body.add(mesh(new THREE.SphereGeometry(0.28, 14, 10), '#ffffff', 0, 0.38, 0)).scale.set(1, 0.9, 1.15);
    body.add(mesh(new THREE.SphereGeometry(0.17, 12, 10), '#ffffff', 0, 0.68, 0.2));
    body.add(mesh(new THREE.BoxGeometry(0.05, 0.12, 0.14), '#ff4d4d', 0, 0.86, 0.2));
    const beak = mesh(new THREE.ConeGeometry(0.05, 0.12, 6), '#ffb84a', 0, 0.66, 0.38);
    beak.rotation.x = Math.PI / 2;
    body.add(beak);
    body.add(mesh(new THREE.SphereGeometry(0.035, 6, 5), '#3a2a33', 0.08, 0.72, 0.33), mesh(new THREE.SphereGeometry(0.035, 6, 5), '#3a2a33', -0.08, 0.72, 0.33));
    body.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), '#ff9ec4', 0.12, 0.64, 0.3), mesh(new THREE.SphereGeometry(0.05, 8, 6), '#ff9ec4', -0.12, 0.64, 0.3));
    const tail = mesh(new THREE.ConeGeometry(0.1, 0.22, 6), '#ffffff', 0, 0.5, -0.3);
    tail.rotation.x = -0.8;
    body.add(tail);
    for (const s of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 5), '#ffb84a', 0.09 * s, 0.09, 0));
    if (i % 2) body.add(mesh(new THREE.TorusGeometry(0.06, 0.02, 6, 12), '#ff7fbf', 0, 0.84, 0.12)); // 리본 단 닭
    g.position.set(yard.x0 + 0.8 + (i % 2) * 1.4, 0, yard.z0 + 1 + i * 1.2);
    R.add(g);
    return { g, body, target: null, idle: Math.random() * 2, hop: 0 };
  };
  const chickens = [];
  const addChicken = (i) => {
    const c = makeChicken(i);
    chickens.push(c);
    const st = () => hold.chickens[i];
    addTarget(m, {
      type: 'chicken', pos: c.g.position, r: 1.3, obj: c.g,
      label: () => (st().petted ? `🐔 ${st().name} (오늘 쓰다듬었어요 💕)` : `🐔 ${st().name} 쓰다듬기`),
      act: (game) => {
        c.hop = 0.5;
        game.fx('harvest', c.g.position.clone().setY(0.8));
        if (st().petted) return game.toast(`🐔 ${st().name}: 꼬꼬댁~ 💕`);
        st().petted = true;
        game.toast(`🐔 ${st().name}가 좋아해요! 내일 큰 달걀을 낳을지도?`);
        game.changed();
      },
    });
  };
  hold.chickens.forEach((_, i) => addChicken(i));
  m.updaters.push((t, dt) => {
    for (const c of chickens) {
      const p = c.g.position;
      if (c.hop > 0) {
        c.hop = Math.max(0, c.hop - dt);
        c.body.position.y = Math.sin((1 - c.hop / 0.5) * Math.PI) * 0.25;
        continue;
      }
      if (c.idle > 0) {
        c.idle -= dt;
        c.body.rotation.x = Math.max(0, Math.sin(t * 5 + p.x)) * 0.5; // 모이 쪼기
        continue;
      }
      c.body.rotation.x = 0;
      if (!c.target) c.target = new THREE.Vector3(yard.x0 + 0.4 + Math.random() * (yard.x1 - yard.x0 - 0.8), 0, yard.z0 + 0.4 + Math.random() * (yard.z1 - yard.z0 - 0.8));
      const d = c.target.clone().sub(p);
      if (d.length() < 0.05) {
        c.target = null;
        c.idle = 1 + Math.random() * 3;
        continue;
      }
      d.normalize();
      p.addScaledVector(d, Math.min(dt * 0.9, p.distanceTo(c.target)));
      c.g.rotation.y = Math.atan2(d.x, d.z);
      c.body.position.y = Math.abs(Math.sin(t * 14)) * 0.05;
    }
  });
  addTarget(m, {
    type: 'coop', pos: new THREE.Vector3(-13.4, 0, -0.6), r: 1.5, obj: coop,
    label: () => {
      const n = (hold.nest.egg || 0) + (hold.nest.egg_big || 0);
      return n ? `🥚 달걀 줍기 (${n})` : `🐔 닭장 · 닭 ${hold.chickens.length}/${CHICKEN.max}`;
    },
    act: (game) => {
      const n = (hold.nest.egg || 0) + (hold.nest.egg_big || 0);
      if (n) {
        for (const id of ['egg', 'egg_big']) game.state.inv[id] = (game.state.inv[id] || 0) + (hold.nest[id] || 0);
        const big = hold.nest.egg_big || 0;
        hold.nest = { egg: 0, egg_big: 0 };
        refreshNest();
        game.fx('harvest', coop.position.clone().setY(1));
        game.toast(`🥚 달걀 ${n}개 주웠어요${big ? ` (큰 달걀 ${big}개!)` : ''}`);
        return game.changed();
      }
      game.mode = 'dialog';
      const full = hold.chickens.length >= CHICKEN.max;
      game.ui.dialog('🐔 꼬꼬 닭장', full ? `닭이 ${CHICKEN.max}마리 꽉 찼어요! 매일 와서 달걀 줍고 쓰다듬어 줘요 💕` : `닭을 데려올까요? (${CHICKEN.price}💰 · 지금 ${game.state.coins}💰)\n매일 달걀을 1개씩 낳고, 그날 쓰다듬어 주면 가끔 큰 달걀을 낳아요.`, [
        ...(full ? [] : [{
          label: `🐔 닭 데려오기 · ${CHICKEN.price}💰`,
          disabled: game.state.coins < CHICKEN.price,
          fn: async () => {
            const r = await pay(game, 'eco_buy', { sku: 'chicken', qty: 1 }, () => void (game.state.coins -= CHICKEN.price));
            if (r.error) return game.toast(r.msg);
            const i = hold.chickens.length;
            hold.chickens.push({ name: CHICKEN.names[i] || `꼬꼬${i + 1}`, petted: false });
            addChicken(i);
            game.endTalk();
            game.fx('harvest', chickens[i].g.position.clone().setY(0.8));
            game.toast(`🐔 ${hold.chickens[i].name}가 왔어요! 내일부터 달걀을 낳아요`);
            game.changed();
          },
        }]),
        { label: '다음에', fn: () => game.endTalk() },
      ]);
    },
  });
  refreshNest();
  const farmNewDay = m.newDay;
  m.newDay = (s) => {
    farmNewDay(s);
    for (const c of hold.chickens) {
      const big = c.petted && Math.random() < CHICKEN.bigChance;
      hold.nest[big ? 'egg_big' : 'egg'] = (hold.nest[big ? 'egg_big' : 'egg'] || 0) + 1;
      c.petted = false;
    }
    // 둥지엔 최대 닭 수 × 3개까지 쌓임
    const cap = Math.max(1, hold.chickens.length) * 3;
    while (hold.nest.egg + hold.nest.egg_big > cap) hold.nest.egg > 0 ? hold.nest.egg-- : hold.nest.egg_big--;
    refreshNest();
  };

  // 헛간 + 사일로
  const barn = new THREE.Group();
  barn.position.set(-12, 0, -9.5);
  barn.add(mesh(new THREE.BoxGeometry(4, 2.6, 3.4), '#ff8fa8', 0, 1.3, 0, { receive: true }));
  const roof = mesh(new THREE.CylinderGeometry(2.3, 2.3, 3.6, 3, 1), '#ffffff', 0, 3.1, 0);
  roof.rotation.set(Math.PI / 2, 0, Math.PI / 2);
  roof.scale.set(1, 1, 0.55);
  barn.add(roof);
  barn.add(mesh(new THREE.BoxGeometry(1.4, 1.8, 0.1), '#ffffff', 0, 0.9, 1.72));
  barn.add(mesh(new THREE.BoxGeometry(1.2, 0.08, 0.12), '#ff8fa8', 0, 0.9, 1.78));
  barn.add(mesh(new THREE.CylinderGeometry(0.9, 0.9, 4, 16), '#fff3c4', 2.8, 2, -0.4));
  barn.add(mesh(new THREE.SphereGeometry(0.9, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#ff7fbf', 2.8, 4, -0.4));
  R.add(barn);
  m.colliders.push({ x: -13, z: -9.5, r: 1.9 }, { x: -11, z: -9.5, r: 1.9 }, { x: -9.2, z: -9.9, r: 1 });

  // 풍차
  const mill = new THREE.Group();
  mill.position.set(13.5, 0, -10);
  mill.add(mesh(new THREE.CylinderGeometry(0.7, 1.1, 4, 8), '#fff6ea', 0, 2, 0));
  mill.add(mesh(new THREE.ConeGeometry(0.95, 1, 8), '#ff9ec4', 0, 4.5, 0));
  const blades = new THREE.Group();
  blades.position.set(0, 3.6, 1);
  for (let k = 0; k < 4; k++) {
    const b = mesh(new THREE.BoxGeometry(0.35, 2.2, 0.05), k % 2 ? '#ffffff' : '#ffd1e6', 0, 1.1, 0);
    const arm = new THREE.Group();
    arm.rotation.z = (k * Math.PI) / 2;
    arm.add(b);
    blades.add(arm);
  }
  mill.add(blades);
  R.add(mill);
  m.updaters.push((t) => (blades.rotation.z = t * 0.8));
  m.colliders.push({ x: 13.5, z: -10, r: 1.2 });

  // 연못
  const pond = new THREE.Mesh(new THREE.CircleGeometry(2.6, 28), new THREE.MeshToonMaterial({ color: '#8fdcff' }));
  pond.rotation.x = -Math.PI / 2;
  pond.position.set(-11.5, 0.02, 6.5);
  R.add(pond);
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    R.add(mesh(new THREE.DodecahedronGeometry(0.28), '#ddd6ee', -11.5 + Math.cos(a) * 2.75, 0.1, 6.5 + Math.sin(a) * 2.75));
  }
  const lily = mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.03, 12), '#7ccf8a', -11, 0.04, 6);
  R.add(lily, mesh(new THREE.SphereGeometry(0.1, 8, 6), '#ff9ec4', -11, 0.12, 6));
  m.colliders.push({ x: -11.5, z: 6.5, r: 2.7 });

  // 울타리 (경계 표시)
  const fenceLine = (x1, z1, x2, z2) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const n = Math.max(1, Math.round(len / 1.2));
    for (let i = 0; i <= n; i++) R.add(mesh(new THREE.BoxGeometry(0.14, 0.7, 0.14), '#fff6ea', x1 + ((x2 - x1) * i) / n, 0.35, z1 + ((z2 - z1) * i) / n));
    for (const y of [0.25, 0.52]) {
      const rail = mesh(new THREE.BoxGeometry(0.06, 0.08, len), '#fff6ea', (x1 + x2) / 2, y, (z1 + z2) / 2);
      rail.rotation.y = Math.atan2(x2 - x1, z2 - z1);
      R.add(rail);
    }
  };
  fenceLine(-17.3, -13.3, 17.3, -13.3);
  fenceLine(-17.3, -13.3, -17.3, 12.3);
  fenceLine(17.3, -13.3, 17.3, 12.3);
  fenceLine(-17.3, 12.3, -1.5, 12.3);
  fenceLine(1.5, 12.3, 17.3, 12.3);
  const sign = signBoard('갸루 농장', '#ff7fbf', '#ffffff');
  sign.position.set(2.6, 0, 10.4);
  R.add(sign);

  // 바깥 나무·꽃
  for (let i = 0; i < 46; i++) {
    const a = rand() * Math.PI * 2;
    const x = Math.cos(a) * (24 + rand() * 14), z = Math.sin(a) * (20 + rand() * 12);
    const t = tree(['#8fd694', '#ffb7d5', '#7ccf8a', '#ffd6a5'][i % 4], 0.9 + rand() * 0.5, rand() < 0.3);
    t.position.set(x, 0, z);
    R.add(t);
  }
  const fl = ['#ff8fc7', '#ffffff', '#ffe38a', '#c9a0ff'];
  for (let i = 0; i < 70; i++) {
    const x = -16 + rand() * 32, z = -12 + rand() * 23;
    if (x > -8.5 && x < 1.3 && z > -7 && z < 0.8) continue; // 밭
    if (x > 4.3 && x < 11.3 && z > -9 && z < 2.3) continue; // 과수원
    if (Math.abs(x) < 1.5 || (Math.abs(z - 2.5) < 1.2 && x > 0 && x < 8.5)) continue; // 길
    R.add(mesh(new THREE.SphereGeometry(0.08, 8, 6), fl[i % 4], x, 0.17, z, { cast: false }));
  }

  m.mini = {
    x0: -18, x1: 18, z0: -14, z1: 13,
    draw(ctx, P, sc) {
      ctx.fillStyle = '#9be08a';
      ctx.fillRect(0, 0, 999, 999);
      rect(ctx, P, -7.6, -6.8, -0.9, 0.4, '#c98a5e');
      rect(ctx, P, -14, -11.2, -10, -7.8, '#ff8fa8');
      circle(ctx, P(-11.5, 6.5), 2.6 * sc, '#8fdcff');
      for (const [x, z] of SPOTS) circle(ctx, P(x, z), 0.9 * sc, '#4fb83f');
    },
    icons: [[-4.2, -3.2, '🌱'], [7.8, -3.2, '🍎'], [-13.5, -1.2, '🐔'], [-12, -9.5, '🏠'], [13.5, -10, '🌬️']],
  };
  return m;
}

// ── 광산: 바위 캐서 광물 ───────────────────────────
export function mineMap(state) {
  const m = baseMap('mine');
  const R = m.root;
  const hold = state.maps.mine;
  const rand = rng(777);
  const floorMesh = ground(m, 80, 80, '#7a6b80');
  floorMesh.material = new THREE.MeshToonMaterial({ color: '#7a6b80' }); // 층마다 색이 달라서 따로
  const entry = new THREE.Group(); // 입구(1층)에만 있는 것: 나무 틀·레일·수레
  R.add(entry);
  m.clamp = rectClamp(-13.5, 13.5, -10.5, 9.5);
  m.spawn = new THREE.Vector3(0, 0, 8.3);
  m.sky = { bg: '#2b2333', fog: [16, 50], sun: 0.95, hemi: 0.95, sunColor: '#e6d8ff' };

  // 동굴 벽 (큰 바위로 둘러쌈)
  const wallRock = (x, z, s) => {
    const r = mesh(new THREE.DodecahedronGeometry(s), ['#4d4255', '#5a4d63', '#43394b'][Math.floor(rand() * 3)], x, s * 0.55, z);
    r.rotation.set(rand(), rand(), rand());
    R.add(r);
  };
  for (let x = -16; x <= 16; x += 2.2) { wallRock(x, -12.8 - rand(), 1.6 + rand()); }
  for (let z = -12; z <= 12; z += 2.2) { wallRock(-15.8 - rand(), z, 1.6 + rand()); wallRock(15.8 + rand(), z, 1.6 + rand()); }
  // 남쪽(카메라 쪽)은 낮은 바위만 — 시야를 가리지 않게
  for (const x of [-15, -12, -9, -6, -3.4, 3.4, 6, 9, 12, 15]) wallRock(x, 13 + rand() * 0.6, 0.7 + rand() * 0.5);
  // 종유석
  for (let i = 0; i < 18; i++) {
    const x = -13 + rand() * 26, z = -11.5 + rand() * 2;
    R.add(mesh(new THREE.ConeGeometry(0.3 + rand() * 0.3, 1 + rand() * 1.5, 7), '#6b5d70', x, 0.6, z));
  }
  // 입구 나무 틀
  const frame = new THREE.Group();
  frame.position.set(0, 0, 12);
  frame.add(mesh(new THREE.BoxGeometry(0.3, 2.4, 0.3), '#a0703f', -2.4, 1.2, 0));
  frame.add(mesh(new THREE.BoxGeometry(0.3, 2.4, 0.3), '#a0703f', 2.4, 1.2, 0));
  frame.add(mesh(new THREE.BoxGeometry(5.4, 0.35, 0.35), '#a0703f', 0, 2.4, 0));
  const ms = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.5), new THREE.MeshBasicMaterial({ map: signTexture('반짝 광산 ✦', '#9b6bff', '#ffffff'), side: THREE.DoubleSide }));
  ms.position.set(0, 2.4, -0.2);
  frame.add(ms);
  entry.add(frame);

  // 크리스탈 + 은은한 빛
  const crystal = (x, z, color) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const cm = new THREE.MeshBasicMaterial({ color });
    for (let k = 0; k < 5; k++) {
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), cm);
      c.scale.set(1, 2.4 + rand() * 1.5, 1);
      c.position.set((rand() - 0.5) * 0.7, 0.45, (rand() - 0.5) * 0.7);
      c.rotation.set((rand() - 0.5) * 0.6, rand() * 3, (rand() - 0.5) * 0.6);
      g.add(c);
    }
    R.add(g);
    m.colliders.push({ x, z, r: 0.6 });
    return g;
  };
  crystal(-12, -8.5, '#ff8fd8');
  crystal(12, -8, '#8fe8ff');
  crystal(-12.5, 3, '#c9a0ff');
  crystal(12.3, 4, '#ff8fd8');
  for (const [x, z, c] of [[-11, -7.5, '#ff6fd0'], [11, -7, '#6fd8ff']]) {
    const l = new THREE.PointLight(c, 14, 14, 1.4);
    l.position.set(x, 1.6, z);
    R.add(l);
  }
  // 랜턴
  const lamps = [];
  for (const [x, z] of [[-4.5, 6.5], [4.5, 6.5], [0, -6]]) {
    R.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 2, 8), '#a0703f', x, 1, z));
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), new THREE.MeshBasicMaterial({ color: '#ffe38a' }));
    bulb.position.set(x, 2.1, z);
    R.add(bulb);
    m.colliders.push({ x, z, r: 0.25 });
    const l = new THREE.PointLight('#ffcf7a', 10, 11, 1.3);
    l.position.set(x, 2.1, z);
    R.add(l);
    lamps.push(l);
  }
  m.updaters.push((t) => lamps.forEach((l, i) => (l.intensity = 10 + Math.sin(t * 3 + i * 2) * 0.8)));

  // 레일 + 광물 수레 (판매)
  for (let z = 4; z <= 11; z += 0.6) entry.add(mesh(new THREE.BoxGeometry(1.4, 0.06, 0.18), '#8a6a4a', 4.2, 0.03, z, { cast: false }));
  for (const x of [3.7, 4.7]) entry.add(mesh(new THREE.BoxGeometry(0.07, 0.08, 7.2), '#b8b8c8', x, 0.08, 7.5, { cast: false }));
  const cart = new THREE.Group();
  cart.position.set(4.2, 0, 7.2);
  cart.add(mesh(new THREE.BoxGeometry(1.3, 0.7, 1.6), '#ff7fbf', 0, 0.6, 0));
  cart.add(mesh(new THREE.BoxGeometry(1.1, 0.1, 1.4), '#5a4d63', 0, 0.92, 0));
  for (const [x, z] of [[-0.6, -0.5], [0.6, -0.5], [-0.6, 0.5], [0.6, 0.5]]) {
    const w = mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.1, 12), '#3a2a33', x, 0.2, z);
    w.rotation.z = Math.PI / 2;
    cart.add(w);
  }
  for (const c of ['#ffd54a', '#e8eef8', '#ff6fd0']) cart.add(mesh(new THREE.OctahedronGeometry(0.16), c, (rand() - 0.5) * 0.6, 1.05, (rand() - 0.5) * 0.8));
  entry.add(cart);
  const cartCol = { x: 4.2, z: 7.2, r: 0.95 };
  m.colliders.push(cartCol);

  // ── 층 시스템 (기획 04 3번): 1~10층, 층마다 바위 12개(매일 아침 다시 생김) ──
  // 바위 하나 밑에 사다리(→ 다음 층), 2층부터는 입구로 올라가는 밧줄, 1·5·10층에 엘리베이터
  const FLOORS = 10, PER_FLOOR = 12;
  if (!hold.broken || Array.isArray(hold.broken)) { hold.broken = {}; hold.hp = {}; } // 예전(한 층) 저장 정리
  hold.floor ||= 1;
  hold.elev ||= [1];

  // 밧줄(2층~) · 엘리베이터(1·5·10층)
  const rope = new THREE.Group();
  rope.position.set(-1.6, 0, 9.4);
  rope.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 4, 6), '#c98a5e', 0, 2, 0));
  for (let k = 0; k < 5; k++) rope.add(mesh(new THREE.TorusGeometry(0.09, 0.03, 6, 10), '#a0703f', 0, 0.5 + k * 0.7, 0));
  const ropeSign = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.35), new THREE.MeshBasicMaterial({ map: signTexture('⬆ 입구로', '#a0703f', '#ffffff'), side: THREE.DoubleSide }));
  ropeSign.position.set(0, 2.3, 0.15);
  rope.add(ropeSign);
  R.add(rope);
  const elev = new THREE.Group();
  elev.position.set(-5.2, 0, 8.4);
  elev.add(mesh(new THREE.BoxGeometry(1.8, 2.6, 1.6), '#c9a0ff', 0, 1.3, 0, { receive: true }));
  elev.add(mesh(new THREE.BoxGeometry(1.2, 2.0, 0.08), '#ffe38a', 0, 1.0, 0.82));
  elev.add(mesh(new THREE.BoxGeometry(0.06, 2.0, 0.1), '#9b6bff', 0, 1.0, 0.85));
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff7fbf' }));
  lamp.position.set(0, 2.45, 0.82);
  elev.add(lamp);
  const elevSign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.4), new THREE.MeshBasicMaterial({ map: signTexture('엘리베이터', '#9b6bff', '#ffffff'), side: THREE.DoubleSide }));
  elevSign.position.set(0, 2.95, 0.6);
  elev.add(elevSign);
  R.add(elev);
  const elevCol = { x: -5.2, z: 8.4, r: 1.05 };
  m.colliders.push(elevCol);
  m.updaters.push((t) => lamp.material.color.setHSL(0.9, 1, 0.6 + Math.sin(t * 4) * 0.15));

  // 광산 상인 코코 (1층 입구, 광물·원석 매입)
  const koko = createNPC(KOKO, R);

  // 층별 바위 자리 (층마다 모양이 다르게, 미리 계산)
  const staticCols = m.colliders.slice();
  const floorSpots = [];
  for (let f = 1; f <= FLOORS; f++) {
    const fr = rng(5000 + f * 97);
    const spots = [];
    for (let k = 0; spots.length < PER_FLOOR && k < 600; k++) {
      const x = -11.5 + fr() * 23, z = -9 + fr() * 14.5;
      if (Math.hypot(x, z - 8.5) < 3.5 || Math.hypot(x - 4.2, z - 7.2) < 2.5 || Math.hypot(x - 6.3, z - 6.2) < 2) continue;
      if (spots.some(([a, b]) => Math.hypot(a - x, b - z) < 2.4)) continue;
      if (staticCols.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 1.2)) continue;
      spots.push([x, z]);
    }
    floorSpots.push(spots);
  }

  // 그 층에서 나오는 광물 가중치 (돌은 전부, 구리 1~4, 은 4~7, 금 7~10, 큐빅 4~, 루비 8~ 드물게)
  const sparkleBuff = () => state.buff && state.buff.id === 'sparkle' && state.buff.day === state.day;
  const weightsFor = (f) => {
    const w = { ore_stone: 40 };
    if (f <= 4) w.ore_copper = 26;
    if (f >= 4 && f <= 7) w.ore_silver = 18;
    if (f >= 7) w.ore_gold = 16;
    if (f >= 4) w.ore_cubic = 6;
    if (f >= 8) w.ore_ruby = 2;
    if (sparkleBuff()) for (const g of ['ore_cubic', 'ore_ruby']) if (w[g]) w[g] *= 1.5;
    return w;
  };
  // 층·날짜로 정해지는 배치: 각 바위의 광물, 분홍 수정(반짝이는 바위, 층마다 0~1개), 사다리 숨은 바위
  const layout = (f) => {
    const r = rng(state.day * 7919 + f * 131 + 17);
    const w = weightsFor(f);
    const ids = Object.keys(w);
    const tot = ids.reduce((a, id) => a + w[id], 0);
    const types = floorSpots[f - 1].map(() => {
      let x = r() * tot;
      for (const id of ids) { x -= w[id]; if (x < 0) return id; }
      return ids[0];
    });
    const n = types.length;
    if (r() < (sparkleBuff() ? 0.95 : 0.65)) types[Math.floor(r() * n)] = 'ore_pink';
    let ladderAt = -1;
    if (f < FLOORS) {
      do ladderAt = Math.floor(r() * n); while (types[ladderAt] === 'ore_pink' && n > 1);
    }
    return { types, ladder: ladderAt };
  };

  const rocks = Array.from({ length: PER_FLOOR }, (_, i) => {
    const g = new THREE.Group();
    const body = mesh(new THREE.DodecahedronGeometry(0.62), '#9a8fa3', 0, 0.42, 0);
    body.scale.set(1, 0.8, 1);
    body.rotation.set(rand(), rand(), rand());
    g.add(body);
    const specks = new THREE.Group();
    g.add(specks);
    R.add(g);
    const col = { x: 0, z: 0, r: 0 };
    m.colliders.push(col);
    return { g, body, specks, col, shake: 0, i };
  });
  // 사다리 (부순 바위 자리에 구멍과 함께 나타남)
  const ladder = new THREE.Group();
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.75, 20), new THREE.MeshBasicMaterial({ color: '#1a1420' }));
  hole.rotation.x = -Math.PI / 2;
  hole.position.y = 0.02;
  ladder.add(hole);
  for (const x of [-0.3, 0.3]) ladder.add(mesh(new THREE.BoxGeometry(0.08, 0.08, 1.4), '#c98a5e', x, 0.13, 0));
  for (let k = 0; k < 5; k++) ladder.add(mesh(new THREE.BoxGeometry(0.6, 0.06, 0.08), '#e8c79a', 0, 0.15, -0.55 + k * 0.28));
  ladder.visible = false;
  R.add(ladder);

  let lay = null; // 지금 층 배치
  const brokenOf = (f) => (hold.broken[f] ||= []);
  const hpOf = (f) => (hold.hp[f] ||= {});
  const dress = (rk) => {
    const f = hold.floor;
    const spot = floorSpots[f - 1][rk.i];
    if (!spot) { rk.g.visible = false; rk.col.r = 0; return; }
    rk.g.position.set(spot[0], 0, spot[1]);
    rk.col.x = spot[0];
    rk.col.z = spot[1];
    const id = lay.types[rk.i];
    rk.type = id;
    rk.specks.traverse((o) => o.isMesh && o.geometry.dispose());
    rk.specks.clear();
    const cm = ORES[id].glow ? new THREE.MeshBasicMaterial({ color: ORES[id].color }) : mat(ORES[id].color);
    const n = id === 'ore_stone' ? 3 : id === 'ore_pink' ? 9 : 6;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + rk.i;
      const sp = new THREE.Mesh(new THREE.OctahedronGeometry(id === 'ore_stone' ? 0.1 : 0.13), cm);
      sp.position.set(Math.cos(a) * 0.5, 0.35 + (k % 3) * 0.14, Math.sin(a) * 0.5);
      sp.rotation.set(k, k * 2, 0);
      rk.specks.add(sp);
    }
    rk.body.material = mat(id === 'ore_pink' ? '#ffd1ec' : '#9a8fa3'); // 반짝이는 바위는 분홍빛
    const broken = brokenOf(f).includes(rk.i);
    rk.g.visible = !broken;
    rk.col.r = broken ? 0 : 0.62;
  };
  const showLadder = () => {
    const i = lay.ladder;
    ladder.visible = i >= 0 && brokenOf(hold.floor).includes(i);
    if (ladder.visible) ladder.position.copy(rocks[i].g.position);
  };
  // 층 바꾸기: 배치·조명·입구 물건·상인·이름
  m.setFloor = (f) => {
    hold.floor = THREE.MathUtils.clamp(f, 1, FLOORS);
    f = hold.floor;
    if (!hold.elev.includes(f) && (f === 5 || f === 10)) hold.elev.push(f);
    lay = layout(f);
    rocks.forEach(dress);
    showLadder();
    entry.visible = f === 1;
    cartCol.r = f === 1 ? 0.95 : 0;
    rope.visible = f > 1;
    elev.visible = hold.elev.length > 1 && (f === 1 || f === 5 || f === 10);
    elevCol.r = elev.visible ? 1.05 : 0;
    koko.group.visible = f === 1;
    m.npcs = f === 1 ? [koko] : [];
    // 깊을수록 어둡고 보랏빛
    const d = (f - 1) / (FLOORS - 1);
    floorMesh.material.color.set('#7a6b80').lerp(new THREE.Color('#4a3a5c'), d);
    m.sky.bg = '#' + new THREE.Color('#2b2333').lerp(new THREE.Color('#140f22'), d).getHexString();
    m.sky.fog = [16 - d * 4, 50 - d * 14];
    m.sky.sun = 0.95 - d * 0.25;
    m.name = `광산 ${f}층`;
  };
  m.onEnter = () => m.setFloor(1); // 월드맵으로 오면 항상 입구(1층)
  m.setFloor(hold.floor);

  // 행동 대상: 바위 · 사다리 · 밧줄 · 엘리베이터
  rocks.forEach((rk) => addTarget(m, {
    type: 'rock', pos: rk.g.position, r: 1.55, obj: rk.g,
    active: () => rk.g.visible && !brokenOf(hold.floor).includes(rk.i),
    label: () => (rk.type === 'ore_pink' ? '✨ 반짝이는 바위 캐기' : '⛏️ 바위 캐기'),
    act: (game) => {
      const f = hold.floor;
      if (brokenOf(f).includes(rk.i)) return;
      if (!game.useEnergy(ENERGY.mine)) return; // 💗 곡괭이질 1번 = 기력 2
      game.flashTool('pick');
      rk.shake = 0.35;
      game.fx('till', rk.g.position.clone().setY(0.4));
      const hp = (hpOf(f)[rk.i] ?? Math.max(1, ORES[rk.type].hp - (game.state.pick || 0))) - 1; // ⛏️ 업그레이드한 만큼 덜 쳐도 됨
      hpOf(f)[rk.i] = hp;
      if (hp > 0) return;
      brokenOf(f).push(rk.i);
      setTimeout(() => {
        rk.g.visible = false;
        rk.col.r = 0;
        showLadder();
      }, 180);
      const O = ORES[rk.type];
      game.state.inv[rk.type] = (game.state.inv[rk.type] || 0) + 1;
      game.fx('sparkle', rk.g.position.clone().setY(0.6));
      game.toast(`${O.emoji} ${O.name} 획득!${O.sell >= 50 ? ' 대박 레어템 💖' : ''}`);
      if (rk.i === lay.ladder) setTimeout(() => game.toast(`🪜 사다리 발견! ${f + 1}층으로 내려갈 수 있어요`), 500);
      game.changed();
    },
  }));
  addTarget(m, {
    type: 'ladder', pos: ladder.position, r: 1.4, obj: ladder,
    active: () => ladder.visible,
    label: () => `🪜 ${hold.floor + 1}층으로 내려가기`,
    act: (game) => game.goMineFloor(hold.floor + 1),
  });
  addTarget(m, {
    type: 'rope', pos: rope.position, r: 1.5, obj: rope,
    active: () => rope.visible,
    label: () => '⬆ 입구(1층)로 올라가기',
    act: (game) => game.goMineFloor(1),
  });
  addTarget(m, {
    type: 'elevator', pos: new THREE.Vector3(-5.2, 0, 9.4), r: 1.6, obj: elev,
    active: () => elev.visible,
    label: () => '🛗 엘리베이터',
    act: (game) => {
      game.mode = 'dialog';
      const opts = [...hold.elev].sort((a, b) => a - b).map((f) => ({
        label: f === hold.floor ? `${f}층 (지금 여기)` : `${f}층으로`,
        disabled: f === hold.floor,
        fn: () => { game.endTalk(); game.goMineFloor(f); },
      }));
      opts.push({ label: '안 탈래', fn: () => game.endTalk() });
      game.ui.dialog('🛗 엘리베이터', '한 번 가 본 5층·10층은 엘리베이터로 바로 갈 수 있어요', opts);
    },
  });
  m.updaters.push((t, dt) => {
    for (const rk of rocks) {
      if (rk.shake <= 0) continue;
      rk.shake = Math.max(0, rk.shake - dt);
      rk.body.position.x = Math.sin(rk.shake * 80) * 0.12 * rk.shake;
      rk.specks.position.x = rk.body.position.x;
    }
  });
  m.newDay = () => {
    hold.broken = {};
    hold.hp = {};
    m.setFloor(hold.floor);
  };

  m.mini = {
    x0: -15, x1: 15, z0: -12, z1: 11,
    draw(ctx, P) {
      ctx.fillStyle = '#43394b';
      ctx.fillRect(0, 0, 999, 999);
      rect(ctx, P, -13.8, -10.8, 13.8, 10.4, '#' + floorMesh.material.color.getHexString());
    },
    get icons() {
      const ic = [[-12, -8.5, '💎'], [12, -8, '💎']];
      if (hold.floor === 1) ic.push([6.3, 6.2, '💰'], [0, 10.8, '🚪']);
      else ic.push([-1.6, 9.4, '⬆️']);
      if (elev.visible) ic.push([-5.2, 8.4, '🛗']);
      return ic;
    },
    dots: () => {
      const d = rocks.filter((r) => r.g.visible).map((r) => [r.g.position.x, r.g.position.z, ORES[r.type].color]);
      if (ladder.visible) d.push([ladder.position.x, ladder.position.z, '#3a2a33']);
      return d;
    },
  };
  return m;
}

// ── 힐링캠프: 밤하늘 · 모닥불 · 통나무 의자 ─────────────
export function campMap(state) {
  const m = baseMap('camp');
  const R = m.root;
  const rand = rng(31337);
  ground(m, 140, 140, '#6fa86a');
  const lawn = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 0.02, 40), mat('#8cc77f'));
  lawn.position.y = 0.01;
  lawn.receiveShadow = true;
  R.add(lawn);
  m.clamp = circleClamp(16.5);
  m.spawn = new THREE.Vector3(0, 0, 8.5);
  m.sky = { bg: '#161443', fog: [22, 80], sun: 0.55, hemi: 0.55, sunColor: '#a9b8ff', night: true };
  m.fire = new THREE.Vector3(0, 0, 0);

  // 밤하늘: 별 + 달
  const N = 500, sp = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const a = rand() * Math.PI * 2, e = 0.08 + rand() * 1.4;
    sp[i * 3] = Math.cos(a) * Math.cos(e) * 95;
    sp[i * 3 + 1] = Math.sin(e) * 95;
    sp[i * 3 + 2] = Math.sin(a) * Math.cos(e) * 95;
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const starMat = new THREE.PointsMaterial({ color: '#ffffff', size: 0.9, fog: false, transparent: true });
  const stars = new THREE.Points(sg, starMat);
  R.add(stars);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(4, 24, 16), new THREE.MeshBasicMaterial({ color: '#fff6d0', fog: false }));
  moon.position.set(-35, 42, -70);
  R.add(moon);

  // 모닥불
  const fire = new THREE.Group();
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    fire.add(mesh(new THREE.DodecahedronGeometry(0.24), '#9a8fa3', Math.cos(a) * 0.9, 0.12, Math.sin(a) * 0.9));
  }
  for (let k = 0; k < 3; k++) {
    const lg = mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.3, 8), '#7a5236', 0, 0.2, 0);
    lg.rotation.set(Math.PI / 2 - 0.35, (k / 3) * Math.PI * 2, 0, 'YXZ');
    fire.add(lg);
  }
  const flameMat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false });
  const flames = [
    [0.42, 1.1, '#ff5a1f', 0.85, 0, 0],
    [0.3, 0.9, '#ff9a3c', 0.9, 0.12, 0.05],
    [0.28, 0.85, '#ff9a3c', 0.9, -0.12, -0.06],
    [0.18, 0.65, '#ffe38a', 0.95, 0, 0],
  ].map(([r, h, c, o, x, z]) => {
    const f = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10), flameMat(c, o));
    f.geometry.translate(0, h / 2, 0);
    f.position.set(x, 0.25, z);
    fire.add(f);
    return f;
  });
  // 불씨 파티클
  const EN = 60, ep = new Float32Array(EN * 3), ev = [];
  for (let i = 0; i < EN; i++) ev.push({ life: rand() * 2, sp: 0.6 + rand() * 0.8, ox: (rand() - 0.5) * 0.6, oz: (rand() - 0.5) * 0.6, ph: rand() * 6 });
  const eg = new THREE.BufferGeometry();
  eg.setAttribute('position', new THREE.BufferAttribute(ep, 3));
  const embers = new THREE.Points(eg, new THREE.PointsMaterial({ color: '#ffb347', size: 0.11, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  fire.add(embers);
  R.add(fire);
  const fireLight = new THREE.PointLight('#ff9a4a', 11, 16, 1.2);
  fireLight.position.set(0, 1.3, 0);
  R.add(fireLight);
  m.colliders.push({ x: 0, z: 0, r: 1.15 });
  m.updaters.push((t, dt) => {
    flames.forEach((f, k) => {
      const n = Math.sin(t * (11 + k * 3) + k) * 0.5 + Math.sin(t * (17 + k) + k * 2) * 0.5;
      f.scale.set(1 + n * 0.08, 1 + n * 0.22, 1 + n * 0.08);
      f.rotation.y = t * (0.6 + k * 0.3);
    });
    fireLight.intensity = 11 + Math.sin(t * 9) * 1.4 + Math.sin(t * 23) * 0.8 + Math.sin(t * 3.1) * 0.9; // 은은한 깜빡임
    for (let i = 0; i < EN; i++) {
      const e = ev[i];
      e.life += dt * e.sp * 0.6;
      if (e.life > 2) { e.life = 0; e.ox = (rand() - 0.5) * 0.6; e.oz = (rand() - 0.5) * 0.6; }
      ep[i * 3] = e.ox + Math.sin(t * 2 + e.ph) * 0.15 * e.life;
      ep[i * 3 + 1] = 0.4 + e.life * 1.3;
      ep[i * 3 + 2] = e.oz + Math.cos(t * 1.7 + e.ph) * 0.15 * e.life;
    }
    eg.attributes.position.needsUpdate = true;
    starMat.opacity = 0.75 + Math.sin(t * 1.3) * 0.2;
    stars.rotation.y = t * 0.004;
  });

  // 바베큐 꼬치 (구울 때만 보임)
  const skewer = new THREE.Group();
  skewer.position.set(0, 1.25, 0);
  const stick = mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.6, 6), '#c98a5e', 0, 0, 0);
  stick.rotation.z = Math.PI / 2;
  skewer.add(stick);
  const foodMat = new THREE.MeshToonMaterial({ color: '#ffffff' });
  for (const x of [-0.25, 0, 0.25]) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), foodMat);
    f.position.x = x;
    skewer.add(f);
  }
  skewer.visible = false;
  R.add(skewer);
  const raw = new THREE.Color(), cooked = new THREE.Color('#b0703f');
  m.setGrill = (color, prog = 0) => {
    skewer.visible = !!color;
    if (!color) return;
    raw.set(color);
    foodMat.color.copy(raw).lerp(cooked, Math.min(1, prog) * 0.45);
    if (prog > 1.5) foodMat.color.set('#3a2a22'); // 탄 음식
  };
  m.updaters.push((t) => (skewer.rotation.x = t * 2));

  // 통나무 의자 4개
  m.seats = [0.8, -0.8, Math.PI - 0.8, Math.PI + 0.8].map((ang, i) => {
    const pos = new THREE.Vector3(Math.sin(ang) * 2.8, 0, Math.cos(ang) * 2.8);
    const g = new THREE.Group();
    g.position.copy(pos);
    g.rotation.y = ang;
    const lg = mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.5, 12), '#9c6a46', 0, 0.28, 0);
    lg.rotation.z = Math.PI / 2;
    g.add(lg);
    for (const s of [-1, 1]) {
      const cap = mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.02, 12), '#e8c79a', 0.76 * s, 0.28, 0);
      cap.rotation.z = Math.PI / 2;
      g.add(cap);
    }
    R.add(g);
    m.colliders.push({ x: pos.x, z: pos.z, r: 0.45 });
    const seat = { pos, ang, i };
    addTarget(m, { type: 'seat', pos, r: 1.45, obj: g, label: () => '🪵 앉아서 불멍', act: (game) => game.sitAt(i) });
    return seat;
  });

  // 텐트 (여기서 자면 캠프에서 아침)
  const tent = new THREE.Group();
  tent.position.set(-6.5, 0, -4.5);
  tent.rotation.y = 0.9;
  const tb = mesh(new THREE.ConeGeometry(2, 2.4, 4), '#ffb3d9', 0, 1.2, 0);
  tb.rotation.y = Math.PI / 4;
  tent.add(tb);
  tent.add(mesh(new THREE.BoxGeometry(0.8, 1.2, 0.05), '#6b3a5a', 0, 0.6, 1.42));
  R.add(tent);
  m.colliders.push({ x: -6.5, z: -4.5, r: 1.6 });
  m.tentWake = new THREE.Vector3(-5.2, 0, -2.6);
  addTarget(m, { type: 'tent', pos: new THREE.Vector3(-5.6, 0, -3.3), r: 1.6, obj: tent, label: () => '💤 텐트에서 자기', act: (g) => g.askSleep('camp') });

  // 🎣 호숫가 (동쪽) + 나무 부두
  const lake = new THREE.Mesh(new THREE.CircleGeometry(3.4, 32), new THREE.MeshToonMaterial({ color: '#3d6fa8', transparent: true, opacity: 0.92 }));
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(9.6, 0.03, 3);
  R.add(lake);
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * Math.PI * 2;
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a)) - Math.PI) < 0.35) continue; // 부두 자리는 비움
    R.add(mesh(new THREE.DodecahedronGeometry(0.3), '#8f8597', 9.6 + Math.cos(a) * 3.55, 0.1, 3 + Math.sin(a) * 3.55));
  }
  const moonGlow = new THREE.Mesh(new THREE.CircleGeometry(0.6, 16), new THREE.MeshBasicMaterial({ color: '#fff6d0', transparent: true, opacity: 0.35 }));
  moonGlow.rotation.x = -Math.PI / 2;
  moonGlow.position.set(10.6, 0.04, 1.6);
  R.add(moonGlow);
  m.colliders.push({ x: 9.6, z: 3, r: 3.3 });
  for (let k = 0; k < 5; k++) R.add(mesh(new THREE.BoxGeometry(0.4, 0.08, 1.2), '#a0703f', 5.0 + k * 0.42, 0.06, 3, { receive: true }));
  for (const z of [2.45, 3.55]) R.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 6), '#7a5236', 6.9, 0.2, z));
  const fishSign = signBoard('낚시터', '#3d6fa8', '#ffffff', 1.4);
  fishSign.position.set(4.6, 0, 1.6);
  fishSign.rotation.y = Math.PI / 2;
  R.add(fishSign);
  m.fishSpot = new THREE.Vector3(6.3, 0, 3);
  m.fishFace = Math.PI / 2; // 동쪽(호수)을 봄
  // 찌 (낚시할 때만)
  const bobber = new THREE.Group();
  bobber.add(mesh(new THREE.SphereGeometry(0.09, 10, 8), '#ff4d4d', 0, 0.05, 0));
  bobber.add(mesh(new THREE.SphereGeometry(0.07, 10, 8), '#ffffff', 0, -0.02, 0));
  bobber.position.set(8.6, 0.05, 3);
  bobber.visible = false;
  R.add(bobber);
  const ripples = new THREE.Mesh(new THREE.RingGeometry(0.15, 0.22, 20), new THREE.MeshBasicMaterial({ color: '#bfe9ff', transparent: true, opacity: 0 }));
  ripples.rotation.x = -Math.PI / 2;
  ripples.position.set(8.6, 0.045, 3);
  R.add(ripples);
  // state: 'off' | 'wait' | 'bite'
  m.setBobber = (st) => {
    bobber.visible = st !== 'off';
    bobber.userData.st = st;
  };
  m.updaters.push((t) => {
    const st = bobber.userData.st;
    if (!bobber.visible) { ripples.material.opacity = 0; return; }
    if (st === 'bite') {
      bobber.position.y = 0.02 - Math.abs(Math.sin(t * 22)) * 0.12; // 쑥쑥 잠김
      ripples.scale.setScalar(1 + ((t * 3) % 1) * 2.5);
      ripples.material.opacity = 0.8 * (1 - ((t * 3) % 1));
    } else {
      bobber.position.y = 0.05 + Math.sin(t * 2.4) * 0.02;
      ripples.material.opacity = 0;
    }
  });
  addTarget(m, { type: 'fish', pos: m.fishSpot, r: 1.3, label: () => '🎣 낚시하기 (💗1)', act: (g) => g.startFishing() });

  // 🏪 소라 매점 (남서쪽)
  const stall = new THREE.Group();
  stall.position.set(-6.8, 0, 6.2);
  stall.rotation.y = Math.PI / 4;
  stall.add(mesh(new THREE.BoxGeometry(2.2, 0.9, 0.9), '#e8c79a', 0, 0.45, 0, { receive: true }));
  stall.add(mesh(new THREE.BoxGeometry(2.3, 0.07, 1.0), '#ff9a3c', 0, 0.92, 0));
  for (const [x, z] of [[-1.05, -0.4], [1.05, -0.4], [-1.05, 0.4], [1.05, 0.4]]) stall.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.1, 6), '#a0703f', x, 1.05, z));
  for (let i = 0; i < 5; i++) {
    const s = mesh(new THREE.BoxGeometry(0.46, 0.05, 1.3), i % 2 ? '#ffffff' : '#2f8f6a', -0.92 + i * 0.46, 2.15, 0.1);
    s.rotation.x = 0.25;
    stall.add(s);
  }
  for (let i = 0; i < 4; i++) stall.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.22, 10), ['#fff6f0', '#c9603f', '#ffd54a', '#ff9ec4'][i], -0.7 + i * 0.45, 1.06, 0));
  const shopSign = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.42), new THREE.MeshBasicMaterial({ map: signTexture('소라네 매점', '#2f8f6a', '#ffffff'), side: THREE.DoubleSide }));
  shopSign.position.set(0, 1.85, 0.75);
  shopSign.rotation.x = -0.2;
  stall.add(shopSign);
  const shopLight = new THREE.PointLight('#ffcf7a', 6, 8, 1.4);
  shopLight.position.set(0, 1.8, 0.6);
  stall.add(shopLight);
  R.add(stall);
  m.colliders.push({ x: -6.8, z: 6.2, r: 1.2 });
  const sora = createNPC(SORA, R);
  m.npcs = [sora];

  // 🛏️ 해먹 (북동쪽, 앉아서 쉬기 — 기력 조금씩)
  const ham = new THREE.Group();
  ham.position.set(8, 0, -5);
  for (const x of [-1.5, 1.5]) ham.add(mesh(new THREE.CylinderGeometry(0.12, 0.15, 1.8, 8), '#7a5236', x, 0.9, 0));
  const net = mesh(new THREE.SphereGeometry(1.4, 16, 8, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.38), '#ff9ec4', 0, 1.65, 0);
  net.scale.set(1.05, 0.7, 0.42);
  ham.add(net);
  ham.add(mesh(new THREE.BoxGeometry(0.5, 0.12, 0.3), '#ffffff', -0.5, 0.78, 0)); // 베개
  R.add(ham);
  m.colliders.push({ x: 6.5, z: -5, r: 0.25 }, { x: 9.5, z: -5, r: 0.25 });
  const hamSeat = { pos: new THREE.Vector3(8, 0, -4.6), ang: Math.atan2(8, -4.6), i: m.seats.length, hammock: true };
  m.seats.push(hamSeat);
  addTarget(m, { type: 'seat', pos: hamSeat.pos, r: 1.6, obj: ham, label: () => '🛏️ 해먹에서 쉬기', act: (game) => game.sitAt(hamSeat.i) });

  // ⭐ 별보기 언덕 (북쪽) + 별똥별
  const hill = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 0.25, 28), mat('#7fb87a'));
  hill.position.set(-1, 0.06, -10.5);
  hill.receiveShadow = true;
  R.add(hill);
  for (let k = 0; k < 14; k++) {
    const a = rand() * Math.PI * 2, r = 0.6 + rand() * 2;
    R.add(mesh(new THREE.SphereGeometry(0.06, 6, 5), ['#fff6d0', '#c9a0ff', '#ffffff'][k % 3], -1 + Math.cos(a) * r, 0.24, -10.5 + Math.sin(a) * r, { cast: false }));
  }
  const starSign = signBoard('별보기 언덕', '#3a3570', '#fff6d0', 1.6);
  starSign.position.set(1.6, 0, -8.4);
  R.add(starSign);
  m.hill = new THREE.Vector3(-1, 0, -10.5);
  // 별똥별: 하늘을 가로지르는 빛줄기 (21시 이후 몇 초~십몇 초마다)
  const streak = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.22, 4.5, 8), new THREE.MeshBasicMaterial({ color: '#fff6d0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  streak.visible = false;
  R.add(streak);
  const sh = { next: 3, life: 0, from: new THREE.Vector3(), to: new THREE.Vector3(), caught: false };
  m.star = sh;
  m.updaters.push((t, dt) => {
    const night = state.time >= STAR.fromHour * 60;
    if (sh.life > 0) {
      sh.life -= dt;
      const f = 1 - sh.life / STAR.show;
      streak.position.lerpVectors(sh.from, sh.to, f);
      streak.material.opacity = sh.caught ? 0 : Math.sin(f * Math.PI);
      if (sh.life <= 0) streak.visible = false;
      return;
    }
    if (!night) return;
    sh.next -= dt;
    if (sh.next > 0) return;
    sh.next = STAR.everyMin + Math.random() * (STAR.everyMax - STAR.everyMin);
    sh.life = STAR.show;
    sh.caught = false;
    // 위에서 내려다보는 카메라에도 보이게 언덕 위 낮은 하늘을 가로지름
    // (카메라 위 가장자리가 대략 "높이 4m·언덕 2m 뒤"라서 그 아래로 지나가야 화면에 보임)
    const dirx = Math.random() < 0.5 ? 1 : -1;
    sh.from.set(m.hill.x - 7 * dirx, 4.2, m.hill.z - 2.2 - Math.random());
    sh.to.set(m.hill.x + 6 * dirx, 2.4, m.hill.z + 0.3);
    const d = sh.to.clone().sub(sh.from).normalize();
    streak.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d);
    streak.visible = true;
  });
  m.starShowing = () => sh.life > 0 && !sh.caught;
  addTarget(m, {
    type: 'stargaze', pos: m.hill, r: 3.2, obj: hill,
    label: () => (m.starShowing() ? '🌠 별똥별! 지금 눌러요' : state.time >= STAR.fromHour * 60 ? '⭐ 별보기 (별똥별을 기다려요)' : `⭐ 별보기 언덕 (${STAR.fromHour}시부터 별똥별)`),
    act: (game) => game.catchStar(),
  });

  // 줄전구 (텐트 → 나무)
  const bulbs = [];
  for (let k = 0; k <= 10; k++) {
    const f = k / 10;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: ['#ffe38a', '#ff9ec4', '#bfe9ff'][k % 3] }));
    b.position.set(-6.5 + f * 12, 2.4 - Math.sin(f * Math.PI) * 0.6, -4.5 - f * 2);
    R.add(b);
    bulbs.push(b);
  }
  R.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6), '#7a5a43', 5.5, 1.2, -6.5));

  // 소나무 숲 + 반딧불
  for (let i = 0; i < 70; i++) {
    const a = rand() * Math.PI * 2, r = 13 + rand() * 20;
    const t = tree(['#2f6b4f', '#3d7a5a', '#285c45'][i % 3], 1.1 + rand() * 0.8, true);
    t.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    R.add(t);
    if (r < 17.5) m.colliders.push({ x: t.position.x, z: t.position.z, r: 0.5 });
  }
  const flies = [];
  const flyMat = new THREE.MeshBasicMaterial({ color: '#e6ff8a', transparent: true });
  for (let i = 0; i < 16; i++) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), flyMat);
    f.userData = { a: rand() * 6, r: 4 + rand() * 9, h: 0.6 + rand() * 1.6, s: 0.1 + rand() * 0.2 };
    R.add(f);
    flies.push(f);
  }
  m.updaters.push((t) => {
    for (const f of flies) {
      const u = f.userData, a = u.a + t * u.s;
      f.position.set(Math.cos(a) * u.r, u.h + Math.sin(t * 1.5 + u.a) * 0.3, Math.sin(a * 1.3) * u.r * 0.8);
    }
    flyMat.opacity = 0.6 + Math.sin(t * 4) * 0.35;
    bulbs.forEach((b, k) => b.scale.setScalar(1 + Math.sin(t * 2 + k) * 0.2));
  });

  m.mini = {
    x0: -18, x1: 18, z0: -18, z1: 18,
    draw(ctx, P, sc) {
      ctx.fillStyle = '#1f2c3a';
      ctx.fillRect(0, 0, 999, 999);
      circle(ctx, P(0, 0), 17 * sc, '#4f7f52');
      circle(ctx, P(0, 0), 9 * sc, '#6fa86a');
      for (const s of m.seats) circle(ctx, P(s.pos.x, s.pos.z), 0.6 * sc, '#c98a5e');
    },
    icons: [[0, 0, '🔥'], [-6.5, -4.5, '⛺'], [9.6, 3, '🎣'], [-6.8, 6.2, '🏪'], [8, -5, '🛏️'], [-1, -10.5, '⭐']],
  };
  return m;
}

// ── 미니맵 그리기 도우미 ───────────────────────────
function circle(ctx, [x, y], r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}
function rect(ctx, P, x0, z0, x1, z1, color) {
  const [a, b] = P(x0, z0), [c, d] = P(x1, z1);
  ctx.fillStyle = color;
  ctx.fillRect(a, b, c - a, d - b);
}
