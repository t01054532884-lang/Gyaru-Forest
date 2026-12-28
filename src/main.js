import * as THREE from 'three';
import { pinchZoom } from './pinchZoom.js';
import { A51_LIFT, A51 } from './avatar51Flag.js';
import { initGyaruShop } from './gyaruShop.js'; // 두 손가락 확대·축소 (기획 47번 · 1팀)
import './style.css';
import { SHOT1, shotState, shotLayout, runShot as runShot1 } from './shot.js'; // 📸 1팀 ?shot= 장면 (room·shop-*·erika-theme, 켜는 조건은 2팀 shotFlag.js)
import { buildWorld } from './world.js';
import { createAvatar, buildAvatar, animateAvatar, setHeld, CLOTHES, AVATAR_SCALE, DEFAULT_LOOK, FACE_SHAPES, bodyChanges, bodyOf, REMOVABLE, patternsOf, PATTERN_PLUS, PREMIUM_FACE_PRICE } from './avatar.js';
import { createNPCs, createNPC, updateNPCs } from './npcs.js';
import { residentDefs, initResidents } from './residents.js'; // 🏠 주민 갸루 4명 (기획 45 · 2팀)
import { talkTo } from './dialogue.js';
import { UI, formatTime } from './ui.js';
import { getObjective, stepText, stepEvent, stepBubble, nextReady, TUT_DONE, TUT_VERSION, migrateTutorial, GIFTS, CHECKLIST, CHAPTER } from './tutorial.js';
import { withDefault, normalizeMakeup, unlockPrice } from './face.js';
import { MakeupPanel } from './makeupPanel.js';
import { NailShop } from './nailShop.js';
import { ClothShop } from './clothShop.js';
import { FancyShop } from './fancyShop.js';
import { MapView } from './mapView.js';
import { ProfileCard } from './profileCard.js';
import { GardenUI } from './gardenUI.js';
import { setFaceScale, clothColorsOf } from './avatar.js';
// 💇 schema-47(올림머리 무료 1회) 적용되면 true 로 — 적용 전에 켜면 영수증은 0💰인데 서버는 값을 받음
const FREE_UPDO_LIVE = true; // schema-47 적용됨 (관리자팀 12/14)
import { setDollCamera } from './doll3d.js';
import { updateDollStage } from './dollStage.js';
import { startTrial, endTrial, trialActive, trialBlocked } from './trial.js';
import { loadGame, saveGame, newGame, resetGame } from './save.js';
import { OfflineNet } from './net.js';
import { startOnline, ENABLED as SERVER_ON } from './multiplayer.js';
import { NickUI } from './nick.js';
import { SettingsUI, graphicsLevel } from './settings.js';
import { Social } from './social.js';
import { Friends } from './friends.js';
import { textSprite, angleLerp, heartGeometry } from './util.js';
import { plazaMap, campMap } from './maps.js';
import { roomMap, RoomEditor, sanitizeRoom } from './room.js';
import { room2d, toRoom2D } from './room2d.js';
import { PhotoMode } from './photoMode.js';
import { HomeUI } from './home.js';
import { CHAR2D } from './paperdoll.js';
import { startLayout, startLayout2D, ROOM_ITEMS } from './roomItems.js';
import { VisitUI, GuestbookUI, RoomInfoUI, RoomBar } from './visit.js';
import { getRoom, saveRoom, roomsOnline, myUid, errText, VIS_TEXT, setRoomInfo } from './roomNet.js';
import { READY } from './tutorial.js';
import { RUBY_SHOWN } from './platform.js'; // 📱 iOS 앱은 💎 루비 소품 숨김 (2팀 12/23)
import { pay as ecoPay, applyEco, ecoState, ecoStart, ecoFirstLook, saveProgress, loadProgress, isOnline, claimFirst, claimAttendance, claimDailyFirst, wishToggle, myWishes, ecoErrText, claimSleepBonus, notDeployed, RUBY_BUY } from './eco.js';
import { initAds } from './ads.js';
import { initAdReward, offerDaily2x, refreshAdCounts } from './adReward.js';
import { initAttendance7 } from './attendance7.js';
import { loadServerFeatures } from './features.js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
import { MenuBar } from './menubar.js';
import { Phone } from './phone.js'; // 📱 갸루 폰 · 💬 DM · 👭 모임 (개발 2팀)
import { installPropFx } from './propFx.js'; // ✨ 신상 소품 특수 동작 (개발 2팀)
import { Minimap, TravelUI } from './minimap.js';
import { ambient } from './sfx.js';
import { Snow, snowOn } from './winter.js';
import { FeedUI, feedPost } from './feedUI.js';
import { updateBgm } from './bgm.js';
import { bbqIcon, gi } from './icons.js'; // 🖼️ 바베큐 메뉴 그림 · 소라 매점 아이콘
const SHOP_MODES = new Set(['clothshop', 'fancyshop', 'nailshop', 'makeup']); // 🎵 가게 안 곡 (c7)
import { SLEEP_BONUS } from './items.js';
import { CROPS, GRILL_SEC, BURN_SEC, FRUITS, EGGS, ENERGY, FOOD, BURNT_ENERGY, RECIPES, BUFFS, FISH, FISH_IDS, FISHING, FISH_RODS, STAR, CAMP_SHOP } from './items.js';
import { initCurrencyIcons } from './currency.js';
import { findWalkPath, pushOutBox } from './walkGrid.js'; // 🚶 마을 8방향 A* · 건물 네모 충돌 // 💰💎 재화 그림 (public/ui/ui-coin.png · ui-ruby.png 넣으면 자동으로 바뀜)
import { SHOT } from './shotFlag.js'; // 📸 스크린샷 장면 (test·admin ?shot=)
import { setRuby } from './ruby.js'; // 💎 루비 옷·세트 사면 서버가 돌려준 루비 숫자로 HUD 맞춤

const GAME_MIN_PER_SEC = 2; // 실제 1초 = 게임 2분 → 하루(06:00~02:00) 약 10분
const DAY_START = 6 * 60;
const DAY_END = 26 * 60;
const SPEED = 4.2;
const PLAYER_R = 0.4;
const S = AVATAR_SCALE; // 캐릭터 크기 배율
const TP_SEC = 5; // 텔레포트 카운트다운

// ── 렌더러 / 씬 ────────────────────────────────
const renderer = new THREE.WebGLRenderer({ antialias: true });
const MOBILE_GPU = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent); // 휴대폰은 그림자 지도 작게
// 🖼️ 3D 해상도 = 화면 픽셀 수 예산 안에서 기기 DPR 까지 (최대 2, 최소 1) — 폰은 화면이 작아서 '가볍게'도 2배로 또렷하게
//  (예전: 폰 자동 = 가볍게 = 해상도 1 → 아이폰 DPR 3 화면을 1/3 로 그려 손그림·간판·캐릭터가 뭉개짐, 제작자 12/14)
const PX_BUDGET = { low: 1.6e6, mid: 3.2e6, high: 6.5e6 };
function pixelRatioFor(level) {
  const fit = Math.sqrt((PX_BUDGET[level] || PX_BUDGET.mid) / Math.max(1, innerWidth * innerHeight));
  return Math.max(1, Math.min(devicePixelRatio || 1, 2, fit));
}
renderer.setPixelRatio(pixelRatioFor('mid'));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#bfe6ff');
scene.fog = new THREE.Fog('#bfe6ff', 45, 110);
const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 300);
setDollCamera(camera); // 🎎 2D 빌보드가 앞/뒤를 정할 때 씀

const hemi = new THREE.HemisphereLight('#fff0f8', '#9ad19a', 1.1);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffffff', 2.2);
sun.castShadow = true;
sun.shadow.mapSize.set(MOBILE_GPU ? 1024 : 2048, MOBILE_GPU ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 80 });
sun.shadow.bias = -0.0005;
scene.add(sun, sun.target);
// 꾸미기·메이크업 때 얼굴을 정면에서 비추는 조명
const faceLight = new THREE.DirectionalLight('#fff4f8', 0);
scene.add(faceLight, faceLight.target);

let state = SHOT1 ? shotState(newGame()) : loadGame() || newGame(); // 📸 보여주기 장면은 가짜 데모 저장 (이 기기 저장은 안 건드림)
state.makeup = normalizeMakeup(state.makeup); // 💄 예전 평평한 화장 저장 → 레이어 모양 (다시 결제 없음)
state.maps ||= {};
if (typeof state.energy !== 'number') state.energy = ENERGY.max;
for (const k of ['camp', 'room']) state.maps[k] ||= {};
// 🌷 기획 13번: 예전 섬 버전 밭·광산 저장은 안 씀 (가든은 서버에)
delete state.maps.farm;
delete state.maps.mine;
delete state.plots;
delete state.selectedSeed;
for (const k of Object.keys(state.inv || {})) if (k.startsWith('seed_')) delete state.inv[k];
// 🎀 리본룸 전환: 예전 튜토리얼 저장 옮기기 + 게임은 항상 내 방에서 시작
migrateTutorial(state);
state.wear.hand ??= null; // 예전 저장: 손 칸 (나나 곰인형 가방)
for (const k of ['dress', 'legs', 'neck', 'belt']) state.wear[k] ??= null; // 기획 23 W 새 칸: 원피스·양말·목/귀 · 🔗 기획 49 U1 벨트 (옛 저장 = 안 입음)
state.mapId = 'room';
state.pos = [0.5, 0, 2.5];

// ── 맵: 내 방 · 마을 · 힐링캠프 (농장·광산은 기획 13번대로 지움) ──────────
const plazaRoot = new THREE.Group();
const world = buildWorld(plazaRoot);
const npcs = createNPCs(plazaRoot);
for (const d of residentDefs()) npcs.push(createNPC(d, plazaRoot)); // 🏠 주민 갸루 (residents.js)
// 로딩 시간 줄이기: 처음엔 광장 + 지금 있는 맵만 만들고, 나머지는 처음 갈 때(텔레포트 페이드 중) 만든다.
// 안 만든 맵에서 지난 날은 state.maps[id].pendingDays에 세어 두었다가 만들 때 그만큼 newDay를 돌린다
const BUILDERS = { room: () => roomMap(state), camp: () => campMap(state) };
const MAPS = { plaza: plazaMap(plazaRoot, world, npcs) };
plazaRoot.visible = false;
scene.add(plazaRoot);
function getMap(id) {
  if (MAPS[id]) return MAPS[id];
  if (!BUILDERS[id]) return MAPS.plaza;
  const m = (MAPS[id] = BUILDERS[id]());
  m.root.visible = false;
  scene.add(m.root);
  const hold = state.maps[id];
  for (let d = 0; d < (hold.pendingDays || 0); d++) m.newDay(state);
  hold.pendingDays = 0;
  return m;
}
let cur = getMap(state.mapId);
if (SHOT1) cur.room = shotLayout(); // 📸 꾸민 데모 방
cur.root.visible = true;
state.mapId = cur.id;
const curNpcs = () => cur.npcs;
// 👆 콕 가이드가 3D NPC 머리 위를 짚을 때: 화면 사각형 (안 보이면 null → 말풍선만)
const _np = new THREE.Vector3();
function npcRect(id) {
  const n = curNpcs().find((x) => x.def.id === id);
  if (!n?.group.visible) return null;
  _np.copy(n.group.position).setY(n.group.position.y + 1.2).project(camera);
  if (_np.z > 1) return null;
  const x = (_np.x * 0.5 + 0.5) * innerWidth, y = (-_np.y * 0.5 + 0.5) * innerHeight;
  return { x: x - 34, y: y - 60, w: 68, h: 120 };
}

// 예전 작물 색 (캠프 바베큐 재료 색에만)
const SEED_COLOR = { strawberry: '#ff3d5a', carrot: '#ff9a3c', tulip: '#ff7fbf', potato: '#c99a5e', corn: '#ffd54a', paprika: '#ff3d3d' };
const player = createAvatar({ ...state.look });
const ROOM_AVATAR_SCALE = 0.68;
// 🧍 방 밖(마을·캠프·빌리지…)에서 나·다른 유저 = NPC 와 같은 크기 AVATAR_SCALE (제작자 12/24) — 39e7fec(11/30)부터 1 이었음
//   정식 주소에도 켬 (제작자 12/29 "모두 같은 크기로"). 끄려면 false
const TOWN_FULL_SIZE = true;
const TOWN_AVATAR_SCALE = TOWN_FULL_SIZE ? AVATAR_SCALE : 1;
player.position.set(...state.pos);
cur.clamp(player.position);
scene.add(player);
const snow = new Snow(scene, graphicsLevel() === 'low' ? 450 : 900);
// 채팅창(multiplayer.js가 만듦) 접기·펴기: 넓은 화면은 펴진 채로, 좁은 화면은 💬 알약으로 접어 둠
function setupChatBox() {
  const box = document.getElementById('chat');
  if (!box) return;
  document.body.classList.add('has-chat');
  const setOpen = (open) => {
    box.classList.toggle('collapsed', !open);
    document.body.classList.toggle('chat-open', open);
  };
  setOpen(innerWidth >= 1100);
  box.querySelector('.chat-head').addEventListener('click', () => setOpen(box.classList.contains('collapsed')));
  const input = box.querySelector('#chat-input');
  input.addEventListener('focus', () => setOpen(true)); // Enter로 입력 시작하면 자동으로 펴짐
}

// 처음엔 혼자 하기. 서버 설정(config.js)이 있고 닉네임이 등록돼 있으면 goOnline()이 OnlineNet으로 바꿈
let net = new OfflineNet();
let onlineStarted = false;
function goOnline() {
  if (onlineStarted) return;
  onlineStarted = true;
  // 다른 유저 아바타는 메인 씬에 올림 (맵을 옮기면 OnlineNet이 그 맵 방으로 다시 연결하고 목록을 비움)
  startOnline(scene, game)
    .then((n) => {
      net = n;
      // 서버는 있는데 연결이 안 됐으면(닉네임 아직 없음) ✏️ 닉네임 정하기 안내
      game.needNick = SERVER_ON && !n.opts;
      game.ui.updateNickChip?.();
      if (!n.opts) {
        onlineStarted = false;
        return;
      }
      setupChatBox();
      game.social.attach(n); // 👥 접속자 목록·신고·차단
      game.friends.attach(n); // 💗 친구
      attachRoomNet(n);
    })
    .catch((e) => {
      console.warn('온라인 연결 실패, 혼자 하기로 계속', e);
      onlineStarted = false;
    });
}

// 길 안내 목적지 표시 (목적지 위에서 통통) — 제작자 12/23 "도형같음" → 그림 public/ui/guide-pin.webp (늘 화면을 봄)
//   그림이 없거나 못 불러오면 예전 핑크 뿔 (안 터지게)
const marker = new THREE.Group();
{
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 4), new THREE.MeshBasicMaterial({ color: '#ff4fa0' }));
  cone.rotation.x = Math.PI;
  marker.add(cone);
  new THREE.TextureLoader().load('/ui/guide-pin.webp', (t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, alphaTest: 0.05, depthWrite: false }));
    sp.scale.set(0.8, 0.8, 1);
    sp.center.set(0.5, 0.035); // 아래 뾰족한 끝(그림 247/256줄) = 목적지 (그림 세션 c35f671)
    sp.renderOrder = 11;
    marker.remove(cone);
    marker.add(sp);
    marker.userData.sprite = true;
  }, undefined, () => {});
}
marker.visible = false;
scene.add(marker);

// 지도 길 안내 (game.guideTo) — game 객체보다 먼저 선언 (objective 가 처음부터 읽음)
let guideT = 0, mapGuide = null;

