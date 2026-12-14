// 🌷 가든 2D 아이소 화면 (관리자팀 12/14: 3D 베란다 → 방(room2d)처럼 2D) — gardenUI 가 열고 닫음
// - 화분 20칸 자리를 한 화면에: 열린 화분 · 다음 넓히기 칸(🔒 + 넓히기 팻말) · 그 뒤 칸(흐리게)
// - 화분 상태는 그림: 빈 화분 / 심음(새싹) / 자라는 중 / 다 자람(살랑 + ✨) / 물 필요(💧)
// - 화면 크기: PC 는 오른쪽 패널(404px) 왼쪽, 폰(≤760px)은 아래 시트(52vh) 위 — 화분 묶음이 빈 곳에 꽉 차게 맞춤
// ⚠️ 그림이 오기 전 임시: 바닥 = 벚꽃 방 12칸 그림, 화분 = 거리 화단(st-planter), 식물 = 작물 아이콘/이모지
//    그림이 오면 ART 의 경로만 바꾸면 됨 (그림 목록·규칙: 공유 폴더 dev1-garden-art-spec.md)
import { GARDEN_CROPS, GARDEN_RULES as R } from './garden.js';
import { itemIcon } from './icons.js';

const ART = {
  bg: '/room2d/room-shell-cherry-blossom-12.webp', // 1536×1536, 바닥 12칸: 꼭짓점 (764,525), 칸 100.6×54.9
  pot: '/city/st-planter.webp', // 512×320 (흙 담긴 빈 화분)
  sign: '/camp/sign-board.webp', // 넓히기 팻말
};
const ORIGIN = [764, 525], TW = 100.6, TH = 54.9;
const iso = (x, z) => [ORIGIN[0] + ((x - z) * TW) / 2, ORIGIN[1] + ((x + z) * TH) / 2];

// 칸 자리: 바닥 마름모 가운데(iso(6,6))에 화면 가로줄 5칸 × 4줄 — 앞을 보는 화분 그림이라 가로줄이 깔끔함
// 단계: 6 → 10 → 15 → 20 — 처음 6칸은 가운데 두 줄, 넓힐수록 양옆 → 뒷줄 → 앞줄
const GX = 168, GY = 112;
const ORDER = [
  [1, 1], [2, 1], [3, 1], [1, 2], [2, 2], [3, 2], // 6
  [0, 1], [4, 1], [0, 2], [4, 2], // +4 → 10
  [0, 0], [1, 0], [2, 0], [3, 0], [4, 0], // +5 → 15
  [0, 3], [1, 3], [2, 3], [3, 3], [4, 3], // +5 → 20
];
const [CX, CY] = iso(6, 6);
const SPOT = ORDER.map(([c, r]) => [CX + (c - 2) * GX + (r % 2 ? 0 : GX * 0.12), CY + (r - 1.5) * GY + 20]);
const POT_W = 140;
const DRAW_ORDER = SPOT.map((_, i) => i).sort((a, b) => SPOT[a][1] - SPOT[b][1]); // 뒤(위) 줄부터 그림 // 그림 좌표에서 화분 너비

const imgs = {};
const load = (src) =>
  (imgs[src] ||= new Promise((ok) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = () => ok(null);
    im.src = src;
  }));

export class Garden2D {
  constructor(ui) {
    this.ui = ui;
    const cv = document.createElement('canvas');
    cv.id = 'garden2d';
    cv.className = 'hidden';
    document.body.prepend(cv); // HUD(코인 카드)보다 아래
    this.cv = cv;
    this.ctx = cv.getContext('2d');
    this.hits = [];
    this.art = {};
    cv.addEventListener('pointerup', (e) => this.tap(e));
    addEventListener('resize', () => this.visible && this.draw());
  }

  get visible() {
    return !this.cv.classList.contains('hidden');
  }

  async show() {
    this.cv.classList.remove('hidden');
    if (!this.art.bg) {
      const [bg, pot, sign] = await Promise.all([load(ART.bg), load(ART.pot), load(ART.sign)]);
      this.art = { bg, pot, sign };
    }
    const loop = () => {
      if (!this.visible) return;
      this.draw();
      this.raf = requestAnimationFrame(loop);
    };
    cancelAnimationFrame(this.raf);
    loop();
  }

