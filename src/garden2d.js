// 🌷 가든 2D 격자 화면 — 제작자 12/14 시안 4번 '20칸 확장형' 배치 · 1번 색(핫핑크·블랙 체크·실버 크롬·호피·네온)
// - 20칸: PC 5열×4행 · 폰(≤760px) 4열×5행 (같은 순서로 읽는 방향 채움)
// - 열린 칸 = 화분(상태 그림) · 잠긴 칸 = 자물쇠 타일 · 다음에 열 칸 1개만 '자물쇠 + ➕'(누르면 넓히기)
// - 위 가운데 '가든' 간판 · 오른쪽 위 '🌱 열린 칸/20' · 아래 큰 버튼 3개(씨앗·물주기·수확)는 gardenUI DOM
// - 화분 상태: 빈 화분 → 씨앗 → 새싹 → 자란 잎 → 꽃 핌 · 물 필요(물 안 준 자라는 중) = 시든 색 + 💧 말풍선
// - 격자는 위 줄·아래 버튼·열린 시트를 뺀 빈 곳에 꽉 차게 (시트가 화분을 안 가림)
// ⚠️ 그림 오기 전 임시: 배경 = 단색 밤 테라스, 화분 = 거리 화단, 식물 = 작물 아이콘·이모지, 간판 = 네온 글자, 칸 = 반투명 칸
//    그림이 오면 ART 경로만 바꾸면 됨 (목록·크기: 공유 폴더 dev1-garden-art-spec.md)
import { GARDEN_CROPS, GARDEN_RULES as R } from './garden.js';
import { itemIcon } from './icons.js';

const ART = {
  bg: null, // 테라스 배경 그림 자리 (garden-bg.webp 오면 경로) — 그 전엔 단색 밤 테라스 (관리자팀 12/14: 방 그림 쓰지 않기)
  pot: '/city/st-planter.webp', // (임시) 빈 화분
};
const MAX = 20;

const imgs = {};
const load = (src) =>
  (imgs[src] ||= new Promise((ok) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = () => ok(null);
    im.src = src;
  }));

