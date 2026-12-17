// 🎁 선물 상자 여는 연출 (기획 45 4-A-2 #1 — 튜토리얼 ① 선물 3개 · ④ 졸업 선물 같이 씀) · 2팀
// 흔들 → 뚜껑 펑 → 받은 물건 그림 카드 → [받기]
// showGiftBox({ title, items: [{ name, img? , emoji? }], button?, note? }) → Promise (받기 누르면 끝)
const CSS = `
#giftbox{position:fixed;inset:0;z-index:99980;display:flex;align-items:center;justify-content:center;background:rgba(60,20,50,.55);backdrop-filter:blur(3px);font-family:Jua,sans-serif}
#giftbox .gb-card{width:min(92vw,380px);padding:18px 16px 16px;border-radius:26px;background:#fff8fb;border:3px solid #ff8cc1;box-shadow:0 10px 30px rgba(0,0,0,.25);text-align:center}
#giftbox .gb-title{color:#e0287a;font-size:20px;margin-bottom:6px}
#giftbox .gb-box{position:relative;width:120px;height:120px;margin:10px auto 4px;font-size:92px;line-height:120px;cursor:pointer;animation:gbShake .5s ease-in-out infinite}
#giftbox .gb-box.open{animation:gbPop .35s ease-out forwards}
#giftbox .gb-tap{color:#8a6a7a;font-size:14px}
#giftbox .gb-items{display:none;flex-wrap:wrap;gap:8px;justify-content:center;margin:6px 0 10px}
#giftbox.opened .gb-items{display:flex}
#giftbox.opened .gb-box,#giftbox.opened .gb-tap{display:none}
#giftbox .gb-it{width:96px;padding:8px 4px 6px;border-radius:16px;background:#fff;border:2px solid #ffc2dd;opacity:0;transform:scale(.4);animation:gbIn .4s ease-out forwards}
#giftbox .gb-it img{width:70px;height:70px;object-fit:contain;display:block;margin:0 auto}
#giftbox .gb-it .em{font-size:48px;line-height:70px;height:70px}
#giftbox .gb-it span{display:block;font-size:13px;color:#5a3a4a;margin-top:4px;word-break:keep-all}
#giftbox .gb-note{font-size:13px;color:#8a6a7a;margin-bottom:10px;white-space:pre-line}
#giftbox .gb-ok{display:none;width:100%;padding:12px;border:0;border-radius:999px;background:#ff4fa0;color:#fff;font:700 17px Jua,sans-serif}
#giftbox.opened .gb-ok{display:block}
#giftbox .gb-burst{position:absolute;inset:-30px;pointer-events:none;font-size:26px}
#giftbox .gb-burst i{position:absolute;left:50%;top:50%;font-style:normal;animation:gbFly .7s ease-out forwards}
@keyframes gbShake{0%,100%{transform:rotate(0)}25%{transform:rotate(-8deg)}75%{transform:rotate(8deg)}}
@keyframes gbPop{60%{transform:scale(1.35)}100%{transform:scale(0);opacity:0}}
@keyframes gbIn{to{opacity:1;transform:scale(1)}}
@keyframes gbFly{to{transform:translate(var(--x),var(--y)) scale(1.3);opacity:0}}
@media (prefers-reduced-motion:reduce){#giftbox .gb-box{animation:none}#giftbox .gb-it{animation-duration:.01s}}`;

let styled = false;
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function showGiftBox({ title = '🎁 선물', items = [], button = '🎁 받기', note = '' } = {}) {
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
      <div class="gb-box" role="button" aria-label="선물 상자 열기">🎁<div class="gb-burst"></div></div>
      <div class="gb-tap">상자를 눌러 열어 봐! 💗</div>
      <div class="gb-items">${items.map((it, i) => `<div class="gb-it" style="animation-delay:${0.15 + i * 0.12}s">${it.img ? `<img src="${esc(it.img)}" alt="" />` : `<div class="em">${esc(it.emoji || '🎀')}</div>`}<span>${esc(it.name)}</span></div>`).join('')}</div>
      ${note ? `<div class="gb-note">${esc(note)}</div>` : ''}
      <button class="gb-ok">${esc(button)}</button>
    </div>`;
    document.body.appendChild(el);
    const box = el.querySelector('.gb-box');
    let opened = false;
    const open = () => {
      if (opened) return;
      opened = true;
      const burst = el.querySelector('.gb-burst');
      burst.innerHTML = ['✨', '💖', '🎀', '⭐', '✨', '💗', '🌸', '✨'].map((s, i) => {
        const a = (i / 8) * Math.PI * 2;
        return `<i style="--x:${Math.round(Math.cos(a) * 110)}px;--y:${Math.round(Math.sin(a) * 110)}px">${s}</i>`;
      }).join('');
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
