// 🎨 한 옷 그림의 mask(색칠 장)를 둘로 나눔 — 예: 나나 레그워머(크림) + 통굽 부츠(갈색)
// 선(fixed)으로 갈라진 mask 덩어리마다 무게중심 y(템플릿 좌표)를 재서, --below 보다 아래인 덩어리를 <이름>_mask2.png 로 옮김
//   node server/tools/split-mask.mjs --name shoes-nana-legwarmer            (덩어리 목록만 보기)
//   node server/tools/split-mask.mjs --name shoes-nana-legwarmer --below 1372
import sharp from 'sharp';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1]]] : a), []));
const file = `public/doll/${args.name}_mask.png`;
const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
const lab = new Int32Array(W * H).fill(-1);
const comps = [];
for (let p = 0; p < W * H; p++) {
  if (lab[p] >= 0 || data[p * 4 + 3] < 8) continue;
  const id = comps.length, st = [p];
  let n = 0, sy = 0;
  lab[p] = id;
  while (st.length) {
    const q = st.pop(), x = q % W, y = (q / W) | 0;
    n++;
    sy += y;
    for (const r of [x > 0 ? q - 1 : -1, x < W - 1 ? q + 1 : -1, y > 0 ? q - W : -1, y < H - 1 ? q + W : -1]) {
      if (r >= 0 && lab[r] < 0 && data[r * 4 + 3] >= 8) {
        lab[r] = id;
        st.push(r);
      }
    }
  }
  comps.push({ id, n, cy: sy / n });
}
const big = comps.filter((c) => c.n > 30).sort((a, b) => a.cy - b.cy);
console.log(big.map((c) => `#${c.id} y=${c.cy.toFixed(0)} n=${c.n}`).join('\n'));
if (args.below) {
  const Y = +args.below;
  const a = Buffer.alloc(W * H * 4), b = Buffer.alloc(W * H * 4);
  for (let p = 0; p < W * H; p++) {
    if (lab[p] < 0) continue;
    const dst = comps[lab[p]].cy > Y ? b : a;
    data.copy(dst, p * 4, p * 4, p * 4 + 4);
  }
  const raw = { raw: { width: W, height: H, channels: 4 } };
  await sharp(a, raw).png({ compressionLevel: 9 }).toFile(file + '.tmp');
  await sharp(b, raw).png({ compressionLevel: 9 }).toFile(`public/doll/${args.name}_mask2.png`);
  (await import('node:fs')).renameSync(file + '.tmp', file);
  console.log(`→ ${args.name}_mask.png (위) + ${args.name}_mask2.png (y>${Y})`);
}
