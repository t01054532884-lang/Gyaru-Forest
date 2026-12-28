// 📸 방 사진 모드 (기획 14번 1-1 · 18번 Top ④ · 튜토리얼 3단계)
// - 구도: 방 전체 / 캐릭터 가까이 (2단계) · 세로 4:5 (800×1000)
// - 포즈: 지금은 표정 3가지(기본·웃음·윙크) — 포즈 8종 그림이 오면 같은 자리에 추가
// - 스티커 최대 5개(눌러서 넣고 끌어서 옮김, 다시 누르면 빼기) · 글 한 줄 30자
// - 이름표·말풍선·UI 는 자동으로 빠짐 (방 그림 + 내 캐릭터만). 남의 방에서도 내 캐릭터만
// - 저장: [💾 저장] = 이 기기 보관함(최근 12장) + 첫 방 사진 보상(first_roomshot) · [📱 폰에 저장] = PNG 내려받기
//         [➕ 스토리로 공유] 는 스토리 화면이 생기면 (기능 스위치 storyShare)
import { roomSnapshot } from './room2d.js';
import { renderDoll, BIG } from './paperdoll.js';
import { on } from './features.js';
import { A51 } from './avatar51Flag.js';

const W = 800, H = 1000;
// 🖼️ 스티커 = 그림 (제작자 12/23: fillText 이모지 X) — 그림 세션 public/icons/ph-<id>.webp 가 오면 그걸, 없으면 지금 있는 그림
const STICKERS = [
  ['heart', '/icons/ui-heart.webp'], ['sparkle', '/icons/ui-buff-sparkle.webp'], ['ribbon', '/icons/ui-tab-groups.webp'], ['star', '/icons/ui-star7.webp'], ['flower', '/icons/item-tulip.webp'],
  ['lip', '/ui/sticker-lip.webp'], ['bear', '/ui/sticker-bear.webp'], ['crown', '/icons/ui-official.webp'], ['strawberry', '/icons/item-strawberry.webp'], ['nail', '/ui/sticker-nail.webp'],
].map(([id, fb]) => ({ id, srcs: [`/icons/ph-${id === 'lip' ? 'lipstick' : id}.webp`, fb] }));
const LOGO_HEART = ['/icons/ph-logo-heart.webp', '/icons/ui-heart.webp'];
const IMG = new Map(); // 주소 목록 → 불린 Image (앞 주소가 없으면 다음 주소)
function loadArt(srcs) {
  const k = srcs.join('|');
  if (!IMG.has(k)) IMG.set(k, (async () => {
    for (const src of srcs) {
      const im = new Image();
      im.src = src;
      try { await im.decode(); if (im.naturalWidth) return im; } catch { /* 다음 주소 */ }
    }
    return null;
  })());
  return IMG.get(k);
}
const art = {}; // 불린 그림 (draw 에서 바로 씀)
const artReady = () => Promise.all([...STICKERS.map((k) => loadArt(k.srcs).then((im) => (art[k.id] = im))), loadArt(LOGO_HEART).then((im) => (art.logo = im))]);
const stickerSrc = (k) => art[k.id]?.src || k.srcs[1];
const POSES = [['basic', '🙂 기본'], ['smile', '😊 웃음'], ['wink', '😉 윙크'], ...(A51 ? [['heart', '💗 심쿵'], ['tongue', '😝 메롱']] : [])]; // 심쿵·메롱 = 새 캐릭터 그림만 있음 (제작자 12/29)
const KEY = 'garu-roomshots-v1';

export class PhotoMode {
  constructor(game) {
    this.game = game;
    this.el = null;
  }

