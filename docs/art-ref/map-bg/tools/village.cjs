// 🗺 마을 큰 지도 바탕 v3 → public/map/bg-village.webp (눈) · bg-village-plain.webp (눈 없음)
// 2팀 가이드 좌표 (x −29~29, z −26.5~31.5, 1칸 17.655px, 위 = −z). 건물은 새로 그리지 않고 게임 실제 그림을 줄여 놓음:
//   가게 public/bld/<이름>(-snow).webp · 카페·하우스 메이커 public/city/bld-*(-snow) · 바깥 줄 bld-filler-* · 모모 동상 public/shibuya/dog-statue
//   바닥 city-sidewalk·asphalt·crosswalk·scramble-center (-snow) · 소품 st-*(-snow)
// 가게 그림 아래 가운데 = 아이콘 자리 + 6px (그림 대부분이 아이콘 바로 위) (지붕·간판이 아이콘 위로 보이게)
// node village.cjs <out.webp> [plain]
const sharp = require('sharp'), path = require('path');
const R = path.resolve(__dirname, '../../../../public'), U = 1024 / 58, X0 = -29, Z0 = -26.5, W = 1024;
const P = (x, z) => [(x - X0) * U, (z - Z0) * U];
const ROAD = 3 * U, [cx, cy] = P(0, 0);
const [OUT, MODE] = process.argv.slice(2), SNOW = MODE !== 'plain', sn = (f) => (SNOW ? f.replace(/\.webp$/, '-snow.webp') : f);
const SHOPS = [[-13.5, -18, 'bld/wear-mina.webp'], [-7.5, -18, 'bld/fancy-lulu.webp'], [11.5, -19.5, 'city/bld-cafe-sunja.webp'], [8, -9, 'bld/hair.webp'], [14.5, -9, 'bld/tanning.webp'],
  [8, 12.5, 'bld/clinic.webp'], [14.5, 12.5, 'bld/nail.webp'], [-14, 15, 'bld/makeup-sera.webp'], [-14.5, 24.5, 'bld/home.webp'], [13, 24, 'city/bld-realty.webp']];
