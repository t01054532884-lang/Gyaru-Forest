// 🏙️ 시부야 마을 그림 9종 (13번 S-1~7, 12/13) → public/shibuya/<id>.webp (투명 둘레 잘라내고 줄임) + 빈 판 자리(panels.json)
// 실행 (저장소 맨 위에서): NODE_PATH=server/node_modules node server/tools/shibuya-art.mjs <s-shibuya 폴더>
//  빈 판 자리 = 그림 안 '어두운 큰 덩어리'(전광판·네온 화면) / 이정표는 판 색(분홍·민트·크림)별 덩어리 — 0~1 비율 [x0,y0,x1,y1]
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const SRC = process.argv[2];
const OUT = 'public/shibuya';
const SIZE = { 'gal-tower': 900, 'billboard-frame': 720, 'dog-statue': 512, 'purikura-booth': 600, 'neon-sign-pink': 480, 'neon-sign-mint': 480, 'neon-sign-purple': 480, 'magazine-stand': 560, 'signpost-map': 560 };
const panels = {};
for (const [id, max] of Object.entries(SIZE)) {
  const f = path.join(SRC, `village-${id}.png`);
  const trimmed = await sharp(f).ensureAlpha().trim({ threshold: 1 }).toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = trimmed.info;
  const k = Math.min(1, max / Math.max(w, h));
  const W = Math.round(w * k), H = Math.round(h * k);
  const img = sharp(trimmed.data).resize(W, H, { kernel: 'lanczos3' });
  await img.clone().webp({ quality: 86, alphaQuality: 90 }).toFile(path.join(OUT, `${id}.webp`));
  const { data } = await img.clone().raw().toBuffer({ resolveWithObject: true });
  const find = (test) => {
    // test 를 만족하는 가장 큰 덩어리(4방향) 들의 bbox — 큰 순서
    const N = W * H, seen = new Uint8Array(N), out = [];
    for (let p = 0; p < N; p++) {
      if (seen[p] || !test(p)) continue;
      let n = 0, x0 = W, x1 = 0, y0 = H, y1 = 0; const st = [p]; seen[p] = 1;
      while (st.length) { const q = st.pop(), x = q % W, y = (q / W) | 0; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (const nb of [q - 1, q + 1, q - W, q + W]) if (nb >= 0 && nb < N && !seen[nb] && Math.abs((nb % W) - x) <= 1 && test(nb)) { seen[nb] = 1; st.push(nb); } }
      out.push({ n, b: [x0 / W, y0 / H, (x1 + 1) / W, (y1 + 1) / H].map((v) => +v.toFixed(3)) });
    }
    return out.sort((a, b) => b.n - a.n);
  };
  const px = (p) => [data[p * 4], data[p * 4 + 1], data[p * 4 + 2], data[p * 4 + 3]];
  const lum = (p) => { const [r, g, b] = px(p); return 0.3 * r + 0.59 * g + 0.11 * b; };
  if (/neon|billboard/.test(id)) panels[id] = find((p) => px(p)[3] > 200 && lum(p) < 70)[0]?.b;
  if (id === 'signpost-map') {
    const pink = find((p) => { const [r, g, b, a] = px(p); return a > 200 && r > 200 && r - g > 45 && b > 120; });
    const mint = find((p) => { const [r, g, b, a] = px(p); return a > 200 && g > 170 && g - r > 15; });
    const cream = find((p) => { const [r, g, b, a] = px(p); return a > 200 && r > 225 && g > 200 && b < 205 && r - b > 25 && r - g < 30; });
    panels[id] = [pink[0]?.b, mint[0]?.b, cream[0]?.b];
  }
  console.log(id, W, H, panels[id] ? JSON.stringify(panels[id]) : '');
}
fs.writeFileSync(path.join(OUT, 'panels.json'), JSON.stringify(panels, null, 1));
