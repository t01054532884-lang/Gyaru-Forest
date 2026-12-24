import { A51 } from './avatar51Flag.js'; // 프리미엄 얼굴형 안내는 새 아바타에서만
import { BODY_PRICES, PREMIUM_FACE_PRICE, CLOTHES, KIND_NAME, COLOR_NAMES, hasColorPick, shopColor, clothColorsOf, colorName } from './avatar.js';
import { isWinter } from './winter.js';
import { RUBY_SHOWN } from './platform.js'; // 📱 iOS 앱은 💎 루비 선택지 숨김
import { FISH, CAMP_SHOP, FISH_RODS, FISH_SELL_TIERS, tierPay, tierRate } from './items.js';
import { residentTalk } from './residents.js';
import { itemIcon } from './icons.js'; // 🖼️ 매점 재료·생선 그림

const pick = (a) => a[Math.floor(Math.random() * a.length)];
import { TUT_DONE } from './tutorial.js';
import { ROOM_ITEMS, isOpen } from './roomItems.js';
import { pay, isOnline, RUBY_BUY } from './eco.js'; // 💰 돈은 서버 함수로만 (혼자 하기면 브라우저에서 계산)
// 농사(씨앗·작물 팔기·할머니 퀘스트)·광산(코코 보석상·광물 수레·곡괭이)·원석 공방은 기획 13번대로 지움 — 돈은 🌷 가든

export function talkTo(npc, game) {
  if (npc.def.resident) return residentTalk(npc, game); // 🏠 주민 갸루 (기획 45)
  ({ lulu, mina, sunja, sera, rena, haru, yuri, riko, koko_guide: kokoGuide, sora, kira })[npc.def.id](npc, game);
}

// ── 루루: 팬시숍 ────────────────────────────
const LULU_HI = [
  '꺄~ 왔어? 오늘도 완전 귀엽잖아 💖 루루 팬시숍이야!',
  '헐 대박, 마침 하트 네온 신상 들어왔는데!',
  '방 꾸미는 거 완전 재밌지? 소품 하나만 바꿔도 분위기 달라져 🎀',
];
const LULU_CHAT = [
  '작은 소품은 책상·선반·화장대 위에 올릴 수 있어! 반짝이는 자리 봤지?',
  '곰돌이 인형이랑 카세트 라디오는 커서 자리를 두 칸 써~',
  '창문 있는 벽엔 장식을 못 걸어. 대신 왼쪽 벽 나머지 칸은 다 돼!',
  '안 쓰는 건 팔면 산 값의 30% 돌려줄게 (팬시숍 열리면!)',
  '미나 언니네 가게 가봤어? 거기 티아라 진짜 예쁘다니까 👑',
];
// 🎀 루루 팬시숍 (가구·소품·벽 장식·바닥·벽지). 사고팔기는 서버 eco_buy/eco_sell 붙이면 열림
const SHOP_KINDS = [['furniture', '🪑 가구'], ['prop', '🎁 작은 소품'], ['wall', '🖼️ 벽 장식'], ['floor', '🧱 바닥'], ['wallpaper', '🧱 벽지']];
// 🎀 루루 팬시숍 = 2D 방 소품 (그림 있는 것). 사기 = 서버 eco_buy 'room:<code>' (보유 수 +1) · 💗 찜 = 결제 없이 갖고 싶어요 (13번 3-2)
const FANCY_KINDS = [['new', '✨ 신상 갸루 라인'], ['floor', '🪑 가구'], ['rug', '🧵 러그'], ['wall', '🖼️ 벽 장식'], ['top', '🎁 위에 올리는 소품'], ['small', '👜 바닥 소품']];
function fancyShop(npc, game, msg) {
  game.ui.dialog(npc.def.name, msg || `뭐 볼래? 💖 (지금 ${game.state.coins}💰)\n산 건 [🎀 꾸미기]에서 바로 놓을 수 있어!`, [
    ...FANCY_KINDS.map(([k, n]) => ({ label: n, fn: () => fancyList(npc, game, k) })),
    { label: '💗 내 찜 목록', fn: () => wishList(npc, game) },
    { label: '↩ 돌아가기', fn: () => lulu(npc, game) },
  ], { grid: true });
}
function fancyList(npc, game, kind) {
  // ✨ 신상 갸루 라인(기획 21번): 새 소품은 따로 모아 보여 줌 (종류 칸에도 같이 나옴)
  const list = Object.entries(ROOM_ITEMS).filter(([, d]) => d.art && d.price > 0 && isOpen(d) && (kind === 'new' ? d.newLine : d.kind2d === kind));
  game.ui.dialog(npc.def.name, `골라골라~ (지금 ${game.state.coins}💰)`, [
    ...list.map(([code, d]) => ({ label: `${game.isWished?.(`room:${code}`) ? '💗 ' : ''}${kind !== 'new' && d.newLine ? '✨ ' : ''}${d.name} · ${d.price}💰`, fn: () => fancyItem(npc, game, code) })),
    { label: '↩ 돌아가기', fn: () => fancyShop(npc, game) },
  ], { grid: true });
}
function fancyItem(npc, game, code) {
  const d = ROOM_ITEMS[code];
  const have = game.roomOwned?.(code) || 0;
  game.ui.dialog(npc.def.name, `${d.name} · ${d.price}💰${have ? ` (지금 ${have}개 있음)` : ''}\n방에 놓으면 완전 예쁠걸? ✨`, [
    { label: `💳 살래 (${d.price}💰)`, disabled: game.state.coins < d.price, fn: () => buyRoom(npc, game, code) },
    { label: game.isWished?.(`room:${code}`) ? '💔 찜 빼기' : '💗 찜', fn: async () => { await game.toggleWish?.(`room:${code}`, d.name); fancyItem(npc, game, code); } },
    { label: '↩ 다른 거 볼래', fn: () => fancyList(npc, game, d.kind2d) },
  ]);
}
async function buyRoom(npc, game, code) {
  const d = ROOM_ITEMS[code];
  if (game.state.coins < d.price) return fancyShop(npc, game, '앗 돈이 모자라~ 🥲');
  const r = await pay(game, 'eco_buy', { sku: `room:${code}`, qty: 1 }, () => void (game.state.coins -= d.price));
  if (r.error) return fancyShop(npc, game, r.msg);
  game.onRoomBought?.(code, r);
  game.fx('harvest', game.player.position);
  game.changed();
  game.claimFirst?.('first_buy');
  fancyShop(npc, game, `${d.name} 득템! 💖 [🎀 꾸미기]에서 놓아 봐`);
}
function wishList(npc, game) {
  const list = (game.wishList?.() || game.state.wish || []).map((k) => (k.startsWith('room:') ? k.slice(5) : k)).filter((k) => (ROOM_ITEMS[k] && isOpen(ROOM_ITEMS[k]) && !ROOM_ITEMS[k].ruby) || CLOTHES[k.split(':')[1]]);
  game.ui.dialog(npc.def.name, list.length ? '💗 찜해 둔 것들! 세일·신상 소식 오면 알려 줄게' : '아직 찜한 게 없어~ 마음에 드는 거 💗 눌러 둬!', [
    ...list.filter((k) => ROOM_ITEMS[k]).map((k) => ({ label: `💗 ${ROOM_ITEMS[k].name} · ${ROOM_ITEMS[k].price}💰`, fn: () => fancyItem(npc, game, k) })),
    { label: '↩ 돌아가기', fn: () => fancyShop(npc, game) },
  ], { grid: true });
}