const FOUNTAIN = [-7, 15], MOMO = [-4.6, 7.4];
let BS = 11; const rnd = () => (BS = (BS * 16807) % 2147483647) / 2147483647;
async function tile(file, w, h) { const b = await sharp(path.join(R, file)).resize(w, h).png().toBuffer(); const c = []; for (let y = 0; y < W; y += h) for (let x = 0; x < W; x += w) c.push({ input: b, left: x, top: y }); return sharp({ create: { width: W, height: W, channels: 4, background: '#0000' } }).composite(c).png().toBuffer(); }
const spr = async (f, o, wash = 0) => { let t = sharp(path.join(R, f)).resize(o).ensureAlpha(); if (wash) t = t.linear([1 - wash, 1 - wash, 1 - wash, 1], [255 * wash, 255 * wash, 255 * wash, 0]); return t.png().toBuffer({ resolveWithObject: true }); };
const base = (b, x, y, ay = 1) => ({ input: b.data, left: Math.round(x - b.info.width / 2), top: Math.round(y - b.info.height * ay), _y: y });
(async () => {
  const walk = await tile(sn('city/city-sidewalk.webp'), 128, 128), asph = await tile(sn('city/city-asphalt.webp'), 120, 120);
  const roadMask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}"><rect x="${cx - ROAD}" y="0" width="${ROAD * 2}" height="${W}" fill="#fff"/><rect x="0" y="${cy - ROAD}" width="${W}" height="${ROAD * 2}" fill="#fff"/></svg>`);
  const roads = await sharp(asph).composite([{ input: roadMask, blend: 'dest-in' }]).png().toBuffer();
  let dash = ''; for (let y = 10; y < W; y += 44) if (Math.abs(y + 11 - cy) > ROAD + 30) dash += `<rect x="${cx - 2.5}" y="${y}" width="5" height="22" rx="2" fill="#fff" opacity=".75"/>`;
  for (let x = 10; x < W; x += 44) if (Math.abs(x + 11 - cx) > ROAD + 30) dash += `<rect x="${x}" y="${cy - 2.5}" width="22" height="5" rx="2" fill="#fff" opacity=".75"/>`;
  const curb = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${SNOW ? '#fbfcff' : '#fff6ee'}" stroke="#c9b4c0" stroke-width="1.5"/>`;
  const curbs = [curb(cx - ROAD - 7, 0, 7, cy - ROAD), curb(cx + ROAD, 0, 7, cy - ROAD), curb(cx - ROAD - 7, cy + ROAD, 7, W), curb(cx + ROAD, cy + ROAD, 7, W), curb(0, cy - ROAD - 7, cx - ROAD, 7), curb(0, cy + ROAD, cx - ROAD, 7), curb(cx + ROAD, cy - ROAD - 7, W, 7), curb(cx + ROAD, cy + ROAD, W, 7)].join('');
  let drift = ''; if (SNOW) for (let i = 0; i < 90; i++) { const v = rnd() < .5, t0 = rnd() * W, sd = rnd() < .5 ? -1 : 1, x = v ? cx + sd * (ROAD + 12) : t0, y = v ? t0 : cy + sd * (ROAD + 12); if (Math.abs((v ? y : x) - (v ? cy : cx)) < ROAD + 20) continue; drift += `<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${v ? 6 : 14 + rnd() * 10}" ry="${v ? 14 + rnd() * 10 : 6}" fill="#fbfcff" opacity=".9"/>`; }
  const lines = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}">${curbs}${drift}${dash}</svg>`);
  const cw = sn('city/city-crosswalk.webp');
  const cwV = await sharp(path.join(R, cw)).resize(Math.round(ROAD * 2), Math.round(ROAD)).png().toBuffer(), cwH = await sharp(path.join(R, cw)).rotate(90).resize(Math.round(ROAD), Math.round(ROAD * 2)).png().toBuffer();
  const scr = await sharp(path.join(R, sn('city/city-scramble-center.webp'))).resize(Math.round(ROAD * 2), Math.round(ROAD * 2)).png().toBuffer();
  const cws = [[0, -18, cwV], [0, 18, cwV], [-11, 0, cwH], [11, 0, cwH]].map(([x, z, b]) => { const [px, py] = P(x, z); return { input: b, left: Math.round(px - (b === cwV ? ROAD : ROAD / 2)), top: Math.round(py - (b === cwV ? ROAD / 2 : ROAD)) }; });
  // 세울 것들 (아래쪽 기준 정렬)
  const up = [];
  // 바깥 건물 줄: 필러 4종 섞기, 살짝 연하게
  const kinds = ['cafe', 'neon', 'office', 'shop'], fill = {}; for (const k of kinds) fill[k] = await spr(sn(`city/bld-filler-${k}.webp`), { width: 84 }, .22);
  const [mx0] = P(-18, 0), [mx1] = P(18, 0); let last = '', n = 0;
  for (const [x0, x1] of [[4, mx0 - 4], [mx1 + 4, W - 4]]) for (let y = 104; y < W + 60; y += 96) { if (y > cy - ROAD - 8 && y - 96 < cy + ROAD + 8 && y < cy + ROAD + 100) { if (y < cy + ROAD + 100 && y > cy - ROAD) continue; }
    for (let x = x0 + 46; x < x1 - 20; x += 92) { let k; do { k = kinds[(n++ + Math.floor(rnd() * 3)) % 4]; } while (k === last); last = k; up.push(base(fill[k], x, Math.min(y, y > cy ? y : cy - ROAD - 10))); } }
  // 가게 10곳 · 분수 · 모모 동상
  for (const [x, z, f] of SHOPS) { const [px, py] = P(x, z); up.push(base(await spr(sn(f), { width: 112, height: 126, fit: 'inside' }), px, py + 6)); }
  { const [px, py] = P(...FOUNTAIN); up.push(base(await spr(sn('bld/fountain-heart.webp'), { width: 96 }), px, py + 14)); }
  { const [px, py] = P(...MOMO); up.push(base(await spr('shibuya/dog-statue.webp', { height: 60 }), px, py + 2)); }
  // 길가 소품 (가게·분수 피해서)
  const tree = await spr(sn('city/st-tree-pot.webp'), { height: 44 }), lamp = await spr(sn('city/st-lamp-heart.webp'), { height: 44 }), bench = await spr(sn('city/st-bench.webp'), { width: 44 });
  const near = (px, py, d) => [...SHOPS.map(([x, z]) => P(x, z)), P(...FOUNTAIN), P(...MOMO)].some(([a, b]) => Math.hypot(a - px, b - py) < d);
  for (let z = -24; z <= 30; z += 6) { if (Math.abs(z) < 6 || Math.abs(Math.abs(z) - 18) < 3) continue; for (const sd of [-1, 1]) { const [px, py] = P(sd * 4.3, z); if (near(px, py, 64)) continue; up.push(base((z / 6) % 2 ? tree : lamp, px, py + 4)); } }
  for (let x = -16, i = 0; x <= 16; x += 5, i++) { if (Math.abs(x) < 6 || Math.abs(Math.abs(x) - 11) < 2.5) continue; for (const sd of [-1, 1]) { const [px, py] = P(x, sd * 4.4); if (near(px, py, 64)) continue; up.push(base(i % 2 ? bench : tree, px, py + (sd < 0 ? 2 : 20))); } }
  // 길 위 차 2대
  const car1 = await spr(sn('city/st-car-sports-pink.webp'), { width: 70 }), car2 = await spr(sn('city/st-car-sports-whitegold.webp'), { width: 70 });
  up.push(base(car1, P(-23, 0)[0], cy + 4, .5), base(car2, P(23, 0)[0], cy + 22, .5));
  up.sort((a, b) => a._y - b._y); up.forEach((o) => delete o._y);
  const comp = await sharp(walk).composite([{ input: roads }, ...cws, { input: scr, left: Math.round(cx - ROAD), top: Math.round(cy - ROAD) }, { input: lines }, ...up,
    { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}"><rect width="${W}" height="${W}" fill="#fff" opacity=".08"/></svg>`) }]).modulate({ saturation: .92 }).png().toBuffer();
  await sharp(comp).webp({ quality: 68, effort: 6 }).toFile(OUT);
  console.log('ok', OUT, (require('fs').statSync(OUT).size / 1024).toFixed(1) + 'KB');
})();
