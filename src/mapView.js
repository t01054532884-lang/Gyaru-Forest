// 🗺️ 큰 마을 지도 (제작자 12/11 "지도에 누가 누구인지·가게가 어디인지 안 보임 → 이름·가게 라벨·바닥 화살표나 길 안내")
// 미니맵을 누르면 열림: 가게 라벨 · 주민(이름·가게) · 같이 있는 친구 닉네임 · 나. 장소나 사람을 누르면 [🧭 길 안내] → 그쪽으로 걸어가고
// 바닥에 화살표(main.js guide)가 남음. [🌍 다른 맵으로] = 예전 월드맵
// 열기: view.open({ map, me:{x,z,rot,look?}, people:()=>[{x,z,name,sub,kind:'npc'|'peer',look?}], onGuide(x,z,label), onWorld(), onClose() })
// 👤 사람 = 얼굴 그림 동그라미 배지 (색 점 대신, 제작자 12/23) — look 이 있으면 avatarArt 얼굴, 그림 오기 전·많을 때는 색 점
//   얼굴은 '나' + 가까운 순 FACE_MAX 명까지 (인형 그림이 한 장씩 그려져서 — 처음 몇 초는 점이었다가 얼굴로)

import { faceUrlOfLook } from './avatarArt.js';
import { isWinter } from './winter.js';

const SIZE = 520;
// 🏪 지도 아이콘 그림 (39번 갸루 스티커 18장, 6a174d4): 지도 아이콘(이모지) → public/map/mm-<id>.webp (128, 흰 다이컷 테두리). 그림이 안 뜨면 이모지 그대로
//  틀: 블랙 원 위에 스티커 (13px·27px 원 있음/없음·더스티 핑크 비교 → 블랙이 작을 때 가장 잘 보임, 12/15) — ICON_BG
//  (map-shop-photo.webp 는 포토 가게가 생기면 '📸' 로 — 스티커가 아직 없음)
const SHOP_ICON = { '💄': 'makeup', '👗': 'wear', '🎀': 'fancy', '💉': 'clinic', '💅': 'nail', '💇': 'hair', '☀️': 'tanning', '🔑': 'realty', '☕': 'cafe', '⛲': 'fountain', '🏠': 'house', '🐶': 'momo',
  '🔥': 'camp-fire', '🏕️': 'camp-base', '🎣': 'camp-fish', '🏪': 'camp-shop', '🛏️': 'camp-hammock', '⭐': 'camp-star' };