// ── 게임 공용 객체 (UI·대화가 이걸로 게임을 조작) ──
const game = {
  get state() { return state; },
  get mapId() { return cur.id; },
  get curMap() { return cur; },
  player,
  npcs,
  get net() { return net; },
  houseDoor: world.houseDoor,
  mode: 'start', // play | dialog | closet | makeup | bag | help | fade | start | worldmap | tp | camp
  talkingTo: null,
  lastTalkNpc: null,
  ui: null,
  toast: (m) => game.ui.toast(m),
  changed() {
    game.ui.updateHUD();
    game.save();
  },
  save() {
    if (SHOT1) return; // 📸 보여주기 장면(1팀 데모 저장)은 저장 안 함
    state.pos = [player.position.x, 0, player.position.z];
    state.mapId = cur.id;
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
      return it ? { id: it.id, color: it.color || CLOTHES[it.id]?.defColor, ...(it.pattern ? { pattern: it.pattern } : {}) } : null; // 🐆 46번 무늬 // 색 없이 받은 나나 세트는 원래 색
    };
    const makeup = game.makeupDraft || state.makeup;
    const expr = state.expr && state.expr !== 'basic' ? state.expr : undefined; // 😊 평소 표정 (가방에서 고름, 남에게도 이 얼굴로)
    // 🧖 온천에 들어가 있으면 수건 머리 (그림 C-3, paperdoll outfit.towel) — 머리 장식은 수건 아래라 뺌
    //   51 새 인형은 paperdoll51 이 수건일 때 머리 소품만 직접 숨김 → acc 그대로 (큐빅 네일 같은 손 소품이 같이 사라지던 것, 관리자 12/24)
    if (game.towelOn) return { ...look, makeup, top: worn('top'), bottom: worn('bottom'), dress: worn('dress'), shoes: worn('shoes'), legs: worn('legs'), belt: worn('belt'), acc: A51 ? worn('acc') : null, neck: worn('neck'), hand: worn('hand'), towel: true, expr };
    return { ...look, makeup, top: worn('top'), bottom: worn('bottom'), dress: worn('dress'), shoes: worn('shoes'), legs: worn('legs'), belt: worn('belt'), acc: worn('acc'), neck: worn('neck'), hand: worn('hand'), expr };
  },
  // 😊 평소 표정 고르기 (무료) — 마을·방·프로필 카드에서 보이는 내 얼굴
  setExpr(e) {
    state.expr = e === 'basic' ? undefined : e;
    game.refreshAvatar();
    game.changed();
  },
  // ── 메이크업 (세라 샵) ──
  makeupDraft: null,
  // 💄 독립 메이크업 패널 (makeupPanel.js) — 확대 화면에서만 얼굴 1024×896
  openMakeup() {
    game.mode = 'makeup';
    moveTarget = null;
    pickCloseDir(5.5); // 얼굴 카메라는 화면 크기에 따라 3~5m 뒤까지 감
    game.makeupDraft = withDefault(state.makeup);
    if (player.userData.tag) player.userData.tag.visible = false;
    setFaceScale(player, 2);
    game.refreshAvatar();
    game.makeupPanel.open({
      base: withDefault(state.makeup),
      onPreview: (m) => {
        game.makeupDraft = m;
        game.refreshAvatar();
      },
      onDone: (draft, used, total) => {
        game.makeupDraft = draft;
        game.closeMakeup(true, used, total);
      },
      onCancel: () => game.closeMakeup(false),
      // 🔒 해금 (기획 21번 2-3): 처음 한 번 100💰 → 계속 사용. 서버 eco_makeup_unlock, 혼자 하기면 이 기기
      unlocks: game.makeupUnlocks,
      onUnlock: (key) => game.unlockMakeup(key),
      // 첫 눈썹 바꾸기 1회 무료 (온라인에서 서버 claims 로 판단)
      // 서버가 있는 게임이면 닉네임 전에도 '첫 눈썹 무료'를 보여 줌 (결제는 닉네임 정한 뒤 서버가 0원 처리)
      freeBrow: game.serverOn && !game.claims['free:brow'],
    });
  },
  // 🔒 화장 옵션 해금 (기획 21번 2-3) — 화장 창·네일숍 같이 씀
  async unlockMakeup(key) {
    const [kind, ...rest] = key.split(':');
    const price = unlockPrice(key); // 렌즈 포인트 디자인 150, 나머지 100
    if (state.coins < price) return { error: 'no_money', msg: `💸 해금은 ${price}💰 — 가든에서 모아요` };
    const r = await ecoPay(game, 'eco_makeup_unlock', { kind, opt: rest.join(':') }, () => void (state.coins -= price));
    if (r.error && r.error !== 'owned') return r;
    game.makeupUnlocks.add(key);
    state.makeupUnlocks = [...game.makeupUnlocks];
    game.changed();
    return { ok: true };
  },
  // 👤 프로필 카드 (캐릭터 상세보기, 기획 11번 · 제작자 12/7) — who = { uid, nick, outfit? } / 비우면 나
  // 2팀 친구 목록·DM·Tab 에서도 이걸 부르면 됨. 같은 맵에 있는 사람이면 보이는 차림을 씀
  openProfile(who = {}) {
    if (who.uid && !who.outfit && net.peers) {
      const p = [...net.peers.values()].find((x) => x.uid === who.uid);
      if (p) {
        try {
          const { deco, ...look } = JSON.parse(p.outfitKey) || {};
          who = { ...who, outfit: look, nick: who.nick || p.nick };
        } catch {}
      }
    }
    return game.profileCard.open(who);
  },
  // 💅 네일숍 (제작자 12/7): 결제 = eco_makeup 의 nail 칸만 바꿔서 (시술비 makeup:nail, 지우기 무료)
  openNailShop() {
    if (game.nailShop.isOpen) return;
    game.mode = 'nailshop';
    moveTarget = null;
    game.nailShop.open({
      base: state.makeup,
      skin: game.outfit().skin, // 51 새 손(?a51=1)만 이 피부색으로 칠함 (3팀 f388a73 · 꺼짐이면 안 씀)
      gem: game.outfit().acc?.id === 'gem_nail', // 큐빅 네일을 끼고 있으면 네일숍 손에도 보임 (A51만)
      unlocks: game.makeupUnlocks,
      coins: () => state.coins,
      onUnlock: (key) => game.unlockMakeup(key),
      onPay: async (nail, cost) => {
        const draft = normalizeMakeup({ ...withDefault(state.makeup), nail });
        const r = await ecoPay(game, 'eco_makeup', { new_makeup: draft }, () => void (state.coins -= cost));
        if (r.error) return r;
        state.makeup = normalizeMakeup({ ...draft, ...(r.makeup || {}) });
        game.toast(cost ? `💅 리코: 짜잔~ 완성! 손끝까지 갸루 완성이다 💖 (${cost}💰)` : '💅 리코: 지우는 건 공짜야. 맨손도 귀여워!');
        fx('harvest', player.position.clone().setY(1.2));
        game.changed();
        return { ok: true };
      },
      onClose: () => {
        game.mode = 'play';
        game.refreshAvatar();
      },
    });
  },
  // 👗 미나 꾸미기샵 (제작자 12/11): 그림 목록 → 입어 보기(무료) → [사기] = 서버 eco_buy
  openClothShop(kind) {
    if (game.clothShop.isOpen) return;
    game.ui.closeDialog();
    game.mode = 'clothshop';
    moveTarget = null;
    game.clothShop.open({
      kind,
      outfit: () => game.outfit(),
      coins: () => state.coins,
      owned: (id, color, pattern) => state.items.some((i) => i.id === id && (pattern ? i.pattern === pattern : color == null || (i.color === color && !i.pattern))), // 🎨 기획 41: 색 있는 옷은 색까지 · 🐆 무늬 옷은 무늬까지
      onBuy: async (id, color, pattern = null) => {
        const c = CLOTHES[id];
        if (!c?.price) return { error: 'bad', msg: '파는 옷이 아니에요' };
        const cols = clothColorsOf(id); // 🎨 기획 41: 목록 밖 색·같은 색 또 사기는 서버도 거절 (schema-53)
        // 🐆 46번 무늬: 무늬 옷 = 흰 바탕 + 무늬 · 값 +20 · 같은 무늬 또 사기 ✕ (서버 schema-62 도 같은 검사)
        const pat = pattern && patternsOf(id)?.includes(pattern) ? pattern : null;
        const price = c.price + (pat ? PATTERN_PLUS : 0);
        if (pat) color = '#ffffff';
        if (pat && state.items.some((i) => i.id === id && i.pattern === pat)) return { error: 'owned', msg: '이미 가진 무늬예요 ✅' };
        if (!pat && cols && !cols.includes(color)) return { error: 'color', msg: '이 색은 이제 안 팔아요 · 다른 색을 골라 주세요' };
        if (!pat && cols && state.items.some((i) => i.id === id && i.color === color && !i.pattern)) return { error: 'owned', msg: '이미 가진 색이에요 ✅' };
        if (state.coins < price) return { error: 'no_money', msg: '앗 돈이 모자라~ 🥲' };
        const r = await ecoPay(game, 'eco_buy', { sku: `cloth:${id}`, qty: 1, color, ...(pat ? { pattern: pat } : {}) }, () => void (state.coins -= price));
        if (r.error) return r;
        if (r.item) game.addServerItem(r.item);
        else game.addItem(id, color, pat);
        fx('harvest', player.position.clone().setY(1.2));
        game.changed();
        return { ok: true };
      },
      // 🎁 루비 세트 (기획 49 7-3 · schema-67 ruby_shop_buy set:) + 💎 루비 옷 한 벌 (cloth:<id>, schema-64) — 서버만 (이 기기에서 흉내 안 냄) · 결과 items / item 을 가방에
      ruby: () => game.ruby, // 가진 루비 (모르면 undefined → 버튼은 서버가 판단)
      rubyBuy: async (sku) => {
        const r = await ecoPay(game, 'ruby_shop_buy', { sku }, () => ({ error: 'need_online' }));
        if (r.error) {
          if (notDeployed(r) || r.error === 'not_for_sale') return { error: 'ruby_not_ready', msg: '루비 결제는 곧 열려요' };
          if (r.error === 'owned') return { ...r, msg: sku.startsWith('set:') ? '이미 다 가진 세트예요' : '이미 가방에 있어요' };
          if (r.error === 'no_ruby') { if (typeof r.ruby === 'number') setRuby(game, r.ruby); return { ...r, msg: `루비가 모자라요 (지금 ${(r.ruby || 0).toLocaleString()} / ${r.price || ''})` }; }
          if (r.error === 'need_online') return { ...r, msg: '루비 구매는 서버에 연결되면 할 수 있어요' };
          return r;
        }
        if (typeof r.ruby === 'number') setRuby(game, r.ruby);
        for (const it of r.items || []) game.addServerItem(it);
        if (r.item?.id) game.addServerItem(r.item);
        fx('harvest', player.position.clone().setY(1.2));
        game.changed();
        return r;
      },
      onClose: () => {
        game.talkingTo = null;
        game.mode = 'play';
      },
    });
  },
  // 🎀 루루 팬시숍 (제작자 12/11): 방 소품 그림 카드 → 고르고 [사기] = 서버 eco_buy room:<code>
  async buyRoomItem(code) {
    const d = ROOM_ITEMS[code];
    if (d?.ruby) return game.buyRoomItemRuby(code); // 💎 루비 소품 (2팀 12/23)
    if (!d?.price) return { error: 'bad', msg: '파는 물건이 아니에요' };
    if (state.coins < d.price) return { error: 'no_money', msg: '앗 돈이 모자라~ 🥲' };
    const r = await ecoPay(game, 'eco_buy', { sku: `room:${code}`, qty: 1 }, () => void (state.coins -= d.price));
    if (r.error) return r;
    game.onRoomBought(code, r);
    fx('harvest', player.position.clone().setY(1.2));
    game.changed();
    game.claimFirst('first_buy');
    return { ok: true, msg: `🎉 ${d.name} 득템! 그 자리 그대로 내 방에 저장해요` };
  },
  // 💎 루비 소품 사기 (기획 50 라인스톤 화장대 💎25 · 2팀 12/23) — 서버 ruby_shop_buy 'room:<code>' (schema-64·70) · 이 기기에서 흉내 안 냄
  //   안내 말은 다른 루비 상품(테마·세트)과 같음: 곧 열려요 · 루비가 모자라요(지금 n / 값) · 서버에 연결되면
  async buyRoomItemRuby(code) {
    const d = ROOM_ITEMS[code];
    if (!d?.ruby || !RUBY_SHOWN) return { error: 'bad', msg: '파는 물건이 아니에요' };
    if (!RUBY_BUY) return { error: 'ruby_not_ready', msg: ecoErrText('ruby_not_ready') };
    const r = await ecoPay(game, 'ruby_shop_buy', { sku: `room:${code}` }, () => ({ error: 'need_online' }));
    if (r.error) {
      if (notDeployed(r) || r.error === 'not_for_sale') return { error: 'ruby_not_ready', msg: ecoErrText('ruby_not_ready') };
      if (r.error === 'no_ruby') return { ...r, msg: `💎 루비가 모자라요 (지금 ${(r.ruby || 0).toLocaleString()} / ${r.price || d.ruby})` };
      if (r.error === 'need_online') return { ...r, msg: '💎 루비 구매는 서버에 연결되면 할 수 있어요' };
      return r;
    }
    game.onRoomBought(code, r);
    fx('harvest', player.position.clone().setY(1.2));
    game.changed();
    return { ok: true, msg: `🎉 ${d.name} 득템! 그 자리 그대로 내 방에 저장해요` };
  },
  // ✨ 놓아 보기 (체험 모드, 12/13 승인): 팬시숍 → 내 방 꾸미기에 반투명 '체험 중'으로 3분 → [구매하기]면 그 자리 그대로 저장
  async tryRoomItem(code) {
    const d = ROOM_ITEMS[code];
    if (!d || !CHAR2D || (d.ruby && !RUBY_SHOWN)) return; // 📱 iOS 앱은 루비 소품 놓아 보기 없음
    game.fancyShop.close();
    if (cur.id !== 'room' || game.roomOwner) {
      game.goRoom?.();
      const until = Date.now() + 8000;
      while (Date.now() < until && !(cur.id === 'room' && !game.roomOwner && game.mode === 'play' && room2d.visible)) await new Promise((r) => setTimeout(r, 200));
    }
    if (!(cur.id === 'room' && !game.roomOwner && game.mode === 'play')) return game.toast('🏠 내 방에서 놓아 볼 수 있어요');
    const ok = await openDecor2D({ trial: code });
    if (!ok) return;
    startTrial({
      kind: 'furniture',
      id: code,
      name: d.name,
      ms: 3 * 60 * 1000,
      toast: game.toast,
      buyLabel: d.ruby ? `💎 ${d.ruby} 구매하기` : `💳 ${d.price}💰 구매하기`,
      onBuy: d.ruby ? rubyTwoTap(d, () => game.buyRoomItem(code)) : () => game.buyRoomItem(code),
      onBought: () => room2d.trialKeep(),
      onEnd: (why) => {
        if (!room2d.editing) return;
        const other = room2d.trialRemove();
        if (why === 'leave') return;
        if (!other) room2d.close(); // 체험만 했으면 꾸미기도 닫고
        if (why === 'stop' || why === 'time') setTimeout(() => game.mode === 'play' && game.openFancyShop(null, code), 300);
      },
    });
  },
  openFancyShop(kind, focus) {
    if (game.fancyShop.isOpen) return;
    game.ui.closeDialog();
    game.mode = 'fancyshop';
    moveTarget = null;
    game.fancyShop.open({
      kind,
      coins: () => state.coins,
      owned: (code) => game.roomOwned(code),
      wished: (code) => game.isWished(`room:${code}`),
      onWish: (code) => game.toggleWish(`room:${code}`, ROOM_ITEMS[code]?.name || '소품'),
      onBuy: (code) => game.buyRoomItem(code),
      onTry: (code) => game.tryRoomItem(code),
      code: focus,
      onClose: () => {
        game.talkingTo = null;
        game.mode = 'play';
      },
    });
  },
  // pay=true: 쓴 화장품 값 내고 저장 / false: 취소(원래 얼굴로)
  async closeMakeup(pay, used = [], total = 0) {
    if (pay) {
      if (total > state.coins) return game.toast('💸 돈이 모자라요! 몇 개 빼고 다시 해 봐요');
      const draft = normalizeMakeup(game.makeupDraft);
      draft.draw = draft.draw || ''; // 🖌️ 그린 눈매를 다 지웠으면 '' 로 보내야 서버도 지움 (기획 42)
      draft.stickerAt = draft.stickerAt || null; // 💗 스티커 처음 자리 = null (12/17)
      draft.stickerSize = draft.stickerSize || 0; // 💗 보통 = 0
      // 바꾼 게 없거나 지우기만이면(영수증 0줄) 서버 연결 전에도 그냥 닫기. 첫 눈썹 무료처럼 0💰라도 바꾼 게 있으면 닉네임부터
      const r = !used.length && !isOnline(game) ? { ok: true, local: true } : await ecoPay(game, 'eco_makeup', { new_makeup: draft }, () => void (state.coins -= total));
      if (r.error) return game.toast(r.msg);
      if (r.free_brow_used) game.claims['free:brow'] = true;
      state.makeup = normalizeMakeup({ ...draft, ...(r.makeup || {}) });
      game.toast(total ? `💄 화장품 ${used.length}개 · ${total}💰 결제 완료! 완전 예뻐 💖` : '💄 메이크업 완료!');
      fx('harvest', player.position.clone().setY(1.2));
    }
    game.makeupDraft = null;
    game.makeupPanel.close();
    setFaceScale(player, 1);
    if (player.userData.tag) player.userData.tag.visible = true;
    game.mode = 'play';
    game.refreshAvatar();
    game.changed();
  },
  refreshAvatar() {
    buildAvatar(player, game.outfit());
    updateDollStage(game.mode, game.outfit()); // 🎎 ?char=2d: 큰 정면 그림 (꾸미기·메이크업)
  },
  refreshNameTag() {
    if (player.userData.tag) {
      player.remove(player.userData.tag);
      player.userData.tag.material.map.dispose();
      player.userData.tag.material.dispose();
    }
    const tag = textSprite(state.name || '나', '', { scale: 0.8 });
    tag.position.y = 2.0 + A51_LIFT; // 51 새 인형(?a51=1)은 머리가 높아 이름표를 올림 (3팀 59d219d · 꺼짐이면 0)
    tag.visible = game.mode !== 'closet';
    player.add(tag);
    player.userData.tag = tag;
    game.ui?.updateHUD();
  },
  // 🎁 첫 경험 보상 (서버 claim_first, 한 번씩 · 합계 500). 서버가 조건 확인 → not_yet 이면 조용히 넘어감
  claims: {},
  async claimFirst(kind) {
    if (!isOnline(game) || game.claims['first:' + kind]) return;
    const r = await claimFirst(kind);
    if (r.error === 'already') game.claims['first:' + kind] = true;
    if (r.error) return;
    game.claims['first:' + kind] = true;
    applyEco(game, r);
    game.changed();
    const name = { first_prop: '첫 소품', first_save: '첫 저장', room_info: '방 소개', first_visit: '첫 이웃 방문', first_sticker: '첫 인사 스티커', first_outfit: '첫 코디', first_diary: '첫 다이어리', first_plant: '첫 씨앗 심기', first_harvest: '첫 수확', first_sell: '첫 납품', first_buy: '첫 구매' }[kind];
    game.toast(`🎁 ${name} 보상 +${r.amount}💰`);
    fx('coin', player.position.clone().setY(1.2));
  },
  // 🌞 하루 첫 활동 (방 저장·정원 수확 직후 자동): +80💰 + 🧪1, 월~일 중 5일째 +250 + 🧪3. 출석 도장과 같은 날짜 칸 (하루 둘 중 하나)
  async dailyFirst(kind) {
    if (!isOnline(game)) return;
    const today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10); // 한국 날짜
    if (state.daily?.date === today && state.daily.got) return;
    const r = await claimDailyFirst(kind);
    if (r.error) {
      if (r.error === 'already') state.daily = { ...(state.daily || {}), date: today, got: true };
      return;
    }
    state.daily = { date: today, got: true, weekDays: r.week_days || 0 };
    const st = await ecoState(); // 코인·영양제는 서버 값으로
    if (!st.error) applyEco(game, st);
    game.changed();
    game.toast(`🌞 오늘 첫 활동 +${r.amount}💰 · 🧪+${r.boosts_added || 1}${r.week_bonus ? ` · 이번 주 5일 달성! 🎉` : ` · 이번 주 ${r.week_days || 1}/5일`}`);
    offerDaily2x(r.amount, r.boosts_added || 1); // 📺 광고 보고 한 번 더 (기획 44, 광고 있는 판만)
    fx('coin', player.position.clone().setY(1.2));
  },
  // ☕ 순자 카페 출석 도장 (하루 80, 7일째 +250)
  async attendance() {
    if (!isOnline(game)) return { error: 'login', msg: '출석 도장은 서버에 연결되면 받을 수 있단다~' };
    const r = await claimAttendance();
    if (r.error === 'already') return { ...r, msg: `오늘 도장은 벌써 찍었단다~ 내일 또 오렴 ☕ (연속 ${r.streak || 1}일)` };
    if (r.error) return { ...r, msg: ecoErrText(r.error) };
    applyEco(game, r);
    game.changed();
    fx('coin', player.position.clone().setY(1.2));
    feedPost('attendance', { days: r.streak || 1 }); // 📰 새 소식 (서버 준비 전엔 조용히 넘어감)
    return r;
  },
  // 서버(eco_buy·eco_quest)가 만든 아이템 그대로 가방에
  addServerItem(it) {
    const item = { uid: it.uid, id: it.id, color: it.color || CLOTHES[it.id]?.color || '#ffffff', ...(it.pattern ? { pattern: it.pattern } : {}) };
    state.items.push(item);
    state.nextUid = Math.max(state.nextUid, item.uid + 1);
    return item;
  },
  addItem(id, color, pattern = null) {
    const it = { uid: state.nextUid++, id, color: color || CLOTHES[id].color || '#ffffff', ...(pattern ? { pattern } : {}) };
    state.items.push(it);
    return it;
  },
  equip(uid) {
    const it = state.items.find((i) => i.uid === uid);
    if (!it) return;
    const kind = CLOTHES[it.id]?.kind;
    if (!kind) return;
    if (state.wear[kind] === uid) {
      if (!REMOVABLE.has(kind)) return; // 옷은 다른 옷으로만 갈아입기 (액세서리·손·원피스·양말·목은 벗기 가능)
      state.wear[kind] = null;
    } else {
      state.wear[kind] = uid;
      if (kind === 'top' || kind === 'bottom') state.wear.dress = null; // 원피스 위에 상·하의를 고르면 원피스를 벗음
    }
    game.refreshAvatar();
    fx('harvest', player.position);
    game.changed();
    game.claimFirst('first_outfit');
  },
  // 손에 든 물건: 낚시할 땐 낚싯대, 그 밖엔 빈손 (예전 곡괭이·씨앗 주머니는 지움)
  updateHeld() {
    if (player.userData.swing > 0) return;
    setHeld(player, game.mode === 'fish' ? { type: 'rod' } : null);
  },
  toggleBag(show = game.mode !== 'bag') {
    if (show && game.mode !== 'play') return;
    if (!show && game.mode !== 'bag') return;
    game.mode = show ? 'bag' : 'play';
    moveTarget = null;
    document.body.classList.toggle('bag-open', show);
    game.ui.showBag(show);
    updateDollStage(game.mode, game.outfit()); // 🎎 2D: 가방 창 옆 큰 그림
  },
  // kind: 'first'(처음 만들기, 무료) | 'hair' | 'skin' | 'face' (샵, 유료)
  lookDraft: null,
  openCloset(kind = 'first') {
    game.mode = 'closet';
    if (player.userData.tag) player.userData.tag.visible = false;
    moveTarget = null;
    pickCloseDir(kind === 'face' ? 5.5 : 10); // 전신 보기는 세로 화면에서 멀리까지 물러남
    game.lookDraft = { ...DEFAULT_LOOK, ...state.look };
    // 새 캐릭터(51): 처음 만들기는 히메컷으로 시작 (제작자 12/29). DEFAULT_LOOK 은 'long' 그대로 — 서버 eco_first_look 이 그 값일 때만 첫 모습을 받음 (schema-52)
    if (A51 && kind === 'first' && !state.lookChosen && game.lookDraft.hairStyle === DEFAULT_LOOK.hairStyle) game.lookDraft.hairStyle = 'hime';
    game.ui.showCloset(true, kind);
    game.refreshAvatar();
  },
  // 💇 올림머리(판매 끝)인 사람 새 머리 1회 무료 — 온라인 서버 claims 'free:updo' 가 없을 때 (schema-47 적용 전엔 서버가 값을 받아서, 화면도 적용 확인 전엔 안 켬)
  freeUpdo() {
    return !!(game.serverOn && FREE_UPDO_LIVE && state.look?.hairStyle === 'updo' && !game.claims?.['free:updo']);
  },
  // 💎 프리미엄 얼굴형(600)을 살 수 있는지: 서버 가격표에 faceshape:diva 가 이 값으로 있을 때만 (schema-71 적용 전엔 옛 eco_body 가 300 만 받으므로 '곧 열려요')
  //   null = 아직 모름(읽는 중) · 새 아바타(A51)일 때만 읽음 → 기본 화면은 요청도 안 함
  premiumFace: null,
  premiumFaceReady() {
    return !!(A51 && game.serverOn && game.premiumFace === true);
  },
  async closeCloset(pay = true) {
    const kind = game.ui.closetKind;
    const fo = game.ui.firstOutfit;
    if (kind !== 'first' && pay) {
      const prem = FACE_SHAPES[game.lookDraft.faceShape]?.premium && state.look?.faceShape !== game.lookDraft.faceShape;
      if (prem && !game.premiumFaceReady()) return game.toast('프리미엄 얼굴형은 곧 열려요! 지금은 미리보기만 돼요');
      const ch = bodyChanges({ ...DEFAULT_LOOK, ...state.look }, game.lookDraft, { freeUpdo: game.freeUpdo() });
      const freeLook = Date.now() - (state.lookChosenAt || 0) < 24 * 3600 * 1000; // 서버: eco_start 후 24시간 0💰 (프리미엄 얼굴형은 무료 기간에도 값을 받음, schema-71)
      const paid = ch.reduce((a, c) => a + (freeLook && !c.premium ? 0 : c.price), 0); // 낼 값 (무료 기간엔 프리미엄 얼굴형만)
      if (paid > state.coins) return game.toast('💸 돈이 모자라요!');
      const draft = game.lookDraft;
      if (paid || ch.length) { // 0💰 변경(올림머리 무료 1회)도 서버 몸에 저장해야 함
        const nb = bodyOf(draft);
        const r = await ecoPay(game, 'eco_body', { new_body: nb }, () => void (state.coins -= paid));
        if (r.error) return game.toast(r.msg);
        if (r.free_updo_used) {
          game.claims['free:updo'] = true;
          game.toast('💇 올림머리 무료 바꾸기를 썼어요 ✨');
        }
        if (r.free_period) {
          state.look = draft;
          game.toast('💇 처음 24시간은 무료! 0💰로 바꿨어요 ✨');
          fx('harvest', player.position.clone().setY(1.5));
          return game.closeCloset(false);
        }
      }
      state.look = draft;
      if (paid) {
        game.toast(`✨ ${paid}💰 결제 완료! 완전 잘 어울려 💖`);
        fx('harvest', player.position.clone().setY(1.5));
      } else if (ch.length) fx('harvest', player.position.clone().setY(1.5));
    }
    if (kind === 'first' && state.lookChosen && game.ui.closetRepick) {
      // 💇 무료 다시 고르기: 서버 몸도 바꿈 (무료 기간이 아니면 서버가 거절 → 그대로)
      const d = game.lookDraft;
      const r = await ecoPay(game, 'eco_body', { new_body: bodyOf(d) }, () => {});
      if (r.error) return game.toast(r.msg || '지금은 다시 고를 수 없어요');
    }
    if (kind === 'first') state.look = game.lookDraft; // 처음 만든 몸으로 확정
    game.lookDraft = null;
    game.ui.showCloset(false);
    if (player.userData.tag) player.userData.tag.visible = true;
    game.mode = 'play';
    if (kind !== 'first') game.tutEvent('closet');
    if (fo) {
      // 첫 꾸미기 완성 → 입고 있는 기본 옷 3벌을 고른 색으로 (없으면 새로)
      for (const [slot, id] of [['top', 'tee'], ['bottom', 'skirt'], ['shoes', 'boots']]) {
        const worn = state.items.find((i) => i.uid === state.wear[slot] && i.id === id);
        if (worn) worn.color = fo[slot];
        else state.wear[slot] = game.addItem(id, fo[slot]).uid;
      }
      if (!state.lookChosen) state.lookChosenAt = Date.now();
      state.lookChosen = true;
      if (state.tut <= 1) state.tut = nextReady(2); // 튜토리얼 1(내 모습)은 여기서 끝
      game.toast('💖 완성! 기본 옷도 고른 색으로 바꿨어요');
      setTimeout(() => game.tutPrompt(), 1200);
      syncFirstLook(); // 닉네임을 먼저 정한 사람(이미 eco_start 함)은 여기서 서버에도 — 안 하면 남에겐 옛 모습
    }
    game.refreshAvatar();
    game.updateHeld();
    game.changed();
  },
  // ✏️ 닉네임 (방 먼저 → 온라인 기능 쓸 때 정하기)
  needNick: false,
  onNicknameSet(nick) {
    state.name = nick;
    game.needNick = false;
    game.refreshNameTag();
    game.ui.updateNickChip();
    game.changed();
    game.toast(`💗 ${nick}, 반가워! 이제 친구들과 만날 수 있어요`);
    goOnline();
    setTimeout(() => game.tutPrompt(), 1800);
  },
  // 지금 방 이름 (남의 방 들어가기 붙이면 주인 닉네임으로)
  roomTitle: () => `${game.roomOwnerName || state.name || '나'}의 룸`,
  roomVisText: () => VIS_TEXT[game.roomInfo?.visibility || 'private'],
  // 지도에서 고른 길 안내가 있으면 그게 먼저 (제작자 12/11)
  objective: () => (mapGuide && mapGuide.map === cur.id ? mapGuide : getObjective(game)),
  // 🗺️ 큰 지도 (미니맵 누르면): 가게 라벨 · 주민·친구 이름 · [🧭 길 안내]
  openMapView() {
    if (game.mode !== 'play' || !bigMap()) return game.openWorldMap();
    game.mode = 'mapview';
    moveTarget = null;
    game.tutEvent('map'); // 👆 튜토리얼 ③ 지도 열기 (45번)
    game.mapView.open({
      map: cur,
      me: () => ({ x: player.position.x, z: player.position.z, rot: player.rotation.y, look: game.outfit?.() }), // 👤 look = 지도 얼굴 배지 (2팀 12/23)
      people: peopleOnMap,
      onGuide: (x, z, label) => game.guideTo(x, z, label),
      onWorld: () => game.openWorldMap(),
      onClose: () => {
        if (game.mode === 'mapview') game.mode = 'play';
        setTimeout(() => game.tutPrompt(), 300); // ④ 모모 안내
      },
    });
  },
  // 🧭 길 안내: 그쪽으로 걸어가고, 위쪽 안내 버튼(방향 화살표·남은 m) + 목적지 위 화살표 + 내 발밑 바닥 화살표
  guideTo(x, z, label) {
    mapGuide = { map: cur.id, pos: new THREE.Vector3(x, 0, z), place: label, arriveDist: 2.6, where: 'map' };
    guideT = 0;
    if (game.mode === 'play') {
      walkTo(new THREE.Vector3(x, 0, z));
      pendingAct = null;
    }
    game.toast(`🧭 ${label}(으)로 길 안내 시작! 바닥 화살표를 따라가요`);
  },
  objectiveText: () => stepText(state.tut),
  // 튜토리얼 (기획 10번 7번 표): 다음 준비된 단계로, 다 끝나면 "마을에도 가 볼래?"
  tutAdvance(skipped, lead = '') { // lead: 앞에 붙일 한마디 (토스트를 하나로 — 2팀 토스 360 점검 12/18)
    if (state.tut < 1 || state.tut >= TUT_DONE) return;
    game.kok?.hide(); // 👆 콕 가이드 (③④) 닫기
    state.tut = nextReady(state.tut + 1);
    game.changed();
    if (state.tut >= TUT_DONE) return setTimeout(() => game.tutFinish(), 700);
    setTimeout(() => {
      game.toast(`${lead || (skipped ? '건너뛰었어요' : '잘했어요')} · 다음: ${stepText(state.tut)}`);
      game.tutPrompt();
    }, 600);
  },
  tutEvent(ev) {
    if (stepEvent(state.tut) === ev) game.tutAdvance();
  },
  tutSkip() {
    if (state.tut === 2) game.ui.closeDialog();
    if (state.tut === 9) state.gradPending = true; // ④ 건너뛰어도 졸업 선물은 나중에 모모한테 (45번 2장)
    game.tutAdvance(true);
  },
  // 단계마다 필요한 안내 (2: 내 방에 들어오면 시작 선물 상자)
  tutPrompt() {
    if (game.mode !== 'play') return;
    if (state.tut === 1) {
      game.mode = 'dialog';
      return game.ui.dialog('내 룸', '어서 와! 여기가 너의 룸이야!\n먼저 내 모습(피부·머리·기본 옷 색)을 골라 볼까? 처음 한 번은 무료야', [
        { label: '내 모습 고르기', fn: () => { game.endTalk(); game.openCloset('first'); } },
        { label: '나중에', fn: () => { game.endTalk(); game.tutAdvance(true); } },
      ]);
    }
    // ② 🎁 선물 3개 (내 룸): 하나씩 열기 → 꾸미기 안내
    if (state.tut === 2 && cur.id === 'room' && !game.roomOwner) return openGift(0);
    if (state.tut === 3 && cur.id === 'room' && !game.roomOwner) {
      game.mode = 'dialog';
      return game.ui.dialog('꾸미기', `${stepBubble(3)}\n위 [꾸미기]를 눌러 하트 책상을 놓고, 하트 스탠드를 책상 위에 올려 봐`, [
        { label: '꾸미기 열기', fn: () => { game.endTalk(); game.openDecor(); } },
        { label: '건너뛰기', fn: () => { game.endTalk(); game.tutAdvance(true); } },
      ]);
    }
    // ② 👗 옷 입기 (45번 2장): 에리카 코디에서 아무 옷 하나 입어 보기 (체험 · 무료) — 📸 방 사진은 처음 해 보기로 옮김
    if (state.tut === 5) {
      game.mode = 'dialog';
      return game.ui.dialog('첫 10분 2/4 · 옷 입기', `${stepBubble(5)}\n에리카 코디에서 [입어 보기]를 눌러 봐 — 60초 동안 입어 볼 수 있어`, [
        { label: '에리카 코디 보기', fn: () => { game.endTalk(); game.openErikaCoord?.(); } },
        { label: '건너뛰기', fn: () => { game.endTalk(); game.tutAdvance(true); } },
      ]);
    }
    // ③ 🏘️ 빌리지 구경: 아래 [빌리지] → [마을 가기] → 주민 코디 → 지도 (👆 콕 가이드)
    const kok = (o) => game.kok?.show({ step: CHAPTER(state.tut), total: 4, onSkip: () => game.tutSkip(), ...o });
    if (state.tut >= TUT_DONE) return; // 졸업 뒤엔 콕 안내 없음 (12/18: 10단계에서도 '빌리지에서 이어서 하자'가 뜨던 것)
    if (state.tut >= 6 && document.getElementById('erika-coord')) return; // 코디 카드가 떠 있으면 닫힌 뒤에 (erikaCoord close → tutPrompt) — 콕이 카드 위에 겹치던 것 (2팀 12/18)
    if (state.tut === 6 && cur.id === 'plaza') return game.tutEvent('village');
    if (state.tut >= 6 && cur.id !== 'plaza') {
      // ③④ 도중에 방에서 다시 시작해도 (게임은 늘 방에서 시작) 빌리지로 안내
      const t = state.tut;
      return kok({ target: 'bar.village', text: t === 6 ? stepBubble(6) : '빌리지에서 이어서 하자!', onTap: () => setTimeout(() => state.tut === t && cur.id !== 'plaza' && kok({ target: 'village.go', text: '[마을 가기]를 눌러!' }), 250) });
    }
    if (cur.id !== 'plaza') return;
    if (state.tut === 7) return kok({ target: () => npcRect('res_momo'), dim: false, text: `${stepBubble(7)} (가까이 가서 누르고 → [코디 보기])` });
    if (state.tut === 8) return kok({ target: document.getElementById('minimap-btn'), dim: false, text: stepBubble(8) });
    // ④ 🎁 졸업 선물: 모모 머리 위 → 말 걸면 residents.js 가 상자 + 옷 고르기
    if (state.tut === 9) return kok({ target: () => npcRect('res_momo'), dim: false, text: `${stepBubble(9)} (모모한테 가서 말 걸기)` });
  },
  // 🎉 튜토리얼 끝 축하 창 (45번 4-A-1 #1): 마지막 단계(사진)는 사진 창이 열린 채 끝나서 축하 창이 뒤로 숨고 토스트만 떴음
  // → '내려받았어요' 글을 잠깐 보여 준 뒤 사진 창을 닫고, 다른 창(꾸미기·옷장 등)이 열려 있으면 닫힐 때까지 기다렸다가 띄움 · [🏘️ 마을 구경] 먼저
  tutFinish() {
    renderChecklist();
    const show = () => {
      game.mode = 'dialog';
      const inV = cur.id === 'plaza'; // v6: 보통 빌리지에서 모모 졸업 선물로 끝남
      game.ui.dialog('첫 10분 졸업!', `${inV ? '이제 빌리지를 마음껏 돌아다녀 봐! 가게·이웃·광장이 기다리고 있어' : '이제 마을에 나가 볼까? 가게·이웃·광장이 기다리고 있어'}\n왼쪽 [처음 해 보기]에 방 사진·정원·눈썹·쇼핑·이웃 구경도 있어. 하면 💰 보상도 받아`, inV ? [
        { label: '좋아!', fn: () => game.endTalk() },
      ] : [
        { label: '마을 구경', fn: () => { game.endTalk(); game.goVillage(); } },
        { label: '방에 더 있을래', fn: () => game.endTalk() },
      ]);
    };
    const t0 = Date.now();
    const wait = () => {
      if (game.photo?.el) game.photo.close(); // 저장은 이미 끝남 (onSaved → 여기)
      if (game.mode === 'play' && !document.body.classList.contains('photo-open')) return game.graduationGift(show); // 🎁 졸업 선물 먼저 (받았거나 서버 준비 전이면 바로 축하 창) — 2팀 ④ 모모 연출이 오면 그쪽으로
      if (Date.now() - t0 > 10 * 60 * 1000) return game.toast('다 했어! 이제 하고 싶은 거 골라서 해 봐! (처음 해 보기)');
      setTimeout(wait, 400); // 꾸미기·옷장 등은 닫을 때까지 (닫으면 바로 축하 창)
    };
    setTimeout(wait, 900);
  },
  // 💇 튜토리얼이 끝날 때까지(또는 처음 고른 뒤 24시간) 외모 무료 다시 고르기 (18번 B — 서버 eco_body 가 같은 기준으로 무료)
  canRepickLook() {
    return !!state.lookChosen && (state.tut < TUT_DONE || Date.now() - (state.lookChosenAt || 0) < 24 * 3600 * 1000);
  },
  followGuide() {
    if (game.mode !== 'play') return;
    const obj = game.objective();
    if (!obj?.pos) return;
    const dest = new THREE.Vector3(obj.pos.x, 0, obj.pos.z);
    walkTo(dest, !!obj.npc);
    pendingAct = obj.npc ? { npc: obj.npc } : null;
  },
  startTalk(npc) {
    game.mode = 'dialog';
    game.talkingTo = npc;
    game.lastTalkNpc = npc;
    moveTarget = null;
    pendingAct = null;
    const p = npc.group.position;
    if (TOWN_FULL_SIZE) sideStepFrom(npc); // 🧍 너무 가까우면(1.0 안) 옆으로 살짝 비켜 섬 — 커진 캐릭터가 주민 그림에 가려지지 않게 (제작자 12/24)
    player.rotation.y = Math.atan2(p.x - player.position.x, p.z - player.position.z);
    talkTo(npc, game);
  },
  // 👗 옷가게 입어 보기: 지금 모습 + 고른 옷 한 벌 → 큰 그림 (null 이면 닫기)
  previewOutfit(part) {
    if (!part) return updateDollStage(game.mode, game.outfit());
    const o = { ...game.outfit(), [part.kind]: { id: part.id, color: part.color } };
    if (part.kind === 'top' || part.kind === 'bottom') o.dress = null; // 원피스 입은 채 상·하의 입어 보기
    updateDollStage('tryon', o);
  },
  endTalk() {
    game.previewOutfit(null);
    game.ui.closeDialog();
    game.talkingTo = null;
    game.mode = 'play';
  },
  interact(tg = target) {
    if (game.mode !== 'play' || !tg) return;
    if (tg.type === 'npc') game.startTalk(tg.npc);
    else if (tg.t) tg.t.act(game);
  },
  askSleep(where = 'home') {
    game.mode = 'dialog';
    // 제작자 12/13: '내 방' = 내 홈피(2D 룸)에서만 쓰는 말. 자는 곳은 내 방 침대(room) · 캠프 🏕️ 베이스캠프(camp)
    const title = where === 'camp' ? '🏕️ 베이스캠프' : '🛏️ 내 방 침대';
    game.ui.dialog(title, `지금 ${state.day}일째 ${formatTime(state.time)}이에요. 오늘은 이만 잘까요?`, [
      { label: '잘래 💤', fn: () => sleep(false, where) },
      { label: where === 'room' ? '더 누워 있을래' : '더 놀래', fn: () => game.endTalk() },
    ]);
  },
  // 🏠 내 방 ↔ 🏘️ 마을 (내 방이라 5초 카운트다운 없이 바로). 남의 방에서 [🏠 내 방] = 귀가
  goRoom() {
    if (game.mode !== 'play' || (cur.id === 'room' && !game.roomOwner)) return;
    game.mode = 'fade';
    game.ui.fade(() => {
      leaveOtherRoom();
      switchMap('room', null, null, true);
    }, () => (game.mode = 'play'));
  },
  // 🚕 홈피 테마 버튼 → 하우스 메이커 샵 앞으로 (옛 갸루 부동산) (기획 25 5-3, 제작자 12/14: 테마는 부동산에서만 삼, 가진 테마 바꾸기는 홈피 그대로)
  askRealty() {
    if (game.roomOwner) return; // 남의 방 구경 중엔 안 함
    game.mode = 'dialog';
    game.ui.dialog('🏠 하우스 메이커 샵', '하우스 메이커 샵으로 이동할까요? 방 테마·방 넓히기는 하우스 메이커 샵에서 구경하고 살 수 있어요.', [
      { label: '샵으로 이동하기', fn: () => { game.endTalk(); game.goRealty(); } },
      { label: '그대로 두기', fn: () => game.endTalk() },
    ]);
  },
  goRealty() {
    const kira = MAPS.plaza.npcs.find((n) => n.def.id === 'kira');
    const door = world.city?.realtyDoor || kira?.group.position; // 섬(?island=1)이면 임시 부동산 = 키라 앞
    if (!door) return game.goVillage(true);
    const pos = new THREE.Vector3(door.x, 0, door.z + (world.city ? 1.0 : 1.4));
    const hello = () => {
      game.mode = 'play';
      game.toast('🏠 키라: 어서 와~ 방 보러 왔구나? 키라나 하우스 메이커 샵 건물을 눌러 봐! ✨');
    };
    if (cur.id === 'plaza') {
      player.position.copy(pos);
      player.rotation.y = Math.PI; // 문(북쪽)을 보고 섬
      moveTarget = null;
      waypoints = [];
      return hello();
    }
    game.panel?.close();
    game.mode = 'fade';
    game.ui.fade(() => {
      leaveOtherRoom();
      switchMap('plaza', pos, Math.PI, true);
    }, hello);
  },
  // 📐 방 넓히기 (기획 25 5-2, 서버 schema-41 eco_room_expand) — 성공하면 방 크기·버전을 서버 값으로
  async expandRoom(step, via = 'coin') { // via = 'coin' | 'ruby' (💎 schema-64)
    const r = await ecoPay(game, 'eco_room_expand', { step, pay: via }, () => ({ error: 'need_online' }));
    if (!r.ok) {
      if (/eco_room_expand|function|schema/i.test(r.error || '')) return { error: 'not_ready', msg: '방 넓히기는 곧 열려! 조금만 기다려 줘 📐' }; // 서버 SQL 적용 전
      if (via === 'ruby' && r.error === 'ruby_not_ready') return { error: r.error, msg: '루비로 넓히기는 곧 열려! 조금만 기다려 줘 💎' }; // schema-64 적용 전
      return r;
    }
    game.myRoomInfo = { ...(game.myRoomInfo || {}), room_size: r.size, version: r.version };
    if (!game.roomOwner) game.roomInfo = game.myRoomInfo;
    getMap('room').version = r.version;
    game.roomPreview = 0;
    return r;
  },
  // 🏠 모델하우스: 내 방을 넓힌 크기로 1분 미리 보기 (무료 · 저장 안 함 · 사기 전 체험 규칙)
  previewRoomSize(n) {
    clearTimeout(game.roomPreviewT);
    game.roomPreview = n;
    game.toast(`🏠 모델하우스: ${n}×${n} 방 미리 보기 (1분) — 소품은 지금 자리 그대로예요`);
    game.roomPreviewT = setTimeout(() => {
      game.roomPreview = 0;
      if (cur.id === 'room' && !game.roomOwner) game.toast('🏠 모델하우스 미리 보기가 끝났어요 — 넓히기는 하우스 메이커 샵 키라에게!');
    }, 60000);
    if (cur.id !== 'room' || game.roomOwner) game.goRoom();
  },
  goVillage(force) {
    if (!force && (game.mode !== 'play' || cur.id === 'plaza')) return;
    game.panel?.close();
    game.mode = 'fade';
    game.ui.fade(() => {
      leaveOtherRoom();
      switchMap('plaza', null, null, true);
    }, () => (game.mode = 'play'));
  },
  openDecor() {
    if (cur.id !== 'room' || game.roomOwner) return;
    if (CHAR2D) return openDecor2D();
    game.roomEditor ||= new RoomEditor(game, cur, { camera, canvas: renderer.domElement, onSave: saveMyRoom });
    game.roomEditor.open();
  },
  // ── 💞 방 구경 · 남의 방 ──
  roomOwner: null, // 지금 보고 있는 남의 방 주인 uid (내 방·마을이면 null)
  roomOwnerName: null,
  roomInfo: null, // 지금 방 get_room 결과
  myRoomInfo: null,
  myUid: null,
  openVisit() {
    game.visitUI.open();
  },
  async visitRoom(owner, nick) {
    if (owner === game.myUid) return game.goRoom();
    if (game.mode !== 'play') return;
    game.mode = 'fade';
    const [r, online] = await Promise.all([getRoom(owner), roomsOnline()]);
    if (!r) {
      game.mode = 'play';
      return game.toast('들어갈 수 없는 방이에요 (친구만·비공개이거나 없어진 방)');
    }
    if ((online[owner] || 0) >= 8) {
      game.mode = 'play';
      return game.toast('👥 지금 8명이 가득 찼어요 — 다른 방을 구경해 봐요');
    }
    game.ui.fade(() => {
      const room = getMap('room');
      if (!game.roomOwner) game.myLayout = room.room; // 내 배치 보관
      game.roomOwner = owner;
      game.roomOwnerName = r.nick || nick || '친구';
      game.roomInfo = r;
      room.room = prepLayout(r.layout);
      room.applyStyle();
      room.rebuild();
      enterFails = 0;
      switchMap('room', null, null, true);
      game.toast(`💗 ${game.roomOwnerName}의 룸에 놀러 왔어요!`);
    }, () => {
      game.mode = 'play';
      game.tutEvent('visit');
      game.claimFirst('first_visit');
    });
  },
  onGuestbookWritten(sticker) {
    if (sticker) game.tutEvent('sticker');
    game.claimFirst('first_sticker');
  },
  onRoomInfoSaved(info) {
    game.myRoomInfo = { ...(game.myRoomInfo || {}), ...info };
    if (!game.roomOwner) game.roomInfo = game.myRoomInfo;
    game.ui.updateHUD();
    game.tutEvent('roominfo');
    game.claimFirst('room_info');
  },
  // 서버의 내 방 다시 불러오기 (충돌 때 [다시 불러오기])
  async reloadRoom() {
    await syncMyRoom(true);
  },
  // 꾸민 뒤 내 캐릭터가 가구 칸 안에 있으면 가까운 빈 칸으로
  unstuck() {
    const p = player.position;
    const inside = () => cur.colliders.some((c) => c.r > 0 && Math.hypot(p.x - c.x, p.z - c.z) < c.r);
    if (!inside()) return;
    let best = null, bd = 1e9;
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      const x = -3.5 + i, z = -3.5 + j;
      if (cur.colliders.some((c) => c.r > 0 && Math.hypot(x - c.x, z - c.z) < c.r)) continue;
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < bd) { bd = d; best = [x, z]; }
    }
    if (best) p.set(best[0], 0, best[1]);
  },
  // ── 맵 이동 (미니맵 → 월드맵 → 5초 뒤 텔레포트) ──
  openWorldMap() {
    if (game.mode !== 'play') return;
    if (state.tut < TUT_DONE) return game.toast('튜토리얼을 마치면 다른 맵으로 갈 수 있어요');
    game.mode = 'worldmap';
    moveTarget = null;
    travel.open(cur.id);
  },
  closeWorldMap() {
    travel.close();
    if (game.mode === 'worldmap') game.mode = 'play';
  },
  startTeleport(id) {
    travel.close();
    if (id === cur.id) return (game.mode = 'play');
    game.mode = 'tp';
    tp = { id, left: TP_SEC, until: performance.now() + TP_SEC * 1000, sparkT: 0 }; // 실제 시계로 5초 (느린 폰에서도 5초)
    travel.showCountdown(id);
    travel.setCount(TP_SEC);
  },
  cancelTeleport(silent) {
    if (!tp) return;
    tp = null;
    travel.hideCountdown();
    game.mode = 'play';
    if (!silent) game.toast('✋ 텔레포트를 취소했어요');
  },
  // ── 힐링캠프: 앉기 · 불멍 · 바베큐 ──
  sitAt(i) {
    const seat = cur.seats?.[i];
    if (!seat) return;
    game.mode = 'camp';
    moveTarget = null;
    pendingAct = null;
    campSeat = seat;
    seat.side = seat.i % 2 ? -1 : 1; // 카메라를 바깥쪽(트인 쪽)으로
    if (player.userData.tag) player.userData.tag.visible = false;
    player.position.copy(seat.pos);
    player.rotation.y = Math.atan2(cur.fire.x - seat.pos.x, cur.fire.z - seat.pos.z);
    setHeld(player, null);
    document.body.classList.add('camp-open');
    // 🛏️ 해먹 (제작자 12/11 "해먹에 누우면 불멍으로 바뀜 → 밤하늘이 보이게"): 누운 눈높이에서 하늘을 올려다봄 · 바베큐 없음
    if (seat.hammock) {
      player.visible = false;
      document.body.classList.add('hammock-open');
      game.ui.showCamp(true, { hammock: true });
      game.toast('🌙 해먹에 누워 밤하늘 구경… 별똥별 보이면 소원 빌기 ✨');
      return;
    }
    game.ui.showCamp(true);
    game.ui.campUpdate(grilling);
    seat.sat = 0; // 🔥 불멍 연출(기획 24-4-1): 앉아 있는 시간 — 카메라가 천천히 모닥불로 다가가고 가끔 마음 하트
    seat.heartT = 0;
    ambient('fire');
    game.toast('🔥 타닥타닥… 불멍 타임 (기력 천천히 회복)');
  },
  // 🎄 소원 빌기 (기획 24-1): 하루 1번 반짝 + 소원 말풍선. 작은 선물(코인 20~50)은 서버 함수 생기면 (코인은 서버만)
  xmasWish() {
    if (state.wishDay === state.day) return game.toast('🎄 오늘 소원은 이미 빌었어요. 내일 또 와요!');
    state.wishDay = state.day;
    game.changed();
    fx('sparkle', player.position.clone().setY(0.6), 24);
    const wishes = ['새 옷이 잘 어울리게 해 주세요 ✨', '친구가 많이 생기게 해 주세요 💗', '가든이 무럭무럭 자라게 해 주세요 🌷', '눈이 펑펑 오게 해 주세요 ❄️'];
    game.toast(`🎄 소원을 빌었어요: ${wishes[state.day % wishes.length]}`);
  },
  // ♨️ 온천 (기획 24-4): 어깨까지 잠김 + 수건 머리, 기력 +6/10분, 하루 첫 입욕에 '✨ 반짝 피부'(사진 모드 피부 광)
  soakOnsen() {
    const O = cur.onsen;
    if (!O) return;
    game.mode = 'camp';
    moveTarget = null;
    pendingAct = null;
    const ang = Math.atan2(player.position.x - O.x, player.position.z - O.z);
    campSeat = { onsen: true, pos: new THREE.Vector3(O.x + Math.sin(ang) * 0.8, 0, O.z + Math.cos(ang) * 0.8), ang, sat: 0 };
    player.position.copy(campSeat.pos);
    player.rotation.y = ang; // 바깥(카메라 쪽)을 봄
    setHeld(player, null);
    setTowel(true);
    document.body.classList.add('camp-open');
    game.ui.showCamp(true, { hammock: true, status: '♨️ 따끈따끈… 온천에 몸을 담그는 중 (기력 빨리 회복)' });
    ambient('water');
    fx('water', O.clone().setY(0.4), 14);
    if (state.glowDay !== state.day) {
      state.glowDay = state.day;
      game.changed();
      setTimeout(() => game.toast('✨ 반짝 피부! 오늘은 사진 모드에서 피부가 반짝반짝'), 900);
    } else game.toast('♨️ 따끈따끈~ 기력이 빨리 차요');
  },
  standUp() {
    if (game.mode !== 'camp') return;
    if (grilling && !grilling.done) {
      for (const it of grilling.used) state.inv[it] = (state.inv[it] || 0) + 1; // 다 안 구웠으면 재료 돌려줌
    }
    if (grilling) cur.setGrill?.(null);
    grilling = null;
    game.ui.closeDialog();
    if (campSeat?.onsen) {
      const O = cur.onsen;
      player.position.set(O.x + Math.sin(campSeat.ang) * 2.9, 0, O.z + Math.cos(campSeat.ang) * 2.9);
      setTowel(false);
    } else if (campSeat) {
      const out = campSeat.pos.clone().setY(0).normalize().multiplyScalar(3.8);
      player.position.copy(out);
    }
    campSeat = null;
    ambient(null);
    player.visible = true;
    document.body.classList.remove('hammock-open');
    player.userData.body.position.y = 0;
    if (player.userData.tag) player.userData.tag.visible = true;
    document.body.classList.remove('camp-open');
    game.ui.showCamp(false);
    game.mode = 'play';
    game.updateHeld();
    game.changed();
  },
  // 레시피에 필요한 재료가 다 있나 ('fish' = 생선 아무거나)
  hasNeed(r) {
    return Object.entries(r.need).every(([k, n]) => (k === 'fish' ? FISH_IDS.reduce((a, id) => a + (state.inv[id] || 0), 0) : state.inv[k] || 0) >= n);
  },
  openGrill() {
    if (game.mode !== 'camp' || grilling) return;
    const opts = [];
    const nm = (k) => (k === 'fish' ? '생선' : (CROPS[k] || FRUITS[k] || EGGS[k] || CAMP_SHOP[k])?.name || k);
    for (const [id, r] of Object.entries(RECIPES)) {
      if (!game.hasNeed(r)) continue;
      const parts = Object.keys(r.need).map(nm).join('+');
      const eff = r.buff ? ` · ${BUFFS[r.buff].icon}${BUFFS[r.buff].name}` : '';
      opts.push({ icon: bbqIcon(id), label: `${bbqIcon(id) ? '' : r.emoji + ' '}${r.name} (${parts}) 💗${r.energy === 'full' ? '가득' : '+' + r.energy}${eff}`, fn: () => game.startGrill(id) });
    }
    opts.push({ label: '그만둘래', fn: () => game.ui.closeDialog() });
    game.ui.dialog('🔥 바베큐', opts.length > 1
      ? '뭘 구워 먹을까? 15초 동안 노릇노릇~ 너무 오래 두면 타요!'
      : '구울 재료가 없어요! 소라네 매점에서 마시멜로·소시지를 사거나, 작물·달걀·생선을 가져와요 🍡', opts, { grid: opts.length > 6 });
  },
  startGrill(id) {
    game.ui.closeDialog();
    const r = RECIPES[id];
    if (!r || !game.hasNeed(r)) return;
    const used = [];
    for (const [k, n] of Object.entries(r.need)) {
      for (let c = 0; c < n; c++) {
        // 생선은 싼 것부터 씀
        const item = k === 'fish' ? FISH_IDS.slice().sort((a, b) => FISH[a].sell - FISH[b].sell).find((f) => state.inv[f] > 0) : k;
        state.inv[item]--;
        used.push(item);
      }
    }
    const first = used[0];
    const color = SEED_COLOR[first] || (CROPS[first] || FRUITS[first] || EGGS[first] || CAMP_SHOP[first] || FISH[first])?.color || '#ffffff';
    grilling = { id, used, t: 0, done: false, color };
    cur.setGrill?.(color, 0);
    game.ui.campUpdate(grilling);
    game.changed();
  },
  eatGrill() {
    if (!grilling?.done) return;
    const r = RECIPES[grilling.id];
    const head = player.position.clone().setY(1.9 * S);
    if (grilling.burnt) {
      const got = game.gainEnergy(BURNT_ENERGY);
      fx('till', head);
      game.toast(`😵 새까맣게 탄 ${r.name}… 그래도 냠! 💗+${got}`);
    } else {
      const got = game.gainEnergy(r.energy === 'full' ? ENERGY.max : r.energy);
      fx('harvest', head);
      setTimeout(() => fx('harvest', head), 250);
      game.toast(`${r.emoji} ${r.name} 냠냠! 💗+${got}`);
      if (r.buff) {
        // 특별 효과는 하루 1개 (새로 먹으면 바뀜)
        state.buff = { id: r.buff, day: state.day };
        const b = BUFFS[r.buff];
        setTimeout(() => game.toast(`${b.icon} 오늘의 효과: ${b.name} — ${b.desc}`), 700);
      }
    }
    grilling = null;
    cur.setGrill?.(null);
    game.ui.campUpdate(null);
    game.changed();
  },
  // 오늘 걸린 특별 효과 id (없으면 null)
  buff() {
    return state.buff && state.buff.day === state.day ? state.buff.id : null;
  },
  // ── 🎣 낚시 (힐링캠프 호숫가) ──
  // 내 낚싯대 단계: 온라인은 서버 claims.rod (schema-38 eco_buy_rod), 혼자 하기는 브라우저 저장 state.rod
  rodLevel() {
    const lv = isOnline(game) ? Number(game.claims?.rod) : Number(state.rod);
    return Math.max(0, Math.min(FISH_RODS.length - 1, Number.isFinite(lv) ? lv : 0));
  },
  rod() {
    return FISH_RODS[game.rodLevel()];
  },
  startFishing() {
    if (game.mode !== 'play' || !cur.fishSpot) return;
    if (!game.useEnergy(FISHING.energy)) return;
    game.mode = 'fish';
    moveTarget = null;
    pendingAct = null;
    player.position.copy(cur.fishSpot);
    player.rotation.y = cur.fishFace;
    setHeld(player, { type: 'rod' });
    // 시험 던지기(소라 매점, 낚싯대마다 1번)면 이번 한 번만 그 낚싯대
    const trial = Number.isInteger(state.rodTrial) && state.rodTrial > game.rodLevel() ? FISH_RODS[state.rodTrial] : null;
    if (state.rodTrial != null) { delete state.rodTrial; game.changed(); }
    const rod = trial || game.rod();
    const [wMin, wMax] = rod.wait; // 낚싯대가 좋을수록 입질이 빨리 옴 (정해진 범위, 뽑기 없음)
    fishing = { phase: 'wait', t: wMin + Math.random() * (wMax - wMin), rod };
    cur.setBobber('wait');
    game.ui.showFish(true, `🎣 ${rod.name}${trial ? ' (시험)' : ''} · 찌를 지켜봐요… 쑥 잠기면 당겨요!`);
    game.ui.updateEnergy();
  },
  pullFish() {
    if (game.mode !== 'fish' || !fishing) return;
    if (fishing.phase === 'wait') {
      game.toast('💦 너무 빨랐어요! 물고기가 도망갔어요');
      return game.stopFishing();
    }
    // 입질 중에 당김 → 낚음 (희귀 물고기 × 낚싯대 배수, 달달 효과면 ×1.5 더)
    const sweet = game.buff() === 'sweet';
    const rare = (fishing.rod || game.rod()).rare * (sweet ? 1.5 : 1);
    const ids = Object.keys(FISH);
    const w = ids.map((id) => FISH[id].w * (FISH[id].rare ? rare : 1));
    let x = Math.random() * w.reduce((a, b) => a + b, 0), got = ids[0];
    for (let k = 0; k < ids.length; k++) { x -= w[k]; if (x < 0) { got = ids[k]; break; } }
    state.inv[got] = (state.inv[got] || 0) + 1;
    const F = FISH[got];
    fx(got === 'can' ? 'water' : 'harvest', cur.fishSpot.clone().setY(1.4));
    game.toast(got === 'can' ? `${F.emoji} 앗… ${F.name}이에요 ㅋㅋ` : `${F.emoji} ${F.name}를 낚았어요!${F.rare ? ' 대박 💖' : ''}`);
    game.stopFishing();
    game.changed();
  },
  stopFishing() {
    fishing = null;
    cur.setBobber?.('off');
    game.ui.showFish(false);
    if (game.mode === 'fish') game.mode = 'play';
    game.updateHeld();
  },
  // ── ⭐ 별보기: 별똥별이 지나갈 때 누르면 별조각 ──
  catchStar() {
    if (!cur.starShowing) return;
    if (!cur.starShowing()) {
      return game.toast(state.time >= STAR.fromHour * 60 ? '⭐ 하늘을 보고 있어요… 별똥별이 지나가면 바로 눌러요!' : `🌙 ${STAR.fromHour}시가 넘으면 별똥별이 떨어져요`);
    }
    cur.star.caught = true;
    state.inv.star_piece = (state.inv.star_piece || 0) + 1;
    fx('sparkle', player.position.clone().setY(1.6), 16);
    game.toast(`🌠 소원 빌었어요! ${STAR.emoji} ${STAR.name} +1 (${state.inv.star_piece}개)`);
    game.changed();
  },
  // ── 💗 기력 ──
  // 쓸 수 있으면 깎고 true, 모자라면 안내하고 false
  useEnergy(n) {
    if (state.energy < n) {
      game.toast('😮‍💨 기운이 없어요… 뭘 좀 먹어요 (가방 → 작물 → 먹기)');
      return false;
    }
    state.energy = Math.max(0, state.energy - n);
    game.ui.updateEnergy();
    return true;
  },
  gainEnergy(n) {
    const before = state.energy;
    state.energy = Math.min(ENERGY.max, state.energy + n);
    game.ui.updateEnergy();
    return Math.round(state.energy - before);
  },
  // 가방에서 날것 먹기
  eat(id) {
    if (!FOOD[id] || !(state.inv[id] > 0)) return;
    if (state.energy >= ENERGY.max) return game.toast('💗 기력이 이미 가득해요!');
    state.inv[id]--;
    const got = game.gainEnergy(FOOD[id]);
    const src = CROPS[id] || FRUITS[id] || EGGS[id];
    fx('harvest', player.position.clone().setY(1.9 * S));
    game.toast(`${src.emoji} ${src.name} 냠! 💗+${got}`);
    game.changed();
  },
  fx,
};
game.ui = new UI(game);
// 🖥️ 그래픽: 가볍게(그림자 끔·해상도 1) / 보통 / 예쁘게
function applyGraphics(level) {
  renderer.setPixelRatio(pixelRatioFor(level));
  renderer.setSize(innerWidth, innerHeight);
  sun.castShadow = level !== 'low';
  const size = level === 'high' ? 2048 : 1024;
  if (sun.shadow.mapSize.x !== size) {
    sun.shadow.mapSize.set(size, size);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  }
}
applyGraphics(graphicsLevel());
game.settings = new SettingsUI(game, { applyGraphics });
initGyaruShop(game); // 갸루 상점 창 (기획 47번 · 1팀) — game.openGyaruShop(tab) · HUD 코인 숫자
game.social = new Social(game);
game.menu = new MenuBar(game);
game.visitUI = new VisitUI(game);
game.guestbook = new GuestbookUI(game);
game.roomInfoUI = new RoomInfoUI(game);
game.roomBar = new RoomBar(game);
game.feed = new FeedUI(game); // 📰 새 소식 · 🏆 이달의 룸 (기획 24-5-1)
game.roomBar.update(cur.id);
game.nickUI = new NickUI(game);
game.serverOn = SERVER_ON; // 서버 설정이 있는 빌드 (test·공개). 없으면 완전 혼자 하기
game.makeupPanel = new MakeupPanel(game);
initAds().then(() => initAdReward(game)); // 📺 보상형 광고 (기획 44) — 광고 없는 판은 버튼 안 보임
game.resyncEconomy = () => syncEconomy(); // 📅🎁 출석판·졸업 선물 받은 뒤 코인·옷·방 소품을 서버 값으로
initAttendance7(game, { tutDone: () => state.tut >= TUT_DONE }); // 📅 7일 출석판 · 🎁 졸업 선물 (기획 45, schema-59 전엔 안 뜸)
game.nailShop = new NailShop();
game.clothShop = new ClothShop();
game.fancyShop = new FancyShop();
game.mapView = new MapView();
game.profileCard = new ProfileCard(game);
game.makeupUnlocks = new Set(state.makeupUnlocks || []); // 🔒 해금한 화장 옵션 (서버 연결되면 my_makeup_unlocks 로 바꿈)
async function syncMakeupUnlocks() {
  const { callList } = await import('./homeNet.js');
  const list = await callList('my_makeup_unlocks');
  if (!Array.isArray(list)) return;
  game.makeupUnlocks.clear();
  for (const k of list) game.makeupUnlocks.add(k);
}
game.gardenUI = new GardenUI(game);
if (CHAR2D) {
  const rm = getMap('room');
  rm.room = prepLayout(rm.room, true);
  rm.rebuild();
}
if (SERVER_ON) for (const k of [5, 6, 7, 8]) READY[k] = true; // 서버가 있으면 방 구경 단계 (닉네임은 그때 정함)
game.menu.update(cur.id);
game.friends = new Friends(game);
game.phone = new Phone(game); // 📱 하단 바 [📱 폰] · P 키
initResidents(game, npcs, { me: () => player.position, peers: () => net.peers?.size || 0 }); // 🏠 주민 주간 코디 · 멀면 안 그림 · 붐비면 2명만
installPropFx(game); // 🌋 라바 램프 · 📱 데코폰 반짝 · 🪑 앉기
const bigMap = () => (cur.mini?.icons?.length || 0) > 1; // 가게가 여럿인 맵(마을·캠프)만 큰 지도, 내 방은 예전처럼 월드맵
const minimap = new Minimap(() => (bigMap() ? game.openMapView() : game.openWorldMap())); // 제작자 12/11: 큰 지도(라벨·이름·길 안내) → 그 안에서 🌍 다른 맵
document.getElementById('travel-btn').onclick = () => game.openWorldMap(); // 🧭 이동 (기획 24-3)
const travel = new TravelUI({
  onPick: (id) => game.startTeleport(id),
  onClose: () => game.closeWorldMap(),
  onCancel: () => game.cancelTeleport(),
});
minimap.people = () => peopleOnMap();
minimap.setMap(cur);
game.refreshAvatar();
game.updateHeld();
game.refreshNameTag();
game.ui.updateHUD();