function lulu(npc, game) {
  game.ui.dialog(npc.def.name, pick(LULU_HI), [
    // 제작자 12/11: 그림 카드 화면 (예전 버튼 목록은 화면이 없을 때만)
    { label: '🎀 팬시숍 구경', fn: () => (game.openFancyShop ? game.openFancyShop() : fancyShop(npc, game)) },
    { label: '💬 수다 떨기', fn: () => game.ui.dialog(npc.def.name, pick(LULU_CHAT), [{ label: 'ㅋㅋ 그치그치', fn: () => lulu(npc, game) }]) },
    { label: '안녕~ 👋', fn: () => game.endTalk() },
  ]);
}

const MINA_HI = [
  '언니 왔어? 오늘 메이크업 미쳤다 ✨',
  '어머 그 옷 뭐야~ 완전 내 스타일인데?',
  '꾸미는 게 인생이지 💅 뭐 보여줄까?',
];
const MINA_CHAT = [
  '트윈테일은 진짜 국룰이야. 한 번 해보면 못 벗어나 🎀',
  '태닝 피부에 금발 롱웨이브… 이게 바로 갸루 정석이지 😎',
  '돈 모아서 티아라 사면 마을에서 제일 반짝일걸? 👑',
  '산 옷은 가방(🎒)에 들어가! 가방에서 눌러서 갈아입으면 돼~',
];

function mina(npc, game) {
  const s = game.state;
  if (false) { // (예전 인사 튜토리얼 — 리본룸 튜토리얼로 교체)
    game.ui.dialog(
      npc.def.name,
      '헐 언니 기본 옷 너무 귀엽다~ 난 미나야 💅\n옷이랑 액세서리는 우리 가게에서 사면 되고, 산 건 전부 가방(🎒)에 들어가.\n가방 열어서 누르면 바로 갈아입을 수 있어!\n아 그리고 동쪽 립스틱 간판 있는 데가 세라 언니네 메이크업샵이야. 화장은 거기서 받아~',
      [{ label: '응 꼭 올게! 💕', fn: () => { game.endTalk(); game.tutAdvance(); } }]
    );
    return;
  }
  game.ui.dialog(npc.def.name, pick(MINA_HI), [
    // 제작자 12/11: 그림 목록 · 입어 보기 먼저 (예전 버튼 목록 shopMenu 는 꾸미기샵 화면이 없을 때만)
    { label: '🛍️ 쇼핑할래', fn: () => (game.openClothShop ? game.openClothShop() : shopMenu(npc, game)) },
    { label: '💬 수다 떨기', fn: () => game.ui.dialog(npc.def.name, pick(MINA_CHAT), [{ label: '인정 💯', fn: () => mina(npc, game) }]) },
    { label: '안녕~ 👋', fn: () => game.endTalk() },
  ]);
}

