// 📅 7일 출석판 · 🎁 튜토리얼 졸업 선물 (기획 45번 3장 · 2-2, 서버 schema-59)
// - 서버에 attendance7_state 가 없으면(schema-59 적용 전) 아무것도 안 뜸
// - 출석판: 그날 처음 접속하면 자동으로 (튜토리얼 중·다른 창이 열려 있으면 끝날 때까지 기다림) · 놓친 날이 있어도 이어짐(누적형)
//   다시 보기: game.openAttendance7() — 📱 폰 메뉴 등(2팀)에서 부르면 됨
// - 졸업 선물: game.graduationGift(after) — 신입 갸루 세트 옷 3개 중 하나 + 💰 + 🧪 (1계정 1번)
//   튜토리얼 ④ 모모 연출(2팀)이 오기 전까지는 튜토리얼 끝 축하 창 앞에서 부름 (main.js tutFinish)
// 돈·아이템은 서버가 줌 → 받은 뒤 game.resyncEconomy() 로 코인·옷·방 소품·영양제를 서버 값으로
import { rpc, getSession } from './auth.js';
import { CLOTHES } from './avatar.js';
import { ROOM_ITEMS } from './roomItems.js';
import { thumbUrl } from './clothThumb.js';
import { itemThumb } from './room2d.js';
import { isOnline } from './eco.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
async function serverCall(fn, body = {}) {
  const s = await getSession();
  if (!s) return { error: 'login' };
  try {
    const r = await rpc(s, fn, body);
    return r && typeof r === 'object' && !Array.isArray(r) ? r : { error: String(r || 'empty') };
  } catch (e) {
    return { error: String(e?.message || 'server') };
  }
}

