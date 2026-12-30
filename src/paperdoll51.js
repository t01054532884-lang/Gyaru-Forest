// 51 새 아바타 그리기 (3팀 12/23, docs/art-ref/avatar51/CONNECT-PLAN.md) — avatar51Flag.js 의 A51 이 켜졌을 때만 renderDoll 이 불러옴
// 1차 묶음: 정면 기본 그리기 · 피부 · 머리 · 옷 색 바꾸기 · 속옷 · 기본 옷 4종 입고 벗기 · 맨발 98px · 화장 자리 0.64배 · 새 그림 없는 머리 · 옷은 기본 것으로 대신(B) · 뒷모습은 통 그림
// 좌표: 그림은 01-a 픽셀(1024×1536, 바닥 1523). 화면에 그릴 때는 지금 인형 틀(발 (512, 1480))에 K 배로 맞춰 발 자리를 그대로 둠
// 저장 데이터는 읽기만 함
import { WARMER_SHOES51 } from './avatar51Flag.js';
import { BIG, SMALL, faceToDoll, PATTERNS, renderDoll } from './paperdoll.js';
import { drawFace, withDefault, faceArtReady, BARE_MAKEUP, DEFAULT_MAKEUP, nailArtReady, nailPiece } from './face.js';

const DIR = '/doll51/';
const K = 0.94; // 01-a 키(1507) → 인형 틀. 작은 그림(256, 1/6)에서 번 꼭대기가 잘리지 않게 (1 이면 4px 잘림)
const GROUND = 1523, BAREFOOT = 1425;
// 화장 자리: 지금 얼굴 틀 눈 가운데 (412, 510) · (612, 510) → 01-a 눈동자 (450, 351) · (578, 350)
const EYE_OLD = [412, 510], EYE_NEW = [450, 351], FACE_K = 128 / 200;
// 눈 크기 (제작자 12/24 "눈이 너무 커"): 눈 · 눈 화장을 눈마다 제자리에서 줄임. 기준점은 눈 가운데보다 코 쪽 6px (두 눈이 벌어져 보이지 않게)
export const CHEEK_SCALE = 0.84, CHEEK_DY = -3; // 블러셔 자리 (관리자팀 12/24)
// 얼굴 자리 올리기 (제작자 12/24 "눈 높이가 너무 내려와서 얼굴형까지 이상해") — 제작자 얼굴형 그림의 눈 ~ 턱 비율에 가깝게. 큰 그림 px, 위로
export const FACE_UP = { eye: 12, nose: 7, mouth: 1, cheek: 8 };
// 턱이 기본(베이비)보다 긴 얼굴형: 길어진 만큼(px) 코 · 입도 조금씩 내림 (제작자 12/24 "길이 긴 애들은 코랑 입도 살짝씩 내려서")
export const CHIN_LONG = { slim: 8, idol: 7, diva: 12, catwalk: 18, runway: 19 }, LONG_NOSE = 0.3, LONG_MOUTH = 0.55;
const upOf = (n, shape) => upBase(n) - (CHIN_LONG[shape] || 0) * (n === 'nose' ? LONG_NOSE : n === 'mouth' || /^expr_[a-z]+_mouth$/.test(n) ? LONG_MOUTH : 0);
const upBase = (n) => (n === 'brows' ? FACE_UP.eye : n === 'nose' ? FACE_UP.nose : n === 'mouth' || /^expr_[a-z]+_mouth$/.test(n) ? FACE_UP.mouth : n?.startsWith('blush_') ? FACE_UP.cheek : 0);
const EYE_SCALE = 0.87; const EYE_PIVOT = [[456, 352], [568, 352]];

// 새 그림이 있는 옷 id (01-a 기본 옷). 나머지는 같은 칸의 이 그림으로 대신 그림 (CONNECT-PLAN 3절 B, test 확인용)
export const OWN51 = { top: 'tee', bottom: 'skirt', legs: 'leg_warmer_knit', shoes: 'maryjane_platform', hairStyle: 'bun' };

let META = null;
// 받기가 실패하면 META 를 비워 다음 그리기 때 다시 받음
// layers51.json 은 매번 서버에 확인(no-cache), 그림은 json 의 판 번호(v)를 ?v= 로 붙여 부름 → 배포 직후에도 새 json 과 옛 그림이 섞이지 않음
let VER = {};
const meta = () => (META ||= fetch(DIR + 'layers51.json', { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error('layers51.json ' + r.status); return r.json(); }).then((j) => ((VER = j.v || {}), j)).catch((e) => { META = null; throw e; }));
const urlOf = (file) => DIR + file + (VER[file] ? '?v=' + VER[file] : '');
const imgs = new Map();
function img(file) {
  let p = imgs.get(file);
  if (!p) { p = new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = urlOf(file); }); imgs.set(file, p); }
  return p;
}
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };

// ── 색 바꾸기 (bun/tools/compose.cjs ramp() 그대로) ─────────────────────────
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const toHsv = ([r, g, b]) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360; return [h, mx ? d / mx : 0, mx]; };
const toRgb = ([h, s, v]) => { const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c; const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]; return [r + m, g + m, b + m]; };
export function ramp(C) {
  const [h, sa, v] = toHsv(C); const sh = h >= 25 && h <= 75 ? 22 : 14, toward = h > 180 ? Math.min(360, h + sh) % 360 : Math.max(0, h - sh);
  const lum = 0.299 * C[0] + 0.587 * C[1] + 0.114 * C[2];
  const S = mix(toRgb([toward, Math.min(1, sa * 1.15 + (lum > 150 ? 0.22 : 0.05)), v * 0.55]), [110, 30, 55], lum > 150 ? 0.12 : 0.25), D = S.map((x) => x * 0.6), Hh = mix(C, [255, 255, 255], 0.4), G = mix([255, 255, 255], C, 0.25);
  const hS = toHsv(S), hC = toHsv(C);
  const hm = (u) => { let dh = hC[0] - hS[0]; if (dh > 180) dh -= 360; if (dh < -180) dh += 360; return toRgb([(hS[0] + dh * u + 360) % 360, Math.max(hS[1], hC[1]) * (1 - u) + hC[1] * u, hS[2] + (hC[2] - hS[2]) * u]); };
  return { G, D, at: (t) => (t <= 0.5 ? mix(D, S, Math.max(0, t) / 0.5) : t <= 0.85 ? hm((t - 0.5) / 0.35) : t <= 1.05 ? C : mix(C, Hh, Math.min(1, (t - 1.05) / 0.35))) };
}
const okHex = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);

// 색 바꾼 레이어 캐시 — 최근 것 RECOLOR_MAX 개만. 넘치면 Map 에서만 뺌 (캔버스 크기를 0 으로 만들면 아직 그리는 중인 다른 renderDoll51 이 깨짐 — 관리자팀 12/24). 메모리는 자동 정리
// 한도: 마을 한 화면에 필요한 (레이어, 색) 수를 재서 정함 — connect1/README.md
export const RECOLOR_MAX = 160, RECOLOR_BUDGET = 96 * 1048576; // 마을(주민 + 나) 75개 · 41MB (12/24 빌드판 402×874 에서 잼) → 개수 160 · 96MB 까지
const recolorCache = new Map(), recolorSize = new Map();
let recolorBytes = 0;
const dropRecolor = (k) => { recolorCache.delete(k); recolorBytes -= recolorSize.get(k) || 0; recolorSize.delete(k); };
const trimRecolor = (keep) => { for (const k of recolorCache.keys()) { if (recolorCache.size <= RECOLOR_MAX && recolorBytes <= RECOLOR_BUDGET) break; if (k !== keep) dropRecolor(k); } };
// L = { files: { mask, gloss, fixed: [x, y, w, h] }, mid }, name = 파일 앞이름 (${name}_mask.webp …)
async function recolored(L, name, color, accent = 0) {
  const key = `${name}|${color.toLowerCase()}${accent ? '|a' + accent : ''}`;
  let hit = recolorCache.get(key);
  if (hit) { recolorCache.delete(key); recolorCache.set(key, hit); return hit; }
  hit = (async () => {
    const f = L.files, boxes = ['mask', 'gloss', 'fixed'].filter((k) => f[k]).map((k) => f[k]);
    if (!boxes.length) return null;
    const x0 = Math.min(...boxes.map((b) => b[0])), y0 = Math.min(...boxes.map((b) => b[1])), x1 = Math.max(...boxes.map((b) => b[0] + b[2])), y1 = Math.max(...boxes.map((b) => b[1] + b[3]));
    const out = mk(x1 - x0, y1 - y0), o = out.getContext('2d');
    const R = ramp(hex(color)), mid = L.mid || 1, lut = new Uint8ClampedArray(256 * 3);
    for (let g = 0; g < 256; g++) { const c = R.at(g / 200 / mid); lut[g * 3] = c[0]; lut[g * 3 + 1] = c[1]; lut[g * 3 + 2] = c[2]; }
    const paint = async (k, fn) => {
      const im = await img(`${name}_${k}.webp`); if (!im) return;
      const [bx, by, bw, bh] = f[k], t = mk(bw, bh), tg = t.getContext('2d', { willReadFrequently: true });
      tg.drawImage(im, 0, 0); const d = tg.getImageData(0, 0, bw, bh), a = d.data;
      for (let i = 0; i < a.length; i += 4) if (a[i + 3]) fn(a, i);
      tg.putImageData(d, 0, 0); o.drawImage(t, bx - x0, by - y0);
    };
    if (accent) { const R2 = ramp(hex(HOT51)); for (let g = accent; g < 256; g++) { const c = R2.at(g / 200 / mid - 0.17); lut[g * 3] = c[0]; lut[g * 3 + 1] = c[1]; lut[g * 3 + 2] = c[2]; } } // 저지 흰 줄: 밝은 옷색이면 핫핑크
    if (f.mask) await paint('mask', (a, i) => { const g = a[i] * 3; a[i] = lut[g]; a[i + 1] = lut[g + 1]; a[i + 2] = lut[g + 2]; });
    const LT = name.includes('hair') ? 0.6 : 0; // 머리 선은 깊은 그늘 쪽으로 60%
    const gloss = () => f.gloss && paint('gloss', (a, i) => { a[i] = R.G[0]; a[i + 1] = R.G[1]; a[i + 2] = R.G[2]; });
    const fixed = () => f.fixed && paint('fixed', LT ? (a, i) => { for (let c = 0; c < 3; c++) a[i + c] = a[i + c] * (1 - LT) + R.D[c] * LT; } : () => {});
    if (name.includes('iris')) { await fixed(); await gloss(); } // 눈동자: 동공 · 선 위에 반짝 (eyefmt.cjs 순서)
    else { await gloss(); await fixed(); }
    return { cv: out, x: x0, y: y0 };
  })();
  recolorCache.set(key, hit);
  hit.then((r) => { if (r && recolorCache.get(key) === hit) { const b = r.cv.width * r.cv.height * 4; recolorSize.set(key, b); recolorBytes += b; trimRecolor(key); } }, () => { if (recolorCache.get(key) === hit) dropRecolor(key); }); // 실패한 것은 남기지 않음
  trimRecolor(key);
  return hit;
}

// 🐆 옷 무늬 (기획 46, 관리자팀 12/24 "51 에서는 무늬를 골라도 흰 옷"): 지금 인형과 같은 타일(public/doll/pattern-<id>.png)을 옷 마스크 안에만
//  마스크 회색 = 주름 그늘(바탕 200 = 1배, 어두우면 곱해서 그늘 · 밝으면 흰색 쪽) → 그 위에 윤기 · 선(_fixed) · 색 고정 층은 그대로 위에
//  타일 크기 = 지금 인형과 같음(큰 그림 1024 폭에서 230px, 작은 그림은 1.8배). 01-a 좌표에 고정이라 앞 · 뒤 · 걷기에서 같은 자리
const PATTERN_PX = 230, patTiles = new Map();
const patTile = (id) => { let p = patTiles.get(id); if (!p) { p = new Promise((res) => { const i = new Image(); i.onload = () => { const c = mk(i.width, i.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); res({ w: i.width, h: i.height, d: g.getImageData(0, 0, i.width, i.height).data }); }; i.onerror = () => res(null); i.src = `/doll/pattern-${id}.png`; }); patTiles.set(id, p); } return p; };
async function patterned(L, name, pat, boost = 1) {
  const key = `${name}|pat:${pat}|${boost}`;
  let hit = recolorCache.get(key);
  if (hit) { recolorCache.delete(key); recolorCache.set(key, hit); return hit; }
  hit = (async () => {
    const f = L.files, T = await patTile(pat); if (!T || !f.mask) return null;
    const boxes = ['mask', 'gloss', 'fixed'].filter((k) => f[k]).map((k) => f[k]);
    const x0 = Math.min(...boxes.map((b) => b[0])), y0 = Math.min(...boxes.map((b) => b[1])), x1 = Math.max(...boxes.map((b) => b[0] + b[2])), y1 = Math.max(...boxes.map((b) => b[1] + b[3]));
    const out = mk(x1 - x0, y1 - y0), o = out.getContext('2d'), mid = L.mid || 1, P = (PATTERN_PX * boost) / K; // 타일 한 장 = 01-a P px
    const draw = async (k, fn) => {
      const im = await img(`${name}_${k}.webp`); if (!im) return;
      const [bx, by, bw, bh] = f[k], t = mk(bw, bh), tg = t.getContext('2d', { willReadFrequently: true });
      tg.drawImage(im, 0, 0); const d = tg.getImageData(0, 0, bw, bh), a = d.data;
      for (let y = 0, i = 0; y < bh; y++) for (let x = 0; x < bw; x++, i += 4) if (a[i + 3]) fn(a, i, bx + x, by + y);
      tg.putImageData(d, 0, 0); o.drawImage(t, bx - x0, by - y0);
    };
    // 털 칸(files.fur, 퍼 재킷 838eda6): 무늬 없이 그림 속 털 색(L.fur, 빌드가 뽑은 가운데값) — 같은 밝기 공식에 타일 색 대신
    let FU = null; if (f.fur) { const im = await img(`${name}_fur.webp`); if (im) { const [fx, fy, fw, fh] = f.fur, t = mk(fw, fh), tg = t.getContext('2d', { willReadFrequently: true }); tg.drawImage(im, 0, 0); FU = { x: fx, y: fy, w: fw, h: fh, d: tg.getImageData(0, 0, fw, fh).data }; } }
    const FC = L.fur ? [1, 3, 5].map((k) => parseInt(L.fur.slice(k, k + 2), 16)) : [255, 255, 255];
    const furAt = (X, Y) => FU && X >= FU.x && Y >= FU.y && X < FU.x + FU.w && Y < FU.y + FU.h && FU.d[((Y - FU.y) * FU.w + (X - FU.x)) * 4 + 3] > 40;
    await draw('mask', (a, i, X, Y) => {
      const u = ((((X / P) % 1) + 1) % 1) * T.w | 0, v = ((((Y / P) % 1) + 1) % 1) * T.h | 0, j = (v * T.w + u) * 4, t = a[i] / 200 / mid, fur = furAt(X, Y);
      for (let c = 0; c < 3; c++) { const p = fur ? FC[c] : T.d[j + c]; a[i + c] = t <= 1 ? p * Math.max(0.35, t) : p + (255 - p) * Math.min(0.6, (t - 1) / 0.35); }
    });
    if (f.gloss) await draw('gloss', (a, i) => { a[i] = a[i + 1] = a[i + 2] = 255; });
    if (f.fixed) await draw('fixed', () => {});
    return { cv: out, x: x0, y: y0 };
  })();
  recolorCache.set(key, hit);
  hit.then((r) => { if (r && recolorCache.get(key) === hit) { const b = r.cv.width * r.cv.height * 4; recolorSize.set(key, b); recolorBytes += b; trimRecolor(key); } }, () => { if (recolorCache.get(key) === hit) dropRecolor(key); });
  trimRecolor(key);
  return hit;
}