function shopMenu(npc, game, msg) {
  const s = game.state;
  game.ui.dialog(npc.def.name, msg || `뭐 보러 왔어? (지금 ${s.coins}💰)\n하트핀이랑 꽃왕관은 순자 할머니가 주신대!`, [
    { label: '👚 상의', fn: () => kindMenu(npc, game, 'top') },
    { label: '👗 하의', fn: () => kindMenu(npc, game, 'bottom') },
    { label: '👘 원피스', fn: () => kindMenu(npc, game, 'dress') },
    { label: '👢 신발', fn: () => kindMenu(npc, game, 'shoes') },
    { label: '🧦 양말', fn: () => kindMenu(npc, game, 'legs') },
    { label: '🎀 머리 장식', fn: () => kindMenu(npc, game, 'acc') },
    { label: '📿 목·귀', fn: () => kindMenu(npc, game, 'neck') },
    { label: '👜 가방', fn: () => kindMenu(npc, game, 'hand') },
    { label: '↩ 돌아가기', fn: () => mina(npc, game) },
  ], { grid: true });
}

function kindMenu(npc, game, kind) {
  const s = game.state;
  const opts = [];
  for (const [id, c] of Object.entries(CLOTHES)) {
    if (c.kind !== kind || !c.price || (c.winter && !isWinter())) continue; // ❄️ 겨울 옷은 시즌에만
    const ownedAcc = !!c.color && s.items.some((i) => i.id === id);
    opts.push({
      label: ownedAcc ? `✔ ${c.icon} ${c.name} (가방에 있음)` : `${c.icon} ${c.name} · ${c.price}💰`,
      disabled: ownedAcc || s.coins < c.price,
      fn: () => {
        if (!hasColorPick(c)) tryOn(npc, game, id, shopColor(c));
        else colorMenu(npc, game, id);
      },
    });
  }
  opts.push({ label: '↩ 돌아가기', fn: () => shopMenu(npc, game) });
  game.ui.dialog(npc.def.name, `${KIND_NAME[kind]} 골라골라~ (지금 ${s.coins}💰)`, opts, { grid: true });
}

function colorMenu(npc, game, id) {
  const c = CLOTHES[id];
  if (!hasColorPick(c)) return tryOn(npc, game, id, shopColor(c)); // 무늬·색 고정 옷(산타·호피)은 색 고르기 없음
  // 🎨 기획 41: 옷마다 2~3색 = 색마다 상품 (이미 가진 색은 못 삼)
  const has = (col) => game.state.items.some((i) => i.id === id && i.color === col);
  const opts = clothColorsOf(id).map((col) => ({ label: has(col) ? `✔ ${colorName(id, col)}` : colorName(id, col), swatch: col, disabled: has(col), fn: () => tryOn(npc, game, id, col) }));
  opts.push({ label: '↩ 다른 거 볼래', fn: () => kindMenu(npc, game, c.kind) });
  game.ui.dialog(npc.def.name, `${c.name}, 무슨 색으로 할래? (${c.price}💰)`, opts, { grid: true });
}

// 👗 사기 전에 입어 보기 (15번 전신 미리보기 — 결제는 그대로): 큰 그림에 입혀 보고 [사기] / [다른 색]
function tryOn(npc, game, id, color) {
  const c = CLOTHES[id];
  game.previewOutfit?.({ kind: c.kind, id, color });
  game.tutEvent?.('tryon'); // 👆 튜토리얼 ② 옷 입어 보기 (45번)
  const back = () => {
    game.previewOutfit?.(null);
    if (!hasColorPick(c)) kindMenu(npc, game, c.kind);
    else colorMenu(npc, game, id);
  };
  game.ui.dialog(npc.def.name, `어때? 잘 어울린다~ 💕 (${colorName(id, color)} · ${c.price}💰)`, [
    { label: `💳 살래 (${c.price}💰)`, disabled: game.state.coins < c.price, fn: () => { game.previewOutfit?.(null); buy(npc, game, id, color); } },
    { label: game.isWished?.(`cloth:${id}`) ? '💔 찜 빼기' : '💗 찜', fn: async () => { await game.toggleWish?.(`cloth:${id}`, c.name); tryOn(npc, game, id, color); } },
    { label: !hasColorPick(c) ? '↩ 다른 거 볼래' : '🎨 다른 색', fn: back },
  ]);
}

async function buy(npc, game, id, color) {
  const s = game.state;
  const c = CLOTHES[id];
  if (s.coins < c.price) return shopMenu(npc, game, '앗 돈이 모자라~ 🥲');
  const r = await pay(game, 'eco_buy', { sku: `cloth:${id}`, qty: 1, color }, () => void (s.coins -= c.price));
  if (r.error) return shopMenu(npc, game, r.msg);
  if (r.item) game.addServerItem(r.item);
  else game.addItem(id, color);
  game.fx('harvest', game.player.position);
  game.changed();
  shopMenu(npc, game, `${colorName(id, color)} 득템! 가방(🎒)에서 눌러서 바로 입어봐 💕`);
}

