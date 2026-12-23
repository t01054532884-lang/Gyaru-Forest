// 따온 그림(doll2) 미리보기 합성 — 머리 묶음(옛 좌표)은 k 배·기준점 P 로 줄여 몸(최종 좌표) 위에
// 머리: 기준 그림 2.689 배 / 몸: 1.95 배 → k = 1.95/2.689 = 0.725, 눈 가운데 (511,516) → (511,349) 가 되게 P = (511,-91)
const path = require('path'), fs = require('fs'); const sharp = require('sharp');
const D2 = path.resolve(__dirname, '../doll2'), W = 1024, H = 1536;
const ex = (n) => fs.existsSync(path.join(D2, n + '.png'));
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
async function raw(n) { const { data } = await sharp(path.join(D2, n + '.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return data; }
async function tint(n, color) { const d = await raw(n), c = hex(color); for (let i = 0; i < d.length; i += 4) { d[i] = d[i] * c[0] / 255; d[i + 1] = d[i + 1] * c[1] / 255; d[i + 2] = d[i + 2] * c[2] / 255; } return sharp(d, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer(); }
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)); const rgb = (c) => `rgb(${c.join(',')})`;
function irisSvg(lens, I) {
  const c = hex(lens), dark = mix(c, [25, 5, 18], 0.62), light = mix(c, [255, 205, 228], 0.5), pupil = mix(c, [15, 0, 10], 0.78);
  const one = ([x, y], id) => `<linearGradient id="g${id}" x1="0" y1="${y - I.r}" x2="0" y2="${y + I.r}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${rgb(dark)}"/><stop offset=".45" stop-color="${rgb(c)}"/><stop offset="1" stop-color="${rgb(light)}"/></linearGradient>`;
  const draw = ([x, y], id) => `<circle cx="${x}" cy="${y}" r="${I.r}" fill="url(#g${id})"/><circle cx="${x}" cy="${y}" r="${I.r - 1.2}" fill="none" stroke="${rgb(pupil)}" stroke-width="2.4"/><ellipse cx="${x}" cy="${y + 1}" rx="9" ry="11" fill="${rgb(pupil)}"/><ellipse cx="${x + 8}" cy="${y - 4}" rx="8" ry="6.5" fill="#fff"/><circle cx="${x - 13}" cy="${y + 13}" r="4" fill="#fff" opacity=".85"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs>${one(I.L, 'l') + one(I.R, 'r')}</defs>${draw(I.L, 'l') + draw(I.R, 'r')}</svg>`;
}
const BODY_PARTS = ['body', 'legwear', 'shoes', 'skirt', 'corset', 'choker', 'hands']; // 아래 → 위
async function compose(o = {}) {
  const I = JSON.parse(fs.readFileSync(path.join(D2, 'iris.json'), 'utf8')), B = I.base;
  const c = { hair: '#f85a8f' /* 기준 그림 머리 밝은 부분 (238,86,137) ÷ 0.96 */, skin: '#f6c7a8' /* 게임 기본 피부(avatar.js SKIN[1]) */, lips: B.lips, lens: B.lens, cloth: B.cloth || '#e8327e', shoes: B.shoes || B.cloth || '#e8327e', ...o.colors };
  const k = o.k ?? 0.805, P = o.P ?? [511, -91.8]; // 기획 51 6절 비율 1:3.3 (newbody.cjs RATIO)
  const L = [], add = (input, blend) => L.push(blend ? { input, blend } : { input });
  const lay = async (n, color) => { if (ex(n + '_mask')) add(await tint(n + '_mask', color)); if (ex(n + '_fixed')) add(path.join(D2, n + '_fixed.png')); };
  // 머리 묶음
  const back = []; L.length = 0; await lay('hair-twin_back', c.hair); back.push(...L.splice(0));
  await lay('head', c.skin); add(path.join(D2, 'eyes_white.png'));
  add(await sharp(Buffer.from(irisSvg(c.lens, I))).composite([{ input: path.join(D2, 'eyes_clip.png'), blend: 'dest-in' }]).png().toBuffer());
  add(path.join(D2, 'eyes_fixed.png')); await lay('lips', c.lips); await lay('hair-twin_side', c.hair);
  await lay('hair-twin_front', c.hair); add(path.join(D2, 'hair-twin_bow_fixed.png')); add(path.join(D2, 'eyes_lash.png')); add(path.join(D2, 'acc-hoop_fixed.png'));
  const front = L.splice(0);
  const parts0 = o.nude ? ['body', 'hands'] : o.base ? ['body', 'bottom-shorts', 'top-tee', 'hands'] : BODY_PARTS; // base: 맨몸(기본 티·쇼츠)
  for (const n of parts0) { const col = (n === 'body' || n === 'hands') ? c.skin : n === 'shoes' ? c.shoes : n === 'top-tee' ? (c.tee || '#ffffff') : n === 'bottom-shorts' ? (c.shorts || '#ff7fbf') : c.cloth; if (ex(n + '_mask') || ex(n + '_fixed')) await lay(n, col); }
  const body = L.splice(0);
  const flat = async (list) => sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(list.length ? list : [{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>`), left: 0, top: 0 }]).png().toBuffer();
  const sc = async (buf) => { if (k === 1) return buf; const r = await sharp(buf).resize(Math.round(W * k), Math.round(H * k), { kernel: 'lanczos3' }).png().toBuffer(); const left = Math.round(P[0] - P[0] * k), top = Math.round(P[1] - P[1] * k); const m = await sharp(r).metadata(); const cl = { left: Math.max(0, -left), top: Math.max(0, -top) }; const piece = await sharp(r).extract({ ...cl, width: Math.min(m.width - cl.left, W - Math.max(0, left)), height: Math.min(m.height - cl.top, H - Math.max(0, top)) }).png().toBuffer(); return flat([{ input: piece, left: Math.max(0, left), top: Math.max(0, top) }]); };
  const parts = [{ input: await sc(await flat(back)) }];
  if (o.body !== false) parts.push({ input: await flat(body) });
  parts.push({ input: await sc(await flat(front)) });
  return flat(parts);
}
module.exports = { compose };
if (require.main === module) (async () => { const [OUTP = 'c2.png', k] = process.argv.slice(2); const b = await compose({ nude: k === 'nude', base: k === 'base', k: k && !['base', 'nude'].includes(k) ? +k : undefined, P: k === '1' ? [0, 0] : undefined }); await sharp({ create: { width: W, height: H, channels: 4, background: '#fff6fa' } }).composite([{ input: b }]).png().toFile(OUTP); console.log('ok'); })();
