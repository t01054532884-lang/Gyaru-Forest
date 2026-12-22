// 🖼️ 그림 아이콘 (14번 GPT 아이콘 70장, 12/13 검수 통과) — public/icons/<이름>.webp (128×128 투명)
// 이모지 자리에 그림을 넣을 때: gi('ui-home', '🏠') → <img class="gi" …> (그림을 못 불러오면 alt 이모지가 보임)
// 이름: map-icon-camp-* (캠프 장소 7) · item-* (작물 8 + -shiny, 재료, 바베큐 item-bbq-*, item-burnt) · ui-* (화면 27)
// 원본: garu-app/docs/art-ref/i-icons14/raw/{08,09,10}
const NAMES = new Set(
  (
    'map-icon-camp-bbq map-icon-camp-fire map-icon-camp-fishing map-icon-camp-hammock map-icon-camp-onsen map-icon-camp-shop map-icon-camp-tent ' +
    'item-apple item-carrot item-corn item-paprika item-peach item-potato item-strawberry item-tulip ' +
    'item-apple-shiny item-carrot-shiny item-corn-shiny item-paprika-shiny item-peach-shiny item-potato-shiny item-strawberry-shiny item-tulip-shiny ' +
    'item-hibiscus item-hibiscus-shiny item-neon_rose item-neon_rose-shiny ' +
    'item-daisy item-daisy-shiny item-mint item-mint-shiny item-rose item-rose-shiny item-lavender item-lavender-shiny item-aloe item-aloe-shiny item-sakura item-sakura-shiny item-cherry item-cherry-shiny item-sunflower item-sunflower-shiny item-greentea item-greentea-shiny item-hydrangea item-hydrangea-shiny ' + // 🌼 가든 작물 10종 (그림 세션 8d7aec0, 12/23) // 🌺💗 가든 테마 전용 꽃 (38번, 12/15)
    'item-fish item-egg item-egg_big item-marshmallow item-sausage item-star_piece item-burnt ' +
    'item-bbq-apple item-bbq-carrot item-bbq-corn item-bbq-egg item-bbq-fish item-bbq-marsh item-bbq-peach item-bbq-platter item-bbq-potato item-bbq-sausage item-bbq-skewer item-bbq-smore item-bbq-strawberry ' +
    'ui-home ui-village ui-story ui-phone ui-bag ui-closet ui-settings ui-friends ui-map ui-move ui-walk ui-neighbors ui-news ui-monthroom ui-photo ui-garden ' +
    'ui-like ui-visit ui-vote ui-attendance ui-roomsave ui-newcloth ui-buff-sweet ui-buff-sparkle ui-buff-master ui-buff-fresh ui-buff-glowskin'
  ).split(' '),
);
export const hasIcon = (name) => !!name && NAMES.has(name);
export const iconUrl = (name) => (hasIcon(name) ? `/icons/${name}.webp` : null);
const escA = (s) => String(s ?? '').replace(/[&"<>]/g, (c) => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' })[c]);
// 그림이 있으면 <img>, 없으면 이모지 그대로 (HTML 문자열)
export function gi(name, emoji = '', cls = '') {
  const u = iconUrl(name);
  return u ? `<img class="gi${cls ? ' ' + cls : ''}" src="${u}" alt="${escA(emoji)}" draggable="false">` : escA(emoji);
}

// 🕓 그림이 곧 올 아이콘 (GPT 요청서 22번: ui-dm·ui-haru·ui-noti·ui-official) — public/icons/<이름>.webp 만 넣으면 코드 수정 없이 바로 그림
//  파일이 없으면(404·SPA index.html) 그 자리에서 이모지로 바꾸고, 한 번 실패한 이름은 이번 실행 동안 이모지로만 그림
const MISSING = new Set();
export function giSoon(name, emoji = '', cls = '') {
  if (hasIcon(name)) return gi(name, emoji, cls);
  if (!name || MISSING.has(name)) return escA(emoji);
  return `<img class="gi${cls ? ' ' + cls : ''}" src="/icons/${escA(name)}.webp" alt="${escA(emoji)}" data-soon="${escA(name)}" draggable="false">`;
}
if (typeof window !== 'undefined') {
  addEventListener('error', (e) => {
    const im = e.target;
    if (!(im instanceof HTMLImageElement) || !im.dataset.soon) return;
    MISSING.add(im.dataset.soon);
    im.replaceWith(document.createTextNode(im.alt));
  }, true);
}

// 아이템 id → 아이콘 이름 (가방·매점·바베큐)
const FISHY = new Set(['fish', 'fish_minnow', 'fish_carp', 'fish_trout', 'fish_gold']);
export function itemIcon(id, shiny = false) {
  if (FISHY.has(id)) return 'item-fish';
  const n = `item-${id}${shiny ? '-shiny' : ''}`;
  return hasIcon(n) ? n : hasIcon(`item-${id}`) ? `item-${id}` : null;
}
// 바베큐 레시피 id → 구운 그림 (큰 달걀 = 달걀 그림)
export const bbqIcon = (id) => (id === 'burnt' ? 'item-burnt' : hasIcon(`item-bbq-${id}`) ? `item-bbq-${id}` : id === 'egg_big' ? 'item-bbq-egg' : null);
// 오늘의 효과 → 그림
export const buffIcon = (id) => (hasIcon(`ui-buff-${id}`) ? `ui-buff-${id}` : null);

// 미리 받아 두기 (처음 열 때 빈 칸 깜빡임 줄이기) — 화면 아이콘만
if (typeof window !== 'undefined') {
  const warm = () => ['ui-home', 'ui-garden', 'ui-village', 'ui-story', 'ui-phone', 'ui-settings'].forEach((n) => (new Image().src = iconUrl(n)));
  if (document.readyState === 'complete') warm();
  else addEventListener('load', warm, { once: true });
}
