// 🎀 운영자(공식 계정 '갸루'로 들어온 admin 주소) 💌 문의함 · 📚 FAQ 고치기 — 기획 28번 4-5 · 4-7 ⑧
// 서버: docs/supabase-schema-40-official-dm.sql (admin_official_inbox·admin_faq_*) + Worker /admin/official-reply
// 서버가 아직 없으면 '준비 중' 안내만 (화면이 안 깨지게)
import { esc, clock, dayLabel } from './phoneKit.js';
import { errText } from './dmApi.js';

const CAT = { urgent: '🚨 긴급', pay: '💳 결제', account: '🔑 계정', report: '🚨 신고', bug: '🐞 버그', suggest: '💡 제안', etc: '💬 기타' };
const STATUS = { new: '새 문의', auto: '자동 답함', waiting: '답장 기다림', replied: '답장함', closed: '닫음' };
// 📋 자주 쓰는 답 (운영자가 고를 수 있게 — 개인정보를 묻는 문장은 넣지 않음)
const PRESETS = [
  '확인해 봤어! 지금은 해결됐을 거야. 다시 한 번 해 보고 안 되면 또 알려 줘 💖',
  '불편하게 해서 미안해 🥲 운영팀이 고치고 있어. 고쳐지면 바로 알려 줄게!',
  '결제 기록을 확인하고 있어 💳 확인되면 바로 알려 줄게!',
  '계정 확인을 위해 게임 안 닉네임만 알려 줘! (비밀번호·인증번호는 절대 묻지 않아)',
  '좋은 의견 고마워 💖 다음 업데이트 때 꼭 검토할게!',
];
const SAFE_NOTE = '⚠️ 비밀번호·인증번호·카드·전화번호·주소·실제 SNS·사진은 묻지 않아요 · 게임 밖(카톡·인스타)으로 옮기거나 만남·선물·개인 연락을 제안하지 않아요 · 나이를 묻지 않아요';

