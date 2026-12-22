// 🌷 가든 2D 격자 화면 — 제작자 12/14 시안 4번 '20칸 확장형' 배치 · 1번 색(핫핑크·블랙 체크·실버 크롬·호피·네온)
// - 20칸: PC 5열×4행 · 폰(≤760px) 4열×5행 (같은 순서로 읽는 방향 채움)
// - 열린 칸 = 화분(상태 그림) · 잠긴 칸 = 자물쇠 타일 · 다음에 열 칸 1개만 '자물쇠 + ➕'(누르면 넓히기)
// - 위 가운데 '가든' 간판 · 오른쪽 위 '🌱 열린 칸/20' · 아래 큰 버튼 3개(씨앗·물주기·수확)는 gardenUI DOM
// - 화분 상태: 빈 화분 → 씨앗 → 새싹 → 자란 잎 → 꽃 핌 · 물 필요(물 안 준 자라는 중) = 시든 색 + 💧 말풍선
// - 격자는 위 줄·아래 버튼·열린 시트를 뺀 빈 곳에 꽉 차게 (시트가 화분을 안 가림)
// 🖼️ 그림: 관리자팀 711ced3 (public/garden/*.webp, 원본 docs/art-ref/garden-art/out) — 목록·규칙 docs/art-ref/dev1-notes/dev1-garden-art-spec.md
//    화분 6장은 같은 배율·바닥 가운데 (128,236) · 꽃 핌은 공통 히비스커스 + 작물 아이콘 뱃지 · 💧·✨ = e-drop·e-sparkle 그림 (12/23)
import { GARDEN_CROPS, GARDEN_RULES as R } from './garden.js';
import { itemIcon } from './icons.js';
import { cssPinch } from './pinchZoom.js'; // 두 손가락 확대·축소 (기획 47번 · 1팀)