// 원래 색 층을 한 색으로 (밝기는 그대로 곱함) — 하트 프린트를 밝은 옷 위에서 핫핑크로. 캐시는 색 바꾼 층과 같이
async function tinted(L, name, color) {
  const key = `${name}|tint${color.toLowerCase()}`;
  let hit = recolorCache.get(key);
  if (hit) return hit;
  hit = img(`${name}_orig.webp`).then((im) => {
    if (!im) return null;
    const [bx, by, bw, bh] = L.files.orig, t = mk(bw, bh), tg = t.getContext('2d', { willReadFrequently: true }), C = hex(color);
    tg.drawImage(im, 0, 0); const d = tg.getImageData(0, 0, bw, bh), a = d.data;
    for (let i = 0; i < a.length; i += 4) if (a[i + 3]) { const k = Math.min(1, (0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2]) / 235); a[i] = C[0] * k; a[i + 1] = C[1] * k; a[i + 2] = C[2] * k; }
    tg.putImageData(d, 0, 0);
    return { cv: t, x: bx, y: by };
  });
  recolorCache.set(key, hit);
  hit.then((r) => { if (r && recolorCache.get(key) === hit) { const b = r.cv.width * r.cv.height * 4; recolorSize.set(key, b); recolorBytes += b; trimRecolor(key); } }, () => { if (recolorCache.get(key) === hit) dropRecolor(key); });
  return hit;
}

// ── 이 겉모습에서 그릴 레이어 · 색 ─────────────────────────────
// 얼굴 · 머리 = face/doll2 새 층 (12/24 2차, face/v2/compose2.cjs 순서):
//  hair_back → 몸 · 옷 → neck_<얼굴형> → hair_behind → face_base_<얼굴형> → (화장 아래) → blush_<얼굴형> → hair_shade → nose → mouth → brows → 눈 → (화장 위) → hair_front → eyes_over
// 저장 id → 새 그림 (저장 값은 안 바꿈). 얼굴형 id 짝은 관리자팀 확인 전 3팀 안 (동글 = 확정 그림)
export const SHAPE51 = { round: 'default', oval: 'baby', vline: 'heart', long: 'slim', square: 'square', diva: 'diva', idol: 'idol', runway: 'runway', catwalk: 'catwalk' };
// 표정: 게임 저장 id → 새 그림 (버튼 · id 는 그대로). 메롱(tongue) · 심쿵(heart) 은 사진 찍기에서만 고름 (제작자 12/29, 저장 안 함)
export const EXPR51 = { smile: 'laugh', wink: 'wink', heart: 'heart', tongue: 'tongue' };
export const EYE51 = { normal: 'default', cat: 'cat', clear: 'dolly', big: 'bigglam', droopy: 'sleepy', small: 'foxy' }; // puppy 는 파일만 (아직 안 씀)
// 반환: { steps: [{ k: 'body' | 'face' | 'eyes' | 'mk', … }], lift, mkp }
//  body / face: { name, color | null, alpha } — 색 null = 원본(_orig) 그대로 · eyes: { set, lens | null } · mk: { stages, clip } (drawFace 화장)
export function plan51(outfit = {}, { bare = false, expr } = {}, M = META_NOW) {
  const o = outfit || {}, mkp = withDefault(o.makeup);
  // 상의 · 하의가 없으면 지금 인형처럼 흰 기본 티 · 치마 (layersOf 와 같음). 신발이 없으면 맨발 (지금은 흰 부츠 — 새 몸에선 맨발 98px 내림)
  // bare (확인용, 게임에서는 안 씀): 대신 입히는 흰 티 · 치마 없이 → 속옷이 보임
  const T0 = bare ? null : { id: 'tee', color: '#ffffff' }, B0 = bare ? null : { id: 'skirt', color: '#ffffff' };
  const top = o.dress || o.top || T0, bottom = o.dress || o.bottom || B0;
  const col = (it, def) => (okHex(it?.color) ? it.color : def);
  const skin = okHex(o.skin) ? o.skin : M?.skin0 || '#fc9c7c', hair = okHex(o.hair) ? o.hair : M?.hair0 || '#74344c';
  const C = {
    body: skin, tee: top ? col(top, '#ffffff') : null, skirt: bottom ? col(bottom, '#ffffff') : null,
    legwarmer: o.legs?.id ? col(o.legs, '#fd88ad') : null, shoes: o.shoes?.id ? col(o.shoes, '#fd81a6') : null,
  };
  const show = {
    tee: !!top, skirt: !!bottom, legwarmer: !!o.legs?.id, legwarmer_pearl: !!o.legs?.id,
    shoes: !!o.shoes?.id, shoes_buckle: !!o.shoes?.id, toenail: !o.shoes?.id,
  };
  const shape = SHAPE51[o.faceShape] || 'default', set = EYE51[o.eyes] || 'default';
  const blushDefault = mkp.blush.shape === DEFAULT_MAKEUP.blush.shape && mkp.blush.color === DEFAULT_MAKEUP.blush.color;
  const blushCustom = mkp.blush.shape !== 'none' && !blushDefault;
  // 눈썹: 기본 모양 · 크기 · 자리면 새 그림 눈썹 (색이 바뀌면 그 색으로, 진하기 = 투명도), 다른 모양이면 화장(drawFace) 눈썹, 없음이면 안 그림
  const B = mkp.brow, BB = BARE_MAKEUP.brow;
  const browArt = B.shape === BB.shape && (B.size ?? 1) === 1 && (B.pos ?? 1) === 1;
  const browMk = B.shape !== 'none' && !browArt;
  const lens = mkp.lens.color !== BARE_MAKEUP.lens.color ? mkp.lens.color : null;
  const lip = mkp.lip.shape !== 'none' && mkp.lip.color !== BARE_MAKEUP.lip.color ? mkp.lip.color : null;
  // 표정: 웃음(smile) = 감은 눈 둘(expr_laugh_eyes) + 활짝 입, 윙크 = 고른 눈 · 렌즈는 그림 왼쪽 눈만 + 오른쪽 감은 눈(expr_wink_eyes 오른쪽 반), 입은 기본
  const ex = EXPR51[expr] || null, hasEx = (n) => !!M?.face?.[n];
  const laugh = ex === 'laugh' && hasEx('expr_laugh_eyes'), tongue = ex === 'tongue' && hasEx('expr_tongue_mouth'), wink = (ex === 'wink' || tongue) && hasEx('expr_wink_eyes'), heart = ex === 'heart' && hasEx('expr_heart_hearts');
  // 심쿵 = 하트 눈(앞머리 위, 눈 · 눈 화장 안 그림) + 벌린 입 · 메롱 = 윙크 눈 + 혀 내민 입 (두 입은 색 고정)
  const exMouth = laugh && hasEx('expr_laugh_mouth') ? 'expr_laugh_mouth' : heart && hasEx('expr_heart_mouth') ? 'expr_heart_mouth' : tongue ? 'expr_tongue_mouth' : null;
  // 새 머리 (H1~H6 …): 빌드에 hair_front_<hairStyle> 이 있으면 그 머리의 앞 · 뒷머리 안쪽 · 이마 그늘을 쓰고, 기본 hair_behind · hair_back 은 안 그림 (귀를 다 덮는 머리). 없으면 지금처럼 번헤어
  const nh = M?.face?.['hair_front_' + o.hairStyle] ? o.hairStyle : null, HN = (n) => (nh ? `${n}_${nh}` : n);
  const steps = nh && !M.face[HN('hair_back')] ? [] : [{ k: 'face', name: HN('hair_back'), color: hair }];
  // 👜 몸 아래 손 칸 (가방 4종 3cb6951e, 관리자팀 12/24): under_<id> 는 몸(손)보다 아래 — 손잡이가 손가락 뒤. 앞 층(<id>)은 맨 끝 acc51 이라 손 · 옷 위
  //  장갑 지우기 층(<id>_erase, 손목까지)이 있으면 몸 · 속옷 · 손톱 층 바로 뒤(옷보다 먼저)에 그 자리를 지움 — 옷(소매)은 그대로 덮임. 핸드폰 · 클러치 · 장갑도 같은 자리
  const hw = o.hand?.id && M?.acc?.[o.hand.id]?.layer ? M.acc[o.hand.id] : null, body = bodySteps51(o, M, { top, bottom, C, show, T0, B0 });
  const auw = o.acc?.id && M?.acc?.[o.acc.id]?.layer && M.acc[o.acc.id].under ? o.acc : null; // acc 칸 손에 쥐는 소품(gem_strap 폰 스트랩)도 엄지 아래 층
  const gl51 = !!handErase51(M, o.hand);
  if (gl51) { let k = -1; body.forEach((st, j) => { if (BACK_IN_BODY.has(st.name)) k = j; }); body.splice(k + 1, 0, { k: 'erase', it: o.hand }, ...(auw ? [{ k: 'acc51', it: auw, under: true }] : [])); } // 장갑: 손 지운 뒤에 폰 아래 층 (먼저 그리면 엄지 자리와 같이 지워져 구멍)
  steps.push(...(hw?.under ? [{ k: 'acc51', it: o.hand, under: true }] : []), ...(auw && !gl51 ? [{ k: 'acc51', it: auw, under: true }] : []), ...body);
  // 깃 있는 옷(퍼 재킷 · 후디 · 니트 크롭, overNeck): 목 그림 바로 위에 다시 놓음 — 목 아래 끝이 깃 옆으로 올라오지 않게. 티처럼 목이 보이는 옷은 그대로 목 밑
  const onk = steps.filter((st) => st.overNeck); if (onk.length) steps.splice(0, steps.length, ...steps.filter((st) => !st.overNeck));
  // 📿 목걸이 · 귀걸이 새 그림 (B, 관리자팀 12/24): 목걸이는 앞머리 아래 — 깃 열린 겉옷(overNeck 'col')이면 옷 아래(목 그림 바로 위 → 열린 목 안에서만 보임), 그 밖(티 · 오프숄더 · 원피스 등)은 옷 위
  //  귀걸이(ear)는 앞머리 위 (아래 hair_front 뒤) · 뒷모습은 목걸이만 뒷머리 아래 (귀걸이는 뒤 그림 없음)
  const nkId = o.neck?.id && M?.acc?.[o.neck.id] ? o.neck.id : null, nkEar = !!(nkId && CL51?.[nkId]?.ear), nkStep = nkId ? [{ k: 'acc51', it: o.neck }] : [];
  const nkTop = !!(nkId && MUFF51.has(nkId)), nkUnder = !nkEar && !nkTop && neckUnder51(onk); // 머플러(nkTop)는 맨 위 (eyeTop 뒤, 머리 소품 · 모자 · acc 귀걸이는 acc51 이라 그 위)
  steps.push({ k: 'face', name: 'neck_' + shape, color: skin }, ...(nkUnder ? nkStep : []), ...onk, ...(nkId && !nkEar && !nkTop && !nkUnder ? nkStep : []), ...(nh ? [] : [{ k: 'face', name: 'hair_behind', color: hair }]), { k: 'face', name: 'face_base_' + shape, color: skin, clip: true });
  steps.push({ k: 'mk', stages: ['shading', 'highlight'], clip: true, up: () => upOf('nose', shape) }, ...(blushCustom ? [{ k: 'mk', stages: ['blush'], clip: true, cheek: true }] : []), { k: 'mk', stages: ['shadow', 'drawShadow', 'aegyo'], clip: true, eye: true }); // 볼 · 섀도 등 — 얼굴 칸 안에만
  if (mkp.blush.shape !== 'none' && blushDefault) steps.push({ k: 'face', name: 'blush_' + shape, color: null });
  steps.push({ k: 'face', name: HN('hair_shade'), color: null }, { k: 'face', name: 'nose', color: null }, exMouth ? { k: 'face', name: exMouth, color: laugh ? lip : null } : { k: 'face', name: 'mouth', color: lip });
  if (browArt && B.shape !== 'none') steps.push({ k: 'face', name: 'brows', color: B.color !== BB.color && okHex(B.color) ? B.color : null, alpha: Math.max(0, Math.min(1, (B.amount ?? 100) / 100)) });
  steps.push({ k: 'mk', stages: [...(browMk ? ['brow'] : []), 'drawBrow'], clip: false, up: () => FACE_UP.eye });
  if (laugh) steps.push({ k: 'face', name: 'expr_laugh_eyes', color: null, eye: true });
  else if (!heart) steps.push({ k: 'eyes', set, lens, half: wink ? 'L' : null });
  if (wink) steps.push({ k: 'face', name: 'expr_wink_eyes', color: null, eye: true, half: 'R' });
  // 🦋 속눈썹 그림 (12/24 a1788ff): 위 8종(colortip 838eda6 포함) · 아래 3종은 그림(M.lash), 그림 없는 것(아래 single)만 코드(face.js lashes51) — lashArt 로 코드가 그 부분을 건너뜀
  const LS = mkp.lashes, wantLash = LS.shape !== 'basic' || LS.lower !== 'nolower', lowId = LS.lower !== 'nolower' ? LS.lower : LS.shape === 'doll' ? 'dolllow' : null;
  const LU = !laugh && !heart && wantLash && M?.lash?.up?.[LS.shape] ? LS.shape : null, LL = !laugh && !heart && lowId && M?.lash?.low?.[lowId] ? lowId : null;
  const codeLash = wantLash && !(LU && (LL || !lowId));
  const over = laugh || heart ? ['point'] : [...(mkp.liner.shape !== 'none' && mkp.liner.shape !== 'basic' ? ['liner'] : []), ...(codeLash ? ['lashes'] : []), ...(mkp.draw ? ['drawLiner'] : []), 'point'];
  steps.push({ k: 'mk', stages: over, clip: false, eye: true, half: wink ? 'L' : null, lashArt: { up: !!LU, low: !!LL } }, ...(LU || LL ? [{ k: 'lash', up: LU, low: LL, set, half: wink ? 'L' : null }] : []), { k: 'mk', stages: ['mole', 'sticker'], clip: false, up: () => FACE_UP.nose }); // 눈 위 화장 (라인 · 속눈썹 · 점 · 스티커)
  const shB = hw && SHOULDER51.get(o.hand.id);
  steps.push(...(shB ? [{ k: 'acc51', it: o.hand }] : []), { k: 'face', name: HN('hair_front'), color: hair }, ...(shB ? [{ k: 'acc51', it: o.hand, clipY: [shB, 1536] }] : []), ...(nkEar ? nkStep : [])); // 어깨 가방은 옷 · 팔 위, 앞머리(긴 머리 옆 가닥) 아래 // 귀걸이는 앞머리 위 (관리자팀 12/24: 산 귀걸이가 긴 머리 8종에서 가려지지 않게 — 머리 소품 귀걸이 2종과 같은 규칙, 모자 귀덮개 · 귀마개는 acc 칸이라 그 위)
  // 바깥 속눈썹 끝을 앞머리 위로 (관리자팀 12/24 — 머리가 볼에 붙으면서 바깥 속눈썹이 40px 가려짐): 머리 12종 · 눈 6종 모두.
  //  그리는 동안 눈선 · 속눈썹 그림 · 눈 화장(라인 · 코드 속눈썹)과 감은 눈 그림(expr_*_eyes: 웃음 둘 · 윙크 오른쪽)을 따로 모아 두었다가(eyeTop), 앞머리 뒤에 눈마다 바깥 1/4 칸만 다시 그림
  //  새 표정 눈(심쿵 · 메롱 등)도 expr_<이름>_eyes 면 같은 규칙. 하트 눈처럼 통째로 머리 위에 둘 것은 eyeAll: true 단계로 앞머리 뒤에 넣음
  steps.push({ k: 'eyeTop' }, ...(heart ? [{ k: 'face', name: 'expr_heart_hearts', color: null, eye: true }] : []), ...(nkTop ? nkStep : []));
  return { steps, lift: o.shoes?.id ? 0 : GROUND - BAREFOOT, mkp, shape, set, skin, hair };
}
// ── 몸 · 옷 층 (12/24 옷 C1~C8 · 기본 옷 A 연결) ─────────────────────────
// 빌드에 묶인 옷(M.wear: 게임 id → { kind, layer, parts, back, backParts, over, accent, fixedColor })이 하나도 없으면 지금처럼 bun 층(LAYER_ORDER)
// 있으면 겹치는 순서: 몸 · 발톱 · 속옷 · 손톱 → 양말 · 워머(over 아님) → 신발 → 덧신는 워머(over) → 하의 → 상의 (원피스는 하의 · 상의 대신)
//  그림 없는 옷은 같은 칸의 기본 옷 A(tee · skirt · leg_warmer_knit · maryjane_platform)로, A 도 안 묶였으면 bun 층으로 대신 그림
//  색 고정 층(parts: 하트 프린트 · 지퍼 · 체인 …)은 그 옷 바로 위에 원래 색. 하트 프린트는 옷색이 밝으면 핫핑크 (흰 티에 흰 하트가 안 보임)
// 한 단계 진한 색: HSV 명도 × 0.78 · 채도 조금 더. 아주 어두운 색(명도 < 0.3)은 흰색 쪽으로 40% (검정 리본이 안 보이지 않게)
export const shade51 = (h) => { const [hh, sa, v] = toHsv(hex(h)); const c = v < 0.3 * 255 ? mix(hex(h), [255, 255, 255], 0.4) : toRgb([hh, Math.min(1, sa * 1.12 + 0.04), v * 0.78]); return '#' + c.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join(''); };
// 밝은 옷색에서도 print 층(호피 · 하트 · 버클 · 그림)을 원래 색 그대로 그리는 옷 (관리자팀 12/24 — 자홍으로 물들면 무늬가 뭉개짐). 저지 줄(accent)처럼 물들이기를 노린 옷은 여기 넣지 않음
export const PRINT_KEEP51 = new Set(['crop', 'shorts', 'knit_onepiece', 'rudolph_knee']);
export const HOT51 = '#ff3d9a', WAIST51 = 728; // 속옷 나누는 줄 (01-a y): 반바지 허리띠 선(732~752) 바로 위
const lumHex = (c) => { const [r, g, b] = hex(c); return 0.299 * r + 0.587 * g + 0.114 * b; };
export const brightCloth = (c) => okHex(c) && lumHex(c) > 200;
const OLD51 = { top: ['tee'], bottom: ['skirt'], legs: ['legwarmer', 'legwarmer_pearl'], shoes: ['shoes', 'shoes_buckle'] }, A51 = { top: 'tee', bottom: 'skirt', legs: 'leg_warmer_knit', shoes: 'maryjane_platform' };
// 기본 니트 레그워머와 함께 신는 신발 (제작자 12/29): 이 3가지와 맨발에서만 보임 (워머가 신발 위). 다른 신발을 신으면 워머를 안 그림 (저장된 옷은 그대로 → 신발을 바꾸면 다시 보임)
// (값은 avatar51Flag.js — 옷가게가 이 파일을 통째로 불러오지 않게)
function bodySteps51(o, M, { top, bottom, C, show }) {
  const W51 = M?.wear || {};
  if (!Object.keys(W51).length) return LAYER_ORDER.filter((name) => !(name in show) || show[name]).map((name) => ({ k: 'body', name, color: okHex(C[name]) ? C[name] : null }));
  // 속옷 (관리자팀 12/24 "가슴 · 허리에 회색 민소매가 비침"): 허리(WAIST51)에서 나눠 상의 · 원피스를 입으면 윗부분, 하의 · 원피스를 입으면 아랫부분을 안 그림
  //  → 앞이 열린 옷(퍼 재킷 · 후디 · 볼레로) 안은 피부. 다 벗었을 때(bare)와 상의만 · 하의만 입었을 때는 빈 쪽 속옷이 그대로
  const upOn = !!(o.dress || top), loOn = !!(o.dress || bottom);
  const out = LAYER_ORDER.filter((n) => n === 'body' || n === 'nails' || (n === 'innerwear' && !(upOn && loOn)) || (n === 'toenail' && !o.shoes?.id))
    .map((name) => ({ k: 'body', name, color: name === 'body' ? C.body : null, ...(name === 'innerwear' && (upOn || loOn) ? { clipY: upOn ? [WAIST51, 1536] : [0, WAIST51] } : {}) }));
  const leg = (kind) => kind === 'legs' || kind === 'shoes';
  const put = (kind, it, artId) => { // artId = M.wear 키 (없으면 bun 층)
    const color = okHex(it?.color) ? it.color : null;
    if (!artId) { for (const name of OLD51[kind] || []) out.push({ k: 'body', name, color: name.includes('_') ? null : color || C[name] || null, leg: leg(kind) }); return; }
    const w = W51[artId], L = M.wl?.[w.layer], c = w.fixedColor ? null : color || (L && !L.files.orig ? L.base || null : null), bright = brightCloth(c); // 색 안 고른 옷 = 그림 기본색 (색 바꾸는 옷은 _orig 를 안 묶음)
    const on = w.overNeck ? { overNeck: w.overNeck, wearId: artId } : {}, pat = !w.fixedColor && artId === it?.id && PATTERNS.includes(it?.pattern) ? it.pattern : null; // 무늬 옷 = 흰색 + pattern (그림이 대신 그려지는 옷엔 안 입힘 — 지금 인형도 실제 그림 옷만)
    out.push({ k: 'body', name: w.layer, color: c, leg: leg(kind), ...(kind === 'top' || kind === 'dress' ? { sleeve: true } : {}), back: w.back || null, ...(kind === 'shoes' ? { shoe: true } : {}), ...(kind === 'legs' && w.over ? { cover: true } : {}), accent: bright && w.accent && !pat ? w.accent : 0, ...(pat ? { pattern: pat } : {}), ...on });
    // 부품 앞 · 뒤는 이름으로 짝지음 (w_X ↔ wb_X). 번호로 짝지으면 앞 · 뒤 부품 수가 다를 때(어그 미니: 뒤에만 큐빅) 엉뚱한 뒷그림이 붙거나 빠졌음
    const bOf = (p) => w.backParts?.find((b) => b.slice(3) === p.slice(2)) || null;
    // w.shade: 옷색보다 한 단계 진한 색으로 칠하는 부품 (레그워머 리본 — 검정 · 아주 어두운 색은 한 단계 밝게)
    const sh = (p) => (w.shade?.includes(p) ? shade51(c || L?.base || W51[artId].def || '#fff3c4') : null);
    w.parts.forEach((p) => out.push({ k: 'body', name: p, ...(kind === 'top' || kind === 'dress' ? { sleeve: true } : {}), color: sh(p), tint: bright && p.endsWith('_print') && !PRINT_KEEP51.has(artId) ? HOT51 : null, leg: leg(kind), part: true, back: bOf(p), ...(kind === 'shoes' ? { shoe: true } : {}), ...on }));
    for (const b of w.backParts || []) if (b !== w.skinBack && !w.parts.some((p) => p.slice(2) === b.slice(3))) out.push({ k: 'body', name: b, ...(kind === 'top' || kind === 'dress' ? { sleeve: true } : {}), color: null, leg: leg(kind), part: true, backOnly: true, back: b, ...on }); // 뒤에만 있는 부품 (앞에서는 안 그림)
  };
  const artOf = (kind, it) => (it?.id && W51[it.id]?.kind === kind ? it.id : W51[A51[kind]] ? A51[kind] : null);
  const dress = o.dress && W51[o.dress.id]?.kind === 'dress' ? o.dress : null;
  const shoesIt = o.shoes?.id ? o.shoes : null, legsIt = o.legs?.id && !(o.legs.id === 'leg_warmer_knit' && shoesIt && !WARMER_SHOES51.has(shoesIt.id)) ? o.legs : null;
  const legsArt = legsIt && artOf('legs', legsIt), over = legsArt ? !!W51[legsArt].over : !!legsIt; // bun 레그워머는 지금처럼 신발 위
  // 뒤에서 발뒤꿈치가 보이는 신발(투명 힐): 아킬레스건 · 둥근 뒤꿈치 그림을 피부색으로 맨다리 바로 위에 (양말 · 신발은 그 위)
  const heel = shoesIt && W51[artOf('shoes', shoesIt)]?.skinBack;
  if (heel) out.push({ k: 'body', name: heel, color: C.body, leg: true, part: true, backOnly: true, back: heel });
  if (legsIt && !over) put('legs', legsIt, legsArt);
  // 나나 털 레그워머(신발 칸): 새 그림은 털만 있고 발이 맨발로 보임 → 지금 상품(옛 인형)처럼 밑에 갈색 기본 부츠(#8a5a3c)를 먼저 그림
  const UNDER51 = { legwarmer: { id: 'boots', color: '#8a5a3c' } };
  if (shoesIt && UNDER51[shoesIt.id] && W51[UNDER51[shoesIt.id].id]) put('shoes', UNDER51[shoesIt.id], UNDER51[shoesIt.id].id);
  if (shoesIt) put('shoes', shoesIt, artOf('shoes', shoesIt));
  if (legsIt && over) put('legs', legsIt, legsArt);
  if (dress) put('dress', dress, dress.id);
  else { if (bottom) put('bottom', bottom, artOf('bottom', bottom)); if (top) put('top', top, artOf('top', top)); }
  return out;
}
let LAYER_ORDER = [], META_NOW = null;
const BACK_IN_BODY = new Set(['body', 'toenail', 'innerwear', 'nails']); // back_body 한 장에 이미 그려져 있음 (속옷 · 손)

