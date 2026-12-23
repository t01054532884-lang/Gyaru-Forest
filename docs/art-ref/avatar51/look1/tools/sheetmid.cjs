// 중간 시트: 얼굴·머리 (기준 그림 옆) — node sheetmid.cjs out.png
const path = require('path'); const { compose } = require('./compose.cjs'); const sharp = require('sharp');
const REF = path.resolve(__dirname, '../../../../plan/ref-51/4-style-intro.webp');
const lab = (t, w, sz = 18, bg) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${sz + 12}">${bg ? `<rect width="${w}" height="${sz + 12}" rx="6" fill="${bg}"/>` : ''}<text x="${bg ? 8 : 0}" y="${sz + 2}" font-family="Malgun Gothic" font-size="${sz}" font-weight="bold" fill="${bg ? '#fff' : '#3a1a2a'}">${t}</text></svg>`);
const onBg = async (b, bg = '#fff4f9') => { const m = await sharp(b).metadata(); return sharp({ create: { width: m.width, height: m.height, channels: 4, background: bg } }).composite([{ input: b }]).png().toBuffer(); };
(async () => {
  const OUT = process.argv[2], C = [], put = (input, left, top) => C.push({ input, left, top }); let y = 14; const Wd = 1640;
  put(lab('기획 51 시범 한 벌 — 중간: 새 얼굴형·귀 · 반쯤 감긴 눈·윙 아이라인 · 트윈테일(일자 앞머리·윤기 띠·웨이브·검정 리본) · 자체 제작 SVG(크레딧 0)', Wd, 17), 20, y); y += 40;
  const row = async (title, items) => { put(lab(title, Wd - 40, 17, '#ff2d8a'), 20, y); y += 36; let x = 20, hm = 0; for (const [t, b] of items) { const m = await sharp(b).metadata(); put(lab(t, Math.max(m.width, 100), 14), x, y); put(b, x, y + 24); x += m.width + 14; hm = Math.max(hm, m.height); } y += 24 + hm + 20; };
  const FACE = { left: 262, top: 150, width: 500, height: 560 };
  const a = await compose({}), b = await compose({ skin: '#f3c9ad', hair: '#3a2a2e', lens: '#7a3446' }), c = await compose({ skin: '#8a5538', hair: '#c79a5e', lens: '#4aa8ff' });
  const fc = async (buf, w) => onBg(await sharp(buf).extract(FACE).resize(w).png().toBuffer());
  await row('① 얼굴·머리 확대 — 새 / 기준 그림(4-style-intro 핑크 트윈테일)', [['새 (핑크 머리 · 핑크 렌즈)', await fc(a, 460)], ['기준 그림', await onBg(await sharp(REF).extract({ left: 300, top: 560, width: 220, height: 246 }).resize(460).png().toBuffer())]]);
  await row('② 머리색·피부·렌즈 바꾸기 (mask 곱하기 확인)', [['흑발 · 밝은 피부 · 베리 브라운', await fc(b, 300)], ['애쉬 블론드 · 어두운 피부 · 블루', await fc(c, 300)]]);
  const BODY = { left: 60, top: 120, width: 904, height: 1100 };
  await row('③ 상반신 (몸·옷은 아직 옛 그림 — 3팀 새 체형 받으면 바꿈)', [['새 머리 · 옛 몸', await onBg(await sharp(a).extract(BODY).resize(460).png().toBuffer())], ['기준 그림', await onBg(await sharp(REF).extract({ left: 200, top: 500, width: 340, height: 414 }).resize({ height: Math.round(1100 * 460 / 904) }).png().toBuffer())]]);
  await sharp({ create: { width: Wd, height: y + 10, channels: 4, background: '#fff' } }).composite(C).png().toFile(OUT); console.log('ok', y);
})();
