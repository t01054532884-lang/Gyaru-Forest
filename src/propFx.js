// ✨ 신상 소품 특수 동작 (기획 21번 1번 표 '특징' 칸 · 관리자팀 12/7, 개발 2팀) — 2D 방 구경 모드
// 🌋 라바 램프(fx 'lava'): 은은한 원형 빛 + 천천히 색 바뀜 · 밤(18시~6시)엔 방이 살짝 어두워지고 빛이 더 보임 · 누르면 켜기/끄기 (이 기기에 기억)
// 📱 큐빅 데코폰(fx 'sparkle'): 누르면 별 반짝
// 🪑 앉기(sit): 누르면 그 가구로 걸어가 앉음 · seats 만큼 자리(하트 러브 소파 2명) · 다른 사람이 앉은 자리는 건너뜀 · 앉은 채로 다시 누르면 일어남
//    앉은 모습: 자세 그림이 아직 없어서 가구 그림의 앉는 곳에 세우고 다리 아래를 가림 (좌표가 서버로 가니 다른 사람 화면에서도 같은 자리)
// 💡 light(디저트 쇼케이스·할리우드 화장대): 은은한 따뜻한 빛 (누르기는 원래 동작 그대로 — 화장대 = 메이크업)
// 🧸 tapFx 'claw'(인형 뽑기 기계): 누르면 집게가 내려가는 반짝 + 재미로 결과 (상품 지급 없음)
// 🎵 tapFx 'bgm'(턴테이블): 누르면 이 홈피 배경음악 켜기/끄기 (home.js toggleBgm), 나오는 동안 ♪ 떠오름
// room2d.js 는 setPropFx() 로 갈고리만 (viewTap · render 끝 · drawNana)
import { setPropFx } from './room2d.js';

const OFF_KEY = 'garu-lamp-off-v1';
const offSet = (() => {
  try {
    return new Set(JSON.parse(localStorage.getItem(OFF_KEY) || '[]'));
  } catch {
    return new Set();
  }
})();
const sparkles = new Map(); // uid → 시작 시각
const claws = new Map(); // uid → { t0, win }
const CLAW_MS = 2200;
const PRIZES = ['🧸 보보 인형', '🍬 젤리 인형', '🎀 리본 키링', '💖 하트 쿠션'];
let gameRef = null;
const ownerKey = () => gameRef?.roomOwner || 'me';
const lampKey = (it) => `${ownerKey()}:${it.uid}`;
const NIGHT_TEST = typeof location !== 'undefined' && new URLSearchParams(location.search).has('night'); // 점검용 ?night=1
const isNight = () => {
  const h = new Date().getHours();
  return NIGHT_TEST || h >= 18 || h < 6;
};

