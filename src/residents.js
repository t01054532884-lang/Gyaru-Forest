// 🏠 빌리지 주민 갸루 4명 (기획 45번 4장 · 4-A-2 #4 — 개발 2팀 12/18)
// - 광장·갸루 대로·모모 동상 앞·크리스마스 트리 옆을 천천히 걷고 가끔 멈춤 (npcs.js 의 NPC 로 같이 움직임)
// - 이름표 = '🏠 주민' (진짜 유저인 척 ✕ · 채팅·친구 신청 ✕)
// - 누르면 4버튼: 👋 인사 · 💡 팁 · 📸 같이 찍기 · 👗 코디 보기 (에리카 코디 카드 재사용 — 입어 보기 · 안 가진 것 사기)
// - 코디는 상점에서 파는 옷만 (색도 파는 색). 매주 월요일 바꾸기 = 서버 catalog_meta 'resident_looks' { yuna: {look}, ... } (관리자팀) — 없으면 아래 기본
// - 같은 맵에 진짜 유저가 10명 넘으면 주민은 2명만 (혼잡 방지)
import { buildAvatar } from './avatar.js';
import { renderDoll } from './paperdoll.js';
import { isWinter } from './winter.js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
import { TUT_DONE } from './tutorial.js';
import { isOnline } from './eco.js';
import { on } from './features.js';
import { CENTER_NPCS, centerTalk, initCenterNpcs } from './centerNpc.js'; // 기획 47번 벨라·하나

