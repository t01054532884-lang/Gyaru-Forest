// 👗 미나 꾸미기샵 (제작자 12/11 "구매 버튼만 있고 그림이 없음 → 목록·입어 보기 먼저, 구매는 나중")
// 왼쪽 = 지금 내 모습에 고른 옷을 입힌 큰 그림(무료 미리보기), 오른쪽 = 종류 탭 · 옷 그림 카드(썸네일 = 실제 입은 그림) · 색 · [사기]
// 결제는 부르는 쪽 onBuy(id, color) → 서버 eco_buy (돈은 브라우저에서 안 바꿈)
// 열기: shop.open({ outfit:()=>지금 겉모습, coins:()=>n, owned:(id, color?)=>bool(이미 있음 · 색 있는 옷은 그 색), onBuy(id,color)→{ok}|{error,msg}, onClose() })
import { CLOTHES, KIND_NAME, COLOR_NAMES, shopColor, clothColorsOf, colorName, patternsOf, PATTERN_NAMES, PATTERN_PLUS } from './avatar.js';
// 🐆 46번 무늬: 카드 색 점 옆 무늬 점(무늬 타일을 동그랗게) = 무늬마다 따로 파는 상품 · 값 = 옷 값 + PATTERN_PLUS
const priceOf = (p) => (CLOTHES[p.id]?.price || 0) + (p.pattern ? PATTERN_PLUS : 0);
const nameOf = (id, color, pattern) => (pattern ? `${PATTERN_NAMES[pattern]} ${CLOTHES[id].name}` : colorName(id, color));
import { adButtonHtml } from './adReward.js';
import { isWinter } from './winter.js';
import { isGyaruXmas, gyaruRow } from './gyaruXmas.js';
import { renderDoll } from './paperdoll.js';
import { A51, legsWith51 } from './avatar51Flag.js';
import { RUBY_SETS, setQuote, clothRubyShown } from './rubySets.js';
// 🎁 루비 세트 카드 (기획 49 7-3): 갸루 윈터 줄 · 루비 칸 맨 위 · 옷 루비 1.0.4 전엔 숨김 (개발 서버 ?rubybuy=1 로 미리 보기)
const setsShown = () => (clothRubyShown() ? Object.entries(RUBY_SETS).filter(([, st]) => !st.gx || isGyaruXmas()) : []);
// 💎 루비 옷 (제작자 12/23 "꾸미기샵에도 나오면 비교가 되니까"): 원래 종류 칸에 코인 옷과 나란히 + '루비' 칸에 모아 보기
//   CLOTHES 의 ruby 값 = 서버 ruby_shop 'cloth:<id>' (schema-67 B) · 입어 보기 무료 · 사기는 두 번 누르기
const rubyList = (kind) => (clothRubyShown() ? Object.entries(CLOTHES).filter(([, c]) => c.ruby > 0 && (kind === 'ruby' || (kind === 'gx' ? c.gyaruXmas || c.gxRow : c.kind === kind)) && (!c.gyaruXmas || isGyaruXmas())) : []);
const isRuby = (id) => CLOTHES[id]?.ruby > 0 && !CLOTHES[id]?.price;
import { thumbUrl } from './clothThumb.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ANKLE_LEGS = new Set(['xmas_fur_warmer', 'leg_warmer_knit']);
const COVER_SHOES = new Set(['boots', 'long_boots', 'buckle_boots', 'fur_boots', 'ugg_mini', 'fur_ugg', 'platform', 'legwarmer']); // 양말이 부츠 윗선에서 잘리는 신발
const KINDS = ['top', 'bottom', 'dress', 'shoes', 'legs', 'belt', 'acc', 'neck', 'hand']; // 🔗 belt = 기획 49 U1 새 칸 (파는 벨트가 생기기 전엔 탭 숨김)
const KIND_LABEL = (k) => (k === 'ruby' ? '루비' : KIND_NAME[k]);

