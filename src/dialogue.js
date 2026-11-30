import { CROPS } from './farm.js';
import { BODY_PRICES, CLOTHES, KIND_NAME, CLOTH_COLORS, COLOR_NAMES } from './avatar.js';
import { FRUITS, ORES, EGGS, FISH, CAMP_SHOP, PICKS, CRAFTS } from './items.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
import { TUT_DONE } from './tutorial.js';
import { ROOM_ITEMS } from './roomItems.js';
import { pay } from './eco.js'; // 💰 돈은 서버 함수로만 (혼자 하기면 브라우저에서 계산)
// 리본룸 전환: 농사(루루 씨앗·할머니 작물 퀘스트)는 숨김. 코드는 남겨 두고 나중에 정리

export const QUESTS = {
  q1: { item: 'strawberry', count: 3, coins: 150, reward: 'heart', title: '할머니께 딸기 3개' },
  q2: { item: 'tulip', count: 5, coins: 300, reward: 'flower', title: '할머니께 튤립 5송이' },
};

export function talkTo(npc, game) {
  ({ lulu, mina, sunja, sera, rena, haru, yuri, koko, koko_guide: kokoGuide, sora })[npc.def.id](npc, game);
}

// ── 루루: 씨앗 가게 ────────────────────────────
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
function fancyShop(npc, game) {
  const lines = SHOP_KINDS.map(([k, n]) => {
    const list = Object.values(ROOM_ITEMS).filter((d) => d.kind === k && d.price > 0);
    const ps = list.map((d) => d.price);
    return `${n} ${list.length}종 · ${Math.min(...ps)}~${Math.max(...ps)}💰`;
  });
  game.ui.dialog(npc.def.name, `우리 가게 물건이야! 💖\n${lines.join('\n')}\n사고팔기는 곧 열려~ 지금은 [🎀 꾸미기]에서 🔒 붙은 걸 미리 구경해 봐!`, [
    { label: '↩ 돌아가기', fn: () => lulu(npc, game) },
  ]);
}

function lulu(npc, game) {
  const s = game.state;
  if (false) { // (예전 농사 튜토리얼 5단계 — 숨김)
    game.ui.dialog(
      npc.def.name,
      '오~ 네가 새로 이사 온 애구나! 난 루루야 💖\n씨앗은 여기서 사고, 다 키운 작물은 나한테 팔면 돼!\n첫 만남 기념으로 튤립씨 2개 줄게~',
      [{ label: '고마워 루루! 🌷', fn: () => { s.inv.seed_tulip = (s.inv.seed_tulip || 0) + 2; game.endTalk(); game.toast('🎁 튤립씨 2개를 받았어요'); game.tutAdvance(); } }]
    );
    return;
  }
  game.ui.dialog(npc.def.name, pick(LULU_HI), [
    { label: '🎀 팬시숍 구경', fn: () => fancyShop(npc, game) },
    // 🌱 씨앗 사기·🧺 작물 팔기는 농사와 함께 숨김 (리본룸 전환). 남은 작물·달걀이 있으면 팔기만
    ...(['strawberry', 'carrot', 'tulip', 'potato', 'corn', 'paprika', 'apple', 'peach', 'egg', 'egg_big'].some((k) => s.inv[k] > 0) ? [{ label: '🧺 남은 작물 팔래', fn: () => sellMenu(npc, game) }] : []),
    { label: '💬 수다 떨기', fn: () => game.ui.dialog(npc.def.name, pick(LULU_CHAT), [{ label: 'ㅋㅋ 그치그치', fn: () => lulu(npc, game) }]) },
    { label: '안녕~ 👋', fn: () => game.endTalk() },
  ]);
}