// 🎨 가든 테마 (38번 · schema-51): 로즈·트로피컬은 public/garden/<폴더>/, 네온은 예전 그대로 public/garden/ (그림 14장 이름 같음)
//   schema-51 적용 전엔 늘 네온 (테마 고르기는 서버 garden_theme_state 가 생기면 gardenUI 가 setGardenTheme 으로)
//   ?gtheme=rose|tropical|neon 미리 보기는 test·admin·개발에서만 (shotFlag 와 같은 조건)
export const GARDEN_THEME_DIR = { garden_rose: 'rose', garden_tropical: 'tropical', garden_neon: '' };
let themeDir = '';
const G = (n) => `/garden/${themeDir ? themeDir + '/' : ''}garden-${n}.webp`;
export const gardenArt = (n) => G(n);
const ART = {
  bg: G('bg'), // 1536×1536 밤 도시 테라스 (가운데 체크 바닥)
  sign: G('sign'), // 640×200 '가든' 네온
  tileLock: G('tile-lock'), tilePlus: G('tile-plus'), tileOpen: G('tile-open'), // 256×256
  empty: G('pot-empty'), seed: G('pot-seed'), sprout: G('pot-sprout'), leaf: G('pot-leaf'), bloom: G('pot-bloom'), wilt: G('pot-wilt'), // 256×256
};
const ART_KEYS = { bg: 'bg', sign: 'sign', tileLock: 'tile-lock', tilePlus: 'tile-plus', tileOpen: 'tile-open', empty: 'pot-empty', seed: 'pot-seed', sprout: 'pot-sprout', leaf: 'pot-leaf', bloom: 'pot-bloom', wilt: 'pot-wilt' };
export function setGardenTheme(id) {
  const dir = GARDEN_THEME_DIR[id] ?? '';
  if (dir === themeDir) return false;
  themeDir = dir;
  for (const [k, n] of Object.entries(ART_KEYS)) ART[k] = G(n);
  return true;
}
// 미리 보기 (test·admin·개발 서버만 — 메인·iOS·토스는 무시)
if (typeof location !== 'undefined') {
  const q = new URLSearchParams(location.search).get('gtheme'), h = location.hostname;
  const dev = import.meta.env.DEV || h === 'localhost' || h === '127.0.0.1' || h.startsWith('test.') || h.includes('admin');
  if (dev && q && GARDEN_THEME_DIR['garden_' + q] !== undefined) setGardenTheme('garden_' + q);
}
const POT_BY_STAGE = ['seed', 'sprout', 'leaf', 'bloom'];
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
    this.pz = cssPinch(cv, { enabled: () => this.visible });
    cv.addEventListener('pointerup', (e) => this.tap(e));
  }

  get visible() {
    return !this.cv.classList.contains('hidden');
  }

  async show() {
    this.cv.classList.remove('hidden');
    if (this.artBg !== ART.bg) { // 테마가 바뀌면 그림 다시
      this.artBg = ART.bg;
      const keys = Object.keys(ART);
      const ims = await Promise.all(keys.map((k) => load(ART[k])));
      keys.forEach((k, j) => (this.art[k] = ims[j]));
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
    this.pz.reset();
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
    const tip = el.querySelector('.gd-tip');
    const tipB = tip && !tip.classList.contains('hidden') ? tip.getBoundingClientRect().bottom : 0; // 팁 말풍선 아래부터 (안 겹치게)
    const top = Math.max(stats?.bottom || 0, head?.bottom || 0, tipB) + 6;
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
      ctx.drawImage(art.bg, (W - bw) / 2, 0, bw, bh); // 위 맞춤: 넓은 PC 에서도 위쪽 하늘·전망이 보이게 (로즈·트로피컬은 전망이 위 20%, 12/15) — 아래는 바닥만이라 잘려도 됨
      ctx.fillStyle = 'rgba(20, 10, 18, 0.18)';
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
    if (art.sign) {
      const sh = signH * 1.1, sw = (sh * art.sign.width) / art.sign.height;
      ctx.drawImage(art.sign, a.x + a.w / 2 - sw / 2, a.y + signH * 0.55 - sh / 2, sw, sh);
    } else this.neon('가든', a.x + a.w / 2, a.y + signH * 0.55, signH * 0.72);
    this.counter(`${slots}/${MAX}`, a.x + a.w - 4, a.y + signH * 0.55, Math.max(13, signH * 0.36), '/icons/e-sprout.webp'); // 🌱 → 새싹 그림 (관리자팀 12/23)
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
      const m = cell * 0.03, ts = cell - 2 * m;
      if (i >= slots) {
        const isNext = i === slots && next;
        const tile = isNext ? art.tilePlus : art.tileLock;
        ctx.save();
        if (!isNext) ctx.globalAlpha = 0.82;
        if (isNext) {
          ctx.shadowColor = '#ff2d8a';
          ctx.shadowBlur = 10 + Math.sin(t * 4) * 6;
        }
        if (tile) ctx.drawImage(tile, x + m, y + m, ts, ts);
        // 자물쇠 타일 그림이 늦게 오면 잠깐 빈 칸 (이모지 대신)
        ctx.restore();
        if (isNext) {
          labels.push([`+${next - slots}칸 ${R.expand[lv]}`, cx, y + cell * 0.98, cell, '#ffe6f2', '/ui/ui-coin.png']); // 💰 → 코인 그림
          this.hits.push({ x, y, w: cell, h: cell, kind: 'expand' });
        } else this.hits.push({ x, y, w: cell, h: cell, kind: 'far' });
        continue;
      }
      if (art.tileOpen) ctx.drawImage(art.tileOpen, x + m, y + m, ts, ts);
      const p = this.ui.plot(i);
      const sel = this.ui.sel === i, glow = this.ui.glowPot === i;
      let img = art.empty, stage = -1, rem = 0, thirsty = false;
      if (p) {
        rem = this.ui.remain(i);
        stage = potStage(rem, this.ui.total(i));
        thirsty = stage < 3 && !p.watered;
        img = art[thirsty && stage > 0 ? 'wilt' : POT_BY_STAGE[stage]]; // 씨앗 단계는 시든 그림 대신 씨앗 + 💧
      }
      // 화분 (바닥 가운데 (128,236) 을 칸 아래쪽에)
      const ps = cell * 0.9;
      const px = cx - ps / 2, py = y + cell * 0.93 - (ps * 236) / 256;
      ctx.save();
      if (sel || glow) {
        ctx.shadowColor = sel ? '#ff2d8a' : '#ffe36b';
        ctx.shadowBlur = sel ? 24 : 14 + Math.sin(t * 6) * 10;
      }
      if (stage === 3) {
        // 다 핀 화분은 살랑
        ctx.translate(cx, py + ps * 0.92);
        ctx.rotate(Math.sin(t * 2.4 + i) * 0.035);
        ctx.translate(-cx, -(py + ps * 0.92));
      }
      if (img) ctx.drawImage(img, px, py, ps, ps);
      ctx.restore();
      this.hits.push({ x, y, w: cell, h: cell, kind: 'pot', i });
      if (sel) this.icon('/icons/ui-heart.webp', x + cell * 0.16, y + cell * 0.14 + Math.sin(t * 5) * 3, cell * 0.2, '💗');
      if (!p) {
        labels.push(['+ 심기', cx, y + cell * 0.98, cell, '#ffd1e6']);
        continue;
      }
      // 무슨 작물인지 (꽃 핌 그림이 공통이라) — 오른쪽 위 작물 아이콘
      this.crop(p.crop, p.shiny && stage === 3, x + cell * 0.83, y + cell * 0.17, cell * 0.22);
      if (stage === 3) this.icon('/icons/e-sparkle.webp', x + cell * 0.2, y + cell * 0.22 + Math.sin(t * 5 + i) * 3, cell * 0.24); // ✨ → 그림
      else if (thirsty) this.icon('/icons/e-drop.webp', x + cell * 0.2, y + cell * 0.2 + Math.sin(t * 3 + i) * 2, cell * 0.24); // 💧 → 그림
      labels.push([rem > 0 ? fmtShort(rem) : '다 폈다!', cx, y + cell * 0.98, cell, rem > 0 ? '#ffffff' : '#ffe36b']);
    }
    for (const l of labels) this.label(...l);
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

  counter(text, x, y, size, ic) {
    const c = this.ctx;
    c.save();
    c.font = `bold ${size}px "Jua", sans-serif`;
    if (ic) this.icon(ic, x - c.measureText(text).width - size * 0.75, y, size * 1.3); // 글자 왼쪽 그림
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
    c.fillStyle = '#000'; // 컬러 이모지도 fillStyle 의 투명도를 따라감 (배경 덮개 0.18 이 남아 있으면 거의 안 보임)
    c.font = `${size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(e, x, y);
    c.restore();
  }

  // 작은 그림 하나 (처음엔 불러 두고, 오기 전엔 이모지)
  icon(src, x, y, size, fallback) {
    const im = this.art[src];
    if (im) return void this.ctx.drawImage(im, x - size / 2, y - size / 2, size, size);
    if (im === undefined) {
      this.art[src] = null;
      load(src).then((m) => (this.art[src] = m));
    }
    if (fallback) this.emoji(fallback, x, y, size);
  }

  // 꽃 핌 그림: 아이콘 그림이 있는 작물은 그림, 나머지는 이모지 (그림 오면 자동)
  crop(id, shiny, x, y, size) {
    const n = itemIcon(id, shiny); // 그림이 있는 작물은 모두 그림 (딸기·복숭아·히비스커스·네온 로즈 …), 없으면 이모지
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

  label(text, x, y, cell, color, ic) {
    const c = this.ctx;
    c.save();
    const fs = Math.max(10, Math.min(15, cell * 0.15));
    c.font = `bold ${fs}px "Jua", sans-serif`;
    if (ic) {
      // 글자 + 오른쪽 그림(코인) — 둘을 합쳐 가운데
      const w = c.measureText(text).width, s = fs * 1.25;
      this.icon(ic, x + w / 2 + s * 0.15, y - fs * 0.55, s);
      x -= s * 0.5;
    }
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
    if (this.pz.moved()) return; // 확대·축소하다 뗀 손가락은 탭 아님
    // 확대돼 있으면 화면 좌표 → 캔버스 좌표 (캔버스는 화면 전체 · 왼쪽 위 0,0)
    const { z, ox, oy } = this.pz.state;
    const x = ox + (e.clientX - ox) / z, y = oy + (e.clientY - oy) / z;
    const h = this.hits.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
    if (!h) return;
    if (h.kind === 'pot') this.ui.select(h.i);
    else if (h.kind === 'expand') this.ui.expand();
    else this.ui.game.toast('열 수 있는 칸부터 차례로 열려요');
  }
}

function fmtShort(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h}시간 ${m}분` : m ? `${m}분` : `${s}초`;
}