export const ICON_BG = '#2b1d27', ICON_SEL = '#ff4fa0';
export const hasShopIcon = (e) => !!SHOP_ICON[e]; // 스티커가 있는 장소 (그림 오기 전엔 빈 원만)
const FACE_MAX = 14;
// 🗺️ 큰 지도 바탕 그림 (관리자팀 12/23) — 그림 세션 public/map/bg-*.webp (1024, 가이드 docs/art-ref/dev2-notes/map-bg)
//  그림 범위 = 가게 아이콘을 다 담는 정사각형 + 여백 7칸 (큰 지도 화면과 같음). 그림이 없거나 늦으면 지금 네모 지도(mini.draw)만
// 겨울(-snow 그림과 같은 isWinter)이 아니면 눈 없는 판 bg-village-plain 을 먼저, 없으면 bg-village (관리자팀 12/23)
const MAP_BG = { plaza: () => (isWinter() ? ['/map/bg-village.webp'] : ['/map/bg-village-plain.webp', '/map/bg-village.webp']), camp: () => ['/map/bg-camp.webp'] };
export function iconBox(map) {
  const ic = map?.mini?.icons || [];
  if (ic.length <= 2) return null;
  const xs = ic.map((i) => i[0]), zs = ic.map((i) => i[1]), pad = 7;
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const h = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) / 2 + pad;
  return { x0: cx - h, x1: cx + h, z0: cz - h, z1: cz + h };
}
const bgImgs = {}; // id → Image(불러오는 중·다 됨) | null(없음)
function bgOf(map, redraw) {
  const srcs = MAP_BG[map?.id]?.();
  if (!srcs) return null;
  let im = bgImgs[map.id];
  if (im === undefined) {
    im = bgImgs[map.id] = new Image();
    im.decoding = 'async';
    let k = 0;
    im.onload = () => redraw?.();
    im.onerror = () => (++k < srcs.length ? (im.src = srcs[k]) : (bgImgs[map.id] = null)); // 없으면 다음 그림
    im.src = srcs[0];
  } else if (im && !im.complete) im.addEventListener('load', () => redraw?.(), { once: true });
  return im && im.complete && im.naturalWidth ? im : null;
}
// 바탕: 네모 지도를 먼저 깔고(그림 밖 바다·숲까지), 그림이 있으면 그 범위에 덮음 — 큰 지도·미니맵 같이 씀
export function drawMapBg(ctx, map, P, sc, redraw) {
  map.mini.draw(ctx, P, sc);
  const im = bgOf(map, redraw), b = im && iconBox(map);
  if (!b) return false;
  const [x, y] = P(b.x0, b.z0), [x2, y2] = P(b.x1, b.z1);
  ctx.drawImage(im, x, y, x2 - x, y2 - y);
  return true;
}
export const MAP_FONT = '"Jua", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif'; // 게임 글꼴 (관리자팀 12/23)
const faceImgs = new Map(); // 코디 JSON → Image | null(그리는 중)
function faceOf(look, redraw) {
  if (!look) return null;
  const key = JSON.stringify(look);
  if (faceImgs.has(key)) {
    const im = faceImgs.get(key);
    return im && im.complete && im.naturalWidth ? im : null;
  }
  faceImgs.set(key, null);
  if (faceImgs.size > 80) faceImgs.delete(faceImgs.keys().next().value);
  faceUrlOfLook(look).then((u) => {
    if (!u) return;
    const im = new Image();
    im.onload = redraw;
    im.src = u;
    faceImgs.set(key, im);
  });
  return null;
}
// 얼굴 동그라미 배지: 흰 테(나 = 핑크 테) + 얼굴 그림
function faceBadge(ctx, im, px, py, r, ring) {
  ctx.save();
  ctx.fillStyle = ring;
  ctx.beginPath();
  ctx.arc(px, py, r + 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(px, py, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(im, px - r, py - r, r * 2, r * 2);
  ctx.restore();
}
const shopImg = {};
export function shopIcon(e, redraw) {
  const id = SHOP_ICON[e];
  if (!id) return null;
  if (!shopImg[id]) {
    const im = new Image();
    im.src = `/map/mm-${id}.webp`;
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
#map-view .mv-head b{font-size:18px;color:#e0307e;display:flex;align-items:center;gap:6px}
#map-view .mv-hic{width:28px;height:28px;object-fit:contain}
#map-view .mv-bic{width:20px;height:20px;object-fit:contain;vertical-align:-4px;margin-right:4px}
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
    const mm = iconBox(map) || map.mini;
    const w = mm.x1 - mm.x0, d = mm.z1 - mm.z0;
    const sc = (this.sc = SIZE / Math.max(w, d));
    const ox = (SIZE - w * sc) / 2, oz = (SIZE - d * sc) / 2;
    this.P = (x, z) => [ox + (x - mm.x0) * sc, oz + (z - mm.z0) * sc];
    const el = document.createElement('div');
    el.id = 'map-view';
    el.innerHTML = `<div class="mv-box"><div class="mv-head"><b><img class="mv-hic" src="/icons/ui-map.webp" alt="" draggable="false">${esc(map.name || '지도')}</b><button data-a="close">✕</button></div>
      <canvas width="${SIZE}" height="${SIZE}"></canvas>
      <div class="mv-info"><span>가고 싶은 가게나 사람을 눌러 봐요</span></div>
      <div class="mv-act"><button data-a="world">다른 맵으로</button><button data-a="close">닫기</button></div></div>`;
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
    document.fonts?.load?.(`bold 15px ${MAP_FONT}`).then(() => this.el && this.draw(), () => {});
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
    for (const [x, z, e, label] of this.map.mini.icons || []) out.push({ x, z, label: label || '', r: 22 });
    for (const p of this.cb.people?.() || []) out.push({ x: p.x, z: p.z, label: p.kind === 'npc' ? `${p.name}${p.sub ? ` (${p.sub})` : ''}` : `친구 ${p.name}`, r: 16 });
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
      ? `<span><b>${esc(best.label)}</b></span><button class="main" data-a="go"><img class="mv-bic" src="/icons/ui-move.webp" alt="" draggable="false">길 안내</button>`
      : '<span>가고 싶은 가게나 사람을 눌러 봐요</span>';
    this.draw();
  }

  draw() {
    if (!this.el) return;
    const ctx = this.cv.getContext('2d');
    const P = this.P;
    ctx.clearRect(0, 0, SIZE, SIZE);
    drawMapBg(ctx, this.map, P, this.sc, () => this.el && this.draw());
    // 좁은 폰에선 캔버스가 줄어 글자가 8~9px로 보임 → 화면에서 12px 이상 되게 키움 (토스 검토 20261217-17)
    const k = SIZE / Math.max(1, this.cv.clientWidth || SIZE), narrow = k > 1.25;
    const label = (t, x, y, size = 15, color = '#7a2a55') => {
      size = Math.max(size, Math.ceil(11 * k));
      ctx.font = `bold ${size}px ${MAP_FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.strokeText(t, x, y);
      ctx.fillStyle = color;
      ctx.fillText(t, x, y);
    };
    // 가게 이름: 커진 글자가 옆 가게와 겹치면 위로 옮기고, 그래도 겹치면 작게 (좁은 폰)
    const placed = [];
    const hit = (r) => placed.some((q) => r.x < q.x + q.w && q.x < r.x + r.w && r.y < q.y + q.h && q.y < r.y + r.h);
    const shopLabel = (t, px, py) => {
      const size = Math.max(15, Math.ceil(12.5 * k));
      for (const sz of [size, Math.ceil(11 * k)]) {
        ctx.font = `bold ${sz}px ${MAP_FONT}`;
        const w = ctx.measureText(t).width + 6, x = Math.min(SIZE - w / 2 - 2, Math.max(w / 2 + 2, px));
        for (const y of [py + 22, py - 22 - sz]) {
          const r = { x: x - w / 2, y, w, h: sz + 2 };
          if (!hit(r)) { placed.push(r); return label(t, x, y, sz); }
        }
      }
      label(t, px, py + 22, Math.ceil(11 * k));
    };
    // 그리는 순서 (관리자팀 12/23: 얼굴이 모여도 가게 배지·이름이 보이게): 주민·친구(70% 크기) → 나 → 가게 배지 → 가게 이름·'나' 글씨
    // (주민 = 보라, 친구 = 하늘)
    const fk = Math.min(1.35, Math.max(1, k)); // 좁은 폰에선 얼굴 배지도 조금 크게 (글자처럼)
    const meNow = this.me?.();
    const redraw = () => this.el && this.draw();
    const ppl = (this.cb.people?.() || []).map((p) => ({ p, d: meNow ? Math.hypot(p.x - meNow.x, p.z - meNow.z) : 0 }));
    const faced = new Set(ppl.slice().sort((a, b) => a.d - b.d).slice(0, FACE_MAX).map((q) => q.p));
    for (const { p } of ppl) {
      const [px, py] = P(p.x, p.z);
      const fim = faced.has(p) && faceOf(p.look, redraw);
      if (fim) {
        faceBadge(ctx, fim, px, py, 9 * fk, p.kind === 'npc' ? '#b48cff' : '#5ec8ff'); // '나'(16)만 크게, 주민·친구는 70%
        if (!narrow) label(p.name, px, py - 12 - 11 * fk, 12, p.kind === 'npc' ? '#5a3a9a' : '#1a6a9a');
        continue;
      }
      ctx.fillStyle = p.kind === 'npc' ? '#b48cff' : '#5ec8ff';
      ctx.strokeStyle = '#3a2a33';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (!narrow) label(p.name, px, py - 22, 13, p.kind === 'npc' ? '#5a3a9a' : '#1a6a9a'); // 좁으면 사람 이름은 눌러서 보기 (가게 이름과 겹침)
    }
    let meLabel = null;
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
      const fim = faceOf(me.look, redraw);
      if (fim) {
        faceBadge(ctx, fim, px, py, 16 * fk, '#ff4fa0');
        meLabel = [px, py + 4 + 17 * fk];
      } else {
        ctx.fillStyle = '#ff4fa0';
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(px, py, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        meLabel = [px, py + 12];
      }
    }
    // 가게 배지 (이름은 '나' 다음에 맨 위로)
    const shopNames = [];
    for (const [x, z, e, name] of this.map.mini.icons || []) {
      const [px, py] = P(x, z);
      const on = this.sel && this.sel.x === x && this.sel.z === z;
      const im = shopIcon(e, () => this.draw());
      ctx.fillStyle = im || SHOP_ICON[e] ? ICON_BG : on ? '#ffe08a' : 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.arc(px, py, 20, 0, Math.PI * 2);
      ctx.fill();
      if (on) {
        ctx.strokeStyle = ICON_SEL;
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      if (im) ctx.drawImage(im, px - 17, py - 17, 34, 34);
      else if (!SHOP_ICON[e]) {
        ctx.font = '24px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(e, px, py + 1);
      }
      if (name) shopNames.push([name, px, py]);
    }
    for (const s of shopNames) shopLabel(...s);
    if (meLabel) label('나', meLabel[0], meLabel[1], 14, '#e0307e'); // '나' 글씨는 맨 위
  }
}