let tp = null; // 텔레포트 카운트다운 {id, left}
let campSeat = null; // 앉아 있는 통나무
let grilling = null; // 굽는 중 {id(레시피), used(쓴 재료), t, done, burnt}
let fishing = null; // 낚시 중 {phase: wait|bite, t}

// ── 🎀 리본룸 서버 연결 (docs/server-api.md 7번) ──
let enterFails = 0;
let blockNotice = false; // 🚪 초대 코드·로그인으로 막힘 안내는 한 번만
// 남의 방에서 나오면 내 배치로 되돌림
// 🏠 방 배치 준비: 2D 면 v:2 로 (3D 배치는 한 번 변환 — 손대지 않은 3D 시작 방은 2D 시작 방으로)
// mine = 내 방이면 2D 로 못 옮긴 물건 안내 (보유 수는 그대로 — 소품함에 남음)
function sameLayout(a, b) {
  const k = (l) => JSON.stringify((l?.items || []).map((i) => [i.id, i.x, i.z, i.rot, i.on, i.slot, i.wall, i.u, i.v]));
  return k(a) === k(b);
}
function prepLayout(layout, mine = false) {
  if (!CHAR2D) return sanitizeRoom(layout || { items: [] });
  if (layout?.v === 2) return sanitizeRoom(toRoom2D(layout).layout);
  const old = sanitizeRoom(layout || { items: [] });
  if (mine && sameLayout(old, startLayout())) return startLayout2D();
  const { layout: l, dropped } = toRoom2D(old);
  if (mine && dropped) setTimeout(() => game.toast(`📦 2D 그림이 아직 없는 물건 ${dropped}개는 소품함에 그대로 있어요`), 1500);
  return l;
}
function leaveOtherRoom() {
  if (!game.roomOwner) return;
  game.roomOwner = null;
  game.roomOwnerName = null;
  game.roomInfo = game.myRoomInfo;
  const room = getMap('room');
  if (game.myLayout) room.room = game.myLayout;
  game.myLayout = null;
  room.applyStyle();
  room.rebuild();
}
// 서버의 내 방 → 화면 (서버에 놓은 게 있으면 서버가 기준, 없으면 지금 브라우저 배치 유지)
async function syncMyRoom(force) {
  const uid = await myUid();
  if (!uid) return;
  game.myUid = uid;
  if (homeFor === 'me') game.home.show(null); // 내 계정이 정해지면 서버 홈피로 다시
  const r = await getRoom(uid);
  const room = getMap('room');
  room.version = r?.version ?? 0;
  game.myRoomInfo = r || { visibility: 'private' }; // 새 방 기본 = 나만 (schema-12)
  const target = game.roomOwner ? null : room;
  if (!game.roomOwner) game.roomInfo = game.myRoomInfo;
  if (r?.layout?.items && (r.layout.items.length || force)) {
    const lay = prepLayout(r.layout, true);
    if (target && game.mode !== 'decor') {
      room.room = lay;
      room.applyStyle();
      room.rebuild();
      room.saveLocal();
      if (cur.id === 'room') game.unstuck();
    } else if (game.roomOwner) game.myLayout = lay;
  }
  game.ui.updateHUD();
}
// 💰 서버 경제 맞추기 (docs/server-api.md 6번): 돈·몸·화장·옷은 서버가 기준
// 처음이면 eco_start(지금 몸·입은 옷 색) → 시작 옷 3벌. 서버에 없는 예전 브라우저 옷은 legacyItems 로 보관(환불 정책 결정 전)
async function syncEconomy() {
  let r = await ecoState();
  if (r.error) return console.warn('eco_state 실패', r.error);
  if (!r.claims?.start && state.started) {
    const col = (slot) => state.items.find((i) => i.uid === state.wear[slot])?.color;
    const L = state.look;
    const st = await ecoStart(bodyOf(L), { top: col('top'), bottom: col('bottom'), shoes: col('shoes') });
    if (!st.error) (r = st), (state.ecoStartAt = Date.now()); // syncFirstLook 이 '시작 24시간 무료' 안인지 볼 때 씀
    // 👁️👃👄 eco_start 는 얼굴 파츠를 안 받음 → 기본이 아니면 바로 eco_body (시작 24시간 무료). schema-32 적용 전엔 서버가 무시
    const nb = bodyOf(L);
    if (!st.error && (nb.eyes !== DEFAULT_LOOK.eyes || nb.nose !== DEFAULT_LOOK.nose || nb.lips !== DEFAULT_LOOK.lips)) {
      const b = await ecoPay(game, 'eco_body', { new_body: nb }, () => {});
      if (b.body) r = { ...r, body: b.body };
    }
  }
  applyEco(game, r);
  game.claims = r.claims || {};
  // 🎀 방 아이템 가진 수 = 서버(시작 지급 + 산 것 − 판 것)
  if (r.room_items && typeof r.room_items === 'object') {
    const room = getMap('room');
    room.owned = { ...r.room_items };
    room.saveLocal();
  }
  const server = Array.isArray(r.items) ? r.items : [];
  const local = state.items;
  const used = new Set();
  const remap = (uid) => {
    const it = local.find((i) => i.uid === uid);
    if (!it) return null;
    const m = server.find((x) => !used.has(x.uid) && x.id === it.id && x.color === it.color) || server.find((x) => !used.has(x.uid) && x.id === it.id);
    if (!m) return null;
    used.add(m.uid);
    return m.uid;
  };
  for (const slot of Object.keys(state.wear)) state.wear[slot] = remap(state.wear[slot]);
  if (!state.ecoSynced) {
    const onlyLocal = local.filter((it) => !server.some((x) => x.id === it.id && x.color === it.color));
    if (onlyLocal.length) state.legacyItems = [...(state.legacyItems || []), ...onlyLocal];
    state.ecoSynced = true;
  }
  state.items = server.map((x) => ({ uid: x.uid, id: x.id, color: x.color, ...(x.pattern ? { pattern: x.pattern } : {}) })); // 🐆 무늬
  state.nextUid = Math.max(1, ...state.items.map((i) => i.uid + 1));
  // 다른 기기에서 더 최근에 저장한 진행이 있으면 가져옴 (돈·꾸미기·옷 빼고)
  const p = await loadProgress();
  if (p && typeof p === 'object' && (p.savedAt || 0) > (state.savedAt || 0) + 5000) {
    for (const k of ['tut', 'tutVersion', 'inv', 'quests', 'day', 'time', 'pick', 'energy']) if (p[k] !== undefined) state[k] = p[k];
  }
  game.refreshAvatar();
  game.changed();
  // 진행은 1분마다 서버에도
  clearInterval(progressT);
  progressT = setInterval(pushProgress, 60 * 1000);
}
// 👗 처음 꾸민 모습 → 서버 (닉네임 먼저 → 모습 나중에 순서일 때만 필요. 아직 eco_start 전이면 eco_start 가 지금 모습으로 시작함)
async function syncFirstLook() {
  if (!isOnline(game) || !game.claims?.start || game.claims.first_look) return;
  const worn = (slot) => {
    const it = state.items.find((i) => i.uid === state.wear[slot]);
    return it ? { uid: it.uid, color: it.color } : null;
  };
  const nb = bodyOf(state.look);
  const r = await ecoFirstLook(nb, { top: worn('top'), bottom: worn('bottom'), shoes: worn('shoes') });
  if (!r.error) {
    game.claims = r.claims || { ...game.claims, first_look: true };
    return;
  }
  if (r.error === 'already' || r.error === 'not_started') return;
  // schema-52 적용 전(함수 없음): 이 브라우저가 eco_start 한 지 24시간 안이면 몸만이라도 eco_body(그 동안 무료). 모르면 안 부름(돈이 빠질 수 있어서)
  if (Date.now() - (state.ecoStartAt || 0) < 23 * 3600 * 1000) await ecoPay(game, 'eco_body', { new_body: nb }, () => {});
}
let progressT = null;
function pushProgress() {
  if (!isOnline(game)) return;
  state.savedAt = Date.now();
  saveProgress(JSON.parse(JSON.stringify(state)));
}
addEventListener('visibilitychange', () => document.hidden && pushProgress());

