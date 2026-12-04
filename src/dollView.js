// 🎎 2D 나나 큰 그림 보기 (?dollview=1) — 기획 15번 합격 기준 ⭐3 '나나 맞다' 판단용
// 1024×1536 정면 그림 1장을 화면 가득 + 머리 4 · 옷 세트 3 · 표정 3 · 피부 5 · 머리색 9 · 렌즈 색 버튼 (누르면 바로 다시 그림)
// 참고 그림은 [참고 그림 열기]로 내 컴퓨터 파일을 옆에 나란히 띄움 (서버로 안 보냄)
import { renderDoll, BIG } from './paperdoll.js';
import { SKIN, HAIR_COLORS } from './avatar.js';
import { DEFAULT_MAKEUP, LENS } from './face.js';

const HAIRS = [['twin', '트윈'], ['long', '롱'], ['bob', '보브'], ['bun', '똥머리']];
const SETS = {
  나나: { top: { id: 'crop', color: '#8a5533' }, bottom: { id: 'shorts', color: '#8a5533' }, shoes: { id: 'legwarmer', color: '#fff3c4' }, acc: { id: 'ribbon_brown', color: '#8a5533' }, hand: { id: 'bear_bag' } },
  기본: { top: { id: 'tee', color: '#ff7fbf' }, bottom: { id: 'skirt', color: '#ffffff' }, shoes: { id: 'boots', color: '#ff7fbf' } },
  하트: { top: { id: 'heart_tee', color: '#ffffff' }, bottom: { id: 'pleats', color: '#ff7fbf' }, shoes: { id: 'platform', color: '#2b2230' } },
};
const EXPRS = [['basic', '🙂 기본'], ['smile', '😊 웃음'], ['wink', '😉 윙크']];
// 나나 기본값: 트윈 금발 + 갈색 리본 + 나나 옷 + 파란 별 반짝 렌즈 + 태닝 피부
const NANA = { hair: 'twin', hairColor: '#ffe38a', set: '나나', expr: 'basic', skin: '#c98b5e', lens: '#4aa3ff', lensShape: 'star' };

