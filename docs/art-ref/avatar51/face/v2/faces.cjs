// face_base_<shape> + ears: 07 머리 윤곽(대칭) → 얼굴형은 08 의 각 칸 윤곽을 07 크기로 옮겨 눈 높이 아래만 바꿈. 4배 SVG 로 그려 줄임
const path = require('path'); const { L, sharp, W, H, N } = require('../tools/flib.cjs'); const { headContour } = require('./contour.cjs'); const { SK, LN, TH, to01, save, profile, warp, GPT, CF } = require('./build.cjs');
const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
const smooth = (a, R) => a.map((_, i) => { let s = 0, n = 0; for (let k = -R; k <= R; k++) { const v = a[i + k]; if (v != null) { s += v; n++; } } return s / n; });
(async () => {
  const B7 = [250, 40, 1290, 1000], h7 = await headContour(GPT('07-face.webp'), B7, [763, 500]); const w7 = B7[2] - B7[0], hh7 = B7[3] - B7[1];
  const P7 = profile(h7.mask, w7, hh7); const top7 = P7[0][0] + B7[1], chin7 = P7[P7.length - 1][0] + B7[1], H7 = chin7 - top7, cx7 = P7.reduce((s, [, l, r]) => s + (l + r) / 2, 0) / P7.length + B7[0];
  const hw7 = new Map(P7.map(([y, l, r]) => [y + B7[1], (r - l) / 2 + 0.5])), hw7max = Math.max(...hw7.values());
  const eyeT = (F7y(CF) - top7) / H7; function F7y(c) { return c.fit07.cy0; }
  const cols = CF.shapes.cols, names = CF.shapes.types; const P8 = [];
  for (const [i, [x0, x1]] of cols.entries()) { const b = [x0, 60, x1, 560], h = await headContour(GPT('08-faceshapes.webp'), b, [(x0 + x1) >> 1, 300]); const pr = profile(h.mask, x1 - x0, 500); const top = pr[0][0], chin = pr[pr.length - 1][0]; P8.push({ name: names[i], top, chin, hw: new Map(pr.map(([y, l, r]) => [y, (r - l) / 2 + 0.5])), max: Math.max(...pr.map(([, l, r]) => (r - l) / 2 + 0.5)) }); }
  const Pp = P8[0], Hp = Pp.chin - Pp.top;
  // 07 좌표 행 y → 반폭. shape: 눈 높이(eyeT) 위는 07, eyeT~eyeT+0.12 섞고 아래는 08 칸 윤곽(07 크기로)
  function shapeHW(s, tw = {}) { const out = []; const len = tw.len || 1, wide = tw.wide || 1; const sH0 = s ? (s.chin - s.top) / Hp : 1, sH = eyeT + (sH0 - eyeT) * len, yEnd = top7 + H7 * sH; for (let y = top7; y <= Math.ceil(Math.max(chin7, yEnd)); y++) { const t = (y - top7) / H7; const a = hw7.get(y); let b = null;
      if (s) { const t8 = t <= eyeT ? t : eyeT + (t - eyeT) / len; const y8 = s.top + t8 * Hp; const v = s.hw.get(Math.round(y8)); if (v != null) b = v / Pp.max * hw7max * (t > eyeT ? 1 + (wide - 1) * ((u) => u * u * (3 - 2 * u))(Math.min(1, (t - eyeT) / 0.3)) : 1); }
      const k = !s ? 0 : Math.max(0, Math.min(1, (t - eyeT) / 0.12)); let v = a == null ? b : b == null ? (k > 0.5 ? null : a) : a * (1 - k) + b * k; if (s && t > eyeT + 0.12) v = b; if (v == null) continue; out.push([y, v]); } return out; }
  const shapes = { default: null, baby: P8[names.indexOf('baby')], slim: P8[names.indexOf('slim')], heart: P8[names.indexOf('heart')], square: P8[names.indexOf('square')] };
  // 귀: 07 에서 머리 면(선 포함 바깥 18px) 밖 · 턱 위 · 흰 바탕이 아닌 점
  const { data: d7, info } = await sharp(GPT('07-face.webp')).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const SW = info.width, SH = info.height;
  const near = L.dilate(h7.mask, w7, hh7, 18), ear = Buffer.alloc(SW * SH * 4);
  for (let y = CF.v2EarRows[0]; y < CF.v2EarRows[1]; y++) for (let x = B7[0]; x < B7[2]; x++) { const k = (y - B7[1]) * w7 + x - B7[0]; if (near[k]) continue; const j = (y * SW + x) * 4, mn = Math.min(d7[j], d7[j + 1], d7[j + 2]); const a = Math.max(0, Math.min(1, (246 - mn) / 36)) * d7[j + 3] / 255; if (a < 0.01) continue; for (let c = 0; c < 3; c++) ear[j + c] = d7[j + c]; ear[j + 3] = Math.round(a * 255); }
  // 귀 조각 중 큰 덩어리 2개만
  const F7 = CF.fit07; const earD = warp(ear, SW, SH, (x, y) => [F7.cx0 + (x - F7.cx1) / F7.sx, F7.cy0 + (y - F7.cy1) / F7.sy], [300, 150, 724, 500]);
  const Z = 4, CB = [300, 150, 724, 500], cw = CB[2] - CB[0], ch = CB[3] - CB[1];
  const hwDef = new Map(shapeHW(null).map(([y, v]) => [y, v]));
  for (const [name, s] of Object.entries(shapes)) { const hw = shapeHW(s, (CF.v2Shape || {})[name]), sm = smooth(hw.map(([, v]) => v), 4), half = TH / 2;
    const pts = []; hw.forEach(([y], i) => { const [X, Y] = to01(cx7 + sm[i], y); pts.push([X + half, Y]); }); const ptsL = hw.map(([y], i) => { const [X, Y] = to01(cx7 - sm[i], y); return [X - half, Y]; }).reverse();
    // 턱 끝 · 정수리는 선 반 굵기만큼 바깥으로
    const yTop = pts[0][1] - half, yBot = pts[pts.length - 1][1] + half; const all = [[pts[0][0] - (pts[0][0] - ptsL[ptsL.length - 1][0]) / 2, yTop], ...pts, [(pts[pts.length - 1][0] + ptsL[0][0]) / 2, yBot], ...ptsL];
    const dpath = 'M' + all.map(([x, y]) => ((x - CB[0]) * Z).toFixed(1) + ' ' + ((y - CB[1]) * Z).toFixed(1)).join(' L') + ' Z';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cw * Z}" height="${ch * Z}"><path d="${dpath}" fill="${hex(SK)}" stroke="${hex(LN)}" stroke-width="${(CF.v2Stroke || TH) * Z}" stroke-linejoin="round"/></svg>`;
    const small = await sharp(Buffer.from(svg)).resize(cw, ch, { kernel: 'lanczos3' }).ensureAlpha().raw().toBuffer();
    // 귀: 얼굴이 좁아진 만큼 안쪽으로 옮김(귀 가운데 높이에서 잼)
    const yE = Math.round(CF.v2EarMid), hS = new Map(hw.map(([y, v]) => [y, v])), sh = Math.min(CF.v2EarShiftMax ?? 99, Math.round(((hwDef.get(yE) || 0) - (hS.get(yE) || hwDef.get(yE) || 0)) * F7.sx));
    const earS = Buffer.alloc(N * 4); for (let y = CB[1]; y < CB[3]; y++) for (let x = CB[0]; x < CB[2]; x++) { const j = (y * W + x) * 4; if (!earD[j + 3]) continue; const xx = x < 512 ? x + sh : x - sh, q = (y * W + xx) * 4; for (let c = 0; c < 4; c++) earS[q + c] = earD[j + c]; }
    const o = Buffer.alloc(N * 4); for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const q = (y * cw + x) * 4, j = ((y + CB[1]) * W + x + CB[0]) * 4, a = small[q + 3] / 255, e = earS[j + 3] / 255; const A2 = a + e * (1 - a); if (A2 <= 0) continue; for (let c = 0; c < 3; c++) o[j + c] = Math.round((small[q + c] * a + earS[j + c] * e * (1 - a)) / A2); o[j + 3] = Math.round(A2 * 255); }
    await save('face_base_' + name, o); console.log(name, 'chin', yBot.toFixed(1)); }
})();