const CSS = `
#cloth-shop{position:fixed;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;background:rgba(60,20,45,.35);font-family:inherit}
#cloth-shop .cs-box{display:flex;gap:14px;width:min(900px,96vw);max-height:94vh;background:#fff7fb;border:3px solid #ff9ec4;border-radius:22px;box-shadow:0 10px 30px rgba(255,79,160,.25);padding:14px;box-sizing:border-box}
#cloth-shop .cs-doll{flex:0 0 36%;display:flex;flex-direction:column;align-items:center;justify-content:center;background:linear-gradient(#ffe3ef,#fff);border-radius:16px;padding:6px}
#cloth-shop .cs-doll canvas{max-width:100%;max-height:72vh;height:auto}
#cloth-shop .cs-doll small{color:#9a6a80}
#cloth-shop .cs-side{flex:1;display:flex;flex-direction:column;min-width:0;overflow:auto}
#cloth-shop .cs-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px}
#cloth-shop .cs-head b{font-size:18px;color:#e0307e}
#cloth-shop .cs-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px}
#cloth-shop .cs-tabs button{flex:1 0 22%;border:2px solid #ffc4dd;background:#fff;border-radius:12px;padding:7px 4px;font-weight:700;color:#a04070;cursor:pointer}
#cloth-shop .cs-tabs button.on{background:#ff6fb5;border-color:#ff6fb5;color:#fff}
#cloth-shop .cs-tabs button.gx{flex:1 0 100%;background:#1c1018;border-color:#c9ccd6;color:#f2f3f7;display:flex;align-items:center;justify-content:center;gap:6px}
#cloth-shop .cs-tabs button.gx.on{background:#1c1018;border-color:#ff4fa0;box-shadow:0 0 0 2px #ff4fa0 inset;color:#fff}
#cloth-shop .gx-ic{height:22px;width:auto}
#cloth-shop .dot.pat{background-size:260% !important;background-position:center !important}
#cloth-shop .cs-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px}
#cloth-shop .card{position:relative;border:2px solid #ffd3e6;background:#fff;border-radius:14px;padding:6px 4px;cursor:pointer;text-align:center;font-size:12px;color:#7a3a5a}
#cloth-shop .card.on{border-color:#ff4fa0;box-shadow:0 0 0 2px #ff9ec4}
#cloth-shop .card .pic{width:80px;height:80px;margin:0 auto 4px;display:flex;align-items:center;justify-content:center;font-size:38px;background:#fff1f7;border-radius:10px}
#cloth-shop .card .pic img{width:80px;height:80px}
#cloth-shop .card .pic:empty{background:linear-gradient(100deg,#fff1f7 30%,#ffe0ee 50%,#fff1f7 70%) 0 0/250% 100%;animation:cs-shim 1.1s linear infinite} /* ⏳ 그림 오기 전 은은한 반짝임 (관리자팀 12/23) */
@keyframes cs-shim{from{background-position:100% 0}to{background-position:-150% 0}}
@media (prefers-reduced-motion:reduce){#cloth-shop .card .pic:empty{animation:none}}
#cloth-shop .card .nm{font-weight:700;line-height:1.2}
#cloth-shop .card .pr{color:#e0307e;font-weight:700}
#cloth-shop .card .tag.new{right:auto;left:4px;background:#ff3d9a;font-weight:800;letter-spacing:.3px}
#cloth-shop .hm-cur{width:14px;height:14px;vertical-align:-2px;margin-left:1px}
#cloth-shop .card .tag{position:absolute;top:4px;right:4px;background:#7ad3a0;color:#fff;border-radius:8px;padding:1px 5px;font-size:10px}
#cloth-shop .card .dots{display:flex;flex-wrap:wrap;gap:4px 6px;justify-content:center;margin:3px 0 2px}
#cloth-shop .card .dots .pat:first-of-type{margin-left:2px}
#cloth-shop .card .dots .brk{flex-basis:100%;height:0}
#cloth-shop .card .dot{width:17px;height:17px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1.5px #e3b3c8;position:relative}
#cloth-shop .card .dot.on{box-shadow:0 0 0 2.5px #ff4fa0}
#cloth-shop .card .dot.have::after{content:'✓';position:absolute;right:-7px;top:-8px;font-size:11px;color:#2ea56a;font-weight:900}
#cloth-shop .cs-sec{font-weight:700;color:#7a3a5a;margin:10px 0 6px;font-size:14px}
#cloth-shop .cs-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
#cloth-shop .sw{width:30px;height:30px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 2px #ffc4dd;cursor:pointer}
#cloth-shop .sw.on{box-shadow:0 0 0 3px #ff4fa0}
#cloth-shop .cs-bill{margin-top:10px;background:#fff;border:2px dashed #ffc4dd;border-radius:14px;padding:8px 10px;font-size:13px}
#cloth-shop .cs-bill .line{display:flex;justify-content:space-between;gap:8px;margin:3px 0}
#cloth-shop .cs-act{display:flex;gap:8px;margin-top:10px}
#cloth-shop .cs-act button,#cloth-shop .soft{border:none;border-radius:999px;padding:9px 14px;font-weight:700;cursor:pointer;background:#ffe3ef;color:#c0306e}
#cloth-shop .cs-act .main{flex:1;background:#ff4fa0;color:#fff}
#cloth-shop .cs-act .main:disabled{background:#f3b6cf}
#cloth-shop .cs-set{display:flex;gap:10px;align-items:center;border:2px solid #ff4fa0;border-radius:16px;padding:8px;margin:0 0 8px;background:linear-gradient(135deg,#1c1018,#3a1530);color:#fff}
#cloth-shop .cs-set.on{box-shadow:0 0 0 3px #ffc4dd}
#cloth-shop .cs-set>img{width:72px;height:72px;object-fit:contain;flex:0 0 72px;cursor:pointer}
#cloth-shop .cs-set .st-b{flex:1;min-width:0}
#cloth-shop .cs-set .st-n{font-weight:800;font-size:15px}
#cloth-shop .cs-set .st-items{display:flex;flex-wrap:wrap;gap:4px;margin:4px 0;font-size:12px}
#cloth-shop .cs-set .st-items span{background:rgba(255,255,255,.14);border-radius:999px;padding:2px 8px}
#cloth-shop .cs-set .st-items span.have{background:#ffc4dd;color:#7a1f4f}
#cloth-shop .cs-set .st-items span.have::after{content:' · 가짐';font-weight:800}
#cloth-shop .cs-set .st-p{font-size:12px;color:#ffc4dd}
#cloth-shop .cs-set .st-p s{opacity:.7;margin-right:4px}
#cloth-shop .cs-set .st-act{display:flex;flex-direction:column;gap:4px}
#cloth-shop .cs-set .st-act button{border:none;border-radius:999px;padding:8px 12px;font-weight:800;cursor:pointer;background:#ff4fa0;color:#fff;min-height:40px;white-space:nowrap}
#cloth-shop .cs-set .st-act button.soft{background:#fff;color:#c0306e}
#cloth-shop .cs-set .st-act button:disabled{background:#7a5a6a;color:#eee}
@media (max-width:420px){#cloth-shop .cs-set{flex-wrap:wrap}#cloth-shop .cs-set .st-act{flex-direction:row;width:100%}#cloth-shop .cs-set .st-act button{flex:1}}
#cloth-shop .cs-tabs button.rb{background:linear-gradient(135deg,#2a1020,#5a1838);border-color:#ff4fa0;color:#fff;display:inline-flex;align-items:center;justify-content:center;gap:3px}
#cloth-shop .cs-tabs button.rb.on{box-shadow:0 0 0 2px #ff9ec4 inset}
#cloth-shop .card.rb{border-color:#ff4fa0;background:linear-gradient(#fff,#ffeef6)}
#cloth-shop .card.rb .pr{color:#b0105e}
#cloth-shop .card .tag.rb{right:auto;left:4px;background:#1c1018;color:#fff}
#cloth-shop .cs-act .main.rb{background:linear-gradient(135deg,#3a1530,#ff4fa0)}
#cloth-shop .cs-act .main.rb:disabled{background:#c9a3b6}
#cloth-shop .cs-msg{min-height:18px;color:#7a3a5a;font-size:13px;margin-top:8px}
#cloth-shop .cs-msg:not(:empty){background:#fff;border:2px solid #ffc4dd;border-radius:14px;padding:7px 10px}
@media (max-width:640px){#cloth-shop .cs-box{flex-direction:column;padding:10px;max-height:96vh}#cloth-shop .cs-doll{flex:0 0 auto;height:30vh}#cloth-shop .cs-doll canvas{max-height:28vh;width:auto}#cloth-shop .cs-grid{grid-template-columns:repeat(3,1fr)}}
`;