// ── 앉기 ──
const cellOf = (p) => [Math.floor(p.x), Math.floor(p.z)];
// 자리 칸 = room2d seatCellsOf (앞쪽 칸부터 seats 개 — 충돌에서 뺀 칸과 같음)
function seatsOf(it, D, api) {
  return api.seatCellsOf(it);
}
// (x,z) 가 앉는 가구의 자리 칸이면 그 가구
function seatAt(x, z, api) {
  for (const it of api.items) {
    const D = api.def(it);
    if (!D?.sit || it.kind !== 'furniture') continue;
    if (seatsOf(it, D, api).some(([sx, sz]) => sx === x && sz === z)) return it;
  }
  return null;
}
function sit(it, D, api) {
  const me = api.getMe();
  if (!me) {
    api.toast(`🪑 ${D.name || '가구'} — 창을 닫고 다시 누르면 앉아요`);
    return true;
  }
  const [mx, mz] = cellOf(me);
  const seats = seatsOf(it, D, api);
  // 이미 이 가구에 앉아 있으면 → 일어나서 옆 빈칸으로
  if (seats.some(([x, z]) => x === mx && z === mz)) {
    const out = bestApproach(mx, mz, [mx, mz], api, true);
    if (out) api.walk([[out[0] + 0.5, out[1] + 0.5]]);
    return true;
  }
  const others = api.people().filter((p) => !p.me).map(cellOf);
  const free = seats.filter(([x, z]) => !others.some(([ox, oz]) => ox === x && oz === z));
  if (!free.length) {
    api.toast(`🪑 ${D.name || '자리'}가 꽉 찼어요${seats.length > 1 ? ` (${seats.length}명)` : ''}`);
    return true;
  }
  // 가장 가까운 빈 자리로: 자리 옆 빈칸까지 길 + 마지막에 자리로
  let best = null;
  for (const seat of free) {
    const r = bestApproach(mx, mz, seat, api);
    if (r && (!best || r.len < best.len)) best = { ...r, seat };
  }
  if (!best) {
    api.toast('갈 수 있는 길이 없어요');
    return true;
  }
  api.walk([...best.path, [best.seat[0] + 0.5, best.seat[1] + 0.5]]);
  api.toast(/Bed_/.test(it.id) ? `🛏️ ${D.name || '침대'}에 누워요` : `🪑 ${D.name || '가구'}에 앉아요`);
  return true;
}
// 자리(target) 옆 4칸 중 갈 수 있는 곳까지의 가장 짧은 길. leave=true 면 그 칸 자체를 돌려줌
function bestApproach(mx, mz, [tx, tz], api, leave = false) {
  const b = api.blocked();
  let best = null;
  for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = tx + ax, nz = tz + az;
    if (nx < 0 || nz < 0 || nx >= api.N || nz >= api.N || b.has(`${nx},${nz}`)) continue;
    if (leave) return [nx, nz];
    const path = nx === mx && nz === mz ? [] : api.findPath(mx, mz, nx, nz);
    if (!path) continue;
    if (!best || path.length < best.len) best = { path, len: path.length };
  }
  return best;
}