  async open({ getMe, onSaved } = {}) {
    if (this.el) return;
    this.getMe = getMe;
    this.onSaved = onSaved;
    this.st = { frame: 'room', expr: 'smile', stickers: [], text: '' };
    const el = document.createElement('div');
    el.id = 'photo-mode';
    el.innerHTML = `
      <div class="ph-stage"><canvas width="${W}" height="${H}"></canvas><div class="ph-wait">사진 준비 중…</div></div>
      <div class="ph-side">
        <div class="ph-head"><b>📸 방 사진</b><button class="x" data-a="close">✕</button></div>
        <div class="ph-sec">구도</div>
        <div class="ph-row" data-g="frame"><button data-v="room">🏠 방 전체</button><button data-v="close">💗 가까이</button></div>
        <div class="ph-sec">표정</div>
        <div class="ph-row" data-g="expr">${POSES.map(([v, n]) => `<button data-v="${v}">${n}</button>`).join('')}</div>
        <div class="ph-sec">스티커 <small>(최대 5개 · 사진 위에서 끌어 옮기기, 눌러서 빼기)</small></div>
        <div class="ph-row ph-stk">${STICKERS.map((k) => `<button data-s="${k.id}"><img class="ph-sic" src="${stickerSrc(k)}" alt="" draggable="false"></button>`).join('')}</div>
        <div class="ph-sec">한 줄 글</div>
        <input class="ph-text" maxlength="30" placeholder="오늘의 한 줄 (30자)" />
        <div class="ph-act">
          <button class="main" data-a="save">💾 저장</button>
          <button data-a="phone">📱 폰에 저장</button>
          ${on('storyShare') ? '<button data-a="story">➕ 스토리로 공유</button>' : ''}
        </div>
        <div class="ph-msg"></div>
      </div>`;
    document.body.appendChild(el);
    this.el = el;
    document.body.classList.add('photo-open');
    this.cv = el.querySelector('canvas');
    this.msg = (t) => (el.querySelector('.ph-msg').textContent = t);
    el.onclick = (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      const g = e.target.closest('[data-g]')?.dataset.g;
      const v = e.target.closest('[data-v]')?.dataset.v;
      const s = e.target.closest('[data-s]')?.dataset.s;
      if (a === 'close') return this.close();
      if (a === 'save') return this.save();
      if (a === 'phone') return this.download();
      if (a === 'story') return this.share();
      if (g && v) {
        this.st[g] = v;
        this.compose(g === 'expr' || g === 'frame');
      }
      if (s) {
        if (this.st.stickers.length >= 5) return this.msg('스티커는 5개까지예요');
        this.st.stickers.push({ s, x: W / 2 + (Math.random() - 0.5) * 300, y: H * 0.3 + (Math.random() - 0.5) * 200 });
        this.draw();
      }
    };
    const text = el.querySelector('.ph-text');
    text.oninput = () => {
      this.st.text = text.value.slice(0, 30);
      this.draw();
    };
    this.bindDrag();
    this.marks();
    this.artReady = artReady().then(() => {
      this.el?.querySelectorAll('.ph-stk [data-s]').forEach((b) => { const im = art[b.dataset.s]; if (im) b.querySelector('img').src = im.src; });
      this.draw();
    });
    await this.compose(true);
  }

  marks() {
    this.el.querySelectorAll('[data-g]').forEach((row) => row.querySelectorAll('[data-v]').forEach((b) => b.classList.toggle('on', this.st[row.dataset.g] === b.dataset.v)));
  }

  // 바탕(방 + 캐릭터) 만들기 — 구도·포즈가 바뀔 때만
  async compose(rebuild) {
    this.marks();
    if (rebuild || !this.base) {
      const my = ++this.seq || (this.seq = 1);
      this.el.querySelector('.ph-wait').style.display = '';
      const me = this.getMe();
      const close = this.st.frame === 'close';
      // 가까이: 방 그림엔 사람 없이, 큰 정면 캐릭터를 앞에 / 방 전체: 방 안 자리에 작은 캐릭터
      const snap = await roomSnapshot(close ? [] : [{ key: 'me', x: me.x, z: me.z, outfit: me.outfit, expr: this.st.expr }]);
      let doll = null;
      if (close) {
        doll = document.createElement('canvas');
        doll.width = BIG.w;
        doll.height = BIG.h;
        await renderDoll(doll, me.outfit, { size: 'big', expr: this.st.expr });
      }
      if (my !== this.seq || !this.el) return;
      const b = document.createElement('canvas');
      b.width = W;
      b.height = H;
      const g = b.getContext('2d');
      g.fillStyle = '#ffd6e2';
      g.fillRect(0, 0, W, H);
      const [sw, sh] = snap.size;
      if (!close) {
        // 4:5 로 가운데 자르기 (방 그림은 정사각)
        const cw = (sh * W) / H;
        g.drawImage(snap.canvas, (sw - cw) / 2, 0, cw, sh, 0, 0, W, H);
      } else {
        // 캐릭터 서 있는 곳 둘레를 크게 + 살짝 흐리게, 앞에 큰 캐릭터
        const [px, py] = snap.cellToPx(me.x, me.z);
        const cw = sw * 0.62, ch = (cw * H) / W;
        const sx = Math.max(0, Math.min(sw - cw, px - cw / 2)), sy = Math.max(0, Math.min(sh - ch, py - ch * 0.75));
        g.filter = 'blur(2px) brightness(1.04)';
        g.drawImage(snap.canvas, sx, sy, cw, ch, 0, 0, W, H);
        g.filter = 'none';
        const dh = H * 0.92, dw = (dh * BIG.w) / BIG.h;
        g.drawImage(doll, (W - dw) / 2, H - dh + H * 0.02, dw, dh);
        // ✨ 반짝 피부 (온천 간 날, 기획 24-4): 캐릭터를 밝게 한 번 더 겹치고 얼굴 둘레에 반짝이
        const st = this.game.state;
        if (st.glowDay && st.glowDay === st.day) {
          g.save();
          g.globalCompositeOperation = 'screen';
          g.globalAlpha = 0.3;
          g.filter = 'blur(6px) brightness(1.3)';
          g.drawImage(doll, (W - dw) / 2, H - dh + H * 0.02, dw, dh);
          g.restore();
          g.save();
          g.fillStyle = '#ffe47a';
          g.shadowColor = '#ffffff';
          g.shadowBlur = W / 40;
          const cx = W / 2, cy = H - dh + H * 0.02 + dh * 0.3;
          for (const [ox, oy, r] of [[-0.22, -0.06, 15], [0.2, -0.11, 12], [0.25, 0.06, 8], [-0.19, 0.1, 9], [0.06, -0.2, 8]]) {
            const x = cx + ox * W, y = cy + oy * H, rs = r * (W / 360);
            g.beginPath();
            for (let k = 0; k < 8; k++) { const rr = k % 2 ? rs * 0.28 : rs; const aa = (k / 8) * Math.PI * 2; g.lineTo(x + Math.cos(aa) * rr, y + Math.sin(aa) * rr); }
            g.fill();
          }
          g.restore();
        }
      }
      this.base = b;
      this.el.querySelector('.ph-wait').style.display = 'none';
    }
    this.draw();
  }

