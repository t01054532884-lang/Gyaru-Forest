// 따온 한 벌(doll2) 검수 시트 → ../../sheets/look1-trace.png
// 1줄: 기준 그림 | 따온 전신(같은 높이) | 얼굴 확대(따온 것 · 기준)  2줄: 색 바꾸기  3줄: 게임 크기(전신 110px · 360px)
const path = require('path'), sharp = require('sharp'); const { compose } = require('./compose2.cjs');
const REF = path.resolve(__dirname, '../../../../plan/ref-51/4-style-intro.webp'), OUTP = path.resolve(__dirname, '../../sheets/look1-trace.png');
const txt = (s, size = 26, color = '#3a1830') => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(s.length * size * 1.05) + 20}" height="${size + 14}"><text x="4" y="${size}" font-family="Malgun Gothic, sans-serif" font-size="${size}" font-weight="700" fill="${color}">${s}</text></svg>`);
async function bbox(buf) { const { data, info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true }); let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) if (data[(y * info.width + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 }; }
const fit = async (buf, h, box) => sharp(await sharp(buf).extract(box).png().toBuffer()).resize({ height: h, kernel: 'lanczos3' }).png().toBuffer();
(async () => {
  const main = await compose();
  const bb = await bbox(main);
  const W = 1800, parts = [], H1 = 980; let y = 20;
  parts.push({ input: txt('갸루 빌리지 아바타 51 · 3차 (기획 51 6절) — 비율 머리 421 : 전체 1390 = 1 : 3.30 (머리카락 맨 위~턱 : ~맨발 바닥) · 새 기본 몸 · 눈 통째로 · 컬 트윈테일 · Higgsfield 0 크레딧', 28), left: 30, top: y }); y += 56;
  // 기준 그림: 같은 캐릭터를 같은 높이로 (리본 위 ~ 통굽 바닥 = ref y 562~1305)
  const refBox = { left: 226, top: 556, width: 404, height: 754 };
  const refImg = await fit(REF, H1, refBox); const rm = await sharp(refImg).metadata();
  parts.push({ input: refImg, left: 30, top: y + 40 }, { input: txt('기준 그림'), left: 30, top: y });
  const me = await fit(main, H1, bb); const mm = await sharp(me).metadata();
  const card = await sharp({ create: { width: mm.width + 40, height: H1 + 20, channels: 4, background: '#fff3f8' } }).composite([{ input: me, left: 20, top: 10 }]).png().toBuffer();
  const x2 = 30 + rm.width + 30; parts.push({ input: card, left: x2, top: y + 30 }, { input: txt('한 벌 (머리 k 0.805)'), left: x2, top: y });
  // 맨몸 (기본 티·쇼츠, 신발은 따 온 통굽 — 맨발은 아직 안 그림)
  const baseImg = await fit(await compose({ base: true }), H1, bb); const bm = await sharp(baseImg).metadata(); const nudeImg = await fit(await compose({ nude: true }), H1, bb); const nm = await sharp(nudeImg).metadata();
  const xb = x2 + mm.width + 60; parts.push({ input: await sharp({ create: { width: bm.width + 40, height: H1 + 20, channels: 4, background: '#f3f6ff' } }).composite([{ input: baseImg, left: 20, top: 10 }]).png().toBuffer(), left: xb, top: y + 30 }, { input: txt('맨몸 (기본 티·쇼츠·맨발)'), left: xb, top: y });
  const xn = xb + bm.width + 60; parts.push({ input: await sharp({ create: { width: nm.width + 40, height: H1 + 20, channels: 4, background: '#f3fff6' } }).composite([{ input: nudeImg, left: 20, top: 10 }]).png().toBuffer(), left: xn, top: y + 30 }, { input: txt('기본 몸 (옷 없음)'), left: xn, top: y });
  // 얼굴 확대: 따온 것 (최종 좌표 눈 가운데 511,349) / 기준 (눈 가운데 421.6,720, 4.87° 기울어짐)
  const x3 = xn + nm.width + 70, FZ = 440, FW = 712;
  const face = await sharp(await sharp(main).extract({ left: 317, top: 300, width: 388, height: 240 }).png().toBuffer()).resize(FW, FZ, { kernel: 'lanczos3' }).png().toBuffer();
  const faceCard = await sharp({ create: { width: FW, height: FZ, channels: 4, background: '#fff3f8' } }).composite([{ input: face }]).png().toBuffer();
  const refFace = await sharp(await sharp(REF).rotate(0).extract({ left: 332, top: 675, width: 179, height: 111 }).png().toBuffer()).resize(FW, FZ, { kernel: 'lanczos3' }).png().toBuffer();
  parts.push({ input: txt('얼굴 확대 · 따온 것'), left: x3, top: y }, { input: faceCard, left: x3, top: y + 40 });
  parts.push({ input: txt('얼굴 확대 · 기준 그림'), left: x3, top: y + 50 + FZ }, { input: refFace, left: x3, top: y + 90 + FZ });
  y += H1 + 70;
  // 2줄: 색 바꾸기 (머리 mask · 피부 mask · 렌즈는 코드 홍채 · 옷 mask)
  parts.push({ input: txt('색 바꾸기 (머리·피부·렌즈·옷 — 회색 mask 에 곱하기, 선·하이라이트·리본은 fixed)'), left: 30, top: y }); y += 44;
  const V = [
    { name: '기본', c: {} },
    { name: '블랙 헤어', c: { hair: '#4a3442' } },
    { name: '골드 헤어·블루 렌즈', c: { hair: '#f2cf86', lens: '#4f7fd6' } },
    { name: '브라운 헤어·피부 #ffe6d8', c: { hair: '#9a6248', skin: '#ffe6d8' } },
    { name: '실버 헤어·피부 #c98b5e', c: { hair: '#dcd6e6', skin: '#c98b5e', lens: '#8a8aa0' } },
    { name: '블랙 옷', c: { cloth: '#4a3442', shoes: '#4a3442' } },
  ];
  const H2 = 480; let x = 30;
  for (const v of V) { const b = await compose({ colors: v.c }); const im = await fit(b, H2, bb); const m = await sharp(im).metadata(); parts.push({ input: await sharp({ create: { width: m.width + 16, height: H2 + 12, channels: 4, background: '#fff3f8' } }).composite([{ input: im, left: 8, top: 6 }]).png().toBuffer(), left: x, top: y }, { input: txt(v.name, 22), left: x, top: y + H2 + 16 }); x += m.width + 40; }
  y += H2 + 70;
  // 3줄: 게임 크기
  parts.push({ input: txt('게임 크기 (실제 픽셀) — 전신 높이 110px · 360px, 밝은 바탕 / 어두운 바탕'), left: 30, top: y }); y += 44;
  x = 30;
  for (const bgc of ['#fff3f8', '#2a1424']) for (const h of [110, 360]) { const im = await fit(main, h, bb); const m = await sharp(im).metadata(); parts.push({ input: await sharp({ create: { width: m.width + 30, height: 380, channels: 4, background: bgc } }).composite([{ input: im, left: 15, top: 380 - h - 10 }]).png().toBuffer(), left: x, top: y }); x += m.width + 60; }
  const ref110 = await sharp(await sharp(REF).extract(refBox).png().toBuffer()).resize({ height: 110, kernel: 'lanczos3' }).png().toBuffer();
  parts.push({ input: ref110, left: x, top: y + 260 }, { input: txt('기준 110px', 20), left: x, top: y + 230 });
  y += 400;
  let WW = W; for (const p of parts) { const m = await sharp(p.input).metadata(); WW = Math.max(WW, p.left + m.width + 20); y = Math.max(y, p.top + m.height + 10); }
  await sharp({ create: { width: WW, height: y, channels: 4, background: '#ffffff' } }).composite(parts).png().toFile(OUTP);
  console.log('sheet', OUTP, W, y, bb);
})();
