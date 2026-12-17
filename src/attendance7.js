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

// 보상 한 칸 → 짧은 글 (칸 안: 아이콘 위주)
export function rewardText(rw, short = false) {
  if (!rw) return '';
  const p = [];
  if (rw.cloth) { const c = CLOTHES[rw.cloth.id]; p.push(short ? c?.icon || '👗' : `${c?.icon || '👗'} ${c?.name || '한정 옷'}`); }
  if (rw.room) for (const [k, n] of Object.entries(rw.room)) p.push(short ? '🎁' : `🎁 ${ROOM_ITEMS[k]?.name || '소품'}${n > 1 ? ` ×${n}` : ''}`);
  if (rw.boosts) p.push(`🧪${rw.boosts}`);
  if (rw.coins) p.push(`💰${rw.coins}`);
  if (rw.cloth_coins) p.push(`(가진 옷이라 💰${rw.cloth_coins})`);
  return p.join(short ? ' ' : ' · ');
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
#att7 .c.done{background:#ffe3f0;border-color:#ff8cc4;opacity:.75}
#att7 .c.done::after{content:'💋';position:absolute;right:-6px;top:-8px;font-size:20px;transform:rotate(14deg);filter:drop-shadow(0 1px 1px rgba(0,0,0,.2))}
#att7 .c.now{border-color:#ff4fa0;background:#fff;box-shadow:0 0 0 3px #ffd0e6;animation:a7p 1.2s ease-in-out infinite}
#att7 .c.big{grid-column:span 2;background:linear-gradient(135deg,#1c1018,#3a1a2e);border-color:#111;color:#fff}
#att7 .c.big b{color:#ffd36b}
#att7 .c.big span{color:#fff}
#att7 .row{display:flex;gap:8px;margin-top:12px}
#att7 button{flex:1;border:none;border-radius:999px;padding:11px 10px;font-size:15px;font-weight:800;cursor:pointer;background:#ffe3f0;color:#b3306e}
#att7 button.main{background:#ff4fa0;color:#fff}
#att7 button:disabled{opacity:.55}
#att7 .msg{min-height:18px;margin-top:8px;text-align:center;font-size:14px;color:#e0307e}
#att7 .picks{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:6px}
#att7 .pk{background:#fff6fb;border:2px solid #ffc2de;border-radius:14px;padding:10px 4px;font-size:13px;color:#3a1a2e}
#att7 .pk i{display:block;font-style:normal;font-size:30px}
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

let call = serverCall; // 시험 때 바꿔 끼울 수 있게 (initAttendance7 opts.call)
export function initAttendance7(game, { tutDone, call: c } = {}) {
  if (c) call = c;
  // 📅 출석판 열기 (자동·다시 보기 같이)
  game.openAttendance7 = async (auto = false) => {
    if (!isOnline(game)) return auto ? null : game.toast('📅 출석판은 로그인하면 볼 수 있어요');
    const st = await call('attendance7_state');
    ready = !st.error;
    if (st.error) return auto ? null : game.toast('📅 출석판은 곧 열려요');
    if (auto && st.today_done) return;
    const prev = game.mode;
    game.mode = 'panel';
    const table = Array.isArray(st.table) ? st.table : [];
    const today = st.today_done ? -1 : st.day; // 오늘 찍을 칸
    const cells = table.map((rw, i) => {
      const cls = i < st.day ? 'done' : i === today ? 'now' : '';
      return `<div class="c ${cls}${i === 6 ? ' big' : ''}"><b>${i === 6 ? '⭐ 7일' : `${i + 1}일`}</b><span>${esc(rewardText(rw, i !== 6))}</span></div>`;
    }).join('');
    const el = modal(`<h3>📅 7일 출석판${st.kind === 'new' ? ' · 🐣 신규 판' : ''}</h3>
      <div class="sub">${st.today_done ? `오늘 도장은 찍었어요 💋 · ${st.day}/7칸 · 내일 또 만나요` : `오늘 = ${st.day + 1}일째 💗 · 놓친 날이 있어도 이어져요`}</div>
      <div class="grid">${cells}</div>
      <div class="msg"></div>
      <div class="row">${st.today_done ? '' : '<button class="main" data-a="stamp">💋 도장 찍기</button>'}<button data-a="close">${st.today_done ? '닫기' : '나중에'}</button></div>`);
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
        el.querySelector('.msg').textContent = r.error === 'already' ? '오늘 도장은 벌써 찍었어요 💋' : '잠시 뒤 다시 눌러 주세요 🥲';
        b.disabled = r.error === 'already';
        return;
      }
      shownDay = kstDay();
      await game.resyncEconomy?.();
      const cell = el.querySelectorAll('.c')[r.stamped - 1];
      cell?.classList.remove('now');
      cell?.classList.add('done');
      el.querySelector('.msg').textContent = `💋 ${r.stamped}일째 도장! ${rewardText(r.reward)}${r.stamped === 7 ? ' · 🎉 한 판 완성! 내일부터 새 판' : ''}`;
      b.remove();
      el.querySelector('[data-a="close"]').textContent = '고마워요 💕';
      game.changed?.();
    };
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
    const el = modal(`<h3>🎁 졸업 선물!</h3>
      <div class="sub">첫 10분 다 했어 💗 신입 갸루 세트에서 하나 골라 봐<br>💰 ${meta.coins || 0} · 🧪 영양제 ${meta.boosts || 0}개도 같이!</div>
      <div class="picks">${picks.map((id) => `<button class="pk${id === sel ? ' on' : ''}" data-p="${id}"><i>${esc(CLOTHES[id].icon || '👗')}</i>${esc(CLOTHES[id].name)}</button>`).join('')}</div>
      <div class="msg"></div>
      <div class="row"><button class="main" data-a="get">🎁 받기</button></div>`);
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
        el.querySelector('.msg').textContent = '잠시 뒤 다시 눌러 주세요 🥲';
        return;
      }
      game.claims = { ...(game.claims || {}), 'first:tutorial_done': true };
      await game.resyncEconomy?.();
      el.querySelector('.msg').textContent = r.error ? '선물은 벌써 받았어요 💕' : `🎉 ${rewardText(r.reward)} 받았어! 옷은 👗 옷장에 있어`;
      el.querySelector('.row').innerHTML = '<button class="main" data-a="next">💕 고마워</button>';
      game.changed?.();
    };
  };
}

async function fetchGradMeta() {
  const st = await call('attendance7_state'); // schema-59 가 없으면 error → 선물 창 안 뜸
  return st.error || st.grad_done ? null : st.grad || null;
}
