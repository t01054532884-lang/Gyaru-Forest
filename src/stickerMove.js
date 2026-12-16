// 💗 페이스 스티커 자리 옮기기 (제작자 12/17 "하트 3개가 옆머리에 가려 안 보임 → 스티커도 직접 위치를") — 메이크업 패널 '페이스 스티커' 탭 안
// - 확대 얼굴에서 손가락/마우스로 끌어 옮김 · 점선 칸(얼굴 안쪽 = face.js STICKER_BOX) 밖으로는 안 나감
// - 저장 = makeup.stickerAt [x, y] (얼굴 512×448 좌표) · 옮기기는 무료 (스티커 값은 모양을 바꿨을 때만)
// - 되돌리기·전/후·완료는 메이크업 패널 것을 같이 씀
import { renderDoll, faceToDoll, dollToFace } from './paperdoll.js';
import { drawFace, FW, FH, STICKER_BOX, STICKER_SIZES, stickerAt, cleanStickerAt, normalizeMakeup } from './face.js';

const PAD = 56; // 점선 칸 둘레 여유 (얼굴 좌표)
const CSS = `
#makeup .sm-wrap{position:relative;width:100%;max-width:420px;margin:4px auto 6px;border-radius:14px;overflow:hidden;background:#fff;border:2px solid #ffc4dd;touch-action:none;cursor:grab}
#makeup .sm-wrap canvas{display:block;width:100%;height:auto}
#makeup .sm-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:5px 0}
#makeup .sm-hint{font-size:12px;color:#9a6a80}
`;

