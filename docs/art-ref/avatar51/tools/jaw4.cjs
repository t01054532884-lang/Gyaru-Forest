// 얼굴형 5종 턱선 (관리자팀 12/24): 제작자가 준 얼굴형 그림 gpt/F5-faces.png 의 턱 안쪽 선을 재서(5px 마다) 우리 얼굴에 옮김 — 눈 · 귀 · 이마는 그대로
// 옮기는 식: 반폭 × 0.797 (머리 폭 177 → 141), y = 352 + (r − 290) × 0.68 (눈높이 맞춤). r = 그림에서 윗줄 기준 y
// 실행 (garu-app 에서): NODE_PATH=server/node_modules node docs/art-ref/avatar51/tools/jaw4.cjs → blush51.cjs → doll51-build.cjs. 바탕은 face/base0 (고치기 전 기본 얼굴)
const path = require('path'), sharp = require('sharp'); const D2 = path.resolve(__dirname, '../face/doll2'), W = 1024, H = 1536, CX = 512, TH = 5.6, Y0 = 342;
const REF = { // [r, 반폭]
  default: [[340, 145], [352, 142.6], [364, 138.4], [376, 133.4], [388, 125.4], [398, 116], [408, 103], [417, 88], [425, 71], [432, 49.5], [437, 28], [441, 0]], // 베이비 (가운데 위)
  baby: [[340, 139.5], [352, 135.2], [364, 130], [376, 123.2], [388, 113], [398, 102.4], [408, 88.5], [417, 73.2], [425, 56], [432, 36], [436, 20], [439, 0]], // 내추럴 (왼쪽 위)
  heart: [[340, 139.5], [352, 134.2], [364, 127.2], [376, 118.1], [388, 106.5], [398, 94.6], [408, 80.2], [417, 65.6], [425, 51], [432, 35], [438, 17], [442, 0]], // 하트 (오른쪽 위)
  slim: [[340, 137.5], [352, 133.7], [364, 128.1], [376, 121.4], [388, 113.1], [400, 102.5], [412, 89.4], [423, 74.5], [433, 58], [441, 41], [447, 23], [451, 0]], // 모델 (왼쪽 아래)
  square: [[340, 144.5], [352, 141.4], [364, 137.8], [376, 132.5], [388, 126.2], [398, 119], [407, 109.5], [415, 97.5], [423, 80.5], [431, 58.3], [438, 34], [442, 17], [444, 0]], // 시크 (오른쪽 아래)
};
const J = Object.fromEntries(Object.entries(REF).map(([k, P]) => { const Q = P.map(([r, h]) => [352 + (r - 290) * 0.68, h * 0.797]), d = (Q[0][1] - 111.5) * 0.55; return [k, [[326, 133.5], [342, 128 + d * 0.3], [364, 119.5 + d], ...Q]]; }));
const save = (b, f) => sharp(b, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D2, f));
const spline = (P) => { let s = `M${P[0].join(' ')}`; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; s += ` C${b[0] + (c[0] - a[0]) / 6} ${b[1] + (c[1] - a[1]) / 6} ${c[0] - (d[0] - b[0]) / 6} ${c[1] - (d[1] - b[1]) / 6} ${c[0]} ${c[1]}`; } return s; };
(async () => { const F = await sharp(path.join(D2, '../base0/face_base_default_orig.png')).ensureAlpha().raw().toBuffer(), lum = (d, j) => 0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2];
  const sk = (300 * W + CX) * 4, SK = `rgb(${F[sk]},${F[sk + 1]},${F[sk + 2]})`; let ln = null; for (let x = CX; x < W; x++) { const j = (290 * W + x) * 4; if (lum(F, j) < 60) { ln = (290 * W + x + 2) * 4; break; } } const LN = `rgb(${F[ln]},${F[ln + 1]},${F[ln + 2]})`; console.log(SK, LN);
  for (const [name, P] of Object.entries(J)) { const o = Buffer.from(F);
    for (let y = Y0; y < 480; y++) { let r = 0; while (lum(F, (y * W + CX + r) * 4) >= 90 && r < 200) r++; for (let x = 300; x < 724; x++) if (y > 402 || Math.abs(x - CX) <= r + 7) o[(y * W + x) * 4 + 3] = 0; }
    const R = P.map(([y, h]) => [CX + h + (h ? TH / 2 : 0), y + (h ? 0 : TH / 2)]), Q = [...R, ...R.slice(0, -1).reverse().map(([x, y]) => [2 * CX - x, y])], p = spline(Q);
    const big = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W * 4}" height="${600 * 4}" viewBox="0 0 ${W} 600"><path d="${p} Z" fill="${SK}"/><path d="${p}" fill="none" stroke="${LN}" stroke-width="${TH}" stroke-linejoin="round"/></svg>`)).resize(W, 600, { kernel: 'lanczos3' }).ensureAlpha().raw().toBuffer();
    for (let y = Y0; y < 480; y++) for (let x = 0; x < W; x++) { const j = (y * W + x) * 4, a = big[j + 3] / 255; if (!a) continue; const b = o[j + 3] / 255, q = a + b * (1 - a); for (let c = 0; c < 3; c++) o[j + c] = Math.round((big[j + c] * a + o[j + c] * b * (1 - a)) / q); o[j + 3] = Math.round(q * 255); }
    await save(o, `face_base_${name}_orig.png`); }
})();