// 가게에서 파는 것 (가격 있고 숨김 아닌 것) — 종류별
// 🖤 'gx' = 갸루 크리스마스 줄 (12/20~2/28 맨 앞 탭, 1/7부터 이름 '갸루 윈터') — 46번 옷 6 모아 보기 (각 종류 탭에도 그대로 나옴)
const tabsNow = () => { const ks = KINDS.filter((k) => k !== 'belt' || shopList(k).length); const rb = rubyList('ruby').length || setsShown().length ? ['ruby'] : []; return isGyaruXmas() ? ['gx', ...ks, ...rb] : [...ks, ...rb]; };
// 칸에 보이는 것 = 코인 옷 + 루비 옷 (루비 칸 = 루비 옷만)
const listOf = (kind) => (kind === 'ruby' ? [] : shopList(kind)).concat(rubyList(kind));
// 💰💎 상점 글자 속 이모지 → HUD 코인·루비 그림 (관리자팀 12/21·12/23: 상점에 이모지 아이콘 X)
const CO = '<img class="hm-cur" src="/ui/ui-coin.png" alt="코인" draggable="false">', RU = '<img class="hm-cur" src="/ui/ui-ruby.png" alt="루비" draggable="false">';
// 🆕 새 상품 — 카드 앞쪽 + NEW 딱지 (기획 50 옷 9개 · 12/23 확정 진열, 한 달)
const NEW_ITEMS = { until: '2027-01-23', ids: new Set(['enamel_mini_shoulder', 'zebra_bowling', 'stud_box', 'phone_pouch', 'star_hoop', 'cross_layer', 'star_clip', 'sunglasses_pink', 'leopard_ribbon']) };
export const isNewItem = (id) => NEW_ITEMS.ids.has(id) && new Date().toISOString().slice(0, 10) <= NEW_ITEMS.until;
const newFirst = (list) => [...list.filter(([id]) => isNewItem(id)), ...list.filter(([id]) => !isNewItem(id))];
export const shopList = (kind) => Object.entries(CLOTHES).filter(([, c]) => (kind === 'gx' ? c.gyaruXmas || c.gxRow : c.kind === kind) && c.price && !c.hidden && (!c.winter || isWinter()) && (!c.gyaruXmas || isGyaruXmas())); // ❄️ 겨울 옷은 시즌에만 · 🖤 갸루 크리스마스 옷은 12/20~2/28