export class StickerMover {
  constructor(panel) {
    if (!document.getElementById('sm-css')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'sm-css', textContent: CSS }));
    this.panel = panel;
  }

  // 큰 그림(1024)에서 자를 칸 [x, y, w, h]
  crop() {
    const [x0, y0, x1, y1] = STICKER_BOX;
    const [X0, Y0] = faceToDoll(x0 - PAD, y0 - PAD), [X1, Y1] = faceToDoll(x1 + PAD, y1 + PAD);
    return [Math.round(X0), Math.round(Y0), Math.round(X1 - X0), Math.round(Y1 - Y0)];
  }

  render(body) {
    const C = (this.C = this.crop());
    const moved = !!this.panel.draft.stickerAt;
    const d = document.createElement('div');
    d.className = 'sec';
    const sz = this.panel.draft.stickerSize || 0;
    d.innerHTML = `<div class="sec-title">📏 크기 <span class="sm-hint">· 무료</span></div><div class="sm-row">${STICKER_SIZES.map(([i, n]) => `<button class="chip${sz === i ? ' on' : ''}" data-size="${i}">${n}</button>`).join('')}</div>
      <div class="sec-title">📍 자리 옮기기 <span class="sm-hint">· 무료</span></div>
      <div class="sm-wrap"><canvas width="${C[2] * 2}" height="${C[3] * 2}"></canvas></div>
      <div class="sm-row"><button class="chip" data-home="1"${moved ? '' : ' disabled'}>↺ 처음 자리로</button><span class="sm-hint">스티커를 손가락으로 끌어 옮겨요 · 점선 칸 안(얼굴 안쪽)까지 · 머리카락보다 위에 붙어요</span></div>`;
    body.appendChild(d);
    this.cv = d.querySelector('canvas');
    d.querySelector('[data-home]').onclick = () => this.commit(null);
    d.querySelectorAll('[data-size]').forEach((b) => (b.onclick = () => this.setSize(+b.dataset.size)));
    this.bind();
    this.paint();
  }

  mk() {
    return this.panel.comparing ? this.panel.base : this.panel.draft;
  }

  // 스티커 뺀 얼굴을 한 번 그려 두고(this.bg), 스티커만 그 위에 (끌 때 빠르게)
  async paint() {
    const mk = this.mk();
    const o = { ...(this.panel.game.outfit?.() || {}), makeup: { ...mk, sticker: { shape: 'none' } }, expr: 'basic' };
    const tok = (this.tok = (this.tok || 0) + 1);
    const big = (this.big ||= document.createElement('canvas'));
    big.width = 1024;
    big.height = 1536;
    await renderDoll(big, o, { size: 'big', expr: 'basic' });
    if (tok !== this.tok || !this.cv?.isConnected) return;
    const C = this.C;
    const bg = (this.bg ||= document.createElement('canvas'));
    bg.width = this.cv.width;
    bg.height = this.cv.height;
    bg.getContext('2d').drawImage(big, C[0], C[1], C[2], C[3], 0, 0, bg.width, bg.height);
    this.compose(stickerAt(normalizeMakeup(mk)));
  }

  compose(at) {
    if (!this.bg || !this.cv?.isConnected) return;
    const C = this.C, g = this.cv.getContext('2d');
    g.clearRect(0, 0, this.cv.width, this.cv.height);
    g.drawImage(this.bg, 0, 0);
    // 점선 칸 = 옮길 수 있는 곳
    const [x0, y0, x1, y1] = STICKER_BOX;
    const [A, B] = faceToDoll(x0, y0), [E, F] = faceToDoll(x1, y1);
    g.save();
    g.setLineDash([6, 5]);
    g.strokeStyle = 'rgba(255,79,160,.55)';
    g.lineWidth = 1.5;
    g.strokeRect((A - C[0]) * 2, (B - C[1]) * 2, (E - A) * 2, (F - B) * 2);
    g.restore();
    // 스티커만 그린 얼굴 캔버스 → 같은 자리에
    const m = normalizeMakeup(this.mk());
    const fc = (this.fc ||= document.createElement('canvas'));
    fc.width = FW * 2;
    fc.height = FH * 2;
    drawFace(fc, { ...m, stickerAt: at }, { only: ['sticker'] });
    const [X, Y] = faceToDoll(0, 0), [X2, Y2] = faceToDoll(FW, FH);
    g.drawImage(fc, (X - C[0]) * 2, (Y - C[1]) * 2, (X2 - X) * 2, (Y2 - Y) * 2);
  }

  // 화면 점 → 얼굴 좌표
  toFace(e) {
    const r = this.cv.getBoundingClientRect(), C = this.C;
    return dollToFace(C[0] + ((e.clientX - r.left) / r.width) * C[2], C[1] + ((e.clientY - r.top) / r.height) * C[3]);
  }

  bind() {
    const cv = this.cv;
    let drag = null;
    const down = (e) => {
      e.preventDefault();
      cv.setPointerCapture?.(e.pointerId);
      // 스티커를 잡은 자리 그대로 따라오게 (손가락 밑으로 순간 이동 안 함)
      const [x, y] = this.toFace(e), [sx, sy] = stickerAt(normalizeMakeup(this.mk()));
      const near = Math.hypot(x - sx, y - sy) < 60;
      drag = { dx: near ? sx - x : 0, dy: near ? sy - y : 0, at: null };
      move(e);
    };
    const move = (e) => {
      if (!drag) return;
      e.preventDefault();
      const [x, y] = this.toFace(e);
      drag.at = cleanStickerAt([x + drag.dx, y + drag.dy]);
      this.compose(drag.at);
    };
    const up = () => {
      if (!drag) return;
      const at = drag.at;
      drag = null;
      if (at) this.commit(at);
    };
    cv.onpointerdown = down;
    cv.onpointermove = move;
    cv.onpointerup = cv.onpointercancel = up;
  }

  setSize(i) {
    const p = this.panel;
    if ((p.draft.stickerSize || 0) === i) return;
    p.undoStack.push(JSON.parse(JSON.stringify(p.draft)));
    if (p.undoStack.length > 30) p.undoStack.shift();
    if (i) p.draft.stickerSize = i;
    else delete p.draft.stickerSize;
    p.comparing = false;
    p.preview();
    p.render();
  }

  commit(at) {
    const p = this.panel;
    const cur = p.draft.stickerAt || null;
    if (JSON.stringify(cur) === JSON.stringify(at)) return;
    p.undoStack.push(JSON.parse(JSON.stringify(p.draft)));
    if (p.undoStack.length > 30) p.undoStack.shift();
    if (at) p.draft.stickerAt = at;
    else delete p.draft.stickerAt;
    p.comparing = false;
    p.preview();
    p.render();
  }
}
