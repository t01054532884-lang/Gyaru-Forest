// 새 기본 몸 윤곽(맨살 body_mask) → doll2/body_outline.png (흰 실루엣 + 외곽선) · body_coords.json (줄마다 좌우 끝, 최종 좌표)
const path = require('path'), fs = require('fs'), sharp = require('sharp'); const D = path.resolve(__dirname, '../doll2');
(async () => {
  const { data, info } = await sharp(path.join(D, 'body_mask.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const W = info.width, H = info.height;
  const a = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 0 : data[(y * W + x) * 4 + 3] > 100;
  const out = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (a(x, y)) { const edge = !a(x - 1, y) || !a(x + 1, y) || !a(x, y - 1) || !a(x, y + 1); const c = edge ? [60, 20, 40] : [255, 236, 240]; out[i] = c[0]; out[i + 1] = c[1]; out[i + 2] = c[2]; out[i + 3] = 255; } }
  await sharp(out, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D, 'body_outline.png'));
  const rows = {}; for (let y = 440; y < 1490; y += 10) { const runs = []; let st = -1; for (let x = 0; x <= W; x++) { const v = x < W && a(x, y); if (v && st < 0) st = x; if (!v && st >= 0) { runs.push([st, x - 1]); st = -1; } } if (runs.length) rows[y] = runs; }
  const bb = { top: 1e9, bottom: -1 }; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (a(x, y)) { bb.top = Math.min(bb.top, y); bb.bottom = Math.max(bb.bottom, y); }
  const R = JSON.parse(fs.readFileSync(path.join(D, 'ratio.json'), 'utf8'));
  const J = { note: '3차 새 기본 몸(newbody.cjs, 기획 51 6절 비율 1:3.30) 맨살 윤곽, 최종 좌표 1024x1536, 가운데 x=511. rows: y → 살 구간 [왼x,오른x] 목록(팔·몸통·다리 따로). 머리 묶음은 옛 좌표를 k 0.805 · P(511,-91.8)로 얹음(눈 가운데 511,397.5).', canvas: [W, H], centerX: 511, bodyTop: bb.top, bodyBottom: bb.bottom, ratio: { hairTop: R.hairTop, chin: R.chin, sole: R.sole, head: R.head, total: R.total, ratio: R.ratio }, landmarks: { eyesMid: R.eyesMid, ...R.landmarks }, rows };
  fs.writeFileSync(path.join(D, 'body_coords.json'), JSON.stringify(J));
  console.log(bb, Object.keys(rows).length, rows[700], rows[1000]);
})();
