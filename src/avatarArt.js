// 🖼️ 친구 얼굴·모임 배지·스토리 그림 (2팀 12/14 — 제작자: '도형·이모지 임시 그래픽은 그림으로')
// · 얼굴: 그 사람의 지금 코디 종이인형(renderDoll)에서 얼굴만 잘라 둥근 아바타로
//     나 = 지금 차림 · 가짜(mock/스크린샷) 친구 = 데모 코디 · 공식 = 에리카 코디 · 다른 사람 = 서버 profile_look (없으면 기본 몸)
// · 모임 배지: public/ui/group-badge-<모양>.webp 가 있으면 그 그림(틀 없이 스티커만), 없으면 여기서 그린 배지(호피 테두리·실버 링·모임 색·이름 첫 글자)
// · 스토리 그림: 올린 사람 코디 전신 + 지금 하는 일 배경 (public/ui/story-bg-<pose>.webp 가 있으면 그 그림)
// 쓰는 법: HTML 에 faceImg(uid) / badgeImg(group) 를 넣으면, 화면에 붙는 순간 알아서 그림을 채워요 (MutationObserver)
import { renderDoll, layersOf, imgCache } from './paperdoll.js';
import { normalizeMakeup } from './face.js';
import { getSession, rpc } from './auth.js';
import { loadErikaLook } from './erikaCoord.js';
import { SHOT } from './shotFlag.js';
import { DEMO_LOOKS } from './shotData.js';