  // 바탕 + 스티커 + 글
  draw() {
    if (!this.base) return;
    const g = this.cv.getContext('2d');
    g.clearRect(0, 0, W, H);
    g.drawImage(this.base, 0, 0);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const SZ = 96;
    for (const k of this.st.stickers) {
      const im = art[k.s];
      if (!im) continue; // 그림이 아직 안 불렸으면 다음 draw 때 (저장 전엔 artReady 를 기다림)
      const sc = SZ / Math.max(im.naturalWidth, im.naturalHeight);
      const w = im.naturalWidth * sc, h = im.naturalHeight * sc;
      g.drawImage(im, k.x - w / 2, k.y - h / 2, w, h);
    }
    if (this.st.text) {
      g.font = 'bold 40px sans-serif';
      const tw = g.measureText(this.st.text).width + 48;
      g.fillStyle = 'rgba(255,255,255,0.88)';
      g.beginPath();
      g.roundRect(W / 2 - tw / 2, H - 110, tw, 70, 35);
      g.fill();
      g.fillStyle = '#e0307e';
      g.fillText(this.st.text, W / 2, H - 74);
    }
    // 작은 표시 (게임 이름)
    g.font = 'bold 22px sans-serif';
    g.textAlign = 'right';
    g.fillStyle = 'rgba(255,255,255,0.85)';
    const hs = 26, hx = W - 18 - hs; // 하트 = 그림 (글 오른쪽)
    g.fillText('갸루 빌리지', art.logo ? hx - 6 : W - 18, 28);
    if (art.logo) g.drawImage(art.logo, hx, 28 - hs / 2, hs, hs);
  }

  bindDrag() {
    const pt = (e) => {
      const r = this.cv.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
    };
    let drag = null;
    this.cv.addEventListener('pointerdown', (e) => {
      const [x, y] = pt(e);
      const i = this.st.stickers.findLastIndex((k) => Math.hypot(k.x - x, k.y - y) < 50);
      if (i < 0) return;
      drag = { i, moved: false };
      this.cv.setPointerCapture(e.pointerId);
    });
    this.cv.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const [x, y] = pt(e);
      Object.assign(this.st.stickers[drag.i], { x, y });
      drag.moved = true;
      this.draw();
    });
    this.cv.addEventListener('pointerup', () => {
      if (drag && !drag.moved) this.st.stickers.splice(drag.i, 1); // 누르기만 하면 빼기
      drag = null;
      this.draw();
    });
  }

  // 저장 전: 스티커·하트 그림이 다 불린 뒤 한 번 더 그림
  async settle() {
    await this.artReady;
    this.draw();
  }

  async save() {
    await this.settle();
    const url = this.cv.toDataURL('image/jpeg', 0.82);
    try {
      const list = JSON.parse(localStorage.getItem(KEY) || '[]');
      list.unshift({ at: Date.now(), url });
      localStorage.setItem(KEY, JSON.stringify(list.slice(0, 12)));
    } catch {
      return this.msg('저장 공간이 가득 찼어요 — 📱 폰에 저장을 써 주세요');
    }
    // 저장하면 창을 닫고 알려 줌 (12/17 둘러보기: 저장 뒤 창이 그대로라 나갈 곳을 못 찾음)
    this.close();
    this.game.toast?.('저장했어요! 폰 → 사진첩에서 다시 볼 수 있어요');
    this.onSaved?.();
  }

  // ➕ 스토리로 공유 (방 사진 = 룸 스토리, 하루 10장) — home.js StoryUI
  async share() {
    const st = this.game.home?.stories;
    if (!st || !this.game.net?.ws) return this.msg('스토리는 서버에 연결되면 올릴 수 있어요');
    this.msg('스토리에 올리는 중…');
    await this.settle();
    const ok = await st.shareRoomShot(this.cv.toDataURL('image/jpeg', 0.9));
    this.msg(ok ? '➕ 스토리에 올렸어요!' : '');
    if (ok) this.onSaved?.();
  }

  async download() {
    await this.settle();
    const a = document.createElement('a');
    a.download = `gyaru-village-${new Date().toISOString().slice(0, 10)}.png`;
    a.href = this.cv.toDataURL('image/png');
    a.click();
    this.msg('📱 내려받았어요');
    this.onSaved?.();
  }

  close() {
    this.el?.remove();
    this.el = null;
    this.base = null;
    document.body.classList.remove('photo-open');
  }
}