// 보상 한 칸 → HTML (관리자팀 12/18: 옷·소품은 이모지 말고 상점·옷장과 같은 실제 그림 — 'AI티 금지·도형 말고 그림')
// 옷 = clothThumb(입은 모습 그 색), 방 소품 = room2d 썸네일. 그림은 hydrate(el) 가 채움 (만들어지는 동안은 이름만)
// 💰·🧪 는 게임 UI 아이콘 그림으로 바뀌어 그려짐(cur-ic)
// 아직 상점(CLOTHES)에 안 들어온 출석 옷 이름 (46번 그림이 들어오면 CLOTHES 이름을 씀)
const SOON = { xmas_black_santa: '블랙 산타 미니 원피스' };
const clothName = (cl) => CLOTHES[cl?.id]?.name || SOON[cl?.id] || '한정 옷';
export function rewardHtml(rw, short = false) {
  if (!rw) return '';
  const p = [];
  const cl = rw.cloth && typeof rw.cloth === 'object' ? rw.cloth : null;
  if (cl) p.push(`<span class="th" data-thc="${esc(cl.id)}" data-col="${esc(cl.color || '')}"${short ? '' : ' data-named="1"'} title="${esc(clothName(cl))}"></span>${short ? '' : esc(clothName(cl))}`);
  if (rw.room) for (const [k, n] of Object.entries(rw.room)) p.push(`<span class="th" data-thr="${esc(k)}"${short ? '' : ' data-named="1"'} title="${esc(ROOM_ITEMS[k]?.name || '소품')}"></span>${short ? '' : esc(ROOM_ITEMS[k]?.name || '소품')}${n > 1 ? ` ×${n}` : ''}`);
  if (rw.boosts) p.push(`${stk('boost', '영양제 ')}${rw.boosts}`);
  if (rw.coins) p.push(`💰${rw.coins}`);
  if (rw.cloth_coins) p.push(`이미 가진 옷이라 💰${rw.cloth_coins}으로 줄게`); // 기획팀 12/18 문구
  return p.join(short ? ' ' : ' · ');
}
// 🖼️ 스티커 그림 (제작자 12/18 재강조: 출석판·졸업 선물에 이모지·도형 금지 → 그림)
//   파일 이름 = 기획 45a 그림 요청서 그대로 (public/icons/<이름>.webp) — 그림 세션이 넣으면 코드 수정 없이 바뀜
//   지금 있는 그림: 제목 = ui-attendance · 도장 = sticker-lip · 별(임시) = group-badge-star
//   파일이 아직 없으면 data-alt 글자로 바뀜 (이모지 안 씀)
const STK = {
  stamp: '/icons/att-stamp.webp', stamp0: '/ui/sticker-lip.webp', // 그림 세션 a28f205 핫핑크 립 도장
  star: '/icons/ui-star7.webp', star0: '/ui/group-badge-star.webp', // A2
  boost: '/icons/ui-boost.webp', // A1
  cal: '/icons/ui-attendance.webp',
  newb: '/icons/ui-badge-newbie.webp', // A3
  gift: '/icons/ui-graduation.webp', // B3
};
const stk = (k, alt = '', cls = '') => `<img class="stk ${cls}" src="${STK[k]}" data-k="${k}" data-alt="${esc(alt)}" alt="" draggable="false">`;
// 칸 틀 (45a a42faa2, 관리자팀 12/18): att-cell 흰 종이+레이스 · att-cell-today 핫핑크 오늘 칸 · att-cell-day7 7일째 큰 칸
// 세 장 다 있으면 틀 그림으로 (하나라도 없으면 지금 CSS 칸) · 리본·접힌 모서리가 안 찌그러지게 칸 전체에 깔기
let frames = null;
function frameReady() {
  if (!frames) frames = Promise.all(['att-cell', 'att-cell-today', 'att-cell-day7'].map((n) => new Promise((ok) => {
    const i = new Image();
    i.onload = () => ok(i.naturalWidth > 0);
    i.onerror = () => ok(false);
    i.src = `/icons/${n}.webp`;
  }))).then((a) => a.every(Boolean));
  return frames;
}
function stkFallback(root) {
  root.querySelectorAll('img.stk').forEach((i) => {
    const miss = () => {
      const k0 = STK[i.dataset.k + '0'];
      if (k0 && !i.dataset.tried) { i.dataset.tried = '1'; i.src = k0; return; } // 새 스티커 없으면 지금 있는 그림
      i.replaceWith(document.createTextNode(i.dataset.alt || ''));
    };
    if (i.complete && !i.naturalWidth) miss();
    i.addEventListener('error', miss);
  });
}
// 썸네일 채우기 (그림이 없는 옷 — 예: 아직 안 들어온 46번 산타 미니 — 은 이름 글자로)
export function hydrate(el) {
  stkFallback(el);
  if (el.id === 'att7' && el.querySelector('.grid')) frameReady().then((ok) => ok && el.classList.add('fr'));
  el.querySelectorAll('[data-thc]').forEach((s) => {
    const id = s.dataset.thc;
    const none = () => (s.outerHTML = s.dataset.named ? '' : `<em class="thn">${esc(clothName({ id }))}</em>`); // 그림 없음 → 이름 글자 (옆에 이름이 있으면 빈칸)
    if (!CLOTHES[id]) return void none();
    thumbUrl(id, s.dataset.col || undefined).then((u) => (u ? (s.innerHTML = `<img src="${u}" alt="">`) : none()));
  });
  el.querySelectorAll('[data-thr]').forEach((s) => {
    const c = itemThumb(s.dataset.thr, 96);
    if (c) s.innerHTML = `<img src="${c.toDataURL()}" alt="">`;
    else s.outerHTML = s.dataset.named ? '' : `<em class="thn">${esc(ROOM_ITEMS[s.dataset.thr]?.name || '소품')}</em>`;
  });
}

