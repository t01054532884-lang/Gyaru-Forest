// 미니맵(오른쪽 위) + 월드맵 창 + 텔레포트 카운트다운
import { MAP_INFO, MAP_ORDER, MAP_COUNTED } from './maps.js';
import { PLAZA_SERVER } from './config.js';
import { shopIcon, hasShopIcon, ICON_BG, drawMapBg } from './mapView.js';
import { gi } from './icons.js';
// 미니맵 이름 앞 그림 (이모지 대신 · 관리자팀 12/18) — id 가 없으면 이름으로
const MAP_ICON = { room: 'ui-home', plaza: 'ui-village', camp: 'map-icon-camp-fire', '내 방': 'ui-home', '마을': 'ui-village', '힐링캠프': 'map-icon-camp-fire' };
// 🏠 내 방 미니맵 표시 (라벨 없는 🎀 자리) = mm-room 하트 핀 스티커 (41d1322)
const roomPin = new Image();
roomPin.src = '/icons/mm-room.webp';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// 맵마다 지금 있는 사람 수 (실패하면 null → 숫자 안 보임). 30초 동안은 다시 안 물어봄
const countCache = new Map();
async function mapCount(id) {
  const c = countCache.get(id);
  if (c && performance.now() - c.t < 30000) return c.n;
  try {
    const r = await fetch(`${PLAZA_SERVER}/channels?map=${id}`, { signal: AbortSignal.timeout?.(4000) });
    if (!r.ok) throw new Error(r.status);
    const j = await r.json();
    const n = (j.channels || []).reduce((a, ch) => a + (ch.n || 0), 0);
    countCache.set(id, { n, t: performance.now() });
    return n;
  } catch {
    return null;
  }
}

const $ = (id) => document.getElementById(id);
const SIZE = 240; // 캔버스 내부 해상도 (CSS로 줄여서 선명하게)

export class Minimap {
  constructor(onClick) {
    this.canvas = $('minimap');
    this.ctx = this.canvas.getContext('2d');
    this.bg = document.createElement('canvas');
    this.bg.width = this.bg.height = SIZE;
    this.frame = 0;
    $('minimap-btn').onclick = onClick;
  }

  setMap(map) {
    this.map = map;
    const mm = map.mini;
    const w = mm.x1 - mm.x0, d = mm.z1 - mm.z0;
    this.sc = SIZE / Math.max(w, d);
    const ox = (SIZE - w * this.sc) / 2, oz = (SIZE - d * this.sc) / 2;
    this.P = (x, z) => [ox + (x - mm.x0) * this.sc, oz + (z - mm.z0) * this.sc];
    const ctx = this.bg.getContext('2d');
    ctx.clearRect(0, 0, SIZE, SIZE);
    drawMapBg(ctx, map, this.P, this.sc, () => this.map === map && this.setMap(map)); // 큰 지도 바탕 그림을 줄여 같이 씀 (없으면 네모 지도)
    ctx.font = '26px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // 🏪 장소는 큰 지도와 같은 갸루 스티커(mm-*.webp, 39번) + 블랙 원 — 그림이 늦게 오면 다시 그림, 없으면 흰 원 + 이모지 (라벨 없는 방 🎀 등은 이모지)
    for (const [x, z, e, label] of mm.icons) {
      const [px, py] = this.P(x, z);
      if (!label && e === '🎀') {
        if (roomPin.complete && roomPin.naturalWidth) ctx.drawImage(roomPin, px - 17, py - 20, 34, 34);
        else roomPin.addEventListener('load', () => this.map === map && this.setMap(map), { once: true });
        continue;
      }
      const im = label && shopIcon(e, () => { if (this.map === map && !this._re) { this._re = true; requestAnimationFrame(() => { this._re = false; if (this.map === map) this.setMap(map); }); } });
      ctx.fillStyle = im || hasShopIcon(e) ? ICON_BG : 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(px, py, 17, 0, Math.PI * 2);
      ctx.fill();
      if (im) ctx.drawImage(im, px - 14.5, py - 14.5, 29, 29);
      else if (!hasShopIcon(e)) ctx.fillText(e, px, py + 1); // 스티커가 있는 곳은 그림이 올 때까지 빈 원 (이모지 깜빡임 ✕)
    }
    $('minimap-name').innerHTML = `${gi(MAP_ICON[map.id] || MAP_ICON[map.name], '')} ${esc(map.name)}`; // 이모지 → 그림 (관리자팀 12/18)
    this.frame = 0;
  }

