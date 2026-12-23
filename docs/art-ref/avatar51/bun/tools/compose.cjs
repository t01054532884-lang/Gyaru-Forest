// 5) 레이어 다시 쌓기 (../doll/layers.json 순서) — 게임과 같은 방법: mask(회색) × 색 → 위에 fixed
// node compose.cjs [out.png] [색 JSON]  예: '{"body":"#8a5533","face":"#8a5533","hair_back":"#e8c070","hair_front":"#e8c070"}'
// 옵션 --nude : 옷 레이어 빼고 (맨몸)
const path = require('path'), fs = require('fs'); const L = require('./lib.cjs'); const sharp = L.sharp;
const ROOT = path.resolve(__dirname, '..'), DOLL = path.join(ROOT, 'doll'), W = 1024, H = 1536, N = W * H;
const args = process.argv.slice(2), nude = args.includes('--nude'), pos = args.filter((a) => !a.startsWith('--'));
const out = pos[0] || path.join(ROOT, 'work/compose.png'), colors = pos[1] ? JSON.parse(pos[1]) : {};
const CLOTH = ['tee', 'skirt', 'legwarmer', 'shoes', 'shoes_buckle'];
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
async function read(f) { return fs.existsSync(f) ? sharp(f).ensureAlpha().raw().toBuffer() : null; }
async function compose(outFile, colors, nude) {
  const meta = JSON.parse(fs.readFileSync(path.join(DOLL, 'layers.json'), 'utf8'));
  const acc = new Float32Array(N * 4);
  const over = (src, rgbOf) => { for (let j = 0; j < N; j++) { const a = src[j * 4 + 3] / 255; if (!a) continue; const [r, g, b] = rgbOf(j); const ia = 1 - a; acc[j * 4] = r * a + acc[j * 4] * ia; acc[j * 4 + 1] = g * a + acc[j * 4 + 1] * ia; acc[j * 4 + 2] = b * a + acc[j * 4 + 2] * ia; acc[j * 4 + 3] = a + acc[j * 4 + 3] * ia; } };
  for (const name of meta.order) { if (nude && CLOTH.includes(name)) continue; const info = meta.layers.find((l) => l.name === name);
    const m = await read(path.join(DOLL, name + '_mask.png')); if (m) { const c = hex(colors[name] || info.base); over(m, (j) => c.map((v) => v * m[j * 4] / 255)); }
    const f = await read(path.join(DOLL, name + '_fixed.png')); if (f) over(f, (j) => [f[j * 4], f[j * 4 + 1], f[j * 4 + 2]]); }
  const o = Buffer.alloc(N * 4); for (let j = 0; j < N; j++) { const a = acc[j * 4 + 3]; o[j * 4 + 3] = Math.round(a * 255); if (a > 0) for (let c = 0; c < 3; c++) o[j * 4 + c] = Math.max(0, Math.min(255, Math.round(acc[j * 4 + c] / a))); }
  await L.save(outFile, o, W, H); return o;
}
module.exports = { compose };
if (require.main === module) (async () => {
  const o = await compose(out, colors, nude);
  if (!nude && !pos[1]) { const p = await sharp(path.join(ROOT, 'work/clean.png')).ensureAlpha().raw().toBuffer(); let e = 0, n = 0, big = 0;
    for (let j = 0; j < N; j++) { if (p[j * 4 + 3] < 128 && o[j * 4 + 3] < 128) continue; n++; let d = 0; for (let c = 0; c < 3; c++) d += Math.abs(p[j * 4 + c] * p[j * 4 + 3] / 255 - o[j * 4 + c] * o[j * 4 + 3] / 255); d /= 3; e += d; if (d > 24) big++; }
    console.log('원본 따기와 다시 쌓은 것 차이', { meanAbs: +(e / n).toFixed(2), over24: +(100 * big / n).toFixed(2) + '%' }); }
})();
