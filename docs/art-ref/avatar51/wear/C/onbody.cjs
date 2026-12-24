// 옷마다 몸 위에 얹어 3배(최근접)로 본 시트 → ../../sheets/wear-C-onbody/<id>.webp (왼쪽 앞, 오른쪽 뒤) + body-front.webp(앞 몸 고치기 전 · 후)
//   앞 = 고친 앞 몸(bun/doll/body_orig) · 뒤 = 뒷몸(face/doll2/back_body_orig). 위옷은 기본 치마(wear/A skirt), 치마는 기본 티(wear/A tee) 를 같이 입힘(관리자 검수 방식과 같게)
//   자르는 칸 = 앞 · 뒤 옷 둘레 + 24px, 3배라 큰 옷은 2000px 넘음 → webp 품질 92
const path = require('path'), fs = require('fs'), sharp = require('sharp'); const W = 1024, H = 1536;
const R = path.join(__dirname, '../..'), D = path.join(__dirname, 'doll'), A = path.join(__dirname, '../A/doll'), OUT = path.join(R, 'sheets/wear-C-onbody');
const BODY = { '': path.join(R, 'bun/doll/body_orig.png'), back_: path.join(R, 'face/doll2/back_body_orig.png') };
const TOPS = ['jersey', 'heart_tee', 'fur_collar_jacket', 'fur_bolero', 'zip_hoodie', 'knit_crop', 'corset_top', 'off_shoulder'], SKIRTS = ['denim_mini', 'leather_pleats'];
const IDS = ['jersey', 'heart_tee', 'fur_collar_jacket', 'fur_bolero', 'denim_mini', 'leather_pleats', 'slip_dress', 'black_onepiece', 'long_boots', 'chunky_sneakers', 'loose_socks', 'fur_warmer', 'zip_hoodie', 'knit_crop', 'corset_top', 'off_shoulder'];
const SUB = { heart_tee: ['print'], black_onepiece: ['chain'], fur_warmer: ['charm'], zip_hoodie: ['zip'], knit_crop: ['eyelet'], corset_top: ['hook'], off_shoulder: ['buckle'] };
// C9~C16(12/24): node onbody.cjs C9 → 같은 폴더에 16벌 시트(앞 몸 · 기본 옷 시트는 안 만듦)
const C9 = process.argv[2] === 'C9'; if (C9) { IDS.length = 0; IDS.push('leopard_tee', 'sailor_top', 'lace_blouse', 'cardigan_ribbon', 'cargo_mini', 'low_jeans', 'tennis_skirt', 'frill_tiered', 'tutu', 'fur_mini', 'checker_mini', 'pleats', 'lace_babydoll', 'velvet_party', 'fur_boots', 'heart_heels');
  TOPS.push('leopard_tee', 'sailor_top', 'lace_blouse', 'cardigan_ribbon'); SKIRTS.push('cargo_mini', 'low_jeans', 'tennis_skirt', 'frill_tiered', 'tutu', 'fur_mini', 'checker_mini', 'pleats'); for (const k of IDS) if (fs.existsSync(path.join(D, k + '_metal_orig.png'))) SUB[k] = ['metal']; }