// 화장 (drawFace) — 얼굴 틀(512×448)을 지금 인형 자리 → 01-a 자리로 0.64 배 옮겨 그림
const faceBox = () => { const [ax, ay] = faceToDoll(0, 0), [bx] = faceToDoll(1, 0), fs = bx - ax; return { x: EYE_NEW[0] + (ax - EYE_OLD[0]) * FACE_K, y: EYE_NEW[1] + (ay - EYE_OLD[1]) * FACE_K, s: fs * FACE_K }; };
// 51 눈꺼풀 곡선 → drawFace opts.eye (얼굴 좌표 [cx, cy, rx, ry] + lids). 빌드가 eyes_clip 에서 뽑은 윗 · 아래 15점 (01-a)
//  속눈썹 · 아이라인 · 애교살 · 섀도가 옛 코드 눈 대신 51 눈 모양을 따라감. 눈 모양마다 같은 객체 (face.js 마스크 캐시 키)
const geo51Cache = new Map();
function eyeGeo51(M, set) {
  const e = M?.eyes?.[set] || M?.eyes?.default; if (!e?.lids) return null;
  if (!geo51Cache.has(e)) {
    const fb = faceBox(), F = ([x, y]) => [(x - fb.x) / fb.s, (y - fb.y) / fb.s];
    geo51Cache.set(e, Object.assign(e.lids.map((l) => { const up = l.up.map(F), lo = l.lo.map(F), ln = l.ln ? l.ln.map(F) : null, xs = [...up, ...lo].map((p) => p[0]), y0 = Math.min(...up.map((p) => p[1])), y1 = Math.max(...lo.map((p) => p[1])), x0 = Math.min(...xs), x1 = Math.max(...xs);
      return Object.assign([(x0 + x1) / 2, (y0 + y1) / 2, ((x1 - x0) / 2) * 1.03, ((y1 - y0) / 2) * 1.12], { lids: { up, lo, ...(ln ? { ln } : {}) } }); }), { v51: true })); // v51 = face.js 51 속눈썹 그리기
  }
  return geo51Cache.get(e);
}
// 속눈썹 그림을 눈 모양에 맞추기 (12/24 관리자팀 "아래 가닥이 흰자 위에 뜸 · 뿌리가 눈선 위에 뜸"):
//  기본 눈 곡선(D) → 이 눈 곡선(S): 눈 앞머리(0) → 눈꼬리(1) 비율로 x 를 옮기고, 줄마다 두 곡선의 높이 차만큼 세로로 옮김 (가닥마다 따로 붙음)
//  곡선 = lids.ln(윗선 위 가장자리) 또는 lids.lnl(아랫선 아래 가장자리) 15점에 2차 곡선을 맞춤 (튀는 점은 두 번 빼고 다시 맞춤)
const fit51 = new WeakMap();
function lidFit51(L, k) {
  let c = fit51.get(L); if (!c) fit51.set(L, (c = {}));
  if (c[k]) return c[k];
  const inner = L[k][0][0], outer = L[k][L[k].length - 1][0];
  let P = L[k].map(([x, y]) => [x, y]), f = null;
  for (let it = 0; it < 3; it++) {
    const n = P.length; let s0 = 0, s1 = 0, s2 = 0, s3 = 0, s4 = 0, t0 = 0, t1 = 0, t2 = 0;
    for (const [x, y] of P) { const u = (x - 512) / 100; s0++; s1 += u; s2 += u * u; s3 += u * u * u; s4 += u * u * u * u; t0 += y; t1 += u * y; t2 += u * u * y; }
    const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    const A = [[s0, s1, s2], [s1, s2, s3], [s2, s3, s4]], dA = det(A); if (!dA || n < 4) break;
    const sol = [0, 1, 2].map((j) => det(A.map((row, ri) => row.map((v, ci) => (ci === j ? [t0, t1, t2][ri] : v)))) / dA);
    f = (x) => { const u = (x - 512) / 100; return sol[0] + sol[1] * u + sol[2] * u * u; };
    const res = P.map(([x, y]) => Math.abs(y - f(x))), sd = Math.sqrt(res.reduce((p, q) => p + q * q, 0) / n);
    const keep = P.filter((_, j) => res[j] <= Math.max(1.5, 1.6 * sd)); if (keep.length === P.length || keep.length < 5) break; P = keep;
  }
  return (c[k] = { inner, outer, y: f || ((x) => L[k][7][1]) });
}
// 눈 모양 × 종류마다 손으로 더 내리는 값(01-a px, 12/24 관리자팀 "droopy × colortip 뿌리와 눈선 사이 아주 좁은 틈")
const LASH_DY51 = { sleepy: { colortip: 1.5 } };
function lashFit51(tg, im, box, DL, SL, k, a, dy0 = 0) {
  const Dc = lidFit51(DL, k), Sc = lidFit51(SL, k), dS = Dc.outer - Dc.inner, sS = Sc.outer - Sc.inner, sc = Math.abs(sS / dS);
  const [bx, by, bw, bh] = box, sx0 = im.width / bw; // webp 는 crop 상자 크기 그대로 (1:1)
  for (let c = 0; c < bw; c++) { const x = bx + c + 0.5, tt = (x - Dc.inner) / dS, X = Sc.inner + tt * sS, dy = Sc.y(X) - Dc.y(x) + dy0;
    tg.drawImage(im, c * sx0, 0, sx0, im.height, (X - sc / 2) * a, (by + dy) * a, (sc + 0.6) * a, bh * a); }
}
const lashGeo = (eg, la) => (eg && la && (la.up || la.low) ? Object.assign([...eg], { v51: true, lashArt: la }) : eg);
function makeupCanvas(makeup, stages, eye = null) {
  const c = mk(1024, 896); // 512×448 의 2배
  drawFace(c, makeup, { only: stages, ...(eye ? { eye } : {}) });
  return c;
}

