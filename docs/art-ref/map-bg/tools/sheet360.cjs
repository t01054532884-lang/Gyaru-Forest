// 폰 크기(360px) 검수 시트: 그대로 · 가이드 아이콘 자리(검정 원 40px, 둘레 60px) 겹침 · 1024 겹침
// node sheet360.cjs <village|camp> <out.png>
const sharp = require('sharp'), path = require('path');
const [K, OUT] = process.argv.slice(2), R = path.resolve(__dirname, '../../../../public');
const G = K === 'village' ? { x0: -29, z0: -26.5, n: 58, pins: [[-13.5, -18], [-7.5, -18], [11.5, -19.5], [8, -9], [14.5, -9], [-4.6, 7.4], [8, 12.5], [14.5, 12.5], [-14, 15], [-7, 15], [-14.5, 24.5], [13, 24]] }
  : { x0: -13.95, z0: -17.5, n: 30.7, pins: [[-1, -10.5], [-6.5, -4.5], [8, -5], [0, 0], [9.6, 3], [-6.8, 6.2]] };
(async () => {
  const U = 1024 / G.n, P = (x, z) => [(x - G.x0) * U, (z - G.z0) * U];
  const ov = (sc) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${1024 * sc}" height="${1024 * sc}">${G.pins.map(([x, z], i) => { const [a, b] = P(x, z).map((v) => v * sc);
    return `<circle cx="${a}" cy="${b}" r="${60 * sc}" fill="none" stroke="#ff2d8a" stroke-width="${Math.max(1, 3 * sc)}" stroke-dasharray="${6 * sc} ${4 * sc}"/><circle cx="${a}" cy="${b}" r="${20 * sc}" fill="#111" stroke="#fff" stroke-width="${Math.max(1, 3 * sc)}"/><circle cx="${a + 26 * sc}" cy="${b + 20 * sc}" r="${12 * sc}" fill="#ffd9c4" stroke="#fff" stroke-width="${Math.max(1, 2 * sc)}"/><rect x="${a - 34 * sc}" y="${b + 24 * sc}" width="${68 * sc}" height="${14 * sc}" rx="${4 * sc}" fill="#111" opacity=".8"/>`; }).join('')}</svg>`);
  const map = path.join(R, `map/bg-${K}.webp`), s = 360 / 1024;
  const small = await sharp(map).resize(360).png().toBuffer();
  const smallOv = await sharp(small).composite([{ input: ov(s) }]).png().toBuffer();
  const bigOv = await sharp(await sharp(map).composite([{ input: ov(1) }]).png().toBuffer()).resize(740).png().toBuffer();
  const T = (t, x, y) => ({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="740" height="24"><text x="0" y="17" font-family="Malgun Gothic" font-size="15" font-weight="bold" fill="#333">${t}</text></svg>`), left: x, top: y });
  await sharp({ create: { width: 1500, height: 790, channels: 4, background: '#f4f2f6' } }).composite([T('폰 크기 360px', 10, 8), { input: small, left: 10, top: 36 }, T('360px + 가이드 아이콘 자리 (검정 40px · 점선 둘레 60px · 얼굴 · 글씨 띠)', 10, 404), { input: smallOv, left: 10, top: 430 },
    T('1024 원본 + 아이콘 자리', 390, 8), { input: bigOv, left: 390, top: 36 }]).png().toFile(OUT);
  console.log('ok', OUT);
})();
