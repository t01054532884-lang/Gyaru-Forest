// 🗺 마을 큰 지도 바탕 → public/map/bg-village.webp (1024, 2팀 가이드 좌표: x −29~29, z −26.5~31.5, 1칸 17.655px, 위 = −z)
// 실제 마을 바닥 그림(public/city: 분홍 벽돌 보도·아스팔트·횡단보도·스크램블·화분·하트 가로등)을 줄여 재사용 + 위에서 본 작은 지붕. 글자 없음
// node village.cjs <out.webp>
const sharp = require('sharp'), path = require('path');
const R = path.resolve(__dirname, '../../../../public'), U = 1024 / 58, X0 = -29, Z0 = -26.5;
const P = (x, z) => [(x - X0) * U, (z - Z0) * U];
const ROAD = 3 * U; // 길 반폭 (x −3~3, z −3~3)
const [cx, cy] = P(0, 0);
const SHOPS = [[-13.5, -18, '#2a2230', '#ff3d97'], [-7.5, -18, '#3a2f5a', '#b07cff'], [11.5, -19.5, '#4a3a34', '#ffb03a'], [8, -9, '#2e3a40', '#40e0d0'], [14.5, -9, '#3a2a2a', '#ff7a3c'],
  [8, 12.5, '#e9e6ee', '#ff5aa8'], [14.5, 12.5, '#1e1a22', '#ff2d8a'], [-14, 15, '#3a2436', '#ff6fb8'], [-14.5, 24.5, '#ff4f9e', '#fff0f6'], [13, 24, '#5a5560', '#ffd84d']];