export class ClothShop {
  constructor() {
    this.el = null;
    addEventListener('garu-ad-done', () => this.isOpen && this.render()); // 📺 광고 코인 → 가진 돈 다시
  }

  get isOpen() {
    return !!this.el;
  }

  open({ outfit, coins, owned, onBuy, onClose, rubyBuy, ruby, kind = isGyaruXmas() ? 'gx' : 'top' } = {}) {
    if (kind === 'ruby' && !clothRubyShown()) kind = isGyaruXmas() ? 'gx' : 'top';
    if (this.el) return;
    if (!document.getElementById('cloth-shop-css')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'cloth-shop-css', textContent: CSS }));
    this.cb = { outfit, coins, owned, onBuy, onClose, rubyBuy, ruby };
    this.rubyAsk = false; // 루비 옷 [구매] 한 번 더 묻는 중
    this.setPick = null; // 세트 입어 보기 (세트 id)
    this.setAsk = null; // [💎 결제하기] 한 번 더 묻는 세트 id
    this.kind = kind;
    this.pick = null; // { id, color }
    this.busy = false;
    this.confirm = false;
    const el = document.createElement('div');
    el.id = 'cloth-shop';
    el.innerHTML = `<div class="cs-box"><div class="cs-doll"><canvas width="512" height="768"></canvas><small>입어 보는 건 무료예요</small></div><div class="cs-side"></div></div>`;
    document.body.appendChild(el);
    this.el = el;
    document.body.classList.add('cloth-open');
    this.cv = el.querySelector('canvas');
    if (kind === 'ruby' && !rubyList('ruby').length && setsShown().length) this.trySet(setsShown()[0][0]);
    else this.choose(listOf(kind)[0]?.[0]);
  }

  close() {
    if (!this.el) return;
    this.el.remove();
    this.el = null;
    document.body.classList.remove('cloth-open');
    this.cb.onClose?.();
  }

  // 옷 고르기 — 🎨 기획 41: 옷마다 2~3색 = 색마다 상품. 카드 색 점으로 고른 색 → 그 카드에서 전에 고른 색 → 첫 색. 무늬·소품은 제 색
  choose(id, color, pattern = null) {
    if (!id) return this.render();
    const c = CLOTHES[id];
    const cols = clothColorsOf(id);
    this.cardColor ||= {};
    const col = cols ? (cols.includes(color) ? color : cols.includes(this.cardColor[id]) ? this.cardColor[id] : cols[0]) : shopColor(c, id);
    if (cols) this.cardColor[id] = col;
    this.cardPat ||= {};
    const pat = pattern && patternsOf(id)?.includes(pattern) ? pattern : null;
    this.cardPat[id] = pat;
    this.pick = { id, color: pat ? '#ffffff' : col, pattern: pat };
    this.setPick = null;
    this.setAsk = null;
    this.rubyAsk = false;
    this.confirm = false;
    this.render();
    this.drawDoll();
  }

  async drawDoll() {
    if (!this.el) return;
    const p = this.pick;
    const o = { ...(this.cb.outfit?.() || {}) };
    if (p) o[CLOTHES[p.id].kind] = { id: p.id, color: p.color, pattern: p.pattern || undefined };
    if (p && ['top', 'bottom'].includes(CLOTHES[p.id].kind)) o.dress = null; // 원피스 입은 채 상·하의 입어 보기
    if (this.setPick) for (const it of RUBY_SETS[this.setPick]?.items || []) if (CLOTHES[it.id]) o[CLOTHES[it.id].kind] = { id: it.id, color: it.color }; // 🎁 세트 통째로 입어 보기
    // 🧦 발목 레그워머는 부츠 속에 가려짐(paperdoll BOOT_SOCK_CUT) → 입어 볼 때만 낮은 신발로 (관리자팀 12/18 · 창 닫으면 원래 옷 그대로)
    if (p && (A51 ? CLOTHES[p.id].kind === 'legs' && (!legsWith51(p.id, o.shoes?.id) || (ANKLE_LEGS.has(p.id) && !o.shoes?.id)) : ANKLE_LEGS.has(p.id) && (!o.shoes?.id || COVER_SHOES.has(o.shoes.id)))) o.shoes = { id: 'maryjane_platform', color: '#1c1018' };
    const token = (this.drawTok = (this.drawTok || 0) + 1);
    const tmp = document.createElement('canvas');
    tmp.width = this.cv.width;
    tmp.height = this.cv.height;
    await renderDoll(tmp, o, { size: 'big' });
    if (!this.el || token !== this.drawTok) return;
    const g = this.cv.getContext('2d');
    g.clearRect(0, 0, this.cv.width, this.cv.height);
    g.drawImage(tmp, 0, 0);
  }

  render() {
    const side = this.el.querySelector('.cs-side');
    const p = this.pick, c = p && CLOTHES[p.id];
    const coins = this.cb.coins?.() ?? 0;
    const cols = c && clothColorsOf(p.id);
    const have = c && (isRuby(p.id) ? this.cb.owned?.(p.id) : p.pattern ? this.cb.owned?.(p.id, null, p.pattern) : c.color ? this.cb.owned?.(p.id) : cols ? this.cb.owned?.(p.id, p.color) : false); // 제 색 소품은 하나만 (acc_colors) · 색 있는 옷은 같은 색 하나만 (기획 41)
    const cardCol = (id) => this.cardColor?.[id] || clothColorsOf(id)?.[0];
    const cardPat = (id) => this.cardPat?.[id] || null;
    const allHave = (id, it) => (it.color || isRuby(id) ? this.cb.owned?.(id) : clothColorsOf(id)?.every((col) => this.cb.owned?.(id, col)) && (patternsOf(id) || []).every((pt) => this.cb.owned?.(id, null, pt)));
    const patDots = (id) => (patternsOf(id) || []).map((pt) => `<span class="dot pat${p?.id === id && p.pattern === pt ? ' on' : ''}${this.cb.owned?.(id, null, pt) ? ' have' : ''}" data-dot="${id}" data-pat="${pt}" title="${esc(PATTERN_NAMES[pt])} +${PATTERN_PLUS}" style="background:url(/doll/pattern-${pt}.png)"></span>`).join('');
    const dots = (id) => clothColorsOf(id) ? '<div class="dots">' + clothColorsOf(id).map((col) => '<span class="dot' + (p?.id === id && !p.pattern && p.color === col ? ' on' : '') + (this.cb.owned?.(id, col) ? ' have' : '') + '" data-dot="' + id + '" data-c="' + col + '" title="' + esc(COLOR_NAMES[col] || '') + '" style="background:' + col + '"></span>').join('') + (patternsOf(id) ? '<i class="brk"></i>' + patDots(id) : '') + '</div>' : ''; // 무늬 점은 색 점 아랫줄
    const list = newFirst(listOf(this.kind));
    const rubyN = typeof this.cb.ruby?.() === 'number' ? this.cb.ruby() : null; // 모르면 null (서버에서 못 읽음)
    const rp = c && isRuby(p.id) ? c.ruby : 0; // 고른 옷이 루비 옷이면 값
    const rubyShort = rp && rubyN != null && rubyN < rp;
    side.innerHTML = `
      <div class="cs-head"><b>미나 꾸미기샵</b><button class="soft" data-a="close">✕</button></div>
      <div style="font-size:12px;color:#9a6a80">눌러서 입어 보고, 마음에 들면 [사기] · 산 옷은 가방에 들어가요 · 가진 돈 ${coins}${CO}</div>${adButtonHtml('shop')}
      <div class="cs-tabs">${tabsNow().map((k) => k === 'gx'
        ? `<button data-k="gx" class="gx${k === this.kind ? ' on' : ''}"><img class="gx-ic" src="/icons/ui-shop-${gyaruRow().icon === 'winter' ? 'gwinter' : 'gxmas'}.webp" alt="">${gyaruRow().name}</button>`
        : k === 'ruby' ? `<button data-k="ruby" class="rb${k === this.kind ? ' on' : ''}">${RU}루비</button>`
        : `<button data-k="${k}" class="${k === this.kind ? 'on' : ''}">${KIND_LABEL(k)}</button>`).join('')}</div>
      ${this.kind === 'gx' || this.kind === 'ruby' ? this.setCards() : ''}
      <div class="cs-grid">${list.map(([id, it]) => `<button class="card${p?.id === id ? ' on' : ''}${isRuby(id) ? ' rb' : ''}" data-id="${id}">
        ${allHave(id, it) ? '<span class="tag">있음</span>' : ''}${isRuby(id) ? '<span class="tag rb">루비</span>' : isNewItem(id) ? '<span class="tag new">NEW</span>' : ''}
        <div class="pic" data-pic="${id}"></div>${dots(id)}<div class="nm">${esc(nameOf(id, cardCol(id), cardPat(id)))}</div><div class="pr">${isRuby(id) ? `${RU}${it.ruby}` : `${it.price + (cardPat(id) ? PATTERN_PLUS : 0)}${CO}`}</div></button>`).join('')}</div>
      ${cols ? `<div style="font-size:12px;color:#9a6a80;margin-top:6px">색마다 따로 파는 상품이에요 · 카드의 색 점을 눌러 봐요${patternsOf(p.id) ? ` · 무늬 점은 +${PATTERN_PLUS}${CO}` : ''}</div>` : ''}
      ${c && rp ? `<div class="cs-bill"><div class="line"><span>${esc(nameOf(p.id, p.color, p.pattern))}</span><b>${RU}${rp}</b></div><div class="line" style="color:${rubyShort ? '#d0245e' : '#9a6a80'}"><span>가진 루비</span><span>${rubyN == null ? '-' : `${RU}${rubyN}`}${rubyShort ? ` · ${rp - rubyN}개 모자라요` : ''}</span></div></div>`
        : c ? `<div class="cs-bill"><div class="line"><span>${esc(nameOf(p.id, p.color, p.pattern))}</span><b>${priceOf(p)}${CO}</b></div><div class="line" style="color:#9a6a80"><span>가진 돈</span><span>${coins}${CO}</span></div></div>` : ''}
      <div class="cs-act">${rp ? this.rubyAct(have, rp, rubyShort)
        : this.confirm
        ? `<button data-a="back">조금 더 볼래</button><button class="main" data-a="ok" ${this.busy ? 'disabled' : ''}>살래요! (${priceOf(p)}${CO})</button>`
        : `<button data-a="close">나가기</button><button class="main" data-a="buy" ${!c || have || this.busy ? 'disabled' : ''}>${have ? (p.pattern ? '이미 가진 무늬예요' : cols ? '이미 가진 색이에요' : '이미 가방에 있어요') : c ? `${priceOf(p)}${CO} 사기` : '옷을 골라 봐요'}</button>`}</div>
      <div class="cs-msg"></div>`;
    side.querySelectorAll('.gx-ic').forEach((i) => i.addEventListener('error', () => i.remove())); // 줄 아이콘(45a D1·D2) 오기 전엔 글자만
    // 썸네일: 지금 고른 색(액세서리는 제 색)으로 — 다 만들어지면 이모지 자리에 넣음
    for (const [id, it] of list) {
      const col = clothColorsOf(id) ? cardCol(id) : shopColor(it, id); // 🎨 카드마다 고른 색 (기획 41)
      thumbUrl(id, col, 128, cardPat(id)).then((u) => {
        const box = u && this.el?.querySelector(`[data-pic="${id}"]`);
        if (box) box.innerHTML = `<img src="${u}" alt="">`;
      });
    }
    side.onclick = (e) => {
      const ra = e.target.closest('[data-a^="rb"]')?.dataset.a; // 💎 루비 옷: rbask → rbbuy (두 번) · rbno
      if (ra && !e.target.closest('button')?.disabled) {
        if (ra === 'rbask') return ((this.rubyAsk = true), this.render(), this.msg(`루비 ${CLOTHES[this.pick.id].ruby}개를 써요. 진짜 루비라 한 번 더 눌러 줘`));
        if (ra === 'rbno') return ((this.rubyAsk = false), this.render());
        if (ra === 'rbbuy') return this.buyRuby();
      }
      const dot = e.target.closest('[data-dot]');
      if (dot) return this.choose(dot.dataset.dot, dot.dataset.c, dot.dataset.pat || null); // 🎨 카드 색 점 = 그 색 상품 · 🐆 무늬 점 = 그 무늬 상품
      const b = e.target.closest('button, [data-a=settry]'); // 세트 그림을 눌러도 입어 보기
      if (!b || b.disabled) return;
      if (b.dataset.a === 'close') return this.close();
      if (b.dataset.a === 'settry') return this.trySet(b.dataset.v);
      if (b.dataset.a === 'setask') return ((this.setAsk = b.dataset.v), this.trySet(b.dataset.v), this.msg(`루비 ${this.quote(b.dataset.v).price}개를 써요. 진짜 루비라 한 번 더 눌러 줘`));
      if (b.dataset.a === 'setno') return ((this.setAsk = null), this.render());
      if (b.dataset.a === 'setbuy') return this.buySet(b.dataset.v);
      if (b.dataset.a === 'buy') return this.ask();
      if (b.dataset.a === 'ok') return this.buy();
      if (b.dataset.a === 'back') return ((this.confirm = false), this.render());
      if (b.dataset.k) {
        this.kind = b.dataset.k;
        this.pick = null;
        if (this.kind === 'ruby' && !rubyList('ruby').length && setsShown().length) return this.trySet(setsShown()[0][0]);
        return this.choose(listOf(this.kind)[0]?.[0]);
      }
      if (b.dataset.id) return this.choose(b.dataset.id, null, this.cardPat?.[b.dataset.id] || null);
    };
  }

  // 🎁 세트 카드: 가진 옷은 '가짐' · 낼 값 = 없는 옷 몫 합 (사기 전에 보여 줌, 기획 49 7-3)
  quote(id) {
    return setQuote(RUBY_SETS[id], (cid, col) => this.cb.owned?.(cid, CLOTHES[cid]?.fixedColor ? null : col));
  }

  setCards() {
    return setsShown().map(([id, st]) => {
      const q = this.quote(id);
      const price = !q.missing ? `옷 ${q.items.length}벌을 이미 다 가졌어요` : q.skipped ? `<s>${RU}${st.ruby}</s>이미 가진 옷 ${q.skipped}개 빠짐 · ${RU}${q.price}` : `옷 ${q.items.length}벌 한 번에 · ${RU}${q.price}`;
      const btns = !q.missing ? '<button disabled>다 가졌어요</button>'
        : !this.cb.rubyBuy ? `<button disabled>${RU} 준비 중</button>`
        : typeof this.cb.ruby?.() === 'number' && this.cb.ruby() < q.price ? `<button disabled>루비가 모자라요 (${this.cb.ruby()} / ${q.price})</button>`
        : this.setAsk === id ? `<button data-a="setbuy" data-v="${id}" ${this.busy ? 'disabled' : ''}>${RU}${q.price} 결제하기</button><button class="soft" data-a="setno" data-v="${id}">그만두기</button>`
        : `<button data-a="setask" data-v="${id}">${RU}${q.price} 구매</button>`;
      return `<div class="cs-set${this.setPick === id ? ' on' : ''}"><img src="${st.icon}" alt="" data-a="settry" data-v="${id}" draggable="false" onerror="this.remove()">
        <div class="st-b"><div class="st-n">${esc(st.name)}</div>
        <div class="st-items">${q.items.map((it) => `<span class="${it.have ? 'have' : ''}">${esc(colorName(it.id, it.color) || CLOTHES[it.id]?.name || it.id)}</span>`).join('')}</div>
        <div class="st-p">${price}</div></div>
        <div class="st-act"><button class="soft" data-a="settry" data-v="${id}">입어 보기</button>${btns}</div></div>`;
    }).join('');
  }

  trySet(id) {
    if (!RUBY_SETS[id]) return;
    this.setPick = id;
    this.pick = null;
    this.confirm = false;
    this.render();
    this.drawDoll();
  }

  async buySet(id) {
    if (this.busy || !this.cb.rubyBuy) return;
    const q = this.quote(id);
    if (!q.missing) return ((this.setAsk = null), this.render());
    this.busy = true;
    this.render();
    const r = await this.cb.rubyBuy('set:' + id, q.price);
    this.busy = false;
    if (!this.el) return;
    this.setAsk = null;
    this.render();
    this.msg(r?.ok ? `${RUBY_SETS[id].name} 득템! 루비 ${r.spent ?? q.price}개 썼어 · 가방에서 입어 봐` : r?.msg || '사지 못했어');
  }

  // 💎 루비 옷 버튼 줄: [나가기] [루비 n 구매] → [그만두기] [루비 n 결제하기] · 모자라면 버튼에 바로 표시
  rubyAct(have, rp, short) {
    if (have) return `<button data-a="close">나가기</button><button class="main rb" disabled>이미 가방에 있어요</button>`;
    if (!this.cb.rubyBuy) return `<button data-a="close">나가기</button><button class="main rb" disabled>${RU} 준비 중</button>`;
    if (short) return `<button data-a="close">나가기</button><button class="main rb" disabled>루비가 모자라요 (${this.cb.ruby()} / ${rp})</button>`;
    if (this.rubyAsk) return `<button data-a="rbno">그만두기</button><button class="main rb" data-a="rbbuy" ${this.busy ? 'disabled' : ''}>${RU}${rp} 결제하기</button>`;
    return `<button data-a="close">나가기</button><button class="main rb" data-a="rbask">${RU}${rp} 구매</button>`;
  }

  async buyRuby() {
    const p = this.pick, c = p && CLOTHES[p.id];
    if (!c || !isRuby(p.id) || this.busy || !this.cb.rubyBuy) return;
    this.busy = true;
    this.render();
    const r = await this.cb.rubyBuy('cloth:' + p.id, c.ruby);
    this.busy = false;
    if (!this.el) return;
    this.rubyAsk = false;
    this.render();
    this.msg(r?.ok ? `${c.name} 득템! 루비 ${c.ruby}개 썼어 · 가방에서 입어 봐` : r?.msg || '사지 못했어');
  }

  msg(t) {
    const m = this.el?.querySelector('.cs-msg');
    if (m) m.textContent = t ? `미나: ${t}` : '';
  }

  ask() {
    const c = this.pick && CLOTHES[this.pick.id];
    if (!c || this.busy) return;
    if (priceOf(this.pick) > (this.cb.coins?.() ?? 0)) return this.msg('앗 돈이 모자라~ 가든에서 꽃 팔고 다시 와!');
    this.confirm = true;
    this.render();
    this.msg(`${nameOf(this.pick.id, this.pick.color, this.pick.pattern)}, ${priceOf(this.pick)}코인이야. 이걸로 할래?`);
  }

  async buy() {
    const p = this.pick, c = p && CLOTHES[p.id];
    if (!c || this.busy) return;
    this.busy = true;
    this.render();
    const r = await this.cb.onBuy?.(p.id, p.color, p.pattern || null);
    this.busy = false;
    if (!this.el) return;
    this.confirm = false;
    this.render();
    this.msg(r?.ok ? `${nameOf(p.id, p.color, p.pattern)} 득템! 가방에서 눌러서 바로 입어봐` : r?.msg || '사지 못했어');
  }
}
