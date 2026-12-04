// 🎎 2D 부품 추출 도구 (기획 15번 6장 '나나 큰 그림') — 기본 몸 PNG + 편집본 PNG → 템플릿 맞춘 레이어 PNG
// 실행 예 (sharp 는 server/node_modules 에 있음 — 저장소 맨 위에서 실행):
//   node server/tools/extract-layer.mjs --base docs/art-ref/nana-base-body-v1.png --edit docs/art-ref/nana-hair-edit-v1.png --name hair_twin --kind hair
// 하는 일
//  1) 정렬: 편집본을 기본 몸에 맞춤 — 머리카락이 닿지 않는 아랫몸(다리·발)·몸통 가운데 외곽선이 가장 잘 겹치는 배율·위치를 찾음
//  2) 차이: 정렬 뒤 기본 몸과 색이 달라진 픽셀만 남김 (흰 배경은 투명), 잔선 지우기(열기) + 작은 조각 버리기 + 경계 1~2px 부드럽게
//  3) 템플릿: 기본 몸을 1024×1536 에, 발 사이 바닥 = (512,1480), 머리 위 = y 196 이 되게 줄임
//  4) 나누기(kind=hair): 얼굴(기본 몸 머리 실루엣) 위 → 앞머리(front), 그 밖 → 뒷머리(back). 리본(갈색)은 앞머리 단
//  5) 색칠: 노란 계열(머리색) 픽셀은 밝기로 회색 mask(흰 = 그 색 그대로), 선·리본 같은 나머지는 fixed(고정 색)
// 결과: public/doll/<name>_<front|back>_<mask|fixed>.png + public/doll/<name>.json(정렬 값·기본 몸 얼굴 위치)
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1]]] : a), []));
const BASE = args.base, EDIT = args.edit, NAME = args.name || 'layer', KIND = args.kind || 'hair';
const OUT = args.out || 'public/doll';
if (!BASE || !EDIT) {
  console.error('사용법: --base 기본몸.png --edit 편집본.png --name hair_twin [--kind hair|item] [--out public/doll]');
  process.exit(1);
}
const T = { w: 1024, h: 1536, foot: [512, 1480], headTop: 196 };

async function load(p) {
  const { data, info } = await sharp(p).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { d: data, w: info.width, h: info.height };
}
const at = (im, x, y) => (y * im.w + x) * 4;
const isWhite = (r, g, b) => r > 232 && g > 232 && b > 232;
function hsv(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [((h * 60) + 360) % 360, mx ? d / mx : 0, mx / 255];
}

// 실루엣 (기본 몸 = 알파, 편집본 = 흰색 아닌 곳)
function silhouette(im, transparentBg) {
  const m = new Uint8Array(im.w * im.h);
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) {
    const i = at(im, x, y);
    m[y * im.w + x] = transparentBg ? im.d[i + 3] > 40 : !(isWhite(im.d[i], im.d[i + 1], im.d[i + 2]) || im.d[i + 3] < 40);
  }
  return m;
}
function bbox(m, w, h) {
  let x0 = w, x1 = -1, y0 = h, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return { x0, x1, y0, y1 };
}
// 아랫몸(다리) 가운데 x
function lowerCenter(m, w, b) {
  let sx = 0, n = 0;
  for (let y = Math.round(b.y1 - (b.y1 - b.y0) * 0.3); y < b.y1; y++) for (let x = 0; x < w; x++) if (m[y * w + x]) { sx += x; n++; }
  return sx / Math.max(1, n);
}

const base = await load(BASE);
const edit = await load(EDIT);
const bm = silhouette(base, true);
const em = silhouette(edit, false);
const bb = bbox(bm, base.w, base.h), eb = bbox(em, edit.w, edit.h);
const bcx = lowerCenter(bm, base.w, bb), ecx = lowerCenter(em, edit.w, eb);

