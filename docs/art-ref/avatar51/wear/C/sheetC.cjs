// 옷 C1~C8 검수 시트: 옷마다 한 줄 — 앞 [색 1 · 색 2 · 색 3 · 색 1 + 어두운 피부 #8a5533] | 뒤 [같은 넷]
//   색 = src/clothColors.js CLOTH_COLOR_TABLE 앞 3가지(읽기만 — 표에 없는 black_onepiece 는 원래 색만), 색 바꾸기 = 게임 recolored() 와 같은 ramp(../A/sheetA.cjs 와 같음)
//   어두운 피부 = ../../face/v2/hairsheet.cjs skinL 과 같은 방식(3팀 선 비율 la 를 남기고 톤만 ramp)
//   밑에 까는 것: 윗옷 → 기본 치마(wear/A), 치마 → 기본 티, 원피스 · 신발 · 양말 → 몸만. 금속 · 보석 층(<id>_<부분>_orig)은 맨 위
//   node sheetC.cjs → ../../sheets/wear-C1-C8.png
const path = require('path'), fs = require('fs'), sharp = require('sharp');
const C = path.join(__dirname, 'doll'), A = path.join(__dirname, '../A/doll'), BUN = path.join(__dirname, '../../bun/doll'), D2 = path.join(__dirname, '../../face/doll2'), OUT = path.join(__dirname, '../../sheets/' + (process.argv[2] === 'C9' ? 'wear-C9-C16.png' : process.argv[2] === 'X' ? 'wear-needart-1.png' : process.argv[2] === 'X2' ? 'wear-needart-2.png' : process.argv[2] === 'S' ? 'wear-needart-shoes.png' : 'wear-C1-C8.png'));
const W = 1024, H = 1536, N = W * H; const rep = JSON.parse(fs.readFileSync(path.join(C, 'fit-report.json'), 'utf8'));
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const toHsv = ([r, g, b]) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360; return [h, mx ? d / mx : 0, mx]; };
const toRgb = ([h, s, v]) => { const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c; const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]; return [r + m, g + m, b + m]; };
function ramp(C) { const [h, sa, v] = toHsv(C); const sh = h >= 25 && h <= 75 ? 22 : 14, toward = h > 180 ? Math.min(360, h + sh) % 360 : Math.max(0, h - sh); const lum = 0.299 * C[0] + 0.587 * C[1] + 0.114 * C[2];
  const S = mix(toRgb([toward, Math.min(1, sa * 1.15 + (lum > 150 ? 0.22 : 0.05)), v * 0.55]), [110, 30, 55], lum > 150 ? 0.12 : 0.25), D = S.map((x) => x * 0.6), Hh = mix(C, [255, 255, 255], 0.4), G = mix([255, 255, 255], C, 0.25);
  const hS = toHsv(S), hC = toHsv(C); const hm = (u) => { let dh = hC[0] - hS[0]; if (dh > 180) dh -= 360; if (dh < -180) dh += 360; return toRgb([(hS[0] + dh * u + 360) % 360, Math.max(hS[1], hC[1]) * (1 - u) + hC[1] * u, hS[2] + (hC[2] - hS[2]) * u]); };
  return { G, D, at: (t) => (t <= 0.5 ? mix(D, S, Math.max(0, t) / 0.5) : t <= 0.85 ? hm((t - 0.5) / 0.35) : t <= 1.05 ? C : mix(C, Hh, Math.min(1, (t - 1.05) / 0.35))) }; }