// 💾 꾸미기 저장 → save_room (버전 확인). 충돌이면 편집 내용 유지하고 안내
let conflictVersion = null;
async function saveMyRoom(layout, { force } = {}) {
  if (!net.ws) return { ok: true }; // 혼자 하기: 브라우저에만
  const room = getMap('room');
  const v = force && conflictVersion != null ? conflictVersion : room.version || 0;
  const res = await saveRoom(layout, v);
  if (res.ok) {
    room.version = res.version;
    conflictVersion = null;
    setTimeout(() => game.dailyFirst('room_save'), 900);
    if (isOnline(game)) feedPost('room_save', { name: game.myRoomInfo?.name || '' }); // 📰 새 소식 (하루 1줄, 서버가 묶음)
    net.send?.({ type: 'room-updated', version: res.version });
    setTimeout(async () => {
      await game.claimFirst('first_save');
      if (layout.items.some((i) => i.kind === 'prop')) game.claimFirst('first_prop');
    }, 400);
    return { ok: true };
  }
  if (res.error === 'conflict') {
    conflictVersion = res.version ?? null;
    return { conflict: true };
  }
  // 놓은 수 > 가진 수 (서버 save_room 검사, schema-10): {error:'not_owned', items:{code:{placed,owned}}} → 무엇을 몇 개 치워야 하는지
  if (res.error === 'not_owned' && res.items && typeof res.items === 'object') {
    const list = Object.entries(res.items).map(([code, n]) => `${ROOM_ITEMS[code]?.name || code} ${Math.max(0, (n?.placed | 0) - (n?.owned | 0))}개`);
    // 서버 기준 가진 수로 맞춤 (꾸미기 목록의 남은 개수도 같이 바로잡힘)
    for (const [code, n] of Object.entries(res.items)) if (Number.isInteger(n?.owned)) room.owned[code] = n.owned;
    room.saveLocal();
    return { ok: false, message: `📦 가진 것보다 많이 놓았어요 — ${list.join(', ')} 치우고 다시 저장해 주세요 (더 놓으려면 팬시숍에서)` };
  }
  return { ok: false, message: `저장 못 했어요: ${errText(res.error)}` };
}
function attachRoomNet(n) {
  if (!n.ws && !n.opts) return;
  for (const k of [5, 6, 7, 8]) READY[k] = true; // 서버가 있으면 튜토리얼 방 구경 단계 켜기
  syncMyRoom();
  syncEconomy();
  syncWishes();
  refreshAdCounts(); // 📺 서버에 광고 함수(schema-58)가 있을 때만 광고 버튼 보임
  game.checkAttendance7(); // 📅 그날 처음이면 출석판 (튜토리얼·다른 창이 끝난 뒤)
  syncMakeupUnlocks();
  // 방 주인이 꾸미기를 저장하면 방 안 사람들은 다시 불러오기
  n.on('room-updated', async () => {
    if (!game.roomOwner || cur.id !== 'room') return;
    const r = await getRoom(game.roomOwner);
    if (!r) return;
    game.roomInfo = r;
    const room = getMap('room');
    room.room = prepLayout(r.layout);
    room.applyStyle();
    room.rebuild();
    game.unstuck();
    game.toast('🎀 방 주인이 방을 새로 꾸몄어요');
  });
  n.on('kicked', () => {
    game.toast('🚪 방 주인이 방을 정리했어요');
    game.goVillage(true);
  });
  // 남의 방 입장이 계속 막히면 (공개 범위 바뀜 등) 마을로
  n.on('status', (s) => {
    if (s.online) return (enterFails = 0);
    // 🚪 초대 링크 없이 들어와 실시간 서버 문에서 막힘 → 한 번만 안내 (다시 붙기는 멈춤, 맵을 옮기면 한 번 더 시도)
    if (s.blocked) {
      if (!blockNotice) {
        const msg = s.blocked === 'invite' ? '🚪 실시간 채팅·친구 보기는 초대 링크로 들어와야 켜져요 — 초대 링크로 다시 들어와 주세요' : '🔌 실시간 서버에 연결이 안 돼요 — 새로고침하거나 초대 링크로 다시 들어와 주세요';
        // 불러오는 화면 중이면 게임 화면이 나온 뒤에 (안 보이고 지나가지 않게)
        const show = (n = 0) => (game.mode === 'play' && splashOff) || n > 60 ? game.toast(msg) : setTimeout(() => show(n + 1), 500);
        show();
      }
      blockNotice = true;
      return;
    }
    if (s.code === 4001 || !game.roomOwner || cur.id !== 'room') return;
    if (++enterFails >= 2) {
      enterFails = 0;
      game.toast('방 공개 범위가 바뀌었어요 — 마을로 갈게요');
      game.goVillage(true);
    }
  });
}

