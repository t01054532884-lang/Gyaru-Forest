// 🎎 2D 부품 추출 도구 (기획 15번 6장 '나나 큰 그림') — AI 그림 → 템플릿 맞춘 레이어 PNG
// 실행 (sharp 는 server/node_modules 에 있음 — 저장소 맨 위에서):
//   몸:   node server/tools/extract-layer.mjs --base docs/art-ref/nana-base-body-v2.png --name body_v2 --kind body
//   머리: node server/tools/extract-layer.mjs --base docs/art-ref/nana-base-body-v2.png --edit docs/art-ref/v2-hair-twin.png --name hair_twin --kind hair --ribbon yes   (리본 없는 머리는 --ribbon 빼기)
//   옷:   node server/tools/extract-layer.mjs --base docs/art-ref/nana-base-body-v2.png --edit docs/art-ref/v2-outfit-nana.png --name outfit_nana --kind item
// 하는 일
//  0) 흰 배경 → 투명 (가장자리의 흰색 섞인 픽셀은 '색 → 알파'로 풀어 매끈하게)
//  1) 정렬: 편집본 크기·위치가 기본 몸과 같으면 그대로, 다르면 머리카락이 없는 아랫몸·몸통 가운데 실루엣으로 배율·위치를 찾음
//  2) 차이: 기본 몸과 달라진 덩어리를 찾고(잔선 지우기·작은 조각 버리기), 그 둘레 안에서 조금이라도 달라진 픽셀은 **전부** 편집본 픽셀로 채움
//     → 기본 옷이 사라지고 맨살이 된 곳(바이크 쇼츠 밑단 선 등)도 레이어에 들어감 (관리자팀 12/5 1번)
//  3) 템플릿 1024×1536: 발 사이 바닥 = (512,1480), 머리 위 = y 196
//  4) kind=hair: 앞·뒤 나누기 — 기본 몸 머리 실루엣(턱까지) 위 = 앞머리(front), 그 밖(어깨·팔·몸통 뒤) = 뒷머리(back)
//     → 긴 머리도 팔 뒤로 감 (12/5 2번). 리본(갈색)은 앞머리 단
//  5) 색칠: hair = 노랑~주황·밝은 머리 → 밝기 회색 mask(곱하기로 9색), 선·리본 → fixed
//          body = 피부색 범위 → 밝기 회색 mask(곱하기로 피부 5색), 눈·선·속옷·볼터치 → fixed
//          item = 흰~회색 천 → mask(옷 색) · 맨살 → skin(피부색) · 선·무늬 → fixed   (옷이 기본 티·쇼츠를 치워 드러난 맨살도 피부 5색으로)
//          eyes = 갈색 홍채 → mask(렌즈 색) · 맨살 → skin · 선·흰자 → fixed  /  fixed = 전부 원래 색 (리본·곰인형 가방)
// 결과: public/doll/<name>[_front|_back]_<mask|fixed>.png + public/doll/<name>.json (정렬 값 · 얼굴 위치)
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1]]] : a), []));
const BASE = args.base, EDIT = args.edit, NAME = args.name || 'layer', KIND = args.kind || (EDIT ? 'hair' : 'body'); // body | hair | item | eyes | fixed
const OUT = args.out || 'public/doll';
if (!BASE || (KIND !== 'body' && !EDIT)) {
  console.error('사용법: --base 기본몸.png [--edit 편집본.png] --name 이름 --kind body|hair|item [--out public/doll]');
  process.exit(1);
}
const T = { w: 1024, h: 1536, foot: [512, 1480], headTop: 196 };

