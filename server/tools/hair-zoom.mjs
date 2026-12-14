// 🔍 확대용 앞머리 (기획 33 3차): docs/art-ref/hair-zoom/hair_<id>_zoom.png (1696×2528, 흰 배경, 앞머리만)
//   → public/doll/face_zoom_<id>_{mask,fixed}.png (2048×3072 = 게임 틀 1024×1536 의 2배, 같은 자리)
//   실행 (저장소 맨 위에서): NODE_PATH=server/node_modules node server/tools/hair-zoom.mjs long high_pony [--out public/doll]
// 자리: extract-layer 와 같은 틀 맞추기(기본 몸 nana-base-blank-v1 의 몸 범위 → 발 (512,1480)·머리 위 196) × 2
// 색: 진한 갈색 선(v<0.55, 채도 ≥0.25) → fixed · 나머지 → 밝기 회색 mask (머리 밝기 10~90% → 0.55~1.0, 게임 머리와 같은 규칙)
import sharp from 'sharp';
import path from 'node:path';
const argv = process.argv.slice(2);
const OUT = argv.includes('--out') ? argv[argv.indexOf('--out') + 1] : 'public/doll';
const IDS = argv.filter((a, i) => !a.startsWith('--') && argv[i - 1] !== '--out');
const K = 2;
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

