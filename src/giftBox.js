// 🎁 선물 상자 여는 연출 (기획 45 4-A-2 #1 — 튜토리얼 ① 선물 3개 · ④ 졸업 선물 같이 씀) · 2팀
// 흔들 → 뚜껑 펑 → 받은 물건 그림 카드 → [받기]
// showGiftBox({ title, items: [{ name, img? }], button?, note? }) → Promise (받기 누르면 끝)
// 화면 글·그림에 이모지 ✕ (제작자 12/18) — 상자 = 45a B1/B2 그림 (아직 없으면 방 소품 '선물 더미' 그림), 반짝이 = B4 (없으면 CSS 하트·점)
const CSS = `
#giftbox{position:fixed;inset:0;z-index:99980;display:flex;align-items:center;justify-content:center;background:rgba(60,20,50,.55);backdrop-filter:blur(3px);font-family:Jua,sans-serif}
#giftbox .gb-card{width:min(92vw,380px);padding:18px 16px 16px;border-radius:26px;background:#fff8fb;border:3px solid #ff8cc1;box-shadow:0 10px 30px rgba(0,0,0,.25);text-align:center}
#giftbox .gb-title{color:#e0287a;font-size:20px;margin-bottom:6px}
#giftbox .gb-box{position:relative;width:140px;height:140px;margin:10px auto 4px;cursor:pointer;animation:gbShake .5s ease-in-out infinite}
#giftbox .gb-box img.bx{width:100%;height:100%;object-fit:contain;display:block;filter:drop-shadow(0 4px 6px rgba(120,40,90,.3))}
#giftbox .gb-box.open{animation:gbPop .35s ease-out forwards}
#giftbox .gb-tap{color:#8a6a7a;font-size:14px}
#giftbox .gb-items{display:none;flex-wrap:wrap;gap:8px;justify-content:center;margin:6px 0 10px}
#giftbox.opened .gb-items{display:flex}
#giftbox.opened .gb-box,#giftbox.opened .gb-tap{display:none}
#giftbox .gb-it{width:96px;padding:8px 4px 6px;border-radius:16px;background:#fff;border:2px solid #ffc2dd;opacity:0;transform:scale(.4);animation:gbIn .4s ease-out forwards}
#giftbox .gb-it img{width:70px;height:70px;object-fit:contain;display:block;margin:0 auto}
#giftbox .gb-it .em{height:70px;display:flex;align-items:center;justify-content:center;font-size:15px;color:#e0287a}
#giftbox .gb-it span{display:block;font-size:13px;color:#5a3a4a;margin-top:4px;word-break:keep-all}
#giftbox .gb-note{font-size:13px;color:#8a6a7a;margin-bottom:10px;white-space:pre-line}
#giftbox .gb-ok{display:none;width:100%;padding:12px;border:0;border-radius:999px;background:#ff4fa0;color:#fff;font:700 17px Jua,sans-serif}
#giftbox.opened .gb-ok{display:block}
#giftbox .gb-burst{position:absolute;inset:-30px;pointer-events:none}
#giftbox .gb-burst i{position:absolute;left:50%;top:50%;width:14px;height:14px;border-radius:50%;background:var(--c);animation:gbFly .7s ease-out forwards}
#giftbox .gb-burst img{position:absolute;left:50%;top:50%;width:300px;margin:-150px 0 0 -150px;animation:gbConf .8s ease-out forwards}
@keyframes gbConf{from{transform:scale(.3);opacity:1}to{transform:scale(1.2);opacity:0}}
@keyframes gbShake{0%,100%{transform:rotate(0)}25%{transform:rotate(-8deg)}75%{transform:rotate(8deg)}}
@keyframes gbPop{60%{transform:scale(1.35)}100%{transform:scale(0);opacity:0}}
@keyframes gbIn{to{opacity:1;transform:scale(1)}}
@keyframes gbFly{to{transform:translate(var(--x),var(--y)) scale(1.3);opacity:0}}
@media (prefers-reduced-motion:reduce){#giftbox .gb-box{animation:none}#giftbox .gb-it{animation-duration:.01s}}`;