// ── 순자 할머니: 튜토리얼 + 퀘스트 ─────────────
function sunja(npc, game) {
  const s = game.state;
  // 레트로 카페 사장님 — 하루 1번 출석 도장 (서버 claim_attendance)
  const hi = s.tut < TUT_DONE ? `어서 오렴~ 할미 카페는 처음이지? ☕\n지금은 "${game.objectiveText()}" 차례구나. 천천히 하렴.` : pick(['어서 오렴~ 따뜻한 코코아 한 잔 하고 가렴 ☕', '방은 꾸민 사람을 닮는단다. 네 방도 구경 가고 싶구나 🎀', '친구 방에 놀러 가면 방명록도 남겨 주렴~']);
  game.ui.dialog(npc.def.name, hi, [
    {
      // 🌞 출석 도장 대신 '오늘 첫 활동' (18번 G): 방 저장·정원 수확을 하면 자동으로
      label: '🌞 오늘 첫 활동',
      fn: () => {
        const today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
        const d = s.daily?.date === today ? s.daily : null;
        const week = Math.min(5, d?.weekDays || 0);
        const card = '이번 주: ' + Array.from({ length: 5 }, (_, i) => (i < week ? '💮' : '⚪')).join('');
        const text = d?.got ? `오늘 몫은 벌써 받았구나~ 잘했다 💮
${card}` : `방을 꾸며 💾 저장하거나 정원에서 ✂️ 수확하면
그날 첫 번째로 +80💰·🧪1을 자동으로 받는단다 ☕
월~일 중 5일 채우면 +250💰·🧪3 더 주마 💕
${card}`;
        game.ui.dialog(npc.def.name, text, [{ label: '고마워요 할머니! 💕', fn: () => game.endTalk() }]);
      },
    },
    { label: '💬 수다 떨기', fn: () => game.ui.dialog(npc.def.name, pick(['우리 마을에 너 같은 아이가 와서 할미는 참 좋다~', '옛날엔 이 카페에서 카세트 틀어 놓고 춤도 췄단다 📼', '루루네 팬시숍 소품이 요즘 아주 곱더구나', '베란다 정원은 잘 크고 있니? 할미는 장미가 제일 좋더라 🌹']), [{ label: '헤헤 💕', fn: () => sunja(npc, game) }]) },
    { label: '안녕히 계세요 👋', fn: () => game.endTalk() },
  ]);
}

// ── 세라: 메이크업샵 ──────────────────────────
const SERA_HI = [
  '어서 와~ 오늘은 어떤 얼굴로 변신해볼까? 💄',
  '피부 결 완전 좋다~ 화장 잘 먹겠는데?',
  '렌즈 하나만 바꿔도 분위기 확 달라지는 거 알지? 👁️',
];
const SERA_CHAT = [
  '갸루 메이크업의 핵심은 아이라인 꼬리랑 코블러셔야. 과감하게!',
  '글리터는 애교살에 콕콕. 그게 반짝임의 비결이지 ✨',
  '속눈썹은 인형 속눈썹 추천! 아래 속눈썹까지 붙여주거든~',
  '마음에 안 들면 클렌징은 공짜야. 부담 없이 이것저것 해봐!',
];

function sera(npc, game) {
  game.ui.dialog(npc.def.name, pick(SERA_HI), [
    { label: '💄 메이크업 받을래', fn: () => game.ui.dialog(npc.def.name, '거울 앞에 앉아봐~ 마음껏 발라보고, 마지막에 쓴 화장품 개수만큼만 계산하면 돼! 지우는 건 공짜 😉', [{ label: '좋아! 💕', fn: () => { game.endTalk(); game.openMakeup(); } }]) },
    { label: '💬 수다 떨기', fn: () => game.ui.dialog(npc.def.name, pick(SERA_CHAT), [{ label: '꿀팁 고마워 💕', fn: () => sera(npc, game) }]) },
    { label: '안녕~ 👋', fn: () => game.endTalk() },
  ]);
}

// ── 뷰티 거리: 헤어살롱 · 태닝샵 · 뷰티클리닉 ──
// 처음 만든 몸(얼굴형·피부·머리)은 여기서 돈 내고만 바꿀 수 있다.
function beautyShop(npc, game, kind, hi, chat, priceText) {
  game.ui.dialog(npc.def.name, hi, [
    { label: '✨ 시술 받을래', fn: () => game.ui.dialog(npc.def.name, priceText, [{ label: '좋아요!', fn: () => { game.endTalk(); game.openCloset(kind); } }, { label: '다음에요', fn: () => game.endTalk() }]) },
    { label: '💬 수다 떨기', fn: () => game.ui.dialog(npc.def.name, pick(chat), [{ label: 'ㅋㅋ 그렇구나', fn: () => beautyShop(npc, game, kind, hi, chat, priceText) }]) },
    { label: '안녕~ 👋', fn: () => game.endTalk() },
  ]);
}