async function tile(file, w, h, W, H, rot = 0) {
  let t = sharp(path.join(R, file)); if (rot) t = t.rotate(rot); const b = await t.resize(w, h).png().toBuffer();
  const c = []; for (let y = 0; y < H; y += h) for (let x = 0; x < W; x += w) c.push({ input: b, left: x, top: y });
  return sharp({ create: { width: W, height: H, channels: 4, background: '#0000' } }).composite(c).png().toBuffer();
}
const sprite = async (file, h) => sharp(path.join(R, file)).resize({ height: h }).png().toBuffer();
let BS = 7; const brnd = () => (BS = (BS * 16807) % 2147483647) / 2147483647;
function bld(cxp, cyp, w, d, fh, wall, neon, simple = true) {
  // 지붕 윗면 가운데 = (cxp, cyp)  · 앞면은 아래(남쪽)로 fh
  const l = cxp - w / 2, t = cyp - d / 2, f = t + d;
  let win = ''; const rows = Math.max(1, Math.floor((fh - 10) / 13)), cols = Math.max(2, Math.floor(w / 15));
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) win += `<rect x="${(l + 6 + c * (w - 12) / cols).toFixed(1)}" y="${(f + 6 + r * 13).toFixed(1)}" width="${((w - 12) / cols - 4).toFixed(1)}" height="7" rx="1" fill="${brnd() < .6 ? '#ffe9b8' : '#8a90b0'}" opacity=".85"/>`;
  let bumps = ''; for (let i = 0; i <= 8; i++) bumps += `${i ? 'Q' : 'M'}${(l + 4 + i * (w - 8) / 8 - (i ? (w - 8) / 16 : 0)).toFixed(1)} ${(f - 2 + (i ? 6 : 0)).toFixed(1)} ${i ? (l + 4 + i * (w - 8) / 8).toFixed(1) + ' ' + (f - 2).toFixed(1) : ''}`;
  return `<path d="M${l + 6} ${f + fh} L${l + w + 14} ${f + fh} L${l + w + 14} ${t + 14} L${l + w} ${t}Z" fill="#2a1e34" opacity=".16"/>
    <rect x="${l}" y="${f}" width="${w}" height="${fh}" fill="${wall}" stroke="#1a1420" stroke-width="2"/>${win}
    <rect x="${l}" y="${f + fh - 7}" width="${w}" height="7" fill="${neon}" opacity=".9"/><rect x="${l + w / 2 - 6}" y="${f + fh - 12}" width="12" height="12" fill="#1a1420"/>
    <rect x="${l}" y="${t}" width="${w}" height="${d}" fill="${wall}" stroke="#1a1420" stroke-width="2"/>
    <rect x="${l + 4}" y="${t + 4}" width="${w - 8}" height="${d - 5}" rx="7" fill="url(#snow)"/>
    <path d="${bumps}" fill="none" stroke="#f6f8ff" stroke-width="6" stroke-linecap="round"/>
    <rect x="${l + 3}" y="${t + d * .55}" width="${w - 6}" height="${d * .45 - 1}" fill="#c9d4f0" opacity=".35"/>
    ${simple ? `<rect x="${l + w - 18}" y="${t + 6}" width="12" height="9" rx="2" fill="#b8bccc" stroke="#1a1420" stroke-width="1.5"/><rect x="${l + w - 17}" y="${t + 5}" width="10" height="3" fill="#fff"/>${Array.from({ length: 8 }, (_, i) => `<path d="M${l + 2 + i * (w - 4) / 8} ${f + fh - 14} h${(w - 4) / 8} v7 a${(w - 4) / 16} 3.5 0 0 1 ${-(w - 4) / 8} 0Z" fill="${i % 2 ? '#fff' : neon}" stroke="#1a1420" stroke-width="1"/>`).join('')}<rect x="${l + w * .22}" y="${f + 2}" width="${w * .56}" height="8" rx="3" fill="${neon}" filter="url(#glow)"/>` : ((brnd() < .45 ? `<rect x="${l + 6}" y="${t + 6}" width="${w - 12}" height="${Math.min(16, d * .35)}" rx="2" fill="#1a1420"/><rect x="${l + 9}" y="${t + 9}" width="${w - 18}" height="${Math.min(10, d * .35 - 6)}" rx="2" fill="${neon}" opacity=".85" filter="url(#glow)"/>` : '') + `<rect x="${l + w - 7}" y="${f + 4}" width="5" height="${fh - 12}" rx="2" fill="${neon}" filter="url(#glow)"/>`)}
    <path d="M${l} ${f} H${l + w}" stroke="#f6f8ff" stroke-width="3"/>`;
}
const BDEFS = `<defs><linearGradient id="snow" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#eef2fc"/><stop offset="1" stop-color="#cdd6ee"/></linearGradient><filter id="glow" x="-50%" y="-100%" width="200%" height="300%"><feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;
function roofSvg() { return BDEFS + SHOPS.map(([x, z, wall, neon]) => { const [px, py] = P(x, z); return bld(px, py, 86, 58, 26, wall, neon, true); }).join(''); }
function fillers(mx0, mx1, W, cy) {
  const pal = [['#3a3a46', '#ff3d97'], ['#24222c', '#40e0d0'], ['#4a4458', '#b07cff'], ['#5a5866', '#ff9ad0'], ['#2e2a3a', '#ffd84d'], ['#6a6474', '#ff3d97']];
  let s = '';
  for (const [x0, x1] of [[6, mx0 - 12], [mx1 + 12, W - 6]]) {
    for (const band of [[4, cy - 3 * U - 14], [cy + 3 * U + 14, W - 4]]) {
      let y = band[0] + 4; let k = 0;
      while (y < band[1] - 40) { const d = 34 + Math.floor(brnd() * 18), fh = 30 + Math.floor(brnd() * 34); if (y + d + fh > band[1]) break;
        let x = x0; while (x < x1 - 40) { const w = Math.min(x1 - x, 52 + Math.floor(brnd() * 34)); const [wall, neon] = pal[(k++) % pal.length]; s += bld(x + w / 2, y + d / 2, w - 6, d, fh, wall, neon, false); x += w; }
        y += d + fh + 10; }
    }
  }
  return s;
}
(async () => {
  const OUT = process.argv[2], W = 1024;
  const [mx0] = P(-18, 0), [mx1] = P(18, 0); // 마을 범위 (가이드 진한 칸 바깥 = 잔디)
  const walk = await tile('city/city-sidewalk.webp', 128, 128, W, W);
  const asph = await tile('city/city-asphalt.webp', 120, 120, W, W);
  const lawnSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}">${BDEFS}${fillers(mx0, mx1, W, cy)}</svg>`;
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
  let drift = ''; BS = 41; for (let i = 0; i < 90; i++) { const v = brnd() < .5, t0 = brnd() * W, sd = brnd() < .5 ? -1 : 1, x = v ? cx + sd * (ROAD + 12) : t0, y = v ? t0 : cy + sd * (ROAD + 12); if (Math.abs((v ? y : x) - (v ? cy : cx)) < ROAD + 20) continue; drift += `<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${v ? 6 : 14 + brnd() * 10}" ry="${v ? 14 + brnd() * 10 : 6}" fill="#fbfcff" opacity=".9"/>`; }
  const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}">${curbs}${drift}${dash}${plaza}${roofSvg()}</svg>`);
  // 횡단보도 (실제 위치: z ±18, x ±11) · 스크램블 가운데
  const cwV = await sharp(path.join(R, 'city/city-crosswalk.webp')).resize(Math.round(ROAD * 2), Math.round(ROAD)).png().toBuffer();
  const cwH = await sharp(path.join(R, 'city/city-crosswalk.webp')).rotate(90).resize(Math.round(ROAD), Math.round(ROAD * 2)).png().toBuffer();
  const scr = await sharp(path.join(R, 'city/city-scramble-center.webp')).resize(Math.round(ROAD * 2), Math.round(ROAD * 2)).png().toBuffer();
  const cws = [[0, -18, cwV], [0, 18, cwV], [-11, 0, cwH], [11, 0, cwH]].map(([x, z, b]) => { const [px, py] = P(x, z); return { input: b, left: Math.round(px - (b === cwV ? ROAD : ROAD / 2)), top: Math.round(py - (b === cwV ? ROAD / 2 : ROAD)) }; });
  // 화분 나무·하트 가로등·꽃 화단 (길가 보도, 가게·횡단보도 피해서)
  const tree = await sprite('city/st-tree-pot-snow.webp', 46), lamp = await sprite('city/st-lamp-heart-snow.webp', 44), bed = await sharp(path.join(R, 'city/st-planter-snow.webp')).resize(44).png().toBuffer();
  const rtree = await sprite('nature/tree-round.webp', 64), sak = await sprite('nature/tree-sakura.webp', 64);
  const deco = [];
  const near = (px, py, d) => SHOPS.some(([x, z]) => { const [a, b] = P(x, z); return Math.hypot(a - px, b - py) < d; }) || Math.hypot(px - fx, py - fy) < 80 || Math.hypot(px - mx, py - my) < 50;
  for (let z = -24; z <= 30; z += 6) { if (Math.abs(z) < 6 || Math.abs(Math.abs(z) - 18) < 3) continue; for (const sd of [-1, 1]) { const [px, py] = P(sd * 4.3, z); if (near(px, py, 60)) continue; const b = (z / 6) % 2 ? tree : lamp; deco.push({ input: b, left: Math.round(px - 12), top: Math.round(py - 40) }); } }
  for (let x = -17; x <= 17; x += 5) { if (Math.abs(x) < 6 || Math.abs(Math.abs(x) - 11) < 2.5) continue; for (const sd of [-1, 1]) { const [px, py] = P(x, sd * 4.3); if (near(px, py, 60)) continue; deco.push({ input: Math.abs(x) % 2 ? bed : tree, left: Math.round(px - 20), top: Math.round(py - (sd < 0 ? 34 : 20)) }); } }
  deco.sort((a, b) => a.top - b.top);
  const comp = await sharp(walk).composite([{ input: Buffer.from(lawnSvg) }, { input: roads }, ...cws, { input: scr, left: Math.round(cx - ROAD), top: Math.round(cy - ROAD) }, { input: svg }, ...deco,
    { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}"><rect width="${W}" height="${W}" fill="#fff" opacity=".14"/></svg>`) }]).modulate({ saturation: .85 }).png().toBuffer();
  await sharp(comp).webp({ quality: 74, effort: 6 }).toFile(OUT);
  const m = await sharp(OUT).metadata(); console.log('ok', OUT, m.width, m.height, (require('fs').statSync(OUT).size / 1024).toFixed(1) + 'KB');
})();