let styled = false;
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function showGiftBox({ title = '선물', items = [], button = '받기', note = '' } = {}) {
  if (!styled) {
    styled = true;
    document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CSS }));
  }
  document.getElementById('giftbox')?.remove();
  return new Promise((resolve) => {
    const el = document.createElement('div');
    el.id = 'giftbox';
    el.innerHTML = `<div class="gb-card">
      <div class="gb-title">${esc(title)}</div>
      <div class="gb-box" role="button" aria-label="선물 상자 열기"><img class="bx" src="/room2d/props/gift_pile.webp" alt="" draggable="false" /><div class="gb-burst"></div></div>
      <div class="gb-tap">상자를 눌러 열어 봐!</div>
      <div class="gb-items">${items.map((it, i) => `<div class="gb-it" style="animation-delay:${0.15 + i * 0.12}s">${it.img ? `<img src="${esc(it.img)}" alt="" data-alt="${esc(it.alt || '')}" />` : `<div class="em">${esc(it.alt || '')}</div>`}<span>${esc(it.name)}</span></div>`).join('')}</div>
      ${note ? `<div class="gb-note">${esc(note)}</div>` : ''}
      <button class="gb-ok">${esc(button)}</button>
    </div>`;
    document.body.appendChild(el);
    const box = el.querySelector('.gb-box');
    const bx = box.querySelector('img.bx');
    // 처음엔 방 소품 '선물 더미'를 바로 보여 주고, B1 닫힌 상자 그림이 있으면 불러진 뒤 바꿔 끼움 (없는 그림 = 빈 칸이 잠깐 보이던 것 고침)
    const cl = new Image();
    cl.onload = () => { if (!box.classList.contains('open')) bx.src = cl.src; };
    cl.src = '/icons/gift-box-closed.webp';
    el.querySelectorAll('.gb-it img').forEach((i) => (i.onerror = () => i.replaceWith(Object.assign(document.createElement('div'), { className: 'em', textContent: i.dataset.alt || '' })))); // 그림 없으면 글자
    let opened = false;
    const open = () => {
      if (opened) return;
      opened = true;
      const burst = el.querySelector('.gb-burst');
      // 반짝이: B4 fx-confetti 그림 (없으면 핫핑크·실버·블랙 점이 퍼짐)
      burst.innerHTML = ['#ff3d9a', '#cfd3dc', '#2b2230', '#ff8cc1', '#ff3d9a', '#cfd3dc', '#2b2230', '#ff8cc1'].map((c, i) => {
        const a = (i / 8) * Math.PI * 2;
        return `<i style="--c:${c};--x:${Math.round(Math.cos(a) * 110)}px;--y:${Math.round(Math.sin(a) * 110)}px"></i>`;
      }).join('') + '<img src="/icons/fx-confetti.webp" alt="" onerror="this.remove()" />';
      const op = new Image(); // B2 열린 상자 그림이 있으면 펑 하기 전에 바꿔 끼움
      op.onload = () => (bx.src = op.src);
      op.src = '/icons/gift-box-open.webp';
      box.classList.add('open');
      setTimeout(() => el.classList.add('opened'), 330);
    };
    box.onclick = open;
    setTimeout(open, 1600); // 안 눌러도 잠깐 뒤 열림 (멈춰 있지 않게)
    el.querySelector('.gb-ok').onclick = () => {
      el.remove();
      resolve();
    };
  });
}

// 튜토리얼 시작 선물 3개 안의 물건 그림 (room2d props) — tutorial.js GIFTS 순서와 같음
const P = (f) => `/room2d/props/${f}.webp`;
export const START_GIFT_ITEMS = [
  [{ name: '하트 책상', img: P('desk_pink') }, { name: '하트 의자', img: P('chair_heart') }, { name: '하트 협탁', img: P('nightstand') }, { name: '케이크 사이드 테이블', img: P('side_table_cake') }],
  [{ name: '하트 스탠드', img: P('lamp_heart') }, { name: '보보 인형', img: P('plush_bobo') }, { name: '쇼핑백', img: P('bag_shopping') }],
  [{ name: '보보 포스터', img: P('poster_bobo') }],
];
// 🎄 시작 방 크리스마스 소품 (45번 4-A-2 #3, ~2/28 시작한 사람 · 지급 = 1팀 서버) — 가진 것만 선물 ② 에 같이 보여 줌
export const XMAS_GIFT_ITEMS = [
  { code: 'PROP_XmasTree_Small_A', name: '탁상 크리스마스 트리', img: P('xmas_tree_small') },
  { code: 'PROP_Candle_Xmas_A', name: '크리스마스 캔들', img: P('candle_xmas') },
  { code: 'PROP_Snowglobe_A', name: '스노우볼', img: P('snowglobe') },
];
