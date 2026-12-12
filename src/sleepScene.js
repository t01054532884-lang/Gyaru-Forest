// 💤 캠프 텐트 안 취침 화면 (그림 C-4 camp-tent-inside + C-5 wear-pajama-set, 12/13)
// 텐트에서 '잘래' → 텐트 안 그림 위에 잠옷 입은 내 캐릭터 + 쿨쿨 → 몇 초 뒤(또는 누르면) 원래 페이드로 아침
// 잠옷은 상점 옷이 아니라 이 화면에서만 입는 그림 (흰~회색 원단 → 분홍 곱하기). 몸 틀 1024×1536 과 같은 자리
import { renderDoll, layersOf, BIG } from './paperdoll.js';

const CSS = `
#sleep-scene{position:fixed;inset:0;z-index:40;background:#2e2b58 url(/camp/tent-inside.webp) center/cover no-repeat;opacity:0;transition:opacity .6s ease;display:flex;align-items:flex-end;justify-content:center}
#sleep-scene.on{opacity:1}
#sleep-scene canvas{height:min(62vh,560px);width:auto;margin-bottom:calc(6vh + env(safe-area-inset-bottom,0px));filter:drop-shadow(0 8px 14px rgba(60,20,45,.35))}
#sleep-scene .zz{position:absolute;left:50%;top:18%;transform:translateX(-50%);font-family:'Jua',sans-serif;font-size:clamp(26px,7vw,40px);color:#fff;text-shadow:0 0 12px #ff9ec4,0 3px 0 rgba(90,40,70,.4);white-space:nowrap;animation:ss-z 1.6s ease-in-out infinite}
#sleep-scene .hint{position:absolute;bottom:calc(14px + env(safe-area-inset-bottom,0px));left:0;right:0;text-align:center;font-family:'Jua',sans-serif;font-size:13px;color:#fff;opacity:.8}
@keyframes ss-z{50%{transform:translateX(-50%) translateY(-8px)}}
`;
const PAJAMA = '/doll/wear-pajama-set.webp', PAJAMA_COLOR = '#ffc9e0';
let pj = null;
const pajamaImg = () => (pj ||= new Promise((res) => {
  const im = new Image();
  im.onload = () => res(im);
  im.onerror = () => res(null);
  im.src = PAJAMA;
}));

// 잠옷 입은 인형: 몸(옷 없이) → 잠옷(분홍 곱하기) → 앞머리를 위에 (머리카락이 잠옷 위로 내려오게)
async function pajamaDoll(outfit) {
  // 기본 몸의 흰 티 밑단·회색 쇼츠가 잠옷 옆으로 삐져나오지 않게: 몸 지우개가 가장 넓은 상의·하의를 '입은 척'(지우개만 쓰고 옷 레이어는 안 그림)
  const o = { ...outfit, top: { id: 'corset_top' }, bottom: { id: 'fur_mini' }, dress: null, shoes: null, legs: null, acc: null, neck: null, hand: null };
  const names = layersOf(o).map((l) => l.name).filter((n) => n !== 'top' && n !== 'bottom' && n !== 'topSkin');
  const c = document.createElement('canvas');
  c.width = BIG.w;
  c.height = BIG.h;
  await renderDoll(c, o, { size: 'big', expr: 'smile', only: names.filter((n) => n !== 'hairFront') });
  const im = await pajamaImg();
  if (im) {
    const t = document.createElement('canvas');
    t.width = BIG.w;
    t.height = BIG.h;
    const g = t.getContext('2d');
    g.drawImage(im, 0, 0, BIG.w, BIG.h);
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = PAJAMA_COLOR;
    g.fillRect(0, 0, BIG.w, BIG.h);
    g.globalCompositeOperation = 'destination-in'; // 원단 모양만 남김
    g.drawImage(im, 0, 0, BIG.w, BIG.h);
    c.getContext('2d').drawImage(t, 0, 0);
  }
  if (names.includes('hairFront')) {
    const h = document.createElement('canvas');
    h.width = BIG.w;
    h.height = BIG.h;
    await renderDoll(h, o, { size: 'big', expr: 'smile', only: ['hairFront'] });
    c.getContext('2d').drawImage(h, 0, 0);
  }
  return c;
}

