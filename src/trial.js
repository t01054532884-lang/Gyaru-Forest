// ✨ 체험 모드 (제작자 12/13 승인 기획 — dev1-plan-theme-trial-rotate-12-13.md 1장)
// 가구·소품 [놓아 보기] 3분 · 테마 [사용해 보기] 60초 — 한 번에 하나만
// 체험 중: 위 띠 '✨ 체험 중 0:42' + 아래 막대 [구매하기] [그만하기]. 저장·사진·스토리·투표는 trialBlocked() 로 막음
// 끝(시간·그만하기·방 나가기) → onEnd() 가 원래대로 되돌림. 구매 성공 → onBought() 가 '체험 중' 표시만 떼고 그대로 남김
const CSS = `
#trial-top{position:fixed;top:calc(8px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);z-index:36;background:linear-gradient(90deg,#ff7fbf,#b58cff);color:#fff;font-weight:800;font-size:14px;padding:6px 16px;border-radius:999px;box-shadow:0 4px 14px rgba(120,40,90,.3);white-space:nowrap;pointer-events:none}
#trial-top b{font-variant-numeric:tabular-nums;margin-left:6px}
#trial-bar{position:fixed;left:50%;bottom:calc(84px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:36;display:flex;align-items:center;gap:8px;background:#fff;border:2px solid #ffb3d6;border-radius:18px;padding:8px 10px 8px 14px;box-shadow:0 6px 18px rgba(120,40,90,.22);max-width:calc(100vw - 20px);font-size:13px;font-weight:700;color:#5a2a44}
#trial-bar span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#trial-bar button{border:none;border-radius:999px;padding:8px 14px;font:inherit;cursor:pointer;white-space:nowrap;background:#ffe3f0;color:#b3306e}
#trial-bar button.main{background:#ff4fa0;color:#fff}
#trial-bar button:disabled{opacity:.5}
`;
let cur = null; // { kind, id, name, until, timer, onEnd, onBuy, onBought, buyLabel }

export const trialActive = () => cur;
export const isTrialItem = (kind, id) => !!cur && cur.kind === kind && cur.id === id;

// 막을 일(저장·사진·공유·투표)을 하려 할 때: 체험 중이면 알림 띄우고 true
export function trialBlocked(toast, what = '저장할') {
  if (!cur) return false;
  toast?.(`✨ 체험 중에는 ${what} 수 없어요 — [구매하기]하거나 체험을 끝내 주세요`);
  return true;
}

// opts = { kind:'furniture'|'theme'|'outfit', id, name, label?(막대 글 직접), ms, buyLabel, onBuy() → Promise<{ok,msg}>, onBought(), onEnd(reason), toast }
export function startTrial(opts) {
  if (cur) endTrial('replace');
  if (!document.getElementById('trial-css')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'trial-css', textContent: CSS }));
  const top = document.createElement('div');
  top.id = 'trial-top';
  const bar = document.createElement('div');
  bar.id = 'trial-bar';
  bar.innerHTML = `<span>${opts.label ? esc(opts.label) : `${opts.kind === 'theme' ? '🎨' : '🛋️'} ${esc(opts.name)} ${opts.kind === 'theme' ? '사용해 보는 중' : '놓아 보는 중'}`}</span>${opts.onBuy ? `<button class="main" data-a="buy">${esc(opts.buyLabel || '구매하기')}</button>` : ''}<button data-a="end">그만하기</button>`;
  document.body.append(top, bar);
  cur = { ...opts, until: Date.now() + opts.ms, top, bar };
  const tick = () => {
    if (!cur) return;
    const left = Math.max(0, Math.ceil((cur.until - Date.now()) / 1000));
    top.innerHTML = `✨ 체험 중<b>${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</b>`;
    if (left <= 0) {
      opts.toast?.('⏰ 체험 시간이 끝났어요 — 마음에 들면 상점에서 [구매하기]!');
      endTrial('time');
    }
  };
  tick();
  cur.timer = setInterval(tick, 500);
  bar.onclick = async (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'end') return endTrial('stop');
    if (a === 'buy' && cur?.onBuy) {
      const me = cur;
      e.target.disabled = true;
      const r = await me.onBuy().catch(() => ({ ok: false, msg: '사지 못했어요 (연결 확인)' }));
      if (cur !== me) return;
      if (r?.msg) opts.toast?.(r.msg.replace(/<[^>]+>/g, ''));
      if (r?.ok) {
        finish();
        me.onBought?.();
      } else e.target.disabled = false;
    }
  };
  return cur;
}

function finish() {
  if (!cur) return;
  clearInterval(cur.timer);
  cur.top.remove();
  cur.bar.remove();
  cur = null;
}
// reason: 'time' | 'stop' | 'leave' | 'replace'
export function endTrial(reason = 'stop') {
  if (!cur) return;
  const me = cur;
  finish();
  me.onEnd?.(reason);
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