  update(pos, rotY) {
    if (this.frame++ % 4) return; // 4프레임에 한 번만 다시 그림
    const ctx = this.ctx;
    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.drawImage(this.bg, 0, 0);
    // 주민(보라)·친구(하늘) 점 — 이름은 큰 지도에서 (제작자 12/11)
    const dots = this.map.mini.dots ? this.map.mini.dots() : (this.people?.() || []).map((p) => [p.x, p.z, p.kind === 'npc' ? '#b48cff' : '#5ec8ff']);
    if (dots.length) {
      for (const [x, z, c] of dots) {
        const [px, py] = this.P(x, z);
        ctx.fillStyle = c;
        ctx.strokeStyle = '#3a2a33';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    // 내 위치: 바라보는 방향 삼각형 + 핑크 점
    const [px, py] = this.P(pos.x, pos.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-rotY + Math.PI);
    ctx.fillStyle = 'rgba(255,79,160,0.55)';
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(-11, -6);
    ctx.lineTo(11, -6);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ff4fa0';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(px, py, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

// 월드맵 창 + 5초 카운트다운
export class TravelUI {
  constructor({ onPick, onClose, onCancel }) {
    $('wm-close').onclick = onClose;
    $('tp-cancel').onclick = onCancel;
    this.onPick = onPick;
  }

  open(curId) {
    const list = $('wm-list');
    list.innerHTML = '';
    for (const id of MAP_ORDER) {
      const info = MAP_INFO[id];
      const b = document.createElement('button');
      b.className = 'wm-card' + (id === curId ? ' here' : '');
      b.innerHTML = `<span class="wm-emo">${info.art ? `<img src="${info.art}" alt="">` : info.emoji}</span><span class="wm-txt"><b>${info.name}</b><small>${info.desc}<span class="wm-n"></span></small></span>${id === curId ? '<span class="wm-here">지금 여기</span>' : '<span class="wm-go">이동 ✨</span>'}`;
      if (MAP_COUNTED.has(id)) mapCount(id).then((n) => { if (n != null) b.querySelector('.wm-n').textContent = ` · 지금 ${n}명`; });
      b.disabled = id === curId;
      b.onclick = () => this.onPick(id);
      list.appendChild(b);
    }
    $('worldmap').classList.remove('hidden');
  }

  close() {
    $('worldmap').classList.add('hidden');
  }

  showCountdown(id) {
    const nm = MAP_INFO[id].name;
    const c = nm.charCodeAt(nm.length - 1) - 0xac00;
    const ro = c >= 0 && c < 11172 && c % 28 !== 0 && c % 28 !== 8 ? '으로' : '로'; // 받침 있으면 '으로'
    $('tp-text').textContent = `${MAP_INFO[id].emoji} ${nm}${ro} 텔레포트까지`;
    $('tp-banner').classList.remove('hidden');
    // 도착할 맵 카드 (기획 24-3-4: 카운트다운은 그대로, 위에 도착 맵을 띄움)
    const info = MAP_INFO[id];
    $('tp-card-emo').innerHTML = info.art ? `<img src="${info.art}" alt="">` : info.emoji;
    $('tp-card-name').textContent = info.name;
    $('tp-card-desc').textContent = info.desc;
    $('tp-card').classList.remove('hidden');
    document.body.classList.add('tp-on');
    this.last = null;
  }

  setCount(n) {
    if (n === this.last) return;
    this.last = n;
    const el = $('tp-count');
    el.textContent = n;
    el.classList.remove('pop');
    void el.offsetWidth; // 숫자 바뀔 때마다 통통 애니메이션 다시
    el.classList.add('pop');
  }

  hideCountdown() {
    $('tp-banner').classList.add('hidden');
    $('tp-card').classList.add('hidden');
    document.body.classList.remove('tp-on');
  }
}
