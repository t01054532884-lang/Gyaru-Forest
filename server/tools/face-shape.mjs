// 💉 기획 23 F-1 얼굴형 턱선 편집본 → 기본 몸(B1) 머리 아래쪽만 바꾼 합본 → 몸 레이어 → 머리 띠만 잘라 패치 (저장소 맨 위에서)
//   node server/tools/face-shape.mjs --dir <incoming 폴더> [--base docs/art-ref/nana-base-blank-v1-hands.png] [--out public/doll]
// 하는 일 (모양마다 oval·vline·square·long)
//  1) 편집본을 기본 몸 크기로 늘림 (편집본 = 기본 몸을 그대로 줄인 크기)
//  2) 눈 아래(y 750) ~ 옷깃(y 1016) 띠의 머리 폭 안만 편집본으로 바꿈 (피부색은 기본 몸에 맞춤, 위쪽은 부드럽게 섞음)
//     long 은 몸 전체가 아래로 내려간 그림이라 턱(편집본 y 1082)을 옷깃 바로 위(y 1000)로 세로로 줄여 넣음 — 목·어깨·팔·옷은 기본 몸 그대로
//  3) extract-layer 로 몸 레이어를 만들고, 기본 몸과 달라진 곳만 잘라 public/doll/face_<모양>_{mask,fixed}.png + face_shapes.json(자리)
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1]]] : a), []));
const DIR = args.dir, BASE = args.base || 'docs/art-ref/nana-base-blank-v1-hands.png', OUT = args.out || 'public/doll';
if (!DIR) { console.error('사용법: --dir 편집본폴더 (edit-face-<모양>.png)'); process.exit(1); }
const SHAPES = ['oval', 'vline', 'square', 'long'];
const TOP = 750, COLLAR = 1016, X0 = 330, X1 = 1366, FEATHER = 30;
const LONG = { srcChin: 1082, dstChin: 1000 };

const bi = await sharp(BASE).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = bi.info.width, H = bi.info.height, b = bi.data;
const isSkin = (d, i) => d[i] > 150 && d[i] > d[i + 1] + 15 && d[i + 1] > d[i + 2] && d[i] < 252;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'face-'));
const rawOf = async (p) => sharp(p).ensureAlpha().raw().toBuffer();
const baseMask = await rawOf(path.join(OUT, 'body_mask.png')), baseFixed = await rawOf(path.join(OUT, 'body_fixed.png'));
const meta = {};
for (const sh of SHAPES) {
  const e = await sharp(path.join(DIR, `edit-face-${sh}.png`)).resize(W, H, { fit: 'fill' }).flatten({ background: '#ffffff' }).removeAlpha().raw().toBuffer();
  // 피부색 비 (이마 띠 y 400~700 — 얼굴형과 상관없이 같은 곳)
  const sb = [0, 0, 0, 0], se = [0, 0, 0, 0];
  for (let y = 400; y < 700; y += 2) for (let x = X0; x < X1; x += 2) {
    const i = (y * W + x) * 3;
    if (isSkin(b, i)) { sb[0] += b[i]; sb[1] += b[i + 1]; sb[2] += b[i + 2]; sb[3]++; }
    if (isSkin(e, i)) { se[0] += e[i]; se[1] += e[i + 1]; se[2] += e[i + 2]; se[3]++; }
  }
  const k = [0, 1, 2].map((c) => sb[c] / sb[3] / (se[c] / se[3]));
  const out = Buffer.from(b);
  const last = sh === 'long' ? LONG.dstChin + 12 : COLLAR;
  for (let y = TOP; y < last; y++) {
    const sy = sh === 'long' ? Math.round(TOP + (y - TOP) * (LONG.srcChin + 12 - TOP) / (last - TOP)) : y;
    const t = Math.min(1, (y - TOP) / FEATHER) * Math.min(1, (last - y) / 6);
    for (let x = X0; x < X1; x++) {
      const i = (y * W + x) * 3, j = (sy * W + x) * 3;
      const white = e[j] > 240 && e[j + 1] > 240 && e[j + 2] > 240;
      for (let c = 0; c < 3; c++) out[i + c] = Math.round(b[i + c] * (1 - t) + (white ? e[j + c] : Math.min(255, e[j + c] * k[c])) * t);
    }
  }
  const comp = path.join(tmp, `comp-${sh}.png`);
  await sharp(out, { raw: { width: W, height: H, channels: 3 } }).png().toFile(comp);
  execFileSync(process.execPath, ['server/tools/extract-layer.mjs', '--base', comp, '--name', 'body', '--kind', 'body', '--out', tmp], { stdio: 'ignore' });
  const m = await rawOf(path.join(tmp, 'body_mask.png')), f = await rawOf(path.join(tmp, 'body_fixed.png'));
  // 달라진 곳 상자 (+ 여백)
  let x0 = 1024, x1 = -1, y0 = 1536, y1 = -1;
  for (let p = 0; p < 1024 * 1536; p++) {
    let d = 0;
    for (let c = 0; c < 4; c++) d = Math.max(d, Math.abs(m[p * 4 + c] - baseMask[p * 4 + c]), Math.abs(f[p * 4 + c] - baseFixed[p * 4 + c]));
    if (d > 3) { const x = p % 1024, y = (p / 1024) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  x0 = Math.max(0, x0 - 4); y0 = Math.max(0, y0 - 4); x1 = Math.min(1023, x1 + 4); y1 = Math.min(1535, y1 + 4);
  const rect = { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
  await sharp(path.join(tmp, 'body_mask.png')).extract(rect).png().toFile(path.join(OUT, `face_${sh}_mask.png`));
  await sharp(path.join(tmp, 'body_fixed.png')).extract(rect).png().toFile(path.join(OUT, `face_${sh}_fixed.png`));
  meta[sh] = [x0, y0, rect.width, rect.height];
  console.log(sh, '피부비', k.map((v) => v.toFixed(3)).join('/'), '패치', meta[sh].join(','));
}
fs.writeFileSync(path.join(OUT, 'face_shapes.json'), JSON.stringify({ source: 'docs/plan 23 F-1 (server/tools/face-shape.mjs)', base: BASE, rect: meta }, null, 2));
fs.rmSync(tmp, { recursive: true, force: true });