export function openOfficialInbox(dm) {
  const api = dm.api;
  const el = document.createElement('div');
  el.className = 'gp-sheet-bg center oi-bg';
  el.innerHTML = `<div class="oi"><div class="oi-head"><b>🎀 운영자 · 💌 문의함</b><button class="gp-ib" data-a="close" title="닫기">✕</button></div>
    <div class="gp-tabs"><button class="on" data-tab="open">💌 답할 것</button><button data-tab="all">📂 전부</button><button data-tab="faq">📚 FAQ</button></div>
    <div class="oi-body"><div class="gp-empty">불러오는 중…</div></div></div>`;
  dm.host.appendChild(el);
  const body = el.querySelector('.oi-body');
  let tab = 'open';
  const notReady = (r) => r?.error === 'not_ready' || r?.error === 'not_official';
  const msg = (r) => (r?.error === 'not_ready' ? '🛠️ 문의함 서버를 준비 중이에요 (schema-40 적용 뒤 열려요)' : r?.error === 'not_official' ? '🎀 공식 계정으로 들어와야 볼 수 있어요' : errText(r?.error));

  const load = async () => {
    body.innerHTML = '<div class="gp-empty">불러오는 중…</div>';
    if (tab === 'faq') return loadFaq();
    const r = await api.officialInbox(tab);
    if (!Array.isArray(r)) return (body.innerHTML = `<div class="gp-empty">${esc(msg(r))}</div>`);
    if (!r.length) return (body.innerHTML = `<div class="gp-empty">${tab === 'open' ? '답할 문의가 없어요 💖' : '문의가 없어요'}</div>`);
    body.innerHTML = r.map((x) => `<div class="oi-item${x.category === 'urgent' ? ' urgent' : ''}" data-id="${x.id}" data-t="${esc(x.thread_id)}">
      <div class="oi-top"><span class="oi-cat">${CAT[x.category] || x.category}</span><b>${esc(x.nick || '알 수 없음')}</b><small>${dayLabel(x.created_at)} ${clock(x.created_at)} · ${STATUS[x.status] || x.status}</small></div>
      <div class="oi-text">${esc(x.body)}</div>
      ${x.auto_reply ? `<div class="oi-auto">⚡ 자동 안내: ${esc(x.auto_reply)}</div>` : ''}
      ${x.reply ? `<div class="oi-auto">💌 보낸 답: ${esc(x.reply)}</div>` : ''}
      ${x.status === 'closed' || x.status === 'replied' ? '' : `<div class="oi-reply"><div class="oi-safe">${SAFE_NOTE}</div>
        <textarea maxlength="600" rows="3" placeholder="공식 계정 이름으로 DM 답장"></textarea>
        <div class="gp-row-btns"><button data-a="preset">📋 답 고르기</button><button data-a="send">💌 답장</button><button data-a="open">💬 대화 열기</button><button data-a="done">✅ 닫기</button></div></div>`}
    </div>`).join('');
  };

  const loadFaq = async () => {
    const r = await api.faqList();
    if (!Array.isArray(r)) return (body.innerHTML = `<div class="gp-empty">${esc(msg(r))}</div>`);
    body.innerHTML = `<div class="oi-safe">위험 말(109·1388 안내)·넘기기(결제·계정·버그)·개인정보 가리기는 코드에 고정이라 여기서 못 바꿔요. 글·키워드만 고쳐요 (5분 안에 반영).</div>` +
      r.map((f) => `<div class="oi-item" data-faq="${esc(f.id)}"><div class="oi-top"><b>${esc(f.sort)}. ${esc(f.id)}</b><label class="oi-on"><input type="checkbox" data-k="enabled" ${f.enabled ? 'checked' : ''}/> 켜짐</label></div>
        <input class="oi-kw" data-k="keywords" maxlength="600" value="${esc((f.keywords || []).join(', '))}" placeholder="키워드 (쉼표로)" />
        <textarea data-k="answer" maxlength="600" rows="3">${esc(f.answer)}</textarea>
        <div class="gp-row-btns"><button data-a="faq-save">💾 저장</button></div></div>`).join('');
  };

  el.addEventListener('click', async (e) => {
    if (e.target === el || e.target.closest('[data-a=close]')) return el.remove();
    const tb = e.target.closest('[data-tab]');
    if (tb) {
      tab = tb.dataset.tab;
      el.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', b === tb));
      return load();
    }
    const a = e.target.closest('[data-a]')?.dataset.a;
    const item = e.target.closest('.oi-item');
    if (!a || !item) return;
    const ta = item.querySelector('textarea');
    if (a === 'preset') {
      const i = PRESETS.findIndex((p) => p === ta.value);
      ta.value = PRESETS[(i + 1) % PRESETS.length]; // 누를 때마다 다음 문장
      return;
    }
    if (a === 'open') {
      el.remove();
      return dm.phone.push('dm', { thread: item.dataset.t });
    }
    if (a === 'done') {
      const r = await api.officialClose(Number(item.dataset.id));
      if (r?.error) return dm.toast(msg(r));
      return load();
    }
    if (a === 'send') {
      const text = ta.value.trim();
      if (!text) return dm.toast('답장을 써 주세요');
      e.target.disabled = true;
      const r = await api.officialReply(item.dataset.t, text, Number(item.dataset.id));
      e.target.disabled = false;
      if (r?.error) return dm.toast(r.error === 'private' ? '⚠️ 개인정보가 들어간 답은 보낼 수 없어요' : notReady(r) ? msg(r) : errText(r.error));
      dm.toast('💌 답장했어요');
      return load();
    }
    if (a === 'faq-save') {
      const p = { id: item.dataset.faq, answer: ta.value.trim(), keywords: item.querySelector('[data-k=keywords]').value.split(',').map((s) => s.trim()).filter(Boolean), enabled: item.querySelector('[data-k=enabled]').checked };
      const r = await api.faqSave(p);
      dm.toast(r?.error ? msg(r) : '💾 저장했어요 (자동 답장엔 5분 안에 반영)');
    }
  });
  load();
}
