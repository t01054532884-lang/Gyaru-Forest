// 따 온 옷(../trace/wear, 옛 몸 좌표) → 새 기본 몸(newbody, 비율 1:3.3)에 맞춰 옮김 → ../doll2
// 세로: 줄마다 옛 y → 새 y (턱 451→511 · 어깨 495→548 · 허리 700→735 · 가랑이 866→938 · 부츠 위 1196→1250 · 통굽 바닥 1480→1530)
// 가로: 다리 띠는 다리 가운데 412→432 (가운데 쪽으로 20), 초커는 0.82배, 팔찌는 새 손목으로 옮김
const path = require('path'), sharp = require('sharp');
const SRC = path.resolve(__dirname, '../trace/wear'), D = path.resolve(__dirname, '../doll2'), W = 1024, H = 1536, AX = 511;
const YM = [[0, 60], [451, 511], [495, 548], [700, 735], [866, 938], [1196, 1250], [1480, 1530], [1536, 1586]]; // 옛 → 새
const inv = (yn) => { for (let k = 1; k < YM.length; k++) { const [o0, n0] = YM[k - 1], [o1, n1] = YM[k]; if (yn <= n1) return o0 + (o1 - o0) * (yn - n0) / (n1 - n0); } return 1e9; };
const legShift = (yo) => yo < 840 ? 0 : yo > 880 ? 20 : 20 * (yo - 840) / 40; // 옛 y 기준
async function warp(name, opt = {}) {
  const { data } = await sharp(path.join(SRC, name + '.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(W * H * 4);
  const samp = (x, y) => { const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0; let r = 0, g = 0, b = 0, a = 0; for (const [dx, dy, w] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]]) { const xx = x0 + dx, yy = y0 + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const i = (yy * W + xx) * 4, aw = data[i + 3] * w; r += data[i] * aw; g += data[i + 1] * aw; b += data[i + 2] * aw; a += aw; } return a > 0 ? [r / a, g / a, b / a, a] : [0, 0, 0, 0]; };
  for (let y = 0; y < H; y++) { const yo = inv(y) + (opt.dy || 0); if (yo < 0 || yo >= H - 1) continue; const sh = opt.noLeg ? 0 : legShift(yo);
    for (let x = 0; x < W; x++) { let xo; const dx = x - AX; if (opt.sx) xo = AX + dx / opt.sx; else xo = x < AX ? x - sh : x + sh; if (opt.move) { const [mx, my] = opt.move; xo = x < AX ? x - mx : x + mx; } if (xo < 0 || xo >= W - 1) continue;
      // 가운데를 넘는 표본은 같은 쪽만 (다리 띠에서 양쪽이 섞이지 않게)
      if (!opt.sx && !opt.move && ((x < AX + 0.5) !== (xo < AX + 0.5))) continue;
      const [r, g, b, a] = samp(xo, yo); if (a < 1) continue; const o = (y * W + x) * 4; out[o] = Math.round(r); out[o + 1] = Math.round(g); out[o + 2] = Math.round(b); out[o + 3] = Math.round(a); } }
  await sharp(out, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D, name + '.png'));
}
(async () => {
  for (const n of ['corset_mask', 'corset_fixed', 'skirt_mask', 'skirt_fixed', 'legwear_fixed', 'shoes_mask', 'shoes_fixed']) await warp(n);
  await warp('choker_fixed', { sx: 0.82, noLeg: true });
  // 팔찌: 옛 손목(≈ 318, 776) → 새 손목 위(354, 808)
  await warp('bracelet_fixed', { move: [36, 0], noLeg: true, dy: 14 });
  console.log('wear warped');
})();