const CSS = `
#att7{position:fixed;inset:0;z-index:70;display:flex;align-items:center;justify-content:center;background:rgba(40,10,30,.45);padding:14px}
#att7 .a7{width:min(460px,100%);background:#fff;border:3px solid #ff8cc4;border-radius:22px;box-shadow:0 10px 30px rgba(120,30,80,.35);padding:16px 14px 14px;color:#3a1a2e;font-weight:700}
#att7 h3{margin:0 0 4px;font-size:19px;color:#e0307e;text-align:center}
#att7 .sub{font-size:13px;color:#7a4a64;text-align:center;margin-bottom:10px}
#att7 .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:7px}
#att7 .c{position:relative;border:2px solid #ffc2de;border-radius:14px;background:#fff6fb;padding:6px 4px;text-align:center;min-height:64px;display:flex;flex-direction:column;justify-content:center;gap:2px}
#att7 .c b{font-size:12px;color:#b3306e}
#att7 .c span{font-size:13px;line-height:1.25;word-break:keep-all}
#att7 .c.done{background:#ffe3f0;border-color:#ff8cc4}
/* 💋 받은 칸 = 칸 한가운데 큰 입술 도장 (제작자 12/23 "입술이 위에 있어서 받은지 잘 모르겠음") · 보상 글은 아래로 흐리게 */
#att7 .c img.stamp{position:absolute;left:50%;top:40%;width:64%;max-width:58px;height:auto;margin:0;z-index:2;object-fit:contain;pointer-events:none;transform:translate(-50%,-46%) rotate(-14deg);filter:drop-shadow(0 2px 2px rgba(90,0,40,.28))}
#att7 .c.big img.stamp{top:46%;width:40%;max-width:80px;transform:translate(-50%,-40%) rotate(-12deg)}
#att7 .c.done{justify-content:flex-end}#att7 .c.done>b,#att7 .c.done>span{opacity:.5}#att7 .c.done>b{font-size:10px}
#att7 .c.done:not(.today) img.stamp{opacity:.78;filter:saturate(.75) drop-shadow(0 1px 1px rgba(90,0,40,.2))}
#att7 .c.done.today img.stamp{filter:drop-shadow(0 0 5px rgba(255,61,154,.75)) drop-shadow(0 2px 2px rgba(90,0,40,.3))}
#att7 .c .got{position:absolute;left:50%;top:3px;transform:translateX(-50%);z-index:3;background:#ff3d9a;color:#fff;font-style:normal;font-size:10px;font-weight:800;line-height:15px;padding:0 6px;border-radius:999px;white-space:nowrap}
#att7 .c.big .got{top:auto;bottom:10px}
#att7 .c img.stamp.slam{animation:a7slam .42s cubic-bezier(.2,1.5,.45,1) both}
#att7 .c.big img.stamp.slam{animation-name:a7slamB}
@keyframes a7slam{0%{opacity:0;transform:translate(-50%,-46%) rotate(-30deg) scale(2.6)}60%{opacity:1;transform:translate(-50%,-46%) rotate(-12deg) scale(.88)}100%{opacity:1;transform:translate(-50%,-46%) rotate(-14deg) scale(1)}}
@keyframes a7slamB{0%{opacity:0;transform:translate(-50%,-40%) rotate(-28deg) scale(2.4)}60%{opacity:1;transform:translate(-50%,-40%) rotate(-10deg) scale(.9)}100%{opacity:1;transform:translate(-50%,-40%) rotate(-12deg) scale(1)}}
#att7 .c.thud{animation:a7thud .3s ease-out .26s}
@keyframes a7thud{40%{transform:translateY(2px) scale(.97)}}
@media (prefers-reduced-motion:reduce){#att7 .c img.stamp.slam,#att7 .c.thud{animation:none}}
#att7 .stk{height:1.25em;width:auto;vertical-align:-0.25em;margin:0 .08em}
#att7 h3 .stk{height:1.4em}
#att7 button .stk{height:1.3em}
#att7 .c.now{border-color:#ff4fa0;background:#fff;box-shadow:0 0 0 3px #ffd0e6;animation:a7p 1.2s ease-in-out infinite}
#att7 .c.big{grid-column:span 2;background:linear-gradient(135deg,#1c1018,#3a1a2e);border-color:#111;color:#fff}
#att7 .c.big b{color:#ffd36b}
#att7 .c.big span{color:#fff}
#att7.fr .c{border:none;border-radius:0;background:url(/icons/att-cell.webp) center/100% 100% no-repeat;box-shadow:none;padding:12px 9px 10px;min-height:76px}
#att7.fr .c.now{background-image:url(/icons/att-cell-today.webp);animation:a7p 1.2s ease-in-out infinite}
#att7.fr .c.done{filter:saturate(.92)}
#att7.fr .c.big{background:url(/icons/att-cell-day7.webp) center/100% 100% no-repeat;padding:50px 26px 20px;color:#3a1a2e} /* '★7일' 이 위 리본에 가려짐 → 아래로 (12/23) */
#att7.fr .grid{align-items:center}
#att7.fr .c.big span{font-size:12px}
#att7.fr .c.big b{color:#b3306e}
#att7.fr .c.big span{color:#3a1a2e}
#att7 .row{display:flex;gap:8px;margin-top:12px}
#att7 button{flex:1;border:none;border-radius:999px;padding:11px 10px;font-size:15px;font-weight:800;cursor:pointer;background:#ffe3f0;color:#b3306e}
#att7 button.main{background:#ff4fa0;color:#fff}
#att7 button:disabled{opacity:.55}
#att7 .msg{min-height:18px;margin-top:8px;text-align:center;font-size:14px;color:#e0307e}
#att7 .picks{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:6px}
#att7 .pk{background:#fff6fb;border:2px solid #ffc2de;border-radius:14px;padding:10px 4px;font-size:13px;color:#3a1a2e}
#att7 .th{display:inline-block;width:30px;height:30px;vertical-align:middle;margin:0 2px}
#att7 .th img{width:100%;height:100%;object-fit:contain}
#att7 .th.big{display:block;width:64px;height:64px;margin:0 auto 4px}
#att7 .c.big .th{width:44px;height:44px;background:#fff;border-radius:10px}
#att7 .thn{font-style:normal;font-size:12px}
#att7 .pk.on{border-color:#ff4fa0;background:#fff;box-shadow:0 0 0 3px #ffd0e6}
@keyframes a7p{50%{transform:scale(1.04)}}
`;
function modal(html) {
  if (!document.getElementById('att7-css')) document.head.insertAdjacentHTML('beforeend', `<style id="att7-css">${CSS}</style>`);
  document.getElementById('att7')?.remove();
  const el = document.createElement('div');
  el.id = 'att7';
  el.innerHTML = `<div class="a7">${html}</div>`;
  document.body.appendChild(el);
  return el;
}

