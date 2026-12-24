// 목걸이 · 머플러 · 귀걸이 시트(12/24): node necksheet.cjs → sheets/wear-B-neck-{front,back,tops,color}.png
//   쌓기: 목걸이 · 귀걸이 = 앞머리 아래(under), 머플러 = 맨 위(긴 머리 위로 감음), back_ 목걸이 = 뒷머리 아래, back_ 머플러 = 뒷머리 위
//   front: 12 머리 × 10 종 / back: 12 머리 × 뒤 있는 7 종 / tops: 후디 · 퍼 재킷 · 오프숄더 × (기본 · long) × 10 / color: 어두운 피부 #8a5533 × 4 색 × 10
const { head, STYLES } = require('./head.cjs'); const sharp = require('sharp'), path = require('path'), fs = require('fs');
const D = path.join(__dirname, 'doll'), C = path.join(__dirname, '../C/doll'), HD = path.join(__dirname, '../../face/hairfit/doll2'), OUT = path.join(__dirname, '../../sheets'), TMP = path.join(require('os').tmpdir(), 'necksheet'); fs.mkdirSync(TMP, { recursive: true });
const rep = require('../C/doll/fit-report.json'); const W = 1024, N = W * 1536;
const NECK = ['choker_heart', 'cross_chain', 'cross_layer', 'pearl_necklace'], SCARF = ['check_scarf', 'fur_muffler', 'fur_scarf'], EAR = ['hoop_big', 'star_drop', 'star_hoop'], ALL = [...NECK, ...SCARF, ...EAR];
const rd = (f) => (fs.existsSync(f) ? sharp(f).ensureAlpha().raw().toBuffer() : null);
// 소품 한 장(1536 틀): 색 = null 이면 원본 + 색 고정 층, 아니면 mask × 색(t/200/mid) → gloss → fixed → 색 고정 층
async function item(id, col) { const key = path.join(TMP, id + '_' + (col ? col.join('-') : 'o') + '.png'); if (fs.existsSync(key)) return key;
  const cut = async (f) => { const b = await rd(path.join(D, f)); return b ? b.subarray(150 * W * 4, (150 + 1536) * W * 4) : null; };
  const L = []; if (!col) L.push(await cut(id + '_orig.png')); else { const m = Buffer.from(await cut(id + '_mask.png')); const mid = rep[id]?.mid || 1; for (let k = 0; k < N; k++) if (m[k * 4 + 3]) { const t = m[k * 4] / 200 / mid; for (let j = 0; j < 3; j++) m[k * 4 + j] = Math.min(255, Math.round(t <= 1 ? col[j] * t : col[j] + (255 - col[j]) * Math.min(1, (t - 1) * 1.6))); } L.push(m, await cut(id + '_gloss.png'), await cut(id + '_fixed.png')); }
  for (const s of ['metal', 'lens']) L.push(await cut(id + '_' + s + '_orig.png'));
  const o = Buffer.alloc(N * 4); for (const b of L) { if (!b) continue; for (let k = 0; k < N; k++) { const a = b[k * 4 + 3] / 255; if (!a) continue; const ob = o[k * 4 + 3] / 255, oa = a + ob * (1 - a); for (let j = 0; j < 3; j++) o[k * 4 + j] = Math.round((b[k * 4 + j] * a + o[k * 4 + j] * ob * (1 - a)) / oa); o[k * 4 + 3] = Math.round(oa * 255); } }
  await sharp(o, { raw: { width: W, height: 1536, channels: 4 } }).png().toFile(key); return key; }
const under = (id) => !SCARF.includes(id.replace('back_', ''));
async function cell(style, ids, { back = false, skin, tops = [], col = null, box = [300, 300, 424, 420], sc = 0.5 } = {}) {
  const acc = []; for (const t of tops) acc.push([path.join(C, t + '_orig.png'), true], ...['zip', 'buckle', 'fur'].map((p) => [path.join(C, t + '_' + p + '_orig.png'), true]).filter(([f]) => fs.existsSync(f) && !f.includes('_fur_')));
  for (const id of ids) { const nm = back ? 'back_' + id : id; if (!fs.existsSync(path.join(D, nm + '_orig.png'))) continue; acc.push([await item(nm, col), under(nm)]); }
  const b = await head(style, { back, skin, hairDir: HD, acc }); return sharp(b, { raw: { width: W, height: 1536, channels: 4 } }).extract({ left: box[0], top: box[1], width: box[2], height: box[3] }).flatten({ background: '#f6f2f6' }).resize(Math.round(box[2] * sc), Math.round(box[3] * sc)).png().toBuffer(); }
async function grid(rows, out, cw, ch) { const c = []; rows.forEach((r, j) => r.forEach((b, i) => c.push({ input: b, left: i * (cw + 4), top: j * (ch + 4) }))); const nc = Math.max(...rows.map((r) => r.length)); await sharp({ create: { width: nc * (cw + 4), height: rows.length * (ch + 4), channels: 3, background: '#fff' } }).composite(c).png().toFile(out); console.log(out); }
(async () => { const which = process.argv[2] || 'front,back,tops,color'; const CW = 212, CH = 210;
  if (which.includes('front')) { const rows = []; for (const id of ALL) { const r = []; for (const st of STYLES) r.push(await cell(st, [id])); rows.push(r); } await grid(rows, path.join(OUT, 'wear-B-neck-front.png'), CW, CH); }
  if (which.includes('back')) { const rows = []; for (const id of [...NECK, ...SCARF]) { const r = []; for (const st of STYLES) r.push(await cell(st, [id], { back: true })); rows.push(r); } await grid(rows, path.join(OUT, 'wear-B-neck-back.png'), CW, CH); }
  if (which.includes('tops')) { const rows = []; for (const t of ['zip_hoodie', 'fur_collar_jacket', 'off_shoulder']) for (const st of ['', 'long']) { const r = []; for (const id of ALL) r.push(await cell(st, [id], { tops: [t] })); rows.push(r); } await grid(rows, path.join(OUT, 'wear-B-neck-tops.png'), CW, CH); }
  if (which.includes('color')) { const rows = []; for (const col of [[255, 92, 168], [40, 40, 48], [120, 190, 255], [255, 214, 70]]) { const r = []; for (const id of ALL) r.push(await cell('updo', [id], { skin: '#8a5533', col })); rows.push(r); } await grid(rows, path.join(OUT, 'wear-B-neck-color.png'), CW, CH); } })();
