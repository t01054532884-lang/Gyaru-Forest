// 눈매 6종 (gpt/hf/A3-eyes6): 눈마다 따서 기본 눈과 같은 폭으로 줄이고, 눈동자 가운데를 좌우 간격 125px · 높이 348 에 맞춤 → doll2/eyes6_<id>_orig.png
const path = require('path'), fs = require('fs'); const sharp = require('sharp');
const A = path.resolve(__dirname, '../..'), D2 = path.join(__dirname, '../doll2'), W = 1024, H = 1536, N = W * H;
const C = JSON.parse(fs.readFileSync(path.join(__dirname, '../config.json'), 'utf8')); const V = C.eyes6 || (C.eyes6 = { ids: [['puppy', 'cat', 'dolly'], ['bigglam', 'sleepy', 'foxy']], gap: 125, cy: 348, cx: 512, sizeK: 1.0 });
const isIris = (r, g, b) => r > 120 && r - g > 60 && b > g + 10; const isWhite = (r, g, b) => r > 200 && g > 190 && b > 195;
(async () => {
  const { data: p, info } = await sharp(path.join(A, 'gpt/hf/A3-eyes6.webp')).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const SW = info.width, SH = info.height;
  // 기본 눈 한쪽 폭 · 눈동자 가운데 (eyes_default)
  const ed = await sharp(path.join(D2, 'eyes_default_orig.png')).raw().toBuffer(); const meas = (buf, w, h, x0, x1, y0, y1) => { let bx0 = 1e9, bx1 = -1, sx = 0, sy = 0, c = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const j = (y * w + x) * 4; if (buf[j + 3] < 128) continue; bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); if (isIris(buf[j], buf[j + 1], buf[j + 2])) { sx += x; sy += y; c++; } } return { w: bx1 - bx0 + 1, x0: bx0, x1: bx1, ix: sx / c, iy: sy / c, n: c }; };
  const dl = meas(ed, W, H, 300, 512, 250, 420), dr = meas(ed, W, H, 512, 724, 250, 420); console.log('default L', dl, 'R', dr);
  const outs = []; const cw = SW / 3, ch = SH / 2;
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) { const id = V.ids[r][c]; const canvas = Buffer.alloc(N * 4); const info2 = [];
    for (const side of [0, 1]) { const x0 = Math.round(c * cw + side * cw / 2), x1 = Math.round(c * cw + (side + 1) * cw / 2), y0 = Math.round(r * ch), y1 = Math.round((r + 1) * ch); const m = meas(p, SW, SH, x0, x1, y0, y1); let by0 = 1e9, by1 = -1; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (p[(y * SW + x) * 4 + 3] >= 128) { by0 = Math.min(by0, y); by1 = Math.max(by1, y); }
      const dw = side ? dr.w : dl.w, dn = side ? dr.n : dl.n; const kw = dw / m.w, ki = Math.sqrt(dn / m.n); const k = Math.pow(kw, 1 - V.irisMix) * Math.pow(ki, V.irisMix) * V.sizeK; /* 폭과 눈동자 크기 둘 다 기본 눈에 가깝게 */ const bx = m.x0 - 4, bw = m.x1 - m.x0 + 9, byy = by0 - 4, bh = by1 - by0 + 9; const tw = Math.round(bw * k), th = Math.round(bh * k);
      const piece = await sharp(p, { raw: { width: SW, height: SH, channels: 4 } }).extract({ left: bx, top: byy, width: bw, height: bh }).resize(tw, th, { kernel: 'lanczos3' }).raw().toBuffer();
      const tx = V.cx + (side ? 1 : -1) * V.gap / 2, ox = Math.round(tx - (m.ix - bx) * k), oy = Math.round(V.cy - (m.iy - byy) * k);
      for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) { const X = ox + x, Y = oy + y; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const s = (y * tw + x) * 4, d = (Y * W + X) * 4, a = piece[s + 3] / 255; if (!a) continue; const da = canvas[d + 3] / 255, oa = a + da * (1 - a); for (let q = 0; q < 3; q++) canvas[d + q] = Math.round((piece[s + q] * a + canvas[d + q] * da * (1 - a)) / oa); canvas[d + 3] = Math.round(oa * 255); }
      info2.push(`${side ? 'R' : 'L'} k${k.toFixed(3)} @${ox},${oy}`); }
    await sharp(canvas, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D2, `eyes6_${id}_orig.png`)); outs.push(id); console.log(id, info2.join(' ')); }
  fs.writeFileSync(path.join(__dirname, '../config.json'), JSON.stringify(C, null, 1));
})();