function seedShop(npc, game, msg) {
  const s = game.state;
  const opts = [];
  for (const [id, c] of Object.entries(CROPS)) {
    for (const qty of [1, 5]) {
      const cost = c.seed * qty;
      opts.push({
        label: `${c.emoji} ${c.name}씨 ×${qty} · ${cost}💰`,
        disabled: s.coins < cost,
        fn: async () => {
          const r = await pay(game, 'eco_buy', { sku: `seed:${id}`, qty }, () => (s.coins < cost ? { error: 'no_money' } : void (s.coins -= cost)));
          if (r.error) return seedShop(npc, game, r.msg);
          s.inv['seed_' + id] = (s.inv['seed_' + id] || 0) + qty;
          game.changed();
          seedShop(npc, game, `${c.name}씨 ${qty}개 겟! 잘 키워줘~ 🌱`);
        },
      });
    }
  }
  opts.push({ label: '↩ 돌아가기', fn: () => lulu(npc, game) });
  game.ui.dialog(npc.def.name, msg || `뭐 줄까? (지금 ${s.coins}💰 있어)\n${Object.values(CROPS).map((c) => `${c.name} ${c.days}일`).join(' · ')}이면 다 자라!`, opts, { grid: true });
}

function sellMenu(npc, game, msg) {
  const s = game.state;
  const opts = [];
  let total = 0;
  for (const [id, c] of Object.entries({ ...CROPS, ...FRUITS, ...EGGS })) {
    const n = s.inv[id] || 0;
    if (!n) continue;
    total += n * c.sell;
    opts.push({
      label: `${c.emoji} ${c.name} ${n}개 팔기 · ${n * c.sell}💰`,
      fn: async () => {
        const sku = (CROPS[id] ? 'crop:' : FRUITS[id] ? 'fruit:' : 'egg:') + id;
        const r = await pay(game, 'eco_sell', { sku, qty: n }, () => void (s.coins += n * c.sell));
        if (r.error) return sellMenu(npc, game, r.msg);
        s.inv[id] = 0;
        game.changed();
        game.fx('coin', game.player.position);
        sellMenu(npc, game, `${c.name} ${n}개, ${n * c.sell}💰 줄게! 완전 대박 💸`);
      },
    });
  }
  if (!opts.length) {
    game.ui.dialog(npc.def.name, msg || '팔 게 없잖아~ 밭에서 키워서 가져와! 🧺', [{ label: '↩ 돌아가기', fn: () => lulu(npc, game) }]);
    return;
  }
  opts.push({ label: '↩ 돌아가기', fn: () => lulu(npc, game) });
  game.ui.dialog(npc.def.name, msg || `오 뭐 가져왔어? 전부 팔면 ${total}💰야!\n(할머니 부탁 작물은 남겨두는 거 잊지 마~)`, opts);
}

// ── 미나: 꾸미기샵 ────────────────────────────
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
    { label: '🛍️ 쇼핑할래', fn: () => shopMenu(npc, game) },
    // { label: '💅 데코 공방', fn: () => workshop(npc, game) }, // 리본룸: 공방은 숨김 (기획 10번 1번, 코드 남김)
    { label: '💬 수다 떨기', fn: () => game.ui.dialog(npc.def.name, pick(MINA_CHAT), [{ label: '인정 💯', fn: () => mina(npc, game) }]) },
    { label: '안녕~ 👋', fn: () => game.endTalk() },
  ]);
}

