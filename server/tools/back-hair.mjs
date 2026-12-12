// 💇 뒷모습 머리 그림 → 레이어 (기획 23번 H-B1~4, 제작자 12/11 "뒷머리 모양이 부자연스러움")
// 실행 (저장소 맨 위에서): node server/tools/back-hair.mjs --edit <edit-back-hair-twin.webp> --style twin [--part yes] [--fit yes] [--out public/doll]
// 하는 일
//  1) 편집본(GPT 1024×1536 근처, 흰 배경 또는 투명)을 기본 뒷몸 B2(1696×2528) 크기로 늘림 — 다리·발이 B2 와 맞음(12/12 확인)
//  2) --k 1.1 [--dy -30] (또는 --fit yes = 자동): 편집본 머리통이 B2 머리보다 좁으면(트윈·단발·똥머리 초안) 정수리 가운데를 기준으로 키워서 맨머리가 안 비치게
//  3) 머리만 뽑기: 진한 선으로 나뉜 밝은 덩어리 중 '목보다 위에서 시작하는 것' = 머리 (티셔츠·반바지·양말은 목 아래에서 시작해서 빠짐)
//     → 선 두께만큼 넓히고 안쪽 구멍(머리끝 컬 안쪽 등)은 채움
//  4) --part yes: 정수리 가운데 가르마 선 지우기 (피드백 9번에서 없앤 선) — 양옆 머리색으로 메움
//  5) 템플릿 1024×1536(발 (512,1480), 머리 위 y 196 — body_back.json 과 같은 B2 정렬)으로 옮겨
//     mask = 머리 밝기 회색(곱하기로 머리색), fixed = 선 → public/doll/hair_<style>_backview_<mask|fixed>.png
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1]]] : a), []));
const EDIT = args.edit, STYLE = args.style, OUT = args.out || 'public/doll';
const BASE = args.base || 'docs/art-ref/edits-v1/B2-base-back.png';
if (!EDIT || !STYLE) {
  console.error('사용법: --edit 편집본 --style long|twin|bob|bun|updo [--part yes] [--fit yes | --k 1.4 --dy -130] [--crown 450 [--keepx 115]]');
  process.exit(1);
}
const T = { w: 1024, h: 1536, foot: [512, 1480], headTop: 196 };

async function load(p, w, h) {
  let s = sharp(p).ensureAlpha();
  if (w) s = s.resize(w, h, { fit: 'fill' });
  const { data, info } = await s.raw().toBuffer({ resolveWithObject: true });
  return { d: new Uint8ClampedArray(data), w: info.width, h: info.height };
}
function hsv(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), dd = mx - mn;
  let h = 0;
  if (dd) h = mx === r ? ((g - b) / dd) % 6 : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4;
  return [((h * 60) + 360) % 360, mx ? dd / mx : 0, mx / 255];
}
// 배경 = 투명 + 바깥 테두리에서 이어진 흰색만 (흰 머리 속 하이라이트·흰 양말은 그림으로 남김)
const BG = new WeakMap();
function bgOf(im) {
  const { d, w, h } = im, bg = new Uint8Array(w * h), q = new Int32Array(w * h);
  const can = (p) => d[p * 4 + 3] < 40 || (d[p * 4] > 236 && d[p * 4 + 1] > 236 && d[p * 4 + 2] > 236);
  let t = 0;
  const push = (p) => { if (!bg[p] && can(p)) { bg[p] = 1; q[t++] = p; } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  for (let i = 0; i < t; i++) { const p = q[i], x = p % w, y = (p / w) | 0; if (x > 0) push(p - 1); if (x < w - 1) push(p + 1); if (y > 0) push(p - w); if (y < h - 1) push(p + w); }
  for (let p = 0; p < w * h; p++) if (d[p * 4 + 3] < 40) bg[p] = 1; // 안쪽 투명도 배경
  return bg;
}
const isBg = (d, p) => { let b = BG.get(d); if (!b) return d[p * 4 + 3] < 40; return b[p]; };
const setBg = (im) => BG.set(im.d, bgOf(im));

const base = await load(BASE);
setBg(base);
const W = base.w, H = base.h;
// 기본 뒷몸 B2: 그림 범위(템플릿 정렬) · 머리 폭 · 목 높이
let bx0 = W, by0 = H, bx1 = 0, by1 = 0;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!isBg(base.d, y * W + x)) { if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; }
const bcx = (bx0 + bx1) / 2;
const st = (T.foot[1] - T.headTop) / (by1 - by0);
const rowSpan = (im, y) => { let a = -1, b = -1; for (let x = 0; x < im.w; x++) if (!isBg(im.d, y * im.w + x)) { if (a < 0) a = x; b = x; } return [a, b]; };
const headRow = Math.round(by0 + (by1 - by0) * 0.17); // 귀 위쪽 머리 가장 넓은 곳 근처
const [hb0, hb1] = rowSpan(base, headRow);
const neckY = Math.round(by0 + (by1 - by0) * 0.355); // B2 목 (턱선 아래 ~ 칼라 위)

