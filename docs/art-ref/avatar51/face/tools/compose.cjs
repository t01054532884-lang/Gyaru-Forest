// 얼굴 부품 바꿔 쌓기 — bun/doll(몸 · 옷 · 머리) + face/doll(얼굴 부품)
// compose(out, { eye, lip, nose, shape, bangs, colors, hide })
//   eye: puppy(기본, 01-a) · cats · dolly · bigglam · sleepy · foxy
//   lip: default(01-a) · glossy · heart · cherry · sexy · lovely      nose: default(01-a) · button · upturn · highbridge · dot
//   shape: puppy(01-a) · baby · heart · square · slim                  bangs: false → 앞머리(hair_front) · bangs_edge · 01-a 눈썹 점 뺌
//   expr: default(01-a) · wink · laugh · panic · heart — 켜면 눈 · 눈썹 · 입 대신 그 표정
//   colors: { eyes_iris, lips, hair, skin, nails, ... } 바꿀 색, hide: 뺄 레이어 이름
// node compose.cjs out.png '{"eye":"cats","lip":"cherry","bangs":false,"colors":{"eyes_iris":"#3a8ad8"}}'
const path = require('path'), fs = require('fs'); const { L, sharp, FACE, BUN, W, H, N } = require('./flib.cjs');
const { ramp } = require('../../bun/tools/compose.cjs');
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const cache = {}; async function rd(f) { if (!(f in cache)) cache[f] = fs.existsSync(f) ? await sharp(f).ensureAlpha().raw().toBuffer() : null; return cache[f]; }
function order(o) { const eye = o.eye || 'puppy', lip = o.lip || 'default', nose = o.nose || 'default', shape = o.shape || 'puppy', bangs = o.bangs !== false;
  const F = (n) => ['face', n], B = (n) => ['bun', n];
  const ey = eye === 'puppy' && !bangs ? 'puppy09' : eye; // 앞머리 끔 + 퍼피 → 09 퍼피 눈 (01-a 눈은 위 속눈썹이 앞머리에 잘려 있음)
  const ex = o.expr && o.expr !== 'default' ? o.expr : null; // 표정(윙크 · 웃음 · 당황 · 심쿵): 켜면 눈매 · 눈썹 · 입술 대신 expr_<이름>
  const E = [...(ey === 'puppy' ? [F('eye_puppy_around')] : []), ...['lid', 'white', 'iris', 'liner', 'lash'].map((k) => F(`eye_${ey}_${k}`))];
  return [F('face_base'), B('hair_back'), B('body'), B('toenail'), B('innerwear'), B('nails'),
    shape === 'puppy' ? F('face_fill') : F(`face_${shape}`), ...(ey !== 'puppy' || ex ? [F('face_soft')] : []), shape === 'puppy' ? B('blush') : F(`face_${shape}_blush`), ...(ex ? [] : [F('brows_full'), ...(bangs ? [B('brows')] : [])]),
    nose === 'default' ? F('nose_default') : F(`nose_${nose}`), ...(ex ? [] : [...(lip === 'default' ? [F('lip_default_around'), B('lips')] : [F(`lip_${lip}`)]), ...E]),
    B('shoes'), B('shoes_buckle'), B('legwarmer'), B('legwarmer_pearl'), B('skirt'), B('tee'), ...(bangs ? [F('bangs_edge'), ey === 'puppy' && !ex ? F('bangs_eye') : F('bangs_eye_clean'), ...(ex ? [F(`expr_${ex}`)] : []), B('hair_front')] : [...(ex ? [F(`expr_${ex}`)] : []), F('hair_side')])]; }