// ── 1) 정렬: 배율 s 와 이동 (tx,ty): 기본 몸 좌표 = s × 편집본 좌표 + t ──
// 점수 = 머리카락이 없는 영역(아래 45% 전체 + 가운데 몸통 줄)에서 실루엣이 같은 픽셀 비율
const step = 3; // 3픽셀 간격으로 표본
const region = [];
for (let y = Math.round(bb.y0 + (bb.y1 - bb.y0) * 0.38); y <= bb.y1; y += step) for (let x = bb.x0; x <= bb.x1; x += step) {
  const lower = y > bb.y0 + (bb.y1 - bb.y0) * 0.55;
  if (lower || Math.abs(x - bcx) < (bb.x1 - bb.x0) * 0.12) region.push([x, y]);
}
function score(s, tx, ty) {
  let same = 0;
  for (const [x, y] of region) {
    const ex = Math.round((x - tx) / s), ey = Math.round((y - ty) / s);
    const e = ex >= 0 && ey >= 0 && ex < edit.w && ey < edit.h ? em[ey * edit.w + ex] : 0;
    if (e === bm[y * base.w + x]) same++;
  }
  return same / region.length;
}
let best = { sc: -1 };
for (let s = 0.94; s <= 1.06; s += 0.004) {
  const tx0 = bcx - s * ecx, ty0 = bb.y1 - s * eb.y1;
  for (let dx = -9; dx <= 9; dx += 3) for (let dy = -9; dy <= 9; dy += 3) {
    const sc = score(s, tx0 + dx, ty0 + dy);
    if (sc > best.sc) best = { sc, s, tx: tx0 + dx, ty: ty0 + dy };
  }
}
// 가까이 다시 (1픽셀·0.001)
for (let s = best.s - 0.004; s <= best.s + 0.004; s += 0.001) for (let dx = -3; dx <= 3; dx++) for (let dy = -3; dy <= 3; dy++) {
  const sc = score(s, best.tx + dx, best.ty + dy);
  if (sc > best.sc) best = { sc, s, tx: best.tx + dx, ty: best.ty + dy };
}
console.error(`정렬: 배율 ${best.s.toFixed(4)} · 이동 (${best.tx.toFixed(1)}, ${best.ty.toFixed(1)}) · 겹침 ${(best.sc * 100).toFixed(2)}%`);

// 편집본 → 기본 몸 좌표 (양선형 보간)
const W = base.w, H = base.h;
const al = new Uint8ClampedArray(W * H * 4);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const fx = (x - best.tx) / best.s, fy = (y - best.ty) / best.s;
  const x0 = Math.floor(fx), y0 = Math.floor(fy), ax = fx - x0, ay = fy - y0;
  const o = (y * W + x) * 4;
  if (x0 < 0 || y0 < 0 || x0 + 1 >= edit.w || y0 + 1 >= edit.h) { al.set([255, 255, 255, 255], o); continue; }
  for (let c = 0; c < 4; c++) {
    const v = edit.d[at(edit, x0, y0) + c] * (1 - ax) * (1 - ay) + edit.d[at(edit, x0 + 1, y0) + c] * ax * (1 - ay) + edit.d[at(edit, x0, y0 + 1) + c] * (1 - ax) * ay + edit.d[at(edit, x0 + 1, y0 + 1) + c] * ax * ay;
    al[o + c] = v;
  }
}

// ── 2) 달라진 픽셀 ──
let diff = new Uint8Array(W * H);
for (let p = 0; p < W * H; p++) {
  const o = p * 4, r = al[o], g = al[o + 1], b = al[o + 2];
  if (isWhite(r, g, b)) continue; // 흰 배경 → 투명
  const A = base.d[o + 3];
  if (A < 40) { diff[p] = 1; continue; } // 몸 밖에 새로 생긴 것
  const dr = r - base.d[o], dg = g - base.d[o + 1], db = b - base.d[o + 2];
  if (Math.sqrt(dr * dr + dg * dg + db * db) > 48) { diff[p] = 1; continue; }
  // 노란 머리 vs 태닝 피부는 색 거리가 가까워서 색상(hue)도 봄
  const [he, se] = hsv(r, g, b), [hb, sb] = hsv(base.d[o], base.d[o + 1], base.d[o + 2]);
  if (se > 0.2 && sb > 0.15 && Math.abs(he - hb) > 9) diff[p] = 1;
}
const morph = (m, r, erode) => {
  // 가로·세로 두 번 (네모 구조 요소)
  const tmp = new Uint8Array(W * H), out = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = erode ? 1 : 0;
    for (let k = -r; k <= r; k++) { const xx = x + k; const s = xx >= 0 && xx < W ? m[y * W + xx] : 0; if (erode ? !s : s) { v = erode ? 0 : 1; break; } }
    tmp[y * W + x] = v;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = erode ? 1 : 0;
    for (let k = -r; k <= r; k++) { const yy = y + k; const s = yy >= 0 && yy < H ? tmp[yy * W + x] : 0; if (erode ? !s : s) { v = erode ? 0 : 1; break; } }
    out[y * W + x] = v;
  }
  return out;
};
// 잔선(다시 그리며 1~2px 밀린 선) 지우기 → 작은 조각 버리기 → 선 두께만큼 되살리기
let clean = morph(morph(diff, 3, true), 3, false);
{
  const lab = new Int32Array(W * H).fill(-1), sizes = [];
  const q = new Int32Array(W * H);
  for (let p = 0; p < W * H; p++) {
    if (!clean[p] || lab[p] >= 0) continue;
    const id = sizes.length;
    let h = 0, t = 0;
    q[t++] = p; lab[p] = id;
    while (h < t) {
      const c = q[h++], x = c % W, y = (c / W) | 0;
      for (const n of [x > 0 ? c - 1 : -1, x < W - 1 ? c + 1 : -1, y > 0 ? c - W : -1, y < H - 1 ? c + W : -1]) if (n >= 0 && clean[n] && lab[n] < 0) { lab[n] = id; q[t++] = n; }
    }
    sizes.push(t);
  }
  for (let p = 0; p < W * H; p++) if (clean[p] && sizes[lab[p]] < 2500) clean[p] = 0;
}
const grown = morph(clean, 5, false);
const keep = new Uint8Array(W * H);
for (let p = 0; p < W * H; p++) {
  if (grown[p] && diff[p]) keep[p] = 1;
  else if (clean[p]) keep[p] = 1;
  else if (grown[p] && base.d[p * 4 + 3] < 40) { const o = p * 4; keep[p] = Math.min(al[o], al[o + 1], al[o + 2]) < 250 ? 1 : 0; }
}

