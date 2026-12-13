// 🌳 14번 ⑥ 자연물 세트 (GPT 12/14, garu-app/docs/art-ref/share-6b1ebb0a) → public/nature/*.webp
//   NODE_PATH=server/node_modules node server/tools/nature-art.mjs <시트 폴더>
// 시트 2장 = 2×2 칸: [일반, 겨울] × [위, 아래]. 칸마다 → 떨어진 티끌·빨간 테두리 번짐 지우기 → 투명 여백 자르기 → 긴 변 LONG
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const SRC = process.argv[2];
const SHEETS = [
  ['file_000000007a808211811dd349774918f7.png', [['tree-round', 'tree-round-snow'], ['tree-pine', 'tree-pine-snow']]],
  ['file_0000000013388206affa0078fba0c6e5.png', [['flowers', 'flowers-snow'], ['rock', 'rock-snow']]],
];
const LONG = 512;
const OUT = 'public/nature';
fs.mkdirSync(OUT, { recursive: true });

async function clean(buf, W, H) {
  // 1) 빨간 번짐(GPT 투명 처리 때 생기는 테두리 티) — 진한 빨강·반투명이면 지움
  for (let p = 0; p < W * H; p++) {
    const j = p * 4, r = buf[j], g = buf[j + 1], b = buf[j + 2], a = buf[j + 3];
    if (a && r > 140 && g < 110 && b < 110 && r - g > 70) buf[j + 3] = 0;
  }
  // 2) 이어진 덩어리만 남기기 (가장 큰 것의 3% 넘는 덩어리)
  const lab = new Int32Array(W * H).fill(-1), sizes = [];
  const st = new Int32Array(W * H);
  for (let p = 0; p < W * H; p++) {
    if (lab[p] >= 0 || buf[p * 4 + 3] < 60) continue;
    const id = sizes.length;
    let n = 0, top = 0;
    st[top++] = p;
    lab[p] = id;
    while (top) {
      const q = st[--top];
      n++;
      const x = q % W, y = (q / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const nq = ny * W + nx;
        if (lab[nq] < 0 && buf[nq * 4 + 3] >= 60) { lab[nq] = id; st[top++] = nq; }
      }
    }
    sizes.push(n);
  }
  const big = Math.max(...sizes);
  const keep = sizes.map((n) => n > big * 0.03);
  // 덩어리 밖 반투명 가장자리는 가까운(2px) 덩어리가 있을 때만 남김
  for (let p = 0; p < W * H; p++) {
    const a = buf[p * 4 + 3];
    if (!a) continue;
    if (lab[p] >= 0) { if (!keep[lab[p]]) buf[p * 4 + 3] = 0; continue; }
    const x = p % W, y = (p / W) | 0;
    let near = false;
    for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const l = lab[ny * W + nx];
      if (l >= 0 && keep[l]) { near = true; break; }
    }
    if (!near) buf[p * 4 + 3] = 0;
  }
  return buf;
}

for (const [file, grid] of SHEETS) {
  const img = sharp(path.join(SRC, file)).ensureAlpha();
  const { width: SW, height: SH } = await img.metadata();
  for (let row = 0; row < 2; row++) for (let col = 0; col < 2; col++) {
    const name = grid[row][col];
    const left = Math.round((col * SW) / 2), top = Math.round((row * SH) / 2);
    const w = Math.round(SW / 2), h = Math.round(SH / 2);
    const { data, info } = await sharp(path.join(SRC, file)).ensureAlpha().extract({ left, top, width: Math.min(w, SW - left), height: Math.min(h, SH - top) }).raw().toBuffer({ resolveWithObject: true });
    await clean(data, info.width, info.height);
    const t = await sharp(data, { raw: info }).png().toBuffer();
    const tr = await sharp(t).trim({ threshold: 1 }).toBuffer({ resolveWithObject: true });
    const k = Math.min(1, LONG / Math.max(tr.info.width, tr.info.height));
    const ow = Math.round(tr.info.width * k), oh = Math.round(tr.info.height * k);
    await sharp(tr.data).resize(ow, oh, { kernel: 'lanczos3' }).webp({ quality: 90, alphaQuality: 95 }).toFile(`${OUT}/${name}.webp`);
    console.log(name, ow, oh);
  }
}