export function runDollView() {
  const st = { ...NANA };
  document.body.innerHTML = '';
  document.body.style.cssText = 'margin:0;height:100vh;overflow:hidden;background:#fff7fb;font-family:sans-serif;color:#3a2a33;display:flex';
  const css = document.createElement('style');
  css.textContent = `
    #dv-stage{flex:1;display:flex;gap:12px;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 45%,#fff7fb 0%,#ffe3ef 70%);min-width:0;padding:8px;box-sizing:border-box}
    #dv-stage canvas,#dv-stage img{height:calc(100vh - 16px);width:auto;max-width:100%;object-fit:contain;min-width:0}
    #dv-stage img{max-width:50%;border-radius:12px;background:#fff}
    #dv-side{width:300px;flex:none;overflow:auto;background:#fff;border-left:2px solid #ffd1e6;padding:12px 14px;box-sizing:border-box}
    #dv-side h3{margin:12px 0 6px;font-size:13px;color:#e0307e}
    #dv-side .row{display:flex;flex-wrap:wrap;gap:6px}
    #dv-side button{border:2px solid #f3c2da;background:#fff;border-radius:999px;padding:5px 10px;font-size:13px;cursor:pointer;color:#3a2a33}
    #dv-side button.sw{width:30px;height:30px;padding:0;border-radius:50%}
    #dv-side button.on{border-color:#ff4fa0;box-shadow:0 0 0 3px #ffd1e6}
    #dv-side .tools{display:flex;gap:6px;flex-wrap:wrap;margin-top:14px}
    @media (max-width:760px){body{flex-direction:column}#dv-stage canvas,#dv-stage img{height:58vh}#dv-side{width:auto;border-left:0;border-top:2px solid #ffd1e6;flex:1}}`;
  document.head.appendChild(css);
  const stage = document.createElement('div');
  stage.id = 'dv-stage';
  const canvas = document.createElement('canvas');
  canvas.width = BIG.w;
  canvas.height = BIG.h;
  const ref = document.createElement('img');
  ref.alt = '참고 그림';
  ref.hidden = true;
  stage.append(canvas, ref);
  const side = document.createElement('div');
  side.id = 'dv-side';
  document.body.append(stage, side);

  const group = (title, key, items, swatch) => {
    const h = document.createElement('h3');
    h.textContent = title;
    const row = document.createElement('div');
    row.className = 'row';
    for (const [v, label] of items) {
      const b = document.createElement('button');
      b.dataset.k = key;
      b.dataset.v = v;
      b.title = label;
      if (swatch) {
        b.className = 'sw';
        b.style.background = v;
      } else b.textContent = label;
      row.appendChild(b);
    }
    side.append(h, row);
  };
  const head = document.createElement('div');
  head.innerHTML = '<b>🎎 나나 큰 그림 보기</b><div style="font-size:12px;color:#8a6a7a;margin-top:4px">1024×1536 정면 · 버튼을 누르면 바로 바뀜</div>';
  side.appendChild(head);
  group('머리', 'hair', HAIRS);
  group('옷 세트', 'set', Object.keys(SETS).map((k) => [k, k]));
  group('표정', 'expr', EXPRS);
  group('피부', 'skin', SKIN.map((c) => [c, c]), true);
  group('머리색', 'hairColor', HAIR_COLORS.map((c) => [c, c]), true);
  group('렌즈 색', 'lens', LENS.map((l) => [l.c, l.n]), true);
  group('렌즈 모양', 'lensShape', [['basic', '기본'], ['star', '✨ 별 반짝']]);
  const tools = document.createElement('div');
  tools.className = 'tools';
  tools.innerHTML = '<button id="dv-nana">💖 나나 기본값</button><button id="dv-ref">🖼️ 참고 그림 열기</button><input id="dv-file" type="file" accept="image/*" hidden><button id="dv-png">PNG 내려받기</button>';
  side.appendChild(tools);

  const mark = () => side.querySelectorAll('[data-k]').forEach((b) => b.classList.toggle('on', st[b.dataset.k] === b.dataset.v));
  let seq = 0;
  const draw = async () => {
    mark();
    const my = ++seq;
    const off = document.createElement('canvas');
    off.width = BIG.w;
    off.height = BIG.h;
    const outfit = { skin: st.skin, hair: st.hairColor, hairStyle: st.hair, makeup: { ...DEFAULT_MAKEUP, lens: { shape: st.lensShape, color: st.lens } }, ...SETS[st.set] };
    await renderDoll(off, outfit, { size: 'big', expr: st.expr });
    if (my !== seq) return; // 더 새 요청이 있음
    const c = canvas.getContext('2d');
    c.clearRect(0, 0, BIG.w, BIG.h);
    c.drawImage(off, 0, 0);
  };
  side.addEventListener('click', (e) => {
    const b = e.target.closest('[data-k]');
    if (!b) return;
    st[b.dataset.k] = b.dataset.v;
    draw();
  });
  side.querySelector('#dv-nana').onclick = () => {
    Object.assign(st, NANA);
    draw();
  };
  const file = side.querySelector('#dv-file');
  side.querySelector('#dv-ref').onclick = () => {
    if (!ref.hidden) {
      ref.hidden = true; // 다시 누르면 닫기
      return;
    }
    file.click();
  };
  file.onchange = () => {
    const f = file.files?.[0];
    if (!f) return;
    ref.src = URL.createObjectURL(f);
    ref.hidden = false;
    file.value = '';
  };
  side.querySelector('#dv-png').onclick = () => {
    const a = document.createElement('a');
    a.download = `nana-${st.hair}-${st.set}-${st.expr}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
  };
  draw();
  window.__dollView = { st, draw };
}
