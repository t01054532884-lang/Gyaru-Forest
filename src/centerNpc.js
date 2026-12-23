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
import { CHAPTER } from './tutorial.js';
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
    id: 'res_bella', key: 'bella', name: '벨라', center: 'shop', booth: S.booth, tag: '갸루 상점 · 벨라', style: '', sub: shopSub,
    home: [S.booth[0] + 1.15, 0, S.booth[1] + 1.5], wander: 0, // 부스 카운터 오른쪽 앞 (부스를 안 가리게)
    // 12/23 제작자: 차양이 벨라 머리 · 얼굴을 덮음 — 카메라가 38° 내려다봐서 세운 그림(스프라이트) 윗부분이 깊이로 약 1m 뒤로 눕는데
    // 부스보다 0.85만 앞이라 얼굴 높이가 부스 판 뒤로 들어갔음 → 1.5 앞(머리 꼭대기 · 이름표까지 부스 판보다 앞)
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
// 누르기 (residents.js residentTalk → 여기) — 12/21 제작자: 대화창에 닫기가 없어 못 나감
// startTalk 가 game.mode = 'dialog' 로 바꾸는데 예전엔 바로 상점 · 출석판(또는 토스트만)을 열고 endTalk 를 안 불러서
// 창을 닫아도 대화 상태로 남아 움직일 수 없었음 → 작은 대화 카드 + 닫기(오른쪽 위) · 바깥 누르기 · Esc · 뒤로가기 모두 endTalk
const TALK_CSS = `
#cn-talk{position:fixed;inset:0;z-index:40;display:flex;align-items:flex-end;justify-content:center;background:rgba(40,10,30,.42)}
#cn-talk .cn-box{width:min(560px,100%);background:#fff8fb;border:3px solid #ff4fa0;border-bottom:none;border-radius:24px 24px 0 0;box-shadow:0 -6px 24px rgba(255,79,160,.25);overflow:hidden;padding-bottom:env(safe-area-inset-bottom)}
@media (min-width:761px){#cn-talk{align-items:center}#cn-talk .cn-box{border-bottom:3px solid #ff4fa0;border-radius:24px}}
#cn-talk .cn-head{display:flex;align-items:center;gap:8px;padding:12px 14px 8px;background:linear-gradient(180deg,#ffe1f0,#fff4fa)}
#cn-talk .cn-head b{flex:1;font-size:18px;color:#d63384}
#cn-talk .cn-x{border:none;background:#ffe6f2;border-radius:50%;width:36px;height:36px;font-size:18px;color:#b3306e;cursor:pointer;flex:none}
#cn-talk .cn-line{margin:6px 18px 4px;font-size:16px;line-height:1.5;color:#5a2a47}
#cn-talk .cn-note{margin:2px 18px 0;font-size:13px;color:#8a4f74}
#cn-talk .cn-row{display:flex;gap:8px;padding:12px 16px 16px}
#cn-talk .cn-row button{flex:1;padding:12px;border-radius:14px;border:2px solid #ffb3d6;background:#fff;color:#b3306e;font-size:15px;font-family:inherit;cursor:pointer}
#cn-talk .cn-row button.main{background:linear-gradient(180deg,#ff6fb5,#ff3d9a);border-color:#ff3d9a;color:#fff}
`;
let talkEl = null;
export function centerTalk(npc, game) {
  game.kok?.hide();
  const r = npc.def;
  if (!document.getElementById('cn-talk-css')) {
    const st = document.createElement('style');
    st.id = 'cn-talk-css';
    st.textContent = TALK_CSS;
    document.head.appendChild(st);
  }
  talkEl?.remove();
  const online = isOnline(game);
  const shop = r.center === 'shop';
  // 벨라 한마디도 판마다 (웹엔 루비 충전 · 광고가 없음) — '루비 충전도 광고 보상도' 대신 shopSub()
  const lines = shop ? r.lines.map((s) => (s.includes('루비 충전도') ? `${shopSub()} 다 여기서!` : s)) : r.lines;
  const line = lines[Math.floor(Math.random() * lines.length)];
  const act = shop ? '갸루 상점 열기' : '출석판 보기';
  const note = !shop && !online ? '<div class="cn-note">출석판은 로그인하면 볼 수 있어요</div>' : '';
  const el = (talkEl = document.createElement('div'));
  el.id = 'cn-talk';
  el.innerHTML = `<div class="cn-box" role="dialog" aria-label="${r.tag}"><div class="cn-head"><b>${r.tag}</b><button class="cn-x" data-a="close" aria-label="닫기">✕</button></div><div class="cn-line">${line}</div>${note}<div class="cn-row">${shop || online ? `<button class="main" data-a="go">${act}</button>` : ''}<button data-a="close">나중에</button></div></div>`;
  document.body.appendChild(el);
  // 뒤로가기(안드로이드 · 토스 · 브라우저) = 한 칸 history 를 쌓아 두고 popstate 에 닫기
  let closed = false, pushed = false;
  try {
    history.pushState({ cnTalk: 1 }, '');
    pushed = true;
  } catch {}
  const close = (fromBack) => {
    if (closed) return;
    closed = true;
    el.remove();
    if (talkEl === el) talkEl = null;
    removeEventListener('keydown', onKey, true);
    removeEventListener('popstate', onPop);
    if (pushed && !fromBack && history.state?.cnTalk) history.back();
    if (game.talkingTo === npc || game.mode === 'dialog') game.endTalk();
  };
  const onKey = (e) => {
    if (e.code === 'Escape') {
      e.stopImmediatePropagation();
      close();
    }
  };
  const onPop = () => close(true);
  addEventListener('keydown', onKey, true);
  addEventListener('popstate', onPop);
  el.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'close' || e.target === el) return close();
    if (a === 'go') {
      close();
      return shop ? game.openGyaruShop?.() : game.openAttendance7?.();
    }
  });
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
  boothIntro(game, npcs);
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

