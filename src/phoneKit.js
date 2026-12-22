// 📱 갸루 폰 공용 도구 (phone.js · dm.js · groups.js 가 같이 씀)
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// 사용자가 쓴 글 (모임 이름·메시지·미리보기·스토리 글) — data-raw 를 달아 emojiArt(1팀)가 이모지를 그림으로 안 바꿈 (제작자 12/23)
export const raw = (s) => `<span data-raw>${esc(s)}</span>`;

// 짧은 시각: 방금 · 5분 · 오후 3:12 · 어제 · 12/3
export function shortTime(at) {
  const t = typeof at === 'number' ? at : Date.parse(at);
  if (!t) return '';
  const d = Date.now() - t;
  if (d < 60e3) return '방금';
  if (d < 3600e3) return `${Math.floor(d / 60e3)}분`;
  const a = new Date(t), n = new Date();
  if (a.toDateString() === n.toDateString()) return clock(t);
  const y = new Date(n);
  y.setDate(n.getDate() - 1);
  if (a.toDateString() === y.toDateString()) return '어제';
  return `${a.getMonth() + 1}/${a.getDate()}`;
}
export function clock(at) {
  const a = new Date(typeof at === 'number' ? at : Date.parse(at));
  const h = a.getHours();
  return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(a.getMinutes()).padStart(2, '0')}`;
}
export function dayLabel(at) {
  const a = new Date(typeof at === 'number' ? at : Date.parse(at));
  return `${a.getFullYear()}년 ${a.getMonth() + 1}월 ${a.getDate()}일 ${'일월화수목금토'[a.getDay()]}요일`;
}

// 폰 화면 안에 띄우는 아래 시트 (꾹 눌렀을 때 메뉴). items: [{label, fn, cls}] 또는 {html, bind}
export function sheet(host, { title = '', top = '', items = [] }) {
  const el = document.createElement('div');
  el.className = 'gp-sheet-bg';
  el.innerHTML = `<div class="gp-sheet" role="dialog">${title ? `<div class="gp-sheet-title">${esc(title)}</div>` : ''}${top}
    ${items.map((it, i) => `<button class="gp-sheet-item ${it.cls || ''}" data-i="${i}">${esc(it.label)}</button>`).join('')}
    <button class="gp-sheet-item cancel" data-i="x">닫기</button></div>`;
  const close = () => el.remove();
  el.onclick = (e) => {
    if (e.target === el) return close();
    const b = e.target.closest('[data-i]');
    if (!b) return;
    close();
    if (b.dataset.i !== 'x') items[+b.dataset.i].fn();
  };
  host.appendChild(el);
  return { el, close };
}

// 폰 안 확인 창. buttons: [[값, 글, cls]] → Promise<값|null>
export function ask(host, { title, body = '', buttons = [['ok', '확인', 'main']] }) {
  return new Promise((ok) => {
    const el = document.createElement('div');
    el.className = 'gp-sheet-bg center';
    el.innerHTML = `<div class="gp-ask" role="dialog"><b>${esc(title)}</b>${body ? `<div class="gp-ask-body">${body}</div>` : ''}
      <div class="gp-ask-btns">${buttons.map(([v, t, c]) => `<button class="${c || ''}" data-v="${esc(v)}">${esc(t)}</button>`).join('')}</div></div>`;
    el.onclick = (e) => {
      if (e.target === el) {
        el.remove();
        return ok(null);
      }
      const b = e.target.closest('[data-v]');
      if (!b) return;
      el.remove();
      ok(b.dataset.v);
    };
    host.appendChild(el);
  });
}

// 꾹 누르기 (폰) + 오른쪽 클릭 (PC). fn(target, event)
export function onLongPress(root, selector, fn, ms = 450) {
  let timer = null, start = null, fired = false;
  root.addEventListener('pointerdown', (e) => {
    const t = e.target.closest(selector);
    if (!t || e.button > 0) return;
    fired = false;
    start = [e.clientX, e.clientY];
    timer = setTimeout(() => {
      fired = true;
      navigator.vibrate?.(15);
      fn(t, e);
    }, ms);
  });
  const cancel = () => clearTimeout(timer);
  root.addEventListener('pointerup', cancel);
  root.addEventListener('pointercancel', cancel);
  root.addEventListener('pointermove', (e) => {
    if (start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 10) cancel();
  });
  root.addEventListener('contextmenu', (e) => {
    const t = e.target.closest(selector);
    if (!t) return;
    e.preventDefault();
    if (!fired) fn(t, e);
  });
  // 꾹 누른 뒤 손 뗄 때 click 이 또 오지 않게
  root.addEventListener('click', (e) => {
    if (fired) {
      e.stopPropagation();
      e.preventDefault();
      fired = false;
    }
  }, true);
}

// 빈 상태 카드: 그림 + 한 줄 + 설명 + 다음 할 일 버튼 (친구·모임·DM·알림 0개일 때) — 버튼은 data-a 로 각 앱이 처리
//   img: /icons/ui-*.webp 같은 그림 주소 · btns: [{ a, label, main }]
export function emptyCard({ img, title, sub = '', btns = [], sm = false }) {
  return `<div class="gp-empty card${sm ? ' sm' : ''}">${img ? `<img class="ge-ic" src="${esc(img)}" alt="" draggable="false">` : ''}<b>${title}</b>${sub ? `<small>${sub}</small>` : ''}${btns.length ? `<div class="ge-btns">${btns.map((b) => `<button class="gp-wide${b.main ? ' main' : ''}" data-a="${esc(b.a)}">${b.label}</button>`).join('')}</div>` : ''}</div>`;
}

// 머리줄 앞 이모지 → 그림 (제작자 12/18: 폰 안 화면도 새 폰 그림 스타일 · 이모지 대신 그림)
const HEAD_ART = { '💬': 'ui-dm', '👭': 'ui-friends', '🔔': 'ui-noti', '🎀': 'ui-official', '🖼️': 'ui-photo', '📸': 'ui-photo', '📷': 'ui-story', '📔': 'ui-haru', '⚙️': 'ui-settings', '✏️': 'ui-dm', '💌': 'ui-dm' };
function headArt(title) {
  const m = /^(\S+)\s/.exec(title);
  const art = m && HEAD_ART[m[1]];
  return art ? `<img class="gp-head-ic" src="/icons/${art}.webp" alt="" draggable="false">${title.slice(m[0].length)}` : title;
}

// 앱 화면 머리 (← 제목 오른쪽버튼)
export function head(title, { back = true, right = '' } = {}) {
  title = headArt(title);
  return `<div class="gp-head">${back ? '<button class="gp-back" data-nav="back" aria-label="뒤로">‹</button>' : '<span class="gp-back-sp"></span>'}<b class="gp-title">${title}</b><span class="gp-head-r">${right}</span></div>`;
}

export function soon(name, emoji, text) {
  return `${head(`${emoji} ${esc(name)}`)}<div class="gp-soon"><div class="gp-soon-ic">${emoji}</div><b>${esc(name)}은(는) 준비 중이에요</b><p>${text || '곧 열려요 🎀'}</p></div>`;
}