// need-art(12/24): node onbody.cjs X → 같은 폴더에 시트
if (process.argv[2] === 'X') { IDS.length = 0; IDS.push('fur_warmer_lux', 'xmas_fur_warmer', 'xmas_pink_coat', 'xmas_silver_crop', 'xmas_black_santa'); TOPS.push('xmas_pink_coat', 'xmas_silver_crop'); SUB.fur_warmer_lux = ['charm']; SUB.xmas_fur_warmer = ['ribbon']; }
if (process.argv[2] === 'X2') { IDS.length = 0; IDS.push('short_padding', 'ski_jacket', 'cable_knit', 'fur_coat', 'check_mini_winter', 'fishnet', 'knee_socks', 'snow_tights'); TOPS.push('short_padding', 'ski_jacket', 'cable_knit', 'fur_coat'); SKIRTS.push('check_mini_winter'); }
if (process.argv[2] === 'N') { IDS.length = 0; IDS.push(...(process.argv[3] || 'crop,santa_crop').split(',')); TOPS.push('crop', 'santa_crop', 'rudolph_knit', 'santa_cape'); SKIRTS.push('shorts'); for (const k of IDS) if (fs.existsSync(path.join(D, k + '_metal_orig.png'))) SUB[k] = ['metal']; }
if (process.argv[2] === 'S') { IDS.length = 0; IDS.push('boots', 'buckle_boots', 'fur_ugg', 'clear_heels', 'platform', 'ribbon_loafer', 'ugg_mini', 'legwarmer'); }
async function bbox(f) { const d = await sharp(f).ensureAlpha().raw().toBuffer(); let x0 = W, y0 = H, x1 = 0, y1 = 0; for (let k = 0; k < W * H; k++) if (d[k * 4 + 3] > 20) { const x = k % W, y = (k / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return [x0, y0, x1, y1]; }
(async () => { fs.mkdirSync(OUT, { recursive: true }); const list = [];
  for (const id of IDS) { const bb = [await bbox(path.join(D, id + '_orig.png')), await bbox(path.join(D, 'back_' + id + '_orig.png'))]; const m = 24;
    const box = [Math.max(0, Math.min(bb[0][0], bb[1][0]) - m), Math.max(0, Math.min(bb[0][1], bb[1][1]) - m), Math.min(W - 1, Math.max(bb[0][2], bb[1][2]) + m), Math.min(H - 1, Math.max(bb[0][3], bb[1][3]) + m)]; const bw = box[2] - box[0] + 1, bh = box[3] - box[1] + 1;
    const tiles = []; for (const p of ['', 'back_']) { const L = [BODY[p]]; if (TOPS.includes(id)) L.push(path.join(A, p + 'skirt_orig.png')); if (SKIRTS.includes(id)) L.push(path.join(A, p + 'tee_orig.png')); const g = [path.join(D, p + id + '_orig.png'), ...(SUB[id] || []).map((s) => path.join(D, p + id + '_' + s + '_orig.png'))].filter((f) => fs.existsSync(f));
      // 치마는 티 밑(티가 위), 나머지는 옷이 위
      const order = SKIRTS.includes(id) ? [L[0], ...g, L[1]] : [...L, ...g];
      const im = await sharp({ create: { width: W, height: H, channels: 4, background: '#f6f2f6' } }).composite(order.map((f) => ({ input: f }))).png().toBuffer();
      tiles.push(await sharp(im).extract({ left: box[0], top: box[1], width: bw, height: bh }).resize({ width: bw * 3, kernel: 'nearest' }).png().toBuffer()); }
    const f = path.join(OUT, id + '.webp'); await sharp({ create: { width: bw * 6 + 30, height: bh * 3, channels: 3, background: '#ffffff' } }).composite([{ input: tiles[0], left: 0, top: 0 }, { input: tiles[1], left: bw * 3 + 30, top: 0 }]).webp({ quality: 92 }).toFile(f);
    list.push([id, (bw * 6 + 30) + '×' + bh * 3, Math.round(fs.statSync(f).size / 1024) + 'KB']); console.log(id, box.join(','), list[list.length - 1].slice(1).join(' ')); }
  if (['X', 'X2', 'S'].includes(process.argv[2])) return;
  // 기본 티 A(12/24 2차: 어깨 덮기) — 기본 치마와 같이
  { const box = [340, 440, 684, 760], bw = box[2] - box[0] + 1, bh = box[3] - box[1] + 1; const tiles = []; for (const p of ['', 'back_']) { const im = await sharp({ create: { width: W, height: H, channels: 4, background: '#f6f2f6' } }).composite([BODY[p], path.join(A, p + 'skirt_orig.png'), path.join(A, p + 'tee_orig.png')].map((f) => ({ input: f }))).png().toBuffer(); tiles.push(await sharp(im).extract({ left: box[0], top: box[1], width: bw, height: bh }).resize({ width: bw * 3, kernel: 'nearest' }).png().toBuffer()); }
    await sharp({ create: { width: bw * 6 + 30, height: bh * 3, channels: 3, background: '#ffffff' } }).composite([{ input: tiles[0], left: 0, top: 0 }, { input: tiles[1], left: bw * 3 + 30, top: 0 }]).webp({ quality: 92 }).toFile(path.join(OUT, 'tee_A.webp')); console.log('tee_A.webp'); }
  // 앞 몸: 고치기 전 · 후 (가슴 · 어깨 3배, 발 3배, 발톱 층 얹은 발 3배)
  const crop = async (L, l, t, w, h) => { const im = await sharp({ create: { width: W, height: H, channels: 4, background: '#f6f2f6' } }).composite(L.map((f) => ({ input: f }))).png().toBuffer(); return sharp(im).extract({ left: l, top: t, width: w, height: h }).resize({ width: w * 3, kernel: 'nearest' }).png().toBuffer(); };
  const B0 = path.join(R, 'bun/doll/body_orig_pre1224.png'), B1 = BODY[''], T0 = path.join(R, 'bun/doll/toenail_orig_pre1224.png'), T1 = path.join(R, 'bun/doll/toenail_orig.png');
  const rows = [[[B0], [B1], 380, 440, 264, 290], [[B0], [B1], 380, 1250, 264, 186], [[B0, T0], [B1, T1], 380, 1250, 264, 186]]; /* 가슴 · 어깨 · 허리 옆선 / 발 / 발톱 층 얹은 발 */ const comp = []; let y = 0, wmax = 0;
  for (const [a, b, l, t, w, h] of rows) { comp.push({ input: await crop(a, l, t, w, h), left: 0, top: y }, { input: await crop(b, l, t, w, h), left: w * 3 + 30, top: y }); y += h * 3 + 30; wmax = Math.max(wmax, w * 6 + 30); }
  await sharp({ create: { width: wmax, height: y, channels: 3, background: '#ffffff' } }).composite(comp).webp({ quality: 92 }).toFile(path.join(OUT, 'body-front.webp'));
  console.log('body-front.webp (왼쪽 고치기 전 · 오른쪽 후: 가슴 · 어깨 · 허리 옆선 / 발 / 발톱 층 얹은 발)'); })();