// ── 맵 바꾸기 ─────────────────────────────────
function switchMap(id, pos, rot, quiet) {
  cur.root.visible = false;
  cur = getMap(id);
  cur.onEnter?.();
  cur.root.visible = true;
  state.mapId = id;
  // 서버 방: 마을·캠프 = map:ch1 / 리본룸 = map:room, ch = 방 주인 uid (이전 방 연결을 끊고 새로)
  net.setRoom?.(id, id === 'room' ? game.roomOwner || net.opts?.uid || 1 : 1);
  game.roomBar?.update(id);
  game.menu?.update(id);
  player.position.copy(pos || cur.spawn);
  player.rotation.y = rot ?? cur.spawnRot;
  moveTarget = null;
  pendingAct = null;
  waypoints = [];
  target = null;
  const p = player.position;
  camera.position.set(p.x, 11, p.z + 13);
  lookCur.copy(p);
  if (cur.fixedCam) {
    cur.fixedCam(camPos, camLook, camera.aspect);
    camera.position.copy(camPos);
    lookCur.copy(camLook);
  }
  minimap.setMap(cur);
  game.updateHeld();
  game.changed();
  if (!quiet) game.toast(`${cur.emoji} ${cur.name}에 도착!`);
  // 🏘️ 빌리지 처음 나오면 7초 동안 멀리서 (광장 확대라 가게·NPC 가 안 보였음 — 12/17 둘러보기 6번, 2팀)
  if (id === 'plaza' && !localStorage.getItem('garu-plaza-wide-v1')) {
    localStorage.setItem('garu-plaza-wide-v1', '1');
    wideUntil = performance.now() + 7000;
    const mm = document.getElementById('minimap-btn'); // 🗺️ 지도 버튼 반짝 (눌러 보면 가게 목록)
    mm?.classList.add('tut-glow');
    setTimeout(() => mm?.classList.remove('tut-glow'), 9000);
    setTimeout(() => game.toast('🗺️ 오른쪽 위 지도를 누르면 가게·사람이 다 보여요'), 1500);
  }
  if (id === 'plaza' && state.tut >= 6 && state.tut < TUT_DONE) {
    game.tutEvent('village'); // 👆 튜토리얼 ③ 빌리지 도착 (45번)
    setTimeout(() => game.tutPrompt(), 1500);
  }
  if (id === 'room') {
    game.unstuck();
    game.tutEvent('home');
    setTimeout(() => game.tutPrompt(), 900);
  }
}

// ── 하루 / 잠 ───────────────────────────────
function newDay(passedOut, where) {
  // 💗 잠 회복: 잠든 시각이 이를수록 많이, 아침 최소 보장
  const slept = state.time;
  const add = passedOut ? ENERGY.passOut : (ENERGY.sleep.find(([until]) => slept < until) || ENERGY.sleep[ENERGY.sleep.length - 1])[1];
  const eBefore = Math.round(state.energy);
  state.energy = Math.max(ENERGY.morningMin, Math.min(ENERGY.max, state.energy + add));
  state.day++;
  state.time = DAY_START;
  for (const m of Object.values(MAPS)) m.newDay(state);
  for (const id of Object.keys(BUILDERS)) if (!MAPS[id]) state.maps[id].pendingDays = (state.maps[id].pendingDays || 0) + 1;
  if (where === 'camp' && !passedOut) {
    switchMap('camp', getMap('camp').tentWake, Math.PI * 0.75, true);
  } else {
    switchMap('room', null, null, true); // 리본룸: 아침엔 내 방에서
  }
  game.changed();
  game.toast(passedOut ? '😵 너무 늦게까지 놀았어요… 내 방에서 눈을 떴어요' : `☀️ ${state.day}일째 아침! 굿모닝~`);
  setTimeout(() => game.toast(`💗 기력 ${eBefore} → ${Math.round(state.energy)}${passedOut ? ' (쓰러져서 조금만 찼어요)' : ''}`), 600);
  game.tutEvent('sleep');
}

// ♨️ 온천 잠기는 깊이 (몸 그룹 안 단위 = player.scale 이 곱해짐). 새 아바타(51)는 키가 커서 예전 -0.6 이면 치마까지만 잠겼음
//   51 작은 그림 256칸: 머리 끝 12 · 턱 약 88 · 어깨 약 98 · 발 240 → 어깨 윗선·쇄골이 살짝 보이게 (관리자 12/24, 0.95 는 턱 밑까지라 올림)
const ONSEN_SINK = A51 ? -0.88 : -0.6;
// 물에 닿는 자리가 옷·머리에서 일자로 잘려 보이지 않게, 그 줄 위에 얇은 물결(반투명 물빛 + 잔물결 줄)을 카메라 쪽에 겹침 (51만)
let onsenRipple = null;
function makeOnsenRipple() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const x = c.getContext('2d');
  // 물빛 타원 (가운데 반투명 → 가장자리 0): 몸이 잘린 줄을 흐리게 덮음
  const im = x.createImageData(256, 64);
  for (let j = 0; j < 64; j++) for (let i = 0; i < 256; i++) {
    const d = Math.hypot((i - 128) / 128, (j - 32) / 30), k = Math.min(1, Math.max(0, (1 - d) / 0.5));
    const o = (j * 256 + i) * 4;
    im.data[o] = 158; im.data[o + 1] = 226; im.data[o + 2] = 218; im.data[o + 3] = Math.round(255 * 0.7 * k * k * (3 - 2 * k));
  }
  x.putImageData(im, 0, 0);
  // 잔물결: 위·아래로 출렁이는 하얀 줄 2개 (가운데 진하고 양끝 흐림)
  for (const [y, a, w] of [[27, 0.85, 3], [38, 0.55, 2]]) {
    x.beginPath();
    for (let i = 20; i <= 236; i += 2) { const yy = y + Math.sin(i * 0.11) * 2.2; i === 20 ? x.moveTo(i, yy) : x.lineTo(i, yy); }
    const lg = x.createLinearGradient(20, 0, 236, 0);
    lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, `rgba(255,255,255,${a})`); lg.addColorStop(1, 'rgba(255,255,255,0)');
    x.strokeStyle = lg; x.lineWidth = w; x.lineCap = 'round'; x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false }));
  sp.renderOrder = 20;
  return sp;
}
const _rpB = new THREE.Vector3(), _rpU = new THREE.Vector3();
function updateOnsenRipple(t) {
  const on = A51 && game.mode === 'camp' && campSeat?.onsen && player.visible;
  if (!on) { if (onsenRipple) onsenRipple.visible = false; return; }
  if (!onsenRipple) scene.add((onsenRipple = makeOnsenRipple()));
  onsenRipple.visible = true;
  // 몸이 물(땅 0.03)에 닿는 자리: 캐릭터 판(카메라를 보는 판)은 위로 갈수록 뒤로 기울어서, 잘리는 줄은 발밑보다 뒤쪽
  //   → 판 위 방향(카메라 위 방향)으로 몸 원점에서 수면 높이까지 올라간 점 (깊이 검사 없이 몸 위에 그림)
  const s = player.scale.x, wob = 1 + Math.sin(t * 1.6) * 0.04;
  player.userData.body.getWorldPosition(_rpB);
  _rpU.set(0, 1, 0).applyQuaternion(camera.quaternion);
  onsenRipple.position.copy(_rpB).addScaledVector(_rpU, (0.03 - _rpB.y) / Math.max(0.2, _rpU.y));
  onsenRipple.scale.set(0.78 * s * wob, 0.16 * s, 1);
}

// 🧖 온천 수건 머리: 2D 캐릭터는 그림 C-3 을 머리카락 위 레이어로 (outfit.towel → paperdoll), 3D 캐릭터(옛 모드)만 하얀 수건 뭉치
let towel = null;
function setTowel(on) {
  if (player.userData.doll) {
    if (!!game.towelOn === on) return;
    game.towelOn = on;
    game.refreshAvatar();
    return;
  }
  if (on && !towel) {
    towel = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#f4f0ff", emissiveIntensity: 0.55, roughness: 0.9 });
    const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.22, 4, 10), m);
    a.rotation.z = Math.PI / 2;
    towel.add(a);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), m);
    b.position.set(0, 0.1, 0);
    towel.add(b);
  }
  if (!towel) return;
  if (on) {
    towel.position.set(0, player.userData.doll ? 1.5 : 1.95, 0);
    player.userData.body.add(towel);
  } else towel.parent?.remove(towel);
}

// 💤 꿀잠 보너스 (기획 24-4-2, 값은 items.js SLEEP_BONUS — 제작자 결정 전 제안값). 코인은 서버 eco_sleep_bonus 만 줌
async function sleepBonus() {
  const prev = state.sleepStreak || { day: 0, n: 0 };
  const n = prev.day === state.day - 1 ? prev.n + 1 : 1; // 어제 아침에도 받았으면 이어짐
  state.sleepStreak = { day: state.day, n };
  state.buff = { id: 'fresh', day: state.day };
  game.ui.updateHUD();
  game.changed();
  let msg = `💤 꿀잠 보너스! ☀️ 상쾌한 아침 (오늘 가든 납품 +${Math.round(SLEEP_BONUS.gardenBoost * 100)}%) · 꿀잠 ${n}일째`;
  if (isOnline(game)) {
    const r = await claimSleepBonus(n);
    if (r.ok) { applyEco(game, r); game.changed(); msg += ` · +${r.amount ?? SLEEP_BONUS.coins}💰`; }
    else if (r.error !== 'already') msg += ' (코인 선물은 서버 준비 후)';
  }
  setTimeout(() => game.toast(msg), 1400);
  if (SLEEP_BONUS.stamps[n]) setTimeout(() => game.toast(`🌙 도장 ${SLEEP_BONUS.stamps[n]}`), 2600);
}

