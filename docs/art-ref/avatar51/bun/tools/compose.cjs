// 5) 레이어 다시 쌓기 (../doll/layers.json 순서) — 게임과 같은 방법
//   기본 색(색을 안 주거나 base 와 같은 색) → <이름>_orig 그대로
//   다른 색 → mask 톤을 3단계 색(그늘 · 중간 · 밝음)으로 바꾸고, gloss(윤기) → fixed(선) 순서로 얹음
// node compose.cjs [out.png] [색 JSON] [--nude] [--noblush] [--map] [--hide=tee,skirt,feet,inner]
//   예: '{"body":"#8a5533","face":"#8a5533","hair_back":"#e8c070","hair_front":"#e8c070"}'
//   --map : 레이어마다 서로 다른 단색으로 칠한 '레이어 지도'
const path = require('path'), fs = require('fs'); const L = require('./lib.cjs'); const sharp = L.sharp;
const ROOT = path.resolve(__dirname, '..'), DOLL = path.join(ROOT, 'doll'), W = 1024, H = 1536, N = W * H;
const CLOTH = ['tee', 'skirt', 'legwarmer', 'legwarmer_pearl', 'shoes', 'shoes_buckle'];
const HIDE = { tee: ['tee'], skirt: ['skirt'], feet: ['legwarmer', 'legwarmer_pearl', 'shoes', 'shoes_buckle'], inner: CLOTH };
const MAPC = { toenail: '#ff8800', innerwear: '#606090', hair_back: '#7b2d8b', hair_front: '#d93bd0', body: '#f0a060', nails: '#ff0000', face: '#ffd23f', blush: '#ff5a5a', brows: '#00a000', lips: '#e0005a', eyes_white: '#ffffff', eyes_iris: '#0050ff', eyes_line: '#202020', tee: '#00c8c8', skirt: '#9fb4ff', legwarmer: '#40e040', legwarmer_pearl: '#a0ffff', shoes: '#b00020', shoes_buckle: '#888888' };
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// 3단계 색 (톤 t 는 그 레이어의 가운데 톤 = 1 로 맞춘 값 → 넓은 중간 면이 고른 색 그대로 보임)
//   그늘 S: 고른 색의 색상을 붉은 쪽으로 14° (노랑 계열 22°) 돌리고 채도 ↑(밝은 색은 더 많이) · 밝기 ×0.55, 붉은 어둠은 그늘에만 (밝은 색 12%, 어두운 색 25%)
//   그늘→중간은 HSV 로 섞음, 톤 0.85~1.05 는 고른 색 C 그대로, 밝음 H = C 를 흰색 쪽으로 40%, 윤기 = 흰색에 C 25%
const toHsv = ([r, g, b]) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360; return [h, mx ? d / mx : 0, mx]; };
const toRgb = ([h, s, v]) => { const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c; const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]; return [r + m, g + m, b + m]; };
function ramp(C) { const [h, sa, v] = toHsv(C); const sh = h >= 25 && h <= 75 ? 22 : 14, toward = h > 180 ? Math.min(360, h + sh) % 360 : Math.max(0, h - sh);
  const lum = 0.299 * C[0] + 0.587 * C[1] + 0.114 * C[2];
  const S = mix(toRgb([toward, Math.min(1, sa * 1.15 + (lum > 150 ? 0.22 : 0.05)), v * 0.55]), [110, 30, 55], lum > 150 ? 0.12 : 0.25), D = S.map((x) => x * 0.6), Hh = mix(C, [255, 255, 255], 0.4), G = mix([255, 255, 255], C, 0.25);
  const hS = toHsv(S), hC = toHsv(C);
  // 그늘 → 중간은 HSV 로 섞음 (RGB 로 섞으면 채도가 빠져 금발이 올리브빛으로 탁해짐). 0.85 부터는 고른 색 그대로
  const hm = (u) => { let dh = hC[0] - hS[0]; if (dh > 180) dh -= 360; if (dh < -180) dh += 360; return toRgb([(hS[0] + dh * u + 360) % 360, Math.max(hS[1], hC[1]) * (1 - u) + hC[1] * u, hS[2] + (hC[2] - hS[2]) * u]); };
  return { G, D, at: (t) => t <= 0.5 ? mix(D, S, Math.max(0, t) / 0.5) : t <= 0.85 ? hm((t - 0.5) / 0.35) : t <= 1.05 ? C : mix(C, Hh, Math.min(1, (t - 1.05) / 0.35)) }; }