// ── 걷기 (2차 준비, 12/24) ─────────────────────────────
// 다리 나눈 그림이 오기 전: 다리가 있는 레이어(몸 · 발톱 · 레그워머 · 신발)를 가랑이 아래에서 왼 · 오른 칸으로 잘라
// 가랑이 줄은 붙인 채 발 쪽만 옮김 (위 끝 고정 · 아래로 갈수록 기울이고 늘이거나 줄임) → 이음매가 안 생겨 치마 · 속옷이 없어도 끊기지 않음
// 옮기는 양 = 지금 인형 legOff 와 같음 (그림 왼쪽 다리 · 오른쪽 다리, [x, y] 큰 그림 px). 다리 칸: 앞 가랑이 812 · 가운데 512 (CONNECT-PLAN 5절)
// 뒷모습 통 그림: 치마 밑단(870) 아래 880 에서 자름 — 치마는 안 움직이게. 다리 나눈 그림이 오면 WALK 값과 LEG_LAYERS 만 바꾸면 됨
export const WALK = { front: { split: 812, mid: 512 }, back: { split: 880, mid: 512 } };
const LEG_LAYERS = new Set(['body', 'toenail', 'legwarmer', 'legwarmer_pearl', 'shoes', 'shoes_buckle']);
export const legOff51 = (frame) => (frame === 'walkL' ? [[-8, -20], [6, 10]] : frame === 'walkR' ? [[-6, 10], [8, -20]] : null);
// t (art 크기 캔버스, 레이어 하나) → g 에: 가랑이 위는 그대로, 아래 왼 · 오른 칸은 발 쪽만 옮겨서
function legWarp(g, t, a, { split, mid }, bottom, offs) {
  const W = t.width, H = t.height, sy0 = split * a, mx = mid * a, hb = Math.max(1, (bottom - split) * a);
  g.drawImage(t, 0, 0, W, sy0, 0, 0, W, sy0);
  for (const [i, [ox, oy]] of offs.entries()) {
    const x0 = i ? mx : 0, x1 = i ? W : mx;
    const c = (ox * a) / hb, k = (hb + oy * a) / hb; // x' = x + c(y − split), y' = split + k(y − split)
    g.save();
    g.setTransform(1, 0, c, k, -c * sy0, sy0 - k * sy0);
    g.drawImage(t, x0, sy0, x1 - x0, H - sy0, x0, sy0, x1 - x0, H - sy0);
    g.restore();
  }
}

// 퍼 재킷 V 맨 위 양옆 가로 눈금 (관리자팀 12/24 3차): V 구멍 윗선이 목 기둥 밖으로 조금 삐져나와 짧은 가로선으로 보임
//  옷 그림 가운데 세로줄에서 V 구멍이 시작하는 줄(holeTop)을 찾고, 그 바로 위 띠(선 두께)에서 목 기둥 가장자리 ~ V 구멍 가장자리 사이만 지움 → 밑의 몸 피부가 보여 목이 V 로 매끈하게 이어짐
function vTicks(tg, neckCol, a) {
  const W = tg.canvas.width, H = tg.canvas.height, cx = Math.round(512 * a);
  const d = tg.getImageData(0, 0, W, H).data, n = neckCol.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  const al = (x, y) => d[(y * W + x) * 4 + 3], nk = (x, y) => n[(y * W + x) * 4 + 3];
  let y0 = -1; for (let y = 0; y < H; y++) if (nk(cx, y) > 8) { y0 = y; break; }
  if (y0 < 0) return;
  let seen = false, top = -1;
  for (let y = y0; y < Math.min(H, y0 + Math.round(320 * a)); y++) { const v = al(cx, y); if (v > 40) seen = true; else if (seen && v < 10) { top = y; break; } }
  if (top < 0) return;
  const band = Math.max(2, Math.round(8 * a)), yr = Math.min(H - 1, top + Math.max(2, Math.round(4 * a)));
  // 목 그림 아래 끝 ~ V 구멍 사이 (목 기둥 폭): 깃 뒷띠 아랫선이 살색 사이 가로선으로 남음 → 이 틈도 지움 (밑은 몸 피부)
  let yB = y0; while (yB < H - 1 && nk(cx, yB + 1) > 8) yB++;
  if (top > yB) { const ey = Math.max(y0, yB - 2); let l = cx, r = cx; while (l > 0 && nk(l - 1, ey) > 8) l--; while (r < W - 1 && nk(r + 1, ey) > 8) r++; tg.clearRect(l, ey, r - l + 1, top - ey + 1); }
  for (const dir of [-1, 1]) {
    let hx = cx; while (hx > 0 && hx < W - 1 && al(hx, yr) < 10) hx += dir; // V 구멍 가장자리 (선 안쪽)
    let kx = cx; const ky = Math.max(0, top - band); while (kx > 0 && kx < W - 1 && nk(kx, ky) > 8) kx += dir; // 목 기둥 가장자리
    if ((hx - kx) * dir <= 0) continue;
    const x0 = Math.min(hx, kx), x1 = Math.max(hx, kx);
    tg.clearRect(x0, top - band, x1 - x0 + 1, band + 1);
  }
}

// 퍼 코트 V 위 끝 (관리자팀 12/24 ec1b5bb 검수): 목 옆선은 목 아래 끝(yE)에서 끝나고 V선은 그보다 16px 아래서 시작 →
//  그 사이로 목 그림의 퍼지는 피부가 옆으로 볼록 보이고, V선 맨 위 끝은 안쪽 갈고리로 꺾임
//  목 옆선 끝(목 그림의 어두운 선, 안쪽 가장자리 · 두께) → V선 안쪽 가장자리(yV)까지 같은 두께 곧은 선으로 잇고,
//  선 안쪽(갈고리)은 비우고(밑 = 목 · 몸 피부), 선 바깥에 비거나 어두운 칸(볼록 피부 · 갈고리 끝)은 그 줄의 가장 가까운 옷 칸으로 채움
//  목 기둥 지우기(destination-out) 뒤에 그림 — 그 앞에 그리면 목 기둥 자리에서 지워져 목 그림 피부가 다시 보임
const VJOIN51 = new Set(['fur_coat', 'fur_collar_jacket']);
// V 구멍 없이 가운데까지 막힌 깃(지퍼 패딩): vTicks 가 V 구멍을 못 찾고 목 폭 세로 띠를 밑단까지 지움 → 손질 안 함
const NOV51 = new Set(['short_padding']);
// 목 아래 끝 자르기(스키 재킷): 목 기둥 지우기를 목 옆선이 끝나는 줄까지만 → 그 아래 목 그림의 퍼지는 피부(둥근 볼록)는 옷 안쪽 깃이 덮음
const NECKTRIM51 = new Set(['ski_jacket']);
function neckEnd51(neckC, a) {
  const W = neckC.width, H = neckC.height, cx = Math.round(512 * a), n = neckC.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  const dk = (x, y) => { const k = (y * W + x) * 4; return n[k + 3] > 160 && 0.299 * n[k] + 0.587 * n[k + 1] + 0.114 * n[k + 2] < 80 && n[k] - n[k + 1] > 22 && n[k + 2] >= n[k + 1]; };
  let yT = -1; for (let y = 0; y < H; y++) if (n[(y * W + cx) * 4 + 3] > 8) { yT = y; break; }
  if (yT < 0) return -1;
  let yE = -1; for (const dir of [-1, 1]) { let seen = false; for (let y = yT + Math.round(20 * a); y < H; y++) { let hit = false, x = cx; for (let i = 0; i < Math.round(70 * a); i++, x += dir) if (dk(x, y)) { hit = true; break; } if (hit) seen = true; else if (seen) { yE = Math.max(yE, y - 1); break; } } }
  return yE;
} // 퍼 재킷도 같은 작은 갈고리 (12/24 관리자팀)
function vJoin(tg, neckC, a) {
  const W = tg.canvas.width, H = tg.canvas.height, cx = Math.round(512 * a);
  const img = tg.getImageData(0, 0, W, H), d = img.data, n = neckC.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  // 선 = 어두운 자주(r 이 g 보다 확실히 큼) — 검정 · 회색 천, 검은 머리는 선이 아님
  const dk = (A, x, y) => { const k = (y * W + x) * 4; return A[k + 3] > 160 && 0.299 * A[k] + 0.587 * A[k + 1] + 0.114 * A[k + 2] < 80 && A[k] - A[k + 1] > 22 && A[k + 2] >= A[k + 1]; }; // 자주 선은 파랑 ≥ 초록, 갈색 피부(#8a5533 · #5a3420)는 파랑 < 초록
  // 목 옆선 (줄마다 가운데에서 바깥으로 첫 어두운 칸 = 안쪽 가장자리, 이어지는 어두운 칸 수 = 두께)
  const nLine = (y, dir) => { let x = cx; const lim = Math.round(70 * a); for (let i = 0; i < lim; i++, x += dir) if (dk(n, x, y)) { let t = 0; while (t < lim && dk(n, x + dir * t, y)) t++; return [x, t]; } return null; };
  let yT = -1; for (let y = 0; y < H; y++) { const k = (y * W + cx) * 4; if (n[k + 3] > 8) { yT = y; break; } }
  if (yT < 0) return;
  const out = { L: null, R: null };
  for (const [side, dir] of [['L', -1], ['R', 1]]) {
    let yE = -1, last = null; const ts = []; for (let y = yT + Math.round(20 * a); y < H; y++) { const r = nLine(y, dir); if (!r) { if (last) { yE = y - 1; break; } continue; } last = r; ts.push(r[1]); }
    if (yE < 0 || !last) continue;
    // V선: yE 아래에서 옷 그림의 어두운 칸이 가운데 가까이 나오고 그 아래 6줄 연속 이어지는 첫 줄 — 갈고리 줄은 건너뛰도록 yE+ (갈고리 깊이)
    const vIn = (y) => { let x = cx; const lim = Math.round(70 * a); for (let i = 0; i < lim; i++, x += dir) if (dk(d, x, y)) return x; return null; };
    let yV = -1; for (let y = yE + 1; y < Math.min(H - 16, yE + Math.round(60 * a)); y++) { const xs = [0, 1, 2, 3, 4, 5, 6, 7].map((j) => vIn(y + j)); if (xs.every((x) => x != null) && Math.max(...xs) - Math.min(...xs) <= Math.max(2, 2 * a) && Math.abs(xs[0] - last[0]) <= 12 * a) { yV = y + Math.round(6 * a); break; } }
    if (yV < 0) continue;
    const tt = ts.slice(-8).sort((p, q) => p - q); out[side] = { dir, yE, yV, x0: last[0], x1: vIn(yV), t: Math.max(2, tt[tt.length >> 1]) };
  }
  for (const o of Object.values(out)) { if (!o) continue;
    const { dir, yE, yV, x0, x1, t } = o, lc = (() => { const k = (yV * W + x1 + dir * (t >> 1)) * 4; return d[k + 3] > 200 ? [d[k], d[k + 1], d[k + 2]] : [74, 20, 38]; })(); // V선 색
    for (let y = yE - 1; y <= yV; y++) { const u = (y - (yE - 1)) / (yV - (yE - 1)), xin = Math.round(x0 + (x1 - x0) * u), xo = xin + dir * t;
      for (let xx = xin - dir; dir < 0 ? xx < cx : xx > cx; xx -= dir) d[(y * W + xx) * 4 + 3] = 0; // 안쪽 = 갈고리 지움
      for (let xx = xin; xx !== xo; xx += dir) { const k = (y * W + xx) * 4; d[k] = lc[0]; d[k + 1] = lc[1]; d[k + 2] = lc[2]; d[k + 3] = 255; }
      let x = xo, src = -1; for (let i = 0; i < Math.round(40 * a); i++, x += dir) { const k = (y * W + x) * 4; if (d[k + 3] > 200 && !dk(d, x, y)) { src = k; break; } }
      if (src >= 0) for (let xx = xo; xx !== x; xx += dir) { const k = (y * W + xx) * 4; d[k] = d[src]; d[k + 1] = d[src + 1]; d[k + 2] = d[src + 2]; d[k + 3] = 255; } } }
  tg.putImageData(img, 0, 0);
}