function sleep(passedOut = false, where = 'home') {
  const goodSleep = !passedOut && SLEEP_BONUS.on && state.time < SLEEP_BONUS.before && (where === 'camp' || where === 'home' || where === 'room');
  if (game.mode === 'camp') game.standUp();
  if (game.mode === 'fish') game.stopFishing();
  game.cancelTeleport(true);
  game.closeWorldMap();
  game.ui.closeDialog();
  game.talkingTo = null;
  game.mode = 'fade';
  moveTarget = null;
  const go = () => game.ui.fade(() => { newDay(passedOut, where); if (goodSleep) sleepBonus(); }, () => (game.mode = 'play'));
  // ⛺ 캠프 텐트에서 자면 텐트 안 화면(그림 C-4 + 잠옷 C-5)을 잠깐 보여 준 뒤 아침으로
  if (where === 'camp' && !passedOut) import('./sleepScene.js').then((s) => s.showSleepScene(game.outfit())).catch(() => {}).finally(go);
  // 🛏️ 내 방 침대: 누운 채로 방이 어두워지고 Zz → 아침 (내 방에서 그대로 일어남)
  else if (where === 'room' && !passedOut) import('./sleepScene.js').then((s) => s.showRoomSleep()).catch(() => {}).finally(go);
  else go();
}

// ── 이펙트 (하트·물방울·흙·반짝이) ──────────────────
const particles = [];
const fxGeo = { heart: heartGeometry(0.16, 0.06), ball: new THREE.SphereGeometry(0.05, 6, 5), gem: new THREE.OctahedronGeometry(0.07) };
const fxMats = {};
const fxMat = (c) => (fxMats[c] ||= new THREE.MeshBasicMaterial({ color: c, transparent: true }));
function fx(kind, pos, n) {
  const conf = {
    till: { geo: 'ball', colors: ['#9c6a46', '#c98a5e'], n: 8, up: 2.2 },
    plant: { geo: 'ball', colors: ['#7ed957', '#b6f0c2'], n: 6, up: 2 },
    water: { geo: 'ball', colors: ['#7fd0ff', '#bfe9ff'], n: 10, up: 1.2 },
    harvest: { geo: 'heart', colors: ['#ff4fa0', '#ff9ec4', '#ffe38a'], n: 8, up: 1.4, float: true },
    coin: { geo: 'ball', colors: ['#ffd54a', '#fff27a'], n: 10, up: 2.6 },
    sparkle: { geo: 'gem', colors: ['#fff27a', '#ff9ec4', '#bfe9ff', '#ffffff'], n: 10, up: 2.4, float: true, spread: 0.6 },
  }[kind];
  if (!conf) return;
  for (let k = 0; k < (n || conf.n); k++) {
    const m = new THREE.Mesh(fxGeo[conf.geo], fxMat(conf.colors[k % conf.colors.length]).clone());
    const a = Math.random() * Math.PI * 2;
    const sp = conf.spread ? Math.random() * conf.spread : 0;
    m.position.set(pos.x + Math.cos(a) * sp, (pos.y || 0) + 0.3, pos.z + Math.sin(a) * sp);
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
    // 열린 창이 있으면 닫고, 없으면 ⚙️ 설정 열기 (기획 06)
    if (!document.getElementById('pp-modal').classList.contains('hidden')) game.social.hideModal();
    else if (game.social.isOpen) game.social.close();
    else if (game.friends.isOpen) game.friends.close();
    else if (game.mode === 'settings') game.settings.close();
    else if (game.mode === 'decor') game.roomEditor?.escape(); // 꾸미기 중 Esc = 놓던 것 취소 → 꾸미기 닫기
    else if (game.mode === 'play') game.settings.open();
    else if (game.mode === 'dialog') game.endTalk();
    else if (game.mode === 'panel') game.panel?.close();
    else if (game.mode === 'garden') game.gardenUI.close();
    else if (game.mode === 'closet' && game.ui.closetKind !== 'first') game.closeCloset(false);
    else if (game.mode === 'help') game.ui.showHelp(false);
    else if (game.mode === 'bag') game.toggleBag(false);
    else if (game.mode === 'makeup') game.closeMakeup(false);
    else if (game.mode === 'worldmap') game.closeWorldMap();
    else if (game.mode === 'tp') game.cancelTeleport();
    else if (game.mode === 'camp') game.standUp();
    else if (game.mode === 'fish') game.stopFishing();
    return;
  }
  if (game.mode === 'fish' && (e.code === 'KeyE' || e.code === 'Space')) {
    e.preventDefault();
    game.pullFish();
    return;
  }
  if ((e.code === 'KeyB' || e.code === 'KeyC') && (game.mode === 'play' || game.mode === 'bag')) {
    game.toggleBag(); // B 가방 · C 옷장(지금은 가방에서 갈아입기)
    return;
  }
  // 하단 바 단축키 (기획 10번 7번): H 내 방 · V 방 구경 · I 소품함 · J 다이어리 (F 친구는 아래)
  const MENU_KEY = { KeyH: 'home', KeyV: 'visit', KeyI: 'trinkets', KeyJ: 'diary' }[e.code];
  if (MENU_KEY && game.mode === 'play' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    game.menu.press(MENU_KEY);
    return;
  }
  // Tab: 같은 맵 사람 목록 켜기/끄기 (기획 02, 입력칸에선 위에서 이미 무시)
  if (e.code === 'Tab') {
    e.preventDefault();
    if (game.mode === 'play') {
      game.friends.close();
      game.social.toggle();
    }
    return;
  }
  // F: 💗 친구 창 (기획 03)
  if (e.code === 'KeyF' && game.mode === 'play' && game.friends.ready) {
    game.friends.toggle();
    return;
  }
  if (e.code === 'KeyM' && (game.mode === 'play' || game.mode === 'worldmap' || game.mode === 'mapview')) {
    if (game.mode === 'worldmap') game.closeWorldMap();
    else if (game.mode === 'mapview') game.mapView.close();
    else if (bigMap()) game.openMapView();
    else game.openWorldMap();
    return;
  }
  if (game.mode !== 'play') return;
  keys.add(e.code);
  if (e.code === 'KeyE' || e.code === 'Space') {
    e.preventDefault();
    game.interact();
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
// 대상 쪽으로 가서 행동 (가까우면 바로)
function goAct(act, pos, reach) {
  if (pos.distanceTo(player.position) < reach) {
    if (act.npc) return game.startTalk(act.npc);
    return game.interact({ type: act.t.type, t: act.t });
  }
  walkTo(pos, true);
  pendingAct = act;
}
// 🚶 누른 곳까지 걷기: 직선이 막히면 8방향 A* 로 건물을 돌아감, 건물 안을 누르면 가장 가까운 걸을 수 있는 자리로
//  toExact = 대상(NPC·문)이면 마지막 점은 대상 자리 그대로 (멈춤 거리로 앞에서 멈춤)
function walkTo(pos, toExact = false) {
  const path = cur.id === 'room' ? null : findWalkPath(cur, player.position, pos, PLAYER_R);
  if (!path || !path.length) {
    moveTarget = new THREE.Vector3(pos.x, 0, pos.z);
    waypoints = [];
    return;
  }
  const pts = path.map(([x, z]) => new THREE.Vector3(x, 0, z));
  if (toExact) pts.push(new THREE.Vector3(pos.x, 0, pos.z));
  moveTarget = pts.shift();
  waypoints = pts;
}
// 📱 폰 조작: 화면 아무 데나 손가락을 대고 끌면 그 방향으로 걷기(떠다니는 조이스틱).
// 살짝 톡 치면 예전처럼 그곳으로 이동·대화·밭일. 마우스는 누르는 즉시 예전 방식.
const joy = { id: null, x: 0, y: 0, dx: 0, dy: 0, active: false };
const joyEl = document.createElement('div');
joyEl.id = 'joy';
joyEl.innerHTML = '<i></i>';
joyEl.className = 'hidden';
document.body.appendChild(joyEl);
const JOY_START = 14, JOY_MAX = 55; // px
renderer.domElement.addEventListener('pointerdown', (e) => {
  if (game.mode !== 'play') return;
  if (e.pointerType === 'mouse') return tapAt(e);
  if (joy.id !== null || pinch.busy()) return;
  joy.id = e.pointerId;
  joy.x = e.clientX;
  joy.y = e.clientY;
  joy.dx = joy.dy = 0;
  joy.active = false;
  try {
    renderer.domElement.setPointerCapture(e.pointerId); // 손가락이 버튼 위로 가도 계속 조이스틱
  } catch {
    /* 일부 브라우저·가짜 포인터는 못 잡음 — 그래도 동작함 */
  }
});
renderer.domElement.addEventListener('pointermove', (e) => {
  if (e.pointerId !== joy.id) return;
  joy.dx = e.clientX - joy.x;
  joy.dy = e.clientY - joy.y;
  const d = Math.hypot(joy.dx, joy.dy);
  if (!joy.active && d > JOY_START && game.mode === 'play') {
    joy.active = true;
    moveTarget = null;
    pendingAct = null;
    joyEl.classList.remove('hidden');
    joyEl.style.left = joy.x + 'px';
    joyEl.style.top = joy.y + 'px';
  }
  if (joy.active) {
    const k = Math.min(1, JOY_MAX / Math.max(d, 1));
    joyEl.firstChild.style.transform = `translate(${joy.dx * k}px, ${joy.dy * k}px)`;
  }
});
const joyEnd = (e) => {
  if (e.pointerId !== joy.id) return;
  const wasJoy = joy.active;
  joy.id = null;
  joy.active = false;
  joyEl.classList.add('hidden');
  if (!wasJoy && e.type === 'pointerup' && !pinch.moved()) tapAt(e);
};
renderer.domElement.addEventListener('pointerup', joyEnd);
renderer.domElement.addEventListener('pointercancel', joyEnd);
function tapAt(e) {
  if (game.mode !== 'play') return;
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  // NPC 클릭
  const ns = curNpcs();
  const hitN = ns.length ? raycaster.intersectObjects(ns.map((n) => n.group), true)[0] : null;
  if (hitN) {
    const npc = ns.find((n) => { let o = hitN.object; while (o) { if (o === n.group) return true; o = o.parent; } return false; });
    if (npc) return goAct({ npc }, npc.group.position, 3.3);
  }
  // 👤 사람(나·다른 사람) 누르기 → 프로필 카드
  const ps = [player, ...(net.peers ? [...net.peers.values()].filter((p) => p.group.visible).map((p) => p.group) : [])];
  const hitPl = raycaster.intersectObjects(ps, true)[0];
  if (hitPl) {
    const grp = ps.find((gp) => { let o = hitPl.object; while (o) { if (o === gp) return true; o = o.parent; } return false; });
    if (grp === player) return game.openProfile({ me: true });
    const peer = grp && [...net.peers.values()].find((p) => p.group === grp);
    if (peer) return game.openProfile({ uid: peer.uid, nick: peer.nick });
  }
  // 나무·바위·의자·수레 같은 맵 물건 클릭
  const hitP = cur.pickables.length ? raycaster.intersectObjects(cur.pickables, true)[0] : null;
  if (hitP) {
    let o = hitP.object;
    while (o && !o.userData.tgt) o = o.parent;
    const t = o?.userData.tgt;
    if (t && (!t.active || t.active())) return goAct({ t }, t.pos, t.r + 0.4);
  }
  const hit = raycaster.intersectObjects(cur.groundMeshes, false)[0];
  if (!hit) return;
  let p = hit.point;
  // 🧱 건물 그림을 눌렀으면 (그림 뒤 땅 말고) 그 건물 앞 걸을 수 있는 자리로 (제작자 12/14)
  const blds = cur.bldCache ||= (() => { const a = []; cur.root.traverse((o) => o.userData.bld && a.push(o)); return a; })();
  const hb = blds.length ? raycaster.intersectObjects(blds, true).find((h) => h.distance < hit.distance) : null;
  if (hb) {
    let o = hb.object;
    while (o && !o.userData.bld) o = o.parent;
    const b = o?.userData.bld;
    if (b) p = new THREE.Vector3(THREE.MathUtils.clamp(hb.point.x, b.x - b.w * 0.4, b.x + b.w * 0.4), 0, b.z + 0.7);
  }
  // 작은 캐릭터도 누르기 쉽게: 땅을 눌러도 NPC 근처면 대화
  const near = ns.find((n) => n.group.position.distanceTo(p) < 1.1);
  if (near) return goAct({ npc: near }, near.group.position, 3.3);
  const t = cur.targets.find((t) => (!t.active || t.active()) && Math.hypot(t.pos.x - p.x, t.pos.z - p.z) < 1.2);
  if (t) return goAct({ t }, t.pos, t.r + 0.4);
  walkTo(p);
  pendingAct = null;
}
let pendingAct = null; // 도착하면 할 일 {npc} | {t}
let waypoints = []; // 자동 이동 경유지
let stuckT = 0;
const lastPos = new THREE.Vector3();

let zoom = 1;
// 두 손가락 확대·축소 (기획 47번 5-1 · 1팀): 벌리면 가까이(zoom 작게) · 오므리면 멀리 — 휠과 같은 0.55~1.6
let zoomAtPinch = 1;
const pinch = pinchZoom(renderer.domElement, {
  onStart() {
    zoomAtPinch = zoom;
    joy.id = null; // 첫 손가락 조이스틱은 멈춤
    joy.active = false;
    joyEl.classList.add('hidden');
  },
  onScale(k) {
    if (game.mode === 'play') zoom = THREE.MathUtils.clamp(zoomAtPinch / k, 0.55, 1.6);
  },
});
let wideUntil = 0; // 🏘️ 빌리지 첫 방문 넓게 보기 (switchMap)
addEventListener('wheel', (e) => {
  if (game.mode !== 'play') return;
  zoom = THREE.MathUtils.clamp(zoom + Math.sign(e.deltaY) * 0.1, 0.55, 1.6);
}, { passive: true });

// 화면 크기 맞추기. 숨은 탭·최소화로 0×0에서 시작하면 resize가 안 올 수 있어서 매 프레임 확인 (크기가 0이면 건너뜀)
let lastW = 0, lastH = 0;
// 📱 보이는 화면(visualViewport) 기준 아래 여백: 카톡·사파리처럼 아래 툴바가 화면을 덮는 브라우저에서
// --vv-bottom = 가려진 아래 높이, --vv-height = 실제 보이는 높이 (대화창·아래 창들이 툴바 위로)
function syncViewportVars() {
  const vv = window.visualViewport;
  const h = vv ? vv.height : innerHeight;
  const hidden = vv ? Math.max(0, innerHeight - (vv.height + vv.offsetTop)) : 0;
  document.documentElement.style.setProperty('--vv-bottom', `${Math.round(hidden)}px`);
  document.documentElement.style.setProperty('--vv-height', `${Math.round(h)}px`);
}
syncViewportVars();
window.visualViewport?.addEventListener('resize', syncViewportVars);
window.visualViewport?.addEventListener('scroll', syncViewportVars);
addEventListener('resize', syncViewportVars);
function fitScreen() {
  if (!innerWidth || !innerHeight || (innerWidth === lastW && innerHeight === lastH)) return;
  lastW = innerWidth;
  lastH = innerHeight;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', fitScreen);

// ── 플레이어 이동 / 충돌 ──────────────────────────
const dir = new THREE.Vector3();
let moving = false;
function updatePlayer(dt) {
  dir.set(0, 0, 0);
  if (keys.has('KeyW') || keys.has('ArrowUp')) dir.z -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) dir.z += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) dir.x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) dir.x += 1;
  if (joy.active && Math.hypot(joy.dx, joy.dy) > JOY_START) {
    dir.x += joy.dx;
    dir.z += joy.dy;
  }
  if (dir.lengthSq() > 0) {
    moveTarget = null;
    pendingAct = null;
    waypoints = [];
  } else if (moveTarget) {
    dir.subVectors(moveTarget, player.position).setY(0);
    const stopDist = pendingAct && !waypoints.length ? (pendingAct.npc ? 1.9 : Math.max(0.5, pendingAct.t.r - 0.35)) : waypoints.length ? 0.3 : 0.12; // 경유지는 가까이 오면 다음으로
    if (dir.length() < stopDist) {
      moveTarget = waypoints.shift() || null;
      if (moveTarget) return;
      dir.set(0, 0, 0);
      if (pendingAct) {
        const a = pendingAct;
        pendingAct = null;
        if (a.npc) return game.startTalk(a.npc);
        if (!a.t.active || a.t.active()) {
          player.rotation.y = Math.atan2(a.t.pos.x - player.position.x, a.t.pos.z - player.position.z);
          return game.interact({ type: a.t.type, t: a.t });
        }
        return;
      }
    }
  }
  moving = dir.lengthSq() > 0;
  // 자동 이동 중 막혀서 못 가면 포기
  if (moving && moveTarget) {
    stuckT = player.position.distanceTo(lastPos) < SPEED * dt * 0.25 ? stuckT + dt : 0;
    if (stuckT > 0.8) { moveTarget = null; pendingAct = null; waypoints = []; stuckT = 0; }
  }
  lastPos.copy(player.position);
  if (moving) {
    dir.normalize();
    const pos = player.position;
    pos.addScaledVector(dir, SPEED * (game.buff() === 'master' ? 1.15 : 1) * dt); // 👑 캠프 마스터: 걷기 +15%
    const cols = cur.colliders;
    for (let pass = 0; pass < 2; pass++) {
      for (const c of cols) if (c.box) pushOutBox(pos, c.box, PLAYER_R);
      else if (c.r > 0) pushOut(pos, c.x, c.z, c.r);
      for (const n of curNpcs()) pushOut(pos, n.group.position.x, n.group.position.z, 0.45);
    }
    cur.clamp(pos);
    pos.y = 0;
    player.rotation.y = angleLerp(player.rotation.y, Math.atan2(dir.x, dir.z), 1 - Math.exp(-dt * 14));
  }
}
// 🧍 대화 시작 때 주민과 1.0 보다 가까우면 화면 옆(좌우)으로 비켜 섬. 벽·건물·다른 주민·맵 밖이면 그 자리는 안 씀 (못 찾으면 그대로)
const TALK_GAP = 1.0;
let sideStep = null; // { from, to, t } 0.25초 동안 미끄러지듯
function standOk(x, z, skip) {
  const v = new THREE.Vector3(x, 0, z), o = v.clone();
  for (const c of cur.colliders) if (c.box) pushOutBox(v, c.box, PLAYER_R);
  else if (c.r > 0) pushOut(v, c.x, c.z, c.r);
  for (const n of curNpcs()) if (n !== skip) pushOut(v, n.group.position.x, n.group.position.z, 0.45);
  cur.clamp(v);
  return v.distanceTo(o) < 1e-3;
}
function sideStepFrom(npc) {
  const p = player.position, q = npc.group.position;
  if (Math.hypot(p.x - q.x, p.z - q.z) >= TALK_GAP) return;
  // 카메라 기준 오른쪽(rx,rz)·카메라 쪽(bx,bz) 방향 (마을 카메라는 +z 뒤에서 봄 → 보통 x 축)
  const f = camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
  const rx = -f.z, rz = f.x, bx = -f.x, bz = -f.z;
  const side = Math.sign((p.x - q.x) * rx + (p.z - q.z) * rz) || 1; // 이미 있던 쪽 먼저
  for (const [s, back] of [[side, 0], [-side, 0], [side, 0.5], [-side, 0.5], [side, -0.5], [-side, -0.5]]) {
    const x = q.x + rx * s * TALK_GAP + bx * back, z = q.z + rz * s * TALK_GAP + bz * back;
    if (standOk(x, z, npc)) { sideStep = { from: p.clone(), to: new THREE.Vector3(x, 0, z), t: 0 }; return; }
  }
}
function updateSideStep(dt) {
  if (!sideStep) return;
  if (game.mode !== 'dialog') return void (sideStep = null);
  sideStep.t = Math.min(1, sideStep.t + dt / 0.25);
  const k = 1 - (1 - sideStep.t) ** 2;
  player.position.lerpVectors(sideStep.from, sideStep.to, k);
  const q = game.talkingTo?.group.position;
  if (q) player.rotation.y = Math.atan2(q.x - player.position.x, q.z - player.position.z);
  if (sideStep.t >= 1) sideStep = null;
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
function findTarget() {
  const p = player.position;
  let best = null, bd = 2.1;
  for (const n of curNpcs()) {
    const d = n.group.position.distanceTo(p);
    if (d < bd) { bd = d; best = n; }
  }
  if (best) return { type: 'npc', npc: best, label: `${best.def.id === 'sora' ? gi('map-icon-camp-shop', '💬') : '💬'} ${best.def.name}와 대화` };
  let bt = null, btd = Infinity;
  for (const t of cur.targets) {
    if (t.active && !t.active()) continue;
    const d = Math.hypot(t.pos.x - p.x, t.pos.z - p.z);
    if (d < t.r && d < btd) { bt = t; btd = d; }
  }
  if (bt) return { type: bt.type, t: bt, label: bt.label() };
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
  if (cur.sky) {
    // 광산·캠프는 시간과 상관없이 고정 조명
    const k = cur.sky;
    scene.background.set(k.bg);
    scene.fog.color.set(k.bg);
    scene.fog.near = k.fog[0];
    scene.fog.far = k.fog[1];
    sun.intensity = k.sun;
    hemi.intensity = k.hemi;
    sun.color.set(k.sunColor);
  } else {
    let k = 0;
    while (k < SKY.length - 2 && h > SKY[k + 1][0]) k++;
    const a = SKY[k], b = SKY[k + 1];
    const f = THREE.MathUtils.clamp((h - a[0]) / (b[0] - a[0]), 0, 1);
    cA.set(a[1]).lerp(cB.set(b[1]), f);
    scene.background.copy(cA);
    scene.fog.color.copy(cA);
    scene.fog.near = 45;
    scene.fog.far = 110;
    sun.intensity = a[2] + (b[2] - a[2]) * f;
    hemi.intensity = a[3] + (b[3] - a[3]) * f;
    sun.color.set('#ffffff');
  }
  const ang = cur.sky?.night ? 0.35 * Math.PI : THREE.MathUtils.clamp((h - 6) / 14, 0, 1) * Math.PI;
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
  const close = game.mode === 'makeup' || game.mode === 'closet';
  // 클로즈업: closeDir(플레이어 → 카메라, 트인 쪽) 기준 앞(f)·오른쪽(r) 방향으로 배치
  const f = closeDir, rx = f.z, rz = -f.x;
  const faceYaw = Math.atan2(f.x, f.z);
  const mobile = innerWidth < 760;
  let slow = false;
  if (close) {
    // 꾸미기 클로즈업: 패널이 덮지 않은 빈 화면 영역 가운데에 얼굴(또는 전신)이 정면으로 오게.
    // 화면 크기·방향(가로/세로)과 상관없이 패널 위치를 직접 재서 맞춘다. 카메라는 수평(내려다보지 않음).
    const body = game.mode === 'closet' && game.ui.closetKind !== 'face';
    const W = innerWidth, H = innerHeight;
    // 패널 위치 (등장 애니메이션 scale에 흔들리지 않게 offset 값 사용)
    const pel = document.getElementById(game.mode === 'makeup' ? 'makeup' : 'closet');
    const pr = { left: pel.offsetLeft, top: pel.offsetTop, width: pel.offsetWidth };
    // 패널이 아래쪽에 깔린 배치(폰·세로)면 위쪽이 빈 곳, 오른쪽에 붙은 배치(PC)면 왼쪽이 빈 곳
    const bottomPanel = pr.width > W * 0.7;
    const fx0 = 0, fy0 = 0, fx1 = bottomPanel ? W : Math.max(W * 0.35, pr.left), fy1 = bottomPanel ? Math.max(H * 0.3, pr.top) : H;
    const cx = (fx0 + fx1) / 2, cy = (fy0 + fy1) / 2;
    const nx = (cx / W) * 2 - 1, ny = 1 - (cy / H) * 2;
    const vt = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), ht = vt * camera.aspect;
    // 보여 줄 크기 (월드 단위): 얼굴 = 머리+머리카락, 전신 = 발끝~머리
    const showH = (body ? 2.15 : 0.85) * S, showW = (body ? 1.0 : 0.72) * S; // 얼굴은 머리카락 위까지
    const fill = body ? 0.82 : 0.7; // 빈 영역의 몇 %를 채울지
    const dist = Math.max(showH / (2 * vt * fill * ((fy1 - fy0) / H)), showW / (2 * ht * fill * ((fx1 - fx0) / W)));
    const ty = p.y + (body ? 1.0 : 1.24) * S; // 화면 가운데에 올 높이
    // 카메라를 옆·아래로 밀어서 그 점이 (nx, ny)에 보이게 (시선은 -f 그대로 → 정면)
    const sx = -nx * dist * ht, sy = -ny * dist * vt;
    // 카메라가 땅 밑으로 가지 않게 높이를 막고, 모자란 만큼만 살짝 숙여서(피치) 같은 자리에 보이게
    const camY = Math.max(p.y + 0.5, ty + sy);
    const pitch = Math.atan(ny * vt) - Math.atan((ty - camY) / dist);
    camPos.set(p.x + f.x * dist + rx * sx, camY, p.z + f.z * dist + rz * sx);
    camLook.set(camPos.x - f.x * dist, camY - dist * Math.tan(pitch), camPos.z - f.z * dist);
    player.rotation.y = angleLerp(player.rotation.y, faceYaw, 1 - Math.exp(-dt * 10));
  } else if (cur.fixedCam) {
    // 🎀 내 방: 앞 두 면이 열린 방을 높은 사선에서 고정으로
    cur.fixedCam(camPos, camLook, camera.aspect);
  } else if (game.mode === 'camp' && campSeat?.onsen) {
    // ♨️ 온천: 바깥쪽 조금 높은 곳에서 나와 김을 내려다봄
    const O = cur.onsen, a = campSeat.ang + Math.sin(clock.elapsedTime * 0.15) * 0.15;
    camPos.set(O.x + Math.sin(a) * 5.2, 2.6, O.z + Math.cos(a) * 5.2);
    camLook.set(O.x + Math.sin(campSeat.ang) * 0.5, 0.6, O.z + Math.cos(campSeat.ang) * 0.5);
    slow = true;
  } else if (game.mode === 'camp' && campSeat?.hammock) {
    // 🌙 해먹: 누운 자리에서 달 쪽 밤하늘을 올려다봄 (천천히 흔들흔들)
    const hp = campSeat.pos, sway = Math.sin(clock.elapsedTime * 0.5) * 0.25;
    camPos.set(hp.x + sway * 0.3, 1.85, hp.z - 0.4);
    camLook.set(hp.x - 15 + sway * 4, 10 + Math.sin(clock.elapsedTime * 0.21) * 1.2, hp.z - 22);
    slow = true;
  } else if (game.mode === 'camp' && campSeat) {
    // 불멍: 앉은 자리 어깨 너머(살짝 옆)에서 천천히 흔들리며 모닥불을 바라봄
    const portrait = camera.aspect < 0.8; // 세로 화면은 옆 각도를 줄이고 더 멀리서 (내 캐릭터가 화면 안에 들어오게)
    const a = campSeat.ang + campSeat.side * ((portrait ? 0.22 : 0.62) + Math.sin(clock.elapsedTime * 0.12) * (portrait ? 0.1 : 0.22));
    const near = 1 - 0.3 * Math.min(1, (campSeat.sat || 0) / 25); // 25초에 걸쳐 30% 다가감
    const fire = cur.fire, R = (portrait ? 9.5 : mobile ? 7.4 : 6.3) * near;
    camPos.set(fire.x + Math.sin(a) * R, portrait ? 4.4 : mobile ? 3.6 : 3.0, fire.z + Math.cos(a) * R);
    camLook.set(fire.x, 0.7, fire.z);
    slow = true;
  } else {
    const z = zoom * (camera.aspect < 0.8 ? 1.35 : 1) * (performance.now() < wideUntil ? 1.6 : 1); // 세로 화면(폰)은 조금 더 멀리 · 빌리지 첫 방문은 더 멀리
    camPos.set(p.x, p.y + 11 * z, p.z + 13 * z);
    camLook.set(p.x, p.y + 0.8, p.z);
  }
  // 클로즈업 동안 가까운 NPC는 숨김 (NPC 머리가 화면을 가리지 않게)
  for (const n of curNpcs()) n.group.visible = !close; // 거울 보는 동안 NPC는 모두 숨김 (화면 가림 방지)
  // 거울(클로즈업)로 들어갈 땐 3배 빠르게 따라가서 위에서 내려다보는 장면이 길게 안 보이게
  const k = 1 - Math.exp(-dt * (slow ? 1.6 : close ? 18 : 6));
  camera.position.lerp(camPos, k);
  lookCur.lerp(camLook, k);
  camera.lookAt(lookCur);
  faceLight.intensity += ((close ? 2.2 : 0) - faceLight.intensity) * k;
  faceLight.position.copy(camera.position);
  faceLight.target.position.set(p.x, p.y + 1.1 * S, p.z);
}