const LINE = [56, 24, 24], UP_R = 48, CUT_R = 24, HEAD_Y = 640;
const CUT_BY = { long: { CUT_R: 48, UP_R: 96 } }; // 긴 머리(33-4차): 확대 앞머리 가닥 사이 틈이 넓어 지금 앞머리 가닥이 이마에 비침 → 더 넓게 // 게임 앞머리 선 색 · 자르개 폭(2배 틀 px) · 머리 아래 끝 y(1024 틀)
const skin = await load('public/doll/body_mask.png');
// 얼굴 안쪽만 자름: 맨살을 12px 깎아 머리 바깥 테두리(정수리·옆)는 안 건드림 — 깎지 않으면 머리 둘레에 살색 띠가 생겼음
const skinIn = (() => { const m = new Uint8Array(skin.w * skin.h); for (let p = 0; p < m.length; p++) m[p] = skin.d[p * 4 + 3] >= 128 ? 1 : 0; return morph(m, skin.w, skin.h, 12, true); })();
const base = whiteToAlpha(await load('docs/art-ref/nana-base-blank-v1.png'));
const bm = new Uint8Array(base.w * base.h);
for (let p = 0; p < base.w * base.h; p++) bm[p] = base.d[p * 4 + 3] > 40 ? 1 : 0;
const bb = bbox(bm, base.w, base.h), bcx = lowerCenter(bm, base.w, bb);
const st = (T.foot[1] - T.headTop) / (bb.y1 - bb.y0);
const isLine = (h, s, v) => v < 0.55 && s >= 0.25; // 게임보다 조금 넓게: 선 가장자리 섞인 픽셀이 머리색으로 물들어 점처럼 보이지 않게
for (const id of IDS) {
  const z = whiteToAlpha(await load(`docs/art-ref/hair-zoom/hair_${id}_zoom.png`));
  if (z.w !== base.w || z.h !== base.h) throw new Error(`${id}: 크기가 기본 몸과 달라요 ${z.w}×${z.h}`);
  const vs = [];
  for (let p = 0; p < z.w * z.h; p += 7) { const o = p * 4; if (z.d[o + 3] < 200) continue; const [h, s, v] = hsv(z.d[o], z.d[o + 1], z.d[o + 2]); if (!isLine(h, s, v)) vs.push(v); }
  vs.sort((a, b) => a - b);
  // 명암 폭이 좁은 그림(노랑 단색 + 옅은 그늘)은 그늘이 너무 진해짐 → 아래 기준을 0.7 아래로 두지 않음
  const v10 = Math.min(0.7, vs[Math.floor(vs.length * 0.1)] ?? 0), v90 = vs[Math.floor(vs.length * 0.9)] ?? 1;
  const greyOf = (v) => 0.55 + 0.45 * Math.max(0, Math.min(1, (v - v10) / Math.max(0.05, v90 - v10)));
  const OW = T.w * K, OH = T.h * K, mask = new Uint8ClampedArray(OW * OH * 4), fixed = new Uint8ClampedArray(OW * OH * 4);
  const px = (x, y) => { x = Math.max(0, Math.min(z.w - 1, x)); y = Math.max(0, Math.min(z.h - 1, y)); return (y * z.w + x) * 4; };
  for (let ty = 0; ty < OH; ty++) for (let tx = 0; tx < OW; tx++) {
    const sx = bcx + (tx / K - T.foot[0]) / st, sy = bb.y1 + (ty / K - T.foot[1]) / st;
    const x0 = Math.floor(sx), y0 = Math.floor(sy), fx = sx - x0, fy = sy - y0;
    const c = [0, 0, 0, 0];
    for (const [dx, dy, w] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]]) {
      const o = px(x0 + dx, y0 + dy), a = z.d[o + 3] / 255;
      for (let k = 0; k < 3; k++) c[k] += z.d[o + k] * a * w;
      c[3] += a * w;
    }
    if (c[3] < 0.02) continue;
    const r = c[0] / c[3], g = c[1] / c[3], b = c[2] / c[3], a = Math.round(c[3] * 255), o = (ty * OW + tx) * 4;
    const [h, s, v] = hsv(r, g, b);
    if (isLine(h, s, v)) { fixed[o] = r; fixed[o + 1] = g; fixed[o + 2] = b; fixed[o + 3] = a; }
    else { const gr = Math.round(255 * greyOf(v)); mask[o] = mask[o + 1] = mask[o + 2] = gr; mask[o + 3] = a; }
  }
  // 선 바깥 테두리: 흰 배경과 섞인 옅은 가장자리가 mask(머리색)로 가서 머리 둘레에 옅은 띠가 생김
  //   → 반투명 mask 픽셀이 3px 안에 선(fixed)과 빈 곳(투명) 둘 다 있으면 가까운 선 색으로 옮김
  const near = (buf, x, y, test) => { for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const xx = x + i, yy = y + j; if (xx < 0 || yy < 0 || xx >= OW || yy >= OH) continue; const q = (yy * OW + xx) * 4; if (test(q)) return q; } return -1; };
  let moved = 0;
  for (let y = 0; y < OH; y++) for (let x = 0; x < OW; x++) {
    const o = (y * OW + x) * 4;
    if (!mask[o + 3] || mask[o + 3] > 235) continue;
    const ln = near(fixed, x, y, (q) => fixed[q + 3] > 200);
    if (ln < 0 || near(mask, x, y, (q) => !mask[q + 3] && !fixed[q + 3]) < 0) continue;
    fixed[o] = fixed[ln]; fixed[o + 1] = fixed[ln + 1]; fixed[o + 2] = fixed[ln + 2]; fixed[o + 3] = mask[o + 3];
    mask[o + 3] = 0; moved++;
  }
  // 선 바깥에 떨어진 옅은 점(배경이 완전한 흰색이 아니라 남은 회색 점) → mask 조각 중 600px 미만은 지움
  const lab = new Int32Array(OW * OH).fill(-1), stack = new Int32Array(OW * OH);
  let dropped = 0;
  for (let s0 = 0; s0 < OW * OH; s0++) {
    if (lab[s0] >= 0 || !mask[s0 * 4 + 3]) continue;
    let n = 0, t = 0; stack[t++] = s0; lab[s0] = s0; const comp = [];
    while (t) { const p = stack[--t]; comp.push(p); n++; const x = p % OW;
      for (const q of [p - 1, p + 1, p - OW, p + OW]) { if (q < 0 || q >= OW * OH || Math.abs((q % OW) - x) > 1) continue; if (lab[q] < 0 && mask[q * 4 + 3]) { lab[q] = s0; stack[t++] = q; } } }
    if (n < 600) for (const p of comp) { mask[p * 4 + 3] = 0; dropped++; }
  }
  // 선 색: 원본은 주황빛 갈색이라 흑발에서 갈색·주황 테두리처럼 보임 → 게임 앞머리 선 색(진한 밤색)으로 통일 (12/15 관리자 검수)
  for (let p = 0; p < OW * OH; p++) { const o = p * 4; if (fixed[o + 3]) { fixed[o] = LINE[0]; fixed[o + 1] = LINE[1]; fixed[o + 2] = LINE[2]; } }
  // 자르개(cut): 확대 앞머리 선 바로 안쪽(얼굴 맨살 · 24px 안)에 비죽 나온 지금 앞머리 가장자리를 지움 — 흑발 흰 점·얼룩 띠
  const za = new Uint8Array(OW * OH);
  for (let p = 0; p < OW * OH; p++) za[p] = mask[p * 4 + 3] > 10 || fixed[p * 4 + 3] > 10 ? 1 : 0;
  const cr = CUT_BY[id]?.CUT_R || CUT_R, ur = CUT_BY[id]?.UP_R || UP_R;
  const nearZ = morph(za, OW, OH, cr, false), cut = new Uint8ClampedArray(OW * OH * 4);
  let nCut = 0;
  for (let y = 0; y < Math.min(OH, HEAD_Y * K); y++) for (let x = 0; x < OW; x++) {
    const p = y * OW + x;
    if (za[p] || !nearZ[p]) continue;
    { let up = false; for (let k = 1; k <= ur && y - k >= 0; k++) if (za[p - k * OW]) { up = true; break; } if (!up) continue; } // 앞머리 '아래'만 (옆·위 머리 테두리는 그대로 — high_pony 오른쪽 살색 띠)
    if (!skinIn[((y / K) | 0) * skin.w + ((x / K) | 0)]) continue;
    cut[p * 4 + 3] = 255; nCut++;
  }
  await sharp(Buffer.from(cut.buffer), { raw: { width: OW, height: OH, channels: 4 } }).png({ compressionLevel: 9 }).toFile(path.join(OUT, `face_zoom_${id}_cut.png`));
  console.log(id, '선 테두리 옮김', moved, '작은 조각 지움', dropped, '자르개', nCut);
  const save = (buf, n) => sharp(Buffer.from(buf.buffer), { raw: { width: OW, height: OH, channels: 4 } }).png({ compressionLevel: 9 }).toFile(path.join(OUT, n));
  await save(mask, `face_zoom_${id}_mask.png`);
  await save(fixed, `face_zoom_${id}_fixed.png`);
  console.log(id, `${OW}×${OH}`, 'v10', v10.toFixed(3), 'v90', v90.toFixed(3), 'st', st.toFixed(4));
}
