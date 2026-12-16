// 🖌️ 아이섀도·아이라인 직접 그리기 화면 (기획 42, 제작자 12/16 확정) — 메이크업 패널의 '🖌️ 직접 그리기' 탭 안
// - 확대 눈가(두 눈) 그림 위에 손가락/마우스로 그림. 눈 칸 밖은 안 칠해짐(face.js drawBox)
// - ✒️ 아이라인 펜(6색) · 🎨 아이섀도 붓(16색, 진하기 3단계) · 🧽 지우개 · 붓 크기 5단계 · ↔ 대칭(기본 켬)
// - 되돌리기(30)·전/후·완료(결제)는 메이크업 패널 것을 같이 씀 · 🗑️ = 그린 것만 다 지우기
// - 저장 = makeup.draw 글자(2KB 이하) → 꽉 차면 더 못 그림(지우개·되돌리기로 비우기)
import { renderDoll, drawEyeBoxes } from './paperdoll.js';
import { MAKEUP_CATS, DRAW_SIZES, DRAW_ALPHA, DRAW_MAX, DRAW_PRICE, encodeStroke, cleanDraw, isLocked, lockKey, unlockPrice } from './face.js';

const CROP = [286, 396, 452, 196]; // 큰 그림(1024) 두 눈 둘레
const PX = 2; // 화면 캔버스 = 자른 칸 × 2 (선명하게)
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const TOOLS = [['l', '✒️ 아이라인'], ['s', '🎨 아이섀도'], ['e', '🧽 지우개']];

const CSS = `
#makeup .md-wrap{position:relative;width:100%;max-width:460px;margin:4px auto 6px;border-radius:14px;overflow:hidden;background:#fff;border:2px solid #ffc4dd;touch-action:none}
#makeup .md-wrap canvas{display:block;width:100%;height:auto}
#makeup .md-live{position:absolute;inset:0;cursor:crosshair;touch-action:none}
#makeup .md-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:5px 0}
#makeup .md-l{font-size:12px;color:#9a6a80;font-weight:700}
#makeup .md-size{width:30px;height:30px;border-radius:50%;border:2px solid #ffc4dd;background:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0}
#makeup .md-size.on{border-color:#ff4fa0;box-shadow:0 0 0 2px #ff9ec4}
#makeup .md-size i{display:block;border-radius:50%;background:#7a3a5a}
#makeup .md-hint{font-size:12px;color:#9a6a80}
`;