// ── 그리기 ───────────────────────────────────────────
// renderDoll 과 같은 틀: size big = 1024×1536 인형 틀, small = 발 (128, 240) 기준 1/6
export async function renderDoll51(canvas, outfit, { size = 'big', dir = 'front', frame = 'stand', bare = false, expr } = {}) {
  const M = await meta();
  if (!LAYER_ORDER.length) LAYER_ORDER = M.order;
  // 🧖 온천 수건 (outfit.towel, 관리자팀 12/24): 수건 그림(onsen_towel)이 빌드에 있을 때만 — 머리 소품(acc 칸 모자 · 귀마개 · 핀)은 숨김, 손 소품(큐빅 네일)은 그대로
  const TWI = towel51(M, outfit);
  if (TWI && outfit.acc?.id && !HANDACC51.has(outfit.acc.id)) outfit = { ...outfit, acc: null };
  META_NOW = M;
  const big = size === 'big', W = canvas.width, H = canvas.height;
  let s = big ? W / BIG.w : W / SMALL.w / 6;
  let ox = big ? 0 : SMALL.foot[0] * (W / SMALL.w) - BIG.foot[0] * s;
  let oy = big ? 0 : SMALL.foot[1] * (W / SMALL.w) - BIG.foot[1] * s;
  let a = s * K; // 01-a 1px → 캔버스
  CL51 ||= (await import('./avatar.js')).CLOTHES; // 귀걸이(ear) · 색 고정 표시
  const P = plan51(outfit, { bare, expr: expr || outfit?.expr }, M);
  const back = dir === 'back';
  // 뒷모습: 옷 없는 뒷몸(back_body)은 보이는 옷 · 신발 층이 모두 뒷그림(back_<층>)을 가졌을 때만 씀 — 하나라도 없으면 옷까지 그려진 back_base (벗은 뒷모습이 나오지 않게)
  const BK = M.back || {};
  const useBody = back && !!BK.body && P.steps.every((st) => st.k !== 'body' || BACK_IN_BODY.has(st.name) || st.part || st.back || BK.wear?.[st.name]); // 색 고정 층(part)은 뒷그림이 없으면 안 그림
  // 밑 맞춤: back_base = 신발 밑 1517, back_body = 맨발 발바닥 1425 (신발 뒷그림이 들어오면 1517)
  const lift = back ? (useBody ? P.lift : GROUND - BK.sole) : P.lift; // back_body 는 앞 맨몸과 같은 발 → 앞과 같이 (신발 = 0 · 맨발 = 98)
  // 01-a (x, y) → 캔버스: (dx + a·x, dy + a·y)
  // 작은 그림(마을 256): 머리 소품 맨 위(별 −22 · 루돌프 뒤 −31)가 캔버스 위로 나가면 발 자리 그대로 두고 그만큼만 줄임 (신발 신으면 2~3.5px 잘렸음, 12/24)
  if (!big) { const nw = M.acc?.[TWI ? TWI.id : outfit?.acc?.id], top = M.wl?.[nw && (back ? nw.back : nw.layer)]?.files.orig?.[1], fy = SMALL.foot[1] * (W / SMALL.w);
    if (top != null && fy - a * (GROUND - lift - top) < 1) { s = (fy - 1) / (K * (GROUND - lift - top)); a = s * K; ox = SMALL.foot[0] * (W / SMALL.w) - BIG.foot[0] * s; oy = fy - BIG.foot[1] * s; } }
  const dx = ox + s * BIG.foot[0] * (1 - K), dy = oy + s * (BIG.foot[1] - (GROUND - lift) * K);
  const art = mk(Math.ceil(1024 * a), Math.ceil(1536 * a)), g = art.getContext('2d');
  g.imageSmoothingQuality = 'high';
  const twMask = TWI ? maskOf51(await eraseLoad51(M, TWI, back, outfit.hairStyle || 'default'), a, art.width, art.height) : null; // 수건 전에 지울 머리 칸 (머리 층에만)
  const put = (im, [x, y, w, h], to = g) => to.drawImage(im, x * a, y * a, w * a, h * a);
  const offs = legOff51(frame);
  // 걷는 장: 다리 레이어는 따로 그린 뒤 legWarp 로 (서 있는 장은 바로 g 에)
  const legDraw = (fn, bottom, w = WALK.front) => { if (!offs) return fn(g); const t = mk(art.width, art.height); fn(t.getContext('2d')); legWarp(g, t, a, w, bottom, offs); t.width = t.height = 0; };
  const drawR = (r, box, to) => (r.cv ? to.drawImage(r.cv, r.x * a, r.y * a, r.cv.width * a, r.cv.height * a) : put(r, box, to));
  // 신발 위 워머(cover): 신발 그림을 워머 밑단 위로는 지움 (부츠 목 · 털 깃이 워머 옆 · 위로 비치지 않게, 관리자팀 12/24)
  //  워머가 있는 세로 줄: 워머 맨 아래 점 위 10px 부터 위를 지움 (틈 없이 겹치게)
  //  워머 밖 줄(옆 · 두 발 사이): 같은 다리 쪽 가장 가까운 워머 줄의 밑단 높이에서 자르고, 멀어질수록 조금씩 내려 모서리를 둥글게 → 잘린 자리는 외곽선으로 닫음 (cutDraw)
  const LINE51 = '#3b1c26';
  const cutOf = (r, box) => { if (!r) return null; const c = mk(art.width, art.height), cg = c.getContext('2d', { willReadFrequently: true }); drawR(r, box, cg);
    const w = c.width, h = c.height, d = cg.getImageData(0, 0, w, h).data, yb = new Int32Array(w).fill(-1), mid = Math.round(512 * a), R = 5 * a, edge = [];
    for (let x = 0; x < w; x++) for (let y = h - 1; y >= 0; y--) if (d[(y * w + x) * 4 + 3] > 60) { yb[x] = y; break; }
    cg.clearRect(0, 0, w, h); cg.fillStyle = '#000';
    // 옆으로 불룩한 털처럼 다리 쪽 밑단(그 다리 줄들의 가운데값)보다 14px 넘게 위에서 끝나는 줄도 워머 밖 줄로 봄 (거기서 신발 선이 가시처럼 솟았음)
    for (const [x0, x1] of [[0, mid], [mid, w]]) { const v = []; for (let x = x0; x < x1; x++) if (yb[x] >= 0) v.push(yb[x]); if (!v.length) continue; v.sort((p, q) => p - q); const hm = v[v.length >> 1]; for (let x = x0; x < x1; x++) if (yb[x] >= 0 && yb[x] < hm - 14 * a) yb[x] = -1; }
    for (const [x0, x1] of [[0, mid], [mid, w]]) { const xs = []; for (let x = x0; x < x1; x++) if (yb[x] >= 0) xs.push(x); if (!xs.length) continue;
      for (let x = x0, k = 0; x < x1; x++) { while (k < xs.length - 1 && Math.abs(xs[k + 1] - x) <= Math.abs(xs[k] - x)) k++;
        let y; if (yb[x] >= 0) y = yb[x] - Math.round(10 * a); else { const dd = Math.min(Math.abs(x - xs[k]), 3 * R); y = yb[xs[k]] + Math.round((dd * dd) / (2 * R)); edge.push([x, y]); }
        if (y > 0) cg.fillRect(x, 0, 1, y); } }
    c.edge = edge; return c; };
  // 자른 뒤: 워머 밖 줄에서 잘린 자리 바로 밑에 신발이 남아 있으면 그 자리를 따라 외곽선 (둥근 끝)
  const cutDraw = (fn, cut) => (to) => { const t = mk(art.width, art.height), tg = t.getContext('2d', { willReadFrequently: true }); fn(tg); tg.globalCompositeOperation = 'destination-out'; tg.drawImage(cut, 0, 0); tg.globalCompositeOperation = 'source-over';
    const E = cut.edge || []; if (E.length) { const ys = E.map((e) => e[1]), y0 = Math.max(0, Math.min(...ys)), y1 = Math.min(t.height - 1, Math.max(...ys) + 3), dd = tg.getImageData(0, y0, t.width, y1 - y0 + 1).data, on = (x, y) => y >= y0 && y <= y1 && dd[((y - y0) * t.width + x) * 4 + 3] > 120;
      tg.strokeStyle = LINE51; tg.lineWidth = Math.max(1.5, 3.2 * a); tg.lineCap = tg.lineJoin = 'round'; let run = null;
      const flush = () => { if (run && run.length > 1) { tg.beginPath(); run.forEach(([x, y], i) => (i ? tg.lineTo(x + 0.5, y + 0.5) : tg.moveTo(x + 0.5, y + 0.5))); tg.stroke(); } else if (run && run.length === 1) { tg.beginPath(); tg.arc(run[0][0] + 0.5, run[0][1] + 0.5, tg.lineWidth / 2, 0, 7); tg.fillStyle = LINE51; tg.fill(); } run = null; };
      let px = -9; for (const [x, y] of E) { const hit = on(x, y + 1) || on(x, y + 2); if (!hit || x !== px + 1) flush(); if (hit) (run ||= []).push([x, y]); px = x; } flush(); }
    to.drawImage(t, 0, 0); t.width = t.height = 0; };
  if (back && M.back.file) { // 옛 layers51.json (통 그림 한 장)
    const im = await img(M.back.file); if (im) legDraw((to) => put(im, M.back.box, to), M.back.sole, WALK.back);
  } else if (back) {
    // 뒷모습 3층: 바탕(머리 없는 몸, 피부만 색) → 옷 뒷그림(옷 없는 뒷몸 back_body 가 있을 때만) → 뒷머리(머리 기준색). 머리 id 별 back_hair_<id> 가 있으면 그것, 없으면 번헤어 뒤
    const B = BK, bn = useBody ? 'back_body' : 'back_base', BE = useBody ? B.body : B.base;
    const hid = B.hair[outfit?.hairStyle] ? outfit.hairStyle : 'default', HE = B.hair[hid], hn = hid === 'default' ? 'back_hair' : 'back_hair_' + hid;
    const nkB = outfit?.neck?.id && M.acc?.[outfit.neck.id], hwB = outfit?.hand?.id && M.acc?.[outfit.hand.id]?.layer ? M.acc[outfit.hand.id] : null, heW = handErase51(M, outfit?.hand);
    // 뒤 손 칸: back_under_<id> 는 뒷몸 아래, 장갑 지우기(back_<id>_erase)는 뒷몸 바로 뒤(옷 뒷그림 전), back_<id> 는 맨 끝 acc51
    const [huB, heB, gwB] = await Promise.all([hwB?.backUnder ? accLoad51(M, outfit.hand, true, true) : null, heW?.backErase ? eraseLoad51(M, outfit.hand, true) : null, hwB && heW?.backErase ? accLoad51(M, outfit.hand, true) : null]);
    const gMaskB = heB ? gloveCut51(gwB, heB, a, art.width, art.height) : null;
    if (huB) accPut51(g, huB, a);
    const awB = outfit?.acc?.id && M.acc?.[outfit.acc.id]?.layer && M.acc[outfit.acc.id].backUnder ? await accLoad51(M, outfit.acc, true, true) : null; // acc 칸 쥐는 소품(폰 스트랩) 뒤 아래 층
    if (awB && !heB) accPut51(g, awB, a);
    const wear = useBody ? P.steps.filter((st) => st.k === 'body' && (st.back || B.wear[st.name])) : [];
    const wearLoad = (st) => { if (!st.back) return img(`back_${st.name}_orig.webp`); const L = M.wl[st.back]; if (!L) return null; if (st.pattern && L.files.mask) return patterned(L, st.back, st.pattern, big ? 1 : 1.8); if (st.color && L.files.mask) return recolored(L, st.back, st.color, st.accent); if (st.tint && L.files.orig) return tinted(L, st.back, st.tint); return L.files.orig ? img(`${st.back}_orig.webp`) : null; };
    const [rest, skin, hairR, ...wr] = await Promise.all([
      BE.files.rest ? img(bn + '_rest.webp') : null,
      BE.files.mask ? recolored({ files: { mask: BE.files.mask }, mid: BE.mid }, bn, P.skin) : null,
      HE ? recolored(HE, hn, P.hair) : null,
      ...wear.map(wearLoad),
    ]);
    const wbox = (st) => (st.back ? M.wl[st.back].files.orig : B.wear[st.name]), wci = wear.findIndex((st) => st.cover), wcut = wci >= 0 ? cutOf(wr[wci], wbox(wear[wci])) : null;
    legDraw((to) => { if (skin) drawR(skin, null, to); if (rest) put(rest, BE.files.rest, to); if (heB) erasePut51(to, heB, a); wear.forEach((st, i) => { if (!wr[i]) return; let one = (t2) => drawR(wr[i], wbox(st), t2); if (st.sleeve && gMaskB) one = sleeveCut51(one, gMaskB, art.width, art.height); st.shoe && wcut ? cutDraw(one, wcut)(to) : one(to); }); }, GROUND - lift, WALK.back);
    if (awB && heB) accPut51(g, awB, a); // 장갑: 손 지운 뒤에 (먼저 그리면 엄지 자리와 같이 지워져 구멍)
    const shR = hwB && SHOULDER51.has(outfit.hand.id) ? await accLoad51(M, outfit.hand, true) : null; // 뒤 어깨 가방: 끈 · 몸통 모두 뒷머리 아래 (관리자팀 12/24 — 긴 머리면 뒤에서 가려지는 게 자연스러움, 머플러와 같은 기준)
    if (shR) accPut51(g, shR, a);
    if (nkB) accPut51(g, await accLoad51(M, outfit.neck, true), a); // 뒤 목걸이 · 귀걸이: 뒷머리 아래
    if (hairR) { const hd = (to) => drawR(hairR, null, to); (twMask ? maskCut51(hd, twMask, art.width, art.height) : hd)(g); }
  } else {
    // 그림 미리 불러오기 (나란히): 층마다 { cv, x, y } (색 바꾼 것) 또는 Image (원본) 또는 null
    const layerOf = (st) => (st.k === 'body' ? M.layers[st.name] || M.wl?.[st.name] : M.face[st.name]);
    const load = (st) => {
      const L = st.backOnly ? null : layerOf(st); if (!L) return Promise.resolve(null);
      if (st.pattern && L.files.mask) return patterned(L, st.name, st.pattern, big ? 1 : 1.8);
      if ((st.color || !L.files.orig) && L.files.mask) return recolored(L, st.name, st.color || (st.name.startsWith('hair') ? M.hair0 : L.base || M.skin0), st.accent);
      if (st.tint && L.files.orig) return tinted(L, st.name, st.tint);
      return L.files.orig ? img(`${st.name}_orig.webp`) : Promise.resolve(null);
    };
    const eyeLoad = (st) => {
      const e = M.eyes[st.set] || M.eyes.default, p = `eyes51_${M.eyes[st.set] ? st.set : 'default'}`;
      const iris = st.lens && e.iris_mask ? recolored({ files: { mask: e.iris_mask, gloss: e.iris_gloss, fixed: e.iris_fixed }, mid: e.mid }, p + '_iris', st.lens) : e.iris ? img(p + '_iris_orig.webp') : Promise.resolve(null);
      return Promise.all([e.white && img(p + '_white_orig.webp'), iris, e.line && img(p + '_line_orig.webp'), e.clip && img(p + '_clip_orig.webp')]).then(([white, ir, line, clip]) => ({ e, white, iris: ir, line, clip }));
    };
    const lashLoad = (st) => Promise.all(['L', 'R'].map((sd) => Promise.all([st.up ? img(`lash51_${st.up}_${sd}_orig.webp`) : null, st.low ? img(`lashlow51_${st.low}_${sd}_orig.webp`) : null])));
    const jobs = P.steps.map((st) => (st.k === 'acc51' ? accLoad51(M, st.it, false, !!st.under) : st.k === 'erase' ? eraseLoad51(M, st.it, false) : st.k === 'eyes' ? eyeLoad(st) : st.k === 'lash' ? lashLoad(st) : st.k === 'mk' ? Promise.resolve(null) : load(st)));
    await faceArtReady(outfit?.makeup);
    const fb = faceBox();
    // 눈 줄이기: 왼눈 · 오른눈 칸을 나눠 각자 기준점에서 EYE_SCALE 배
    const eyeFit = (to, fn, half) => { for (const [i, [px, py]] of EYE_PIVOT.entries()) { if (half && (half === 'L') === !!i) continue; to.save(); to.beginPath(); to.rect(i ? 512 * a : 0, 0, i ? art.width : 512 * a, art.height); to.clip(); to.translate(px * a, (py - FACE_UP.eye) * a); to.scale(EYE_SCALE, EYE_SCALE); to.translate(-px * a, -py * a); fn(to, i); to.restore(); } };
    const putFace = (c, clip, eye, half, cheek, up, dst = g) => {
      const w = 512 * fb.s * a, h = 448 * fb.s * a;
      const one = (to) => to.drawImage(c, fb.x * a, fb.y * a, w, h), all = (to) => { if (eye) eyeFit(to, one, half); else if (cheek) { to.save(); to.translate(512 * a, 0); to.scale(CHEEK_SCALE, 1); to.translate(-512 * a, (CHEEK_DY - FACE_UP.cheek) * a); one(to); to.restore(); } else if (up) { to.save(); to.translate(0, -up * a); one(to); to.restore(); } else one(to); }; // cheek = 고른 블러셔를 볼 안쪽으로 (새 얼굴은 볼이 좁아 바깥이 잘렸음)
      if (!clip) { all(dst); return; }
      const t = mk(art.width, art.height), tg = t.getContext('2d');
      all(tg);
      tg.globalCompositeOperation = 'destination-in'; tg.drawImage(clip, 0, 0);
      g.drawImage(t, 0, 0);
    };
    const res = await Promise.all(jobs);
    let faceClip = null, neckC = null, neckCol = null, eyeTop = null, gloveR = null;
    const topG = () => (eyeTop ||= mk(art.width, art.height)).getContext('2d', { willReadFrequently: true });
    // 모은 눈 위 그림(eyeTop)에서 눈마다(그림 왼 · 오른 반) 칸을 재고 바깥 1/4 + 그 바깥만 g 에 다시 그림 (눈 줄 y 180~560 안에서만 잼)
    const drawEyeTop = () => { if (!eyeTop) return; const w = eyeTop.width, y0 = Math.round(180 * a), y1 = Math.min(eyeTop.height, Math.round(560 * a)), mid = Math.round(512 * a);
      const d = topG().getImageData(0, y0, w, y1 - y0).data;
      for (const [x0, x1] of [[0, mid], [mid, w]]) { let l = w, rr = -1, t = y1, b = -1;
        for (let y = 0; y < y1 - y0; y++) for (let x = x0; x < x1; x++) if (d[(y * w + x) * 4 + 3] > 40) { if (x < l) l = x; if (x > rr) rr = x; if (y < t) t = y; if (y > b) b = y; }
        if (rr < 0) continue; const q = Math.round((rr - l) * 0.25);
        g.save(); g.beginPath(); g.rect(x0 ? rr - q : x0, y0 + t - 2, x0 ? x1 - (rr - q) : l - x0 + q, b - t + 4); g.clip(); g.drawImage(eyeTop, 0, 0); g.restore(); }
      eyeTop.width = eyeTop.height = 0; eyeTop = null; };
    const cci = P.steps.findIndex((st) => st.cover), ccut = cci >= 0 ? cutOf(res[cci], layerOf(P.steps[cci]).files.orig) : null;
    // 목 폭 기둥 (overNeck 'col'): 목 그림 줄마다 왼 · 오른 끝을 위에서 아래로 좁아지기만 하게 → 아래쪽 어깨로 퍼지는 부분은 빠짐. 그 안의 목 피부 = 옷깃을 지우는 자리
    const neckColOf = () => {
      if (neckCol || !neckC) return neckCol;
      const w = neckC.width, h = neckC.height, d = neckC.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
      const col = mk(w, h), cg = col.getContext('2d'); let L = -1, R = w;
      cg.fillStyle = '#000'; cg.beginPath();
      for (let y = 0; y < h; y++) { let l = -1, rr = -1; for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 8) { if (l < 0) l = x; rr = x; } if (l < 0) continue; if (L < 0) { L = l; R = rr; } else { L = Math.max(L, l); R = Math.min(R, rr); } if (R > L) cg.rect(L, y, R - L + 1, 1); }
      cg.fill(); cg.globalCompositeOperation = 'destination-in'; cg.drawImage(neckC, 0, 0);
      return (neckCol = col);
    };
    for (const [i, st] of P.steps.entries()) {
      const r = res[i];
      if (st.backOnly) continue;
      if (st.k === 'lash') { // 속눈썹 그림 (기본 눈 위에 그린 01-a 층) → 이 눈 모양에 세로 1px 줄마다 맞춰 그림 (lashFit51), 눈 뜬 칸(흰자 · 눈동자) 위는 지움
        const e = M.eyes[P.set] || M.eyes.default, D = M.eyes.default, imgs = r;
        if (imgs && e.lids && D.lids) {
          const t = mk(art.width, art.height), tg = t.getContext('2d');
          for (const i of [0, 1]) { const sd = i ? 'R' : 'L', [up, low] = imgs[i];
            if (up && st.up) lashFit51(tg, up, M.lash.up[st.up][sd], D.lids[i], e.lids[i], 'ln', a, LASH_DY51[P.set]?.[st.up] || 0);
            if (low && st.low) lashFit51(tg, low, M.lash.low[st.low][sd], D.lids[i], e.lids[i], 'lnl', a);
            const L = e.lids[i]; tg.globalCompositeOperation = 'destination-out'; tg.beginPath(); [...L.up, ...[...L.lo].reverse()].forEach(([x, y], k) => (k ? tg.lineTo(x * a, y * a) : tg.moveTo(x * a, y * a))); tg.closePath(); tg.fill(); tg.globalCompositeOperation = 'source-over'; }
          eyeFit(g, (to) => to.drawImage(t, 0, 0), st.half); eyeFit(topG(), (to) => to.drawImage(t, 0, 0), st.half);
        }
        continue;
      }
      if (st.k === 'mk') { if (st.stages.length && (!st.clip || faceClip)) putFace(makeupCanvas(outfit?.makeup, st.stages, st.eye ? lashGeo(eyeGeo51(M, P.set), st.lashArt) : null), st.clip ? faceClip : null, st.eye, st.half, st.cheek, st.up?.()); if (st.lashArt && st.stages.length) putFace(makeupCanvas(outfit?.makeup, st.stages, lashGeo(eyeGeo51(M, P.set), st.lashArt)), null, true, st.half, false, undefined, topG()); continue; }
      if (st.k === 'eyeTop') { drawEyeTop(); continue; }
      if (st.k === 'acc51') { if (st.clipY) { g.save(); g.beginPath(); g.rect(0, st.clipY[0] * a, art.width, (st.clipY[1] - st.clipY[0]) * a); g.clip(); accPut51(g, r, a); g.restore(); } else accPut51(g, r, a); continue; }
      if (st.k === 'erase') { if (r) { erasePut51(g, r, a); gloveR = gloveCut51(await accLoad51(M, st.it, false), r, a, art.width, art.height); } continue; }
      if (!r) continue;
      if (st.k === 'eyes') { // 흰자 → 눈동자(눈 뜬 칸 안) → 눈 선
        const { e, white, iris, line, clip } = r;
        let irisC = null;
        if (iris) {
          const t = mk(art.width, art.height), tg = t.getContext('2d');
          drawR(iris, e.iris, tg);
          if (clip) { tg.globalCompositeOperation = 'destination-in'; put(clip, e.clip, tg); }
          irisC = t;
        }
        eyeFit(g, (to) => { if (white) put(white, e.white, to); if (irisC) to.drawImage(irisC, 0, 0); if (line) put(line, e.line, to); }, st.half);
        if (line) eyeFit(topG(), (to) => put(line, e.line, to), st.half);
        continue;
      }
      const box = layerOf(st).files.orig;
      const up = st.k === 'face' ? upOf(st.name, P.shape) * a : 0;
      let draw = (to) => { if (st.clipY) { to.save(); to.beginPath(); to.rect(0, st.clipY[0] * a, art.width, (st.clipY[1] - st.clipY[0]) * a); to.clip(); drawR(r, box, to); to.restore(); return; } if (!up) return drawR(r, box, to); to.save(); to.translate(0, -up); drawR(r, box, to); to.restore(); };
      if (st.shoe && ccut) draw = cutDraw(draw, ccut);
      if (st.sleeve && gloveR) draw = sleeveCut51(draw, gloveR, art.width, art.height);
      if (twMask && st.k === 'face' && st.name.startsWith('hair')) draw = maskCut51(draw, twMask, art.width, art.height); // 수건 위로 삐져나온 머리만 (얼굴 · 귀 · 귀걸이는 안 지움)
      if (st.alpha != null && st.alpha < 1) g.globalAlpha = st.alpha;
      // 부품 층(st.part: 쇠 장식 등)은 V 손질(vTicks · vJoin) 안 함 — 가운데 버클을 V 구멍으로 보고 지웠음
      if (st.overNeck === 'col' && neckColOf()) { const t = mk(art.width, art.height), tg = t.getContext('2d'); draw(tg); if (!st.part && !NOV51.has(st.wearId)) vTicks(tg, neckCol, a); tg.globalCompositeOperation = 'destination-out'; { const yE = NECKTRIM51.has(st.wearId) ? neckEnd51(neckC, a) : -1; if (yE > 0) { tg.save(); tg.beginPath(); tg.rect(0, 0, art.width, yE + 1); tg.clip(); tg.drawImage(neckCol, 0, 0); tg.restore(); } else tg.drawImage(neckCol, 0, 0); } tg.globalCompositeOperation = 'source-over'; if (!st.part && VJOIN51.has(st.wearId)) vJoin(tg, neckC, a); g.drawImage(t, 0, 0); t.width = t.height = 0; }
      else if (st.k === 'body' && (LEG_LAYERS.has(st.name) || st.leg)) legDraw(draw, GROUND - P.lift); else if (st.eye) { eyeFit(g, draw, st.half); if (/^expr_[a-z]+_eyes$/.test(st.name)) eyeFit(topG(), draw, st.half); } else draw(g);
      if (st.k === 'face' && st.name.startsWith('neck_')) { neckC = mk(art.width, art.height); draw(neckC.getContext('2d')); }
      g.globalAlpha = 1;
      if (st.clip) { faceClip = mk(art.width, art.height); draw(faceClip.getContext('2d')); }
    }
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(art, dx, dy);
  art.width = art.height = 0;
  if (!back && !handErase51(M, outfit?.hand)) await nails51(ctx, outfit, big, dx, dy, a); // 장갑(손 지우는 층)을 끼면 손톱 안 그림
  await acc51(ctx, outfit, M, { dir, dx, dy, a });
  if (TWI) accPut51(ctx, await accLoad51(M, TWI, back), a, dx, dy); // 수건은 머리 소품처럼 맨 위
}