// 💅 데코 공방: 광산 원석 + 공방비 → 돈으로 못 사는 소품. 만든 소품은 미나가 다시 사 주기도 함
function workshop(npc, game, msg) {
  const s = game.state;
  const opts = [];
  for (const [id, c] of Object.entries(CRAFTS)) {
    const cl = CLOTHES[id];
    const owned = s.items.some((i) => i.id === id);
    opts.push({
      label: owned ? `✔ ${cl.icon} ${cl.name} (가방에 있음)` : `${cl.icon} ${cl.name} · ${needText(c.need)} + ${c.fee}💰`,
      disabled: owned || !hasAll(s, c.need) || s.coins < c.fee,
      fn: async () => {
        const r = await pay(game, 'eco_buy', { sku: `craft:${id}`, qty: 1 }, () => (s.coins < c.fee ? { error: 'no_money' } : void (s.coins -= c.fee)));
        if (r.error) return workshop(npc, game, r.msg);
        for (const [k, n] of Object.entries(c.need)) s.inv[k] -= n;
        game.addItem(id, cl.color);
        game.fx('sparkle', game.player.position.clone().setY(1.2));
        game.changed();
        workshop(npc, game, `${cl.name} 완성! 광산 원석으로만 만들 수 있는 거야 ✨ 가방(🎒)에서 착용해봐`);
      },
    });
  }
  const sellable = s.items.filter((i) => CRAFTS[i.id] && s.wear.acc !== i.uid);
  if (sellable.length) opts.push({ label: '💰 만든 소품 팔기', fn: () => craftSell(npc, game) });
  opts.push({ label: '↩ 돌아가기', fn: () => mina(npc, game) });
  game.ui.dialog(npc.def.name, msg || `광산에서 캔 원석으로 반짝이 소품 만들어 줄게 💅 (지금 ${s.coins}💰)`, opts);
}
function craftSell(npc, game) {
  const s = game.state;
  const opts = s.items.filter((i) => CRAFTS[i.id] && s.wear.acc !== i.uid).map((it) => ({
    label: `${CLOTHES[it.id].icon} ${CLOTHES[it.id].name} 팔기 · ${CRAFTS[it.id].sellBack}💰`,
    fn: async () => {
      const r = await pay(game, 'eco_sell', { sku: `gemcraft:${it.id}`, qty: 1 }, () => void (s.coins += CRAFTS[it.id].sellBack));
      if (r.error) return workshop(npc, game, r.msg);
      s.items = s.items.filter((x) => x.uid !== it.uid);
      game.fx('coin', game.player.position);
      game.changed();
      workshop(npc, game, `${CLOTHES[it.id].name} 잘 받았어! ${CRAFTS[it.id].sellBack}💰 줄게 💸`);
    },
  }));
  opts.push({ label: '↩ 돌아가기', fn: () => workshop(npc, game) });
  game.ui.dialog(npc.def.name, '어떤 걸 팔래? (착용 중인 건 못 팔아)', opts);
}

function shopMenu(npc, game, msg) {
  const s = game.state;
  game.ui.dialog(npc.def.name, msg || `뭐 보러 왔어? (지금 ${s.coins}💰)\n하트핀이랑 꽃왕관은 순자 할머니가 주신대!`, [
    { label: '👚 상의', fn: () => kindMenu(npc, game, 'top') },
    { label: '👗 하의', fn: () => kindMenu(npc, game, 'bottom') },
    { label: '👢 신발', fn: () => kindMenu(npc, game, 'shoes') },
    { label: '🎀 액세서리', fn: () => kindMenu(npc, game, 'acc') },
    { label: '↩ 돌아가기', fn: () => mina(npc, game) },
  ], { grid: true });
}

function kindMenu(npc, game, kind) {
  const s = game.state;
  const opts = [];
  for (const [id, c] of Object.entries(CLOTHES)) {
    if (c.kind !== kind || !c.price) continue;
    const ownedAcc = kind === 'acc' && s.items.some((i) => i.id === id);
    opts.push({
      label: ownedAcc ? `✔ ${c.icon} ${c.name} (가방에 있음)` : `${c.icon} ${c.name} · ${c.price}💰`,
      disabled: ownedAcc || s.coins < c.price,
      fn: () => {
        if (kind === 'acc') buy(npc, game, id, c.color);
        else colorMenu(npc, game, id);
      },
    });
  }
  opts.push({ label: '↩ 돌아가기', fn: () => shopMenu(npc, game) });
  game.ui.dialog(npc.def.name, `${KIND_NAME[kind]} 골라골라~ (지금 ${s.coins}💰)`, opts, { grid: true });
}

function colorMenu(npc, game, id) {
  const c = CLOTHES[id];
  const opts = CLOTH_COLORS.map((col) => ({ label: COLOR_NAMES[col], swatch: col, fn: () => buy(npc, game, id, col) }));
  opts.push({ label: '↩ 다른 거 볼래', fn: () => kindMenu(npc, game, c.kind) });
  game.ui.dialog(npc.def.name, `${c.name}, 무슨 색으로 할래? (${c.price}💰)`, opts, { grid: true });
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
  shopMenu(npc, game, `${c.name} 득템! 가방(🎒)에서 눌러서 바로 입어봐 💕`);
}