function rena(npc, game) {
  beautyShop(npc, game, 'hair', pick(['어서 와~ 오늘은 머리 좀 해볼까? 💇', '머릿결 좋다~ 염색 잘 먹겠는데?']),
    ['금발 롱웨이브는 갸루 기본 중의 기본이지!', '트윈테일엔 핑크 머리가 찰떡이야 🎀', '스타일이랑 색 같이 바꾸면 완전 다른 사람 돼~'],
    `염색은 ${BODY_PRICES.hair}💰, 헤어스타일은 스타일마다 가격이 달라. 거울 보면서 골라보고 마음에 들면 결제해!`);
}

function haru(npc, game) {
  beautyShop(npc, game, 'skin', pick(['헤이~ 오늘 태닝 각이야? ☀️', '구릿빛 피부 해볼래? 완전 힙해~']),
    ['태닝 피부엔 흰 머리랑 화이트 렌즈 조합이 미쳤어', '하얀 피부도 예뻐! 원래 톤으로 돌아가는 것도 해줄 수 있어', '선글라스는 미나네서 팔더라~ 😎'],
    `피부톤 바꾸는 건 ${BODY_PRICES.skin}💰이야. 밝게도, 까맣게도 다 돼!`);
}

function yuri(npc, game) {
  beautyShop(npc, game, 'face', pick(['어서 오세요, 뷰티클리닉입니다 😊', '오늘 상담 받으러 오셨어요?']),
    ['하트 얼굴형이 요즘 제일 인기 많아요.', '베이비 얼굴형도 귀여워서 다시 돌아오는 분들 많답니다.', '얼굴형이 바뀌면 화장 느낌도 달라져요. 세라네 들러보세요!'],
    `얼굴형 시술은 ${BODY_PRICES.faceShape}💰이에요.${A51 ? ` 프리미엄 얼굴형은 ${PREMIUM_FACE_PRICE}💰이에요.` : ''} 거울로 미리 보시고 결정하세요~`);
}

// ── 리코: 💅 네일숍 (제작자 12/7 · 기획 21번 2-4 대사) ──
const RIKO_CHAT = [
  '손톱 모양은 아몬드가 제일 무난해. 스틸레토는… 각오하고 해 💅',
  '호피 아트엔 블랙 갸루 테마가 찰떡이야 🐆',
  '세라네서 립 색 맞추고 오면 완전 세트야 💄',
  '레나 언니한테 머리색 바꾸면 네일 색도 맞춰 와~ 사진이 달라져 ✨',
  '크롬 아트는 빛 받으면 진짜 거울 같아. 내 최애!',
];
function riko(npc, game) {
  const hasNail = (game.state.makeup?.nail?.shape || 'none') !== 'none';
  let first = false;
  try {
    first = !localStorage.getItem('garu-riko-hi');
    localStorage.setItem('garu-riko-hi', '1');
  } catch {}
  const hi = first && !hasNail
    ? '어서 와~ 네일숍 리코야 💅 손 좀 보여 줄래? …오, 아직 아무것도 안 했네! 오늘 첫 네일 해 보자.'
    : pick(['손 내밀어 봐~ 오늘은 어떤 기분이야? ✨', ...(hasNail ? ['어머, 저번 네일 아직 예쁘게 남아 있네!'] : []), '반짝이 할래, 깔끔하게 할래?']);
  game.ui.dialog(npc.def.name, hi, [
    { label: '💅 네일 받을래', fn: () => game.ui.dialog(npc.def.name, '모양 먼저, 그다음 색, 마지막에 아트! 손 그림으로 미리 보여 줄게. 보는 건 공짜야~', [
      { label: '좋아요!', fn: () => { game.endTalk(); game.openNailShop(); } },
      { label: '다음에요', fn: () => game.endTalk() },
    ]) },
    { label: '💬 수다 떨기', fn: () => game.ui.dialog(npc.def.name, pick(RIKO_CHAT), [{ label: '오 그렇구나 💕', fn: () => riko(npc, game) }]) },
    { label: '안녕~ 👋', fn: () => game.endTalk() },
  ]);
}