const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAAAAQABAAACAUwAOw=='; // 1×1 투명 (예전 값은 깨진 GIF라 그림이 오기 전 '깨진 그림' 표시가 잠깐 보였음)
const esc = (s) => String(s ?? '').replace(/[&"<>']/g, (c) => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;', "'": '&#39;' })[c]);
let game = null;

// ── 코디 찾기 ──
const BASE = { skin: '#f6c7a8', hair: '#ffe38a', hairStyle: 'long', faceShape: 'round', makeup: {} };
const SLOTS = ['top', 'bottom', 'dress', 'legs', 'shoes', 'hand', 'acc', 'neck'];
const looks = new Map(); // uid → { at, p }
function lookOf(uid) {
  const api = game?.phone?.api;
  const me = !uid || uid === 'me' || uid === api?.me || uid === game?.myUid;
  if (me) return Promise.resolve(game?.outfit?.() || (SHOT ? DEMO_LOOKS.me : BASE)); // 스크린샷 장면도 지금 차림(1팀 데모 저장 '갸루나나')
  if (api?.kind === 'mock') return Promise.resolve(DEMO_LOOKS[uid] || BASE);
  const hit = looks.get(uid);
  if (hit && Date.now() - hit.at < 120000) return hit.p;
  const p = (async () => {
    if (uid === game?.officialUid) return (await loadErikaLook(game, api)).look;
    try {
      const s = await getSession();
      const r = s ? await rpc(s, 'profile_look', { owner: uid }) : null;
      if (!r || typeof r !== 'object' || r.error) return BASE;
      const look = { ...BASE };
      for (const [k, v] of Object.entries(r)) if (k in BASE || SLOTS.includes(k) || k === 'eyes' || k === 'nose' || k === 'lips') look[k] = v;
      if (!('dress' in r) && (r.top || r.bottom)) look.dress = null;
      return look;
    } catch {
      return BASE;
    }
  })();
  looks.set(uid, { at: Date.now(), p });
  return p;
}

// ── 종이인형 한 번 그려서 나눠 쓰기 (같은 코디는 한 번만) ──
const dolls = new Map(); // key → Promise<canvas 512×768>
let queue = Promise.resolve();
export function dollCanvas(look) {
  const full = { ...look, makeup: normalizeMakeup(look.makeup || {}) };
  const key = JSON.stringify(full);
  if (!dolls.has(key)) {
    // renderDoll 은 한 번에 하나씩 (여러 개를 동시에 그리면 멈춤) · 8초 넘으면 포기
    const job = queue.then(async () => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 768;
      await Promise.race([renderDoll(c, full, { size: 'big' }), new Promise((_, no) => setTimeout(() => no(new Error('doll timeout')), 8000))]);
      return c;
    });
    queue = job.catch(() => {});
    dolls.set(key, job);
    job.catch(() => dolls.delete(key));
    // 512×768 캔버스는 장당 약 1.5MB — 얼굴은 faces(작은 dataURL)에 남으니 큰 그림은 최근 6장만 (폰 메모리)
    while (dolls.size > 6) dolls.delete(dolls.keys().next().value);
  }
  return dolls.get(key);
}

// 얼굴 자르기: 큰 그림(1024×1536) 머리 위 y≈90 · 턱 y≈650 → 512×768 에서 정사각 (106,28)~(406,328)
const faces = new Map(); // 코디 → Promise<dataURL> (코디가 바뀌면 새로 그림)
export async function faceUrl(uid) {
  return faceUrlOfLook(await lookOf(uid));
}
// 코디(look)로 바로 얼굴 — 지도의 주민·친구처럼 uid 없이 차림만 아는 경우 (2팀 12/23)
export async function faceUrlOfLook(look) {
  look = look || BASE;
  const key = JSON.stringify(look);
  if (!faces.has(key))
    faces.set(key, (async () => {
      const d = await dollCanvas(look);
      const c = document.createElement('canvas');
      c.width = c.height = 168;
      const x = c.getContext('2d');
      const g = x.createRadialGradient(84, 70, 10, 84, 84, 90);
      g.addColorStop(0, '#fff3f9');
      g.addColorStop(1, '#ffd1e6');
      x.fillStyle = g;
      x.fillRect(0, 0, 168, 168);
      x.drawImage(d, 100, 34, 312, 312, 0, 0, 168, 168);
      return c.toDataURL('image/png');
    })().catch(() => null));
  if (faces.size > 60) faces.delete(faces.keys().next().value);
  return faces.get(key);
}
export const faceImg = (uid, cls = '') => `<img class="av-face${cls ? ' ' + cls : ''}" data-face="${esc(uid || 'me')}" src="${BLANK}" alt="" draggable="false">`;

// ── 모임 배지 ──
const MOTIF = { '🎀': 'ribbon', '🍓': 'strawberry', '⭐': 'star', '🌸': 'flower', '🧸': 'bear', '☕': 'cafe', '🎧': 'music', '📚': 'study', '💅': 'nail', '🐰': 'bunny', '🌈': 'rainbow', '🔥': 'fire' };
// 이모지 뒤 변형 글자(VS15/VS16)가 붙어 와도 같은 모양으로 · 🌺(히비스커스)도 꽃
MOTIF['🌺'] = 'flower';
export const motifOf = (emoji) => { const e = String(emoji || '').trim(); return MOTIF[e] || MOTIF[e.replace(/[\uFE0E\uFE0F]/g, '')] || 'ribbon'; };
const ART_MISSING = new Set();
const badges = new Map();
function drawBadge(color, name) {
  const S = 160, c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d');
  const R = S / 2;
  // 호피 테두리
  x.beginPath();
  x.arc(R, R, R - 2, 0, Math.PI * 2);
  x.fillStyle = '#e9b97a';
  x.fill();
  x.save();
  x.clip();
  let seed = 7;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 46; i++) {
    const a = rnd() * Math.PI * 2, rr = R - 10 + rnd() * 10, px = R + Math.cos(a) * rr, py = R + Math.sin(a) * rr, s = 4 + rnd() * 5;
    x.fillStyle = '#3a2418';
    x.beginPath();
    x.ellipse(px, py, s, s * 0.7, a, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = '#b5763c';
    x.beginPath();
    x.ellipse(px, py, s * 0.45, s * 0.3, a, 0, Math.PI * 2);
    x.fill();
  }
  x.restore();
  // 실버 링
  const sg = x.createLinearGradient(0, 0, S, S);
  sg.addColorStop(0, '#ffffff');
  sg.addColorStop(0.45, '#b9c0cc');
  sg.addColorStop(0.7, '#f4f6fa');
  sg.addColorStop(1, '#8e96a3');
  x.beginPath();
  x.arc(R, R, R - 16, 0, Math.PI * 2);
  x.fillStyle = sg;
  x.fill();
  // 안쪽: 모임 색 → 핫핑크/블랙 반짝이
  const ig = x.createRadialGradient(R - 14, R - 18, 6, R, R, R - 22);
  ig.addColorStop(0, '#ffffff');
  ig.addColorStop(0.25, color || '#ff4fa0');
  ig.addColorStop(1, '#1d1620');
  x.beginPath();
  x.arc(R, R, R - 22, 0, Math.PI * 2);
  x.fillStyle = ig;
  x.fill();
  // 이름 첫 글자
  const ch = [...String(name || '갸').trim()][0] || '갸';
  x.font = `900 ${S * 0.42}px "Jua","Pretendard",sans-serif`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.lineWidth = 8;
  x.strokeStyle = '#1d1620';
  x.strokeText(ch, R, R + 4);
  x.fillStyle = '#ffffff';
  x.fillText(ch, R, R + 4);
  // 하트 반짝
  x.fillStyle = '#ff2f8e';
  x.font = `${S * 0.16}px sans-serif`;
  x.beginPath();
  const hx = R + 34, hy = R - 36, hs = 11;
  x.moveTo(hx, hy + hs * 0.9);
  x.bezierCurveTo(hx - hs * 1.6, hy - hs * 0.2, hx - hs * 0.6, hy - hs * 1.4, hx, hy - hs * 0.4);
  x.bezierCurveTo(hx + hs * 0.6, hy - hs * 1.4, hx + hs * 1.6, hy - hs * 0.2, hx, hy + hs * 0.9);
  x.fill();
  x.lineWidth = 2.5;
  x.strokeStyle = '#fff';
  x.stroke();
  return c.toDataURL('image/png');
}
function badgeUrl(motif, color, name) {
  const key = `${motif}|${color}|${name}`;
  if (!badges.has(key)) badges.set(key, drawBadge(color, name));
  return badges.get(key);
}
// g = { emoji, color, name }
export const badgeImg = (g, cls = '') =>
  `<img class="av-badge${cls ? ' ' + cls : ''}" data-badge="${esc(motifOf(g?.emoji))}" data-bc="${esc(g?.color || '#ff4fa0')}" data-bn="${esc(g?.name || '')}" src="${BLANK}" alt="${esc(g?.name || '모임')}" draggable="false">`;

// ── 스토리 그림: 코디 전신 + 지금 하는 일 배경 ──
const POSE_BG = {
  cafe: ['#ffe9d6', '#e7b58f'], shopping: ['#ffe1f0', '#ff9fcf'], makeup: ['#ffe6f2', '#f7b2d6'], party: ['#f3dcff', '#ff7fbf'],
  sleeping: ['#dfe3ff', '#9aa6e8'], lying: ['#e7e6ff', '#c3b7f2'], study: ['#fff5d9', '#ffd27a'], meal: ['#fff0dc', '#ffc58a'],
  workout: ['#ddf7ea', '#7fd6a4'], outing: ['#dff1ff', '#7fb8ff'], music: ['#efe0ff', '#b58cff'], gaming: ['#e2e6ff', '#8f9bff'],
};
const ALIAS = { shop: 'shopping', sleep: 'sleeping' };
// 스토리 배경 그림 주소 (코디를 그리기 전에 먼저 깔 때 — 2팀 50번 스토리 카드)
export const storyBgUrl = (story) => (story?.path ? '' : `/ui/story-bg-${ALIAS[story?.pose] || story?.pose || 'outing'}.webp`);
function loadImg(src) {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = src;
  });
}
// 같은 사람·같은 포즈·같은 코디면 한 번 그린 걸 다시 씀 (스토리 넘길 때 다시 그리지 않게) — JPEG dataURL 약 150KB × 최근 24장 (약 3.6MB)
const storyArts = new Map(); // `포즈|코디` → Promise<dataURL>
export async function storyArtUrl(uid, story) {
  const pose = ALIAS[story?.pose] || story?.pose || 'outing';
  let look = null;
  try {
    look = await lookOf(uid);
  } catch {}
  const key = `${pose}|${JSON.stringify(look)}`;
  if (!storyArts.has(key)) {
    const job = drawStoryArt(pose, look);
    storyArts.set(key, job);
    job.catch(() => storyArts.delete(key));
    while (storyArts.size > 24) storyArts.delete(storyArts.keys().next().value);
  }
  return storyArts.get(key);
}
async function drawStoryArt(pose, look) {
  const W = 600, H = 720;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d');
  const bg = await loadImg(`/ui/story-bg-${pose}.webp`);
  if (bg && bg.naturalWidth) x.drawImage(bg, 0, 0, W, H);
  else {
    const [a, b] = POSE_BG[pose] || POSE_BG.outing;
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(255,255,255,.35)';
    for (let i = 0; i < 18; i++) {
      x.beginPath();
      x.arc((i * 173) % W, (i * 97) % (H * 0.7), 4 + (i % 4) * 3, 0, Math.PI * 2);
      x.fill();
    }
    x.fillStyle = 'rgba(255,255,255,.45)';
    x.beginPath();
    x.ellipse(W / 2, H - 46, 200, 34, 0, 0, Math.PI * 2);
    x.fill();
  }
  try {
    if (look) {
      const d = await dollCanvas(look);
      x.drawImage(d, (W - 450) / 2, 16, 450, 675);
    }
  } catch {}
  return c.toDataURL('image/jpeg', 0.9);
}

