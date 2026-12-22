// 화장대 견본 비교 시트: ① 기존 화장대 3종과 나란히(원래 크기) ② 8칸 방에 놓은 모습 — 앞·뒤집기(이 그림은 뒷모습 그림이 없어 2방향, neon_vanity 와 같음)
// 실루엣 비교용 ③ 검은 그림자 시트도 만듦
// node room-sheet.cjs <propsDir> <newVanity.webp> <shell.webp> <outPrefix>
const sharp = require('sharp'), path = require('path');
const [PD, NV, SHELL, OUT] = process.argv.slice(2);
const O = [511, 525], L = [-50.3, 27.45], R = [50.3, 27.45], P = (a, b) => [O[0] + a * L[0] + b * R[0], O[1] + a * L[1] + b * R[1]];
const label = (t, w, col = '#222') => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="26"><text x="6" y="19" font-family="Malgun Gothic" font-size="16" font-weight="bold" fill="${col}">${t}</text></svg>`);
(async () => {
  // ① 나란히 (할리우드 화장대 바로 옆)
  const list = [['wx_vanity_gold', '기존 골드 화장대'], ['vanity_hollywood', '기존 할리우드 (코인 600)'], ['neon_vanity', '기존 네온 화장대'], [NV, '새 라인스톤 3면 거울 화장대']];
  const c = []; let x = 0;
  for (const [f, t] of list) { const file = f.includes('/') || f.includes('\\') ? f : path.join(PD, f + '.webp'); const im = await sharp(file).png().toBuffer(); const m = await sharp(im).metadata();
    c.push({ input: label(t, 360, f === NV ? '#c0136a' : '#222'), left: x, top: 0 }, { input: im, left: x + Math.round((360 - m.width) / 2), top: 30 + 490 - m.height }); x += 360; }
  await sharp({ create: { width: x, height: 530, channels: 4, background: '#e9e6ea' } }).composite(c).png().toFile(OUT + '-vs-existing.png');
  // ③ 실루엣만 (검은 그림자) — 할리우드 vs 새 화장대
  const sil = async (f) => { const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); for (let i = 0; i < data.length; i += 4) { data[i] = data[i + 1] = data[i + 2] = 30; } return { b: await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer(), h: info.height, w: info.width }; };
  const s1 = await sil(path.join(PD, 'vanity_hollywood.webp')), s2 = await sil(NV);
  await sharp({ create: { width: 720, height: 530, channels: 4, background: '#f4f2f5' } }).composite([{ input: label('실루엣: 기존 할리우드', 360), left: 0, top: 0 }, { input: s1.b, left: Math.round((360 - s1.w) / 2), top: 520 - s1.h }, { input: label('실루엣: 새 3면 거울', 360, '#c0136a'), left: 360, top: 0 }, { input: s2.b, left: 360 + Math.round((360 - s2.w) / 2), top: 520 - s2.h }]).png().toFile(OUT + '-silhouette.png');
  // ② 방 (칸 2×1) — 앞 = 뒷벽(오른쪽 벽) 앞 x=2 z=0 · 뒤집기 = 왼쪽 벽 앞 x=0 z=2 — room2d 앵커 공식: 너비 (w+d)×50.3, 앵커 = 자리 마름모 앞 꼭짓점
  const room = async (file, flip) => { const m = await sharp(file).metadata(); const w = 2, d = 1, pw = (w + d) * 50.3, ph = Math.round(m.height * pw / m.width);
    let im = sharp(file).resize(Math.round(pw), ph); if (flip) im = im.flop(); im = await im.png().toBuffer();
    const [cw, cd] = flip ? [d, w] : [w, d], [gx, gz] = flip ? [0, 2] : [2, 0], v = P(gz + cd, gx + cw), ax = flip ? pw * cw / (cw + cd) : pw * cd / (cw + cd);
    const out = await sharp(SHELL).composite([{ input: im, left: Math.round(v[0] - ax), top: Math.round(v[1] - ph) }]).png().toBuffer();
    return sharp(out).extract({ left: 130, top: 230, width: 760, height: 614 }).resize(360, 291).png().toBuffer(); };
  const cells = [[path.join(PD, 'wx_vanity_gold.webp'), false, '기존 골드 화장대'], [path.join(PD, 'vanity_hollywood.webp'), false, '기존 할리우드 화장대'], [NV, false, '새 화장대 · 앞'], [NV, true, '새 화장대 · 뒤집기']];
  const c2 = []; x = 0;
  for (const [f, fl, t] of cells) { c2.push({ input: label(t, 360, f === NV ? '#c0136a' : '#222'), left: x, top: 0 }, { input: await room(f, fl), left: x, top: 28 }); x += 360; }
  await sharp({ create: { width: x, height: 320, channels: 4, background: '#e9e6ea' } }).composite(c2).png().toFile(OUT + '-in-room.png');
})();
