// 💬 DM 방 꾸미기 (2팀 50번 — 제작자 12/22 "디엠방이 AI 티가 많이 난다")
// · 방 배경 4종: 기본 · 호피 · 지브라 · 레이스 — 무늬는 여기서 SVG로 직접 그림 (그림 생성 없음, 실제 브랜드 무늬 아님)
// · 말풍선: 검정 테두리 + 꼬리(첫 말풍선) + 살짝 밀린 그림자. 받은 말 = 흰색, 내 말 = 핫핑크
//   글 읽기가 먼저라 말풍선은 꽉 찬 색 (뒤 무늬가 비치지 않음) · 날짜·시각·이름도 바탕 칩 위에
// · 배경은 방마다 이 기기에만 저장 (localStorage). 서버 저장은 docs/supabase-schema-draft-dm-bg.sql 초안만
const KEY = 'garu-dm-bg-v1';
const svg = (w, h, body) => `url("data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>${body}</svg>`)}")`;

// 호피: 밝은 갈색 속 + 둘레에 짙은 반점 3~4개가 끊겨 붙은 무늬 (빽빽하게, 크기·각도 제각각)
const LEO = [[10, 12, 7, 0], [38, 8, 6, 40], [66, 16, 8, 100], [92, 6, 6, 160], [22, 38, 8, 200], [52, 42, 6, 260], [80, 40, 7, 310], [8, 66, 6, 30], [36, 70, 8, 80], [66, 68, 6, 140], [94, 72, 7, 190], [20, 94, 7, 240], [50, 96, 6, 290], [80, 98, 8, 350]];
const rosette = ([x, y, r, a]) => {
  const blobs = [0, 95, 190, 270].map((d, i) => {
    const t = ((a + d + i * 13) * Math.PI) / 180, bx = x + Math.cos(t) * r, by = y + Math.sin(t) * r * 0.85;
    return `<ellipse cx='${bx.toFixed(1)}' cy='${by.toFixed(1)}' rx='${(r * (0.42 + (i % 2) * 0.12)).toFixed(1)}' ry='${(r * 0.26).toFixed(1)}' transform='rotate(${(a + d + 90 + i * 13) % 360} ${bx.toFixed(1)} ${by.toFixed(1)})'/>`;
  });
  return `<ellipse cx='${x}' cy='${y}' rx='${r * 0.75}' ry='${r * 0.62}' fill='#c48443'/><g fill='#2a1a12'>${blobs.join('')}</g>`;
};
const leopard = svg(100, 100, `<rect width='100' height='100' fill='#e3bb86'/>${LEO.map(rosette).join('')}`);
// 지브라: 굵기가 들쭉날쭉한 물결 줄 + 갈라지는 줄 (큰 칸이라 반복이 덜 보이게) · 검정을 살짝 투명하게
const zebra = svg(180, 180, `<rect width='180' height='180' fill='#fbf7f9'/><g fill='#1d1418' opacity='.8'>
<path d='M0 6 C26 -2 48 18 84 10 C112 4 140 20 180 8 L180 16 C150 26 120 14 92 22 C60 30 30 12 0 18Z'/>
<path d='M0 40 C20 34 40 46 60 42 C78 38 90 30 112 34 L104 40 C88 40 76 52 56 54 C36 56 18 46 0 50Z'/>
<path d='M112 34 C134 38 156 46 180 40 L180 52 C160 58 138 48 116 50 C126 46 124 40 112 34Z'/>
<path d='M0 80 C30 70 56 92 92 82 C120 74 150 92 180 82 L180 86 C152 100 124 86 96 96 C62 108 30 86 0 96Z'/>
<path d='M40 112 C60 108 80 120 104 116 C130 112 150 104 180 112 L180 120 C152 116 132 128 106 128 C80 128 62 120 40 120 C24 120 12 126 0 124 L0 116 C14 116 26 112 40 112Z'/>
<path d='M0 150 C24 144 44 160 74 154 C100 148 118 138 140 146 C156 152 168 148 180 144 L180 158 C164 166 148 160 132 160 C110 160 98 172 72 170 C46 168 24 158 0 164Z'/>
<path d='M60 62 C70 64 80 68 92 66 C84 72 70 72 60 62Z'/><path d='M132 132 C142 134 150 138 160 136 C152 142 140 141 132 132Z'/><path d='M20 26 C28 28 34 30 42 29 C36 34 26 33 20 26Z'/></g>`);
// 레이스: 검정 바탕 + 흰 레이스 (꽃 고리 + 부채꼴 가장자리)
const lace = svg(96, 96, `<rect width='96' height='96' fill='#1d1418'/><g fill='none' stroke='#fff' stroke-opacity='.26' stroke-width='1.6'>
<circle cx='48' cy='48' r='14'/><circle cx='48' cy='48' r='5'/>${[0, 60, 120, 180, 240, 300].map((a) => `<ellipse cx='48' cy='31' rx='5' ry='9' transform='rotate(${a} 48 48)'/>`).join('')}
${[0, 24, 48, 72, 96].map((x) => `<path d='M${x - 12} 0 a12 12 0 0 0 24 0'/><path d='M${x - 12} 96 a12 12 0 0 1 24 0'/>`).join('')}
<circle cx='0' cy='48' r='8'/><circle cx='96' cy='48' r='8'/></g><g fill='#fff' fill-opacity='.22'>${[[12, 14], [84, 14], [12, 82], [84, 82]].map(([x, y]) => `<circle cx='${x}' cy='${y}' r='2'/>`).join('')}</g>`);