// ── 키라: 🏠 하우스 메이커 샵 실장 (기획 25 5-3 대사) — 테마 상점(themeShop.js) 재사용 · 방 넓히기는 방 틀 그림(26번)·서버 오면 ──
const KIRA_CHAT = [
  '이 방은 테마만 바꾸면 완전 다른 집이야! 진짜로 🏠✨',
  '손님들 방 사진 보는 게 내 낙이야~ 네 방도 이달의 룸 나가 봐!',
  '블랙 갸루 테마에 호피 소품 놓으면… 상상만 해도 심장 떨려 🐆',
  '벽지랑 바닥만 바뀌어도 소품이 다 새것 같아 보인다니까~',
  '곧 방 넓히기도 해 줄게! 소품 하나도 안 날아가게 꼼꼼히 할 거야 📐',
];
function kira(npc, game, msg) {
  let first = false;
  try {
    first = !localStorage.getItem('garu-kira-hi');
    localStorage.setItem('garu-kira-hi', '1');
  } catch {}
  const hi = msg || (first ? '어서 와~ 하우스 메이커 샵 실장 키라야 🏠 방 테마도, 방 넓히기도 여기서 다 돼!' : pick(['어서 와~ 방 보러 왔구나? 🏠✨', '오늘은 어떤 집으로 바꿔 볼까~?', '먼저 네 방에 살짝 대 볼래? 보는 건 공짜야~']));
  game.ui.dialog(npc.def.name, hi, [
    { label: '🎨 방 테마 보기', fn: () => { game.endTalk(); import('./themeShop.js').then((x) => x.openThemeShop(game)); } },
    { label: '🏠 방 넓히기', fn: () => kiraExpand(npc, game) },
    { label: '💬 수다 떨기', fn: () => game.ui.dialog(npc.def.name, pick(KIRA_CHAT), [{ label: '오 그렇구나 💕', fn: () => kira(npc, game) }]) },
    { label: '안녕~ 👋', fn: () => game.endTalk() },
  ]);
}

// 📐 방 넓히기 (기획 25 5-2): 8→10 💰49,000/💎49 · 10→12 💰99,000/💎99 — 순서대로만, 줄이기 없음, 소품은 자리 그대로
//  사기 전 체험: 🏠 모델하우스 = 내 방을 넓힌 크기로 1분 미리 보기 (무료, 저장 안 함)
const EXPAND = { 8: { step: 1, to: 10, coin: 49000, ruby: 49 }, 10: { step: 2, to: 12, coin: 99000, ruby: 99 } };
function kiraExpand(npc, game) {
  const size = +(game.myRoomInfo?.room_size || 8);
  const e = EXPAND[size];
  if (!e) return kira(npc, game, '벌써 제일 큰 12×12 방이야! 👑 꾸밀 자리 엄청 많지~?');
  game.ui.dialog(npc.def.name, `지금 ${size}×${size} 방을 ${e.to}×${e.to}로 넓힐 수 있어! 놓은 소품은 자리 그대로야. 먼저 모델하우스에서 넓힌 방을 공짜로 봐 봐~`, [
    { label: '🏠 모델하우스 보기 (무료)', fn: () => { game.endTalk(); game.previewRoomSize(e.to); } },
    { label: `💰 ${e.coin.toLocaleString()} 코인으로 넓히기`, fn: () => game.ui.dialog(npc.def.name, `정말 💰${e.coin.toLocaleString()} 코인으로 ${e.to}×${e.to} 방으로 넓힐까? 넓힌 방은 다시 줄일 수 없어.`, [
      { label: '🏠 넓히기', fn: async () => {
        const r = await game.expandRoom(e.step);
        kira(npc, game, r.ok ? '계약 완료! 💖 홈피 열면 넓어진 방이 바로 보일 거야. 소품은 하나도 안 움직였어~' : r.error === 'no_money' ? '앗, 조금 모자라~ 가든이랑 출석으로 모아서 다시 와! 🌷' : r.msg);
      } },
      { label: '그만두기', fn: () => kiraExpand(npc, game) },
    ]) },
    ...(RUBY_BUY ? [{ label: `💎 ${e.ruby} 루비로 넓히기`, fn: () => game.ui.dialog(npc.def.name, `정말 💎${e.ruby} 루비로 ${e.to}×${e.to} 방으로 넓힐까? 넓힌 방은 다시 줄일 수 없어.`, [
      { label: `💎 ${e.ruby} 결제하기`, fn: async () => {
        const r = await game.expandRoom(e.step, 'ruby');
        kira(npc, game, r.ok ? '계약 완료! 💖 홈피 열면 넓어진 방이 바로 보일 거야. 소품은 하나도 안 움직였어~' : r.error === 'no_ruby' ? `앗, 루비가 조금 모자라~ (지금 💎${r.ruby ?? 0}) 💎` : r.msg);
      } },
      { label: '그만두기', fn: () => kiraExpand(npc, game) },
    ]) }] : RUBY_SHOWN ? [{ label: `💎 ${e.ruby} 루비 (준비 중)`, fn: () => kira(npc, game, '루비로 넓히기는 곧 열려! 조금만 기다려 줘 💎') }] : []),
    { label: '다음에', fn: () => game.endTalk() },
  ]);
}

