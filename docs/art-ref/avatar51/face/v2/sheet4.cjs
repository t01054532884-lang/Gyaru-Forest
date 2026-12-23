// 기본 얼굴 검수: 01-a | v2 | 색 차이(밝을수록 다름) 3배 · 왼쪽 눈꼬리 + 옆 가닥 + 귀 7배 · 머리 뺀 얼굴 · 07 눈으로 바꾼 얼굴 → ../../sheets/face-v2-default.png
const path = require('path'); const { sharp, W, H, N } = require('../tools/flib.cjs'); const { compose } = require('./compose2.cjs');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;'); const txt = (s, size, w, color = '#3a1830') => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${size + 12}"><text x="2" y="${size}" font-family="Malgun Gothic" font-size="${size}" font-weight="bold" fill="${color}">${esc(s)}</text></svg>`);
(async () => { const BG = [201, 211, 220]; const flat = (b) => { const o = Buffer.alloc(N * 3); for (let j = 0; j < N; j++) { const a = b[j * 4 + 3] / 255; for (let k = 0; k < 3; k++) o[j * 3 + k] = Math.round(b[j * 4 + k] * a + BG[k] * (1 - a)); } return o; };
  const ref = flat(await sharp(path.resolve(__dirname, '../../bun/work/clean.png')).ensureAlpha().raw().toBuffer()), v2 = flat(await compose({}));
  const diff = Buffer.alloc(N * 3); let sum = 0, cnt = 0, big = 0; const CR = { left: 316, top: 200, width: 392, height: 300 }; for (let j = 0; j < N; j++) { const d = Math.hypot(ref[j * 3] - v2[j * 3], ref[j * 3 + 1] - v2[j * 3 + 1], ref[j * 3 + 2] - v2[j * 3 + 2]); const v = Math.min(255, Math.round(d * 2)); diff[j * 3] = diff[j * 3 + 1] = diff[j * 3 + 2] = v; const x = j % W, y = (j / W) | 0; if (x >= CR.left && x < CR.left + CR.width && y >= CR.top && y < CR.top + CR.height) { sum += d; cnt++; if (d > 40) big++; } }
  const img = (b, cr, z) => sharp(b, { raw: { width: W, height: H, channels: 3 } }).extract(cr).resize({ width: cr.width * z, kernel: z >= 5 ? 'nearest' : 'lanczos3' }).png().toBuffer();
  const Z = 3, PW = CR.width * Z, PH = CR.height * Z, G = 14, parts = []; let y = 12;
  parts.push({ input: txt('아바타 51 기본 얼굴 v2 — 앞머리 · 눈 · 눈썹 · 코 · 입 01-a 에서 따기', 30, 3 * PW), left: G, top: y }); y += 44;
  parts.push({ input: txt(`색 차이(얼굴 칸 평균 ${(sum / cnt).toFixed(1)}, 40 넘는 점 ${(100 * big / cnt).toFixed(2)}%) · 맨얼굴 · 귀 · 목 · 볼터치는 v2 그대로`, 18, 3 * PW, '#6a5060'), left: G, top: y }); y += 34;
  parts.push({ input: await img(ref, CR, Z), left: G, top: y }, { input: await img(v2, CR, Z), left: G * 2 + PW, top: y }, { input: await img(diff, CR, Z), left: G * 3 + PW * 2, top: y }); y += PH + 4;
  for (const [i, t] of ['01-a', 'v2 기본', '색 차이 (밝을수록 다름, ×2)'].entries()) parts.push({ input: txt(t, 22, PW), left: G + i * (PW + G), top: y }); y += 40;
  const Z7 = 7, C7 = { left: 336, top: 300, width: 110, height: 130 }; const P7 = C7.width * Z7;
  parts.push({ input: await img(ref, C7, Z7), left: G, top: y }, { input: await img(v2, C7, Z7), left: G * 2 + P7, top: y }, { input: await img(diff, C7, Z7), left: G * 3 + P7 * 2, top: y }); y += C7.height * Z7 + 4;
  for (const [i, t] of ['01-a 왼쪽 눈꼬리 · 옆 가닥 · 귀 (7배)', 'v2 (7배)', '색 차이 (7배)'].entries()) parts.push({ input: txt(t, 22, P7), left: G + i * (P7 + G), top: y }); y += 40;
  const noHair = flat(await compose({ hair: false })), e07 = flat(await compose({ eyes: '07' })), e07n = flat(await compose({ eyes: '07', hair: false }));
  parts.push({ input: await img(noHair, CR, Z), left: G, top: y }, { input: await img(e07, CR, Z), left: G * 2 + PW, top: y }, { input: await img(e07n, CR, Z), left: G * 3 + PW * 2, top: y }); y += PH + 4;
  for (const [i, t] of ['머리 뺀 얼굴 (01-a 눈 · 눈썹)', '07 눈으로 바꿈 (머리 있음)', '07 눈 · 머리 뺌'].entries()) parts.push({ input: txt(t, 22, PW), left: G + i * (PW + G), top: y }); y += 40;
  const out = path.resolve(__dirname, '../../sheets/face-v2-default.png'); await sharp({ create: { width: G * 4 + PW * 3, height: y, channels: 4, background: '#fff' } }).composite(parts).png().toFile(out); console.log(out, 'mean', (sum / cnt).toFixed(2), 'big%', (100 * big / cnt).toFixed(2)); })();
