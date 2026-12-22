// 💬 DM 방 꾸미기 (2팀 50번 — 제작자 12/22 "디엠방이 AI 티가 많이 난다")
// · 방 배경 4종: 기본 · 호피 · 지브라 · 레이스 — 무늬는 여기서 SVG로 직접 그림 (그림 생성 없음, 실제 브랜드 무늬 아님)
// · 말풍선: 검정 테두리 + 꼬리(첫 말풍선) + 살짝 밀린 그림자. 받은 말 = 흰색, 내 말 = 핫핑크
//   글 읽기가 먼저라 말풍선은 꽉 찬 색 (뒤 무늬가 비치지 않음) · 날짜·시각·이름도 바탕 칩 위에
// · 배경은 방마다 이 기기에만 저장 (localStorage) — 서버 저장은 하지 않음 (관리자팀 12/22 결정)
const KEY = 'garu-dm-bg-v1';
const svg = (w, h, body) => `url("data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>${body}</svg>`)}")`;

// 무늬는 모두 '이어 붙여도 이음매가 안 보이게' 그림: 타일 가장자리에 걸친 도형은 반대쪽에도 똑같이 그림 (wrap)
// 같은 무늬가 매번 같도록 고정 씨앗 난수 (관리자팀 12/22 다시 그리기: 지브라 끊김 · 호피 반복 · 레이스 도형 느낌)
const rng = (seed) => () => ((seed = (seed + 0x6d2b79f5) | 0), (((seed ^ (seed >>> 15)) * (1 | seed)) >>> 0) / 4294967296);
const f1 = (n) => +n.toFixed(1);
const poly = (pts) => 'M' + pts.map(([x, y]) => f1(x) + ' ' + f1(y)).join('L') + 'Z';
// 도형을 타일 안에 보이는 자리마다(원래 자리 + 걸친 반대쪽) 그림
const wrapped = (W, H, g, x0, x1, y0, y1) => {
  let s = '';
  for (const dx of [-W, 0, W])
    for (const dy of [-H, 0, H]) if (x1 + dx > 0 && x0 + dx < W && y1 + dy > 0 && y0 + dy < H) s += dx || dy ? `<g transform='translate(${dx} ${dy})'>${g}</g>` : g;
  return s;
};
const TAU = Math.PI * 2;

// 지브라 (360px): 가로로 흐르는 줄 10개. 중심선·굵기는 타일 폭의 정수배 주기 → 왼쪽 끝과 오른쪽 끝의 높이·굵기가 똑같음
// 굵기가 0 까지 내려가는 곳에서 줄이 뾰족하게 끊기고, 군데군데 줄에서 갈라져 나와 뾰족하게 끝나는 가지
function zebraSvg() {
  const W = 360, H = 360, N = 10, gap = H / N, r = rng(7), out = [];
  for (let i = 0; i < N; i++) {
    const base = i * gap + r() * 6, k1 = 1 + Math.floor(r() * 2), k2 = 2 + Math.floor(r() * 2), a1 = 6 + r() * 8, a2 = 2 + r() * 4, p1 = r() * TAU, p2 = r() * TAU;
    const kt = 1 + Math.floor(r() * 3), pt = r() * TAU, tmax = 15 + r() * 8, cut = 0.45 + r() * 0.7; // cut 이 작으면 자주 끊김
    const cy = (x) => base + a1 * Math.sin((TAU * k1 * x) / W + p1) + a2 * Math.sin((TAU * k2 * x) / W + p2);
    const th = (x) => {
      const v = (Math.sin((TAU * kt * x) / W + pt) + cut) / (1 + cut);
      return v <= 0 ? 0 : tmax * Math.pow(v, 0.7);
    };
    let seg = [];
    const flush = () => {
      if (seg.length > 2) {
        const top = seg.map((x) => [x, cy(x) - th(x) / 2]), bot = seg.map((x) => [x, cy(x) + th(x) / 2]).reverse(), ys = seg.map(cy);
        out.push(wrapped(W, H, `<path d='${poly([...top, ...bot])}'/>`, seg[0], seg[seg.length - 1], Math.min(...ys) - 20, Math.max(...ys) + 20));
      }
      seg = [];
    };
    for (let x = 0; x <= W; x += 4) {
      if (th(x) > 0.3) seg.push(x);
      else {
        if (seg.length) seg.push(x);
        flush();
        seg.push(x);
      }
    }
    flush();
    for (let b = 0, nb = 1 + Math.floor(r() * 2); b < nb; b++) {
      const xs = r() * W, len = 60 + r() * 70, dir = r() < 0.5 ? 1 : -1, bw = 9 + r() * 5, p = [], q = [];
      for (let u = 0; u <= 1.0001; u += 0.05) {
        const x = xs + u * len, off = dir * gap * 0.5 * Math.pow(u, 1.4), w = bw * Math.sin(Math.PI * Math.min(1, u * 1.1)) * (1 - u * 0.3), y = cy(x) + off;
        p.push([x, y - w / 2]);
        q.push([x, y + w / 2]);
      }
      out.push(wrapped(W, H, `<path d='${poly([...p, ...q.reverse()])}'/>`, xs, xs + len, base - gap - 20, base + gap * 1.5 + 20));
    }
  }
  return svg(W, H, `<rect width='${W}' height='${H}' fill='#f7f3f4'/><g fill='#5a4f55'>${out.join('')}</g>`);
}
const zebra = zebraSvg();

