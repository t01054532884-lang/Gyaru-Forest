// 🖌️ 직접 그리기 (기획 42 → 제작자 12/17 구조 바꿈)
// - 아이라인·눈썹(·아이섀도) 탭 안의 '🖌️ 직접 그리기' 버튼 → 위쪽 얼굴 화면(dollStage)에 바로 그림. 도구는 패널 아래, '✔ 그리기 끝' = 일반 설정으로
// - 손가락 입력은 dollStage 덧칠 캔버스가 touch 이벤트로 받음 (iOS 사파리·토스 웹뷰 — 12/17 "그려지지 않음")
// - ✒️ 아이라인 펜 · ✏️ 눈썹 펜 · 🎨 아이섀도 붓 · 🧽 지우개 · 붓 크기 5단계 · 진하기 3단계(눈썹·섀도) · ↔ 대칭(기본 켬)
// - 눈 칸(라인·섀도) · 눈썹 칸(눈썹 펜) 밖은 안 칠해짐 · 지우개는 내가 그린 선만
// - 저장 = makeup.draw 글자(2KB 이하) · 완료 1번 250 (라인·눈썹·섀도 같이 그려도 1번)
import { drawEyeBoxes } from './paperdoll.js';
import { setStageDraw, stageLive } from './dollStage.js';
import { MAKEUP_CATS, DRAW_SIZES, DRAW_MAX, DRAW_PRICE, encodeStroke, cleanDraw, isLocked, lockKey, unlockPrice } from './face.js';

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const TOOLS = [['l', '✒️ 아이라인'], ['b', '✏️ 눈썹'], ['s', '🎨 아이섀도'], ['e', '🧽 지우개']];
const CAT_OF = { l: 'liner', b: 'brow', s: 'shadow' };
const STRENGTH = { s: ['연하게', '보통', '진하게'], b: ['연하게', '보통', '진하게'] };

const CSS = `
#makeup .md-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:5px 0}
#makeup .md-l{font-size:12px;color:#9a6a80;font-weight:700}
#makeup .md-size{width:34px;height:34px;border-radius:50%;border:2px solid #ffc4dd;background:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0}
#makeup .md-size.on{border-color:#ff4fa0;box-shadow:0 0 0 2px #ff9ec4}
#makeup .md-size i{display:block;border-radius:50%;background:#7a3a5a}
#makeup .md-hint{font-size:12px;color:#9a6a80}
#makeup .md-head{display:flex;align-items:center;justify-content:space-between;gap:8px;background:#fff0f7;border:2px solid #ff9ec4;border-radius:12px;padding:6px 8px;margin:2px 0 6px}
#makeup .md-head b{color:#c0306e;font-size:13px}
#makeup .md-done{background:#ff4fa0;color:#fff;border:0;border-radius:18px;padding:7px 14px;font-weight:800;white-space:nowrap}
`;

