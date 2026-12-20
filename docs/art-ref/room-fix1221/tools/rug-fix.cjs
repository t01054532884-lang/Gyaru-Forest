// 하트 러그: 바닥에 깔린 느낌 — 아래로 두께(옆면) + 부드러운 그림자. 캔버스 크기·기준점 그대로.
// node rug-fix.cjs <in.webp> <out.webp>
const sharp = require('sharp');
(async () => {
  const [inp, out] = process.argv.slice(2);
  const { data: d, info } = await sharp(inp).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  let y1 = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 20) y1 = y;
  const room = H - 1 - y1; const TH = Math.min(4, Math.max(2, room - 4)); // 두께 px
  console.log({ W, H, bottom: y1, room, TH });
  // 원본을 TH 만큼 위로 올리지 않고(기준점 유지) 두께는 아래로 붙임: 아래 여백 안에서
  const A = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 0 : d[(y * W + x) * 4 + 3];
  const o = Buffer.alloc(W * H * 4);
  // 1) 그림자: 알파를 아래로 TH+2 밀고 흐리게
  const sh = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) sh[y * W + x] = A(x - 2, y - TH - 2) / 255;
  const blur = (a, r) => { const t = new Float32Array(W * H); for (let y = 0; y < H; y++) { let s = 0; for (let x = -r; x < W + r; x++) { if (x + r < W && x + r >= 0) s += a[y * W + x + r]; if (x - r - 1 >= 0 && x - r - 1 < W) s -= a[y * W + x - r - 1]; if (x >= 0 && x < W) t[y * W + x] = s / (2 * r + 1); } }
    const u = new Float32Array(W * H); for (let x = 0; x < W; x++) { let s = 0; for (let y = -r; y < H + r; y++) { if (y + r < H && y + r >= 0) s += t[(y + r) * W + x]; if (y - r - 1 >= 0 && y - r - 1 < H) s -= t[(y - r - 1) * W + x]; if (y >= 0 && y < H) u[y * W + x] = s / (2 * r + 1); } } return u; };
  const S = blur(blur(sh, 3), 3);
  for (let i = 0; i < W * H; i++) { o[i * 4] = 60; o[i * 4 + 1] = 10; o[i * 4 + 2] = 35; o[i * 4 + 3] = Math.round(S[i] * 110); }
  // 2) 두께(옆면): 러그 테두리 장미색을 어둡게 한 단색 + 맨 아래 1px 진한 외곽선 (검정 외곽선을 끌어내리면 줄무늬가 됨)
  for (let k = TH + 1; k >= 1; k--) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const sy = y - k; if (sy < 0 || A(x, sy) < 128 || A(x, y) >= 128) continue; const i = (y * W + x) * 4;
    const col = k === TH + 1 ? [92, 32, 44] : [Math.round(206 - 12 * k), Math.round(104 - 8 * k), Math.round(126 - 8 * k)];
    for (let c = 0; c < 3; c++) o[i + c] = col[c]; o[i + 3] = 255; }
  // 3) 윗면 원본
  for (let i = 0; i < W * H; i++) { const sa = d[i * 4 + 3] / 255; if (!sa) continue; const oa = o[i * 4 + 3] / 255, na = sa + oa * (1 - sa); for (let c = 0; c < 3; c++) o[i * 4 + c] = Math.round((d[i * 4 + c] * sa + o[i * 4 + c] * oa * (1 - sa)) / na); o[i * 4 + 3] = Math.round(na * 255); }
  await sharp(o, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 92, alphaQuality: 100 }).toFile(out);
})();