// 색 이름 → 레이어: skin = body · face_* , hair = hair_back · hair_front, lips = lips · lip_*, eyes_iris = eye_*_iris
const colorFor = (name, c) => { if (c[name]) return c[name]; if (c.skin && (name === 'body' || name.startsWith('face_'))) return c.skin; if (c.hair && name.startsWith('hair_')) return c.hair; if (c.lips && (name === 'lips' || name.startsWith('lip_'))) return c.lips; if (c.eyes_iris && /^eye_.*_iris$|^eyes_iris$/.test(name)) return c.eyes_iris; if (c.nails && name === 'nails') return c.nails; return null; };
async function compose(outFile, o = {}) { const colors = o.colors || {}, hide = new Set(o.hide || []);
  const meta = { bun: JSON.parse(fs.readFileSync(path.join(BUN, 'doll/layers.json'), 'utf8')), face: fs.existsSync(path.join(FACE, 'doll/layers.json')) ? JSON.parse(fs.readFileSync(path.join(FACE, 'doll/layers.json'), 'utf8')) : { layers: [] } };
  const acc = new Float32Array(N * 4);
  const over = (src, rgb, am = 1) => { for (let j = 0; j < N; j++) { const a = src[j * 4 + 3] / 255 * am; if (!a) continue; const [r, g, b] = rgb(j); const ia = 1 - a; acc[j * 4] = r * a + acc[j * 4] * ia; acc[j * 4 + 1] = g * a + acc[j * 4 + 1] * ia; acc[j * 4 + 2] = b * a + acc[j * 4 + 2] * ia; acc[j * 4 + 3] = a + acc[j * 4 + 3] * ia; } };
  for (const [pk, name] of order(o)) { if (hide.has(name)) continue; const dir = path.join(pk === 'bun' ? BUN : FACE, 'doll'); const info = meta[pk].layers.find((l) => l.name === name) || {}; const P = (k) => path.join(dir, `${name}_${k}.png`);
    const want = colorFor(name, colors); const re = want && info.base && want.toLowerCase() !== info.base.toLowerCase();
    if (!re) { const s = await rd(P('orig')); if (s) over(s, (j) => [s[j * 4], s[j * 4 + 1], s[j * 4 + 2]]); continue; }
    const R = ramp(hex(want)); const m = await rd(P('mask'));
    if (m) { const v = []; for (let j = 0; j < N; j++) if (m[j * 4 + 3] > 200) v.push(m[j * 4]); v.sort((x, y) => x - y); const tm = Math.max(0.3, (v[v.length >> 1] || 200) / 200); over(m, (j) => R.at(m[j * 4] / 200 / tm)); }
    const g = await rd(P('gloss')); if (g) over(g, () => R.G); const f = await rd(P('fixed')); if (f) over(f, (j) => [f[j * 4], f[j * 4 + 1], f[j * 4 + 2]]); }
  const out = Buffer.alloc(N * 4); for (let j = 0; j < N; j++) { const a = acc[j * 4 + 3]; out[j * 4 + 3] = Math.round(a * 255); if (a > 0) for (let c = 0; c < 3; c++) out[j * 4 + c] = Math.max(0, Math.min(255, Math.round(acc[j * 4 + c] / a))); }
  if (outFile) await L.save(outFile, out, W, H); return out; }
module.exports = { compose, order };
if (require.main === module) (async () => { const out = process.argv[2] || path.join(FACE, 'work/compose.png'), o = process.argv[3] ? JSON.parse(process.argv[3]) : {}; const r = await compose(out, o);
  if (!process.argv[3]) { const p = await sharp(path.join(BUN, 'work/clean.png')).ensureAlpha().raw().toBuffer(); let e = 0, n = 0, big = 0; for (let j = 0; j < N; j++) { if (p[j * 4 + 3] < 128 && r[j * 4 + 3] < 128) continue; n++; let d = 0; for (let c = 0; c < 3; c++) d += Math.abs(p[j * 4 + c] * p[j * 4 + 3] / 255 - r[j * 4 + c] * r[j * 4 + 3] / 255); d /= 3; e += d; if (d > 24) big++; }
    console.log('기본(퍼피 · 01-a 입 · 코 · 앞머리) 과 01-a 차이', { meanAbs: +(e / n).toFixed(2), over24: +(100 * big / n).toFixed(3) + '%' }); } })();