// 1) 편집본을 B2 크기로
let ed = await load(EDIT, W, H);
setBg(ed);
// 2) 머리통 맞추기
if (args.fit === 'yes' || args.k) {
  let [e0, e1] = rowSpan(ed, headRow);
  // 머리통 = 가운데에서 바깥으로 첫 배경 전까지 (트윈 꼬리처럼 떨어진 덩어리는 빼고)
  const cx = Math.round(bcx);
  e0 = cx; while (e0 > 0 && !isBg(ed.d, headRow * W + e0 - 1)) e0--;
  e1 = cx; while (e1 < W - 1 && !isBg(ed.d, headRow * W + e1 + 1)) e1++;
  const k = args.k ? +args.k : Math.max(1, ((hb1 - hb0) / Math.max(1, e1 - e0)) * 1.05); // 자동은 트윈 꼬리·가르마에 속기 쉬워서 초안마다 --k 로 정함
  let ey0 = 0; while (ey0 < H && rowSpan(ed, ey0)[0] < 0) ey0++;
  const DY = +(args.dy || 0); // B2 px, 음수 = 위로 (트윈은 꼬리 끝이 정수리보다 높아서 머리통이 내려앉음)
  const out = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const sx = Math.round(cx + (x - cx) / k), sy = Math.round(ey0 + (y - by0 - DY) / k); // 정수리를 B2 정수리에 맞춰 키움
    if (sx < 0 || sy < 0 || sx >= W || sy >= H) continue;
    const s = (sy * W + sx) * 4, o = (y * W + x) * 4;
    out[o] = ed.d[s]; out[o + 1] = ed.d[s + 1]; out[o + 2] = ed.d[s + 2]; out[o + 3] = ed.d[s + 3];
  }
  ed = { d: out, w: W, h: H };
  setBg(ed);
  console.log(`fit: 머리 폭 B2 ${hb1 - hb0} / 편집본 ${e1 - e0} → ×${k.toFixed(3)}`);
}
const d = ed.d;
setBg(ed); // 가르마 메우기 전 한 번 더 (위에서 바뀌었을 수 있음)
const isLine = (p) => { const [, s, v] = hsv(d[p * 4], d[p * 4 + 1], d[p * 4 + 2]); return d[p * 4 + 3] > 40 && v < 0.5 && s >= 0.2; };
// 4) 가르마 지우기: 머리통 위쪽 가운데 ±W*0.012 를 양옆 픽셀 사이로 메움
if (args.part === 'yes') {
  const cx = Math.round(bcx), r = Math.round(W * 0.012);
  for (let y = by0 + 20; y < neckY; y++) {
    const l = (y * W + cx - r - 3) * 4, rr = (y * W + cx + r + 3) * 4;
    if (isBg(d, l / 4) || isBg(d, rr / 4) || isLine(l / 4) || isLine(rr / 4)) continue;
    for (let x = cx - r - 2; x <= cx + r + 2; x++) {
      const t = (x - (cx - r - 3)) / (2 * r + 6), o = (y * W + x) * 4;
      for (let c = 0; c < 4; c++) d[o + c] = Math.round(d[l + c] * (1 - t) + d[rr + c] * t);
    }
  }
}
// 3) 덩어리 나누기 (선·배경이 경계)
const lab = new Int32Array(W * H).fill(-1), q = new Int32Array(W * H);
const comps = [];
for (let p0 = 0; p0 < W * H; p0++) {
  if (lab[p0] >= 0 || isBg(d, p0) || isLine(p0)) continue;
  const id = comps.length;
  let t = 0, top = H, n = 0, light = 0;
  lab[p0] = id; q[t++] = p0;
  for (let i = 0; i < t; i++) {
    const p = q[i], x = p % W, y = (p / W) | 0;
    n++;
    if (y < top) top = y;
    const [, s, v] = hsv(d[p * 4], d[p * 4 + 1], d[p * 4 + 2]);
    if (s < 0.14 && v > 0.55) light++;
    for (const nb of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, y > 0 ? p - W : -1, y < H - 1 ? p + W : -1]) {
      if (nb < 0 || lab[nb] >= 0 || isBg(d, nb) || isLine(nb)) continue;
      lab[nb] = id; q[t++] = nb;
    }
  }
  comps.push({ top, n, hair: top < neckY - 15 && light / n > 0.6 && n > 200 });
}
const hair = new Uint8Array(W * H);
for (let p = 0; p < W * H; p++) if (lab[p] >= 0 && comps[lab[p]].hair) hair[p] = 1;
// 선 두께만큼 넓히기 (바깥 선까지) — 선 픽셀만
const LW = Math.round(W * 0.008);
const hairL = hair.slice();
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const p = y * W + x;
  if (hair[p] || !isLine(p)) continue;
  let near = false;
  for (let j = -LW; j <= LW && !near; j++) for (let i = -LW; i <= LW; i++) { const xx = x + i, yy = y + j; if (xx >= 0 && yy >= 0 && xx < W && yy < H && hair[yy * W + xx]) { near = true; break; } }
  if (near) hairL[p] = 2;
}
// 구멍 채우기: 바깥에서 머리 아닌 곳으로 번져 못 닿는 곳 = 머리 안쪽
const out = new Uint8Array(W * H);
let t = 0;
const push = (p) => { if (!out[p] && !hairL[p]) { out[p] = 1; q[t++] = p; } };
for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); }
for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
for (let i = 0; i < t; i++) { const p = q[i], x = p % W, y = (p / W) | 0; if (x > 0) push(p - 1); if (x < W - 1) push(p + 1); if (y > 0) push(p - W); if (y < H - 1) push(p + W); }
// 머리 밝기 → 회색 (extract-layer 와 같은 0.55~1.0)
const vs = [];
for (let p = 0; p < W * H; p += 7) if (hair[p]) vs.push(hsv(d[p * 4], d[p * 4 + 1], d[p * 4 + 2])[2]);
vs.sort((a, b) => a - b);
const v10 = vs[Math.floor(vs.length * 0.1)] ?? 0, v90 = vs[Math.floor(vs.length * 0.9)] ?? 1;
const grey = (v) => Math.round(255 * (0.55 + 0.45 * Math.max(0, Math.min(1, (v - v10) / Math.max(0.05, v90 - v10)))));
// 5) 템플릿으로 (B2 → 템플릿: 발 가운데 기준 st 배)
const mask = new Uint8ClampedArray(T.w * T.h * 4), fixed = new Uint8ClampedArray(T.w * T.h * 4);
for (let ty = 0; ty < T.h; ty++) for (let tx = 0; tx < T.w; tx++) {
  const sx = Math.round(bcx + (tx - T.foot[0]) / st), sy = Math.round(by1 + (ty - T.foot[1]) / st);
  if (sx < 0 || sy < 0 || sx >= W || sy >= H) continue;
  const p = sy * W + sx;
  if (out[p] || isBg(d, p)) continue; // 바깥 = 머리 아님
  const o = (ty * T.w + tx) * 4;
  if (isLine(p)) { fixed[o] = d[p * 4]; fixed[o + 1] = d[p * 4 + 1]; fixed[o + 2] = d[p * 4 + 2]; fixed[o + 3] = 255; continue; }
  const [, s, v] = hsv(d[p * 4], d[p * 4 + 1], d[p * 4 + 2]);
  if (s > 0.25) continue; // 머리 안쪽에 남은 맨살(목) 등은 빼서 몸이 보이게
  const g = grey(v);
  mask[o] = mask[o + 1] = mask[o + 2] = g; mask[o + 3] = 255;
}
// 5b) --trim R: 머리(mask)에서 R px 넘게 떨어진 선은 버림 — 편집본 귀 윤곽처럼 머리 밖에 남은 선(B2 귀와 겹쳐 고리처럼 보임)
if (args.trim) {
  const R = +args.trim, near = new Uint8Array(T.w * T.h);
  for (let y = 0; y < T.h; y++) for (let x = 0; x < T.w; x++) if (mask[(y * T.w + x) * 4 + 3])
    for (let j = -R; j <= R; j++) { const yy = y + j; if (yy < 0 || yy >= T.h) continue; for (let i = -R; i <= R; i++) { const xx = x + i; if (xx >= 0 && xx < T.w) near[yy * T.w + xx] = 1; } }
  let n = 0; for (let p = 0; p < T.w * T.h; p++) if (fixed[p * 4 + 3] && !near[p]) { fixed[p * 4 + 3] = 0; n++; }
  console.log(`trim: 머리에서 ${R}px 넘게 떨어진 선 ${n}px 버림`);
}
// 6) --crown <템플릿 y>: 올림머리처럼 머리통이 B2 머리보다 낮게 그려진 그림 — y 위쪽에서 머리가 못 덮은 B2 맨살(선 말고)을 머리색으로 메우고, 그 옆 원래 머리 외곽선(이음매)은 지움 (B2 머리 윤곽선 하나만 남음)
if (args.crown) {
  const Y = +args.crown;
  const bm = await sharp('public/doll/body_back_mask.png').ensureAlpha().raw().toBuffer();
  const bf = await sharp('public/doll/body_back_fixed.png').ensureAlpha().raw().toBuffer();
  const gs = []; for (let o = 0; o < Y * T.w * 4; o += 4) if (mask[o + 3]) gs.push(mask[o]);
  // 원래 머리 밝은 쪽(75%)보다 아주 살짝만 어둡게 — 어두운 톤(25%)은 금발에서 올리브색 머리띠처럼 보였음 (관리자팀 12/13)
  gs.sort((a, b) => a - b); const g = Math.round((gs[Math.floor(gs.length * 0.75)] ?? 230) * 0.96);
  const KX = +(args.keepx || 115), filled = new Uint8Array(T.w * Y);
  let n = 0;
  for (let o = 0; o < Y * T.w * 4; o += 4) if (bm[o + 3] > 128 && bf[o + 3] < 64 && !mask[o + 3] && !fixed[o + 3]) { mask[o] = mask[o + 1] = mask[o + 2] = g; mask[o + 3] = 255; filled[o / 4] = 1; n++; }
  // 메운 곳과 원래 머리 사이에 남은 머리 외곽선(이음매)은 지우고 같은 색으로 — 바깥 테두리는 몸 머리 윤곽선 하나만 (똥머리 둘레 가운데 ±${KX} 는 그대로)
  {
    const RS = 8, near = new Uint8Array(T.w * Y);
    for (let p = 0; p < T.w * Y; p++) if (filled[p]) { const x = p % T.w, y = (p / T.w) | 0; for (let j = -RS; j <= RS; j++) for (let i = -RS; i <= RS; i++) { const yy = y + j, xx = x + i; if (yy >= 0 && yy < Y && xx >= 0 && xx < T.w) near[yy * T.w + xx] = 1; } }
    let s = 0;
    for (let p = 0; p < T.w * Y; p++) if (near[p] && fixed[p * 4 + 3] && Math.abs((p % T.w) - 512) > KX) {
      const a = fixed[p * 4 + 3] / 255;
      mask[p * 4] = mask[p * 4 + 1] = mask[p * 4 + 2] = g; mask[p * 4 + 3] = Math.max(mask[p * 4 + 3], fixed[p * 4 + 3]);
      fixed[p * 4 + 3] = 0; s += a > 0 ? 1 : 0;
    }
    console.log('이음매 선', s, 'px 지움');
  }
  console.log(`crown: y<${Y} 맨살 ${n}px 를 머리색(회색 ${g})으로`);
}
const save = (buf, name) => sharp(Buffer.from(buf), { raw: { width: T.w, height: T.h, channels: 4 } }).png().toFile(path.join(OUT, name));
await save(mask, `hair_${STYLE}_backview_mask.png`);
await save(fixed, `hair_${STYLE}_backview_fixed.png`);
fs.writeFileSync(path.join(OUT, `hair_${STYLE}_backview.json`), JSON.stringify({ style: STYLE, edit: EDIT.replace(/\\/g, '/').split('/').slice(-1)[0], st: +st.toFixed(4), fit: args.k ? +args.k : args.fit === 'yes', part: args.part === 'yes', dy: +(args.dy || 0), crown: args.crown ? +args.crown : null, hairRef: { v10: +v10.toFixed(3), v90: +v90.toFixed(3) }, comps: comps.filter((c) => c.hair).length }, null, 2));
console.log(`${STYLE}: st ${st.toFixed(4)} (body_back.json 0.5411), 머리 덩어리 ${comps.filter((c) => c.hair).length}개`);