// 👜 소품 칸 (acc · hand · neck · belt, 관리자팀 12/24): 51 새 그림이 오면 id 별로 바꿔 끼우고, 없으면 지금 인형 그림을 51 자리로 옮겨 그림 (test 자리 확인용 — 최종판에 옛 그림은 안 씀)
//  새 그림: 빌드 M.acc[id] = { layer, back?, parts, backParts } (01-a 좌표 그림 · wl 에 층) → 그대로 01-a 에 그림 (색 = 고른 색, 색 고정이면 원래 색)
//  옛 그림: paperdoll renderDoll(only: 칸) 으로 그 칸만 큰 그림 1024×1536 에 그리고(색 · 무늬 · 코드 티아라 그대로) → 칸별 기준점으로 옮김
//   기준점 = 지금 인형 큰 그림 좌표 from → 51 01-a 좌표 to, k = 01-a 단위 / 옛 1px (몸 비교 12/24: 목 가장 좁은 곳 674 폭 72 → 51 576 폭 54 등)
//   acc 칸 옛 그림 · 귀걸이(ear) = 얼굴 맞춤(EYE_OLD → EYE_NEW, FACE_K)
//   가방(hand) = 손끝 가운데 → 51 손끝 가운데 (그림이 오른손 쪽이면 512 거울) · 목걸이 = 목 밑 · 벨트 = 51 허리(WAIST51)
export const ANCH51 = {
  face: { from: EYE_OLD, to: EYE_NEW, k: FACE_K },
  neck: { from: [512, 686], to: [513, 482], k: 0.8 },
  hand: { from: [230, 974], to: [205, 834], k: 0.9 },
  belt: { from: [512, 900], to: [512, WAIST51], k: 0.85 },
};
// 12/24: 머리 위 소품은 모두 새 그림(두피 97 맞춤, B 25종)이라 머리 모양별 높이(옛 HEAD51)는 없앰 — 옛 그림 acc(큐빅 네일 · 폰 스트랩)는 얼굴 맞춤 그대로
let CL51 = null;
const OLDACC = new Map();
// 옛 소품 층의 떨어진 점 지우기 (12/24 관리자팀: 하트 미니백 · 체인 백 옆 검은 점 = 옛 소품 층에 붙은 옛 몸 선 조각)
//  이어진 덩어리(알파 > 0, 8방향)를 세서, 가장 큰 덩어리의 2% 보다 작고 큰 덩어리(2% 이상)에서 6px 넘게 떨어진 조각만 지움
//  → 진주 목걸이 · 머리띠 · 티아라처럼 큰 덩어리 가까이 놓인 알은 남음. 반짝이가 떨어져 그려진 소품(SPARKLE51: star_clip · xmas_star_band)만 은 · 흰 조각(밝기 ≥ 150 · 채도 < 30)을 멀어도 남김 (몸 선 회색과 밝기가 비슷해 소품마다 정함). 바뀐 게 있으면 true
const SPARKLE51 = new Set(['star_clip', 'xmas_star_band']);
// 옛 몸 선이 큰 덩어리로 붙은 옛 소품 (12/24 관리자팀): 그릴 칸(옛 큰 캔버스 좌표 [x0, y0, x1, y1] 여러 개의 합) 밖은 자름 — 새 그림이 오면 M.acc 로 바뀌어 안 씀
//  front 만 적으면 back 은 그대로, back 을 따로 적은 것은 손 소품(좌우 뒤집힘)
const ACC_BOX51 = {
  tiara_heart: { front: [[280, 150, 745, 362]] }, // 티아라 띠 아래 = 옛 얼굴 · 귀 윤곽
  santa_hat: { front: [[280, 150, 800, 470], [600, 150, 800, 500]] }, // 귀 · 볼 · 턱 선
  leopard_trapper: { front: [[250, 170, 770, 420], [250, 420, 345, 810], [672, 420, 770, 810]] }, // 귀덮개 사이 얼굴 · 어깨 선
  leopard_tote: { front: [[520, 685, 690, 1040]], back: [[334, 685, 504, 1040]] }, // 팔 · 소매
  fur_clutch: { front: [[675, 895, 775, 1010], [670, 1005, 850, 1165]], back: [[249, 895, 349, 1010], [174, 1005, 354, 1165]] }, // 손목 · 손
  pearl_necklace: { front: [[460, 664, 566, 716]] }, // 어깨 쪽 점선
  choker_heart: { front: [[470, 658, 562, 703]] },
};
const accBox51 = (cg, w, h, rects) => { const t = mk(w, h), tg = t.getContext('2d'); tg.fillStyle = '#000'; for (const [x0, y0, x1, y1] of rects) tg.fillRect(x0, y0, x1 - x0, y1 - y0); cg.globalCompositeOperation = 'destination-in'; cg.drawImage(t, 0, 0); cg.globalCompositeOperation = 'source-over'; };
export function despeck51(d, W, H, keepSilver = false) {
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return false;
  const w = x1 - x0 + 1, h = y1 - y0 + 1, lab = new Int32Array(w * h), sizes = [0], st = new Int32Array(w * h);
  for (let q = 0; q < w * h; q++) {
    if (lab[q] || !d[((y0 + ((q / w) | 0)) * W + x0 + (q % w)) * 4 + 3]) continue;
    const L = sizes.length; let top = 0, n = 0; st[top++] = q; lab[q] = L;
    while (top) { const p = st[--top], px = p % w, py = (p / w) | 0; n++;
      for (let yy = Math.max(0, py - 1); yy <= Math.min(h - 1, py + 1); yy++) for (let xx = Math.max(0, px - 1); xx <= Math.min(w - 1, px + 1); xx++) { const r = yy * w + xx; if (!lab[r] && d[((y0 + yy) * W + x0 + xx) * 4 + 3]) { lab[r] = L; st[top++] = r; } } }
    sizes.push(n);
  }
  const big = Math.max(...sizes) * 0.02; if (sizes.every((n) => !n || n >= big)) return false;
  const lum = new Float64Array(sizes.length), sat = new Float64Array(sizes.length), wsum = new Float64Array(sizes.length);
  for (let q = 0; q < w * h; q++) { const L = lab[q]; if (!L || sizes[L] >= big) continue; const j = ((y0 + ((q / w) | 0)) * W + x0 + (q % w)) * 4, al = d[j + 3]; lum[L] += al * (0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2]); sat[L] += al * (Math.max(d[j], d[j + 1], d[j + 2]) - Math.min(d[j], d[j + 1], d[j + 2])); wsum[L] += al; }
  // 큰 덩어리에서의 거리 (체스판 거리, 7 까지만): 큰 칸에서 한 칸씩 넓힘
  const dist = new Uint8Array(w * h).fill(255); let fr = [];
  for (let q = 0; q < w * h; q++) if (lab[q] && sizes[lab[q]] >= big) { dist[q] = 0; fr.push(q); }
  for (let k = 1; k <= 7 && fr.length; k++) { const nx = []; for (const p of fr) { const px = p % w, py = (p / w) | 0; for (let yy = Math.max(0, py - 1); yy <= Math.min(h - 1, py + 1); yy++) for (let xx = Math.max(0, px - 1); xx <= Math.min(w - 1, px + 1); xx++) { const r = yy * w + xx; if (dist[r] === 255) { dist[r] = k; nx.push(r); } } } fr = nx; }
  const near = new Uint8Array(sizes.length);
  if (keepSilver) for (let L = 1; L < sizes.length; L++) if (sizes[L] < big && wsum[L] && lum[L] / wsum[L] >= 150 && sat[L] / wsum[L] < 30) near[L] = 1; // 반짝이 소품의 은 · 흰 장식
  for (let q = 0; q < w * h; q++) if (lab[q] && dist[q] <= 6 && sizes[lab[q]] < big) near[lab[q]] = 1;
  let gone = 0;
  for (let q = 0; q < w * h; q++) { const L = lab[q]; if (L && sizes[L] < big && !near[L]) { const j = ((y0 + ((q / w) | 0)) * W + x0 + (q % w)) * 4; d[j] = d[j + 1] = d[j + 2] = d[j + 3] = 0; gone++; } }
  return gone > 0;
}
async function oldLayer(outfit, names, dir) {
  const key = JSON.stringify([dir, names, outfit.hairStyle, outfit.acc, outfit.hand, outfit.neck, outfit.belt]);
  let p = OLDACC.get(key);
  if (!p) {
    p = (async () => {
      const c = mk(BIG.w, BIG.h);
      await renderDoll(c, outfit, { size: 'big', dir, only: names });
      const cg0 = c.getContext('2d', { willReadFrequently: true });
      for (const nm of names) { const it = outfit[nm === 'accBack' ? 'acc' : nm]?.id, B = ACC_BOX51[it]?.[dir === 'back' ? 'back' : 'front']; if (B) accBox51(cg0, c.width, c.height, B); }
      const cg = cg0, id = cg.getImageData(0, 0, c.width, c.height), d = id.data;
      if (despeck51(d, c.width, c.height, names.some((nm) => SPARKLE51.has(outfit[nm === 'accBack' ? 'acc' : nm]?.id)))) cg.putImageData(id, 0, 0);
      let sx = 0, n = 0;
      for (let i = 3, x = 0; i < d.length; i += 16, x = ((i >> 2) % c.width)) if (d[i] > 20) { sx += x; n++; }
      return n ? { c, cx: sx / n } : null;
    })();
    OLDACC.set(key, p);
    if (OLDACC.size > 24) OLDACC.delete(OLDACC.keys().next().value);
  }
  return p;
}
// 새 소품 그림 한 벌: 몸(고른 색 · 무늬, 색 고정이면 원본) + 색 고정 층(_metal 은 · 진주 · 큐빅, _lens 선글라스 렌즈) → [{ r, box }] (01-a 좌표, 이동 0 · 크기 1)
async function accLoad51(M, it, back, under = false) { // under = 몸 아래 층 (under_<id> · back_under_<id>) — 색 바꾸기 · 무늬 · metal 은 앞 층과 같이
  const nw = M.acc?.[it?.id]; if (!nw) return [];
  const name = under ? (back ? nw.backUnder : nw.under) : back ? nw.back : nw.layer, L = name && M.wl?.[name]; if (!L) return [];
  const fixedC = CL51?.[it.id]?.fixedColor || nw.fixedColor;
  const r = !fixedC && okHex(it.color) && L.files.mask ? await (PATTERNS.includes(it.pattern) ? patterned(L, name, it.pattern) : recolored(L, name, it.color)) : await img(name + '_orig.webp');
  const out = r ? [{ r, box: L.files.orig || L.files.mask }] : [];
  for (const pn of (under ? (back ? nw.backUnderParts : nw.underParts) : back ? nw.backParts : nw.parts) || []) { const pb = M.wl?.[pn]?.files.orig; if (!pb) continue; const pi = await img(pn + '_orig.webp'); if (pi) out.push({ r: pi, box: pb }); }
  return out;
}
// 어깨 가방 (그림 92764c70, 관리자팀 12/24): under 없음 · 옷 · 팔 위 맨 위 층이지만 긴 머리가 끈을 덮게 — 앞은 앞머리 아래, 뒤는 뒷머리 아래
//  앞: 긴 머리(long · hime)는 가방 몸통까지 덮어 산 가방이 안 보였음 → 끈만 앞머리 아래, 가방 몸통(이 y 아래, 01-a)은 앞머리 위에 한 번 더 · 뒤: 모두 뒷머리 아래
const SHOULDER51 = new Map([['enamel_mini_shoulder', 706], ['fur_bag', 706], ['chain_bag', 764], ['mini_bag_heart', 776], ['plush_bag_bunny', 769], ['bear_bag', 768]]); // 그림 b6ddb29e: 사슬 · 하트 미니 · 토끼 · 곰 (몸통 위 끝 −6)
// 장갑 손 지우기: 새 장갑 그림(layer)이 있을 때만 켬 (지금 mittens 는 지우는 층만 있음 → 옛 그림 그대로). it.test51 = 확인용 (시트)
const handErase51 = (M, it) => { const nw = M?.acc?.[it?.id]; return nw?.erase && (nw.layer || it.test51) ? nw : null; };
const HANDACC51 = new Set(['gem_nail']); // 장갑을 끼면 안 보이는 손 소품 (acc 칸)
// 장갑 손 지우기 층 (<id>_erase · back_<id>_erase): 모양(알파)만 씀 → [{ r, box }]
async function eraseLoad51(M, it, back, style) { const nw = M.acc?.[it?.id], by = style && nw?.eraseBy && (nw.eraseBy[style] || nw.eraseBy.default), name = nw && ((by && (back ? by.b : by.f)) || (back ? nw.backErase : nw.erase)), /* 수건: 머리별 지우기 층(eraseBy)이 있으면 그 머리 것 */ L = name && M.wl?.[name]; if (!L?.files.orig) return []; const r = await img(name + '_orig.webp'); return r ? [{ r, box: L.files.orig }] : []; }
// 지우기: 지우는 층 가장자리가 반투명이라 손 외곽선 · 손끝 조각이 옅게 남았음(장갑 df617e05) → 2px(01-a) 넓혀 두 번 지움
const ERASE_OFF51 = [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2], [1.5, 1.5], [-1.5, 1.5], [1.5, -1.5], [-1.5, -1.5]];
const erasePut51 = (to, pieces, a) => { const op = to.globalCompositeOperation; to.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 2; k++) for (const [x, y] of ERASE_OFF51) accPut51(to, pieces, a, x * a, y * a); to.globalCompositeOperation = op; };
// 장갑 낄 때 소매 끝 지우기 (관리자팀 12/24): 상의 · 원피스 층만 따로 그려 지움 → 소매가 장갑 털 속으로 들어가 보임 (치마 · 몸통은 그대로)
//   지우는 칸 = 장갑 모양을 손끝 쪽으로 밀어 쓴 칸(손마다 장갑 긴 축 방향, 몸 바깥쪽) + 손 지우기 층 조금 넓힌 것. 장갑 털 위쪽 끝(팔 쪽)보다 팔 쪽 소매는 안 지워짐
const SLEEVE_OFF51 = [[0, 0], ...[2].flatMap((d) => Array.from({ length: 12 }, (_, k) => [d * Math.cos((k * Math.PI) / 6), d * Math.sin((k * Math.PI) / 6)]))];
function gloveCut51(glove, erase, a, W, H) {
  const m = mk(W, H), mg = m.getContext('2d');
  if (glove?.length) {
    const s = 8, sw = Math.ceil(W / s), sh = Math.ceil(H / s), sm = mk(sw, sh), sg = sm.getContext('2d');
    sg.scale(1 / s, 1 / s); accPut51(sg, glove, a); const d = sg.getImageData(0, 0, sw, sh).data;
    for (const side of [0, 1]) {
      const x0 = side ? sw >> 1 : 0, x1 = side ? sw : sw >> 1; let n = 0, mx = 0, my = 0, xx = 0, yy = 0, xy = 0;
      for (let y = 0; y < sh; y++) for (let x = x0; x < x1; x++) if (d[(y * sw + x) * 4 + 3] > 128) { n++; mx += x; my += y; xx += x * x; yy += y * y; xy += x * y; }
      if (n < 4) continue;
      mx /= n; my /= n; const cxx = xx / n - mx * mx, cyy = yy / n - my * my, cxy = xy / n - mx * my, th = 0.5 * Math.atan2(2 * cxy, cxx - cyy);
      let ux = Math.cos(th), uy = Math.sin(th); if ((side ? ux < 0 : ux > 0)) { ux = -ux; uy = -uy; }
      mg.save(); mg.beginPath(); mg.rect(side ? W / 2 : 0, 0, W / 2, H); mg.clip();
      for (let k = 5; k <= 70; k += 2) for (const p of [-2, 0, 2]) accPut51(mg, glove, a, (ux * k - uy * p) * a, (uy * k + ux * p) * a);
      // 장갑 털을 지난 손끝 쪽(장갑 팔 쪽 끝 + 28px 부터)은 장갑 폭 + 20px 띠 전체를 지움 — 장갑보다 넓게 퍼진 소매 끝 · 외곽선 조각
      let t0 = 1e9, t1 = -1e9, v0 = 1e9, v1 = -1e9;
      for (let y = 0; y < sh; y++) for (let x = x0; x < x1; x++) if (d[(y * sw + x) * 4 + 3] > 128) { const t = x * ux + y * uy, v = -x * uy + y * ux; t0 = Math.min(t0, t); t1 = Math.max(t1, t); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
      mg.setTransform(ux * s, uy * s, -uy * s, ux * s, 0, 0); mg.fillStyle = '#000';
      mg.fillRect(t0 + (28 * a) / s, v0 - (20 * a) / s, t1 - t0 + (10 * a) / s, v1 - v0 + (40 * a) / s);
      mg.restore();
    }
    sm.width = sm.height = 0;
  }
  if (erase) for (const [x, y] of SLEEVE_OFF51) accPut51(mg, erase, a, x * a, y * a);
  return m;
}
const towel51 = (M, o) => (o?.towel && M.acc?.onsen_towel?.layer ? { id: 'onsen_towel', ...(typeof o.towel === 'object' ? o.towel : {}) } : null);
const maskOf51 = (pieces, a, W, H) => { if (!pieces?.length) return null; const m = mk(W, H); accPut51(m.getContext('2d'), pieces, a); return m; };
const maskCut51 = (fn, mask, W, H) => (to) => { const t = mk(W, H), tg = t.getContext('2d'); fn(tg); tg.globalCompositeOperation = 'destination-out'; tg.drawImage(mask, 0, 0); to.drawImage(t, 0, 0); t.width = t.height = 0; };
const sleeveCut51 = (fn, mask, W, H) => (to) => { const t = mk(W, H), tg = t.getContext('2d'); fn(tg); tg.globalCompositeOperation = 'destination-out'; tg.drawImage(mask, 0, 0); tg.drawImage(mask, 0, 0); to.drawImage(t, 0, 0); t.width = t.height = 0; };
const accPut51 = (to, pieces, a, ox = 0, oy = 0) => { for (const { r, box } of pieces || []) r.cv ? to.drawImage(r.cv, ox + r.x * a, oy + r.y * a, r.cv.width * a, r.cv.height * a) : to.drawImage(r, ox + box[0] * a, oy + box[1] * a, box[2] * a, box[3] * a); };
// 🛍️ 상점 · 가방 카드의 상품 그림 (제작자 12/30): 입은 모습을 그리는 층(bodySteps51 · accLoad51)에서 그 상품 층만 꺼내 그림 → 색 · 프린트 · 장식이 입었을 때와 같음
//  몸 · 다리 · 머리는 안 그림. 새 그림이 없는 상품이면 null (부르는 쪽이 지금 상품 그림으로)
//  상품만 떼어 놓으면 어색한 곳 손질: 신발 = 다리가 가리던 입구를 뒤쪽 선 · 안쪽 그늘로 닫음 (하트 힐은 뒷그림을 거울로 깔아 끈과 이음) · 어깨 가방 = 긴 끈을 줄임 · 귀걸이 · 장갑 = 두 짝을 가까이
const PROD_UP = 90; // 모자 방울처럼 그림 틀 위로 나간 상품이 잘리지 않게 위 여백
const PROD_STRAP = 0.42; // 어깨 가방 끈 길이 (입은 그림의 몇 배)
export async function product51(kind, it) {
  const M = await meta();
  CL51 ||= (await import('./avatar.js')).CLOTHES;
  const c = mk(1024, 1536 + PROD_UP), g = c.getContext('2d', { willReadFrequently: true });
  g.translate(0, PROD_UP);
  const loadL = (name, st) => { const L = M.wl?.[name]; if (!L) return null; // 층 하나 { r, box } (입은 그림의 load 와 같은 순서)
    const p = st.pattern && L.files.mask ? patterned(L, name, st.pattern) : (st.color || !L.files.orig) && L.files.mask ? recolored(L, name, st.color || L.base, st.accent) : st.tint && L.files.orig ? tinted(L, name, st.tint) : L.files.orig ? img(name + '_orig.webp') : null;
    return p && p.then((r) => (r ? { r, box: L.files.orig } : null)); };
  const w = M.wear?.[it.id];
  if (w?.kind === kind) {
    const on = { [kind]: it }, all = bodySteps51(on, M, { top: on.top || null, bottom: on.bottom || null, C: {}, show: {} }).filter((st) => !BACK_IN_BODY.has(st.name) && st.name !== w.skinBack);
    for (const st of all) if (!st.backOnly) accPut51(g, [await loadL(st.name, st)].filter(Boolean), 1);
    if (it.id === 'heart_heels') { const b = []; for (const st of all) if (st.back) b.push(await loadL(st.back, st)); shoeInside51(c, b.filter(Boolean)); }
    else if (OPEN51.has(it.id)) rim51(c, okHex(it.color) ? it.color : M.wl?.[w.layer]?.base || '#fff3c4');
    return c;
  }
  if (!M.acc?.[it.id]?.layer) return null;
  accPut51(g, await accLoad51(M, it, false, true), 1); // 손에 쥐는 상품의 손 아래 층 (가방 손잡이 등)
  accPut51(g, await accLoad51(M, it, false), 1);
  if (SHOULDER51.has(it.id)) { const y = SHOULDER51.get(it.id) + PROD_UP, t = mk(c.width, c.height), tg = t.getContext('2d', { willReadFrequently: true }), h = Math.round(y * PROD_STRAP);
    tg.imageSmoothingQuality = 'high'; tg.drawImage(c, 0, 0, c.width, y, 0, y - h, c.width, h); tg.drawImage(c, 0, y, c.width, c.height - y, 0, y, c.width, c.height - y); c.width = c.height = 0; return t; }
  if (CL51[it.id]?.ear || it.id === 'mittens') return pair51(c);
  return c;
}
// 입구를 닫을 상품: 다리가 가리던 자리에 입구 양 끝 선만 뾰족하게 남는 것
const OPEN51 = new Set(['chunky_sneakers', 'long_boots', 'boots', 'buckle_boots', 'fur_boots', 'fur_ugg', 'ugg_mini', 'ribbon_loafer', 'platform', 'legwarmer', 'leg_warmer_knit', 'knee_socks', 'rudolph_knee']);
// 발마다: 입구 양 끝(위쪽 띠의 왼 · 오른쪽 맨 위 점)을 살짝 올라간 뒤쪽 선으로 잇고, 그 선 ~ 앞 테두리 사이를 옷색 그늘로 채움 (앞그림 아래에)
function rim51(c, color) {
  const W = c.width, H = c.height, g = c.getContext('2d', { willReadFrequently: true }), f = g.getImageData(0, 0, W, H).data;
  const A = (x, y) => f[(y * W + x) * 4 + 3] > 150, [r, gr, b] = hex(color), dark = lumHex(color) < 70;
  const inner = dark ? `rgb(${mix([r, gr, b], [0, 0, 0], 0.45).map(Math.round).join()})` : `rgb(${[r * 0.66, gr * 0.57, b * 0.62].map(Math.round).join()})`;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-over'; g.lineCap = g.lineJoin = 'round';
  for (const [x0, x1] of [[0, W >> 1], [W >> 1, W]]) {
    let t0 = -1; for (let y = 0; y < H && t0 < 0; y++) for (let x = x0; x < x1; x++) if (A(x, y)) { t0 = y; break; }
    if (t0 < 0) continue;
    const top = new Int32Array(W).fill(-1); let l = -1, rr = -1;
    for (let x = x0; x < x1; x++) for (let y = t0; y < t0 + 46; y++) if (A(x, y)) { top[x] = y; if (l < 0) l = x; rr = x; break; }
    const mid = (l + rr) / 2, pick = (p, q) => { let bx = p; for (let x = p; x <= q; x++) if (top[x] >= 0 && (top[bx] < 0 || top[x] < top[bx])) bx = x; return bx; };
    const xl = pick(l, Math.floor(mid - (rr - l) * 0.12)), xr = pick(Math.ceil(mid + (rr - l) * 0.12), rr), yl = top[xl] + 3, yr = top[xr] + 3, up = (xr - xl) * 0.16;
    const arc = (x) => { const u = (x - xl) / (xr - xl); return yl + (yr - yl) * u - up * 2 * u * (1 - u); };
    g.strokeStyle = '#3b1c26'; g.lineWidth = 5; g.beginPath(); for (let x = xl; x <= xr; x++) g.lineTo(x + 0.5, arc(x)); g.stroke();
    g.fillStyle = inner;
    for (let x = xl; x <= xr; x++) { const y0 = Math.round(arc(x)); let y = y0; while (y < y0 + 110 && !A(x, y)) y++; if (y < y0 + 110) g.fillRect(x, y0, 1, y - y0 + 3); }
  }
  g.restore();
}
// 하트 힐 안쪽: 뒷그림(거울)을 어둡게, 앞그림 아래에. 발마다 폭을 조금 줄여 발등 앞판 안으로 들어가게
function shoeInside51(c, backs) {
  const W = c.width, H = c.height, g = c.getContext('2d', { willReadFrequently: true }), f = g.getImageData(0, 0, W, H).data;
  const t = mk(W, H), tg = t.getContext('2d', { willReadFrequently: true });
  tg.setTransform(-1, 0, 0, 1, W, PROD_UP); accPut51(tg, backs, 1); tg.setTransform(1, 0, 0, 1, 0, 0);
  tg.globalCompositeOperation = 'source-atop'; tg.fillStyle = 'rgba(70,8,38,0.34)'; tg.fillRect(0, 0, W, H);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-over'; g.imageSmoothingQuality = 'high';
  for (const [x0, x1] of [[0, W >> 1], [W >> 1, W]]) {
    let l = x1, r = -1, t0 = -1, b0 = -1; for (let y = 0; y < H; y++) for (let x = x0; x < x1; x++) if (f[(y * W + x) * 4 + 3] > 120) { if (t0 < 0) t0 = y; b0 = y; if (y < t0 + 20) { l = Math.min(l, x); r = Math.max(r, x); } }
    if (t0 < 0) continue; const cx = (l + r) / 2, k = 0.86, h = Math.round((b0 - t0) * 0.62);
    g.drawImage(t, x0, t0, x1 - x0, h, cx + (x0 - cx) * k, t0, (x1 - x0) * k, h);
  }
  g.restore(); t.width = t.height = 0;
}
// 두 짝(그림 왼 · 오른 반)을 한 짝 폭의 0.45 배 틈만 두고 가까이
function pair51(c) {
  const W = c.width, H = c.height, m = W >> 1, d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  const box = [[0, m], [m, W]].map(([x0, x1]) => { let l = x1, r = -1; for (let y = 0; y < H; y++) for (let x = x0; x < x1; x++) if (d[(y * W + x) * 4 + 3] > 24) { if (x < l) l = x; if (x > r) r = x; } return [l, r]; });
  if (box[0][1] < 0 || box[1][1] < 0) return c;
  const gap = Math.round((box[0][1] - box[0][0]) * 0.45), mv = Math.floor((box[1][0] - box[0][1] - gap) / 2); if (mv <= 0) return c;
  const t = mk(W, H), tg = t.getContext('2d', { willReadFrequently: true });
  tg.drawImage(c, 0, 0, m, H, mv, 0, m, H); tg.drawImage(c, m, 0, W - m, H, m - mv, 0, W - m, H); c.width = c.height = 0; return t;
}

// 목걸이를 옷 아래에 둘 상의: 깃이 열린 겉옷(overNeck 'col' — 퍼 깃 재킷 · 후디 · 핑크 코트 · 퍼 코트). 목까지 닫혀 옷 아래면 안 보이는 옷(패딩 · 스키 재킷)은 NECK_TOP51 로 위에
// 머플러 3종 (그림 d836b3e2, 관리자팀 12/24): 앞은 옷 · 앞머리 · 옆머리 위 맨 위, 뒤(back_)는 뒷머리 아래 (뒤 목걸이와 같은 자리)
const MUFF51 = new Set(['check_scarf', 'fur_muffler', 'fur_scarf']);
const NECK_TOP51 = new Set(['short_padding', 'ski_jacket']);
const neckUnder51 = (onk) => onk.some((st) => st.overNeck === 'col' && !st.part && !NECK_TOP51.has(st.wearId));
async function acc51(ctx, outfit, M, { dir, dx, dy, a }) {
  const o = outfit || {};
  if (!(o.acc?.id || o.hand?.id || o.neck?.id || o.belt?.id)) return;
  CL51 ||= (await import('./avatar.js')).CLOTHES;
  const back = dir === 'back';
  const slots = [['neck', o.neck], ['belt', o.belt], ['acc', o.acc], ['hand', o.hand]], gloved = !!handErase51(M, o.hand);
  for (const [slot, it] of slots) {
    if (!it?.id) continue;
    if (gloved && slot === 'acc' && HANDACC51.has(it.id)) continue; // 장갑 위로 손 소품(큐빅 네일 등) 안 그림
    const nw = M.acc?.[it.id]?.layer ? M.acc[it.id] : null;
    if (nw) { if (slot !== 'neck' && !(slot === 'hand' && SHOULDER51.has(it.id))) accPut51(ctx, await accLoad51(M, it, back), a, dx, dy); // 새 그림 (01-a) · 목 칸은 그리는 순서 안에서 (plan51 acc51 단계 · 뒷모습은 뒷머리 아래)
      continue;
    }
    const ear = slot === 'neck' && CL51[it.id]?.ear;
    const names = slot === 'acc' ? [back ? 'accBack' : 'acc'] : [slot];
    const L = await oldLayer(o, names, dir); if (!L) continue;
    let A = slot === 'acc' || ear ? ANCH51.face : ANCH51[slot], to = A.to, from = A.from, k = A.k;
    if (slot === 'hand' && L.cx > 512) { from = [1024 - from[0], from[1]]; to = [1024 - to[0], to[1]]; }
    const kk = a * k; // 옛 1px → 캔버스
    ctx.drawImage(L.c, dx + a * to[0] - from[0] * kk, dy + a * to[1] - from[1] * kk, L.c.width * kk, L.c.height * kk);
  }
}

// 💅 손톱 (관리자팀 12/24): 51 몸 손은 손톱이 안 그려진 손 · 보이는 손끝 3개(왼손 위 두 손가락 · 아래 한 손가락) — 01-a [x, y, 기울기(0 = 위, 손끝 쪽)], 오른손 = 512 거울
//  네일 안 고른 사람(shape none)은 그대로. 젬 네일(소품)은 지금 인형처럼 라인스톤 네일로. 큰 그림 = face.js nailPiece(모양 · 색 · 아트), 작은 그림 = 색 점
const NAIL51_AT = [[185.4, 810.9, -1.72], [186.7, 836.3, -1.81], [242.1, 855.3, -2.74]], NAIL51_W = 6.4, NAIL51_GEM = ['a', 'b', 'c']; // 큐빅 배치: 보이는 손끝 3개(검지 · 중지 · 약지 쪽)
// 💎 큐빅 네일(gem_nail, 관리자팀 12/24 · nailgem/README.md): 고른 손톱 모양 · 길이 · 색 · 아트는 그대로, 그 위 뿌리 쪽에 큐빅(큰 알 + 작은 알). 손톱 none 이면 기본 모양(라운드 짧게 #8fe8ff)
//   그림: 빌드 ng_{len}_{shape}_{v}.webp (M.nailgem) → face.js nailPiece(nail, plain, gem) 이 바탕 · 그늘 · 아트 다음, 광택 전에 마스크와 같은 칸으로 얹음. v = 손가락 배치: 엄지 t · 검지 a · 중지 b · 약지 c · 새끼 a
export const GEM51_BASE = { shape: 'round', color: '#8fe8ff', len: 'short', art: 'noart' };
export const GEM51_FINGER = { thumb: 't', index: 'a', middle: 'b', ring: 'c', pinky: 'a' };
const GEM51 = new Map();
const gemKey51 = (nail, v) => 'ng_' + (['short', 'mid', 'long'].includes(nail.len) ? nail.len : 'mid') + '_' + nail.shape + '_' + v + '.webp';
export async function nailGem51Ready(nail, vs = ['a', 'b', 'c', 't']) { // 그 손톱 모양 · 길이의 큐빅 그림을 불러 둠 → nailGem51 로 바로 꺼냄
  const M = await meta(); if (!M.nailgem || !nail || nail.shape === 'none') return false;
  await Promise.all(vs.map((v) => { const k = gemKey51(nail, v); if (!GEM51.has(k)) { const p = img(k).then((im) => (p.done = im), () => null); GEM51.set(k, p); } return GEM51.get(k); }));
  return true;
}
export const nailGem51 = (nail, v) => { const p = GEM51.get(gemKey51(nail, v)); return p && p.done ? p.done : null; };
async function nails51(ctx, outfit, big, dx, dy, a) {
  let nail = withDefault(outfit?.makeup).nail;
  const gem = outfit?.acc?.id === 'gem_nail';
  if (gem && (!nail?.shape || nail.shape === 'none')) nail = { ...GEM51_BASE };
  if (!nail || nail.shape === 'none') return;
  const gemOn = gem && big && (await nailGem51Ready(nail, NAIL51_GEM));
  if (big) await nailArtReady();
  ctx.save();
  for (const side of [1, -1]) NAIL51_AT.forEach(([x0, y, r0], fi) => {
    const pc = big && nailPiece(nail, false, gemOn ? nailGem51(nail, NAIL51_GEM[fi]) : null);
    const px = dx + (side === 1 ? x0 : 1024 - x0) * a, py = dy + y * a, r = side * r0;
    if (pc) {
      const w = NAIL51_W * 1.25 * a, f = w / pc.W, back = NAIL51_W * 0.75 * a;
      ctx.save(); ctx.translate(px - Math.sin(r) * back, py + Math.cos(r) * back); ctx.rotate(r);
      ctx.drawImage(pc.one, (-pc.W / 2 - pc.o) * f, (-pc.H - pc.o) * f, pc.one.width * f, pc.one.height * f);
      ctx.restore(); return;
    }
    const rr = Math.max(1.6, 5.5 * a), dark = lumHex(okHex(nail.color) ? nail.color : '#ff9ec4') < 110;
    ctx.beginPath(); ctx.ellipse(px, py, rr, rr * 0.72, r, 0, Math.PI * 2);
    ctx.fillStyle = nail.color; ctx.fill(); ctx.lineWidth = Math.max(0.8, 1.4 * a); ctx.strokeStyle = dark ? 'rgba(255,255,255,0.9)' : '#3a2a33'; ctx.stroke();
    if (gem) { ctx.beginPath(); ctx.arc(px - Math.sin(r) * rr * 0.25, py + Math.cos(r) * rr * 0.25, Math.max(0.7, rr * 0.38), 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill(); } // 작은 손: 반짝임 한 점
  });
  ctx.restore();
}

// 확인용 (개발 콘솔): 메모리 · 캐시
export const stats51 = () => ({ images: imgs.size, recolor: recolorCache.size, max: RECOLOR_MAX, keys: [...recolorCache.keys()] });
export const recolorBytes51 = () => recolorBytes;