const MK = {
  hime: { lens: '#8a5a9a', shadow: 'deep', shadowColor: '#9a7ab0', liner: 'gyaru', lashes: 'doll', blush: 'round', blushColor: '#ffb3c6', lip: 'glossy', lipColor: '#d0607a', glitter: 'on', sticker: 'star' },
  leo: { lens: '#7a4a2a', shadow: 'deep', shadowColor: '#c98a5e', liner: 'gyaru', lashes: 'volume', brow: 'thin', browColor: '#e8c070', blush: 'nose', blushColor: '#ff8a7a', lip: 'gradient', lipColor: '#d9a08a', glitter: 'on', sticker: 'tear' },
  y2k: { lens: '#ff6fb5', liner: 'cat', lashes: 'volume', blush: 'round', blushColor: '#ff9ec4', lip: 'glossy', lipColor: '#ff6fb5', glitter: 'on', sticker: 'heart' },
  winter: { lens: '#8fe8ff', shadow: 'deep', shadowColor: '#ff9ec4', liner: 'gyaru', lashes: 'doll', blush: 'yopparai', blushColor: '#ff8aa8', lip: 'glossy', lipColor: '#ff4d6d', glitter: 'on', sticker: 'star' },
};
// 기본 코디 (기획 45 4-2 표). ria 는 겨울(12/15~1/6)엔 겨울 옷, 그 밖엔 사계절 옷
const LOOKS = {
  yuna: { skin: '#f3c09a', hair: '#2b2230', hairStyle: 'hime', faceShape: 'oval', top: { id: 'lace_blouse', color: '#2b2230' }, bottom: { id: 'leather_pleats', color: '#2b2230' }, shoes: { id: 'platform', color: '#2b2230' }, hand: { id: 'chain_bag', color: '#cfd3dc' }, neck: { id: 'cross_chain', color: '#cfd3dc' }, makeup: MK.hime },
  chika: { skin: '#b9784c', hair: '#fff3c4', hairStyle: 'side_wave', faceShape: 'vline', top: { id: 'leopard_tee' }, bottom: { id: 'denim_mini', color: '#9ad8ff' }, shoes: { id: 'ugg_mini', color: '#8a5533' }, makeup: MK.leo },
  momo: { skin: '#ffe6d8', hair: '#ffb3d9', hairStyle: 'twin', faceShape: 'round', top: { id: 'knit_crop', color: '#ffb3d9' }, bottom: { id: 'pleats', color: '#ff3d9a' }, shoes: { id: 'maryjane_platform', color: '#ffffff' }, hand: { id: 'mini_bag_heart', color: '#ff3d9a' }, acc: { id: 'tiara_heart', color: '#ff3d9a' }, makeup: MK.y2k },
  ria: isWinter()
    ? { skin: '#e0a47a', hair: '#fff3c4', hairStyle: 'high_pony', faceShape: 'vline', top: { id: 'fur_coat', color: '#ffffff' }, bottom: { id: 'pleats', color: '#2b2230' }, shoes: { id: 'buckle_boots', color: '#2b2230' }, acc: { id: 'rudolph_band' }, makeup: MK.winter }
    : { skin: '#e0a47a', hair: '#fff3c4', hairStyle: 'high_pony', faceShape: 'vline', top: { id: 'zip_hoodie', color: '#ff3d9a' }, bottom: { id: 'pleats', color: '#2b2230' }, shoes: { id: 'platform', color: '#2b2230' }, acc: { id: 'tiara_heart', color: '#cfd3dc' }, makeup: MK.winter },
};
// 도시 마을 자리 (world.js CITY: 분수 -7,15 · 스폰 = 모모 동상 앞 -4.9,9.6 · 트리 = 분수 왼쪽 뒤 · 갸루 대로 |x|<3)
export const RESIDENTS = [
  { id: 'res_yuna', key: 'yuna', name: '유나', style: '히메 갸루', home: [-4.6, 0, 16.4], wander: 2.2, lines: ['오늘 분수 앞 조명 완전 예쁘지 않아?', '블랙에 실버 하나면 끝이야', '체인 백은 진리… 뭐든 다 어울려'] },
  { id: 'res_chika', key: 'chika', name: '치카', style: '호피 갸루', home: [0.6, 0, 3.2], wander: 3.2, lines: ['이 호피 티 오늘 새로 샀어~', '데님 미니엔 양털 부츠가 국룰!', '갸루 대로는 걸을 때마다 런웨이야'] },
  { id: 'res_momo', key: 'momo', name: '모모', style: '핑크 Y2K', home: [-3.2, 0, 10.8], wander: 1.6, greeter: true, lines: ['어서 와~ 갸루 빌리지 처음이지?', '핑크는 많을수록 좋아', '하트 미니백 완전 Y2K 감성이지?'] },
  { id: 'res_ria', key: 'ria', name: '리아', style: '겨울 갸루', home: [-9.2, 0, 12.6], wander: 1.4, lines: isWinter() ? ['크리스마스엔 블랙 산타가 진리', '트리 앞에서 소원 빌었어?', '퍼 코트 하나면 눈 와도 안 추워~'] : ['시즌 바뀌면 나도 옷 바꿔 입어', '하이 포니는 활동하기 딱이야!', '핫핑크 집업 완전 내 최애'] },
];
const TIPS = [
  '미나 꾸미기샵에선 사기 전에 입어 볼 수 있어!',
  '가든에서 꽃 키워서 납품하면 코인이 쏠쏠해 💰',
  '세라 메이크업샵 첫 눈썹은 무료래~',
  '오른쪽 위 지도를 누르면 가게랑 사람이 다 보여',
  '이웃 방 구경 가면 꾸미기 아이디어가 막 떠올라!',
  '폰 → 공식 갸루 앱에서 에리카 코디도 볼 수 있어',
];
export const isResident = (def) => !!def?.resident;
export const residentDefs = () => [
  ...RESIDENTS.map((r) => ({ ...r, resident: true, tagName: `주민 · ${r.name}`, role: r.style, look: LOOKS[r.key] })),
  ...CENTER_NPCS.map((r) => ({ ...r, resident: true, tagName: r.tag, role: r.style })), // 47번: 스위치 centerNpc 꺼져 있으면 initResidents 가 빼 둠
];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// 👋 말 걸기 (dialogue.js talkTo → 여기)
export function residentTalk(npc, game, msg) {
  const r = npc.def;
  if (r.center) return centerTalk(npc, game); // 47번 벨라(상점) · 하나(출석)
  game.kok?.hide(); // 👆 콕 가이드 말풍선이 대화 창을 가리지 않게
  if (r.greeter && canGraduate(game)) return graduation(game);
  game.ui.dialog(`주민 · ${r.name}`, msg || pick(r.lines), [
    { label: '인사', fn: () => residentTalk(npc, game, `${pick(['반가워~', '안녕안녕! 오늘 코디 귀엽다!', '하이~ 같이 놀자!'])}\n(${r.name}는 빌리지에 사는 주민이에요)`) },
    { label: '팁', fn: () => residentTalk(npc, game, pick(TIPS)) },
    { label: '같이 찍기', fn: () => { game.endTalk(); photoWith(game, r); } },
    { label: '코디 보기', fn: () => { game.endTalk(); openLook(game, r); } },
  ], { grid: true });
}
export function openLook(game, r) {
  game.tutEvent?.('resident'); // 👆 튜토리얼 ③ 주민 코디 보기
  import('./erikaCoord.js').then((m) => m.openErikaCoord(game, game.phone, { look: lookOf(r), who: r.name, title: `${r.name}의 오늘 코디 · ${r.style}` }));
}
const lookOf = (r) => server[r.key] || LOOKS[r.key];