// ── 화면에 붙는 순간 채우기 ──
function fill(root) {
  if (!(root instanceof Element)) return;
  const list = root.matches?.('img[data-face],img[data-badge]') ? [root] : [];
  list.push(...root.querySelectorAll('img[data-face]:not([data-done]),img[data-badge]:not([data-done])'));
  for (const im of list) {
    if (im.dataset.done) continue;
    im.dataset.done = '1';
    if (im.dataset.face) faceUrl(im.dataset.face).then((u) => u && (im.src = u));
    else {
      const m = im.dataset.badge, own = () => (im.src = badgeUrl(m, im.dataset.bc, im.dataset.bn));
      if (ART_MISSING.has(m)) own();
      else {
        im.onerror = () => (ART_MISSING.add(m), (im.onerror = null), (im.onload = null), own());
        im.onload = () => ((im.onload = null), im.classList.add('art'));
        im.src = `/ui/group-badge-${m}.webp`;
      }
    }
  }
}
const CSS = `
img.av-face,img.av-badge{width:100%;height:100%;display:block;border-radius:50%;object-fit:cover;pointer-events:none}
img.av-badge{object-fit:contain}
.dm-av:has(> img.av-face),.dm-av:has(> img.av-badge){padding:0;overflow:hidden}
.dm-av.grp:has(> img.av-badge){background:transparent;box-shadow:none;border:none;border-radius:50%}
/* 그림 배지(갸루 스티커, 흰 다이컷 테두리)는 둥근 틀·자르기 없이 스티커만 */
img.av-badge.art{border-radius:0}
.dm-av.grp:has(> img.av-badge.art){overflow:visible;border-radius:0;background:transparent;box-shadow:none;border:none}
img.av-badge.av-mini{width:18px;height:18px;display:inline-block;vertical-align:-4px;margin-right:3px}
`;
export function initAvatarArt(g) {
  if (game) return;
  game = g;
  document.head.appendChild(Object.assign(document.createElement('style'), { id: 'avatar-art-css', textContent: CSS }));
  // 가볍게: 글자 노드·그림 없는 노드는 바로 넘김 (getElementsByTagName 은 살아 있는 목록이라 빠름) → 그림이 있는 노드만 fill
  new MutationObserver((ms) => {
    for (const m of ms)
      for (const n of m.addedNodes) {
        if (n.nodeType !== 1) continue;
        if (n.tagName === 'IMG' ? !n.dataset.done && (n.dataset.face || n.dataset.badge) : n.getElementsByTagName('img').length) fill(n);
      }
  }).observe(document.body, { childList: true, subtree: true });
  fill(document.body);
}