// 클로즈업 카메라 방향 고르기: 말 건 NPC → 플레이어 쪽(트인 쪽)을 먼저 보고,
// 그 방향에 건물·나무가 있으면 조금씩 돌려 가며 빈 곳을 찾는다.
const closeDir = new THREE.Vector3(0, 0, 1);
function pickCloseDir(reach = 5) {
  const p = player.position;
  const n = game.lastTalkNpc;
  const base = n && cur.npcs.includes(n) && n.group.position.distanceTo(p) < 4.5
    ? Math.atan2(p.x - n.group.position.x, p.z - n.group.position.z)
    : Math.atan2(camera.position.x - p.x, camera.position.z - p.z);
  // 1) 바닥 충돌원(건물·나무·기둥)이 카메라 가는 길에 없는지
  const clearFloor = (a) => {
    const dx = Math.sin(a), dz = Math.cos(a);
    for (let d = 0.8; d <= Math.min(reach, 5.2); d += 0.4) {
      const x = p.x + dx * d, z = p.z + dz * d;
      for (const c of cur.colliders) if (c.r > 0 && Math.hypot(x - c.x, z - c.z) < c.r + 0.35) return false;
    }
    return true;
  };
  // 2) 실제 물체(간판·지붕·사인폴 등)가 얼굴 ↔ 카메라 사이를 가리지 않는지 (NPC는 클로즈업 때 숨기므로 제외)
  const head = new THREE.Vector3(p.x, p.y + 1.17 * S, p.z);
  const clearView = (a) => {
    const to = new THREE.Vector3(Math.sin(a) * reach, 0.2, Math.cos(a) * reach);
    closeRay.set(head, to.clone().normalize());
    closeRay.far = to.length();
    for (const h of closeRay.intersectObjects(cur.root.children, true)) {
      if (!h.object.isMesh) continue;
      let o = h.object, skip = false;
      while (o) {
        if (!o.visible || cur.npcs.some((nn) => nn.group === o)) { skip = true; break; }
        o = o.parent;
      }
      if (!skip) return false;
    }
    return true;
  };
  const cands = [];
  for (let k = 0; k <= 9; k++) cands.push(...(k ? [base + k * 0.35, base - k * 0.35] : [base]));
  const ang = cands.find((a) => clearFloor(a) && clearView(a)) ?? cands.find(clearView) ?? cands.find(clearFloor) ?? base;
  closeDir.set(Math.sin(ang), 0, Math.cos(ang));
}
const closeRay = new THREE.Raycaster();
closeRay.camera = camera;

// ── 길 안내 (버튼 + 3D 화살표) ─────────────────────
let guideObj = null;
// 지도 길 안내용 바닥 화살표 (내 발 앞에서 목적지 쪽을 가리킴)
const floorArrow = (() => {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0.75);
  sh.lineTo(0.42, 0.18);
  sh.lineTo(0.16, 0.18);
  sh.lineTo(0.16, -0.5);
  sh.lineTo(-0.16, -0.5);
  sh.lineTo(-0.16, 0.18);
  sh.lineTo(-0.42, 0.18);
  sh.closePath();
  // 제작자 12/23 "가운데 횡단보도에서 사라진다": 도시 바닥 판은 층마다 polygonOffset(-층)으로 앞으로 당겨 그려서(cityGround.js tile, 횡단보도 5층)
  //   y 0.04 인 화살표가 깊이 비교에서 짐 → 화살표는 바닥 판보다 더 크게 당기고(-12) 나중에 그림. 깊이 비교는 그대로라 캐릭터·건물 뒤에선 가려짐
  const mat = new THREE.MeshBasicMaterial({ color: '#ff4fa0', transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -12, polygonOffsetUnits: -24 });
  const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), mat);
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 10;
  const g = new THREE.Group();
  g.add(m);
  g.scale.setScalar(1.5);
  // 그림 화살표 (public/ui/guide-arrow.webp, 위 = 앞쪽) — 오면 도형 대신 (없으면 도형 그대로)
  new THREE.TextureLoader().load('/ui/guide-arrow.webp', (t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    m.geometry.dispose();
    m.geometry = new THREE.PlaneGeometry(0.9, 0.9).translate(0, 0.1, 0);
    mat.map = t;
    mat.color.set('#ffffff');
    mat.alphaTest = 0.04;
    mat.needsUpdate = true;
  }, undefined, () => {});
  g.visible = false;
  scene.add(g);
  return g;
})();
// 지도·사람 목록 (큰 지도용): 주민 = 이름(가게), 같이 있는 사람 = 닉네임
const peerLook = (p) => { try { return p.outfitKey ? JSON.parse(p.outfitKey) : null; } catch { return null; } };
function peopleOnMap() {
  const out = [];
  for (const n of cur.npcs || []) out.push({ x: n.group.position.x, z: n.group.position.z, name: n.def.name, sub: n.def.role, kind: 'npc', look: n.def.look });
  if (net.peers) for (const p of net.peers.values()) {
    if (!p.group.visible || (p.mapId && p.mapId !== cur.id)) continue;
    out.push({ x: p.group.position.x, z: p.group.position.z, name: p.nick || '친구', kind: 'peer', look: peerLook(p) });
  }
  return out;
}
function updateGuide(t) {
  guideT -= 1;
  if (guideT <= 0) { guideObj = game.objective(); guideT = 15; } // 15프레임마다 목표 재계산
  // 지도 길 안내: 도착하면 끝, 바닥 화살표는 내 앞에서 목적지 쪽으로
  if (mapGuide) {
    const dx = mapGuide.pos.x - player.position.x, dz = mapGuide.pos.z - player.position.z;
    if (mapGuide.map !== cur.id) mapGuide = null;
    else if (Math.hypot(dx, dz) < mapGuide.arriveDist) {
      game.toast(`📍 ${mapGuide.place} 도착!`);
      mapGuide = null;
      guideT = 0;
    } else {
      const a = Math.atan2(dx, dz), L = Math.hypot(dx, dz);
      floorArrow.visible = true;
      floorArrow.position.set(player.position.x + (dx / L) * 1.3, 0.06, player.position.z + (dz / L) * 1.3);
      floorArrow.rotation.y = a + Math.PI; // 모양의 +y(뾰족) → 월드 -z 기준이라 반 바퀴
      floorArrow.children[0].material.opacity = (floorArrow.children[0].material.map ? 0.8 : 0.55) + Math.sin(t * 5) * (floorArrow.children[0].material.map ? 0.15 : 0.25);
    }
  }
  if (!mapGuide) floorArrow.visible = false;
  game.ui.updateGuide(guideObj, player.position);
  if (guideObj?.pos) {
    marker.visible = true;
    const h = guideObj.npc ? 2.0 * S + 0.6 : guideObj.where === 'door' ? 2.6 : 1.4;
    marker.position.set(guideObj.pos.x, h + Math.sin(t * 4) * 0.12, guideObj.pos.z);
    marker.rotation.y = marker.userData.sprite ? 0 : t * 2; // 그림은 늘 화면을 봄 (돌리지 않음)
  } else marker.visible = false;
}

