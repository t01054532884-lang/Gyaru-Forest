// 5) 레이어 다시 쌓기 (../doll/layers.json 순서) — 게임과 같은 방법
//   기본 색(색을 안 주거나 base 와 같은 색) → <이름>_orig 그대로
//   다른 색 → mask 톤을 3단계 색(그늘 · 중간 · 밝음)으로 바꾸고, gloss(윤기) → fixed(선) 순서로 얹음
// node compose.cjs [out.png] [색 JSON] [--nude] [--noblush] [--map]
//   예: '{"body":"#8a5533","face":"#8a5533","hair_back":"#e8c070","hair_front":"#e8c070"}'
//   --map : 레이어마다 서로 다른 단색으로 칠한 '레이어 지도'
const path = require('path'), fs = require('fs'); const L = require('./lib.cjs'); const sharp = L.sharp;
const ROOT = path.resolve(__dirname, '..'), DOLL = path.join(ROOT, 'doll'), W = 1024, H = 1536, N = W * H;
const CLOTH = ['tee', 'skirt', 'legwarmer', 'legwarmer_pearl', 'shoes', 'shoes_buckle'];
const MAPC = { hair_back: '#7b2d8b', hair_front: '#d93bd0', body: '#f0a060', nails: '#ff0000', face: '#ffd23f', blush: '#ff5a5a', brows: '#00a000', lips: '#e0005a', eyes_white: '#ffffff', eyes_iris: '#0050ff', eyes_line: '#202020', tee: '#00c8c8', skirt: '#9fb4ff', legwarmer: '#40e040', legwarmer_pearl: '#a0ffff', shoes: '#b00020', shoes_buckle: '#888888' };
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// 3단계 색: t = 톤(회색/200). 그늘은 고른 색에 붉은 어둠을 섞음 (회색 그늘 금지)
function ramp(C) { const S = mix(C.map((v) => v * 0.45), [110, 30, 55], 0.3), Hh = mix(C, [255, 255, 255], 0.45), G = mix([255, 255, 255], C, 0.25);
  return { G, at: (t) => t <= 0.35 ? S.map((v) => v * (0.55 + 0.45 * t / 0.35)) : t <= 1 ? mix(S, C, (t - 0.35) / 0.65) : mix(C, Hh, Math.min(1, (t - 1) / 0.27)) }; }
async function read(f) { return fs.existsSync(f) ? sharp(f).ensureAlpha().raw().toBuffer() : null; }
async function compose(outFile, colors = {}, { nude = false, noblush = false, map = false } = {}) {
  const meta = JSON.parse(fs.readFileSync(path.join(DOLL, 'layers.json'), 'utf8'));
  const acc = new Float32Array(N * 4);
  const over = (src, rgbOf, am = 1) => { for (let j = 0; j < N; j++) { const a = src[j * 4 + 3] / 255 * am; if (!a) continue; const [r, g, b] = rgbOf(j); const ia = 1 - a; acc[j * 4] = r * a + acc[j * 4] * ia; acc[j * 4 + 1] = g * a + acc[j * 4 + 1] * ia; acc[j * 4 + 2] = b * a + acc[j * 4 + 2] * ia; acc[j * 4 + 3] = a + acc[j * 4 + 3] * ia; } };
  for (const name of meta.order) { if (nude && CLOTH.includes(name)) continue; if (noblush && name === 'blush') continue; const info = meta.layers.find((l) => l.name === name) || {};
    const P = (k) => path.join(DOLL, `${name}_${k}.png`);
    if (map) { const o = await read(P('orig')); if (o) { const c = hex(MAPC[name] || '#ff00ff'); over(o, () => c); } continue; }
    const want = colors[name] && info.base && colors[name].toLowerCase() !== info.base.toLowerCase();
    if (!want) { const o = await read(P('orig')); if (o) over(o, (j) => [o[j * 4], o[j * 4 + 1], o[j * 4 + 2]]); continue; }
    const R = ramp(hex(colors[name]));
    const m = await read(P('mask')); if (m) over(m, (j) => R.at(m[j * 4] / 200));
    const g = await read(P('gloss')); if (g) over(g, () => R.G);
    const f = await read(P('fixed')); if (f) over(f, (j) => [f[j * 4], f[j * 4 + 1], f[j * 4 + 2]]); }
  const o = Buffer.alloc(N * 4); for (let j = 0; j < N; j++) { const a = acc[j * 4 + 3]; o[j * 4 + 3] = Math.round(a * 255); if (a > 0) for (let c = 0; c < 3; c++) o[j * 4 + c] = Math.max(0, Math.min(255, Math.round(acc[j * 4 + c] / a))); }
  await L.save(outFile, o, W, H); return o;
}
module.exports = { compose, ramp, MAPC };
if (require.main === module) (async () => {
  const args = process.argv.slice(2), pos = args.filter((a) => !a.startsWith('--'));
  const opt = { nude: args.includes('--nude'), noblush: args.includes('--noblush'), map: args.includes('--map') };
  const out = pos[0] || path.join(ROOT, 'work/compose.png'), colors = pos[1] ? JSON.parse(pos[1]) : {};
  const o = await compose(out, colors, opt);
  if (!opt.nude && !opt.map && !opt.noblush && !pos[1]) { const p = await sharp(path.join(ROOT, 'work/clean.png')).ensureAlpha().raw().toBuffer(); let e = 0, n = 0, big = 0;
    for (let j = 0; j < N; j++) { if (p[j * 4 + 3] < 128 && o[j * 4 + 3] < 128) continue; n++; let d = 0; for (let c = 0; c < 3; c++) d += Math.abs(p[j * 4 + c] * p[j * 4 + 3] / 255 - o[j * 4 + c] * o[j * 4 + 3] / 255); d /= 3; e += d; if (d > 24) big++; }
    console.log('원본과 기본 색 다시 쌓은 것 차이', { meanAbs: +(e / n).toFixed(2), over24: +(100 * big / n).toFixed(3) + '%' }); }
})();