// 처음 마을에 온 날: 부스 위 반짝이 3초 + 튜토리얼 ③(빌리지 구경) 중이면 콕 가이드가 벨라를 한 번 짚어 줌 (기획 47번 1장)
// - 스위치 centerNpc 꺼져 있으면 아무것도 안 함 (반짝이 · 콕 · 저장 모두 없음)
// - 한 번만 (localStorage) · 짚은 뒤 3.5초(또는 누르면) 원래 튜토리얼 안내(모모)로 돌아감
const INTRO_KEY = 'garu.boothIntro47';
function boothIntro(game, npcs) {
  const bella = npcs.find((n) => n.def.center === 'shop');
  if (!bella) return;
  const _w = new THREE.Vector3();
  const rect = () => {
    if (!bella.group.visible || !game.camera) return null;
    _w.copy(bella.group.position).setY(bella.group.position.y + 1.2).project(game.camera);
    if (_w.z > 1) return null;
    const x = (_w.x * 0.5 + 0.5) * innerWidth, y = (-_w.y * 0.5 + 0.5) * innerHeight;
    return { x: x - 34, y: y - 60, w: 68, h: 120 };
  };
  // 벨라 머리 위 짚을 칸이 화면 안 · 위 HUD(코인 카드 · 첫10분 카드) 아래 · 아래 메뉴줄 위에 다 들어오나
  const onScreen = () => {
    const q = rect();
    if (!q) return false;
    const bottomOf = (s) => Math.max(0, ...[...document.querySelectorAll(s)].map((e) => e.getBoundingClientRect()).filter((b) => b.height).map((b) => b.bottom));
    const top = bottomOf('#hud .stats, #quest, #checklist') + 4; // #checklist: 1팀 738820b 처음 해 보기 한 줄 카드 (튜토리얼 뒤에만, #quest 와 같이 안 나옴)
    const bar = document.querySelector('#menubar')?.getBoundingClientRect();
    const bot = (bar?.height ? bar.top : innerHeight) - 4;
    return q.x >= 4 && q.x + q.w <= innerWidth - 4 && q.y >= top && q.y + q.h <= bot;
  };
  let busy = false, at = 0;
  const tryIt = () => {
    if (game.mapId !== 'plaza' || game.mode !== 'play') return void (at = 0);
    at ||= performance.now(); // 광장에서 페이드가 끝난 시각 — 원래 ③ 안내(약 1.5초 뒤)가 먼저 뜬 다음에 덮어씀 (2.5초 뒤)
    if (busy || !on('centerNpc') || localStorage.getItem(INTRO_KEY) || performance.now() - at < 2500) return;
    if (!bella.group.visible || !bella.group.parent || document.querySelector('#dialog:not(.hidden), #erika-coord, #map-view')) return;
    if (!onScreen()) return; // 12/21 실서버: 광장 입구(북쪽)에 도착하면 360폭에선 벨라가 화면 밖 → 콕이 말풍선만 뜸. 벨라가 화면(HUD 카드 아래 ~ 메뉴줄 위)에 들어오면 그때
    busy = true;
    localStorage.setItem(INTRO_KEY, '1');
    sparkle(bella.group.parent, bella.def.booth);
    if (CHAPTER(game.state?.tut) !== 3 || !game.kok) return;
    let back = 0;
    const done = () => {
      if (back) return;
      back = setTimeout(() => game.tutPrompt?.(), 0); // 원래 ③ 안내(모모 짚기)로
    };
    game.kok.show({ target: rect, dim: false, step: 3, total: 4, text: `여기가 갸루 상점이야! ${shopSub()}은 벨라한테`, onTap: done, onSkip: () => game.tutSkip?.() });
    setTimeout(done, 3500);
  };
  setInterval(tryIt, 500);
}

// 부스 위 반짝이 3초 (별 모양 작은 스프라이트 9개가 번갈아 깜빡)
let starTex = null;
export function sparkle(root, at) {
  if (!starTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.3, 'rgba(255,190,225,1)');
    g.addColorStop(1, 'rgba(255,61,154,0.15)'); // 핫핑크 테두리 — 밝은 바닥에서도 보이게
    x.fillStyle = g;
    x.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? 7 : 30, a = (i * Math.PI) / 4 - Math.PI / 2;
      x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r);
    }
    x.fill();
    starTex = new THREE.CanvasTexture(c);
    starTex.colorSpace = THREE.SRGBColorSpace;
  }
  const stars = [];
  for (let i = 0; i < 9; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, transparent: true, depthWrite: false }));
    s.position.set(at[0] + (Math.random() - 0.5) * 2.8, 0.9 + Math.random() * 1.8, at[1] + 0.5 + Math.random() * 0.4); // 부스 앞면 (위쪽은 폰에서 첫10분 카드에 가림)
    s.userData.ph = Math.random() * Math.PI * 2;
    s.renderOrder = 11;
    root.add(s);
    stars.push(s);
  }
  const t0 = performance.now();
  const tick = (t) => {
    const k = (t - t0) / 1000;
    if (k > 3) {
      for (const s of stars) (root.remove(s), s.material.dispose());
      return;
    }
    const fade = Math.min(1, k / 0.3, (3 - k) / 0.5);
    for (const s of stars) {
      const v = (Math.sin(k * 7 + s.userData.ph) + 1) / 2;
      s.scale.setScalar(0.5 + v * 0.5);
      s.material.opacity = fade * (0.35 + v * 0.65);
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
