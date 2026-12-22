// 🛏 bed_heart_back 손보기 (생성 0): ① 머리판 위 두 모서리를 앞처럼 각지게 ② 호피 담요 색·접힘을 앞(bed_heart)에 맞춤
// node bed-heart-back.cjs <propsDir> <out.webp>   — 캔버스 456×411·기준점 그대로
const sharp = require('sharp'), path = require('path');
const [PD, OUT, SRC] = process.argv.slice(2); // SRC: 원본 뒷모습 (기본 PD/bed_heart_back.webp, 이미 고친 뒤면 bed/bed_heart_back_before.webp)
const LN = 'rgb(76,37,39)', STRIP = 'rgb(249,231,230)', FACE = 'rgb(219,198,203)', MID = 'rgb(160,128,134)', K = 0.53;
function corners() {
  // 머리판 윗부분을 한 번에 다시 그림: 윗면 띠(두께) + 왼쪽 옆면 띠 + 앞면 위쪽(아래로 흐려지며 원래 그림과 이어짐) + 선
  // 잰 값: 바깥 윗선 가운데 T(x), 띠 아랫선 I(x), 왼쪽 세로 테두리 x≈232.7, 왼쪽 옆면 띠 x235~245(안쪽 선 x246), 오른쪽 세로 테두리 x≈443.7
  const f = (n) => n.toFixed(1), T = (x) => 127.5 - K * (x - 350), I = (x) => 142.5 - K * (x - 350), xl = 232.7, xr = 443.7, xi = 246, D = 84;
  const P = (pts) => 'M' + pts.map(([x, y]) => f(x) + ' ' + f(y)).join(' L') + 'Z';
  const fade = (id, y0, y1) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${f(y0)}" x2="0" y2="${f(y1)}"><stop offset="0" stop-color="#fff"/><stop offset=".7" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="456" height="411"><defs>
    ${fade('fl', I(xi), I(xi) + D)}${fade('fr', I(xr), I(xr) + D)}
    <mask id="mf" maskUnits="userSpaceOnUse" x="0" y="0" width="456" height="411"><path d="${P([[xi, I(xi) - 2], [xr, I(xr) - 2], [xr, I(xr) + D], [xi, I(xi) + D]])}" fill="url(#fr)"/></mask>
    <mask id="ms" maskUnits="userSpaceOnUse" x="0" y="0" width="456" height="411"><rect x="230" y="${f(I(xl) - 4)}" width="20" height="${D}" fill="url(#fl)"/></mask>
    <linearGradient id="st" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgb(255,241,240)"/><stop offset=".35" stop-color="rgb(244,233,232)"/><stop offset="1" stop-color="rgb(240,234,236)"/></linearGradient></defs>
    <g mask="url(#mf)"><path d="${P([[xi, I(xi) - 2], [xr, I(xr) - 2], [xr, I(xr) + D], [xi, I(xi) + D]])}" fill="rgb(219,198,203)"/>
      <path d="M${f(xr - 3.6)} ${f(I(xr))} L${f(xr - 3.6)} ${f(I(xr) + D)}" stroke="rgb(231,205,209)" stroke-width="1.2"/><path d="M${f(xr - 2.6)} ${f(I(xr))} L${f(xr - 2.6)} ${f(I(xr) + D)}" stroke="rgb(148,118,121)" stroke-width="1"/></g>
    <g mask="url(#ms)"><path d="${P([[xl + 1.5, I(xl)], [xi, I(xi)], [xi, I(xi) + D], [xl + 1.5, I(xl) + D]])}" fill="rgb(232,205,201)"/></g>
    <path d="${P([[xl, T(xl)], [xr, T(xr)], [xr, I(xr)], [xi, I(xi)], [xl, I(xl)]])}" fill="url(#st)"/>
    <path d="M${f(xi)} ${f(I(xi))} L${f(xr - 2)} ${f(I(xr - 2))}" stroke="rgb(161,124,123)" stroke-width="2"/>
    <path d="M${f(xi)} ${f(I(xi))} L${f(xi)} ${f(I(xi) + D)}" stroke="rgb(161,124,123)" stroke-width="1.6"/>
    <path d="M${f(xl)} ${f(I(xl) + D)} L${f(xl)} ${f(T(xl))} L${f(xr)} ${f(T(xr))} L${f(xr)} ${f(I(xr) + D)}" stroke="rgb(76,37,39)" stroke-width="4.4" fill="none" stroke-linejoin="miter"/>
    <path d="M${f(xl + 4)} ${f(T(xl + 4) + 3.2)} L${f(xr - 4)} ${f(T(xr - 4) + 3.2)}" stroke="#fff" stroke-width="1.2" opacity=".8"/></svg>`;
  return Buffer.from(svg);
}
(async () => {
  const src = await sharp(SRC || path.join(PD, 'bed_heart_back.webp')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = src.info.width, H = src.info.height, S = src.data, D = Buffer.from(S);
  const get = (x, y) => { x = Math.max(0, Math.min(W - 1, x)); y = Math.max(0, Math.min(H - 1, Math.round(y))); const i = (y * W + x) * 4; return [S[i], S[i + 1], S[i + 2], S[i + 3]]; };
  const put = (x, y, p) => { const i = (y * W + x) * 4; D[i] = p[0]; D[i + 1] = p[1]; D[i + 2] = p[2]; D[i + 3] = p[3]; };
  const K = 0.53; // 머리판 윗변 기울기 (재서 얻음: x340→425 에서 y131→86)
  // 모서리는 아래에서 SVG로 (재서 얻은 선: 윗변 기울기 K, 테두리 굵기 5, 세로 테두리 x442~445 · x231~234)
  // ── 담요: 앞 담요와 같은 색으로 (채널별 평균·편차 맞춤) + 접힘 그늘 2줄
  const blanket = async (file) => { const { data } = await sharp(path.join(PD, file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return data; };
  const isLeo = (r, g, b, a) => a > 200 && r > g && g > b && r - b > 50 && r < 250; // 호피 바탕·점 (주황~갈색 계열, 핑크 시트 제외: 핑크는 b>g)
  const F = await blanket('bed_heart.webp');
  const stat = (buf, w, sel) => { const m = [0, 0, 0], v = [0, 0, 0]; let n = 0; for (let i = 0; i < buf.length; i += 4) if (sel(i)) { n++; for (let c = 0; c < 3; c++) { m[c] += buf[i + c]; v[c] += buf[i + c] ** 2; } } for (let c = 0; c < 3; c++) { m[c] /= n; v[c] = Math.sqrt(v[c] / n - m[c] ** 2); } return { m, v, n }; };
  // 바탕(밝은 털)과 점(진갈색)을 따로 앞 담요 색에 맞춤 — 한 번에 맞추면 점 대비가 죽음
  const L = (buf, i) => 0.3 * buf[i] + 0.59 * buf[i + 1] + 0.11 * buf[i + 2], SPOT = 105;
  const selF = (dark) => (i) => isLeo(F[i], F[i + 1], F[i + 2], F[i + 3]) && (L(F, i) < SPOT) === dark;
  const selB = (dark) => (i) => isLeo(D[i], D[i + 1], D[i + 2], D[i + 3]) && ((i / 4) % W) < 260 && (L(D, i) < SPOT) === dark;
  const fs0 = stat(F, W, selF(false)), fs1 = stat(F, W, selF(true)), bs0 = stat(D, W, selB(false)), bs1 = stat(D, W, selB(true));
  console.log('front base/spot', fs0.m.map(Math.round), fs1.m.map(Math.round), '| back base/spot', bs0.m.map(Math.round), bs1.m.map(Math.round));
  const leoPx = []; for (let p = 0; p < W * H; p++) { const i = p * 4; if (p % W < 260 && isLeo(D[i], D[i + 1], D[i + 2], D[i + 3])) leoPx.push(p); }
  // 밝기에 따라 부드럽게 섞은 비율로 곱함 (점은 거의 그대로, 바탕은 앞 담요 색으로) — 경계에서 얼룩 안 생김
  const kB = [0, 1, 2].map((c) => fs0.m[c] / bs0.m[c]), kS = [0, 1, 2].map((c) => fs1.m[c] / bs1.m[c]);
  for (const p of leoPx) { const i = p * 4, t = Math.max(0, Math.min(1, (L(D, i) - 90) / 80));
    for (let c = 0; c < 3; c++) D[i + c] = Math.max(0, Math.min(255, Math.round(D[i + c] * (kS[c] + (kB[c] - kS[c]) * t)))); }
  const base = await sharp(D, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();
  // 접힘: 담요 안쪽에만 (호피 칸 마스크로 자름) 대각선 그늘·빛
  const mask = Buffer.alloc(W * H * 4); for (let p = 0; p < W * H; p++) { const i = p * 4, x = p % W; if (x < 260 && isLeo(D[i], D[i + 1], D[i + 2], D[i + 3])) { mask[i + 3] = 255; } }
  const folds = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><filter id="b"><feGaussianBlur stdDeviation="3"/></filter></defs>
    <path d="M44 150 Q38 200 46 262" stroke="#3a1c0c" stroke-width="9" opacity=".22" fill="none" filter="url(#b)"/>
    <path d="M78 165 Q70 215 80 285" stroke="#3a1c0c" stroke-width="9" opacity=".2" fill="none" filter="url(#b)"/>
    <path d="M58 150 Q53 200 61 270" stroke="#fff1d0" stroke-width="5" opacity=".28" fill="none" filter="url(#b)"/>
    <path d="M94 170 Q88 220 96 288" stroke="#fff1d0" stroke-width="5" opacity=".24" fill="none" filter="url(#b)"/></svg>`);
  const foldLayer = await sharp(folds).png().toBuffer();
  const maskPng = await sharp(mask, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();
  const foldCut = await sharp(foldLayer).composite([{ input: maskPng, blend: 'dest-in' }]).png().toBuffer();
  await sharp(base).composite([{ input: foldCut }, { input: corners() }]).webp({ quality: 92, alphaQuality: 100 }).toFile(OUT);
  console.log('ok', OUT);
})();