// ── 순자 할머니: 튜토리얼 + 퀘스트 ─────────────
const SUNJA_TIPS = [
  '땅을 갈고 → 씨를 심고 → 매일 물을 주면 된단다. 물 안 준 날은 안 자라.',
  '밤 2시 넘게 돌아다니면 기절해서 집에서 깬다~ 일찍 자거라.',
  '작물 다 자라면 반짝반짝 빛이 나지. 그때 수확하면 돼.',
  '루루네서 씨앗 사고, 다 키우면 루루한테 팔면 된단다.',
];

function questDialog(npc, game, qid) {
  const s = game.state;
  const q = QUESTS[qid];
  const c = CROPS[q.item];
  const have = s.inv[q.item] || 0;
  if (have >= q.count) {
    game.ui.dialog(npc.def.name, `오호, ${c.name} ${have}개나 있구나!`, [
      {
        label: `${c.emoji} ${q.count}개 드릴게요`,
        fn: async () => {
          const r = await pay(game, 'eco_quest', { qid }, () => void (s.coins += q.coins));
          if (r.error) return game.ui.dialog(npc.def.name, r.msg, [{ label: '네~', fn: () => game.endTalk() }]);
          s.inv[q.item] -= q.count;
          if (r.item) game.addServerItem(r.item);
          else game.addItem(q.reward, CLOTHES[q.reward].color);
          s.quests[qid] = 'done';
          game.changed();
          game.fx('harvest', game.player.position);
          const rewardName = CLOTHES[q.reward].name;
          game.ui.dialog(
            npc.def.name,
            `아이고 고맙다 우리 강아지! 용돈 ${q.coins}💰이랑… 이 ${rewardName}도 가져가렴. 너한테 더 잘 어울리겠구나 💕`,
            [{ label: '감사합니다 할머니!', fn: () => { game.endTalk(); game.toast(`🎁 ${rewardName} 획득! 가방(🎒)에서 착용`); } }]
          );
        },
      },
      { label: '나중에요', fn: () => game.endTalk() },
    ]);
  } else {
    game.ui.dialog(npc.def.name, `${c.name} ${q.count}개 부탁한다~ 지금 ${have}개 있구나. ${c.name}는 ${c.days}일 걸리니 매일 물 주는 거 잊지 말고!`, [
      { label: '💬 농사 팁', fn: () => game.ui.dialog(npc.def.name, pick(SUNJA_TIPS), [{ label: '네~', fn: () => sunja(npc, game) }]) },
      { label: '네 할머니!', fn: () => game.endTalk() },
    ]);
  }
}