// ink = 바탕 위 작은 글(시각·이름·날짜) 색 · chip = 그 글 뒤 칩
export const DM_BGS = [
  { id: 'basic', name: '기본', css: '#f4eff1', ink: '#5a4450', chip: 'rgba(255,255,255,.85)' },
  { id: 'leopard', name: '호피', css: `${leopard} 0 0/100px 100px, #e3bb86`, ink: '#2a1a12', chip: 'rgba(255,248,240,.92)' },
  { id: 'zebra', name: '지브라', css: `${zebra} 0 0/180px 180px, #fbf7f9`, ink: '#1d1418', chip: 'rgba(255,255,255,.94)' },
  { id: 'lace', name: '레이스', css: `${lace} 0 0/96px 96px, #1d1418`, ink: '#fff', chip: 'rgba(29,20,24,.85)' },
];
const byId = (id) => DM_BGS.find((b) => b.id === id) || DM_BGS[0];

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}') || {};
  } catch {
    return {};
  }
}
export const dmBgOf = (threadId) => byId(load()[threadId]).id;
export function setDmBg(threadId, id) {
  const m = load();
  if (id === 'basic') delete m[threadId];
  else m[threadId] = id;
  try {
    localStorage.setItem(KEY, JSON.stringify(m));
  } catch {}
}
// 대화방(.dm-room)에 배경 입히기
export function applyDmBg(room, id) {
  if (!room) return;
  const b = byId(id);
  room.dataset.bg = b.id;
  room.style.setProperty('--dm-bg', b.css);
  room.style.setProperty('--dm-ink', b.ink);
  room.style.setProperty('--dm-chip', b.chip);
}