// 호피 (360px): 큰 꽃점(로제트) · 중간 꽃점 · 작은 점을 섞어 제각각 흩뿌림. 겹치지 않게 띄우고(타일 둘레를 감아서 셈), 가장자리에 걸친 점은 반대쪽에도
function leopardSvg() {
  const W = 360, H = 360, r = rng(23), spots = [];
  for (const [want, rmin, rmax] of [[20, 16, 25], [30, 9, 13], [40, 3.5, 7]]) {
    let got = 0;
    for (let t = 0; t < want * 40 && got < want; t++) {
      const s = { x: r() * W, y: r() * H, rad: rmin + r() * (rmax - rmin), big: rmin >= 9, a: r() * TAU };
      const ok = spots.every((o) => {
        const dx = Math.min(Math.abs(o.x - s.x), W - Math.abs(o.x - s.x)), dy = Math.min(Math.abs(o.y - s.y), H - Math.abs(o.y - s.y));
        return Math.hypot(dx, dy) > (o.rad + s.rad) * 1.2 + 4;
      });
      if (ok) spots.push(s), got++;
    }
  }
  const draw = (s) => {
    let g = '';
    if (s.big) {
      const n = 3 + Math.floor(r() * 3), wob = r() * TAU, blob = [];
      for (let a = 0; a < TAU; a += TAU / 14) blob.push([s.x + Math.cos(a) * s.rad * 0.72 * (1 + 0.14 * Math.sin(3 * a + wob)), s.y + Math.sin(a) * s.rad * 0.6 * (1 + 0.14 * Math.cos(2 * a + wob))]);
      g += `<path d='${poly(blob)}' fill='#c08446' fill-opacity='.6'/>`;
      let a0 = s.a;
      for (let i = 0; i < n; i++) {
        const span = (TAU / n) * (0.5 + r() * 0.35), pts = [];
        for (let a = a0; a <= a0 + span; a += 0.1) {
          const rr = s.rad * (1 + 0.1 * Math.sin(3 * a + wob) + 0.05 * Math.sin(5 * a + wob * 2)); // 4배 주기는 네모져 보여서 3·5
          pts.push(f1(s.x + Math.cos(a) * rr) + ' ' + f1(s.y + Math.sin(a) * rr * 0.86));
        }
        g += `<path d='M${pts.join('L')}' fill='none' stroke='#4a3020' stroke-opacity='.66' stroke-linecap='round' stroke-width='${f1(s.rad * (0.26 + r() * 0.16))}'/>`;
        a0 += TAU / n;
      }
    } else if (r() < 0.6) {
      g += `<ellipse cx='${f1(s.x)}' cy='${f1(s.y)}' rx='${f1(s.rad)}' ry='${f1(s.rad * (0.6 + r() * 0.3))}' transform='rotate(${Math.round((s.a * 180) / Math.PI)} ${f1(s.x)} ${f1(s.y)})' fill='#4a3020' fill-opacity='.66'/>`;
    } else {
      const pts = [];
      for (let u = 0; u <= 1.0001; u += 0.2) pts.push(f1(s.x + Math.cos(s.a + u * 3.6) * s.rad) + ' ' + f1(s.y + Math.sin(s.a + u * 3.6) * s.rad));
      g += `<path d='M${pts.join('L')}' fill='none' stroke='#4a3020' stroke-opacity='.66' stroke-linecap='round' stroke-width='${f1(s.rad * 0.7)}'/>`;
    }
    return g;
  };
  const body = spots.map((s) => {
    const m = s.rad * 1.5;
    return wrapped(W, H, draw(s), s.x - m, s.x + m, s.y - m, s.y + m);
  });
  return svg(W, H, `<rect width='${W}' height='${H}' fill='#e4bd8b'/>${body.join('')}`);
}
const leopard = leopardSvg();

