// 🗺️ 큰 마을 지도 (제작자 12/11 "지도에 누가 누구인지·가게가 어디인지 안 보임 → 이름·가게 라벨·바닥 화살표나 길 안내")
// 미니맵을 누르면 열림: 가게 라벨 · 주민(이름·가게) · 같이 있는 친구 닉네임 · 나. 장소나 사람을 누르면 [🧭 길 안내] → 그쪽으로 걸어가고
// 바닥에 화살표(main.js guide)가 남음. [🌍 다른 맵으로] = 예전 월드맵
// 열기: view.open({ map, me:{x,z,rot}, people:()=>[{x,z,name,sub,kind:'npc'|'peer'}], onGuide(x,z,label), onWorld(), onClose() })

const SIZE = 520;
// 🏪 가게 아이콘 그림 (24번 M-4): 지도 아이콘(이모지) → public/map/map-shop-<id>.webp. 그림이 안 뜨면 이모지 그대로
//  (map-shop-photo 는 포토 가게가 생기면 '📸' 로 씀)
const SHOP_ICON = { '💄': 'makeup', '👗': 'wear', '🎀': 'fancy', '💉': 'clinic', '💅': 'nail', '💇': 'hair', '☀️': 'tanning', '🔑': 'realty', '☕': 'cafe', '📸': 'photo' };
const shopImg = {};
export function shopIcon(e, redraw) {
  const id = SHOP_ICON[e];
  if (!id) return null;
  if (!shopImg[id]) {
    const im = new Image();
    im.src = `/map/map-shop-${id}.webp`;
    shopImg[id] = im;
  }
  const im = shopImg[id];
  if (im.complete && im.naturalWidth) return im;
  if (redraw) im.addEventListener('load', redraw, { once: true }); // 큰 지도·미니맵 둘 다 다시 그림
  return null;
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const CSS = `
#map-view{position:fixed;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;background:rgba(60,20,45,.35)}
#map-view .mv-box{display:flex;flex-direction:column;gap:8px;background:#fff7fb;border:3px solid #ff9ec4;border-radius:22px;padding:12px;width:min(560px,96vw);max-height:96vh;box-sizing:border-box}
#map-view .mv-head{display:flex;align-items:center;justify-content:space-between}
#map-view .mv-head b{font-size:18px;color:#e0307e}
#map-view canvas{width:100%;height:auto;max-height:66vh;aspect-ratio:1;object-fit:contain;border-radius:16px;background:#8fdcff;cursor:pointer;touch-action:manipulation}
#map-view .mv-info{min-height:40px;display:flex;align-items:center;gap:8px;font-size:14px;color:#7a3a5a;background:#fff;border:2px dashed #ffc4dd;border-radius:14px;padding:6px 10px}
#map-view .mv-info span{flex:1}
#map-view button{border:none;border-radius:999px;padding:8px 13px;font-weight:700;cursor:pointer;background:#ffe3ef;color:#c0306e}
#map-view button.main{background:#ff4fa0;color:#fff}
#map-view .mv-act{display:flex;gap:8px;justify-content:space-between}
`;

export class MapView {
  constructor() {
    this.el = null;
  }

  get isOpen() {
    return !!this.el;
  }

  open({ map, me, people, onGuide, onWorld, onClose }) {
    if (this.el || !map?.mini) return;
    if (!document.getElementById('map-view-css')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'map-view-css', textContent: CSS }));
    this.cb = { people, onGuide, onWorld, onClose };
    this.map = map;
    this.me = me;
    this.sel = null;
    // 가게 아이콘이 있는 데만 크게 (미니맵 전체 범위는 바다까지라 너무 작음)
    const ic = map.mini.icons || [];
    const mm = ic.length > 2
      ? (() => {
          const xs = ic.map((i) => i[0]), zs = ic.map((i) => i[1]), pad = 7;
          const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
          const h = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) / 2 + pad;
          return { x0: cx - h, x1: cx + h, z0: cz - h, z1: cz + h };
        })()
      : map.mini;
    const w = mm.x1 - mm.x0, d = mm.z1 - mm.z0;
    const sc = (this.sc = SIZE / Math.max(w, d));
    const ox = (SIZE - w * sc) / 2, oz = (SIZE - d * sc) / 2;
    this.P = (x, z) => [ox + (x - mm.x0) * sc, oz + (z - mm.z0) * sc];
    const el = document.createElement('div');
    el.id = 'map-view';
    el.innerHTML = `<div class="mv-box"><div class="mv-head"><b>${esc(map.emoji || '🗺️')} ${esc(map.name || '지도')}</b><button data-a="close">✕</button></div>
      <canvas width="${SIZE}" height="${SIZE}"></canvas>
      <div class="mv-info"><span>가고 싶은 가게나 사람을 눌러 봐요 💖</span></div>
      <div class="mv-act"><button data-a="world">🌍 다른 맵으로</button><button data-a="close">닫기</button></div></div>`;
    document.body.appendChild(el);
    this.el = el;
    this.cv = el.querySelector('canvas');
    this.cv.onclick = (e) => this.tap(e);
    el.onclick = (e) => {
      if (e.target === el) return this.close();
      const a = e.target.closest('button')?.dataset.a;
      if (a === 'close') this.close();
      else if (a === 'world') {
        this.close();
        this.cb.onWorld?.();
      } else if (a === 'go' && this.sel) {
        const s = this.sel;
        this.close();
        this.cb.onGuide?.(s.x, s.z, s.label);
      }
    };
    this.draw();
    this.timer = setInterval(() => this.draw(), 500); // 사람들이 움직이니까 0.5초마다
  }

  close() {
    if (!this.el) return;
    clearInterval(this.timer);
    this.el.remove();
    this.el = null;
    this.cb.onClose?.();
  }

  // 누를 수 있는 것: 가게(아이콘) + 사람
  spots() {
    const out = [];
    for (const [x, z, e, label] of this.map.mini.icons || []) out.push({ x, z, label: `${e} ${label || ''}`.trim(), r: 22 });
    for (const p of this.cb.people?.() || []) out.push({ x: p.x, z: p.z, label: p.kind === 'npc' ? `${p.name}${p.sub ? ` (${p.sub})` : ''}` : `👭 ${p.name}`, r: 16 });
    return out;
  }

  tap(e) {
    const r = this.cv.getBoundingClientRect();
    const k = SIZE / r.width;
    const mx = (e.clientX - r.left) * k, my = (e.clientY - r.top) * k;
    let best = null, bd = 1e9;
    for (const s of this.spots()) {
      const [px, py] = this.P(s.x, s.z);
      const dd = Math.hypot(px - mx, py - my);
      if (dd < s.r + 12 && dd < bd) ((best = s), (bd = dd));
    }
    this.sel = best;
    const info = this.el.querySelector('.mv-info');
    info.innerHTML = best
      ? `<span><b>${esc(best.label)}</b></span><button class="main" data-a="go">🧭 길 안내</button>`
      : '<span>가고 싶은 가게나 사람을 눌러 봐요 💖</span>';
    this.draw();
  }

  draw() {
    if (!this.el) return;
    const ctx = this.cv.getContext('2d');
    const P = this.P;
    ctx.clearRect(0, 0, SIZE, SIZE);
    this.map.mini.draw(ctx, P, this.sc);
    const label = (t, x, y, size = 15, color = '#7a2a55') => {
      ctx.font = `bold ${size}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.strokeText(t, x, y);
      ctx.fillStyle = color;
      ctx.fillText(t, x, y);
    };
    // 사람 먼저 (가게 라벨이 위에 오게) (주민 = 보라, 친구 = 하늘)
    for (const p of this.cb.people?.() || []) {
      const [px, py] = P(p.x, p.z);
      ctx.fillStyle = p.kind === 'npc' ? '#b48cff' : '#5ec8ff';
      ctx.strokeStyle = '#3a2a33';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      label(p.name, px, py - 26, 13, p.kind === 'npc' ? '#5a3a9a' : '#1a6a9a');
    }
    // 가게
    for (const [x, z, e, name] of this.map.mini.icons || []) {
      const [px, py] = P(x, z);
      const on = this.sel && this.sel.x === x && this.sel.z === z;
      ctx.fillStyle = on ? '#ffe08a' : 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.arc(px, py, 20, 0, Math.PI * 2);
      ctx.fill();
      if (on) {
        ctx.strokeStyle = '#ff4fa0';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      const im = shopIcon(e, () => this.draw());
      if (im) ctx.drawImage(im, px - 19, py - 19, 38, 38);
      else {
        ctx.font = '24px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(e, px, py + 1);
      }
      if (name) label(name, px, py + 22);
    }
    // 나
    const me = this.me?.();
    if (me) {
      const [px, py] = P(me.x, me.z);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-me.rot + Math.PI);
      ctx.fillStyle = 'rgba(255,79,160,0.6)';
      ctx.beginPath();
      ctx.moveTo(0, -28);
      ctx.lineTo(-12, -6);
      ctx.lineTo(12, -6);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#ff4fa0';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(px, py, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      label('나', px, py + 12, 14, '#e0307e');
    }
  }
}