  hide() {
    this.cv.classList.add('hidden');
    cancelAnimationFrame(this.raf);
  }

  // 화분이 보일 빈 곳 (패널·코인 카드 피함)
  area() {
    const W = innerWidth, H = innerHeight;
    const phone = W <= 760;
    const panel = this.ui.el.getBoundingClientRect();
    const top = (document.querySelector('#hud .card.stats')?.getBoundingClientRect().bottom || 0) + 4;
    if (phone) return { x: 0, y: top, w: W, h: Math.max(120, panel.top - top - 4) };
    return { x: 0, y: 8, w: Math.max(200, panel.left - 8), h: H - 16 };
  }

  // 단계별 칸 수
  stage() {
    const st = this.ui.st || {};
    const slots = st.slots || 6;
    const lv = st.level || 0;
    return { slots, next: R.slots[lv + 1] || slots, cost: R.expand[lv] };
  }

  draw() {
    const { cv, ctx, art } = this;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const W = innerWidth, H = innerHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#1f1a22';
    ctx.fillRect(0, 0, cv.width, cv.height);
    if (!art.bg) return;
    // 화분 20칸 묶음(+식물 높이·팻말)을 빈 곳에 맞춤
    const a = this.area();
    const xs = SPOT.map((p) => p[0]), ys = SPOT.map((p) => p[1]);
    const bx0 = Math.min(...xs) - POT_W * 0.6, bx1 = Math.max(...xs) + POT_W * 0.6;
    const by0 = Math.min(...ys) - POT_W * 1.15, by1 = Math.max(...ys) + POT_W * 0.45;
    const k = Math.min(a.w / (bx1 - bx0), a.h / (by1 - by0));
    const ox = a.x + (a.w - (bx1 - bx0) * k) / 2 - bx0 * k, oy = a.y + (a.h - (by1 - by0) * k) / 2 - by0 * k;
    this.view = { k, ox, oy };
    ctx.setTransform(k * dpr, 0, 0, k * dpr, ox * dpr, oy * dpr);
    ctx.drawImage(art.bg, 0, 0, 1536, 1536);

    const { slots, next, cost } = this.stage();
    const t = performance.now() / 1000;
    const ph = art.pot ? (POT_W * art.pot.height) / art.pot.width : POT_W * 0.6;
    this.hits = [];
    const labels = []; // 남은 시간 글자는 화분·식물 다 그린 뒤 맨 위에
    DRAW_ORDER.forEach((i) => {
      const [x, y] = SPOT[i];
      const open = i < slots, nextLock = !open && i < next;
      const p = open ? this.ui.plot(i) : null;
      const sel = open && this.ui.sel === i;
      const px = x - POT_W / 2, py = y - ph * 0.62;
      ctx.save();
      if (!open) ctx.globalAlpha = nextLock ? 0.55 : 0.22;
      const glow = open && this.ui.glowPot === i; // 튜토리얼: 반짝반짝
      if (sel || glow) {
        ctx.shadowColor = glow && !sel ? '#ffe36b' : '#ff4fa0';
        ctx.shadowBlur = glow ? 18 + Math.sin(t * 6) * 14 : 26;
      }
      if (art.pot) ctx.drawImage(art.pot, px, py, POT_W, ph);
      ctx.restore();
      if (!open) {
        if (nextLock) this.emoji('🔒', x, y - ph * 0.2, 34);
        this.hits.push({ x: px, y: py - 20, w: POT_W, h: ph + 20, kind: nextLock ? 'expand' : 'far' });
        return;
      }
      // 식물
      const soilY = py + ph * 0.34;
      let top = soilY;
      if (p) {
        const rem = this.ui.remain(i);
        const stage = rem <= 0 ? 2 : 1 - rem / Math.max(1, this.ui.total(i)) < 0.34 ? 0 : 1;
        const sway = stage === 2 ? Math.sin(t * 2.4 + i) * 0.08 : 0;
        const size = stage === 0 ? 46 : stage === 1 ? 64 : 92;
        ctx.save();
        ctx.translate(x, soilY);
        ctx.rotate(sway);
        if (stage === 0) this.emoji('🌱', 0, -size / 2, size);
        else this.crop(p.crop, p.shiny && stage === 2, 0, -size / 2, size, stage === 1);
        ctx.restore();
        top = soilY - size;
        if (stage === 2) this.emoji('✨', x + 40, top + 10 + Math.sin(t * 5 + i) * 4, 30);
        else if (!p.watered) this.emoji('💧', x + 46, top + 14 + Math.sin(t * 3 + i) * 3, 30); // 물 필요 (물 주면 남은 시간 −30%)
        labels.push([rem > 0 ? fmtShort(rem) : '다 폈다!', x, y + ph * 0.5, rem <= 0]);
      } else labels.push(['+ 심기', x, y + ph * 0.5, false, true]);
      if (sel) this.emoji('💗', x, top - 18 + Math.sin(t * 5) * 5, 34); // 고른 화분
      this.hits.push({ x: px, y: top - 10, w: POT_W, h: py + ph - top + 10, kind: 'pot', i });
    });
    for (const l of labels) this.label(...l);
    // 넓히기 팻말: 다음 칸 묶음 가운데
    if (next > slots && art.sign) {
      const g = SPOT.slice(slots, next);
      const cx = g.reduce((s, p) => s + p[0], 0) / g.length, cy = Math.min(...g.map((p) => p[1]));
      const sw = 170, sh = (sw * art.sign.height) / art.sign.width;
      const sx = cx - sw / 2, sy = cy - ph * 0.6 - sh;
      ctx.drawImage(art.sign, sx, sy, sw, sh);
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#5a3624';
      ctx.fillText(`+${next - slots}칸`, cx, sy + sh * 0.36);
      ctx.fillText(`${cost}💰`, cx, sy + sh * 0.36 + 26);
      this.hits.push({ x: sx, y: sy, w: sw, h: sh, kind: 'expand' });
    }
  }