async function read(f) { return fs.existsSync(f) ? sharp(f).ensureAlpha().raw().toBuffer() : null; }
async function compose(outFile, colors = {}, { nude = false, noblush = false, map = false, hide = [] } = {}) {
  const meta = JSON.parse(fs.readFileSync(path.join(DOLL, 'layers.json'), 'utf8'));
  const acc = new Float32Array(N * 4);
  const over = (src, rgbOf, am = 1) => { for (let j = 0; j < N; j++) { const a = src[j * 4 + 3] / 255 * am; if (!a) continue; const [r, g, b] = rgbOf(j); const ia = 1 - a; acc[j * 4] = r * a + acc[j * 4] * ia; acc[j * 4 + 1] = g * a + acc[j * 4 + 1] * ia; acc[j * 4 + 2] = b * a + acc[j * 4 + 2] * ia; acc[j * 4 + 3] = a + acc[j * 4 + 3] * ia; } };
  const off = new Set(hide.flatMap((h) => HIDE[h] || [h]));
  for (const name of meta.order) { if ((nude && CLOTH.includes(name)) || off.has(name)) continue; if (noblush && name === 'blush') continue; const info = meta.layers.find((l) => l.name === name) || {};
    const P = (k) => path.join(DOLL, `${name}_${k}.png`);
    if (map) { const o = await read(P('orig')); if (o) { const c = hex(MAPC[name] || '#ff00ff'); over(o, () => c); } continue; }
    const want = colors[name] && info.base && colors[name].toLowerCase() !== info.base.toLowerCase();
    if (!want) { const o = await read(P('orig')); if (o) over(o, (j) => [o[j * 4], o[j * 4 + 1], o[j * 4 + 2]]); continue; }
    const R = ramp(hex(colors[name]));
    const m = await read(P('mask')); if (m) { const v = []; for (let j = 0; j < N; j++) if (m[j * 4 + 3] > 200) v.push(m[j * 4]); v.sort((x, y) => x - y); const tm = Math.max(0.3, (v[v.length >> 1] || 200) / 200); over(m, (j) => R.at(m[j * 4] / 200 / tm)); }
    const g = await read(P('gloss')); if (g) over(g, () => R.G);
    const f = await read(P('fixed')); const LT = name.startsWith('hair') ? 0.6 : 0; if (f) over(f, (j) => [0, 1, 2].map((c) => f[j * 4 + c] * (1 - LT) + R.D[c] * LT)); }
  // 머리 선(fixed)은 다른 색일 때 깊은 그늘 색 D 쪽으로 60% → 금발에 자두색 선이 섞여 탁해지지 않게
  const o = Buffer.alloc(N * 4); for (let j = 0; j < N; j++) { const a = acc[j * 4 + 3]; o[j * 4 + 3] = Math.round(a * 255); if (a > 0) for (let c = 0; c < 3; c++) o[j * 4 + c] = Math.max(0, Math.min(255, Math.round(acc[j * 4 + c] / a))); }
  await L.save(outFile, o, W, H); return o;
}
module.exports = { compose, ramp, MAPC };
if (require.main === module) (async () => {
  const args = process.argv.slice(2), pos = args.filter((a) => !a.startsWith('--'));
  const hz = args.find((a) => a.startsWith('--hide=')); const opt = { hide: hz ? hz.slice(7).split(',') : [], nude: args.includes('--nude'), noblush: args.includes('--noblush'), map: args.includes('--map') };
  const out = pos[0] || path.join(ROOT, 'work/compose.png'), colors = pos[1] ? JSON.parse(pos[1]) : {};
  const o = await compose(out, colors, opt);
  if (!opt.nude && !opt.map && !opt.noblush && !opt.hide.length && !pos[1]) { const p = await sharp(path.join(ROOT, 'work/clean.png')).ensureAlpha().raw().toBuffer(); let e = 0, n = 0, big = 0;
    for (let j = 0; j < N; j++) { if (p[j * 4 + 3] < 128 && o[j * 4 + 3] < 128) continue; n++; let d = 0; for (let c = 0; c < 3; c++) d += Math.abs(p[j * 4 + c] * p[j * 4 + 3] / 255 - o[j * 4 + c] * o[j * 4 + 3] / 255); d /= 3; e += d; if (d > 24) big++; }
    console.log('원본과 기본 색 다시 쌓은 것 차이', { meanAbs: +(e / n).toFixed(2), over24: +(100 * big / n).toFixed(3) + '%' }); }
})();