export class DrawEditor {
  // panel: MakeupPanel (draft·undo·preview 를 같이 씀)
  constructor(panel) {
    if (!document.getElementById('md-css')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'md-css', textContent: CSS }));
    this.panel = panel;
    this.tool = 'l';
    this.size = { l: 1, s: 2, e: 2 };
    this.alpha = 1;
    this.color = { l: '#2b2230', s: '#ff9ec4' };
    this.sym = true;
  }

  get draw() {
    return this.panel.draft.draw || '';
  }

  render(body) {
    const cat = (t) => MAKEUP_CATS.find((c) => c.id === (t === 'l' ? 'liner' : 'shadow'));
    const t = this.tool, used = this.draw.length;
    const pal = t === 'e' ? [] : cat(t).colors;
    body.innerHTML = `
      <div class="mk-price">🖌️ 직접 그리기 · 완료할 때마다 ${DRAW_PRICE}💰 (그림이 바뀐 때만 · 섀도·라인 같이 그려도 1번) · 그려 보기·지우기는 무료</div>
      <div class="md-wrap"><canvas class="md-doll" width="${CROP[2] * PX}" height="${CROP[3] * PX}"></canvas><canvas class="md-live" width="${CROP[2] * PX}" height="${CROP[3] * PX}"></canvas></div>
      <div class="md-row md-tools">${TOOLS.map(([k, n]) => `<button class="chip${t === k ? ' on' : ''}" data-tool="${k}">${n}</button>`).join('')}<button class="chip${this.sym ? ' on' : ''}" data-sym="1">↔ 대칭 ${this.sym ? '켬' : '끔'}</button><button class="chip" data-wipe="1">🗑️ 그린 것 다 지우기</button></div>
      <div class="md-row"><span class="md-l">붓 크기</span>${DRAW_SIZES[t].map((_, i) => `<button class="md-size${this.size[t] === i ? ' on' : ''}" data-size="${i}"><i style="width:${5 + i * 4}px;height:${5 + i * 4}px"></i></button>`).join('')}
        ${t === 's' ? `<span class="md-l" style="margin-left:10px">진하기</span>${['연하게', '보통', '진하게'].map((n, i) => `<button class="chip${this.alpha === i ? ' on' : ''}" data-alpha="${i}">${n}</button>`).join('')}` : ''}</div>
      ${pal.length ? `<div class="md-row"><span class="md-l">색</span>${pal.map((o) => { const lk = isLocked(cat(t).id, 'color', o.c) && !this.panel.unlocks.has(lockKey(cat(t).id, 'color', o.c)); return `<button class="sw${this.color[t] === o.c ? ' on' : ''}${lk ? ' locked' : ''}" data-color="${o.c}" title="${esc(o.n)}${lk ? ` · 🔒 ${unlockPrice(lockKey(cat(t).id, 'color', o.c))}💰 해금(그려 보기는 무료)` : ''}" style="background:${o.c}"></button>`; }).join('')}</div>` : ''}
      <div class="md-row md-hint">한쪽 눈에 그리면 ${this.sym ? '반대쪽도 같이 그려져요' : '그 눈에만 그려져요'} · 정해진 화장 위에 덧그려요 · 저장 공간 ${Math.min(100, Math.round((used / DRAW_MAX) * 100))}% 씀</div>`;
    this.cv = body.querySelector('.md-doll');
    this.live = body.querySelector('.md-live');
    body.querySelector('.md-tools').parentElement.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.tool) this.tool = b.dataset.tool;
      else if (b.dataset.sym) this.sym = !this.sym;
      else if (b.dataset.size) this.size[this.tool] = +b.dataset.size;
      else if (b.dataset.alpha) this.alpha = +b.dataset.alpha;
      else if (b.dataset.color) this.color[this.tool] = b.dataset.color;
      else if (b.dataset.wipe) {
        if (!this.draw) return this.panel.game.toast('아직 그린 게 없어요');
        return this.commit('');
      } else return;
      this.render(body);
    };
    this.bindPointer();
    this.paint();
  }

  // 지금 화장(초안)으로 눈가 다시 그림
  async paint() {
    const o = { ...(this.panel.game.outfit?.() || {}), makeup: this.panel.comparing ? this.panel.base : this.panel.draft, expr: 'basic' };
    this.boxes = drawEyeBoxes(o);
    const tok = (this.tok = (this.tok || 0) + 1);
    const big = (this.big ||= document.createElement('canvas'));
    big.width = 1024;
    big.height = 1536;
    await renderDoll(big, o, { size: 'big', expr: 'basic' });
    if (tok !== this.tok || !this.cv?.isConnected) return;
    const g = this.cv.getContext('2d');
    g.clearRect(0, 0, this.cv.width, this.cv.height);
    g.drawImage(big, CROP[0], CROP[1], CROP[2], CROP[3], 0, 0, this.cv.width, this.cv.height);
    // 눈 칸 테두리 (점선) — 여기 안에만 칠해져요
    g.save();
    g.setLineDash([6, 5]);
    g.strokeStyle = 'rgba(255,79,160,.55)';
    g.lineWidth = 1.5;
    for (const b of this.boxes) {
      const [x, y, w, h] = b.rectDoll;
      g.strokeRect((x - CROP[0]) * PX, (y - CROP[1]) * PX, w * PX, h * PX);
    }
    g.restore();
  }

  // 화면 점 → 큰 그림 좌표
  toDoll(e) {
    const r = this.live.getBoundingClientRect();
    return [CROP[0] + ((e.clientX - r.left) / r.width) * CROP[2], CROP[1] + ((e.clientY - r.top) / r.height) * CROP[3]];
  }

  bindPointer() {
    const live = this.live, lg = live.getContext('2d');
    let st = null, box = null, last = null, lastPx = null;
    const down = (e) => {
      const [X, Y] = this.toDoll(e);
      const i = this.boxes?.findIndex((b) => { const [u, v] = b.fromDoll(X, Y); return u >= 0 && u <= 1 && v >= 0 && v <= 1; });
      if (i == null || i < 0) return this.panel.game.toast('눈 둘레 점선 칸 안에 그려요');
      e.preventDefault();
      live.setPointerCapture?.(e.pointerId);
      box = this.boxes[i];
      const t = this.tool;
      st = { t, z: this.size[t], a: t === 's' ? this.alpha : 0, m: this.sym ? 'B' : i === 0 ? 'L' : 'R', c: t === 'e' ? '#000000' : this.color[t], pts: [] };
      last = null;
      lastPx = null;
      move(e);
    };
    const move = (e) => {
      if (!st) return;
      e.preventDefault();
      const [X, Y] = this.toDoll(e);
      let [u, v] = box.fromDoll(X, Y);
      u = Math.max(0, Math.min(1, u));
      v = Math.max(0, Math.min(1, v));
      const gap = st.t === 'l' ? 0.008 : 0.018; // 점 사이 최소 거리 (저장 공간 아끼기)
      if (last && Math.hypot(u - last[0], v - last[1]) < gap) return;
      if (st.pts.length >= 160) return;
      st.pts.push([u, v]);
      last = [u, v];
      // 손가락 따라 바로 보이는 선 (대략) — 손 떼면 진짜 그림으로 다시 그림
      const p = [(X - CROP[0]) * PX, (Y - CROP[1]) * PX];
      const d = Math.max(2, DRAW_SIZES[st.t][st.z] * box.BW * box.scale * PX);
      lg.lineCap = lg.lineJoin = 'round';
      lg.lineWidth = d;
      lg.strokeStyle = st.t === 'e' ? 'rgba(255,255,255,.75)' : st.t === 's' ? st.c + '88' : st.c;
      lg.beginPath();
      lg.moveTo(...(lastPx || p));
      lg.lineTo(...p);
      lg.stroke();
      lastPx = p;
    };
    const up = () => {
      if (!st) return;
      const s = st;
      st = null;
      lg.clearRect(0, 0, live.width, live.height);
      if (!s.pts.length) return;
      const next = (this.draw ? this.draw + ',' : '') + encodeStroke(s);
      if (next.length > DRAW_MAX) return this.panel.game.toast('🧺 저장 공간이 가득 찼어요 — 지우개·되돌리기로 비우거나 짧게 그려요');
      this.commit(next);
    };
    live.onpointerdown = down;
    live.onpointermove = move;
    live.onpointerup = live.onpointercancel = live.onpointerleave = up;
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