// ── 소라: 힐링캠프 매점 (바베큐 재료 팔고, 생선 사 줌) ──
const SORA_CHAT = [
  '딸기에 마시멜로 꽂아서 구우면 딸기 스모어! 그거 먹으면 희귀한 물고기가 잘 잡혀 🍬',
  '마시멜로는 살짝만 구워야 겉바속촉이야 🍡',
  '생선·소시지·옥수수·파프리카 다 모아서 구우면 바베큐 플래터… 그건 진짜 전설이야 👑',
  '찌가 쑥 잠길 때 바로 당겨야 돼. 너무 빨리 당기면 도망가!',
  '좋은 낚싯대일수록 입질이 빨리 와. 성능은 적힌 숫자 그대로야, 뽑기 아님! 🎣',
  '밤 9시 넘으면 언덕에서 별똥별이 떨어져. 소원 빌면 별조각을 줘 ⭐',
];
function sora(npc, game, msg) {
  game.ui.dialog(npc.def.name, msg || pick(['어서 와~ 캠핑엔 역시 바베큐지! 🔥', '오 낚시 좀 했어? 보여줘 보여줘~', '불멍하기 딱 좋은 밤이다 🌙']), [
    { label: '🛒 재료 살래', fn: () => soraShop(npc, game) },
    { label: '🐟 생선 팔래', fn: () => soraSell(npc, game) },
    { label: '🎣 낚싯대 볼래', fn: () => soraRods(npc, game) },
    { label: '💬 수다 떨기', fn: () => game.ui.dialog(npc.def.name, pick(SORA_CHAT), [{ label: '꿀팁 고마워 💕', fn: () => sora(npc, game) }]) },
    { label: '안녕~ 👋', fn: () => game.endTalk() },
  ]);
}
function soraShop(npc, game, msg) {
  const s = game.state;
  const opts = [];
  for (const [id, it] of Object.entries(CAMP_SHOP)) {
    for (const qty of [1, 5]) {
      const cost = it.price * qty;
      opts.push({
        icon: itemIcon(id),
        label: `${itemIcon(id) ? '' : it.emoji + ' '}${it.name} ×${qty} · ${cost}💰`,
        disabled: s.coins < cost,
        fn: async () => {
          const r = await pay(game, 'eco_buy', { sku: `camp:${id}`, qty }, () => (s.coins < cost ? { error: 'no_money' } : void (s.coins -= cost)));
          if (r.error) return soraShop(npc, game, r.msg);
          s.inv[id] = (s.inv[id] || 0) + qty;
          game.changed();
          soraShop(npc, game, `${it.name} ${qty}개! 모닥불에 구워 먹어~ 🔥`);
        },
      });
    }
  }
  opts.push({ label: '↩ 돌아가기', fn: () => sora(npc, game) });
  game.ui.dialog(npc.def.name, msg || `바베큐 재료 골라~ (지금 ${s.coins}💰)`, opts, { grid: true });
}
// 🐟 오늘 판 생선 기준값(물고기 값 합) — 체감 구간 위치 (schema-39). 온라인은 서버 claims, 혼자 하기는 브라우저 저장
const kstDay = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
function fishBase(game) {
  const src = isOnline(game) ? game.claims || {} : game.state;
  return src.fish_day === kstDay() ? Number(src.fish_base) || 0 : 0;
}
const FISH_END = FISH_SELL_TIERS.at(-1)[0];
function soraSell(npc, game, msg) {
  const s = game.state;
  const opts = [];
  let total = 0;
  let pos = fishBase(game);
  const rate = tierRate(pos, FISH_SELL_TIERS);
  for (const [id, f] of Object.entries(FISH)) {
    const n = s.inv[id] || 0;
    if (!n) continue;
    const qty = Math.min(n, Math.floor((FISH_END - pos) / f.sell)); // 오늘 끝까지 팔 수 있는 만큼
    const est = Math.ceil(tierPay(pos, qty * f.sell, FISH_SELL_TIERS).pay);
    total += qty * f.sell; // 기준값 합 → 아래에서 한 번에 구간 계산
    opts.push({
      icon: itemIcon(id),
      label: qty > 0 ? `${itemIcon(id) ? '' : f.emoji + ' '}${f.name} ${qty}개 팔기 · 약 ${est}💰` : `${itemIcon(id) ? '' : f.emoji + ' '}${f.name} ${n}개 · 오늘은 더 못 사`,
      disabled: qty <= 0,
      fn: async () => {
        const before = s.coins;
        const r = await pay(game, 'eco_sell', { sku: `fish:${id}`, qty }, () => {
          const p0 = fishBase(game);
          s.coins += Math.ceil(tierPay(p0, qty * f.sell, FISH_SELL_TIERS).pay);
          s.fish_day = kstDay(); s.fish_base = p0 + qty * f.sell;
        });
        if (r.error) return soraSell(npc, game, r.msg);
        // 서버(schema-39)가 오늘 판 기준값을 돌려주면 그걸로 맞춤
        if (isOnline(game) && r.fish_base != null) game.claims = { ...(game.claims || {}), fish_day: r.fish_day || kstDay(), fish_base: Number(r.fish_base) };
        s.inv[id] = n - qty;
        game.fx('coin', game.player.position);
        game.changed();
        const gain = s.coins - before; // 서버가 준 만큼 (가격표가 서버에 먼저·나중에 들어가도 맞게)
        soraSell(npc, game, `${f.name} ${qty}개, ${gain}💰! 오늘 매운탕 각이다 ㅋㅋ`);
      },
    });
  }
  if (!opts.length) return game.ui.dialog(npc.def.name, msg || '팔 생선이 없네~ 호숫가에서 낚아 와! 🎣', [{ label: '↩ 돌아가기', fn: () => sora(npc, game) }]);
  opts.push({ label: '↩ 돌아가기', fn: () => sora(npc, game) });
  total = Math.ceil(tierPay(pos, Math.min(total, FISH_END - pos), FISH_SELL_TIERS).pay);
  const step = FISH_SELL_TIERS.map(([, r]) => `${Math.round(r * 100)}%`).join(' → ');
  game.ui.dialog(npc.def.name, msg || (rate > 0
    ? `다 합치면 약 ${total}💰! 오늘 많이 팔수록 값이 조금씩 내려가 (${step}). 지금은 ${Math.round(rate * 100)}%야 · 생선 구이 재료로 남겨도 돼~`
    : '오늘은 생선 그만 살래~ 내일 또 와! 🐟 (구워 먹으면 기력 +30)'), opts);
}