// ── 그리기 ──
function drawLava(ctx, rect, t, api) {
  const [x, y, w, h] = rect;
  const cx = x + w / 2, cy = y + h * 0.4;
  const hue = (t / 60) % 360; // 약 20초에 한 바퀴
  const breathe = 0.85 + 0.15 * Math.sin(t / 900);
  const night = isNight();
  const a = (night ? 0.62 : 0.5) * breathe;
  const r = Math.max(w, h) * 1.7 + api.TW * 0.45;
  ctx.save();
  ctx.globalCompositeOperation = night ? 'lighter' : 'source-over'; // 밤: 어둡게 한 방 위에 빛을 더함 · 낮: 밝은 벽지라 그냥 겹침
  const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
  // 낮(밝은 벽지)엔 진한 색이라야 보임, 밤엔 밝은 빛
  const L = night ? 72 : 55;
  g.addColorStop(0, `hsla(${hue}, 100%, ${L}%, ${a})`);
  g.addColorStop(0.45, `hsla(${(hue + 40) % 360}, 100%, ${L - 5}%, ${a * 0.45})`);
  g.addColorStop(1, `hsla(${hue}, 100%, 60%, 0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r, r * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();
  // 램프 몸통에 색 한 겹 (색이 바뀌는 느낌)
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 0.22 * breathe;
  ctx.fillStyle = `hsl(${hue}, 100%, 70%)`;
  ctx.beginPath();
  ctx.ellipse(cx, y + h * 0.42, w * 0.22, h * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
function star(ctx, x, y, s, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? s * 0.35 : s;
    const an = (i * Math.PI) / 4;
    ctx.lineTo(Math.cos(an) * r, Math.sin(an) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
function drawSparkle(ctx, rect, t0, t) {
  const k = (t - t0) / 1400; // 1.4초
  if (k >= 1) return false;
  const [x, y, w, h] = rect;
  const cx = x + w / 2, cy = y + h * 0.45;
  ctx.save();
  ctx.globalAlpha = 1 - k;
  for (let i = 0; i < 7; i++) {
    const an = (i / 7) * Math.PI * 2 + k * 1.5;
    const d = (0.3 + k * 0.9) * Math.max(w, h) * 0.75;
    ctx.fillStyle = i % 2 ? '#fff6a8' : '#ffffff';
    star(ctx, cx + Math.cos(an) * d, cy + Math.sin(an) * d * 0.8, 7 + 5 * Math.sin(k * Math.PI), an + k * 4);
  }
  ctx.fillStyle = '#ff9ec4';
  star(ctx, cx, cy - h * 0.15, 10 * (1 - k) + 4, k * 6);
  ctx.restore();
  return true;
}

function drawWarm(ctx, rect, t) {
  const [x, y, w, h] = rect;
  const cx = x + w / 2, cy = y + h * 0.35;
  const r = Math.max(w, h) * 0.95;
  const a = (isNight() ? 0.45 : 0.28) * (0.9 + 0.1 * Math.sin(t / 700));
  ctx.save();
  ctx.globalCompositeOperation = isNight() ? 'lighter' : 'source-over';
  const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
  g.addColorStop(0, `rgba(255, 214, 140, ${a})`);
  g.addColorStop(1, 'rgba(255, 214, 140, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r, r * 0.75, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
// 🧸 뽑힌 곰인형 = 그림 세션 크레인 곰 (359ef09, 이모지 대신 — 제작자 12/23)
const PRIZE = Object.assign(new Image(), { src: '/icons/e-crane-bear.webp' });
// 🎵 턴테이블 음표 그림 (♪ = e-note, ♫ = e-notes)
const NOTES = ['/icons/e-note.webp', '/icons/e-notes.webp'].map((src) => Object.assign(new Image(), { src }));
function drawClaw(ctx, rect, c, t) {
  const k = (t - c.t0) / CLAW_MS;
  if (k >= 1) return false;
  const [x, y, w, h] = rect;
  const cx = x + w / 2;
  // 내려갔다 올라오는 집게 (0~0.45 내려감, 0.45~0.9 올라옴)
  const down = k < 0.45 ? k / 0.45 : k < 0.9 ? 1 - (k - 0.45) / 0.45 : 0;
  const top = y + h * 0.12, cy = top + h * 0.38 * down;
  ctx.save();
  ctx.strokeStyle = '#7a5a6a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, top);
  ctx.lineTo(cx, cy);
  ctx.stroke();
  ctx.fillStyle = '#ffd54a';
  ctx.beginPath();
  ctx.moveTo(cx - 8, cy);
  ctx.lineTo(cx + 8, cy);
  ctx.lineTo(cx + 5, cy + 9);
  ctx.lineTo(cx - 5, cy + 9);
  ctx.closePath();
  ctx.fill();
  if (c.win && k > 0.45 && k < 0.9 && PRIZE.complete && PRIZE.naturalWidth) {
    const pw = w * 0.26, ph = (pw * PRIZE.naturalHeight) / PRIZE.naturalWidth;
    ctx.drawImage(PRIZE, cx - pw / 2, cy + 4, pw, ph);
  }
  ctx.restore();
  return true;
}
function drawNotes(ctx, rect, t) {
  const [x, y, w] = rect;
  const s = w * 0.26;
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const im = NOTES[i % 2];
    if (!im.complete || !im.naturalWidth) continue;
    const k = ((t / 1800 + i / 3) % 1);
    ctx.globalAlpha = 1 - k;
    const nx = x + w * (0.35 + 0.3 * Math.sin(k * 6 + i)), ny = y - k * w * 0.9;
    ctx.drawImage(im, nx - s / 2, ny - s, s, s);
  }
  ctx.restore();
}

export function installPropFx(game) {
  gameRef = game;
  setPropFx({
    tap(it, D, api) {
      if (!D) return false;
      if (D.fx === 'lava') {
        const k = lampKey(it);
        if (offSet.has(k)) offSet.delete(k);
        else offSet.add(k);
        try {
          localStorage.setItem(OFF_KEY, JSON.stringify([...offSet].slice(-200)));
        } catch {}
        api.toast(offSet.has(k) ? '🌋 라바 램프를 껐어요' : '🌋 라바 램프를 켰어요 ✨');
        return true;
      }
      if (D.fx === 'sparkle') {
        sparkles.set(it.uid, performance.now());
        navigator.vibrate?.(10);
        return true;
      }
      if (D.tapFx === 'claw') {
        if (claws.has(it.uid)) return true; // 하는 중
        const win = Math.random() < 0.35;
        claws.set(it.uid, { t0: performance.now(), win });
        setTimeout(() => api.toast(win ? `🎉 ${PRIZES[Math.floor(Math.random() * PRIZES.length)]}을(를) 뽑았어요! (기분만 💗)` : '😝 아깝다~ 다시 해 봐요'), CLAW_MS - 200);
        return true;
      }
      if (D.tapFx === 'bgm') {
        const h = gameRef?.home;
        if (!h?.data?.bgm) {
          api.toast(h?.mine ? '🎵 내 홈피 창에서 배경음악을 먼저 골라 봐요' : '🎵 이 홈피에는 배경음악이 없어요');
          return true;
        }
        const was = h.bgmOn;
        h.toggleBgm(); // 방 곡 잠깐 끄기/켜기 (bgm.js)
        if (was) api.toast('🎵 턴테이블을 껐어요');
        else setTimeout(() => h.bgmOn && api.toast('🎵 턴테이블을 켰어요 ♪'), 600);
        return true;
      }
      if (D.sit && it.kind === 'furniture') return sit(it, D, api);
      return false;
    },
    draw(ctx, hits, api) {
      const t = performance.now();
      // 🌙 밤(18~6시)에 켜진 라바 램프가 있으면 방을 살짝 어둡게 → 램프 빛이 보이게 ('불 끈 방' 느낌)
      if (isNight() && hits.some(([it]) => api.def(it)?.fx === 'lava' && !offSet.has(lampKey(it)))) {
        ctx.save();
        ctx.fillStyle = 'rgba(28, 16, 52, 0.32)';
        ctx.fillRect(0, 0, ctx.canvas.width * 4, ctx.canvas.height * 4);
        ctx.restore();
      }
      for (const [it, rect] of hits) {
        const D = api.def(it);
        if (!rect?.[2] || !D) continue;
        if (D.light) drawWarm(ctx, rect, t);
        if (D.tapFx === 'claw' && claws.has(it.uid) && !drawClaw(ctx, rect, claws.get(it.uid), t)) claws.delete(it.uid);
        if (D.tapFx === 'bgm' && gameRef?.home?.bgmOn) drawNotes(ctx, rect, t);
        if (!D.fx) continue;
        if (D.fx === 'lava' && !offSet.has(lampKey(it))) drawLava(ctx, rect, t, api);
        else if (D.fx === 'sparkle' && sparkles.has(it.uid) && !drawSparkle(ctx, rect, sparkles.get(it.uid), t)) sparkles.delete(it.uid);
      }
    },
    // 앉는 가구 자리에 멈춰 있으면: 그 가구 그림의 앉는 곳(화면 좌표) + 다리 가릴 높이 — 자세 그림 전 임시
    // 자리 순서는 화면 왼쪽→오른쪽 (뒤집기·방향 상관없이), 그림 상자(지난 프레임 hits)에서 비율로
    seatPoint(n, api) {
      if (n.moving || n.path?.length) return null;
      const [x, z] = cellOf(n);
      const it = seatAt(x, z, api);
      if (!it) return null;
      const rect = api.hits.find(([h]) => h.uid === it.uid)?.[1];
      if (!rect?.[2]) return null;
      const seats = seatsOf(it, api.def(it), api)
        .map(([cx, cz]) => ({ cx, cz, sx: api.iso(cx + 0.5, cz + 0.5)[0] }))
        .sort((a, b) => a.sx - b.sx);
      const i = Math.max(0, seats.findIndex((s) => s.cx === x && s.cz === z));
      const k = seats.length === 1 ? 0.5 : 0.3 + (0.4 * i) / (seats.length - 1);
      // 🛏️ 침대는 눕기 (1팀 12/11 "침대에 누우면 다리가 잘려요"): [침대 가운데 x, y, 0, 'lie', 침대 방향(뒤집기면 -1)]
      // (1팀 12/13) 끝에 침대 it 도 넘김 → room2d 가 베개 쪽에 머리, 허리 아래는 침대 그림을 다시 덮어 '이불 속'으로
      if (/Bed_/.test(it.id)) return [rect[0] + rect[2] * 0.5, rect[1] + rect[3] * 0.55, 0, 'lie', it.flip ? -1 : 1, it];
      return [rect[0] + rect[2] * k, rect[1] + rect[3] * 0.78, api.TH * 0.85];
    },
  });
}