const CSS = `
.gp-screen.app-dm .dm-room[data-bg]{background:var(--dm-bg)}
.dm-room[data-bg] .dm-day,.dm-room[data-bg] .dm-sys,.dm-room[data-bg] .dm-more{display:table;margin-left:auto;margin-right:auto;background:var(--dm-chip);color:var(--dm-ink);opacity:1;font-weight:700;border-radius:999px;padding:3px 10px}
.dm-room[data-bg] .dm-time{color:var(--dm-ink);opacity:.85;font-weight:700;background:var(--dm-chip);border-radius:6px;padding:0 4px}
.dm-room[data-bg] .dm-nick{color:var(--dm-ink);font-weight:800;background:var(--dm-chip);border-radius:6px;padding:0 6px;margin-bottom:3px;display:inline-block}
.dm-room[data-bg] .dm-foot{color:var(--dm-ink);opacity:1;background:var(--dm-chip);border-radius:6px;padding:0 6px;display:inline-block}
.dm-room[data-bg] .dm-typing:not(:empty){color:var(--dm-ink);background:var(--dm-chip);border-radius:999px;padding:1px 10px;margin:0 10px 4px;align-self:flex-start;font-weight:700}
.dm-room[data-bg] .gp-empty{color:var(--dm-ink);background:var(--dm-chip);border-radius:14px;margin:20px 16px}
/* 말풍선: 꽉 찬 색 + 검정 테두리 + 밀린 그림자 · 첫 말풍선에 꼬리 */
.dm-room[data-bg] .dm-bub{position:relative;background:#fff;color:#1d1418;border:2px solid #1d1418;border-radius:16px;box-shadow:2px 2px 0 #1d1418;font-weight:600}
.dm-room[data-bg] .dm-msg.me .dm-bub{background:#ff2e93;color:#fff;border-color:#1d1418}
.dm-room[data-bg] .dm-msg.them.first .dm-bub{border-top-left-radius:5px}
.dm-room[data-bg] .dm-msg.me.first .dm-bub{border-top-right-radius:5px}
.dm-room[data-bg] .dm-msg.first .dm-bub::before{content:'';position:absolute;top:7px;width:9px;height:9px;background:inherit;transform:rotate(45deg)}
.dm-room[data-bg] .dm-msg.them.first .dm-bub::before{left:-6.5px;border-left:2px solid #1d1418;border-bottom:2px solid #1d1418}
.dm-room[data-bg] .dm-msg.me.first .dm-bub::before{right:-6.5px;border-right:2px solid #1d1418;border-top:2px solid #1d1418}
.dm-room[data-bg] .dm-bub.masked{box-shadow:none;border-style:dashed}
.dm-room[data-bg] .dm-bub.masked::before{display:none}
.dm-room[data-bg] .dm-card{border:2px solid #1d1418;box-shadow:2px 2px 0 #1d1418;background:#fff}
.dm-room[data-bg] .dm-rx span{border:1.5px solid #1d1418;background:#fff}
.dm-room[data-bg] .dm-rx span.mine{background:#ffd3e8}
.dm-room[data-bg] .dm-official-intro{background:var(--dm-chip);border-radius:16px;padding:10px}
.dm-room[data-bg] .dm-official-intro .dm-bub{background:#fff}
.dm-room[data-bg] .dm-compose{background:#fff;border-top:2px solid #1d1418}
.dm-ic{width:16px;height:16px;vertical-align:-3px;margin-right:3px}
/* 배경 고르기 */
.dm-bg-pick{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;padding:4px 12px 12px}
.dm-bg-pick button{border:none;background:none;padding:0;cursor:pointer;font:inherit;color:inherit;display:grid;gap:5px;justify-items:center;font-size:12px;font-weight:800}
.dm-bg-pick i{display:block;width:100%;aspect-ratio:3/4;border-radius:12px;border:2px solid #1d1418;box-shadow:2px 2px 0 #1d1418;position:relative;overflow:hidden}
.dm-bg-pick i::before,.dm-bg-pick i::after{content:'';position:absolute;height:9px;border-radius:5px;border:1.5px solid #1d1418}
.dm-bg-pick i::before{left:6px;top:18%;width:48%;background:#fff}
.dm-bg-pick i::after{right:6px;top:42%;width:40%;background:#ff2e93}
.dm-bg-pick button.on i{outline:3px solid #ff2e93;outline-offset:2px}
.dm-bg-pick button.on{color:#ff2e93}
`;
export function initDmSkin() {
  if (document.getElementById('dm-skin-css')) return;
  document.head.appendChild(Object.assign(document.createElement('style'), { id: 'dm-skin-css', textContent: CSS }));
}

// 배경 고르기 시트 (갸루 폰 시트 모양 그대로)
export function pickDmBg(host, threadId, onPick) {
  initDmSkin();
  const cur = dmBgOf(threadId);
  const el = document.createElement('div');
  el.className = 'gp-sheet-bg';
  el.innerHTML = `<div class="gp-sheet" role="dialog"><div class="gp-sheet-title">대화방 배경</div>
    <div class="dm-bg-pick">${DM_BGS.map((b) => `<button data-bg="${b.id}" class="${b.id === cur ? 'on' : ''}"><i style="background:${b.css.replace(/"/g, '&quot;')}"></i>${b.name}</button>`).join('')}</div>
    <div class="gp-note" style="margin:0 14px 8px">이 기기에서만 바뀌어요 · 상대 화면은 그대로예요</div>
    <button class="gp-sheet-item cancel" data-a="x">닫기</button></div>`;
  el.onclick = (e) => {
    if (e.target === el || e.target.closest('[data-a=x]')) return el.remove();
    const b = e.target.closest('[data-bg]')?.dataset.bg;
    if (!b) return;
    setDmBg(threadId, b);
    el.querySelectorAll('[data-bg]').forEach((x) => x.classList.toggle('on', x.dataset.bg === b));
    onPick?.(b);
  };
  host.appendChild(el);
}
