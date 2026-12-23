// 시범 한 벌 미리보기 합성 (게임 코드 안 씀) — node compose.cjs [out.png] [skin] [hair] [lens] [k] [legs]
// 순서: 뒷머리 → 몸(옛 몸, 머리 지움) → 옷 → 머리(얼굴형) → 눈 → 코·입 → 눈썹 → 앞머리·리본 → 귀걸이
// k: 머리 묶음을 목 기준점(512,678)으로 k 배 (3팀 headscale 과 같음), legs: 다리 칸 1080~1400 늘림
const path = require('path'), fs = require('fs');
const { sharp, W, H, svg } = require('./lib.cjs');
const ROOT = path.resolve(__dirname, '../../../../..'), DOLL = path.join(ROOT, 'public/doll'), A51 = path.resolve(__dirname, '../..'), L1 = path.resolve(__dirname, '../doll');
const ex = (p) => fs.existsSync(p);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
async function raw(p) { const { data } = await sharp(p).ensureAlpha().resize(W, H).raw().toBuffer({ resolveWithObject: true }); return data; }
async function tint(p, color) { const d = await raw(p), c = hex(color); for (let i = 0; i < d.length; i += 4) { d[i] = d[i] * c[0] / 255; d[i + 1] = d[i + 1] * c[1] / 255; d[i + 2] = d[i + 2] * c[2] / 255; } return sharp(d, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer(); }
async function cut(buf, fn) { const { data } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (fn(x, y)) data[(y * W + x) * 4 + 3] = 0; return sharp(data, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer(); }
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const rgb = (c) => `rgb(${c.join(',')})`;

function irisSvg(lens, I) {
  const c = hex(lens), dark = mix(c, [20, 4, 14], 0.62), mid = c, light = mix(c, [255, 190, 220], 0.45);
  const one = ([x, y], id) => `<radialGradient id="g${id}" cx="${x}" cy="${y + 16}" r="${I.r * 1.15}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${rgb(light)}"/><stop offset=".55" stop-color="${rgb(mid)}"/><stop offset="1" stop-color="${rgb(dark)}"/></radialGradient>`;
  const draw = ([x, y], id) => `<circle cx="${x}" cy="${y}" r="${I.r}" fill="url(#g${id})"/><circle cx="${x}" cy="${y}" r="${I.r - 1}" fill="none" stroke="${rgb(mix(c, [10, 0, 8], 0.75))}" stroke-width="3"/><ellipse cx="${x}" cy="${y + 2}" rx="13" ry="15" fill="${rgb(mix(c, [12, 0, 8], 0.8))}"/><path d="M${x - I.r},${y - 10} A${I.r},${I.r} 0 0 1 ${x + I.r},${y - 10} L${x + I.r},${y - I.r} L${x - I.r},${y - I.r} Z" fill="${rgb(dark)}" opacity=".55"/>`;
  return svg(draw(I.R, 'r') + draw(I.L, 'l'), one(I.R, 'r') + one(I.L, 'l'));
}

// 옛 몸의 티·쇼츠 지우기: 옛 코르셋·프릴 치마의 erase(지움) + skin(맨살) 을 빌려 씀 (미리보기 전용, 새 체형은 3팀)
const BARE = ['top-corset_top', 'bottom-frill_tiered'];
async function eraseBy(buf, files) { const { data } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); for (const f of files) { const e = await raw(f); for (let i = 3; i < data.length; i += 4) data[i] = Math.round(data[i] * (1 - e[i] / 255)); } return sharp(data, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer(); }
async function compose({ skin = '#d99a74', hair = '#ff74b4', lens = '#c2457e', lips = '#e0507e', k = 1, legs = 1, outfit = [], body = true, bare = false, body1 = false, acc = true } = {}) {
  const I = JSON.parse(fs.readFileSync(path.join(L1, 'iris.json'), 'utf8'));
  const head = [], bodyL = [];
  const add = (arr, input, blend) => arr.push(blend ? { input, blend } : { input });
  const lay = async (arr, name, color) => { const m = path.join(L1, name + '_mask.png'), fx = path.join(L1, name + '_fixed.png'); if (ex(m)) add(arr, await tint(m, color)); if (ex(fx)) add(arr, fx); };
  await lay(head, 'hair-twin_back', hair);
  if (body) { // 옛 몸: 머리·목 윗부분 지움 (새 머리가 덮음) — 시범 미리보기 전용
    const gone = body1 ? (x, y) => y < 704 || (y < 1162 && !(y >= 845 && (x < 378 || x > 644))) : (x, y) => y < 704;
    const er = bare ? BARE.map((n) => path.join(DOLL, n + '_erase.png')) : [];
    add(bodyL, await eraseBy(await cut(await tint(path.join(DOLL, 'body_mask.png'), skin), gone), er)); add(bodyL, await eraseBy(await cut(fs.readFileSync(path.join(DOLL, 'body_fixed.png')), gone), er));
    if (bare) for (const n of BARE) add(bodyL, await cut(await tint(path.join(DOLL, n + '_skin.png'), skin), gone));
  }
  if (body1) await lay(bodyL, 'body1', skin);
  for (const [name, color] of outfit) await lay(bodyL, name, color);
  await lay(head, 'head', skin);
  add(head, path.join(L1, 'eyes_skin.png'), 'multiply');
  add(head, path.join(L1, 'eyes_white.png'));
  add(head, await sharp(Buffer.from(irisSvg(lens, I))).composite([{ input: path.join(L1, 'eyes_clip.png'), blend: 'dest-in' }]).png().toBuffer());
  add(head, path.join(L1, 'eyes_fixed.png'));
  const D4 = path.join(A51, 'doll');
  add(head, path.join(D4, 'face-nose-button_skin.png'), 'multiply'); add(head, path.join(D4, 'face-nose-button_fixed.png'));
  add(head, await tint(path.join(D4, 'face-lips-full_mask.png'), lips)); add(head, path.join(D4, 'face-lips-full_fixed.png'));
  // 화장 미리보기(게임은 화장 코드): 볼 블러셔
  add(head, Buffer.from(svg(`<ellipse cx="432" cy="578" rx="34" ry="18" fill="#ff6f8e" opacity=".38" filter="url(#bb)"/><ellipse cx="590" cy="578" rx="34" ry="18" fill="#ff6f8e" opacity=".38" filter="url(#bb)"/>`, '<filter id="bb" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="9"/></filter>')));
  await lay(head, 'hair-twin_front', hair);
  add(head, path.join(L1, 'eyes_lash.png'));
  add(head, await sharp(path.join(L1, 'brows_fixed.png')).ensureAlpha(0.55).composite([{ input: Buffer.from([255, 255, 255, 165]), raw: { width: 1, height: 1, channels: 4 }, tile: true, blend: 'dest-in' }]).png().toBuffer()); // 눈썹은 앞머리 위에 옅게 (기준 그림처럼)
  if (acc) { add(head, path.join(L1, 'neck-choker1_fixed.png')); add(head, path.join(L1, 'acc-hoop_fixed.png')); }
  const flat = async (list) => sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(list).png().toBuffer();
  // 뒷머리는 몸 뒤: 머리 묶음을 둘로 (뒷머리 / 나머지)
  const back = await flat(head.slice(0, 2)), front = await flat(head.slice(2)), bod = await flat(bodyL.length ? bodyL : [{ input: Buffer.from(svg('')) }]);
  const sc = async (b) => { if (k === 1) return b; const nw = Math.round(W * k), nh = Math.round(H * k); const r = await sharp(b).resize(nw, nh).png().toBuffer(); const left = Math.round(512 - 512 * k), top = Math.round(678 - 678 * k); return sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: r, left, top }]).png().toBuffer(); };
  let out = await flat([{ input: await sc(back) }, { input: bod }, { input: await sc(front) }]);
  if (legs !== 1) { // 다리 칸 늘리기 (발 제자리)
    const A = 1080, B = 1400, d = Math.round((B - A) * (legs - 1));
    const part = (t, h) => sharp(out).extract({ left: 0, top: t, width: W, height: h }).png().toBuffer();
    out = await flat([{ input: await part(B, H - B), left: 0, top: B }, { input: await sharp(await part(A, B - A)).resize(W, B - A + d, { fit: 'fill' }).png().toBuffer(), left: 0, top: A - d }, { input: await sharp(await part(d, A - d)).png().toBuffer(), left: 0, top: 0 }]);
  }
  return out;
}
module.exports = { compose };
if (require.main === module) (async () => {
  const [OUTP = 'look1.png', skin, hair, lens, k, legs] = process.argv.slice(2);
  const b = await compose({ skin: skin || undefined, hair: hair || undefined, lens: lens || undefined, k: +k || 1, legs: +legs || 1 });
  await sharp({ create: { width: W, height: H, channels: 4, background: '#fff6fa' } }).composite([{ input: b }]).png().toFile(OUTP); console.log('ok');
})();