// ── 3) 템플릿 맞추기: 기본 몸 머리 위 → y 196, 발바닥 → 1480, 아랫몸 가운데 → x 512 ──
const st = (T.foot[1] - T.headTop) / (bb.y1 - bb.y0);
const toT = (x, y) => [T.foot[0] + (x - bcx) * st, T.foot[1] + (y - bb.y1) * st];

// ── 4) 앞·뒤 나누기: 기본 몸의 머리 실루엣(턱까지, 6px 넓힘) 위 = 앞머리 ──
let chinY = bb.y0, minW = Infinity;
for (let y = Math.round(bb.y0 + (bb.y1 - bb.y0) * 0.28); y < bb.y0 + (bb.y1 - bb.y0) * 0.42; y++) {
  let n = 0;
  for (let x = 0; x < W; x++) n += bm[y * W + x];
  if (n < minW) { minW = n; chinY = y; } // 목 = 가장 좁은 줄
}
const head = new Uint8Array(W * H);
for (let y = 0; y < chinY; y++) for (let x = 0; x < W; x++) head[y * W + x] = bm[y * W + x];
const headD = morph(head, 6, false);
// 얼굴 영역 (머리 실루엣 bbox) · 눈(파란 홍채 덩어리 왼·오른쪽 가운데)
const hb = bbox(head, W, H);
const eyes = [[0, 0, 0], [0, 0, 0]];
for (let y = hb.y0; y < chinY; y++) for (let x = hb.x0; x <= hb.x1; x++) {
  const o = (y * W + x) * 4;
  const [h, s, v] = hsv(base.d[o], base.d[o + 1], base.d[o + 2]);
  if (base.d[o + 3] > 200 && h > 195 && h < 250 && s > 0.35 && v > 0.35) {
    const k = x < bcx ? 0 : 1;
    eyes[k][0] += x; eyes[k][1] += y; eyes[k][2]++;
  }
}
const eyeT = eyes.map(([sx, sy, n]) => toT(sx / Math.max(1, n), sy / Math.max(1, n)).map((v) => Math.round(v)));