// 📸 같이 찍기: 내 캐릭터 + 주민 나란히 한 장 (폰에 저장)
async function photoWith(game, r) {
  const W = 800, H = 1000;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#ffd6ea');
  g.addColorStop(1, '#ff9ec8');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.font = '64px sans-serif';
  for (let i = 0; i < 14; i++) heart(c, (i * 137) % W, 80 + ((i * 251) % (H - 120)), 14 + (i % 3) * 8, ['#ff3d9a', '#ffffff', '#2b2230'][i % 3]); // 장식 하트 (이모지 ✕)
  const doll = async (look, x) => {
    const d = document.createElement('canvas');
    d.width = 1024;
    d.height = 1536;
    await renderDoll(d, look, { size: 'big', expr: 'smile' }).catch(() => {});
    c.drawImage(d, x, 170, 420, 630);
  };
  await doll(game.outfit(), -10);
  await doll(lookOf(r), 390);
  c.fillStyle = 'rgba(255,255,255,.88)';
  c.fillRect(0, H - 150, W, 150);
  c.fillStyle = '#e0287a';
  c.font = 'bold 44px Jua, sans-serif';
  c.textAlign = 'center';
  c.fillText(`${game.state.name || '나'} × ${r.name}`, W / 2, H - 88);
  c.font = '30px Jua, sans-serif';
  c.fillStyle = '#8a6a7a';
  c.fillText('갸루 빌리지에서', W / 2, H - 40);
  const url = cv.toDataURL('image/jpeg', 0.86);
  const el = document.createElement('div');
  el.id = 'res-photo';
  el.style.cssText = 'position:fixed;inset:0;z-index:99970;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:rgba(60,20,50,.6);font-family:Jua,sans-serif';
  el.innerHTML = `<img src="${url}" alt="같이 찍은 사진" style="width:min(80vw,360px);border-radius:18px;box-shadow:0 0 0 4px #fff,0 8px 24px rgba(0,0,0,.3)" />
    <div style="display:flex;gap:8px"><button data-a="save" style="border:0;border-radius:999px;padding:10px 18px;background:#ff4fa0;color:#fff;font:700 16px Jua,sans-serif">폰에 저장</button><button data-a="x" style="border:0;border-radius:999px;padding:10px 18px;background:#fff;color:#c0306e;font:700 16px Jua,sans-serif">닫기</button></div>`;
  document.body.appendChild(el);
  el.onclick = (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'save') {
      const l = document.createElement('a');
      l.download = `gyaru-village-${r.key}.jpg`;
      l.href = url;
      l.click();
      game.toast('내려받았어요');
    }
    if (a === 'x' || e.target === el) el.remove();
  };
}

// 🎁 ④ 졸업 선물 (45번 2-2): 모모가 상자 건넴 → 여는 연출 → 옷 1개 고르기 → 서버 claim_first('tutorial_done') (1팀)
//   튜토리얼 ④ 차례이거나, ④를 건너뛰었지만 아직 못 받았을 때 (gradPending) — 받으면 gradGot
export const canGraduate = (game) => !game.state.gradGot && (game.state.tut === 9 || (game.state.tut >= TUT_DONE && !!game.state.gradPending));
async function graduation(game) {
  game.mode = 'dialog';
  game.ui.dialog('주민 · 모모', '첫 10분 다 했다! 완전 잘했어\n이거 졸업 선물이야. 열어 봐!', [
    { label: '열기', fn: async () => {
      game.endTalk();
      game.mode = 'dialog';
      const { showGiftBox } = await import('./giftBox.js');
      await showGiftBox({ title: '졸업 선물 · 모모', items: [{ img: '/ui/ui-coin.png', alt: '코인', name: '코인' }, { img: '/icons/ui-boost.webp', alt: '영양제', name: '영양제' }, { img: '/icons/ui-newcloth.webp', alt: '옷', name: '옷 1개 고르기' }], button: '옷 고르러 가기' });
      game.mode = 'play';
      giveGrad(game);
    } },
    ...(game.state.tut === 9 ? [{ label: '건너뛰기', fn: () => { game.endTalk(); game.tutSkip(); } }] : [{ label: '나중에', fn: () => game.endTalk() }]),
  ]);
}
// 서버 지급 = 1팀 game.graduationGift (옷 고르기 창 → claim_graduation). 받았으면 claims 'first:tutorial_done'
function giveGrad(game) {
  const s = game.state;
  const after = () => {
    const got = !!game.claims?.['first:tutorial_done'];
    s.gradGot = got;
    s.gradPending = !got;
    game.changed();
    if (!got) game.toast(isOnline(game) ? '졸업 선물은 조금 뒤에 모모한테 다시 받아 줘' : '닉네임을 정하면 모모한테 졸업 선물을 받을 수 있어요');
    if (s.tut === 9) game.tutEvent('graduate');
  };
  if (!game.graduationGift) return after();
  game.graduationGift(after);
}