  emoji(e, x, y, size) {
    const c = this.ctx;
    c.font = `${size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(e, x, y);
    c.textBaseline = 'alphabetic';
  }

  // 작물 그림: 아이콘 그림이 있는 작물(딸기·복숭아)은 그림, 나머지는 이모지 (그림 오면 단계별 그림으로)
  crop(id, shiny, x, y, size, small) {
    const n = id === 'strawberry' || id === 'peach' ? itemIcon(id, shiny) : null;
    if (n) {
      const src = `/icons/${n}.webp`;
      const im = this.art[src];
      if (im) {
        this.ctx.drawImage(im, x - size / 2, y - size / 2, size, size);
        return;
      }
      if (im === undefined) {
        this.art[src] = null;
        load(src).then((m) => (this.art[src] = m));
      }
    }
    this.emoji(small ? '🌿' : GARDEN_CROPS[id]?.icon || '🌼', x, y, size);
  }

  label(text, x, y, ready, soft) {
    const c = this.ctx;
    c.font = 'bold 24px sans-serif';
    c.textAlign = 'center';
    c.lineWidth = 6;
    c.strokeStyle = '#1f1a22';
    c.fillStyle = ready ? '#ffe36b' : soft ? '#ffd1e6' : '#ffffff';
    c.strokeText(text, x, y);
    c.fillText(text, x, y);
  }

  tap(e) {
    if (!this.view) return;
    const { k, ox, oy } = this.view;
    const x = (e.clientX - ox) / k, y = (e.clientY - oy) / k;
    // 앞쪽(아래) 칸부터 — 겹치면 앞의 것
    const h = [...this.hits].sort((a, b) => b.y + b.h - (a.y + a.h)).find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
    if (!h) return;
    if (h.kind === 'pot') this.ui.select(h.i);
    else if (h.kind === 'expand') this.ui.expand();
    else this.ui.game.toast('🔒 앞 칸을 먼저 넓혀야 열려요');
  }
}

function fmtShort(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h}시간 ${m}분` : m ? `${m}분` : `${s}초`;
}
