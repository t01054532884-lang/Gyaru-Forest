// 기본 옷 A 검수 시트: 앞(윗줄) · 뒤(아랫줄) × [기본 색 · 티 핫핑크+치마 흰색 · 티 흰색+치마 검정 · 티 검정+치마 민트 · 신발만 · 레그워머만]
//   색 바꾸기 = 게임 paperdoll51.js recolored() 와 같은 ramp(mask 회색/200/mid → 그늘 D·S → C → 밝음 H) + gloss + fixed
//   앞 몸 · 얼굴 · 머리 = bun/doll(읽기만), 뒤 = face/doll2/back_body + back_hair
//   node sheetA.cjs → ../../sheets/wear-A.png
const path = require('path'), fs = require('fs'), sharp = require('sharp');
const A = path.join(__dirname, 'doll'), BUN = path.join(__dirname, '../../bun/doll'), D2 = path.join(__dirname, '../../face/doll2'), OUT = path.join(__dirname, '../../sheets/wear-A.png');
const W = 1024, H = 1536; const rep = JSON.parse(fs.readFileSync(path.join(A, 'fit-report.json'), 'utf8'));
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const toHsv = ([r, g, b]) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360; return [h, mx ? d / mx : 0, mx]; };
const toRgb = ([h, s, v]) => { const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c; const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]; return [r + m, g + m, b + m]; };
function ramp(C) { const [h, sa, v] = toHsv(C); const sh = h >= 25 && h <= 75 ? 22 : 14, toward = h > 180 ? Math.min(360, h + sh) % 360 : Math.max(0, h - sh); const lum = 0.299 * C[0] + 0.587 * C[1] + 0.114 * C[2];
  const S = mix(toRgb([toward, Math.min(1, sa * 1.15 + (lum > 150 ? 0.22 : 0.05)), v * 0.55]), [110, 30, 55], lum > 150 ? 0.12 : 0.25), D = S.map((x) => x * 0.6), Hh = mix(C, [255, 255, 255], 0.4), G = mix([255, 255, 255], C, 0.25);
  const hS = toHsv(S), hC = toHsv(C); const hm = (u) => { let dh = hC[0] - hS[0]; if (dh > 180) dh -= 360; if (dh < -180) dh += 360; return toRgb([(hS[0] + dh * u + 360) % 360, Math.max(hS[1], hC[1]) * (1 - u) + hC[1] * u, hS[2] + (hC[2] - hS[2]) * u]); };
  return { G, D, at: (t) => (t <= 0.5 ? mix(D, S, Math.max(0, t) / 0.5) : t <= 0.85 ? hm((t - 0.5) / 0.35) : t <= 1.05 ? C : mix(C, Hh, Math.min(1, (t - 1.05) / 0.35))) }; }
const raw = async (f) => (fs.existsSync(f) ? (await sharp(f).ensureAlpha().raw().toBuffer()) : null);
async function recolor(name, color) { const R = ramp(hex(color)), mid = rep[name].mid || 1; const out = Buffer.alloc(W * H * 4);
  const over = (src, fn) => { for (let j = 0; j < W * H; j++) { const a = src[j * 4 + 3]; if (!a) continue; const c = fn(src, j), aa = a / 255, ba = out[j * 4 + 3] / 255, oa = aa + ba * (1 - aa); for (let k = 0; k < 3; k++) out[j * 4 + k] = Math.round((c[k] * aa + out[j * 4 + k] * ba * (1 - aa)) / oa); out[j * 4 + 3] = Math.round(oa * 255); } };
  over(await raw(path.join(A, name + '_mask.png')), (s, j) => R.at(s[j * 4] / 200 / mid)); const g = await raw(path.join(A, name + '_gloss.png')); if (g) over(g, () => R.G); over(await raw(path.join(A, name + '_fixed.png')), (s, j) => [s[j * 4], s[j * 4 + 1], s[j * 4 + 2]]);
  return sharp(out, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer(); }
const FRONT_UNDER = ['hair_back', 'body', 'toenail'].map((n) => path.join(BUN, n + '_orig.png')), FRONT_HEAD = ['face', 'blush', 'brows', 'lips', 'eyes_white', 'eyes_iris', 'eyes_line'].map((n) => path.join(BUN, n + '_orig.png')), FRONT_TOP = [path.join(BUN, 'hair_front_orig.png')];
const BACK_UNDER = [path.join(D2, 'back_body_orig.png')], BACK_TOP = [path.join(D2, 'back_hair_orig.png')];
const L = (n) => path.join(A, n + '_orig.png');
(async () => {
  const cols = [
    { t: '기본 색', tee: null, skirt: null, shoes: 1, lw: 1 },
    { t: '티 핫핑크 + 치마 흰색', tee: '#ff2d8a', skirt: '#ffffff', shoes: 1, lw: 1 },
    { t: '티 흰색 + 치마 검정', tee: '#ffffff', skirt: '#222222', shoes: 1, lw: 1 },
    { t: '티 검정 + 치마 민트', tee: '#222222', skirt: '#8fe3c8', shoes: 1, lw: 1 },
    { t: '신발만 (레그워머 없음)', tee: null, skirt: null, shoes: 1, lw: 0 },
    { t: '레그워머만 (신발 없음)', tee: null, skirt: null, shoes: 0, lw: 1 }];
  const CW = 300, CH = 450, crop = { left: 162, top: 300, width: 700, height: 1236 }; const cells = [];
  for (const [ri, back] of [[0, false], [1, true]]) for (const [ci, c] of cols.entries()) { const p = back ? 'back_' : ''; const lay = [];
    lay.push(...(back ? BACK_UNDER : FRONT_UNDER)); if (c.shoes) { lay.push(L(p + 'shoes')); if (!back) lay.push(L('shoes_buckle')); } if (c.lw) { lay.push(L(p + 'legwarmer')); if (!back) lay.push(L('legwarmer_pearl')); }
    lay.push(c.skirt ? await recolor(p + 'skirt', c.skirt) : L(p + 'skirt')); lay.push(c.tee ? await recolor(p + 'tee', c.tee) : L(p + 'tee')); if (!back) lay.push(...FRONT_HEAD); lay.push(...(back ? BACK_TOP : FRONT_TOP));
    const im = await sharp({ create: { width: W, height: H, channels: 4, background: '#e9e4ec' } }).composite(lay.map((input) => ({ input }))).png().toBuffer();
    const sm = await sharp(im).extract(crop).resize({ width: CW, height: Math.round((CW * crop.height) / crop.width) }).png().toBuffer(); cells.push({ input: sm, left: 10 + ci * (CW + 10), top: 40 + ri * (Math.round((CW * crop.height) / crop.width) + 50) }); }
  const ch = Math.round((CW * crop.height) / crop.width); const SW = 10 + cols.length * (CW + 10), SH = 40 + 2 * (ch + 50);
  const label = cols.map((c, i) => `<text x="${10 + i * (CW + 10) + CW / 2}" y="28" font-size="18" text-anchor="middle" font-family="Malgun Gothic, sans-serif" fill="#222">${c.t}</text>`).join('') + `<text x="12" y="${40 + ch + 36}" font-size="18" font-family="Malgun Gothic, sans-serif" fill="#555">↑ 앞 · ↓ 뒤 (뒷몸 back_body 위)</text>`;
  await sharp({ create: { width: SW, height: SH, channels: 4, background: '#ffffff' } }).composite([...cells, { input: Buffer.from(`<svg width="${SW}" height="${SH}" xmlns="http://www.w3.org/2000/svg">${label}</svg>`), left: 0, top: 0 }]).png().toFile(OUT); console.log(OUT, SW, SH); })();