let ready = null; // 서버에 schema-59 가 있나 (null = 아직 모름)
let shownDay = '';
const kstDay = () => new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);

const NEW_TABLE_KEY = 'garu_att7_new_table'; // 신규 판 선물표 (7일째 찍은 날 다시 열 때 그대로 보이게)
let call = serverCall; // 시험 때 바꿔 끼울 수 있게 (initAttendance7 opts.call)
export function initAttendance7(game, { tutDone, call: c } = {}) {
  if (c) call = c;
  // 📅 출석판 열기 (자동·다시 보기 같이)
  game.openAttendance7 = async (auto = false) => {
    if (!isOnline(game)) return auto ? null : game.toast('출석판은 로그인하면 볼 수 있어요');
    const st = await call('attendance7_state');
    ready = !st.error;
    if (st.error) return auto ? null : game.toast('출석판은 곧 열려요');
    if (auto && st.today_done) return;
    const prev = game.mode;
    game.mode = 'panel';
    // 🗓️ 7일째를 찍은 날 (관리자팀 12/23): 서버는 벌써 다음 판(day 0 · round+1)을 줌 → 그날은 다 찍은 판 + '내일부터 새 판'
    const full = !!st.today_done && st.day === 0 && st.round > 1;
    const kind = full ? (st.round - 1 === 1 ? 'new' : 'base') : st.kind;
    if (st.kind === 'new' && Array.isArray(st.table)) try { localStorage.setItem(NEW_TABLE_KEY, JSON.stringify(st.table)); } catch {}
    let table = Array.isArray(st.table) ? st.table : [];
    if (full && kind !== st.kind) { try { table = JSON.parse(localStorage.getItem(NEW_TABLE_KEY) || 'null') || []; } catch { table = []; } if (table.length !== 7) table = Array(7).fill(null); } // 신규 판 선물표 (못 보면 도장만)
    const day = full ? 7 : st.day;
    const today = st.today_done ? -1 : st.day; // 오늘 찍을 칸
    const cells = table.map((rw, i) => {
      const cls = i < day ? 'done' : i === today ? 'now' : '';
      const got = st.today_done && i === day - 1; // 오늘 받은 칸
      return `<div class="c ${cls}${got ? ' today' : ''}${i === 6 ? ' big' : ''}">${cls === 'done' ? stk('stamp', '', 'stamp') : ''}${got ? '<i class="got">오늘 받음</i>' : ''}<b>${i === 6 ? `${stk('star')}7일` : `${i + 1}일`}</b><span>${rewardHtml(rw, i !== 6)}</span></div>`;
    }).join('');
    const el = modal(`<h3>${stk('cal')}7일 출석판${kind === 'new' ? ` · ${stk('newb')}신규 판` : ''}</h3>
      <div class="sub">${full ? '오늘 7일째 도장으로 한 판 완성! · 내일부터 새 출석판이 열려요' : st.today_done ? `오늘 도장은 찍었어요 · ${st.day}/7칸 · 내일 또 만나요` : `오늘 = ${st.day + 1}일째 · 놓친 날이 있어도 이어져요`}</div>
      <div class="grid">${cells}</div>
      <div class="msg"></div>
      <div class="row">${st.today_done ? '' : `<button class="main" data-a="stamp">${stk('stamp')}도장 찍기</button>`}<button data-a="close">${st.today_done ? '닫기' : '나중에'}</button></div>`);
    hydrate(el);
    const close = () => {
      el.remove();
      game.mode = prev === 'panel' || prev === 'dialog' ? 'play' : prev;
    };
    el.onclick = async (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'close' || e.target === el) return close();
      if (a !== 'stamp') return;
      const b = e.target.closest('button');
      b.disabled = true;
      const r = await call('claim_attendance7');
      if (r.error) {
        el.querySelector('.msg').textContent = r.error === 'already' ? '오늘 도장은 벌써 찍었어요' : '잠시 뒤 다시 눌러 주세요';
        b.disabled = r.error === 'already';
        return;
      }
      shownDay = kstDay();
      await game.resyncEconomy?.();
      const cell = el.querySelectorAll('.c')[r.stamped - 1];
      cell?.classList.remove('now');
      cell?.classList.add('done', 'today', 'thud');
      cell?.insertAdjacentHTML('afterbegin', stk('stamp', '', 'stamp slam') + '<i class="got">오늘 받음</i>'); // 쾅 찍히는 짧은 움직임
      if (cell) stkFallback(cell);
      el.querySelector('.msg').innerHTML = `${stk('stamp')}${r.stamped}일째 도장! ${rewardHtml(r.reward)}${r.stamped === 7 ? ' · 한 판 완성! 내일부터 새 판' : ''}`;
      hydrate(el.querySelector('.msg'));
      b.remove();
      el.querySelector('[data-a="close"]').textContent = '고마워요';
      game.changed?.();
      game.refreshAttendBubble?.();
    };
  };

  // 📱 폰 첫 화면 출석 위젯(2팀 12/23): 판 상태 그대로 (로그인 전 = { error: 'login' })
  game.attend7State = async () => (isOnline(game) ? call('attendance7_state').catch(() => ({ error: 'server' })) : { error: 'login' });

  // 47번 하나 머리 위 도장 말풍선: 오늘 아직이면 true (온라인 · 서버 준비됐을 때만)
  game.attendTodo = async () => {
    if (!isOnline(game) || ready === false) return false;
    const st = await call('attendance7_state').catch(() => null);
    return !!st && !st.error && !st.today_done;
  };

  // 자동: 그날 처음 한 번 (튜토리얼 중·다른 창 열림·대화 중이면 끝날 때까지 기다림)
  game.checkAttendance7 = () => {
    if (shownDay === kstDay() || ready === false) return;
    const t0 = Date.now();
    const tick = () => {
      if (shownDay === kstDay() || Date.now() - t0 > 30 * 60 * 1000) return;
      if (!tutDone() || game.mode !== 'play' || document.body.classList.contains('photo-open') || document.getElementById('att7')) return setTimeout(tick, 1500);
      shownDay = kstDay();
      game.openAttendance7(true);
    };
    setTimeout(tick, 1500);
  };

  // 🎁 졸업 선물 (신입 갸루 세트 하나 고르기) — 받았거나 서버 준비 전이면 바로 after()
  game.graduationGift = async (after) => {
    const done = () => after?.();
    if (!isOnline(game) || game.claims?.['first:tutorial_done']) return done();
    const meta = await fetchGradMeta();
    if (!meta) return done();
    const picks = Object.keys(meta.picks || {}).filter((id) => CLOTHES[id]);
    if (!picks.length) return done();
    game.mode = 'panel';
    let sel = picks[0];
    const el = modal(`<h3>${stk('gift')}졸업 선물!</h3>
      <div class="sub">첫 10분 다 했어! 신입 갸루 세트에서 하나 골라 봐<br>💰${meta.coins || 0} · ${stk('boost')}영양제 ${meta.boosts || 0}개도 같이!</div>
      <div class="picks">${picks.map((id) => `<button class="pk${id === sel ? ' on' : ''}" data-p="${id}"><span class="th big" data-thc="${esc(id)}" data-col="${esc(meta.picks[id])}"></span>${esc(CLOTHES[id].name)}</button>`).join('')}</div>
      <div class="msg"></div>
      <div class="row"><button class="main" data-a="get">받기</button></div>`);
    hydrate(el);
    el.onclick = async (e) => {
      const p = e.target.closest('[data-p]')?.dataset.p;
      if (p) {
        sel = p;
        el.querySelectorAll('.pk').forEach((b) => b.classList.toggle('on', b.dataset.p === sel));
        return;
      }
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'next') {
        el.remove();
        game.mode = 'play';
        return done();
      }
      if (a !== 'get') return;
      const b = e.target.closest('button');
      b.disabled = true;
      const r = await call('claim_graduation', { pick: sel });
      if (r.error && r.error !== 'already') {
        b.disabled = false;
        el.querySelector('.msg').textContent = '잠시 뒤 다시 눌러 주세요';
        return;
      }
      game.claims = { ...(game.claims || {}), 'first:tutorial_done': true };
      await game.resyncEconomy?.();
      el.querySelector('.msg').innerHTML = r.error ? '선물은 벌써 받았어요' : `${rewardHtml(r.reward)} 받았어! 옷은 [옷장]에 있어`;
      hydrate(el.querySelector('.msg'));
      el.querySelector('.row').innerHTML = '<button class="main" data-a="next">고마워</button>';
      game.changed?.();
    };
  };
}

async function fetchGradMeta() {
  const st = await call('attendance7_state'); // schema-59 가 없으면 error → 선물 창 안 뜸
  return st.error || st.grad_done ? null : st.grad || null;
}
