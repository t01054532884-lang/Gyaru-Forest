// 기본 몸과 편집본의 차이로 부품 레이어를 뽑고, 서로 바꿔 겹쳐 본다.
import fs from 'fs';
import { PNG } from 'pngjs';
const A = process.argv[2]; // art-ref 폴더
const OUT = process.argv[3];
const load = (f) => PNG.sync.read(fs.readFileSync(`${A}/${f}`));
const base = load('nana-base-body-v2.png');
const W = base.width, H = base.height;
const save = (png, f) => fs.writeFileSync(`${OUT}/${f}`, PNG.sync.write(png));

function extract(editFile, thr = 38) {
  const e = load(editFile);
  const m = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const p = i * 4;
    const d = Math.abs(e.data[p] - base.data[p]) + Math.abs(e.data[p + 1] - base.data[p + 1]) + Math.abs(e.data[p + 2] - base.data[p + 2]);
    if (d > thr) m[i] = 1;
  }
  // 작은 점 지우기(열기) + 가장자리 2px 넓히기(선 포함)
  const er = new Uint8Array(W * H);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x; let k = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) k += m[i + dy * W + dx];
    er[i] = k >= 6 ? 1 : 0;
  }
  const dl = new Uint8Array(W * H);
  const R = 3;
  for (let y = R; y < H - R; y++) for (let x = R; x < W - R; x++) {
    if (!er[y * W + x]) continue;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) dl[(y + dy) * W + x + dx] = 1;
  }
  const out = new PNG({ width: W, height: H });
  for (let i = 0; i < W * H; i++) {
    const p = i * 4;
    if (!dl[i]) continue;
    // 흰 배경은 투명
    const white = e.data[p] > 245 && e.data[p + 1] > 245 && e.data[p + 2] > 245;
    out.data[p] = e.data[p]; out.data[p + 1] = e.data[p + 1]; out.data[p + 2] = e.data[p + 2]; out.data[p + 3] = white ? 0 : 255;
  }
  return out;
}
function over(dst, src) {
  for (let i = 0; i < W * H * 4; i += 4) {
    const a = src.data[i + 3] / 255; if (!a) continue;
    for (let c = 0; c < 3; c++) dst.data[i + c] = Math.round(src.data[i + c] * a + dst.data[i + c] * (1 - a));
    dst.data[i + 3] = 255;
  }
}
const clone = (p) => { const n = new PNG({ width: W, height: H }); p.data.copy(n.data); return n; };

const layers = {
  twin: extract('v2-hair-twin.png'), long: extract('v2-hair-long.png'), bob: extract('v2-hair-bob.png'), nana: extract('v2-outfit-nana.png'),
};
for (const [k, v] of Object.entries(layers)) save(v, `layer-${k}.png`);
// 조합: 옷 없음/나나 옷 × 머리 3
const combos = [['nana', 'twin'], ['nana', 'long'], ['nana', 'bob'], [null, 'twin'], [null, 'bob']];
// 한 장에 가로로 이어 붙이기 (반 크기)
const S = 2, cw = W / S | 0, ch = H / S | 0;
const sheet = new PNG({ width: cw * combos.length, height: ch });
sheet.data.fill(255);
combos.forEach(([o, h], n) => {
  const c = clone(base);
  if (o) over(c, layers[o]);
  over(c, layers[h]);
  save(c, `combo-${o || 'base'}-${h}.png`);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const s = ((y * S) * W + x * S) * 4, d = (y * sheet.width + n * cw + x) * 4;
    for (let c2 = 0; c2 < 4; c2++) sheet.data[d + c2] = c.data[s + c2];
  }
});
save(sheet, 'combo-sheet.png');
console.log('done', W, H);
