// 🗺 힐링캠프 큰 지도 바탕 → public/map/bg-camp.webp (1024, 2팀 가이드: x −13.95~16.75, z −17.5~13.2, 1칸 33.36px, 위 = −z)
// 실제 캠프 그림(public/camp·nature: 온천·텐트·해먹·매점·통나무·모닥불·나무) 재사용 + 잔디·흙길·호수. 글자 없음
const sharp = require('sharp'), path = require('path');
const R = path.resolve(__dirname, '../../../../public'), U = 1024 / 30.7, X0 = -13.95, Z0 = -17.5, W = 1024;
const P = (x, z) => [(x - X0) * U, (z - Z0) * U];
const [cx, cy] = P(0, 0), RIN = 9 * U, ROUT = 18.3 * U;
const SPOT = { star: P(-1, -10.5), base: P(-6.5, -4.5), ham: P(8, -5), fish: P(9.6, 3), shop: P(-6.8, 6.2), onsen: P(-9, 0.85) };
const sp = async (f, opt) => sharp(path.join(R, f)).resize(opt).png().toBuffer();
(async () => {
  const OUT = process.argv[2]; let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const path_ = (a, b, bend) => { const mx = (a[0] + b[0]) / 2 + bend[0], my = (a[1] + b[1]) / 2 + bend[1]; return `M${a[0]} ${a[1]} Q${mx} ${my} ${b[0]} ${b[1]}`; };
  const paths = [[SPOT.star, [0, 0]], [SPOT.base, [20, -30]], [SPOT.ham, [-10, -40]], [[SPOT.fish[0] - 110, SPOT.fish[1]], [0, 30]], [SPOT.shop, [-30, 10]], [SPOT.onsen, [10, 20]]].map(([p, bd]) => path_([cx, cy], p, bd));
  let tufts = ''; for (let i = 0; i < 260; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * ROUT, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; tufts += `<path d="M${x.toFixed(0)} ${y.toFixed(0)} l3 -8 3 8 M${(x + 7).toFixed(0)} ${y.toFixed(0)} l2 -6 2 6" stroke="${r < RIN ? '#8cc46a' : '#5a9a4e'}" stroke-width="2" fill="none" opacity=".7"/>`; }
  let flowers = ''; for (let i = 0; i < 70; i++) { const a = rnd() * 6.283, r = RIN * (.55 + rnd() * .5), x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; flowers += ''; }
  const [sx, sy] = SPOT.star, [fx, fy] = SPOT.fish;
  let rocks = ''; for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283, x = fx + Math.cos(a) * 116, y = fy + Math.sin(a) * 112; rocks += `<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${12 + (i % 3) * 3}" ry="10" fill="#b6a8b8" stroke="#6a5a6e" stroke-width="2"/>`; }
  let stars = ''; for (let i = 0; i < 18; i++) { const a = rnd() * 6.283, r = rnd() * 70, x = sx + Math.cos(a) * r, y = sy + Math.sin(a) * r; stars += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${1.5 + rnd() * 2}" fill="#fff6c8"/>`; }
  const base = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}"><defs>
    <radialGradient id="mead" cx="${cx / W}" cy="${cy / W}" r="${ROUT / W}" gradientUnits="objectBoundingBox"><stop offset="0" stop-color="#b8e09a"/><stop offset=".5" stop-color="#9ccf80"/><stop offset="1" stop-color="#78b266"/></radialGradient>
    <radialGradient id="lake" cx=".42" cy=".4" r=".7"><stop offset="0" stop-color="#9fe0ff"/><stop offset=".6" stop-color="#4aa6e0"/><stop offset="1" stop-color="#2a6ab0"/></radialGradient>
    <radialGradient id="glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffe9a0" stop-opacity=".8"/><stop offset="1" stop-color="#ffe9a0" stop-opacity="0"/></radialGradient></defs>
    <rect width="${W}" height="${W}" fill="#3f7a4a"/>
    <circle cx="${cx}" cy="${cy}" r="${ROUT}" fill="url(#mead)" stroke="#4e8a50" stroke-width="6"/>
    <circle cx="${cx}" cy="${cy}" r="${RIN}" fill="#c4e8a8" opacity=".75"/><circle cx="${cx}" cy="${cy}" r="${RIN}" fill="none" stroke="#e6f6c8" stroke-width="5" stroke-dasharray="3 14" stroke-linecap="round"/>
    ${tufts}${flowers}
    ${paths.map((d) => `<path d="${d}" stroke="#b08a5e" stroke-width="34" fill="none" stroke-linecap="round"/><path d="${d}" stroke="#e8cc9a" stroke-width="24" fill="none" stroke-linecap="round"/>`).join('')}
    <circle cx="${sx}" cy="${sy}" r="86" fill="#6a78b8" opacity=".35"/><circle cx="${sx}" cy="${sy}" r="86" fill="none" stroke="#c8d0ff" stroke-width="3" stroke-dasharray="6 8"/>${stars}
    <rect x="${sx - 40}" y="${sy + 12}" width="80" height="44" rx="8" fill="#ff8cc4" stroke="#7a3a5a" stroke-width="3" transform="rotate(-8 ${sx} ${sy + 34})"/><path d="M${sx - 36} ${sy + 26} h72 M${sx - 36} ${sy + 40} h72" stroke="#fff" stroke-width="4" opacity=".7" transform="rotate(-8 ${sx} ${sy + 34})"/>
    <ellipse cx="${fx}" cy="${fy}" rx="116" ry="112" fill="url(#lake)" stroke="#2a5a8a" stroke-width="4"/>${[40, 70, 95].map((r) => `<ellipse cx="${fx + 10}" cy="${fy + 6}" rx="${r}" ry="${r * .9}" fill="none" stroke="#fff" stroke-width="2" opacity=".3"/>`).join('')}${rocks}
    ${[SPOT.base, SPOT.ham, SPOT.shop].map(([x, y]) => `<ellipse cx="${x}" cy="${y + 4}" rx="46" ry="34" fill="#d9bf94" stroke="#a88a60" stroke-width="3"/>`).join('')}<circle cx="${cx}" cy="${cy}" r="110" fill="url(#glow)"/><circle cx="${cx}" cy="${cy}" r="56" fill="#d9b88a" stroke="#9a7a50" stroke-width="3"/>
    ${Array.from({ length: 10 }, (_, i) => { const a = i / 10 * 6.283; return `<ellipse cx="${(cx + Math.cos(a) * 34).toFixed(0)}" cy="${(cy + Math.sin(a) * 30).toFixed(0)}" rx="10" ry="8" fill="#b0a0a8" stroke="#5a4a50" stroke-width="2"/>`; }).join('')}</svg>`;
  // 소품 (밑동을 자리 좌표에)
  const at = (b, x, y, w, h, ax = .5, ay = .85) => ({ input: b, left: Math.round(x - w * ax), top: Math.round(y - h * ay) });
  const tent = await sp('camp/camp-tent.webp', { width: 104 }), ham = await sp('camp/hammock.webp', { width: 120 }), shop = await sp('camp/camp-shop-sora.webp', { height: 104 });
  const onsen = await sp('camp/onsen.webp', { width: 150 }), dock = await sp('camp/camp-dock.webp', { width: 110 }), log = await sp('camp/camp-log-seat.webp', { width: 66 }), fire = await sp('camp/camp-fire-1.webp', { height: 58 });
  const pine = await sp('nature/tree-pine.webp', { height: 78 }), round = await sp('nature/tree-round.webp', { height: 70 }), sak = await sp('nature/tree-sakura.webp', { height: 70 }), bush = await sp('nature/bush.webp', { width: 44 });
  const items = [];
  const near = (x, y, d) => Object.entries(SPOT).some(([k, [a, b]]) => Math.hypot(a - x, b - y) < (k === "fish" ? 175 : d)) || Math.hypot(cx - x, cy - y) < RIN * .55;
  for (let i = 0; i < 420 && items.length < 90; i++) { const x = rnd() * W, y = rnd() * W, r = Math.hypot(x - cx, y - cy); if (r < RIN + 30 || near(x, y, 120)) continue; const inRing = r < ROUT - 20; if (inRing && rnd() < .55) continue;
    const b = r > ROUT ? pine : [pine, round, sak, bush][Math.floor(rnd() * 4)]; items.push(at(b, x, y, b === bush ? 44 : 60, b === pine ? 78 : 70)); }
  for (const [dx, dy] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) { const [x, y] = P(dx, dy); items.push(at(log, x, y, 66, 30, .5, .5)); }
  
  const up = (p, d) => [p[0], p[1] - d]; items.push(at(tent, ...up(SPOT.base, 34), 104, 86), at(ham, ...up(SPOT.ham, 30), 120, 120), at(shop, ...up(SPOT.shop, 36), 90, 104), at(onsen, ...SPOT.onsen, 150, 112, .5, .5), at(dock, fx - 112, fy + 8, 110, 59, .5, .5));
  items.sort((a, b) => a.top - b.top);
  const day = await sharp(Buffer.from(base)).composite(items).png().toBuffer();
  // 🌙 밤: 남색 곱하기 → 불빛은 더하기(screen)
  const night = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}"><rect width="${W}" height="${W}" fill="#6474ac"/></svg>`);
  const [tx, ty] = SPOT.base, [ox, oy] = SPOT.onsen, [hx, hy] = SPOT.ham, [shx, shy] = SPOT.shop;
  let bulbs = '', wire = ''; const N = 9, RR = 178;
  for (let i = 0; i < N; i++) { const a0 = i / N * 6.283 - 1.2, a1 = (i + 1) / N * 6.283 - 1.2; const p0 = [cx + Math.cos(a0) * RR, cy + Math.sin(a0) * RR], p1 = [cx + Math.cos(a1) * RR, cy + Math.sin(a1) * RR]; const m = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2 + 26];
    wire += `<path d="M${p0[0].toFixed(0)} ${p0[1].toFixed(0)} Q${m[0].toFixed(0)} ${m[1].toFixed(0)} ${p1[0].toFixed(0)} ${p1[1].toFixed(0)}" stroke="#2a2018" stroke-width="2" fill="none"/><circle cx="${p0[0].toFixed(0)}" cy="${p0[1].toFixed(0)}" r="5" fill="#5a3a24"/>`;
    for (let k = 1; k < 7; k++) { const t = k / 7, x = (1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * m[0] + t * t * p1[0], y = (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * m[1] + t * t * p1[1]; bulbs += `<circle cx="${x.toFixed(1)}" cy="${(y + 3).toFixed(1)}" r="4" fill="${['#ffd86a', '#ff8cc4', '#fff2b8', '#9fe0ff'][(i + k) % 4]}"/>`; } }
  let flies = ''; for (let i = 0; i < 46; i++) { const a = rnd() * 6.283, r = RIN * (.4 + rnd() * 1.3), x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; flies += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="2.4" fill="#fff6a0"/>`; }
  const glow = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}"><defs><radialGradient id="fg"><stop offset="0" stop-color="#ffb060" stop-opacity=".95"/><stop offset=".45" stop-color="#ff8a3a" stop-opacity=".35"/><stop offset="1" stop-color="#ff8a3a" stop-opacity="0"/></radialGradient>
    <radialGradient id="wg"><stop offset="0" stop-color="#ffd08a" stop-opacity=".7"/><stop offset="1" stop-color="#ffd08a" stop-opacity="0"/></radialGradient><radialGradient id="cg"><stop offset="0" stop-color="#8ff0e0" stop-opacity=".55"/><stop offset="1" stop-color="#8ff0e0" stop-opacity="0"/></radialGradient>
    <filter id="bl" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter></defs>
    <circle cx="${cx}" cy="${cy}" r="250" fill="url(#fg)"/><circle cx="${tx}" cy="${ty - 20}" r="80" fill="url(#wg)"/><circle cx="${shx}" cy="${shy - 40}" r="80" fill="url(#wg)"/><circle cx="${hx}" cy="${hy - 30}" r="60" fill="url(#wg)"/><circle cx="${ox}" cy="${oy}" r="100" fill="url(#cg)"/>
    <ellipse cx="${fx + 30}" cy="${fy - 30}" rx="22" ry="20" fill="#fff8d8" opacity=".75"/><g filter="url(#bl)">${bulbs}${flies}</g>${bulbs}</svg>`);
  const top = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}">${wire}</svg>`);
  const comp = await sharp(day).composite([{ input: night, blend: 'multiply' }, ...(await Promise.all([[tent, up(SPOT.base, 34), 104, 86], [ham, up(SPOT.ham, 30), 120, 120], [shop, up(SPOT.shop, 36), 90, 104]].map(async ([b, p, w, h]) => at(await sharp(b).linear([.86, .86, .94], [0, 0, 6]).png().toBuffer(), ...p, w, h)))), { input: top }, { input: glow, blend: 'screen' }, at(fire, cx, cy + 6, 44, 58, .5, .8),
    { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}"><rect width="${W}" height="${W}" fill="#c8d0f0" opacity=".1"/></svg>`) }]).modulate({ saturation: .9 }).png().toBuffer();
  await sharp(comp).webp({ quality: 74, effort: 6 }).toFile(OUT);
  console.log('ok', OUT, (require('fs').statSync(OUT).size / 1024).toFixed(1) + 'KB');
})();
