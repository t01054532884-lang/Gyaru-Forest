// 별 집게핀 아래 테두리(12/30, 제작자 "아래 테두리 깔끔하게"): 집게발 4개는 0.18배로 줄이면 굵은 선과 뭉쳐 울퉁불퉁 → 원본에서 빼고(꽂으면 머리 속) 별 아래 윤곽선을 이어 그림
//   node starclip.cjs → gpt/hf/B8-star-clean.png → node ../C/fitC.cjs star_clip → node pad.cjs star_clip   (AI 생성 없음)
const path = require('path'), sharp = require('sharp'); const HF = path.join(__dirname, '../../gpt/hf');
(async () => {
  const src = path.join(HF, 'B8-pins4.png'); const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const w = info.width, h = info.height;
  // 점은 원본 (380, 1380) 에서 3배로 본 자리
  const svg = (s) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><g transform="translate(380 1380) scale(${1 / 3})">${s}</g></svg>`);
  const layer = async (s) => sharp(svg(s)).ensureAlpha().raw().toBuffer();
  const F = 'M205 374 C255 372 330 340 400 313 L590 240 C680 204 725 200 790 244 L1165 492 C1215 522 1290 528 1335 492 C1368 464 1381 430 1383 370'; // 앞 별 아래
  const B = 'M1345 482 C1390 470 1450 471 1520 471'; // 뒤 별 아래
  const cut = await layer(`<path d="${F.replace(/ C1368.*$/, '')} L1345 482 C1390 470 1450 471 1505 471 L1505 760 L205 760 Z" fill="#fff"/>`);
  const px = (X, Y) => { const k = ((1380 + Math.round(Y / 3)) * w + 380 + Math.round(X / 3)) * 4; return `rgb(${data[k]},${data[k + 1]},${data[k + 2]})`; };
  const fill = await layer(`<path d="M1385 366 L1512 366 L1512 466 L1350 476 C1372 450 1383 420 1385 366 Z" fill="${px(1440, 345)}"/>`);
  const LC = px(1630, 250), line = await layer(`<path d="${F}" fill="none" stroke="${LC}" stroke-width="27" stroke-linecap="round" stroke-linejoin="round"/><path d="${B}" fill="none" stroke="${LC}" stroke-width="27" stroke-linecap="round"/>`);
  for (let k = 0; k < w * h; k++) { const j = k * 4; data[j + 3] = Math.round(data[j + 3] * (1 - cut[j + 3] / 255));
    for (const l of [fill, line]) { const a = l[j + 3] / 255; if (!a) continue; const b = data[j + 3] / 255, o = a + b * (1 - a); for (let c = 0; c < 3; c++) data[j + c] = Math.round((l[j + c] * a + data[j + c] * b * (1 - a)) / o); data[j + 3] = Math.round(o * 255); } }
  await sharp(data, { raw: { width: w, height: h, channels: 4 } }).png().toFile(path.join(HF, 'B8-star-clean.png'));
})();