// ── 모임 표지: 멤버 인형 단체 사진 (2팀 50번 — 줄 목록 대신 모임 얼굴) ──
// 모임 색 바탕 + 바닥 그림자 + 반짝이 → 멤버 코디 전신을 가로로 겹쳐 세움 (가운데가 앞·크게) → 모임 이름 스티커
// 최대 6명 (더 많으면 앞 6명 · 나 먼저). 같은 멤버·같은 코디면 다시 그리지 않음
const groupPhotos = new Map();
export async function groupPhotoUrl(group, members) {
  const list = [...(members || [])].sort((a, b) => (b.me ? 1 : 0) - (a.me ? 1 : 0)).slice(0, 6);
  const looks = await Promise.all(list.map((m) => lookOf(m.me ? 'me' : m.uid).catch(() => BASE)));
  const key = `${group?.color}|${group?.name}|${JSON.stringify(looks)}`;
  if (!groupPhotos.has(key)) {
    const job = drawGroupPhoto(group, looks);
    groupPhotos.set(key, job);
    job.catch(() => groupPhotos.delete(key));
    while (groupPhotos.size > 6) groupPhotos.delete(groupPhotos.keys().next().value);
  }
  return groupPhotos.get(key);
}
async function drawGroupPhoto(group, looks) {
  const W = 720, H = 480;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d');
  const col = /^#[0-9a-f]{6}$/i.test(group?.color || '') ? group.color : '#ff4fa0';
  // 바탕: 모임 색 → 검정으로 (위가 밝게) + 스튜디오 빛
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, col);
  g.addColorStop(1, '#1d1418');
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  const r = x.createRadialGradient(W / 2, H * 0.35, 20, W / 2, H * 0.35, W * 0.6);
  r.addColorStop(0, 'rgba(255,255,255,.45)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = r;
  x.fillRect(0, 0, W, H);
  // 반짝이 (네 갈래 별)
  x.fillStyle = 'rgba(255,255,255,.8)';
  for (let i = 0; i < 16; i++) {
    const sx = (i * 211 + 37) % W, sy = (i * 97 + 23) % (H * 0.55), s = 4 + (i % 4) * 3;
    x.beginPath();
    x.moveTo(sx, sy - s); x.lineTo(sx + s * 0.25, sy - s * 0.25); x.lineTo(sx + s, sy); x.lineTo(sx + s * 0.25, sy + s * 0.25);
    x.lineTo(sx, sy + s); x.lineTo(sx - s * 0.25, sy + s * 0.25); x.lineTo(sx - s, sy); x.lineTo(sx - s * 0.25, sy - s * 0.25);
    x.fill();
  }
  // 바닥
  x.fillStyle = 'rgba(0,0,0,.35)';
  x.beginPath();
  x.ellipse(W / 2, H - 34, W * 0.44, 30, 0, 0, Math.PI * 2);
  x.fill();
  // 인형: 가운데가 앞 · 양옆으로 갈수록 살짝 작고 뒤로
  const n = looks.length || 1;
  const order = looks.map((l, i) => ({ l, i, d: Math.abs(i - (n - 1) / 2) })).sort((a, b) => b.d - a.d);
  const step = Math.min(150, (W - 180) / Math.max(1, n - 1));
  for (const { l, i, d } of order) {
    try {
      const doll = await dollCanvas(l);
      const k = 1 - d * 0.06, dh = 470 * k, dw = dh * (512 / 768);
      const cx = W / 2 + (i - (n - 1) / 2) * (n > 1 ? step : 0);
      x.drawImage(doll, cx - dw / 2, H - dh - 4 + d * 6, dw, dh);
    } catch {}
  }
  // 모임 이름 스티커 (흰 테두리 · 살짝 기울임)
  const name = String(group?.name || '').slice(0, 12);
  if (name) {
    x.save();
    x.translate(28, 30);
    x.rotate(-0.05);
    x.font = '900 34px sans-serif';
    const tw = x.measureText(name).width;
    x.fillStyle = '#fff';
    x.beginPath();
    x.roundRect(-6, -6, tw + 40, 58, 14);
    x.fill();
    x.fillStyle = '#1d1418';
    x.beginPath();
    x.roundRect(0, 0, tw + 28, 46, 10);
    x.fill();
    x.fillStyle = '#fff';
    x.textBaseline = 'middle';
    x.fillText(name, 14, 24);
    x.restore();
  }
  return c.toDataURL('image/jpeg', 0.88);
}