async function load(p) {
  const { data, info } = await sharp(p).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { d: new Uint8ClampedArray(data), w: info.width, h: info.height };
}
const isWhite = (r, g, b) => r > 232 && g > 232 && b > 232;
function hsv(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [((h * 60) + 360) % 360, mx ? d / mx : 0, mx / 255];
}
// 흰 배경 → 투명 (바깥과 이어진 흰색만 — 그림 속 흰 양말·눈 흰자는 남김)
function whiteToAlpha(im) {
  const { w, h, d } = im;
  // 이미 투명 배경이면 그대로
  if (d[3] < 40 && d[(w * h - 1) * 4 + 3] < 40) return im;
  const bg = new Uint8Array(w * h), q = new Int32Array(w * h);
  let t = 0;
  const push = (p) => { if (!bg[p] && isWhite(d[p * 4], d[p * 4 + 1], d[p * 4 + 2])) { bg[p] = 1; q[t++] = p; } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  for (let i = 0; i < t; i++) {
    const p = q[i], x = p % w, y = (p / w) | 0;
    if (x > 0) push(p - 1);
    if (x < w - 1) push(p + 1);
    if (y > 0) push(p - w);
    if (y < h - 1) push(p + w);
  }
  for (let p = 0; p < w * h; p++) {
    const o = p * 4;
    if (bg[p]) { d[o + 3] = 0; continue; }
    // 배경과 닿은 가장자리: 색 → 알파
    const x = p % w, y = (p / w) | 0;
    const edge = (x > 0 && bg[p - 1]) || (x < w - 1 && bg[p + 1]) || (y > 0 && bg[p - w]) || (y < h - 1 && bg[p + w]);
    if (!edge) continue;
    const a = (255 - Math.min(d[o], d[o + 1], d[o + 2])) / 255;
    if (a >= 0.98) continue;
    for (let c = 0; c < 3; c++) d[o + c] = Math.max(0, Math.min(255, (d[o + c] - 255 * (1 - a)) / Math.max(a, 0.05)));
    d[o + 3] = Math.round(255 * Math.min(1, a * 1.15));
  }
  return im;
}
const morph = (m, W, H, r, erode) => {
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
function bbox(m, w, h) {
  let x0 = w, x1 = -1, y0 = h, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return { x0, x1, y0, y1 };
}
function lowerCenter(m, w, b) {
  let sx = 0, n = 0;
  for (let y = Math.round(b.y1 - (b.y1 - b.y0) * 0.3); y < b.y1; y++) for (let x = 0; x < w; x++) if (m[y * w + x]) { sx += x; n++; }
  return sx / Math.max(1, n);
}

const base = whiteToAlpha(await load(BASE));
// 피부 = 살구~분홍 범위 (볼·무릎 볼터치·입술 색도 피부로 → 피부 5색에 맞게 다시 칠해지고, 볼·립 색은 메이크업이 그림)
// 피부: 주황~살구 색상(빨강 쪽은 350° 까지만 — 하트 무늬 같은 핑크 341° 는 고정 색으로 남김)
const isSkin = (h, s, v) => (h <= 34 || h >= 350) && s > 0.15 && s < 0.66 && v > 0.55;
// 기본 몸 피부 대표 밝기 (60%) = 흰색(그 색 그대로). 몸·옷·눈 레이어가 같은 기준으로 맨살을 칠함
const skinRef = (() => {
  const vs = [];
  for (let p = 0; p < base.w * base.h; p += 5) {
    const o = p * 4;
    if (base.d[o + 3] < 200) continue;
    const [h, s, v] = hsv(base.d[o], base.d[o + 1], base.d[o + 2]);
    if (isSkin(h, s, v)) vs.push(v);
  }
  vs.sort((a, b) => a - b);
  return vs[Math.floor(vs.length * 0.6)] || 1;
})();
const W = base.w, H = base.h;
const bm = new Uint8Array(W * H);
for (let p = 0; p < W * H; p++) bm[p] = base.d[p * 4 + 3] > 40 ? 1 : 0;
const bb = bbox(bm, W, H), bcx = lowerCenter(bm, W, bb);
// 템플릿 맞추기 값
const st = (T.foot[1] - T.headTop) / (bb.y1 - bb.y0);
const toT = (x, y) => [T.foot[0] + (x - bcx) * st, T.foot[1] + (y - bb.y1) * st];
// 목(가장 좁은 줄) = 턱
let chinY = bb.y0, minW = Infinity;
for (let y = Math.round(bb.y0 + (bb.y1 - bb.y0) * 0.28); y < bb.y0 + (bb.y1 - bb.y0) * 0.42; y++) {
  let n = 0;
  for (let x = 0; x < W; x++) n += bm[y * W + x];
  if (n < minW) { minW = n; chinY = y; }
}
// 얼굴: 눈(파란 홍채 덩어리) 가운데
const eyes = [[0, 0, 0], [0, 0, 0]];
for (let y = bb.y0; y < chinY; y++) for (let x = bb.x0; x <= bb.x1; x++) {
  const o = (y * W + x) * 4;
  const [h, s, v] = hsv(base.d[o], base.d[o + 1], base.d[o + 2]);
  if (base.d[o + 3] > 200 && h > 195 && h < 250 && s > 0.35 && v > 0.35) { const k = x < bcx ? 0 : 1; eyes[k][0] += x; eyes[k][1] += y; eyes[k][2]++; }
}
const eyeT = eyes.map(([sx, sy, n]) => toT(sx / Math.max(1, n), sy / Math.max(1, n)).map((v) => Math.round(v)));

// 레이어 픽셀 → 템플릿 (가장 가까운 픽셀)
function toTemplate(src, keepFn) {
  const out = new Uint8ClampedArray(T.w * T.h * 4);
  for (let ty = 0; ty < T.h; ty++) for (let tx = 0; tx < T.w; tx++) {
    const x = Math.round(bcx + (tx - T.foot[0]) / st), y = Math.round(bb.y1 + (ty - T.foot[1]) / st);
    if (x < 0 || y < 0 || x >= W || y >= H) continue;
    const r = keepFn(y * W + x, x, y);
    if (r) out.set(r, (ty * T.w + tx) * 4);
  }
  return out;
}
async function save(buf, file) {
  let any = false;
  for (let i = 3; i < buf.length; i += 4) if (buf[i]) { any = true; break; }
  if (!any) return null;
  const f = path.join(OUT, file);
  await sharp(Buffer.from(buf.buffer), { raw: { width: T.w, height: T.h, channels: 4 } }).png({ compressionLevel: 9 }).toFile(f);
  return f.replace(/\\/g, '/');
}
fs.mkdirSync(OUT, { recursive: true });
const files = [];
const meta = { name: NAME, kind: KIND, base: BASE, edit: EDIT || null, template: { scale: +st.toFixed(4), headTop: T.headTop, foot: T.foot } };

if (KIND === 'body') {
  // ── 몸: 피부 = 회색 mask (밝기 / 기준 밝기), 나머지 = fixed ──
  const vs = [];
  const vRef = skinRef;
  const mask = toTemplate(base, (p) => {
    const o = p * 4;
    if (base.d[o + 3] < 8) return null;
    const [h, s, v] = hsv(base.d[o], base.d[o + 1], base.d[o + 2]);
    if (!isSkin(h, s, v)) return null;
    const g = Math.round(255 * Math.min(1, v / vRef));
    return [g, g, g, base.d[o + 3]];
  });
  const fixed = toTemplate(base, (p) => {
    const o = p * 4;
    if (base.d[o + 3] < 8) return null;
    const [h, s, v] = hsv(base.d[o], base.d[o + 1], base.d[o + 2]);
    return isSkin(h, s, v) ? null : [base.d[o], base.d[o + 1], base.d[o + 2], base.d[o + 3]];
  });
  files.push(await save(mask, `${NAME}_mask.png`), await save(fixed, `${NAME}_fixed.png`));
  meta.skinRef = +vRef.toFixed(3);
} else {
  const edit = whiteToAlpha(await load(EDIT));
  const em = new Uint8Array(edit.w * edit.h);
  for (let p = 0; p < edit.w * edit.h; p++) em[p] = edit.d[p * 4 + 3] > 40 ? 1 : 0;
  const eb = bbox(em, edit.w, edit.h), ecx = lowerCenter(em, edit.w, eb);
  // ── 1) 정렬 ──
  const region = [];
  for (let y = Math.round(bb.y0 + (bb.y1 - bb.y0) * 0.38); y <= bb.y1; y += 3) for (let x = bb.x0; x <= bb.x1; x += 3) {
    if (y > bb.y0 + (bb.y1 - bb.y0) * 0.55 || Math.abs(x - bcx) < (bb.x1 - bb.x0) * 0.12) region.push([x, y]);
  }
  const score = (s, tx, ty) => {
    let same = 0;
    for (const [x, y] of region) {
      const ex = Math.round((x - tx) / s), ey = Math.round((y - ty) / s);
      const e = ex >= 0 && ey >= 0 && ex < edit.w && ey < edit.h ? em[ey * edit.w + ex] : 0;
      if (e === bm[y * W + x]) same++;
    }
    return same / region.length;
  };
  let best = { sc: score(1, 0, 0), s: 1, tx: 0, ty: 0 };
  // 같은 크기면 같은 자리로 봄 (v2 편집본은 몸 위치가 픽셀 단위로 같음 — 긴 머리·옷이 아랫몸을 가려도 엉뚱하게 옮기지 않게). --align force 로 강제 정렬
  if (args.align === 'force' || edit.w !== W || edit.h !== H) {
    for (let s = 0.94; s <= 1.06; s += 0.004) {
      const tx0 = bcx - s * ecx, ty0 = bb.y1 - s * eb.y1;
      for (let dx = -9; dx <= 9; dx += 3) for (let dy = -9; dy <= 9; dy += 3) {
        const sc = score(s, tx0 + dx, ty0 + dy);
        if (sc > best.sc) best = { sc, s, tx: tx0 + dx, ty: ty0 + dy };
      }
    }
    for (let s = best.s - 0.004; s <= best.s + 0.004; s += 0.001) for (let dx = -3; dx <= 3; dx++) for (let dy = -3; dy <= 3; dy++) {
      const sc = score(s, best.tx + dx, best.ty + dy);
      if (sc > best.sc) best = { sc, s, tx: best.tx + dx, ty: best.ty + dy };
    }
  }
  console.error(`정렬: 배율 ${best.s.toFixed(4)} · 이동 (${best.tx.toFixed(1)}, ${best.ty.toFixed(1)}) · 겹침 ${(best.sc * 100).toFixed(2)}%${best.s === 1 && !best.tx && !best.ty ? ' (같은 위치 — 정렬 안 함)' : ''}`);
  meta.align = { scale: +best.s.toFixed(4), tx: +best.tx.toFixed(1), ty: +best.ty.toFixed(1), overlap: +(best.sc * 100).toFixed(2) };
  const al = new Uint8ClampedArray(W * H * 4);
  const same = best.s === 1 && !best.tx && !best.ty && edit.w === W && edit.h === H;
  if (same) al.set(edit.d);
  else for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const fx = (x - best.tx) / best.s, fy = (y - best.ty) / best.s;
    const x0 = Math.floor(fx), y0 = Math.floor(fy), ax = fx - x0, ay = fy - y0;
    if (x0 < 0 || y0 < 0 || x0 + 1 >= edit.w || y0 + 1 >= edit.h) continue;
    const o = (y * W + x) * 4, A = (xx, yy) => (yy * edit.w + xx) * 4;
    for (let c = 0; c < 4; c++) al[o + c] = edit.d[A(x0, y0) + c] * (1 - ax) * (1 - ay) + edit.d[A(x0 + 1, y0) + c] * ax * (1 - ay) + edit.d[A(x0, y0 + 1) + c] * (1 - ax) * ay + edit.d[A(x0 + 1, y0 + 1) + c] * ax * ay;
  }
  // ── 2) 차이: 굵은 덩어리 → 둘레 안의 '조금이라도 다른' 픽셀 전부 ──
  const strong = new Uint8Array(W * H), weak = new Uint8Array(W * H);
  for (let p = 0; p < W * H; p++) {
    const o = p * 4, ea = al[o + 3], ba = base.d[o + 3];
    if (ea < 20) continue; // 편집본에 없음 (투명)
    if (ba < 20) { strong[p] = weak[p] = 1; continue; } // 몸 밖에 새로 생긴 것
    const dr = al[o] - base.d[o], dg = al[o + 1] - base.d[o + 1], db = al[o + 2] - base.d[o + 2];
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);
    const [he, se] = hsv(al[o], al[o + 1], al[o + 2]), [hb, sb] = hsv(base.d[o], base.d[o + 1], base.d[o + 2]);
    const hueDiff = se > 0.2 && sb > 0.15 && Math.min(Math.abs(he - hb), 360 - Math.abs(he - hb)) > 9;
    if (dist > 40 || hueDiff) strong[p] = 1;
    if (dist > 12 || hueDiff) weak[p] = 1;
  }
  let clean = morph(morph(strong, W, H, 3, true), W, H, 3, false);
  {
    const lab = new Int32Array(W * H).fill(-1), sizes = [], q = new Int32Array(W * H);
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
  const area = morph(clean, W, H, 14, false); // 덩어리 둘레 14px 까지
  const keep = new Uint8Array(W * H);
  for (let p = 0; p < W * H; p++) keep[p] = clean[p] || (area[p] && weak[p]) ? 1 : 0;
  // 옷: 옷 안에 갇힌 작은 구멍(기본 몸과 같은 색이라 차이가 안 난 곳 — 예: 통굽 부츠 윗부분 = 기본 흰 양말 색)도 옷으로
  if (KIND === 'item') {
    const seen = new Uint8Array(W * H), q = new Int32Array(W * H);
    let filled = 0;
    for (let p0 = 0; p0 < W * H; p0++) {
      if (keep[p0] || seen[p0]) continue;
      let t = 0, h = 0, border = false;
      q[t++] = p0;
      seen[p0] = 1;
      while (h < t) {
        const c = q[h++], x = c % W, y = (c / W) | 0;
        if (x === 0 || y === 0 || x === W - 1 || y === H - 1 || al[c * 4 + 3] < 20) border = true; // 그림 밖·투명과 이어짐 = 구멍 아님
        for (const n of [x > 0 ? c - 1 : -1, x < W - 1 ? c + 1 : -1, y > 0 ? c - W : -1, y < H - 1 ? c + W : -1]) if (n >= 0 && !keep[n] && !seen[n]) { seen[n] = 1; q[t++] = n; }
      }
      if (!border && t < 40000) { for (let k = 0; k < t; k++) keep[q[k]] = 1; filled += t; }
    }
    if (filled) console.error(`옷 안 구멍 메움: ${filled}px`);
  }
  // 고정 색 소품(곰 가방 등): 테두리 선 바깥은 버림 — 바깥 둘레에서 선을 넘지 않고 닿는 곳(배경 흰색·그림자·옷 위 잔여) = 바깥
  if (KIND === 'fixed') {
    // 바깥으로 번지는 건 흰~회~연보라(채도 낮고 밝은 색)만 — 곰 털 같은 갈색은 선에 틈이 있어도 안 넘어감
    const lineAt = (p) => { const [, s2, v2] = hsv(al[p * 4], al[p * 4 + 1], al[p * 4 + 2]); return !(s2 < 0.22 && v2 > 0.55); };
    const outside = new Uint8Array(W * H), q = [];
    for (let p = 0; p < W * H; p++) {
      if (!keep[p] || lineAt(p)) continue;
      const x = p % W, y = (p / W) | 0;
      const edge = [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, y > 0 ? p - W : -1, y < H - 1 ? p + W : -1].some((n) => n < 0 || !keep[n]);
      if (edge) { outside[p] = 1; q.push(p); }
    }
    while (q.length) {
      const p = q.pop(), x = p % W, y = (p / W) | 0;
      for (const n of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, y > 0 ? p - W : -1, y < H - 1 ? p + W : -1]) if (n >= 0 && keep[n] && !outside[n] && !lineAt(n)) { outside[n] = 1; q.push(n); }
    }
    let cut = 0;
    for (let p = 0; p < W * H; p++) if (outside[p]) { keep[p] = 0; cut++; }
    console.error(`선 바깥 버림: ${cut}px`);
  }
  // 3×3 평균으로 경계 부드럽게
  const softA = (p) => {
    const x = p % W, y = (p / W) | 0;
    let n = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const xx = x + i, yy = y + j; if (xx >= 0 && yy >= 0 && xx < W && yy < H) n += keep[yy * W + xx]; }
    return Math.min(1, (n / 9) * 1.4);
  };
  // ── 4) 앞·뒤: 기본 몸 머리 실루엣(턱까지, 6px 넓힘) 위 = 앞 ──
  const head = new Uint8Array(W * H);
  for (let y = 0; y < chinY; y++) for (let x = 0; x < W; x++) head[y * W + x] = bm[y * W + x];
  const headD = morph(head, W, H, 6, false);
  // 선 = 채도 있는 진한 갈색(v<0.42). 리본 = (--ribbon yes 일 때) 위쪽 어두운 갈색. 나머지 = 머리
  const isLine = (h, s, v) => v < 0.42 && s >= 0.25;
  // 머리 편집본에서 달라진 곳 = 머리 (금발·갈색·검정 모두). 진한 선만 고정 색
  const isHairCol = () => true;
  // 밝기 늘이기: 머리 픽셀 밝기 10%~90% → 회색 0.55~1.0 (검은 머리도 곱하기로 9색이 되게, 명암 단계는 유지)
  const vs = [];
  for (let p = 0; p < W * H; p += 5) {
    if (!keep[p]) continue;
    const [h, s, v] = hsv(al[p * 4], al[p * 4 + 1], al[p * 4 + 2]);
    if (!isLine(h, s, v) && isHairCol(h, s, v)) vs.push(v);
  }
  vs.sort((a, b) => a - b);
  const v10 = vs[Math.floor(vs.length * 0.1)] ?? 0, v90 = vs[Math.floor(vs.length * 0.9)] ?? 1;
  const vRef = v90;
  const greyOf = (v) => 0.55 + 0.45 * Math.max(0, Math.min(1, (v - v10) / Math.max(0.05, v90 - v10)));
  // 리본이 붙은 머리(--ribbon yes, 예: 트윈테일)만 위쪽 어두운 갈색을 리본으로 봄 — 갈색 긴 머리가 리본으로 잘못 가지 않게
  const RIB = args.ribbon === 'yes';
  const isRibbon = (h, s, v, y) => RIB && h < 32 && s > 0.3 && v > 0.2 && v <= 0.64 && y < bb.y0 + (bb.y1 - bb.y0) * 0.3;
  const isIris = (h, s, v) => h >= 8 && h <= 48 && s > 0.28 && v > 0.15 && v < 0.78;
  const clothRef = (() => {
    const cs = [];
    for (let p = 0; p < W * H; p += 5) {
      if (!keep[p]) continue;
      const [h, s, v] = hsv(al[p * 4], al[p * 4 + 1], al[p * 4 + 2]);
      if (KIND === 'eyes' ? isIris(h, s, v) : s < 0.22 && v > 0.45) cs.push(v);
    }
    cs.sort((a, b) => a - b);
    return cs[Math.floor(cs.length * 0.92)] || 1;
  })();
  const pick = (side, sheet) => (p, x, y) => {
    if (!keep[p]) return null;
    const o = p * 4;
    const r = al[o], g = al[o + 1], b = al[o + 2];
    const a = Math.round(al[o + 3] * softA(p));
    if (!a) return null;
    const [h, s, v] = hsv(r, g, b);
    if (KIND === 'fixed') return sheet === 'fixed' ? [r, g, b, a] : null;
    if (KIND === 'item' || KIND === 'eyes') {
      // 선 → fixed / 맨살 → skin(피부색으로) / item: 흰~회색 천 → mask(옷 색으로) · eyes: 갈색 홍채 → mask(렌즈 색으로) / 나머지(하트·눈 흰자 등) → fixed
      let cls = 'fixed';
      if (isLine(h, s, v)) cls = 'fixed';
      else if (isSkin(h, s, v) && !(KIND === 'eyes' && isIris(h, s, v))) cls = 'skin';
      else if (KIND === 'item' && s < 0.22 && v > 0.45) cls = 'mask';
      else if (KIND === 'eyes' && isIris(h, s, v)) cls = 'mask';
      if (cls !== sheet) return null;
      if (sheet === 'skin') { const gr = Math.round(255 * Math.min(1, v / skinRef)); return [gr, gr, gr, a]; }
      if (sheet === 'mask') { const gr = Math.round(255 * Math.min(1, v / clothRef)); return [gr, gr, gr, a]; }
      return [r, g, b, a];
    }
    const front = headD[p] || isRibbon(h, s, v, y);
    if ((side === 'front') !== !!front) return null;
    const hairish = !isRibbon(h, s, v, y) && !isLine(h, s, v) && isHairCol(h, s, v);
    if (sheet === 'mask') {
      if (!hairish) return null;
      const gr = Math.round(255 * greyOf(v));
      return [gr, gr, gr, a];
    }
    return hairish ? null : [r, g, b, a];
  };
  if (KIND !== 'hair') {
    for (const sheet of ['mask', 'skin', 'fixed']) files.push(await save(toTemplate(al, pick('front', sheet)), `${NAME}_${sheet}.png`));
    // 눈 레이어: 왼눈·오른눈 가운데 (템플릿 좌표) — drawFace 화장 위치를 여기에 맞춤
    if (KIND === 'eyes') {
      const c = [[0, 0, 0], [0, 0, 0]];
      for (let p = 0; p < W * H; p++) if (keep[p] && al[p * 4 + 3] > 120) { const x = p % W, y = (p / W) | 0, k = x < bcx ? 0 : 1; c[k][0] += x; c[k][1] += y; c[k][2]++; }
      meta.eyes = c.map(([sx, sy, n]) => toT(sx / Math.max(1, n), sy / Math.max(1, n)).map((v) => Math.round(v)));
    }
  }
  else for (const side of ['front', 'back']) for (const sheet of ['mask', 'fixed']) files.push(await save(toTemplate(al, pick(side, sheet)), `${NAME}_${side}_${sheet}.png`));
  meta.hairRef = { v10: +v10.toFixed(3), v90: +vRef.toFixed(3) };
}
const [hx0] = toT(bb.x0, 0), [hx1] = toT(bb.x1, 0), [, cy] = toT(0, chinY);
meta.face = { headTop: T.headTop, chin: Math.round(cy), eyes: eyeT };
meta.files = files.filter(Boolean);
fs.writeFileSync(path.join(OUT, `${NAME}.json`), JSON.stringify(meta, null, 2));
console.log(JSON.stringify(meta));