// 🎣 낚싯대 가게 (제작자 12/14, 기획 26번 9장): 정해진 성능 숫자 그대로, 뽑기 없음. 더 높은 단계만 살 수 있음
const rodLine = (r) => `입질 ${r.wait[0]}~${r.wait[1]}초 · 희귀 물고기 ×${r.rare}`;
function soraRods(npc, game, msg) {
  const s = game.state;
  const cur = game.rodLevel();
  const opts = [];
  for (const r of FISH_RODS.filter((x) => x.lv > 0)) {
    const owned = r.lv <= cur;
    opts.push({
      icon: r.img || undefined, // 아이콘 이름(icons.js) — 그림이 오기 전엔 null 이라 그림 칸 없이 글자만 (26번 그림 요청)
      label: `${r.name} · ${owned ? (r.lv === cur ? '쓰는 중 ✔' : '더 좋은 걸 쓰는 중') : `${r.price.toLocaleString()}💰`} · ${rodLine(r)}`,
      disabled: owned || s.coins < r.price,
      fn: async () => {
        const r2 = await pay(game, 'eco_buy_rod', { id: r.id }, () => (s.coins < r.price ? { error: 'no_money' } : void ((s.coins -= r.price), (s.rod = r.lv))));
        if (r2.error) {
          // 서버에 낚싯대 함수(schema-38)가 아직 없으면
          const notYet = /eco_buy_rod|could not find|schema cache/i.test(String(r2.error));
          return soraRods(npc, game, notYet ? '앗 낚싯대 아직 들어오는 중이야! 조금만 기다려 줘 📦' : r2.msg);
        }
        if (isOnline(game)) game.claims = { ...(game.claims || {}), rod: Number(r2.rod ?? r.lv) };
        game.changed();
        soraRods(npc, game, `${r.name} 득템! ${rodLine(r)} 🎣✨`);
      },
    });
    // 🎣 사기 전 체험: 낚싯대마다 무료 시험 던지기 1번 (다음 한 번 던질 때 그 낚싯대로)
    if (!owned && !s.rodTried?.[r.id]) opts.push({
      icon: r.img || undefined,
      label: `🎣 ${r.name} 한 번 던져 보기 · 무료`,
      fn: () => {
        s.rodTried = { ...(s.rodTried || {}), [r.id]: true };
        s.rodTrial = r.lv;
        game.changed();
        game.ui.dialog(npc.def.name, `자 빌려줄게! 호숫가 낚시 자리에서 다음 한 번은 ${r.name}(${rodLine(r)})로 던져져 🎣`, [{ label: '고마워 💕', fn: () => game.endTalk() }]);
      },
    });
  }
  opts.push({ label: '↩ 돌아가기', fn: () => sora(npc, game) });
  const mine = FISH_RODS[cur];
  game.ui.dialog(npc.def.name, msg || `지금 ${mine.name} (${rodLine(mine)}) 쓰고 있네~ 좋은 낚싯대는 더 빨리 낚여서 같은 시간에 더 벌어! (지금 ${s.coins}💰)`, opts);
}

// ── 코코 (마을): 방 구경 입구 안내원 — "오늘의 방" 추천은 방 구경(list_rooms) 붙이면 열림
function kokoGuide(npc, game) {
  game.ui.dialog(npc.def.name, pick(['어머 손님~ 반짝반짝한 방 보러 갈래? ✨', '오늘의 방 추천은 코코한테 맡겨! ✨', '남의 방 구경하다 보면 꾸미기 아이디어가 막 생긴다구~']), [
    { label: '💞 이웃 둘러보기', fn: () => { game.endTalk(); game.openVisit?.(); } },
    { label: '💬 수다 떨기', fn: () => game.ui.dialog(npc.def.name, pick(['방 구경 갈 땐 인사 스티커 하나만 남겨도 주인이 엄청 좋아해 💌', '반짝이는 건 다 좋아! 네온 하트 단 방은 꼭 들어가 봐야 해 ✨', '조용히 구경하기도 돼~ 아무도 모르게 쓱 보고 나오기!']), [{ label: '오호~ 💡', fn: () => kokoGuide(npc, game) }]) },
    { label: '안녕~ 👋', fn: () => game.endTalk() },
  ]);
}