function heart(c, x, y, s, col) {
  c.save();
  c.translate(x, y);
  c.scale(s / 16, s / 16);
  c.beginPath();
  c.moveTo(0, 5);
  c.bezierCurveTo(-14, -5, -6, -16, 0, -8);
  c.bezierCurveTo(6, -16, 14, -5, 0, 5);
  c.fillStyle = col;
  c.globalAlpha = 0.7;
  c.fill();
  c.restore();
}

// '주민' 이름표 = 그림 스티커 (관리자팀 46번 resident-nametag · 호피 · 리본 · 집 참 — 이모지 🏠 대신, 제작자 12/18). 그림을 못 불러오면 글자 이름표 그대로
function badgeTags(res) {
  const img = new Image();
  img.onload = () => {
    for (const n of res) {
      const tag = n.group.children.find((o) => o.isSprite && o.material?.map?.image instanceof HTMLCanvasElement);
      const c = tag?.material.map.image;
      if (!c) continue;
      const ctx = c.getContext('2d');
      const font = '"Jua", "Malgun Gothic", sans-serif';
      const text = n.def.tagName, sub = (n.def.sub ? n.def.sub() : n.def.role) || ''; // 47번 벨라 = 판마다 (centerNpc shopSub)
      const H = 156, W = Math.round((H * img.naturalWidth) / img.naturalHeight), x = (512 - W) / 2;
      ctx.clearRect(0, 0, 512, 160);
      ctx.drawImage(img, x, 2, W, H);
      // 글자 자리 = 리본(왼쪽 위 ~0.33W) 오른쪽 분홍 칸 0.34W~0.92W — 긴 이름('갸루 상점 · 벨라')이 리본에 덮이던 것 (12/18)
      const cx = x + W * 0.63, room = W * 0.56;
      const fit = (px, str) => {
        ctx.font = `${px}px ${font}`;
        const k = Math.min(1, room / ctx.measureText(str).width);
        ctx.font = `${Math.floor(px * k)}px ${font}`;
      };
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#c2185b';
      fit(38, text);
      ctx.fillText(text, cx, sub ? 72 : 86);
      if (sub) {
        ctx.fillStyle = '#8a4f74';
        fit(25, sub);
        ctx.fillText(sub, cx, 110);
      }
      tag.material.map.needsUpdate = true;
      // 좁은 폰(토스 360폭)에선 이름표가 깨알 → 1.35배 (토스 검토 20261217-17)
      if (innerWidth < 420 && !tag.userData.narrowScaled) { tag.scale.multiplyScalar(1.35); tag.userData.narrowScaled = true; }
    }
  };
  img.src = '/ui/resident-nametag.webp';
}

// 서버 주간 코디 (catalog_meta 'resident_looks') + 혼잡하면 2명만
let server = {};
export function initResidents(game, npcs, { me, peers }) {
  const res = npcs.filter((n) => isResident(n.def));
  if (!res.length) return;
  badgeTags(res);
  fetch(`${SUPABASE_URL}/rest/v1/catalog_meta?key=eq.resident_looks&select=value`, { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` } })
    .then((r) => (r.ok ? r.json() : []))
    .then((rows) => {
      const v = rows?.[0]?.value;
      if (!v || typeof v !== 'object') return;
      server = v;
      for (const n of res) if (v[n.def.key]) buildAvatar(n.group, v[n.def.key]);
    })
    .catch(() => {});
  const extra = new Set(res.filter((n) => !n.def.greeter && !n.def.center && n.def.key !== 'yuna')); // 붐빌 때 쉬는 주민 (치카·리아)
  // 1초마다: 붐비면(진짜 유저 10명 넘게) 2명만 · 내가 30m 넘게 멀면 안 그림 (폰 가볍게)
  initCenterNpcs(game, res);
  const step = () => {
    const busy = game.mapId === 'plaza' && peers() >= 10;
    const p = me();
    for (const n of res) {
      const off = (busy && extra.has(n)) || (!!n.def.center && !on('centerNpc')); // 47번 센터 NPC 는 스위치 따라
      if (off !== !!n.away) {
        n.away = off; // 쉬는 동안은 NPC 목록에서 빼 둠 (안 눌리고 안 부딪힘 — 레이캐스트는 visible 을 안 봄)
        const i = npcs.indexOf(n);
        if (off && i >= 0) npcs.splice(i, 1);
        if (!off && i < 0) npcs.push(n);
      }
      n.group.visible = !off && Math.hypot(n.group.position.x - p.x, n.group.position.z - p.z) < 30;
    }
  };
  step();
  setInterval(step, 1000);
}