// ── 5) 레이어 그림 (템플릿 1024×1536) ──
const layers = { front: { mask: new Uint8ClampedArray(T.w * T.h * 4), fixed: new Uint8ClampedArray(T.w * T.h * 4) }, back: { mask: new Uint8ClampedArray(T.w * T.h * 4), fixed: new Uint8ClampedArray(T.w * T.h * 4) } };
// 머리색 밝기 기준 (노란 계열 90% 밝기)
const vs = [];
for (let p = 0; p < W * H; p += 7) {
  if (!keep[p]) continue;
  const [h, s, v] = hsv(al[p * 4], al[p * 4 + 1], al[p * 4 + 2]);
  if (h > 25 && h < 62 && s > 0.25 && v > 0.45) vs.push(v);
}
vs.sort((a, b) => a - b);
const vRef = vs[Math.floor(vs.length * 0.9)] || 1;
// 머리색 = 노랑~주황(그늘 포함)이면서 밝은 것 / 리본 = 위쪽의 어두운 갈색 / 나머지(선) = 고정 색
const isHair = (h, s, v) => h >= 18 && h < 66 && s > 0.12 && v > 0.64;
const isRibbon = (h, s, v, y) => h < 32 && s > 0.3 && v > 0.2 && v <= 0.64 && y < bb.y0 + (bb.y1 - bb.y0) * 0.3;
// 경계 부드럽게: keep 를 3×3 평균한 값으로 알파
const soft = (p) => {
  const x = p % W, y = (p / W) | 0;
  let n = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const xx = x + i, yy = y + j; if (xx >= 0 && yy >= 0 && xx < W && yy < H) n += keep[yy * W + xx]; }
  return n / 9;
};
// 템플릿 픽셀마다 원본을 거꾸로 찾아 칠함 (줄일 때 가장 가까운 2×2 평균)
for (let ty = 0; ty < T.h; ty++) for (let tx = 0; tx < T.w; tx++) {
  const sx = bcx + (tx - T.foot[0]) / st, sy = bb.y1 + (ty - T.foot[1]) / st;
  const x = Math.round(sx), y = Math.round(sy);
  if (x < 0 || y < 0 || x >= W || y >= H) continue;
  const p = y * W + x;
  if (!keep[p]) continue;
  const o = p * 4;
  let r = al[o], g = al[o + 1], b = al[o + 2];
  let a = Math.round(255 * Math.min(1, soft(p) * 1.4));
  // 몸 밖 가장자리: 흰 배경과 섞인 픽셀을 '흰색 → 투명'으로 풀어 매끈하게
  if (base.d[o + 3] < 40) {
    const wa = (255 - Math.min(r, g, b)) / 255;
    if (wa < 0.98) {
      const un = (c) => Math.max(0, Math.min(255, (c - 255 * (1 - wa)) / Math.max(wa, 0.05)));
      r = un(r); g = un(g); b = un(b);
      a = Math.round(a * Math.min(1, wa * 1.15));
    }
  }
  const [h, s, v] = hsv(r, g, b);
  const front = headD[p] || isRibbon(h, s, v, y);
  const L = front ? layers.front : layers.back;
  const t = (ty * T.w + tx) * 4;
  if (KIND === 'hair' && isHair(h, s, v) && !isRibbon(h, s, v, y)) {
    const gr = Math.round(255 * Math.min(1, v / vRef));
    L.mask.set([gr, gr, gr, a], t);
  } else L.fixed.set([r, g, b, a], t);
}

fs.mkdirSync(OUT, { recursive: true });
const files = [];
for (const [side, sh] of Object.entries(layers)) for (const [kind, buf] of Object.entries(sh)) {
  let any = false;
  for (let i = 3; i < buf.length; i += 4) if (buf[i]) { any = true; break; }
  if (!any) continue;
  const f = path.join(OUT, `${NAME}_${side}_${kind}.png`);
  await sharp(Buffer.from(buf.buffer), { raw: { width: T.w, height: T.h, channels: 4 } }).png({ compressionLevel: 9 }).toFile(f);
  files.push(f);
}
// 기본 몸도 템플릿 크기로 (겹쳐 보기·몸 레이어 후보)
{
  const buf = new Uint8ClampedArray(T.w * T.h * 4);
  for (let ty = 0; ty < T.h; ty++) for (let tx = 0; tx < T.w; tx++) {
    const x = Math.round(bcx + (tx - T.foot[0]) / st), y = Math.round(bb.y1 + (ty - T.foot[1]) / st);
    if (x < 0 || y < 0 || x >= W || y >= H) continue;
    const o = (y * W + x) * 4;
    buf.set(base.d.subarray(o, o + 4), (ty * T.w + tx) * 4);
  }
  const f = path.join(OUT, 'base_body.png');
  await sharp(Buffer.from(buf.buffer), { raw: { width: T.w, height: T.h, channels: 4 } }).png({ compressionLevel: 9 }).toFile(f);
  files.push(f);
}
const [hx0, hy0] = toT(hb.x0, hb.y0), [hx1] = toT(hb.x1, hb.y0), [, cy] = toT(0, chinY);
const meta = {
  name: NAME, base: BASE, edit: EDIT,
  align: { scale: +best.s.toFixed(4), tx: +best.tx.toFixed(1), ty: +best.ty.toFixed(1), overlap: +(best.sc * 100).toFixed(2) },
  template: { scale: +st.toFixed(4), headTop: T.headTop, foot: T.foot },
  // 기본 몸 얼굴 위치 (템플릿 좌표) — SVG 몸·drawFace 를 여기에 맞춤
  face: { headX: [Math.round(hx0), Math.round(hx1)], headTop: Math.round(hy0), chin: Math.round(cy), eyes: eyeT },
  hairRef: +vRef.toFixed(3),
  files,
};
fs.writeFileSync(path.join(OUT, `${NAME}.json`), JSON.stringify(meta, null, 2));
console.log(JSON.stringify(meta, null, 2));