// 남은 비율 → 단계 (0 씨앗 · 1 새싹 · 2 자란 잎 · 3 꽃 핌)
export function potStage(rem, total) {
  if (rem <= 0) return 3;
  const done = 1 - rem / Math.max(1, total);
  return done < 0.15 ? 0 : done < 0.5 ? 1 : 2;
}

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
  }

  get visible() {
    return !this.cv.classList.contains('hidden');
  }

  async show() {
    this.cv.classList.remove('hidden');
    if (!this.art.bg) {
      const [bg, pot] = await Promise.all([ART.bg ? load(ART.bg) : null, load(ART.pot)]);
      this.art = { ...this.art, bg, pot };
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

  // 격자가 들어갈 빈 곳: 위 줄(코인 카드·정보) 아래, 아래 버튼 위, 열린 시트(PC 오른쪽 · 폰 아래) 피함
  area() {
    const W = innerWidth, H = innerHeight;
    const el = this.ui.el;
    const r = (s) => el.querySelector(s)?.getBoundingClientRect();
    const sheet = el.querySelector('.gd-sheet');
    const open = sheet && !sheet.classList.contains('hidden');
    const stats = document.querySelector('#hud .card.stats')?.getBoundingClientRect();
    const head = r('.gd-head');
    const top = Math.max(stats?.bottom || 0, head?.bottom || 0) + 6;
    let bottom = (r('.gd-foot')?.top || H) - 8;
    let right = W;
    if (open) {
      const s = sheet.getBoundingClientRect();
      if (W <= 760) bottom = Math.min(bottom, s.top - 6);
      else right = s.left - 8;
    }
    return { x: 8, y: top, w: Math.max(160, right - 16), h: Math.max(140, bottom - top) };
  }

  draw() {
    const { cv, ctx, art } = this;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const W = innerWidth, H = innerHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // 단색 밤 테라스 (위는 짙은 자주 → 아래 블랙)
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#2b1830');
    sky.addColorStop(1, '#141016');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    // 배경: 화면을 덮게(cover), 조금 어둡게
    if (art.bg) {
      const k = Math.max(W / art.bg.width, H / art.bg.height);
      const bw = art.bg.width * k, bh = art.bg.height * k;
      ctx.drawImage(art.bg, (W - bw) / 2, (H - bh) / 2, bw, bh);
      ctx.fillStyle = 'rgba(20, 10, 18, 0.45)';
      ctx.fillRect(0, 0, W, H);
    }
    const st = this.ui.st || {};
    const slots = Math.min(MAX, st.slots || 6);
    const lv = st.level || 0;
    const next = R.slots[lv + 1];
    const t = performance.now() / 1000;
    const phone = W <= 760;
    const cols = phone ? 4 : 5, rows = MAX / cols;
    const a = this.area();
    // 간판·현황 줄
    const signH = Math.min(52, a.h * 0.14);
    this.neon('가든', a.x + a.w / 2, a.y + signH * 0.55, signH * 0.72);
    this.counter(`🌱 ${slots}/${MAX}`, a.x + a.w - 4, a.y + signH * 0.55, Math.max(13, signH * 0.36));
    // 칸 크기
    const gy = a.y + signH + 4, gh = a.h - signH - 4;
    const cell = Math.min(a.w / cols, gh / rows);
    const gx = a.x + (a.w - cell * cols) / 2, gy0 = gy + (gh - cell * rows) / 2;
    this.hits = [];
    const labels = [];
    for (let i = 0; i < MAX; i++) {
      const c = i % cols, r = Math.floor(i / cols);
      const x = gx + c * cell, y = gy0 + r * cell;
      const cx = x + cell / 2;
      this.tile(x, y, cell, i < slots);
      if (i >= slots) {
        const isNext = i === slots && next;
        this.emoji('🔒', cx, y + cell * (isNext ? 0.42 : 0.5), cell * (isNext ? 0.34 : 0.3), isNext ? 1 : 0.45);
        if (isNext) {
          this.emoji('➕', cx + cell * 0.22, y + cell * 0.24, cell * 0.24);
          labels.push([`+${next - slots}칸 ${R.expand[lv]}💰`, cx, y + cell * 0.95, cell, '#ffd1e6']);
          this.hits.push({ x, y, w: cell, h: cell, kind: 'expand' });
        } else this.hits.push({ x, y, w: cell, h: cell, kind: 'far' });
        continue;
      }
      const p = this.ui.plot(i);
      const sel = this.ui.sel === i, glow = this.ui.glowPot === i;
      // 화분
      const pw = cell * 0.78;
      const ph = art.pot ? (pw * art.pot.height) / art.pot.width : pw * 0.6;
      const py = y + cell * 0.8 - ph;
      ctx.save();
      if (sel || glow) {
        ctx.shadowColor = sel ? '#ff2d8a' : '#ffe36b';
        ctx.shadowBlur = sel ? 22 : 14 + Math.sin(t * 6) * 10;
      }
      if (art.pot) ctx.drawImage(art.pot, cx - pw / 2, py, pw, ph);
      ctx.restore();
      if (!p) {
        labels.push(['+ 심기', cx, y + cell * 0.97, cell, '#ffd1e6']);
        this.hits.push({ x, y, w: cell, h: cell, kind: 'pot', i });
        continue;
      }
      const rem = this.ui.remain(i);
      const stage = potStage(rem, this.ui.total(i));
      const thirsty = stage < 3 && !p.watered;
      const soilY = py + ph * 0.3;
      const size = cell * [0.26, 0.36, 0.42, 0.48][stage];
      ctx.save();
      ctx.translate(cx, soilY);
      if (stage === 3) ctx.rotate(Math.sin(t * 2.4 + i) * 0.07);
      if (thirsty) ctx.filter = 'saturate(0.35) brightness(0.8)'; // 시든 잎
      if (stage === 0) this.emoji('🌰', 0, -size * 0.35, size);
      else if (stage === 1) this.emoji('🌱', 0, -size / 2, size);
      else if (stage === 2) this.emoji('🌿', 0, -size / 2, size);
      else this.crop(p.crop, p.shiny, 0, -size / 2, size);
      ctx.restore();
      if (stage === 3) this.emoji('✨', cx + cell * 0.28, y + cell * 0.16 + Math.sin(t * 5 + i) * 3, cell * 0.2);
      else if (thirsty) this.emoji('💧', cx + cell * 0.3, y + cell * 0.18 + Math.sin(t * 3 + i) * 2, cell * 0.2);
      if (sel) this.emoji('💗', cx - cell * 0.3, y + cell * 0.16 + Math.sin(t * 5) * 3, cell * 0.18);
      labels.push([rem > 0 ? fmtShort(rem) : '다 폈다!', cx, y + cell * 0.97, cell, rem > 0 ? '#ffffff' : '#ffe36b']);
      this.hits.push({ x, y, w: cell, h: cell, kind: 'pot', i });
    }
    for (const l of labels) this.label(...l);
  }

  // 칸 바닥 (임시: 체크 바닥·자물쇠 타일 그림 오기 전 반투명 칸 + 실버 테두리)
  tile(x, y, s, open) {
    const c = this.ctx, m = s * 0.05, r = s * 0.14;
    c.save();
    c.beginPath();
    c.roundRect(x + m, y + m, s - 2 * m, s - 2 * m, r);
    c.fillStyle = open ? 'rgba(255, 45, 138, 0.16)' : 'rgba(10, 6, 10, 0.55)';
    c.fill();
    c.lineWidth = Math.max(1.5, s * 0.025);
    c.strokeStyle = open ? 'rgba(220, 220, 230, 0.85)' : 'rgba(160, 160, 170, 0.4)';
    c.stroke();
    c.restore();
  }

  neon(text, x, y, size) {
    const c = this.ctx;
    c.save();
    c.font = `900 ${size}px sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.shadowColor = '#ff2d8a';
    c.shadowBlur = size * 0.5;
    c.lineWidth = Math.max(2, size * 0.08);
    c.strokeStyle = '#ff2d8a';
    c.strokeText(text, x, y);
    c.fillStyle = '#fff0f8';
    c.fillText(text, x, y);
    c.restore();
  }

  counter(text, x, y, size) {
    const c = this.ctx;
    c.save();
    c.font = `bold ${size}px sans-serif`;
    c.textAlign = 'right';
    c.textBaseline = 'middle';
    c.lineWidth = 4;
    c.strokeStyle = '#1f1a22';
    c.strokeText(text, x, y);
    c.fillStyle = '#ffe6f2';
    c.fillText(text, x, y);
    c.restore();
  }

  emoji(e, x, y, size, alpha = 1) {
    const c = this.ctx;
    c.save();
    c.globalAlpha *= alpha;
    c.font = `${size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(e, x, y);
    c.restore();
  }

  // 꽃 핌 그림: 아이콘 그림이 있는 작물(딸기·복숭아)은 그림, 나머지는 이모지
  crop(id, shiny, x, y, size) {
    const n = id === 'strawberry' || id === 'peach' ? itemIcon(id, shiny) : null;
    if (n) {
      const src = `/icons/${n}.webp`;
      const im = this.art[src];
      if (im) return void this.ctx.drawImage(im, x - size / 2, y - size / 2, size, size);
      if (im === undefined) {
        this.art[src] = null;
        load(src).then((m) => (this.art[src] = m));
      }
    }
    this.emoji(GARDEN_CROPS[id]?.icon || '🌼', x, y, size);
  }

  label(text, x, y, cell, color) {
    const c = this.ctx;
    c.save();
    c.font = `bold ${Math.max(10, Math.min(15, cell * 0.15))}px sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'bottom';
    c.lineWidth = 4;
    c.strokeStyle = '#1f1a22';
    c.fillStyle = color;
    c.strokeText(text, x, y);
    c.fillText(text, x, y);
    c.restore();
  }

  tap(e) {
    const x = e.clientX, y = e.clientY;
    const h = this.hits.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
    if (!h) return;
    if (h.kind === 'pot') this.ui.select(h.i);
    else if (h.kind === 'expand') this.ui.expand();
    else this.ui.game.toast('🔒 ➕ 칸부터 차례로 열려요');
  }
}

function fmtShort(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h}시간 ${m}분` : m ? `${m}분` : `${s}초`;
}