// 레이스: 아주 옅은 망사 그물(화면 전체) + 위·아래에만 물결 레이스 단 (아래 단은 입력 줄(53px) 바로 위) (부채꼴 가장자리 · 구멍 장식 · 작은 꽃) — 가운데는 비움
const LW = 96, LH = 86;
const scal = (y, d) => [0, 1].map((i) => `Q${i * 48 + 24} ${y + d} ${i * 48 + 48} ${y}`).join(' ');
const onScal = (i, u, y, d) => [i * 48 + u * 48, y + d * 2 * u * (1 - u)]; // 2차 곡선 위의 점 (근사)
function laceBand(flip) {
  const flower = (x) =>
    `<g transform='translate(${x} 31)'>${[0, 72, 144, 216, 288].map((a) => `<ellipse cx='0' cy='-6' rx='3.4' ry='6' transform='rotate(${a})'/>`).join('')}<circle r='2'/></g>` +
    `<path d='M${x - 21} 33q6 -8 12 -2M${x + 21} 33q-6 -8 -12 -2' stroke-opacity='.2'/>`;
  const holes = [0, 1].map((i) => [0.2, 0.4, 0.6, 0.8].map((u) => { const [x, y] = onScal(i, u, 50, 28); return `<circle cx='${f1(x)}' cy='${f1(y - 8)}' r='2.2'/>`; }).join('')).join('');
  const picots = [0, 1].map((i) => [0.1, 0.3, 0.5, 0.7, 0.9].map((u) => { const [x, y] = onScal(i, u, 50, 28); return `<circle cx='${f1(x)}' cy='${f1(y + 3)}' r='1.5'/>`; }).join('')).join('');
  const eyelets = Array.from({ length: 12 }, (_, i) => `<circle cx='${i * 8 + 4}' cy='12' r='1.3'/>`).join('');
  return svg(LW, LH, `<g${flip ? ` transform='translate(0 ${LH}) scale(1 -1)'` : ''}>
<path d='M0 0H${LW}V50 ${scal(50, 28)}V0Z' fill='#fff' fill-opacity='.06'/>
<g fill='none' stroke='#fff' stroke-opacity='.3' stroke-width='1.3'><path d='M0 50 ${scal(50, 28)}'/><path d='M0 44 ${scal(44, 22)}' stroke-opacity='.16'/><path d='M0 8H${LW}M0 16H${LW}' stroke-opacity='.16'/>${flower(24)}${flower(72)}${holes}</g>
<g fill='#fff' fill-opacity='.3'>${picots}${eyelets}</g></g>`);
}
const laceMesh = svg(12, 12, `<path d='M0 6L6 0L12 6L6 12Z' fill='none' stroke='#fff' stroke-opacity='.06' stroke-width='1'/>`);
const LS = 1.35; // 단을 조금 크게
const lace = `${laceBand(false)} left top/${LW * LS}px ${LH * LS}px repeat-x, ${laceBand(true)} left bottom 54px/${LW * LS}px ${LH * LS}px repeat-x, ${laceMesh} 0 0/12px 12px, #1d1418`;

// 기본: 아주 옅은 핑크 톤 바탕에 작은 하트와 점 (엇갈려 놓음)
const heart = (x, y, s) =>
  `<path d='M${x} ${f1(y + s * 0.9)}C${f1(x - s * 1.6)} ${f1(y - s * 0.1)} ${f1(x - s * 0.7)} ${f1(y - s * 1.3)} ${x} ${f1(y - s * 0.45)}C${f1(x + s * 0.7)} ${f1(y - s * 1.3)} ${f1(x + s * 1.6)} ${f1(y - s * 0.1)} ${x} ${f1(y + s * 0.9)}Z'/>`;
const basic = svg(56, 56, `<rect width='56' height='56' fill='#f8f1f4'/><g fill='#efd9e2'>${heart(14, 14, 3.4)}${heart(42, 42, 3.4)}</g><g fill='#f2e2e9'><circle cx='42' cy='14' r='1.6'/><circle cx='14' cy='42' r='1.6'/></g>`);

// ink = 바탕 위 작은 글(시각·이름·날짜) 색 · chip = 그 글 뒤 칩
export const DM_BGS = [
  { id: 'basic', name: '기본', css: `${basic} 0 0/56px 56px, #f8f1f4`, ink: '#5a4450', chip: 'rgba(255,255,255,.85)' },
  { id: 'leopard', name: '호피', css: `${leopard} 0 0/360px 360px, #e4bd8b`, ink: '#2a1a12', chip: 'rgba(255,248,240,.92)' },
  { id: 'zebra', name: '지브라', css: `${zebra} 0 0/360px 360px, #f7f3f4`, ink: '#1d1418', chip: 'rgba(255,255,255,.94)' },
  { id: 'lace', name: '레이스', css: lace, ink: '#fff', chip: 'rgba(29,20,24,.85)' },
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
.dm-card img.dm-ic{display:inline-block;width:16px;height:16px;background:none;cursor:inherit;object-fit:contain} /* 방 사진 카드 안 작은 아이콘 (.dm-card img 100% 덮어씀) */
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
