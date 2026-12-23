// 뒷모습 머리(H0-bun-back 오른쪽 그림) → doll2/back_hair_orig.png (01-a 1024×1536 틀, 뒷모습 통 그림 back_full 자리)
// 자리: 머리통(번 아래, headRow 줄) 폭을 back_full 옛 머리통 폭에 맞추고(배율 하나), 가운데 줄의 머리 아래 끝을 옛 머리 아래 끝(headBottom)에 맞춤. 번은 그만큼 같이 작아짐. 색: 선이 아닌 점 평균을 hairRef 로
const path = require('path'), fs = require('fs'); const sharp = require('sharp'); const D2 = path.join(__dirname, '../doll2'), W = 1024, H = 1536, N = W * H;
const C = JSON.parse(fs.readFileSync(path.join(__dirname, '../config.json'), 'utf8'));
const V = C.backHair || (C.backHair = { src: 'gpt/hf/H0-bun-back.webp', cutX: 1029, oldBox: [251, 14, 771], lineL: 30 });
(async () => { const src = path.join(__dirname, '../..', V.src); const m = await sharp(src).metadata(); const crop = await sharp(src).extract({ left: V.cutX, top: 0, width: m.width - V.cutX, height: m.height }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const cw = crop.info.width, ch = crop.info.height, d = crop.data; let x0 = 1e9, x1 = -1, y0 = 1e9; for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (d[(y * cw + x) * 4 + 3] > 100) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); }
  const k0 = (V.oldBox[2] - V.oldBox[0]) / (x1 - x0); // 먼저 번 폭으로 맞춘 배율에서 머리통 폭을 잼
  const ry = Math.round(y0 + (V.headRow - V.oldBox[1]) / k0), cx = Math.round((x0 + x1) / 2); let l = cx, r = cx; while (l > 0 && d[(ry * cw + l - 1) * 4 + 3] > 128) l--; while (r < cw - 1 && d[(ry * cw + r + 1) * 4 + 3] > 128) r++;
  let yb = 0; for (let y = 0; y < ch; y++) if (d[(y * cw + cx) * 4 + 3] > 128) yb = y;
  const k = V.headW / (r - l), nw = Math.round(cw * k), nh = Math.round(ch * k); const sc = await sharp(d, { raw: { width: cw, height: ch, channels: 4 } }).resize(nw, nh, { kernel: 'lanczos3' }).raw().toBuffer();
  const ox = Math.round(512 - cx * k), oy = Math.round(V.headBottom - yb * k); const out = Buffer.alloc(N * 4);
  let sr = 0, sg = 0, sb = 0, n = 0; for (let j = 0; j < nw * nh; j++) { if (sc[j * 4 + 3] < 200) continue; const l = 0.299 * sc[j * 4] + 0.587 * sc[j * 4 + 1] + 0.114 * sc[j * 4 + 2]; if (l < V.lineL * 2) continue; sr += sc[j * 4]; sg += sc[j * 4 + 1]; sb += sc[j * 4 + 2]; n++; }
  const ref = C.hf0.hairRef, gain = [ref[0] / (sr / n), ref[1] / (sg / n), ref[2] / (sb / n)];
  for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) { const X = x + ox, Y = y + oy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const i = (y * nw + x) * 4, j = (Y * W + X) * 4; for (let q = 0; q < 3; q++) out[j + q] = Math.min(255, Math.round(sc[i + q] * gain[q])); out[j + 3] = sc[i + 3]; }
  await sharp(out, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D2, 'back_hair_orig.png'));
  fs.writeFileSync(path.join(__dirname, '../config.json'), JSON.stringify(C, null, 1)); console.log(`scale ${k.toFixed(4)} at ${ox},${oy} size ${nw}x${nh} gain ${gain.map((g) => g.toFixed(2)).join(',')}`); })();
