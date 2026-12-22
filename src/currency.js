// 💰 재화 아이콘 한 곳 (제작자 12/14: 루비 = 골드 루비, GPT 27번 ui-ruby.png · ui-ruby-pile.png)
//  - public/ui/ui-coin.png · ui-ruby.png 를 넣기만 하면 화면 곳곳의 💰·💎 가 그림으로 바뀜 (파일이 없으면 지금 이모지 그대로)
//  - 새 코드: currencyIcon('coin'|'ruby') = HTML (그림 있으면 <img>, 없으면 이모지) · currencyText(kind) = 글자용 이모지
//  - 기존 화면 글자 속 💰·💎 는 emojiArt.js(이모지 → 그림 표 public/icons/emoji-map.json)가 바꿔 줌 · initCurrencyIcons() 가 켬
//    → 💎 는 루비 전용으로 써요 (보석 소품·화장품 아이콘엔 💎 말고 💠·✨)
const KIND = {
  coin: { emoji: '💰', src: '/ui/ui-coin.png', name: '코인' },
  ruby: { emoji: '💎', src: '/ui/ui-ruby.png', name: '루비' },
};
const ready = { coin: false, ruby: false };

export const currencyText = (kind) => KIND[kind]?.emoji || '';
export const currencyReady = (kind) => !!ready[kind];
export function currencyIcon(kind, cls = '') {
  const k = KIND[kind];
  if (!k) return '';
  return ready[kind] ? `<img class="cur-ic ${cls}" src="${k.src}" alt="${k.emoji}" draggable="false">` : k.emoji;
}

// 그림 파일이 있는지 (없으면 서버가 index.html 을 200 으로 줘서 content-type 으로 봄 — 404 콘솔 오류 없이)
async function probe(kind) {
  try {
    const r = await fetch(KIND[kind].src, { method: 'HEAD', cache: 'no-cache' });
    return r.ok && /^image\//.test(r.headers.get('content-type') || '');
  } catch {
    return false;
  }
}

let started = false;
export async function initCurrencyIcons() {
  if (started || typeof document === 'undefined') return;
  started = true;
  const [coin, ruby] = await Promise.all([probe('coin'), probe('ruby')]);
  ready.coin = coin;
  ready.ruby = ruby;
  const css = document.createElement('style');
  // 하얀 테두리(drop-shadow): 핑크 버튼·검은 칸 위에서도 핑크 지폐·골드 루비가 묻히지 않게 (관리자팀 27번 확인)
  css.textContent = '.cur-ic{height:1.15em;width:auto;vertical-align:-0.22em;margin:0 .06em;display:inline-block;pointer-events:none;user-select:none;filter:drop-shadow(0 0 1px rgba(255,255,255,.95)) drop-shadow(0 0 .5px #fff)}';
  document.head.appendChild(css);
  // 글자 속 💰·💎 (그리고 다른 이모지)는 emojiArt.js 한 곳에서 바꿈 — 사용자 글(data-raw)은 안 바꿈 (12/23)
  import('./emojiArt.js').then((m) => m.startEmojiArt());
}