function sunja(npc, game) {
  const s = game.state;
  const q = s.quests;
  if (false) { // (예전 인사 튜토리얼 — 리본룸 튜토리얼로 교체)
    game.ui.dialog(
      npc.def.name,
      '어서 오렴! 새로 이사 온 아이구나 😊\n이 마을에선 저마다 자기 방을 예쁘게 꾸미고, 서로 놀러 가서 수다 떨며 산단다.\n먼저 꾸미기샵 미나한테 인사하고 옷 구경도 해 보렴!',
      [{
        label: '고마워요 할머니! 🎀',
        fn: () => {
          game.endTalk();
          game.tutAdvance();
        },
      }]
    );
    return;
  }
  // 리본룸: 레트로 카페 사장님 — 하루 1번 출석 도장 (서버 claim_attendance 붙이면 열림). 딸기·튤립 퀘스트 숨김
  if (true) {
    const hi = s.tut < TUT_DONE ? `어서 오렴~ 할미 카페는 처음이지? ☕\n지금은 "${game.objectiveText()}" 차례구나. 천천히 하렴.` : pick(['어서 오렴~ 따뜻한 코코아 한 잔 하고 가렴 ☕', '방은 꾸민 사람을 닮는단다. 네 방도 구경 가고 싶구나 🎀', '친구 방에 놀러 가면 방명록도 남겨 주렴~']);
    game.ui.dialog(npc.def.name, hi, [
      {
        label: '☕ 출석 도장',
        fn: async () => {
          const r = await game.attendance();
          const days = r.streak || 1;
          const card = '도장판: ' + Array.from({ length: 7 }, (_, i) => (i < days ? '💮' : '⚪')).join('');
          const text = r.error ? r.msg : `쾅! 오늘의 도장이란다 💮 +${r.amount}💰\n${card} (연속 ${days}일)${r.amount > 80 ? '\n7일 다 모았구나! 보너스 250💰까지 주마 🎉' : '\n하루 한 번 들르면 80💰, 7일 연속이면 250💰 더 주마 💕'}`;
          game.ui.dialog(npc.def.name, text, [{ label: r.error ? '네~' : '고마워요 할머니! 💕', fn: () => game.endTalk() }]);
        },
      },
      { label: '💬 수다 떨기', fn: () => game.ui.dialog(npc.def.name, pick(['우리 마을에 너 같은 아이가 와서 할미는 참 좋다~', '옛날엔 이 카페에서 카세트 틀어 놓고 춤도 췄단다 📼', '루루네 팬시숍 소품이 요즘 아주 곱더구나']), [{ label: '헤헤 💕', fn: () => sunja(npc, game) }]) },
      { label: '안녕히 계세요 👋', fn: () => game.endTalk() },
    ]);
    return;
  }
  if (!q.q1) {
    game.ui.dialog(npc.def.name, '섬 생활에 좀 익숙해졌니? 할미가 딸기가 먹고 싶은데… 3개만 가져다주겠니?', [
      { label: '네 할머니! 🍓', fn: () => { q.q1 = 'active'; game.changed(); game.endTalk(); game.toast('📜 퀘스트: 할머니께 딸기 3개'); } },
      { label: '💬 농사 팁', fn: () => game.ui.dialog(npc.def.name, pick(SUNJA_TIPS), [{ label: '알겠어요!', fn: () => sunja(npc, game) }]) },
    ]);
  } else if (q.q1 === 'active') {
    questDialog(npc, game, 'q1');
  } else if (!q.q2) {
    game.ui.dialog(npc.def.name, '딸기 참 달았다~ 이번엔 할미 방에 꽃 좀 꽂고 싶은데, 튤립 5송이 구해줄 수 있니?', [
      { label: '맡겨주세요 🌷', fn: () => { q.q2 = 'active'; game.changed(); game.endTalk(); game.toast('📜 퀘스트: 할머니께 튤립 5송이'); } },
      { label: '다음에요', fn: () => game.endTalk() },
    ]);
  } else if (q.q2 === 'active') {
    questDialog(npc, game, 'q2');
  } else {
    game.ui.dialog(npc.def.name, pick(['우리 섬에 너 같은 아이가 와서 할미는 참 좋다~', ...SUNJA_TIPS]), [{ label: '헤헤 💕', fn: () => game.endTalk() }]);
  }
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
    ['V라인은 요즘 제일 인기 많아요.', '동글한 얼굴형도 귀여워서 다시 돌아오는 분들 많답니다.', '얼굴형이 바뀌면 화장 느낌도 달라져요. 세라네 들러보세요!'],
    `얼굴형 시술은 ${BODY_PRICES.faceShape}💰이에요. 거울로 미리 보시고 결정하세요~`);
}