// ── 스토리 카드 그림 (2팀 50번 · 관리자팀 12/22 "인형 뜨는 속도" · "글자·그늘이 치마·신발을 가림") ──
// 재 보니 renderDoll 자체는 그림 파일이 받아져 있으면 한 장 10~30ms. 처음 한 장 200~300ms(PC)는 옷 그림 파일 받기·풀기이고,
// 그리기 줄(한 번에 하나) 때문에 사람마다 차례로 받고 풂 → ① 보일 사람들의 옷 그림을 한꺼번에 받고 풀어서 paperdoll 그림 기억에 넣어 둠
// ② 카드 크기(360×450)로 작게 · 인형을 위로 작게(아래 25%는 글자 자리라 치마·신발이 안 가려짐)
// ③ 한 번 그린 카드는 기억 + 이 기기에 최근 12장 저장 → 창을 다시 열거나 새로 고쳐도 바로
const warmed = new Set();
export async function prefetchLooks(uids) {
  const looksArr = await Promise.all([...new Set(uids)].map((u) => lookOf(u).catch(() => null)));
  for (const look of looksArr) {
    if (!look) continue;
    let layers = [];
    try {
      layers = layersOf({ ...look, makeup: normalizeMakeup(look.makeup || {}) });
    } catch {}
    const urls = new Set();
    const walk = (o, d = 0) => {
      if (!o || d > 3) return;
      if (typeof o === 'string') {
        if (/^\/[^ ]+\.(png|webp|jpg)$/.test(o)) urls.add(o);
      } else if (typeof o === 'object') for (const v of Object.values(o)) walk(v, d + 1);
    };
    for (const l of layers) walk(l.part);
    for (const u of urls) {
      if (warmed.has(u) || imgCache.has(u)) continue;
      warmed.add(u);
      if (imgCache.size > 120) continue; // paperdoll 그림 기억 칸(160)을 밀어내지 않게
      // paperdoll 그림 기억(imgCache)에 '받고 풀어 둔' 그림을 미리 넣음 — 처음 쓸 때 풀기(디코드)가 한 장씩 차례로 걸리던 것을 한꺼번에
      imgCache.set(u, new Promise((res) => {
        const im = new Image();
        im.onload = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => res(im));
        im.onerror = () => res(null);
        im.src = u;
      }));
    }
  }
}
const CARD_LS = 'garu-storycard-v1', CARD_MAX = 12;
const cardMem = new Map();
const hash = (s) => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
};
const cardLs = () => {
  try {
    return JSON.parse(localStorage.getItem(CARD_LS) || '[]');
  } catch {
    return [];
  }
};
export async function storyCardUrl(uid, story) {
  const pose = ALIAS[story?.pose] || story?.pose || 'outing';
  let look = null;
  try {
    look = await lookOf(uid);
  } catch {}
  const key = hash(`card3|${pose}|${JSON.stringify(look)}`);
  if (cardMem.has(key)) return cardMem.get(key);
  const saved = cardLs().find((x) => x[0] === key);
  if (saved) {
    const p = Promise.resolve(saved[1]);
    cardMem.set(key, p);
    return p;
  }
  const job = drawStoryCard(pose, look).then((u) => {
    if (u) {
      try {
        const list = cardLs().filter((x) => x[0] !== key);
        list.push([key, u]);
        while (list.length > CARD_MAX) list.shift();
        localStorage.setItem(CARD_LS, JSON.stringify(list));
      } catch {} // 자리가 모자라면 이번 실행 동안만 기억
    }
    return u;
  });
  cardMem.set(key, job);
  job.catch(() => cardMem.delete(key));
  return job;
}
async function drawStoryCard(pose, look) {
  const W = 360, H = 450;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d');
  const bg = await loadImg(`/ui/story-bg-${pose}.webp`);
  if (bg && bg.naturalWidth) {
    const s = Math.max(W / bg.naturalWidth, H / bg.naturalHeight), bw = bg.naturalWidth * s, bh = bg.naturalHeight * s;
    x.drawImage(bg, (W - bw) / 2, (H - bh) / 2, bw, bh);
  } else {
    const [a, b] = POSE_BG[pose] || POSE_BG.outing;
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
  }
  if (look) {
    const d = await dollCanvas(look);
    const dh = 300, dw = dh * (512 / 768);
    x.fillStyle = 'rgba(0,0,0,.18)';
    x.beginPath();
    x.ellipse(W / 2, 8 + dh - 6, dw * 0.32, 9, 0, 0, Math.PI * 2);
    x.fill();
    x.drawImage(d, (W - dw) / 2, 8, dw, dh); // 발끝 ≈ 308 (카드 68%) — 아래는 글자 자리 (두 줄 상자)
  }
  return c.toDataURL('image/jpeg', 0.82);
}
