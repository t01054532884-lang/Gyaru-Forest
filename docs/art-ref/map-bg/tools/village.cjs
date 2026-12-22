// 🗺 마을 큰 지도 바탕 → public/map/bg-village.webp (1024, 2팀 가이드 좌표: x −29~29, z −26.5~31.5, 1칸 17.655px, 위 = −z)
// 실제 마을 바닥 그림(public/city: 분홍 벽돌 보도·아스팔트·횡단보도·스크램블·화분·하트 가로등)을 줄여 재사용 + 위에서 본 작은 지붕. 글자 없음
// node village.cjs <out.webp>
const sharp = require('sharp'), path = require('path');
const R = path.resolve(__dirname, '../../../../public'), U = 1024 / 58, X0 = -29, Z0 = -26.5;
const P = (x, z) => [(x - X0) * U, (z - Z0) * U];
const ROAD = 3 * U; // 길 반폭 (x −3~3, z −3~3)
const [cx, cy] = P(0, 0);
const SHOPS = [[-13.5, -18, '#ff4f9e', '#ffd0e6'], [-7.5, -18, '#b58cf0', '#efe2ff'], [11.5, -19.5, '#b97a4e', '#fff1dc'], [8, -9, '#4fc9b0', '#dcfff6'], [14.5, -9, '#ff9a3c', '#fff0d6'],
  [8, 12.5, '#ff7fb0', '#ffffff'], [14.5, 12.5, '#e0287a', '#ffd6ea'], [-14, 15, '#f05a8c', '#ffe0ec'], [-14.5, 24.5, '#ff6fae', '#fff4f8'], [13, 24, '#c9a27a', '#fff6e8']];