// ── 광산 광물 수레: 캔 광물 팔기 (가격은 임시값, 기획팀 확인 필요) ──
// ── 소라: 힐링캠프 매점 (바베큐 재료 팔고, 생선 사 줌) ──
const SORA_CHAT = [
  '딸기에 마시멜로 꽂아서 구우면 딸기 스모어! 그거 먹으면 희귀한 물고기가 잘 잡혀 🍬',
  '파프리카·감자·당근 다 꽂으면 채소 꼬치! 광산에서 원석이 잘 나온대 ✨',
  '생선·소시지·옥수수·파프리카 다 모아서 구우면 바베큐 플래터… 그건 진짜 전설이야 👑',
  '찌가 쑥 잠길 때 바로 당겨야 돼. 너무 빨리 당기면 도망가!',
  '밤 9시 넘으면 언덕에서 별똥별이 떨어져. 소원 빌면 별조각을 줘 ⭐',
];
function sora(npc, game, msg) {
  game.ui.dialog(npc.def.name, msg || pick(['어서 와~ 캠핑엔 역시 바베큐지! 🔥', '오 낚시 좀 했어? 보여줘 보여줘~', '불멍하기 딱 좋은 밤이다 🌙']), [
    { label: '🛒 재료 살래', fn: () => soraShop(npc, game) },
    { label: '🐟 생선 팔래', fn: () => soraSell(npc, game) },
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
        label: `${it.emoji} ${it.name} ×${qty} · ${cost}💰`,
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
function soraSell(npc, game, msg) {
  const s = game.state;
  const opts = [];
  let total = 0;
  for (const [id, f] of Object.entries(FISH)) {
    const n = s.inv[id] || 0;
    if (!n) continue;
    total += n * f.sell;
    opts.push({
      label: `${f.emoji} ${f.name} ${n}개 팔기 · ${n * f.sell}💰`,
      fn: async () => {
        const r = await pay(game, 'eco_sell', { sku: `fish:${id}`, qty: n }, () => void (s.coins += n * f.sell));
        if (r.error) return soraSell(npc, game, r.msg);
        s.inv[id] = 0;
        game.fx('coin', game.player.position);
        game.changed();
        soraSell(npc, game, `${f.name} ${n}개, ${n * f.sell}💰! 오늘 매운탕 각이다 ㅋㅋ`);
      },
    });
  }
  if (!opts.length) return game.ui.dialog(npc.def.name, msg || '팔 생선이 없네~ 호숫가에서 낚아 와! 🎣', [{ label: '↩ 돌아가기', fn: () => sora(npc, game) }]);
  opts.push({ label: '↩ 돌아가기', fn: () => sora(npc, game) });
  game.ui.dialog(npc.def.name, msg || `오 다 합치면 ${total}💰야! (생선 구이 재료로 남겨도 돼~)`, opts);
}

// ── 코코 (마을): 방 구경 입구 안내원 — "오늘의 방" 추천은 방 구경(list_rooms) 붙이면 열림
function kokoGuide(npc, game) {
  game.ui.dialog(npc.def.name, pick(['어머 손님~ 반짝반짝한 방 보러 갈래? ✨', '오늘의 방 추천은 코코한테 맡겨! 💎', '남의 방 구경하다 보면 꾸미기 아이디어가 막 생긴다구~']), [
    { label: '💞 방 구경 가기', fn: () => { game.endTalk(); game.toast('💞 방 구경은 곧 열려요! (아래 [💞 방 구경] 버튼)'); } },
    { label: '💬 수다 떨기', fn: () => game.ui.dialog(npc.def.name, pick(['방 구경 갈 땐 인사 스티커 하나만 남겨도 주인이 엄청 좋아해 💌', '반짝이는 건 다 좋아! 네온 하트 단 방은 꼭 들어가 봐야 해 ✨', '조용히 구경하기도 돼~ 아무도 모르게 쓱 보고 나오기!']), [{ label: '오호~ 💡', fn: () => kokoGuide(npc, game) }]) },
    { label: '안녕~ 👋', fn: () => game.endTalk() },
  ]);
}

// ── 코코: 광산 보석상 (1층 입구) ─────────────────
function koko(npc, game) {
  game.ui.dialog(npc.def.name, pick(['어머 손님~ 오늘은 뭘 캐 왔어? 💎', '반짝이는 건 다 좋아! 보여줘 보여줘~', '깊이 내려갈수록 예쁜 돌이 나온다구 ✨']), [
    { label: '💎 광물 팔기', fn: () => oreCart(game, null, npc.def.name) },
    { label: '⛏️ 곡괭이 강화', fn: () => pickUpgrade(npc, game) },
    { label: '💬 수다 떨기', fn: () => game.ui.dialog(npc.def.name, pick(KOKO_CHAT), [{ label: '오호~ 💡', fn: () => koko(npc, game) }]) },
    { label: '안녕~ 👋', fn: () => game.endTalk() },
  ]);
}
// 곡괭이 강화: 광석 15개 + 돈
const needText = (need) => Object.entries(need).map(([id, n]) => `${ORES[id].emoji}${ORES[id].name} ${n}`).join(' + ');
const hasAll = (s, need) => Object.entries(need).every(([id, n]) => (s.inv[id] || 0) >= n);
function pickUpgrade(npc, game) {
  const s = game.state;
  const lv = s.pick || 0;
  const next = PICKS[lv + 1];
  if (!next) return game.ui.dialog(npc.def.name, `벌써 ${PICKS[lv].name}이잖아! 이보다 좋은 건 아직 없어 ✨`, [{ label: '↩ 돌아가기', fn: () => koko(npc, game) }]);
  const ok = hasAll(s, next.need) && s.coins >= next.fee;
  game.ui.dialog(npc.def.name, `지금은 ${PICKS[lv].name}! ${next.name}로 바꾸면 바위를 한 번 덜 쳐도 돼.\n재료: ${needText(next.need)} + ${next.fee}💰 (지금 ${s.coins}💰)`, [
    {
      label: `⛏️ ${next.name}로 강화`,
      disabled: !ok,
      fn: async () => {
        const r = await pay(game, 'eco_buy', { sku: `pick:${lv + 1}`, qty: 1 }, () => (s.coins < next.fee ? { error: 'no_money' } : void (s.coins -= next.fee)));
        if (r.error) return game.ui.dialog(npc.def.name, r.msg, [{ label: '↩ 돌아가기', fn: () => koko(npc, game) }]);
        for (const [id, n] of Object.entries(next.need)) s.inv[id] -= n;
        s.pick = lv + 1;
        game.updateHeld();
        game.fx('sparkle', game.player.position.clone().setY(1.2));
        game.changed();
        game.ui.dialog(npc.def.name, `짠! ${next.name} 완성 ✨ 이제 바위가 훨씬 잘 깨질 거야~`, [{ label: '고마워 코코! 💎', fn: () => game.endTalk() }]);
      },
    },
    { label: '↩ 돌아가기', fn: () => koko(npc, game) },
  ]);
}

const KOKO_CHAT = [
  '바위 하나 밑엔 꼭 사다리가 숨어 있어. 다 캐다 보면 나와!',
  '분홍빛으로 반짝이는 바위엔 분홍 수정이 들었어 💗',
  '5층·10층까지 한 번 내려가 보면 엘리베이터로 바로 갈 수 있어~',
  '루비는 8층부터 아주 가끔 나와. 찾으면 나한테 꼭 보여줘 ❤️',
  '곡괭이질은 기운을 많이 써. 지치면 뭘 좀 먹고 와!',
];

export function oreCart(game, msg, speaker = '🛒 광물 수레') {
  const s = game.state;
  const opts = [];
  let total = 0;
  for (const [id, o] of Object.entries(ORES)) {
    const n = s.inv[id] || 0;
    if (!n || o.sell == null) continue; // 매입가 없는 건 못 팜
    total += n * o.sell;
    opts.push({
      label: `${o.emoji} ${o.name} ${n}개 팔기 · ${n * o.sell}💰`,
      fn: () => sellOre(game, [id], speaker),
    });
  }
  if (!opts.length) {
    game.ui.dialog(speaker, msg || '팔 광물이 없네~ 곡괭이로 바위를 캐서 가져와! ⛏️', [{ label: '알겠어!', fn: () => game.endTalk() }]);
    return;
  }
  if (opts.length > 1) opts.unshift({ label: `✨ 전부 팔기 · ${total}💰`, fn: () => sellOre(game, Object.keys(ORES).filter((id) => ORES[id].sell != null), speaker) });
  opts.push({ label: '안 팔래', fn: () => game.endTalk() });
  game.ui.dialog(speaker, msg || `뭘 팔래? 좋은 값 쳐줄게~ (지금 ${s.coins}💰)`, opts);
}

async function sellOre(game, ids, speaker) {
  const s = game.state;
  let got = 0, cnt = 0;
  for (const id of ids) {
    const n = s.inv[id] || 0;
    if (!n) continue;
    const r = await pay(game, 'eco_sell', { sku: `ore:${id}`, qty: n }, () => void (s.coins += n * ORES[id].sell));
    if (r.error) return oreCart(game, r.msg, speaker);
    got += n * ORES[id].sell;
    cnt += n;
    s.inv[id] = 0;
  }
  game.fx('coin', game.player.position);
  game.changed();
  oreCart(game, `광물 ${cnt}개, ${got}💰 줄게! 고마워 💎`, speaker);
}
