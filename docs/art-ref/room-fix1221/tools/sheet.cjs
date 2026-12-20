// 360×640 수정 전/후 시트 — 8칸 방 + 처음 방 바닥 소품(bed_heart 0,0 · rug_heart 1,6)을 room2d 앵커 공식대로 근사 배치
// node sheet.cjs <beforeDir> <publicRoom2dDir> <out.png> [cropX cropY cropW]
const sharp = require('sharp'), path = require('path');
const [bd, pd, out, cx = 120, cy = 180, cw = 720] = process.argv.slice(2).map((v, i) => i > 2 ? +v : v);
const O = [511, 525], L = [-50.3, 27.45], R = [50.3, 27.45];
const P = (a, b) => [O[0] + a * L[0] + b * R[0], O[1] + a * L[1] + b * R[1]];
async function room(dir, shellName) {
  const comp = [];
  for (const [id, x, z, w, d] of [['rug_heart', 1, 6, 2, 2], ['bed_heart', 0, 0, 3, 2]]) {
    const f = path.join(dir, dir === pd ? 'props' : '', id + '.webp'); const m = await sharp(f).metadata();
    const pw = (w + d) * 50.3, ph = Math.round(m.height * pw / m.width); const v = P(z + d, x + w);
    comp.push({ input: await sharp(f).resize(Math.round(pw), ph).png().toBuffer(), left: Math.round(v[0] - pw * d / (w + d)), top: Math.round(v[1] - ph) });
  }
  return sharp(path.join(dir, shellName)).composite(comp).png().toBuffer();
}
(async () => {
  const ch = Math.round(cw * 300 / 360);
  const crop = async (b) => sharp(b).extract({ left: cx, top: cy, width: cw, height: ch }).resize(360, 300).png().toBuffer();
  const A = await crop(await room(bd, 'room-shell-ribbon-pink.webp')), B = await crop(await room(pd, 'room-shell-ribbon-pink.webp'));
  const lab = (t, y) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="360" height="20"><text x="8" y="15" font-family="Malgun Gothic" font-size="13" font-weight="bold" fill="#fff">${t}</text></svg>`);
  await sharp({ create: { width: 360, height: 640, channels: 4, background: '#1a1a1a' } }).composite([
    { input: lab('수정 전'), left: 0, top: 0 }, { input: A, left: 0, top: 20 },
    { input: lab('수정 후'), left: 0, top: 320 }, { input: B, left: 0, top: 340 }]).png().toFile(out);
})();