const raw = async (f) => (fs.existsSync(f) ? await sharp(f).ensureAlpha().raw().toBuffer() : null);
async function recolor(name, color) { const R = ramp(hex(color)), mid = rep[name].mid || 1; const out = Buffer.alloc(N * 4);
  const over = (src, fn) => { for (let j = 0; j < N; j++) { const a = src[j * 4 + 3]; if (!a) continue; const c = fn(src, j), aa = a / 255, ba = out[j * 4 + 3] / 255, oa = aa + ba * (1 - aa); for (let k = 0; k < 3; k++) out[j * 4 + k] = Math.round((c[k] * aa + out[j * 4 + k] * ba * (1 - aa)) / oa); out[j * 4 + 3] = Math.round(oa * 255); } };
  over(await raw(path.join(C, name + '_mask.png')), (s, j) => R.at(s[j * 4] / 200 / mid)); const g = await raw(path.join(C, name + '_gloss.png')); if (g) over(g, () => R.G); over(await raw(path.join(C, name + '_fixed.png')), (s, j) => [s[j * 4], s[j * 4 + 1], s[j * 4 + 2]]);
  return sharp(out, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer(); }
const cache = {}; async function skinL(file, Cc) { const k = file + '|' + Cc; if (cache[k]) return cache[k]; const R = ramp(hex(Cc)); const d = await sharp(file).ensureAlpha().raw().toBuffer(); const o = Buffer.alloc(N * 4); const lum = (j) => 0.299 * d[j * 4] + 0.587 * d[j * 4 + 1] + 0.114 * d[j * 4 + 2];
  const v = []; for (let j = 0; j < N; j += 2) if (d[j * 4 + 3] > 250 && Math.max(d[j * 4], d[j * 4 + 1], d[j * 4 + 2]) >= 128) v.push(lum(j)); v.sort((p, q) => p - q); const L0 = v[v.length >> 1] || 180;
  for (let j = 0; j < N; j++) { if (!d[j * 4 + 3]) continue; const mx = Math.max(d[j * 4], d[j * 4 + 1], d[j * 4 + 2]); const la = mx <= 72 ? 1 : mx >= 128 ? 0 : (128 - mx) / 56; const c = R.at(lum(j) / L0); for (let q = 0; q < 3; q++) o[j * 4 + q] = Math.round(Math.max(0, Math.min(255, c[q] * (1 - la) + d[j * 4 + q] * la))); o[j * 4 + 3] = d[j * 4 + 3]; }
  return (cache[k] = await sharp(o, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer()); }
const TOP = { left: 262, top: 410, width: 500, height: 500 }, BOT = { left: 262, top: 640, width: 500, height: 300 }, LEG = { left: 300, top: 960, width: 424, height: 572 };
const ITEMS = [ // [id, 묶음, 색 3가지(표), 밑, 자르기]
  ['jersey', 'C1', ['#2b2230', '#ffffff', '#ff3d9a'], 'skirt', TOP], ['heart_tee', 'C1', ['#ff3d9a', '#ffffff', '#2b2230'], 'skirt', TOP],
  ['fur_collar_jacket', 'C2', ['#2b2230', '#ffffff', '#ff3d9a'], 'skirt', TOP], ['fur_bolero', 'C2', ['#8a5533', '#e8d5b5', '#2b2230'], 'skirt', TOP],
  ['denim_mini', 'C3', ['#9ad8ff', '#2b2230', '#ffffff'], 'tee', BOT], ['leather_pleats', 'C3', ['#2b2230', '#8a5533', '#ff4d6d'], 'tee', BOT],
  ['slip_dress', 'C4', ['#2b2230', '#cfd3dc', '#ff4d6d'], null, TOP], ['black_onepiece', 'C4', [null, null, null], null, TOP],
  ['long_boots', 'C5', ['#2b2230', '#ffffff', '#cfd3dc'], null, LEG], ['chunky_sneakers', 'C5', ['#ffffff', '#2b2230', '#ff3d9a'], null, LEG],
  ['loose_socks', 'C6', ['#ffffff', '#f7efe0', null], null, LEG], ['fur_warmer', 'C6', ['#8a5533', '#e8d5b5', '#2b2230'], null, LEG],
  ['zip_hoodie', 'C7', ['#ff3d9a', '#2b2230', '#cfd3dc'], 'skirt', TOP], ['knit_crop', 'C7', ['#ffb3d9', '#f7efe0', '#2b2230'], 'skirt', TOP],
  ['corset_top', 'C8', ['#2b2230', '#ffffff', '#ff4d6d'], 'skirt', TOP], ['off_shoulder', 'C8', ['#2b2230', '#ffffff', '#ff4d6d'], 'skirt', TOP]];
// C9~C16(12/24) — node sheetC.cjs C9 → ../../sheets/wear-C9-C16.png. 호피 티 · 체크 미니는 색 표에 없어 원래 색만(무늬 옷)
const PANTS = { left: 262, top: 640, width: 500, height: 800 }, DR = { left: 262, top: 410, width: 500, height: 540 };
const ITEMS2 = [['leopard_tee', 'C9', [null, null, null], 'skirt', TOP], ['sailor_top', 'C9', ['#ffffff', '#2b2230', null], 'skirt', TOP],
  ['lace_blouse', 'C10', ['#ffffff', '#2b2230', null], 'skirt', TOP], ['cardigan_ribbon', 'C10', ['#ffb3d9', '#f7efe0', '#2b2230'], 'skirt', TOP],
  ['cargo_mini', 'C11', ['#2b2230', '#e8d5b5', '#cfd3dc'], 'tee', BOT], ['low_jeans', 'C11', ['#9ad8ff', '#2b2230', '#ffffff'], 'tee', PANTS],
  ['tennis_skirt', 'C12', ['#ffffff', '#2b2230', '#ff3d9a'], 'tee', BOT], ['frill_tiered', 'C12', ['#ffffff', '#2b2230', null], 'tee', BOT],
  ['tutu', 'C13', ['#2b2230', '#ffffff', '#ff3d9a'], 'tee', BOT], ['fur_mini', 'C13', ['#ffffff', '#2b2230', '#8a5533'], 'tee', BOT],
  ['checker_mini', 'C14', [null, null, null], 'tee', BOT], ['pleats', 'C14', ['#2b2230', '#ffffff', '#ff3d9a'], 'tee', BOT],
  ['lace_babydoll', 'C15', ['#ffffff', '#2b2230', '#ffb3d9'], null, DR], ['velvet_party', 'C15', ['#2b2230', '#ff4d6d', '#ff3d9a'], null, DR],
  ['fur_boots', 'C16', ['#ffffff', '#8a5533', '#2b2230'], null, LEG], ['heart_heels', 'C16', ['#ff3d9a', '#2b2230', '#cfd3dc'], null, LEG]];
const B2 = process.argv[2] === 'C9'; if (B2) { ITEMS.length = 0; ITEMS.push(...ITEMS2); }
// need-art(12/24) — node sheetC.cjs X → ../../sheets/wear-needart-1.png. 모두 고정색이라 원래 색만
const ITEMS3 = [['fur_warmer_lux', 'C26', [null, null, null], null, LEG], ['xmas_fur_warmer', 'C27', [null, null, null], null, LEG],
  ['xmas_pink_coat', 'C22b', [null, null, null], 'skirt', TOP], ['xmas_silver_crop', 'C22a', [null, null, null], 'skirt', TOP], ['xmas_black_santa', 'C24', [null, null, null], null, DR]];
if (process.argv[2] === 'X') { ITEMS.length = 0; ITEMS.push(...ITEMS3); }
// need-art 2차 — node sheetC.cjs X2. 색 바꾸는 옷은 표 앞 3색(표에 없으면 원래 색만)
const LEGT = { left: 300, top: 800, width: 424, height: 680 }; /* 허벅지까지 오는 스타킹 */
const ITEMS4 = [['short_padding', 'C20', ['#ff7fbf', '#ffffff', '#2b2230'], 'skirt', TOP], ['ski_jacket', 'C20', ['#ffffff', '#ff3d9a', '#cfd3dc'], 'skirt', TOP],
  ['cable_knit', 'C21', ['#ffb3d9', '#f7efe0', '#2b2230'], 'skirt', TOP], ['fur_coat', 'C21', ['#ffffff', '#2b2230', '#ff3d9a'], 'skirt', TOP], ['check_mini_winter', 'C23', [null, null, null], 'tee', BOT],
  ['fishnet', 'C19b', [null, null, null], null, LEGT], ['knee_socks', 'C19a', ['#2b2230', '#ffffff', '#ff3d9a'], null, LEG], ['snow_tights', 'C26', ['#ffffff', '#2b2230', null], null, LEGT]];
if (process.argv[2] === 'X2') { ITEMS.length = 0; ITEMS.push(...ITEMS4); }
// need-art 신발 8개 — node sheetC.cjs S (색: src/clothColors.js 앞 3색, 레그워머는 표에 없어 원래 색만)
const FOOT = { left: 330, top: 1000, width: 364, height: 536 };
const ITEMS5 = [['boots', 'C31', ['#2b2230', '#ffffff', '#8a5533'], null, FOOT], ['buckle_boots', 'C25', ['#2b2230', '#8a5533', null], null, FOOT], ['fur_ugg', 'C25', ['#e8d5b5', '#ffffff', '#8a5533'], null, FOOT], ['clear_heels', 'C18a', ['#cfd3dc', '#ff3d9a', null], null, FOOT],
  ['platform', 'C17', ['#2b2230', '#ffffff', '#ff3d9a'], null, FOOT], ['ribbon_loafer', 'C17', ['#2b2230', '#8a5533', null], null, FOOT], ['ugg_mini', 'C18b', ['#e8d5b5', '#8a5533', '#2b2230'], null, FOOT], ['legwarmer', 'C31', [null, null, null], null, FOOT]];
if (process.argv[2] === 'S') { ITEMS.length = 0; ITEMS.push(...ITEMS5); }
const subs = (n) => fs.readdirSync(C).filter((f) => f.startsWith(n + '_') && f.endsWith('_orig.png') && !/_(mask|gloss|fixed)/.test(f) && f !== n + '_orig.png').map((f) => path.join(C, f));
(async () => { const CW = 200, GAP = 6, LW = 150; const cells = [], labels = []; let y = 44;
  for (const [id, grp, cols, under, cr] of ITEMS) { const ch = Math.round((CW * cr.height) / cr.width);
    for (const [bi, back] of [[0, false], [1, true]]) { const p = back ? 'back_' : ''; const nm = p + id;
      for (let ci = 0; ci < 4; ci++) { const col = ci < 3 ? cols[ci] : cols[0], dark = ci === 3; if (ci < 3 && col === null && !(ci === 0)) { labels.push(`<text x="${LW + (bi * 4 + ci) * (CW + GAP) + CW / 2}" y="${y + ch / 2}" font-size="15" text-anchor="middle" font-family="Malgun Gothic, sans-serif" fill="#999">색 표 없음</text>`); continue; }
        const bodyF = path.join(back ? D2 : BUN, (back ? 'back_body' : 'body') + '_orig.png'); const lay = [dark ? await skinL(bodyF, '#8a5533') : bodyF];
        if (under) lay.push(path.join(A, p + under + '_orig.png')); lay.push(col ? await recolor(nm, col) : path.join(C, nm + '_orig.png')); lay.push(...subs(nm));
        const im = await sharp({ create: { width: W, height: H, channels: 4, background: '#efeaf0' } }).composite(lay.map((input) => ({ input }))).png().toBuffer();
        cells.push({ input: await sharp(im).extract(cr).resize({ width: CW, height: ch }).png().toBuffer(), left: LW + (bi * 4 + ci) * (CW + GAP) + (bi ? 14 : 0), top: y }); } }
    labels.push(`<text x="8" y="${y + 22}" font-size="17" font-family="Malgun Gothic, sans-serif" fill="#222">${grp}</text><text x="8" y="${y + 44}" font-size="14" font-family="Malgun Gothic, sans-serif" fill="#444">${id}</text><text x="8" y="${y + 64}" font-size="12" font-family="Malgun Gothic, sans-serif" fill="#777">${cols.filter(Boolean).join(' ') || '원래 색만'}</text>`);
    y += ch + GAP + 4; }
  const SW = LW + 8 * (CW + GAP) + 20, SH = y + 10; const heads = ['색 1', '색 2', '색 3', '색 1 · 어두운 피부']; for (let i = 0; i < 8; i++) labels.push(`<text x="${LW + i * (CW + GAP) + (i > 3 ? 14 : 0) + CW / 2}" y="30" font-size="16" text-anchor="middle" font-family="Malgun Gothic, sans-serif" fill="#222">${i > 3 ? '뒤 · ' : '앞 · '}${heads[i % 4]}</text>`);
  await sharp({ create: { width: SW, height: SH, channels: 4, background: '#ffffff' } }).composite([...cells, { input: Buffer.from(`<svg width="${SW}" height="${SH}" xmlns="http://www.w3.org/2000/svg">${labels.join('')}</svg>`), left: 0, top: 0 }]).png().toFile(OUT); console.log(OUT, SW, SH); })();