// ── 메인 루프 ──────────────────────────────────
const clock = new THREE.Clock();
let saveTimer = 0;
// ── 🏠 2D 방 (CHAR2D): 3D 방 위에 2D 쿼터뷰 그림. 이동·충돌·방 서버는 3D 방 그대로 (칸 = 3D 1m 칸, x·z + 4)
let r2Pending = false, r2Layout = null, myBubble = null, frameN = 0;
let shotPeople = []; // 📸 보여주기 장면의 가짜 사람 (에리카)
game.onMyChat = (text) => (myBubble = { text, until: performance.now() + 5000 });
function walkCells(path) {
  waypoints = path.map(([x, z]) => new THREE.Vector3(x - 4, 0, z - 4));
  moveTarget = waypoints.shift() || null;
  pendingAct = null;
}
function people2D() {
  const now = performance.now();
  const out = [...shotPeople, { key: 'me', me: true, x: player.position.x + 4, z: player.position.z + 4, outfit: game.outfit(), label: state.name || '나', bubble: myBubble && now < myBubble.until ? myBubble.text : null }];
  if (net.peers) for (const p of net.peers.values()) {
    if (!p.group.visible) continue; // 차단한 사람
    let o = {};
    try { o = JSON.parse(p.outfitKey); } catch {}
    const { deco, ...look } = o || {};
    out.push({ key: p.uid, x: p.group.position.x + 4, z: p.group.position.z + 4, outfit: look, label: p.nick + (deco ? ' · 꾸미는 중 ✨' : ''), bubble: p.bubble ? p.bubbleText : null });
  }
  return out;
}
// 📐 방 크기 (기획 25 5-2): 서버 get_room 의 room_size (8 · 10 · 12) — 남의 방이면 그 방 크기
const roomSize = () => (!game.roomOwner && game.roomPreview) || +(game.roomInfo?.room_size || 8); // roomPreview = 모델하우스 미리 보기 (내 방만, 저장 안 함)
const view2DOpts = () => ({
  layout: getMap('room').room,
  size: roomSize(),
  getPeople: people2D,
  getMe: () => (game.mode === 'play' ? { x: player.position.x + 4, z: player.position.z + 4 } : null),
  onWalk: (path) => game.mode === 'play' && walkCells(path),
  onTapItem: (it, d) => {
    if (d?.tap === 'makeup' && !game.roomOwner) return game.openMakeup();
    game.toast(`🎀 ${d?.name || '소품'}${game.roomOwner ? ' — 루루 팬시숍에서 팔아요' : ''}`);
  },
  onTapPerson: (p) => game.mode === 'play' && game.openProfile(p.me ? { me: true } : { uid: p.key, nick: (p.label || '').split(' · ')[0], outfit: p.outfit }),
  onToast: (t) => game.toast(t),
  // 🛏️ 내 방 침대에 누우면 '잘까요?' (남의 방에선 눕기만)
  onLie: () => { if (!game.roomOwner && game.mode === 'play') game.askSleep('room'); },
});
let splashOff = false, splashFrames = 0;
function update2DRoom() {
  if (!CHAR2D || r2Pending || room2d.editing) return;
  const room = getMap('room');
  const want = cur.id === 'room' && !room.gardenView;
  const who = want ? game.roomOwner || 'me' : null;
  if (who !== homeFor) {
    homeFor = who;
    if (who) game.home.show(game.roomOwner);
    else game.home.hide();
  }
  if (want && !room2d.visible) {
    r2Pending = true;
    r2Layout = room.room;
    window.__splashStep?.(70);
    room2d.view(view2DOpts()).finally(() => (r2Pending = false));
  } else if (!want && room2d.visible) {
    room2d.hide();
    endTrial('leave'); // ✨ 체험은 내 방을 나가면 끝
  }
  else if (want && (r2Layout !== room.room || room2d.size !== roomSize())) {
    r2Layout = room.room;
    room2d.setLayout(room.room, roomSize());
  }
}
// 🔒 첫 방은 '나만 보기' (서버 기본값 private) → 첫 저장 때 한 번만 "친구에게 보여 줄까?" (11번 F)
function askShareOnce() {
  if (state.askedShare || !isOnline(game)) return;
  state.askedShare = true;
  game.changed();
  setTimeout(() => {
    if (game.mode !== 'decor' && game.mode !== 'play') return;
    const vis = game.myRoomInfo?.visibility || 'private';
    if (vis !== 'private') return;
    game.ui.dialog('내 룸 공개', '예쁘게 꾸몄다! 친구에게 보여 줄까?\n지금은 나만 볼 수 있어 (나중에 [방 설정]에서도 바꿀 수 있어)', [
      { label: '친구에게 보여 주기', fn: async () => {
        game.ui.closeDialog();
        const r = await setRoomInfo({ vis: 'friends' });
        if (r?.error) return game.toast('바꾸지 못했어요 — [방 설정]에서 다시 해 봐요');
        game.onRoomInfoSaved({ visibility: 'friends' });
        game.toast('이제 친구가 놀러 올 수 있어요');
      } },
      { label: '아직 나만', html: '<img class="lk-ic" src="/icons/ui-lock.webp" alt="" draggable="false"> 아직 나만', fn: () => game.ui.closeDialog() },
    ]);
  }, 700);
}
// 🎁 튜토리얼 ② 선물 3개 — 하나씩 열면 안에 든 것 보여 주기 (시작 지급 세트 그대로, 상자만)
function openGift(n) {
  if (n >= GIFTS.length) {
    return game.tutAdvance(false, '선물 다 열었어!'); // 토스트 2개가 쌓여 [이동]을 가리던 것 → 하나로
  }
  const [title, inside] = GIFTS[n];
  if (n > 0) return openGiftBox(n, title, inside); // 상자 창의 [🎁 다음 선물]로 바로 이어서 (묻는 창 한 번만)
  game.mode = 'dialog';
  game.ui.dialog(`${title} (${n + 1}/3)`, n === 0 ? `${stepBubble(2)}\n이사 선물이 3개 도착했어!` : '다음 선물도 열어 볼까?', [
    { label: '열기', fn: () => { game.endTalk(); openGiftBox(n, title, inside); } },
    { label: '건너뛰기', fn: () => { game.endTalk(); game.tutAdvance(true); } },
  ]);
}
// 🎁 선물 상자 여는 연출 (2팀 giftBox.js, 기획 45 4-A-2 #1) — 못 불러오면 예전처럼 토스트
function openGiftBox(n, title, inside) {
  Promise.all([import('./giftBox.js'), import('./gyaruXmas.js')]).then(([{ showGiftBox, START_GIFT_ITEMS, XMAS_GIFT_ITEMS }, { isGyaruXmas }]) => {
    game.mode = 'dialog';
    const last = n === GIFTS.length - 1;
    const xmas = n === 1 && isGyaruXmas() ? XMAS_GIFT_ITEMS.filter((x) => game.roomOwned(x.code) > 0) : []; // 🎄 받은 크리스마스 소품 (2팀 45번)
    return showGiftBox({ title: `${title} (${n + 1}/${GIFTS.length})`, items: [...(START_GIFT_ITEMS[n] || []), ...xmas], button: last ? '꾸미러 가기' : '다음 선물', note: last ? '[꾸미기]에서 [추천 자리에 한 번에 놓기]로\n받은 걸 한 번에 놓을 수도 있어' : '' })
      .then(() => { if (game.mode === 'dialog') game.mode = 'play'; openGift(n + 1); });
  }).catch(() => { game.toast(`${inside} 받았어!`); setTimeout(() => openGift(n + 1), 500); });
}
// ✨ 처음 해 보기 체크리스트 (튜토리얼 뒤, 다 하면 사라짐) — 보상은 그 행동의 claim_first
// 📱 제작자 12/21 '초반 미션 화면이 방을 다 가림' → 한 번에 하나만: 위 HUD 카드 아래 작은 한 줄 '미션 2/6 · …' · 누르면 그 미션으로 · 끝나면 다음 미션
let checkEl = null;
const CK_SHORT = { first_roomshot: '방 사진 저장하기', first_sell: '정원 데이지 키워 납품', room_info: '방 이름·태그 정하기', first_buy: '상점에서 사서 방에 놓기', first_visit: '이웃 방 구경 가기' };
function renderChecklist() {
  if (state.tut < TUT_DONE) return checkEl?.remove();
  const done = (k) => !!(game.claims?.['first:' + k] || game.claims?.[k] || (k === 'free:brow' && game.claims?.free?.brow));
  const left = CHECKLIST.filter(([, k]) => !done(k));
  if (!left.length || state.checklistHidden) return void (checkEl?.remove(), (checkEl = null));
  if (!checkEl) {
    checkEl = document.createElement('div');
    checkEl.id = 'checklist';
    document.body.appendChild(checkEl);
    checkEl.onclick = (e) => {
      const go = e.target.closest('[data-go]')?.dataset.go;
      if (e.target.closest('[data-x]')) {
        state.checklistHidden = true;
        game.changed();
        return renderChecklist();
      }
      if (!go || game.mode !== 'play') return;
      if (go === 'photo') return cur.id === 'room' && !game.roomOwner ? game.openPhoto() : (game.goRoom(), game.toast('내 방에서 위 [사진]을 눌러 봐'));
      if (go === 'garden') return game.gardenUI?.open();
      if (go === 'makeup') return game.openMakeup();
      if (go === 'roominfo') return game.roomInfoUI?.open(game.myRoomInfo);
      if (go === 'visit') return game.openVisit();
      if (go === 'village') return game.goVillage();
    };
  }
  const [t0, k0, go, coin] = left[0], n = CHECKLIST.length - left.length + 1; // 지금 할 미션 하나 (n번째 / 전체)
  const t = CK_SHORT[k0] || t0; // 한 줄 카드엔 짧은 이름 (긴 정원 5단계 등)
  const html = `<button class="ck-one" data-go="${go}"><span class="ck-step">미션 ${n}/${CHECKLIST.length}</span><span class="ck-t">${t}</span>${coin ? `<b class="ck-coin">+${coin}<img class="hm-cur" src="/ui/ui-coin.png" alt="코인" draggable="false"></b>` : ''}</button><button class="ck-x" data-x title="숨기기" aria-label="숨기기">✕</button>`;
  if (checkEl.dataset.h !== html) { checkEl.innerHTML = html; checkEl.dataset.h = html; }
  placeChecklist();
}
// 위 HUD 카드(코인) 바로 아래 · 방 가운데·캐릭터를 안 가리게 (2팀 벨라 짚기는 HUD 카드 아래부터 봄 → 이 카드 높이 ≈ 36px)
function placeChecklist() {
  if (!checkEl) return;
  const r = document.querySelector('#hud .stats')?.getBoundingClientRect();
  checkEl.style.top = `${r && r.height ? Math.round(r.bottom + 6) : 130}px`;
}
addEventListener('resize', placeChecklist);
setInterval(renderChecklist, 2000); // 미션을 끝내면 2초 안에 다음 미션으로
// 💗 찜 (결제 없이 갖고 싶어요 — 테스트 판단 기준 4번). 지금은 이 기기 + 진행 저장, 서버 함수가 나오면 같이 보냄
// 서버(wish_toggle·my_wishes)가 기준, 혼자 하기면 이 기기(state.wish). 처음 서버에 붙으면 예전 state.wish 를 한 번 옮김
let wishes = null; // 서버 찜 Set (null = 아직 못 받음)
game.isWished = (sku) => (wishes ? wishes.has(sku) : (state.wish || []).includes(sku));
game.toggleWish = async (sku, name) => {
  let on;
  if (isOnline(game) && wishes) {
    const r = await wishToggle(sku);
    if (r.error) return game.toast(r.error === 'too_many' ? '💗 찜은 200개까지예요' : '찜하지 못했어요 — 잠시 뒤 다시');
    on = !!r.on;
    if (on) wishes.add(sku);
    else wishes.delete(sku);
  } else {
    state.wish ||= [];
    on = !state.wish.includes(sku);
    state.wish = on ? [...state.wish, sku] : state.wish.filter((k) => k !== sku);
    game.changed();
  }
  game.toast(on ? `💗 ${name} 찜! 세일·신상 소식 오면 알려 줄게` : `💔 ${name} 찜 뺐어요`);
};
game.wishList = () => (wishes ? [...wishes] : state.wish || []);
async function syncWishes() {
  const r = await myWishes();
  if (r?.error || !Array.isArray(r)) return;
  wishes = new Set(r);
  const old = (state.wish || []).filter((k) => !wishes.has(k));
  for (const k of old) {
    const t = await wishToggle(k);
    if (!t.error && t.on) wishes.add(k);
  }
  if (state.wish?.length) {
    state.wish = [];
    game.changed();
  }
}
// 🎀 방 소품 산 수 → 꾸미기 목록의 가진 수
game.roomOwned = (code) => getMap('room').owned?.[code] || 0;
// 💎 체험 막대의 루비 [구매하기]는 한 번 더 눌러야 결제 (테마 상점처럼 두 번 · 5초 안에) — 2팀 12/23
function rubyTwoTap(d, buy) {
  let armed = 0;
  return async () => {
    if (Date.now() - armed > 5000) {
      armed = Date.now();
      return { ok: false, msg: `💎 ${d.ruby} 루비로 살까요? 한 번 더 누르면 결제돼요` };
    }
    armed = 0;
    return buy();
  };
}
game.onRoomBought = (code, r) => {
  const room = getMap('room');
  if (r?.room_items && typeof r.room_items === 'object') room.owned = { ...r.room_items };
  else room.owned[code] = (room.owned[code] || 0) + 1;
  room.saveLocal();
};
// 📸 방 사진 모드 (2D 방에서, 내 방·남의 방 모두 — 내 캐릭터만 찍힘)
game.photo = new PhotoMode(game);
// 🏠 내 홈피 + 📝 스토리 (home.js) — 2D 방에 들어오면 그 방 주인 홈피 카드·스토리 줄
game.home = new HomeUI(game);
game.openStory = (kind = 'mood') => !trialBlocked(game.toast, '스토리를 올릴') && game.home.stories.compose(kind); // ➕ 스토리 시트(2팀)에서 부르기용
let homeFor = undefined;
loadServerFeatures(SUPABASE_URL, SUPABASE_ANON_KEY).then(() => game.chat?.updateAccess?.());
// 💎 프리미엄 얼굴형 가격표 확인 (새 아바타일 때만, 가격표는 공개 읽기 — schema-04)
if (A51 && SUPABASE_URL) fetch(`${SUPABASE_URL}/rest/v1/catalog?sku=eq.faceshape:diva&select=price`, { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` } })
  .then((r) => (r.ok ? r.json() : []))
  .then((rows) => { game.premiumFace = rows?.[0]?.price === PREMIUM_FACE_PRICE; if (game.mode === 'closet') game.ui.renderCloset?.(); })
  .catch(() => { game.premiumFace = false; });
game.openPhoto = () => {
  if (!CHAR2D || cur.id !== 'room' || game.mode !== 'play') return;
  if (trialBlocked(game.toast, '사진을 찍을')) return;
  moveTarget = null;
  waypoints = [];
  game.photo.open({
    getMe: () => ({ x: player.position.x + 4, z: player.position.z + 4, outfit: game.outfit() }),
    onSaved: () => {
      game.claimFirst('first_roomshot');
      game.tutEvent?.('roomshot');
    },
  });
};
// 🎨 2D 꾸미기 (방 주인만). 손님은 저장된 모습 + 내 머리 위 "꾸미는 중 ✨"
function openDecor2D(opts = {}) {
  if (game.mode !== 'play') return;
  const room = getMap('room');
  game.mode = 'decor';
  moveTarget = null;
  waypoints = [];
  return room2d.edit({
    size: +(game.myRoomInfo?.room_size || 8),
    trial: opts.trial,
    layout: room.room,
    owned: room.owned,
    onPlace: (it, d) => d?.kind === 'top' && game.tutEvent('prop'),
    hint: () => (state.tut >= 1 && state.tut < TUT_DONE ? stepText(state.tut) : ''), // 📌 꾸미기 화면 튜토리얼 안내 줄 (2팀 room2d.js)
    onSave: async (layout) => {
      if (trialActive()) return { ok: false, message: '✨ 체험 중에는 저장할 수 없어요 — [구매하기]하거나 체험을 끝내 주세요' };
      const res = await saveMyRoom(layout);
      if (res.ok) {
        game.tutEvent('save');
        askShareOnce();
        room.room = sanitizeRoom(layout);
        room.rebuild();
        room.saveLocal();
        game.unstuck();
      }
      return res;
    },
    onClose: () => {
      endTrial('leave'); // ✨ 꾸미기를 나가면 체험도 끝 (체험 물건은 저장 안 됨)
      game.mode = 'play';
      r2Layout = null;
      room2d.view(view2DOpts());
      game.unstuck();
      setTimeout(() => game.tutPrompt(), 400); // 튜토리얼 다음 단계 안내 (📸 사진)
    },
  });
}
function tick() {
  fitScreen();
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  if (game.mode === 'play') {
    updatePlayer(dt);
    updateTime(dt);
    target = findTarget();
    game.ui.setAction(target?.label || null);
    updateGuide(t);
    saveTimer += dt;
    if (saveTimer > 10) { saveTimer = 0; game.save(); }
  } else {
    moving = false;
    game.ui.setAction(null);
    marker.visible = false;
    if (game.mode !== 'fade') game.ui.updateGuide(null, player.position);
  }
  if (game.mode === 'tp' && tp) {
    tp.left = (tp.until - performance.now()) / 1000;
    tp.sparkT -= dt;
    if (tp.sparkT <= 0) {
      tp.sparkT = 0.12;
      fx('sparkle', player.position.clone().setY(Math.random() * 1.6), 3);
    }
    travel.setCount(Math.max(1, Math.ceil(tp.left)));
    if (tp.left <= 0) {
      const id = tp.id;
      tp = null;
      travel.hideCountdown();
      fx('sparkle', player.position.clone().setY(0.8), 24);
      game.mode = 'fade';
      game.ui.fade(() => switchMap(id), () => {
        game.mode = 'play';
        fx('sparkle', player.position.clone().setY(0.6), 20);
      });
    }
  }
  // 🌲 캐릭터보다 카메라 쪽(앞)에 있어 화면 아래를 막는 나무는 반투명 (maps.js m.fadeTrees) — 캐릭터를 가리거나 화면 앞을 덮는 소나무
  if (cur.fadeTrees) {
    const px = player.position.x, pz = player.position.z;
    for (const ft of cur.fadeTrees) {
      const dx = ft.obj.position.x - px, dz = ft.obj.position.z - pz;
      const block = dz > 1.2 && dz < 16 && Math.abs(dx) < 3.2 + ft.r + dz * 0.35; // 앞쪽으로 갈수록 화면에 넓게 보이므로 폭도 넓힘
      const want = block ? 0.28 : 1;
      if (Math.abs(ft.op - want) < 0.01) continue;
      ft.op += (want - ft.op) * Math.min(1, dt * 6);
      ft.obj.traverse((o) => {
        if (!o.isMesh) return;
        // 원래 값(maps.js fade0) 기준으로: 발밑 그림자(원래 반투명 0.28)는 그대로 옅게, 그림은 불투명으로 돌아오면 원래 자르기 값 0.4
        //   (예전엔 자르기 값이 늘 0.08 → 외곽선 밖 흰 반투명 점이 1px 테두리로 보였고, 그림자도 불투명이 됐음 — 관리자 12/24)
        const f0 = o.userData.fade0, solid = ft.op > 0.99;
        if (!f0) return;
        o.material.transparent = f0.transparent || !solid;
        o.material.opacity = f0.opacity * (solid ? 1 : ft.op);
        o.material.depthWrite = f0.depthWrite && solid;
        if (f0.alphaTest) o.material.alphaTest = solid ? f0.alphaTest : 0.08; // 반투명일 때만 낮춤 (그림이 통째로 안 잘리게)
      });
    }
  }
  // 🪵 캠프 표지판: 가까이 가면 판이 커짐 (기획 24-4-1)
  if (cur.signs) for (const sg of cur.signs) {
    const want = game.mode === 'play' && player.position.distanceTo(sg.pos) < 2.6 ? 1.35 : 1;
    sg.board.scale.setScalar(sg.board.scale.x + (want - sg.board.scale.x) * Math.min(1, dt * 8));
  }
  if (game.mode === 'fish' && fishing) {
    updateTime(dt);
    fishing.t -= dt;
    if (fishing.phase === 'wait' && fishing.t <= 0) {
      fishing.phase = 'bite';
      fishing.t = FISHING.window;
      cur.setBobber('bite');
      game.ui.showFish(true, '❗ 입질! 지금 당겨요!', true);
    } else if (fishing.phase === 'bite' && fishing.t <= 0) {
      game.toast('🐟 놓쳤어요… 다시 던져 봐요');
      game.stopFishing();
    }
  }
  if (game.mode === 'camp') {
    updateTime(dt);
    // 앉아서 쉬면 기력이 참 — 불멍 게임 10분에 +4 · 해먹 +2
    const per10 = campSeat?.onsen ? ENERGY.onsenPer10Min : campSeat?.hammock ? ENERGY.restPer10Min : ENERGY.firePer10Min;
    if (state.energy < ENERGY.max) {
      state.energy = Math.min(ENERGY.max, state.energy + (dt * GAME_MIN_PER_SEC / 10) * per10);
      game.ui.updateEnergy();
    }
    if (campSeat && !campSeat.hammock && !campSeat.onsen) {
      campSeat.sat = (campSeat.sat || 0) + dt;
      campSeat.heartT = (campSeat.heartT || 0) + dt;
      if (campSeat.heartT > 12) { // 💗 마음 하트: 모닥불 위로 하트가 몽글몽글
        campSeat.heartT = 0;
        fx('harvest', cur.fire.clone().setY(1.2), 5);
      }
    }
    if (grilling && !grilling.burnt) {
      grilling.t += dt;
      if (grilling.t >= GRILL_SEC) grilling.done = true;
      if (grilling.t >= GRILL_SEC + BURN_SEC) grilling.burnt = true; // 너무 오래 두면 탐
      cur.setGrill?.(grilling.color, grilling.burnt ? 2.2 : grilling.t / GRILL_SEC);
      game.ui.campUpdate(grilling);
    }
  }
  animateAvatar(player, t, moving, dt);
  updateSideStep(dt);
  updateOnsenRipple(t);
  if (game.mode === 'camp' && campSeat?.onsen) {
    player.userData.body.position.y = ONSEN_SINK + Math.sin(t * 1.2) * 0.02; // ♨️ 어깨까지 잠김 (살짝 둥실) — 그림 C-2 물은 땅 높이(0.03)라 예전(물 0.42)보다 더 내림
  } else if (game.mode === 'camp') {
    // 앉은 자세: 다리를 앞으로 펴고 몸을 통나무 높이로
    for (const l of player.userData.legs || []) l.rotation.x = -1.45;
    player.userData.body.position.y = -0.13;
  }
  if (cur.npcs.length) updateNPCs(cur.npcs, dt, t, player.position, game.talkingTo);
  cur.update(t, dt);
  snow.update(dt, camera.position, cur.id !== 'room' && snowOn()); // ❄️ 겨울 눈 (방은 2D 그림이라 뺌)
  updateBgm(cur.id, state.time, game.bgmOverride || (SHOP_MODES.has(game.mode) ? 'shop' : null)); // 🎵 맵별 배경음악 (곡 바뀔 때만 일함, 옷·소품·네일·메이크업 창 = 가게 곡)
  updateParticles(dt);
  updateLighting();
  updateCamera(dt);
  minimap.update(player.position, player.rotation.y);
  net.sendPlayerState({ mapId: cur.id, pos: player.position, rot: player.rotation.y, outfit: CHAR2D && game.mode === 'decor' ? { ...game.outfit(), deco: 1 } : game.outfit(), name: state.name });
  net.update?.(dt, t); // 다른 유저 부드럽게 따라가기·말풍선
  // 🎀 방 안에서는 캐릭터를 가구 비율에 맞게 줄임 (이미지 02)
  const avScale = cur.id === 'room' ? ROOM_AVATAR_SCALE : TOWN_AVATAR_SCALE;
  if (player.scale.x !== avScale) player.scale.setScalar(avScale);
  if (net.peers) for (const p of net.peers.values()) if (p.group.scale.x !== avScale) p.group.scale.setScalar(avScale);
  game.social.update(); // 차단한 사람 숨김
  update2DRoom();
  if ((frameN = (frameN + 1) % 20) === 0) game.chat?.updateAccess?.(); // 채팅 권한 (방 주인·단짝, 기능 스위치)
  // 2D 방이 화면을 덮으면 3D 는 안 그림 · 2D 방 그림을 불러오는 동안에도 안 그림 (옛 3D 빈 분홍 방이 잠깐 보이던 것, 제작자 12/13)
  if (!room2d.visible && !r2Pending && !game.gardenUI?.g2d.visible) renderer.render(scene, camera); // 🌷 가든 2D 가 덮으면 3D 도 안 그림
  // 🎀 첫 로딩 화면(index.html #splash) 닫기: 방이면 2D 방이 다 그려진 뒤, 다른 맵이면 3D 가 몇 장 그려진 뒤
  if (window.__splashDone && !splashOff) {
    if (room2d.visible || (!r2Pending && !(CHAR2D && cur.id === 'room' && !getMap('room').gardenView) && ++splashFrames > 3)) {
      splashOff = true;
      requestAnimationFrame(() => requestAnimationFrame(() => window.__splashDone()));
    }
  }
  requestAnimationFrame(tick);
}
window.__splashStep?.(40); // 게임 코드까지 불러옴
tick();
import('./startLogin.js').then((m) => m.maybeShowStart()); // 🔑 iOS·토스 시작 화면 로그인 — 기기에 계정이 없을 때만 (기획 43, 2팀 12/17)

// ── 시작 ──────────────────────────────────────
if (SHOT) game.tutPrompt = () => {}; // 📸 스크린샷 장면(test·admin ?shot=): 튜토리얼 안내 안 띄움 (2팀 shotMode.js)
if (SHOT1) {
  // 📸 보여주기 장면: 서버 연결·튜토리얼·환영 안내 없이 바로 장면
  game.mode = 'play';
  game.refreshAvatar();
  game.refreshNameTag();
  game.ui.updateHUD();
  runShot1(game, { getPeopleExtra: (p) => (shotPeople = p) });
} else if (state.started && state.tut >= 1) {
  game.mode = 'play';
  game.toast(`💖 ${state.name}, 다시 왔구나! ${state.day}일째`);
  goOnline();
  setTimeout(() => game.tutPrompt(), 1500);
} else {
  // 새 유저(또는 예전에 첫 꾸미기 도중 나간 사람): 닉네임 없이 바로 내 방으로.
  // 기본 옷 3벌 입고 시작 → 튜토리얼 1 '내 모습 고르기'(무료) → … → 온라인 기능 쓸 때 ✏️ 닉네임
  state.started = true;
  if (!state.items.length) {
    state.wear.top = game.addItem('tee', '#ff7fbf').uid;
    state.wear.bottom = game.addItem('skirt', '#ffffff').uid;
    state.wear.shoes = game.addItem('boots', '#ff7fbf').uid;
  }
  state.tut = 1;
  state.tutVersion = TUT_VERSION;
  state.lookChosen = false;
  game.mode = 'play';
  game.refreshAvatar();
  game.refreshNameTag();
  game.changed();
  goOnline(); // 이 기기에 예전 닉네임이 있으면 바로 연결, 없으면 ✏️ 안내
  setTimeout(() => game.tutPrompt(), 900);
}
addEventListener('beforeunload', () => game.save());
initCurrencyIcons(); // 💰💎 → 그림 (파일 없으면 아무것도 안 함)
if (import.meta.env.DEV) {
  window.__game = game;
  game.renderer = renderer; // 성능 점검용 (renderer.info)
  game.camera = camera;
}

// 📸 스토어 스크린샷 '보여주기 장면' (?shot=dm|story|story-view, test·admin 만 — shotFlag.js)
if (SHOT) import('./shotMode.js').then((m) => m.runShot(game, SHOT));
// 🎎 2D 종이인형 45조합 점검 화면 (?dolltest=1) — 기획 15번 합격 기준 ⭐1
if (new URLSearchParams(location.search).has('dolltest')) import('./dollTest.js').then((m) => m.runDollTest());
// 🎎 2D 나나 큰 그림 보기 (?dollview=1) — 기획 15번 합격 기준 ⭐3 (참고 그림과 나란히 '나나 맞다' 판단)
if (new URLSearchParams(location.search).has('dollview')) import('./dollView.js').then((m) => m.runDollView());
// 🏠 2D 쿼터뷰 방 시험 (?room2d=1) — 기획 15번 7장
if (new URLSearchParams(location.search).has('room2d')) import('./room2d.js').then((m) => m.runRoom2d());