async function tile(file, w, h, W, H, rot = 0) {
  let t = sharp(path.join(R, file)); if (rot) t = t.rotate(rot); const b = await t.resize(w, h).png().toBuffer();
  const c = []; for (let y = 0; y < H; y += h) for (let x = 0; x < W; x += w) c.push({ input: b, left: x, top: y });
  return sharp({ create: { width: W, height: H, channels: 4, background: '#0000' } }).composite(c).png().toBuffer();
}
const sprite = async (file, h) => sharp(path.join(R, file)).resize({ height: h }).png().toBuffer();
function roofSvg() {
  let s = '<defs><pattern id="sc" width="12" height="9" patternUnits="userSpaceOnUse"><path d="M0 9 A6 6 0 0 1 12 9" fill="none" stroke="#3a1a24" stroke-width="1.4" opacity=".28"/><path d="M-6 4.5 A6 6 0 0 1 6 4.5 M6 4.5 A6 6 0 0 1 18 4.5" fill="none" stroke="#3a1a24" stroke-width="1.4" opacity=".28"/></pattern></defs>';
  for (const [x, z, roof, wall] of SHOPS) {
    const [px, py] = P(x, z), w = 82, h = 60, l = px - w / 2, t = py - h / 2 - 8, m = t + h / 2;
    s += `<rect x="${l - 6}" y="${t - 4}" width="${w + 12}" height="${h + 26}" rx="10" fill="#fff8f2" stroke="#e9c6d4" stroke-width="2"/>
      <rect x="${l + 5}" y="${t + 8}" width="${w}" height="${h + 8}" rx="6" fill="#5a2e3a" opacity=".2"/>
      <rect x="${l + 2}" y="${t + h - 4}" width="${w - 4}" height="16" fill="${wall}" stroke="#6a3a44" stroke-width="2.5"/>
      ${Array.from({ length: 7 }, (_, i) => `<path d="M${l + 4 + i * (w - 8) / 7} ${t + h + 4} h${(w - 8) / 7} v5 a${(w - 8) / 14} 4 0 0 1 ${-(w - 8) / 7} 0Z" fill="${i % 2 ? '#fff' : roof}" stroke="#6a3a44" stroke-width="1.2"/>`).join('')}
      <path d="M${l} ${m} L${l + 6} ${t} H${l + w - 6} L${l + w} ${m}Z" fill="${roof}" stroke="#6a3a44" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M${l} ${m} L${l + 6} ${t + h} H${l + w - 6} L${l + w} ${m}Z" fill="${roof}" stroke="#6a3a44" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M${l} ${m} L${l + 6} ${t} H${l + w - 6} L${l + w} ${m}Z" fill="#fff" opacity=".22"/><path d="M${l} ${m} L${l + 6} ${t + h} H${l + w - 6} L${l + w} ${m}Z" fill="#000" opacity=".08"/>
      <path d="M${l + 2} ${t + 2} H${l + w - 2} V${t + h - 2} H${l + 2}Z" fill="url(#sc)"/>
      <path d="M${l + 1} ${m} H${l + w - 1}" stroke="#6a3a44" stroke-width="6" stroke-linecap="round"/><path d="M${l + 1} ${m} H${l + w - 1}" stroke="${wall}" stroke-width="2.5" stroke-linecap="round"/>
      <rect x="${l + w - 24}" y="${t + 7}" width="12" height="13" rx="2" fill="#c98a6a" stroke="#6a3a44" stroke-width="2"/><path d="M${l + w - 24} ${t + 13} h12" stroke="#6a3a44" stroke-width="1"/>`;
  }
  return s;
}
(async () => {
  const OUT = process.argv[2], W = 1024;
  const [mx0] = P(-18, 0), [mx1] = P(18, 0); // 마을 범위 (가이드 진한 칸 바깥 = 잔디)
  const walk = await tile('city/city-sidewalk.webp', 128, 128, W, W);
  const asph = await tile('city/city-asphalt.webp', 120, 120, W, W);
  const lawnSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}"><defs><pattern id="g" width="22" height="22" patternUnits="userSpaceOnUse"><rect width="22" height="22" fill="#cdeab4"/><path d="M4 16 l2 -6 2 6 M14 8 l2 -5 2 5" stroke="#a9d48c" stroke-width="2" fill="none"/></pattern></defs>
    <rect x="0" y="0" width="${mx0}" height="${W}" fill="url(#g)"/><rect x="${mx1}" y="0" width="${W - mx1}" height="${W}" fill="url(#g)"/>
    <path d="M${mx0} 0 V${W} M${mx1} 0 V${W}" stroke="#f3c9d9" stroke-width="10"/><path d="M${mx0 - 5} 0 V${W} M${mx1 + 5} 0 V${W}" stroke="#8fc07a" stroke-width="2"/></svg>`;
  const roadMask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}"><rect x="${cx - ROAD}" y="0" width="${ROAD * 2}" height="${W}" fill="#fff"/><rect x="0" y="${cy - ROAD}" width="${W}" height="${ROAD * 2}" fill="#fff"/></svg>`);
  const roads = await sharp(asph).composite([{ input: roadMask, blend: 'dest-in' }]).png().toBuffer();
  // 연석·차선
  let dash = ''; for (let y = 10; y < W; y += 44) if (Math.abs(y + 11 - cy) > ROAD + 30) dash += `<rect x="${cx - 2.5}" y="${y}" width="5" height="22" rx="2" fill="#fff" opacity=".8"/>`;
  for (let x = 10; x < W; x += 44) if (Math.abs(x + 11 - cx) > ROAD + 30) dash += `<rect x="${x}" y="${cy - 2.5}" width="22" height="5" rx="2" fill="#fff" opacity=".8"/>`;
  const curb = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff6ee" stroke="#c9a8b4" stroke-width="1.5"/>`;
  const curbs = [curb(cx - ROAD - 7, 0, 7, cy - ROAD), curb(cx + ROAD, 0, 7, cy - ROAD), curb(cx - ROAD - 7, cy + ROAD, 7, W), curb(cx + ROAD, cy + ROAD, 7, W),
    curb(0, cy - ROAD - 7, cx - ROAD, 7), curb(0, cy + ROAD, cx - ROAD, 7), curb(cx + ROAD, cy - ROAD - 7, W, 7), curb(cx + ROAD, cy + ROAD, W, 7)].join('');
  // 분수 광장 (−7, 15) · 모모 동상 (−4.6, 7.4)
  const [fx, fy] = P(-7, 15), [mx, my] = P(-4.6, 7.4);
  const plaza = `<defs><radialGradient id="wt" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#e6fbff"/><stop offset=".6" stop-color="#8fdcf0"/><stop offset="1" stop-color="#4fb6d8"/></radialGradient><pattern id="st" width="18" height="18" patternUnits="userSpaceOnUse"><rect width="18" height="18" fill="#fff4ea"/><path d="M0 9 H18 M9 0 V9 M0 18 H18 M18 9 V18" stroke="#ead6cc" stroke-width="1.5"/></pattern></defs>
    <circle cx="${fx}" cy="${fy}" r="58" fill="url(#st)" stroke="#e7b8c8" stroke-width="4"/><circle cx="${fx}" cy="${fy}" r="58" fill="none" stroke="#ffd0e3" stroke-width="10" stroke-dasharray="14 10" opacity=".8"/>
    <circle cx="${fx + 4}" cy="${fy + 6}" r="42" fill="#5a2e3a" opacity=".15"/><circle cx="${fx}" cy="${fy}" r="40" fill="#ffffff" stroke="#c9a0b0" stroke-width="3"/><circle cx="${fx}" cy="${fy}" r="33" fill="url(#wt)"/>
    ${[14, 22, 29].map((r) => `<circle cx="${fx}" cy="${fy}" r="${r}" fill="none" stroke="#fff" stroke-width="2" opacity=".5"/>`).join('')}<circle cx="${fx}" cy="${fy}" r="10" fill="#ffd6e8" stroke="#c9a0b0" stroke-width="3"/><circle cx="${fx - 3}" cy="${fy - 3}" r="3.5" fill="#fff"/>
    <circle cx="${mx}" cy="${my}" r="30" fill="url(#st)" stroke="#e7b8c8" stroke-width="4"/><circle cx="${mx}" cy="${my}" r="17" fill="#f6e6ee" stroke="#b08898" stroke-width="3"/><circle cx="${mx}" cy="${my}" r="8" fill="#ff8cc4"/>`;
  const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}">${curbs}${dash}${plaza}${roofSvg()}</svg>`);
  // 횡단보도 (실제 위치: z ±18, x ±11) · 스크램블 가운데
  const cwV = await sharp(path.join(R, 'city/city-crosswalk.webp')).resize(Math.round(ROAD * 2), Math.round(ROAD)).png().toBuffer();
  const cwH = await sharp(path.join(R, 'city/city-crosswalk.webp')).rotate(90).resize(Math.round(ROAD), Math.round(ROAD * 2)).png().toBuffer();
  const scr = await sharp(path.join(R, 'city/city-scramble-center.webp')).resize(Math.round(ROAD * 2), Math.round(ROAD * 2)).png().toBuffer();
  const cws = [[0, -18, cwV], [0, 18, cwV], [-11, 0, cwH], [11, 0, cwH]].map(([x, z, b]) => { const [px, py] = P(x, z); return { input: b, left: Math.round(px - (b === cwV ? ROAD : ROAD / 2)), top: Math.round(py - (b === cwV ? ROAD / 2 : ROAD)) }; });
  // 화분 나무·하트 가로등·꽃 화단 (길가 보도, 가게·횡단보도 피해서)
  const tree = await sprite('city/st-tree-pot.webp', 46), lamp = await sprite('city/st-lamp-heart.webp', 44), bed = await sharp(path.join(R, 'city/st-planter.webp')).resize(44).png().toBuffer();
  const rtree = await sprite('nature/tree-round.webp', 64), sak = await sprite('nature/tree-sakura.webp', 64);
  const deco = [];
  const near = (px, py, d) => SHOPS.some(([x, z]) => { const [a, b] = P(x, z); return Math.hypot(a - px, b - py) < d; }) || Math.hypot(px - fx, py - fy) < 80 || Math.hypot(px - mx, py - my) < 50;
  for (let z = -24; z <= 30; z += 6) { if (Math.abs(z) < 6 || Math.abs(Math.abs(z) - 18) < 3) continue; for (const sd of [-1, 1]) { const [px, py] = P(sd * 4.3, z); if (near(px, py, 60)) continue; const b = (z / 6) % 2 ? tree : lamp; deco.push({ input: b, left: Math.round(px - 12), top: Math.round(py - 40) }); } }
  for (let x = -17; x <= 17; x += 5) { if (Math.abs(x) < 6 || Math.abs(Math.abs(x) - 11) < 2.5) continue; for (const sd of [-1, 1]) { const [px, py] = P(x, sd * 4.3); if (near(px, py, 60)) continue; deco.push({ input: Math.abs(x) % 2 ? bed : tree, left: Math.round(px - 20), top: Math.round(py - (sd < 0 ? 34 : 20)) }); } }
  for (let z = -25; z <= 30; z += 4.2) for (const x of [-25.5, -21.5, 21.5, 25.5]) { if (Math.abs(z) < 5.6) continue; const [px, py] = P(x + ((z * 7) % 2), z); deco.push({ input: (Math.round(z) + x) % 3 === 0 ? sak : rtree, left: Math.round(px - 28), top: Math.round(py - 56) }); }
  deco.sort((a, b) => a.top - b.top);
  const comp = await sharp(walk).composite([{ input: Buffer.from(lawnSvg) }, { input: roads }, ...cws, { input: scr, left: Math.round(cx - ROAD), top: Math.round(cy - ROAD) }, { input: svg }, ...deco,
    { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}"><rect width="${W}" height="${W}" fill="#fff" opacity=".16"/></svg>`) }]).png().toBuffer();
  await sharp(comp).webp({ quality: 74, effort: 6 }).toFile(OUT);
  const m = await sharp(OUT).metadata(); console.log('ok', OUT, m.width, m.height, (require('fs').statSync(OUT).size / 1024).toFixed(1) + 'KB');
})();
