// 시범 한 벌 시트: 전신(옛 비율 / 3팀 머리 0.75·다리 1.1) + 얼굴 확대 + 색 바꾸기, 기준 그림 옆 — node sheet1.cjs out.png
const path = require('path'); const { compose } = require('./compose.cjs'); const sharp = require('sharp');
const REF = path.resolve(__dirname, '../../../../plan/ref-51/4-style-intro.webp');
const lab = (t, w, sz = 18, bg) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${sz + 12}">${bg ? `<rect width="${w}" height="${sz + 12}" rx="6" fill="${bg}"/>` : ''}<text x="${bg ? 8 : 0}" y="${sz + 2}" font-family="Malgun Gothic" font-size="${sz}" font-weight="bold" fill="${bg ? '#fff' : '#3a1a2a'}">${t}</text></svg>`);
const onBg = async (b, bg = '#fff4f9') => { const m = await sharp(b).metadata(); return sharp({ create: { width: m.width, height: m.height, channels: 4, background: bg } }).composite([{ input: b }]).png().toBuffer(); };
const OUTFIT = [['shoes-ribbon1', '#ff4f98'], ['bottom-frill1', '#ff4f98'], ['top-corset1', '#ff3f8e']];
(async () => {
  const OUT = process.argv[2], C = [], put = (input, left, top) => C.push({ input, left, top }); let y = 14; const Wd = 1700;
  put(lab('기획 51 시범 한 벌 — 4-style-intro 핑크 트윈테일 기준 · 새 얼굴형·눈 · 트윈테일 · 코르셋·프릴 치마·하트 초커·링 귀걸이·리본 통굽 · 자체 SVG (크레딧 0)', Wd, 17), 20, y); y += 40;
  const row = async (title, items) => { put(lab(title, Wd - 40, 17, '#ff2d8a'), 20, y); y += 36; let x = 20, hm = 0; for (const [t, b] of items) { const m = await sharp(b).metadata(); put(lab(t, Math.max(m.width, 100), 14), x, y); put(b, x, y + 24); x += m.width + 14; hm = Math.max(hm, m.height); } y += 24 + hm + 20; };
  const base = { body1: true, outfit: OUTFIT };
  const a = await compose(base), b = await compose({ ...base, k: 0.75, legs: 1.1 });
  const BH = 760, full = async (buf) => onBg(await sharp(buf).extract({ left: 60, top: 100, width: 904, height: 1420 }).resize({ height: BH }).png().toBuffer());
  const refFull = await onBg(await sharp(REF).extract({ left: 228, top: 520, width: 290, height: 820 }).resize({ height: BH }).png().toBuffer());
  await row('① 전신 — 옛 비율 / 3팀 비율(머리 0.75 · 다리 1.1, headscale 과 같은 방식) / 기준 그림', [['옛 비율 (머리 1:2.6)', await full(a)], ['머리 0.75 · 다리 1.1', await full(b)], ['기준 그림', refFull]]);
  const FACE = { left: 262, top: 150, width: 500, height: 600 };
  await row('② 얼굴 확대 — 새 / 기준 그림', [['새', await onBg(await sharp(a).extract(FACE).resize(440).png().toBuffer())], ['기준 그림', await onBg(await sharp(REF).extract({ left: 300, top: 560, width: 220, height: 264 }).resize(440).png().toBuffer())]]);
  const v1 = await compose({ ...base, skin: '#f3c9ad', hair: '#3a2a2e', lens: '#7a3446', outfit: [['shoes-ribbon1', '#9b8cff'], ['bottom-frill1', '#9b8cff'], ['top-corset1', '#7f6cf0']] });
  const v2 = await compose({ ...base, skin: '#8a5538', hair: '#e8c27a', lens: '#4aa8ff', outfit: [['shoes-ribbon1', '#ff2a2a'], ['bottom-frill1', '#ff2a2a'], ['top-corset1', '#d81b2a']] });
  const sm = async (buf) => onBg(await sharp(buf).extract({ left: 60, top: 100, width: 904, height: 1420 }).resize({ height: 460 }).png().toBuffer());
  await row('③ 색 바꾸기 (머리·피부·렌즈·옷 mask 곱하기)', [['핑크 (기본)', await sm(a)], ['흑발 · 밝은 피부 · 보라 옷', await sm(v1)], ['금발 · 어두운 피부 · 빨강 옷', await sm(v2)]]);
  await sharp({ create: { width: Wd, height: y + 10, channels: 4, background: '#fff' } }).composite(C).png().toFile(OUT); console.log('ok', y);
})();
