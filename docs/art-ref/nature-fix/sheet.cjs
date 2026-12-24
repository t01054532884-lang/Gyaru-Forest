// 전후 비교 시트.  실행(저장소 루트): node docs/art-ref/nature-fix/sheet.cjs [고친 그림 폴더] [저장.png]
const path = require('path'), { execFileSync } = require('child_process');
const { ROOT, sharp, NAMES } = require('./lib.cjs'), { BASE } = require('./fix.cjs');
const DIR = path.resolve(process.argv[2] || path.join(ROOT, 'public/nature')), OUT = process.argv[3] || path.join(__dirname, 'before-after-3x.png');
const BG = [['밝은 배경', '#f7f1ea'], ['어두운 배경', '#2a2440'], ['풀색', '#7fb35a']], S = 3, G = 24, H = 60;
(async () => {
  const comp = []; let y = 0, W = 0;
  for (const n of NAMES) {
    const b = execFileSync('git', ['-C', ROOT, 'cat-file', 'blob', `${BASE}:public/nature/${n}.webp`], { maxBuffer: 1e8 });
    const { width: w, height: h } = await sharp(b).metadata();
    for (const [i, src] of [b, path.join(DIR, n + '.webp')].entries()) for (const [k, [t, c]] of BG.entries()) {
      const left = G + (k * 2 + i) * (w * S + G);
      comp.push({ input: Buffer.from(`<svg width="${w * S}" height="${H}"><text x="0" y="42" font-family="Malgun Gothic" font-size="34" font-weight="bold" fill="${i ? '#c2185b' : '#333'}">${n} · ${t} · ${i ? '고친 뒤' : '고치기 전'}</text></svg>`), left, top: y });
      const big = await sharp(src).resize(w * S, h * S, { kernel: 'nearest' }).png().toBuffer();
      comp.push({ input: await sharp(big).flatten({ background: c }).png().toBuffer(), left, top: y + H });
      W = Math.max(W, left + w * S + G);
    }
    y += H + h * S + G;
  }
  await sharp({ create: { width: W, height: y, channels: 3, background: '#fff' } }).composite(comp).png({ palette: true, quality: 95 }).toFile(OUT);
  console.log(OUT, W, y);
})().catch((e) => { console.error(e.message); process.exit(1); });