export class DrawEditor {
  // panel: MakeupPanel (draft·undo·preview 를 같이 씀)
  constructor(panel) {
    if (!document.getElementById('md-css')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'md-css', textContent: CSS }));
    this.panel = panel;
    this.tool = 'l';
    this.size = { l: 2, s: 2, e: 2, b: 1 }; // 라인 기본 = 3번째 (12/17 "그려지지 않음" — 얇은 검정이 원래 라인 위에서 안 보인 것도 있음)
    this.alpha = { s: 1, b: 1 };
    this.color = { l: '#2b2230', s: '#ff9ec4', b: '#5a3a2a' };
    this.sym = true;
  }

  get draw() {
    return this.panel.draft.draw || '';
  }

  // 탭에서 '🖌️ 직접 그리기' 누름: kind = 'l' | 'b' | 's'
  start(kind) {
    this.tool = kind;
    this.panel.drawMode = true;
    this.panel.render();
  }

  stop() {
    this.panel.drawMode = false;
    setStageDraw(null);
    this.panel.render();
  }

  boxes() {
    const o = { ...(this.panel.game.outfit?.() || {}), makeup: this.panel.draft };
    return { eye: drawEyeBoxes(o), brow: drawEyeBoxes(o, true) };
  }

  // 위쪽 얼굴 화면 확대 칸 = 두 눈썹 + 두 눈 칸 둘레
  crop() {
    const B = this.boxes(), all = [...B.eye, ...B.brow].map((b) => b.rectDoll);
    const x0 = Math.min(...all.map((r) => r[0])), y0 = Math.min(...all.map((r) => r[1]));
    const x1 = Math.max(...all.map((r) => r[0] + r[2])), y1 = Math.max(...all.map((r) => r[1] + r[3]));
    const m = 16;
    let w = x1 - x0 + m * 2, h = y1 - y0 + m * 2, cy = (y0 + y1) / 2;
    // 폰: 위쪽 화면 비율에 맞춰 위아래를 더 보여 줌 (가로는 두 눈이 꽉 차게 그대로 = 크기 같음)
    const s = document.getElementById('doll-stage')?.getBoundingClientRect();
    if (s?.width && s.height) h = Math.max(h, Math.min(w / (s.width / (s.height * 0.92)), w * 0.9));
    return [Math.round(x0 - m), Math.round(cy - h / 2), Math.round(w), Math.round(h)];
  }

  render(body) {
    const t = this.tool, used = this.draw.length;
    const cat = t === 'e' ? null : MAKEUP_CATS.find((c) => c.id === CAT_OF[t]);
    const pal = cat ? cat.colors : [];
    body.innerHTML = `
      <div class="md-head"><b>🖌️ 위쪽 얼굴에 손가락으로 그려요</b><button class="md-done" data-done="1">✔ 그리기 끝</button></div>
      <div class="md-row md-hint">완료할 때 그림이 바뀌었으면 ${DRAW_PRICE}💰 1번 (라인·눈썹·섀도 같이 그려도 1번) · 그려 보기·지우기는 무료</div>
      <div class="md-row md-tools">${TOOLS.map(([k, n]) => `<button class="chip${t === k ? ' on' : ''}" data-tool="${k}">${n}</button>`).join('')}</div>
      <div class="md-row"><button class="chip${this.sym ? ' on' : ''}" data-sym="1">↔ 대칭 ${this.sym ? '켬' : '끔'}</button><button class="chip" data-wipe="1">🗑️ 그린 것 다 지우기</button></div>
      <div class="md-row"><span class="md-l">붓 크기</span>${DRAW_SIZES[t].map((_, i) => `<button class="md-size${this.size[t] === i ? ' on' : ''}" data-size="${i}"><i style="width:${5 + i * 4}px;height:${5 + i * 4}px"></i></button>`).join('')}</div>
      ${STRENGTH[t] ? `<div class="md-row"><span class="md-l">진하기</span>${STRENGTH[t].map((n, i) => `<button class="chip${this.alpha[t] === i ? ' on' : ''}" data-alpha="${i}">${n}</button>`).join('')}</div>` : ''}
      ${pal.length ? `<div class="md-row"><span class="md-l">색</span>${pal.map((o) => { const lk = isLocked(cat.id, 'color', o.c) && !this.panel.unlocks.has(lockKey(cat.id, 'color', o.c)); return `<button class="sw${this.color[t] === o.c ? ' on' : ''}${lk ? ' locked' : ''}" data-color="${o.c}" title="${esc(o.n)}${lk ? ` · 🔒 ${unlockPrice(lockKey(cat.id, 'color', o.c))}💰 해금(그려 보기는 무료)` : ''}" style="background:${o.c}"></button>`; }).join('')}</div>` : ''}
      <div class="md-row md-hint">${t === 'b' ? '눈썹 점선 칸 안에' : t === 'e' ? '지울 곳(눈·눈썹 칸)을 문질러요 ·' : '눈 둘레 점선 칸 안에'} ${this.sym ? '한쪽에 그리면 반대쪽도 같이' : '그 쪽에만'} · 저장 공간 ${Math.min(100, Math.round((used / DRAW_MAX) * 100))}% 씀</div>`;
    body.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.done) return this.stop();
      if (b.dataset.tool) this.tool = b.dataset.tool;
      else if (b.dataset.sym) this.sym = !this.sym;
      else if (b.dataset.size) this.size[this.tool] = +b.dataset.size;
      else if (b.dataset.alpha) this.alpha[this.tool] = +b.dataset.alpha;
      else if (b.dataset.color) this.color[this.tool] = b.dataset.color;
      else if (b.dataset.wipe) {
        if (!this.draw) return this.panel.game.toast('아직 그린 게 없어요');
        return this.commit('');
      } else return;
      this.render(body);
    };
    this.bindStage();
  }

  // 위쪽 얼굴 화면 입력 (큰 그림 1024 좌표로 들어옴)
  bindStage() {
    let st = null, box = null, last = null, lastX = null;
    const tool = () => this.tool;
    setStageDraw({
      crop: this.crop(),
      rects: () => { const B = this.boxes(), t = tool(); return [...(t !== 'b' ? B.eye : []), ...(t === 'b' || t === 'e' ? B.brow : [])].map((b) => b.rectDoll); },
      down: (X, Y) => {
        const t = tool(), B = this.boxes();
        const inside = (b) => { const [u, v] = b.fromDoll(X, Y); return u >= 0 && u <= 1 && v >= 0 && v <= 1; };
        // 라인·섀도 = 눈 칸, 눈썹 = 눈썹 칸, 지우개 = 누른 칸
        let brow = t === 'b', i = (brow ? B.brow : B.eye).findIndex(inside);
        if (i < 0 && t === 'e') { brow = true; i = B.brow.findIndex(inside); }
        if (i < 0) {
          this.panel.game.toast(t === 'b' ? '✏️ 눈썹 점선 칸 안에 그려요' : '👁️ 눈 둘레 점선 칸 안에 그려요');
          return false;
        }
        box = (brow ? B.brow : B.eye)[i];
        const side = this.sym ? 'B' : i === 0 ? 'L' : 'R';
        st = { t, z: this.size[t], a: STRENGTH[t] ? this.alpha[t] : 0, m: brow ? side.toLowerCase() : side, c: t === 'e' ? '#000000' : this.color[t], pts: [] };
        last = null;
        this.addPt(st, box, X, Y, (p) => (last = p), last);
        lastX = [X, Y];
        return true;
      },
      move: (X, Y) => {
        if (!st) return;
        if (!this.addPt(st, box, X, Y, (p) => (last = p), last)) return;
        const d = Math.max(2, DRAW_SIZES[st.t][st.z] * box.BW * box.scale);
        stageLive(lastX, [X, Y], d, st.t === 'e' ? 'rgba(255,255,255,.8)' : st.t === 'l' ? st.c : st.c + '99');
        lastX = [X, Y];
      },
      up: () => {
        if (!st) return;
        const s = st;
        st = null;
        if (!s.pts.length) return;
        const next = (this.draw ? this.draw + ',' : '') + encodeStroke(s);
        if (next.length > DRAW_MAX) return this.panel.game.toast('🧺 저장 공간이 가득 찼어요 — 지우개·되돌리기로 비우거나 짧게 그려요');
        this.commit(next);
      },
    });
  }

  // 점 하나 더하기 (너무 가까우면 건너뜀 — 저장 공간 아끼기) → 더했으면 true
  addPt(st, box, X, Y, setLast, last) {
    let [u, v] = box.fromDoll(X, Y);
    u = Math.max(0, Math.min(1, u));
    v = Math.max(0, Math.min(1, v));
    const gap = st.t === 'l' ? 0.008 : st.t === 'b' ? 0.012 : 0.018;
    if (last && Math.hypot(u - last[0], v - last[1]) < gap) return false;
    if (st.pts.length >= 160) return false;
    st.pts.push([u, v]);
    setLast([u, v]);
    return true;
  }

  // 그림 바꾸기 = 메이크업 패널 되돌리기 기록 + 미리보기 + 영수증
  commit(draw) {
    const p = this.panel;
    p.undoStack.push(JSON.parse(JSON.stringify(p.draft)));
    if (p.undoStack.length > 30) p.undoStack.shift();
    if (cleanDraw(draw)) p.draft.draw = draw;
    else delete p.draft.draw;
    p.comparing = false;
    p.preview();
    p.render();
  }
}
