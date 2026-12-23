// 새 머리 검수 시트 → sheets/hair-H1-H6.png
//   줄 1: 앞(기본 얼굴 + 몸 + 기본 옷 A) · 줄 2: 얼굴 확대 · 줄 3: 뒤(뒷몸 + back_hair_<id>) · 줄 4: 머리색 바꿈(핑크 금발 · 검정, 게임 ramp 와 같은 방식으로 mask 회색 → 색)
//   쌓는 순서 = compose2: hair_back → 몸 · 옷 → 목 → 맨얼굴 → 볼터치 → 이마 그늘 → 코 → 입 → 눈썹 → 눈 → hair_front → eyes_over
//   node hairsheet.cjs [ids] [out]
const path = require('path'), fs = require('fs'), sharp = require('sharp');
const A = path.resolve(__dirname, '../..'), D2 = path.join(__dirname, '../doll2'), BUN = path.join(A, 'bun/doll'), WA = path.join(A, 'wear/A/doll'), W = 1024, H = 1536, N = W * H;
const ids = (process.argv[2] || 'hime,high_pony,side_wave,two_side_up,wolf,mori_curl').split(','); const OUT = path.join(A, 'sheets', process.argv[3] || 'hair-H1-H6.png');
const P = (d, n) => path.join(d, n + '_orig.png'); const ex = (f) => fs.existsSync(f);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const toHsv = ([r, g, b]) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360; return [h, mx ? d / mx : 0, mx]; };
const toRgb = ([h, s, v]) => { const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c; const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]; return [r + m, g + m, b + m]; };
function ramp(C) { const [h, sa, v] = toHsv(C); const sh = h >= 25 && h <= 75 ? 22 : 14, toward = h > 180 ? Math.min(360, h + sh) % 360 : Math.max(0, h - sh); const lum = 0.299 * C[0] + 0.587 * C[1] + 0.114 * C[2];
  const S = mix(toRgb([toward, Math.min(1, sa * 1.15 + (lum > 150 ? 0.22 : 0.05)), v * 0.55]), [110, 30, 55], lum > 150 ? 0.12 : 0.25), D = S.map((x) => x * 0.6), Hh = mix(C, [255, 255, 255], 0.4);
  const hS = toHsv(S), hC = toHsv(C); const hm = (u) => { let dh = hC[0] - hS[0]; if (dh > 180) dh -= 360; if (dh < -180) dh += 360; return toRgb([(hS[0] + dh * u + 360) % 360, Math.max(hS[1], hC[1]) * (1 - u) + hC[1] * u, hS[2] + (hC[2] - hS[2]) * u]); };
  return { D, at: (t) => (t <= 0.5 ? mix(D, S, Math.max(0, t) / 0.5) : t <= 0.85 ? hm((t - 0.5) / 0.35) : t <= 1.05 ? C : mix(C, Hh, Math.min(1, (t - 1.05) / 0.35))) }; }
const HAIR0 = JSON.parse(fs.readFileSync(path.join(__dirname, '../config.json'), 'utf8')).hf0.hairRef; const L0 = 0.299 * HAIR0[0] + 0.587 * HAIR0[1] + 0.114 * HAIR0[2];
async function recolorHair(file, color) { const { data: d } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const R = ramp(hex(color)); const o = Buffer.from(d);
  for (let j = 0; j < N; j++) { if (!d[j * 4 + 3]) continue; const L = 0.299 * d[j * 4] + 0.587 * d[j * 4 + 1] + 0.114 * d[j * 4 + 2]; const v = Math.max(d[j * 4], d[j * 4 + 1], d[j * 4 + 2]); if (L < L0 * 0.45) { const c = mix([d[j * 4], d[j * 4 + 1], d[j * 4 + 2]], R.D, 0.6); for (let k = 0; k < 3; k++) o[j * 4 + k] = Math.round(c[k]); continue; } const c = R.at(L / L0); for (let k = 0; k < 3; k++) o[j * 4 + k] = Math.round(Math.max(0, Math.min(255, c[k]))); }
  return sharp(o, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer(); }
async function front(id, color) { const hb = P(D2, 'hair_back_' + id), hf = P(D2, 'hair_front_' + id);
  const L = [color ? await recolorHair(hb, color) : hb, P(BUN, 'body'), P(WA, 'shoes'), P(WA, 'shoes_buckle'), P(WA, 'legwarmer'), P(WA, 'legwarmer_pearl'), P(WA, 'skirt'), P(WA, 'tee'), P(D2, 'neck_default'), P(D2, 'face_base_default'), P(D2, 'blush_default'), P(D2, 'hair_shade_' + id), P(D2, 'nose'), P(D2, 'mouth'), P(D2, 'brows'), P(D2, 'eyes_default'), color ? await recolorHair(hf, color) : hf, P(D2, 'eyes_over')].filter((f) => Buffer.isBuffer(f) || ex(f));
  return sharp({ create: { width: W, height: H, channels: 4, background: '#e9e4ec' } }).composite(L.map((input) => ({ input }))).png().toBuffer(); }
async function backv(id) { const L = [P(D2, 'back_body'), P(D2, 'back_hair_' + id)].filter(ex); return sharp({ create: { width: W, height: H, channels: 4, background: '#e9e4ec' } }).composite(L.map((input) => ({ input }))).png().toBuffer(); }
(async () => { const CW = 300; const rows = []; const crop = { left: 162, top: 0, width: 700, height: 1000 }, zoom = { left: 262, top: 40, width: 500, height: 500 };
  const cells = []; const ch = Math.round((CW * crop.height) / crop.width);
  for (const [i, id] of ids.entries()) { const x = 10 + i * (CW + 10); const f = await front(id), b = await backv(id), pk = await front(id, '#f3d27a'), bl = await front(id, '#2a2228');
    const put = async (im, cr, y, h) => cells.push({ input: await sharp(im).extract(cr).resize({ width: CW, height: h }).png().toBuffer(), left: x, top: y });
    let y = 40; await put(f, crop, y, ch); y += ch + 10; await put(f, zoom, y, CW); y += CW + 10; await put(b, crop, y, ch); y += ch + 10; const half = Math.round(CW / 2); cells.push({ input: await sharp(pk).extract(zoom).resize({ width: half, height: half }).png().toBuffer(), left: x, top: y }, { input: await sharp(bl).extract(zoom).resize({ width: half, height: half }).png().toBuffer(), left: x + half, top: y }); rows.push(y + half); }
  const SW = 10 + ids.length * (CW + 10), SH = Math.max(...rows) + 10; const lab = ids.map((id, i) => `<text x="${10 + i * (CW + 10) + CW / 2}" y="28" font-size="20" text-anchor="middle" font-family="Malgun Gothic, sans-serif" fill="#222">H${i + 1} ${id}</text>`).join('');
  await sharp({ create: { width: SW, height: SH, channels: 4, background: '#ffffff' } }).composite([...cells, { input: Buffer.from(`<svg width="${SW}" height="${SH}" xmlns="http://www.w3.org/2000/svg">${lab}</svg>`), left: 0, top: 0 }]).png().toFile(OUT); console.log(OUT, SW, SH); })();