// → Promise (화면이 끝나면 resolve). 그림을 못 불러와도 바로 끝나서 잠은 그대로 잠
export async function showSleepScene(outfit, ms = 2600) {
  if (!document.getElementById('sleep-scene-css')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'sleep-scene-css', textContent: CSS }));
  const el = document.createElement('div');
  el.id = 'sleep-scene';
  el.innerHTML = '<div class="zz">쿨쿨… Zz 💤</div><div class="hint">눌러서 아침으로</div>';
  document.body.appendChild(el);
  try {
    el.insertBefore(await pajamaDoll(outfit), el.firstChild);
  } catch (e) {
    console.warn('sleep scene doll', e);
  }
  requestAnimationFrame(() => el.classList.add('on'));
  await new Promise((res) => {
    const end = () => {
      clearTimeout(t);
      res();
    };
    const t = setTimeout(end, ms);
    el.onclick = end;
  });
  // 원래 잠 페이드(#fade, 남색)가 아래에서 어두워지는 동안 이 화면을 서서히 지움
  setTimeout(() => el.classList.remove('on'), 350);
  setTimeout(() => el.remove(), 1100);
}

// 🛏️ 내 방(홈피) 침대에서 자기 (제작자 12/13 "내 방에서 '자기'를 누르면 홈피에서 자고 일어난 것처럼")
// 방 화면은 그대로 두고 (캐릭터는 이미 침대에 누워 있음) 위에 밤 하늘색을 천천히 덮고 Zz → 몇 초 뒤(또는 누르면) 아침
const ROOM_CSS = `
#room-sleep{position:fixed;inset:0;z-index:40;background:radial-gradient(ellipse at 50% 45%,rgba(40,30,90,.55),rgba(14,10,40,.92));opacity:0;transition:opacity 1s ease}
#room-sleep.on{opacity:1}
#room-sleep .zz{position:absolute;left:50%;top:36%;font-family:'Jua',sans-serif;color:#fff;text-shadow:0 0 12px #9fb4ff;white-space:nowrap;animation:rs-z 2.4s ease-in infinite;opacity:0}
#room-sleep .zz.b{animation-delay:.8s;font-size:1.25em}#room-sleep .zz.c{animation-delay:1.6s;font-size:1.5em}
#room-sleep .moon{position:absolute;right:12%;top:12%;font-size:clamp(40px,10vw,64px);filter:drop-shadow(0 0 16px #fff6c0)}
#room-sleep .hint{position:absolute;bottom:calc(14px + env(safe-area-inset-bottom,0px));left:0;right:0;text-align:center;font-family:'Jua',sans-serif;font-size:13px;color:#fff;opacity:.8}
@keyframes rs-z{0%{transform:translate(0,0);opacity:0}20%{opacity:1}100%{transform:translate(40px,-90px);opacity:0}}
`;
export function showRoomSleep(ms = 2600) {
  return new Promise((done) => {
    if (!document.getElementById('room-sleep-css')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'room-sleep-css', textContent: ROOM_CSS }));
    const el = document.createElement('div');
    el.id = 'room-sleep';
    el.innerHTML = `<div class="moon">🌙</div><div class="zz" style="font-size:clamp(22px,6vw,34px)">Z</div><div class="zz b" style="font-size:clamp(22px,6vw,34px)">z</div><div class="zz c" style="font-size:clamp(22px,6vw,34px)">z</div><div class="hint">쿨쿨… (누르면 아침으로)</div>`;
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('on'));
    let t = 0;
    const end = () => {
      if (t < 0) return;
      clearTimeout(t);
      t = -1;
      done();
      setTimeout(() => el.remove(), 700); // 아침 페이드가 덮은 뒤 치움
    };
    el.onclick = end;
    t = setTimeout(end, ms);
  });
}
