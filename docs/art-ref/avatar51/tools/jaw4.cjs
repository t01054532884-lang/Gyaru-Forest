// 얼굴형 4종(계란 · V라인 · 각진 · 긴)을 기본(동글) 얼굴에서 턱선만 바꿔 다시 그림 (관리자팀 12/24, 제작자: "너무 작고 어색해")
// 전에는 눈 높이부터 깎여 눈이 얼굴 밖으로 나왔음 → 볼(y 390)까지는 기본 너비 이상, 그 아래만 모양을 다르게. 귀 · 목은 기본과 같음
// 실행 (garu-app 에서): NODE_PATH=server/node_modules node docs/art-ref/avatar51/tools/jaw4.cjs → doll51-build.cjs
const path = require('path'), sharp = require('sharp'); const D2 = path.resolve(__dirname, '../face/doll2'), W = 1024, H = 1536, CX = 512, TH = 5.6, Y0 = 342;
const J = { // [y, 선 안쪽 반폭]
  baby: [[326, 133.5], [342, 128], [366, 120], [390, 111], [406, 101.5], [420, 88], [434, 67], [446, 43], [454, 20], [457, 0]],
  heart: [[326, 133.5], [342, 128], [366, 121], [388, 114], [402, 106.5], [415, 95], [427, 79], [437, 61.5], [446, 43], [452.5, 26], [455.5, 12], [456, 0]], // 볼은 통통 · 턱 끝은 작고 둥글게 (제작자 12/24: "너무 말그대로 V")
  square: [[326, 133.5], [342, 127.5], [366, 118.5], [390, 109], [408, 101], [421, 91.5], [432, 75.5], [441, 54], [448, 32], [452, 14], [453, 0]], // 볼을 줄이고 턱선만 살짝 또렷하게 (제작자 12/24: "각진은 넘 뚱뚱")
  slim: [[326, 133.5], [342, 128], [366, 120.5], [390, 112.5], [410, 102], [426, 87], [440, 68], [452, 45], [460, 21], [463, 0]],
};
const raw = (f) => sharp(path.join(D2, f)).ensureAlpha().raw().toBuffer(), save = (b, f) => sharp(b, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D2, f));
const spline = (P) => { let s = `M${P[0].join(' ')}`; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; s += ` C${b[0] + (c[0] - a[0]) / 6} ${b[1] + (c[1] - a[1]) / 6} ${c[0] - (d[0] - b[0]) / 6} ${c[1] - (d[1] - b[1]) / 6} ${c[0]} ${c[1]}`; } return s; };
(async () => { const F = await raw('face_base_default_orig.png'), BL = await raw('blush_default_orig.png'), lum = (d, j) => 0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2];
  const sk = (300 * W + CX) * 4, SK = `rgb(${F[sk]},${F[sk + 1]},${F[sk + 2]})`; let ln = null; for (let x = CX; x < W; x++) { const j = (290 * W + x) * 4; if (lum(F, j) < 60) { ln = (290 * W + x + 2) * 4; break; } } const LN = `rgb(${F[ln]},${F[ln + 1]},${F[ln + 2]})`; console.log(SK, LN);
  for (const [name, P] of Object.entries(J)) { const o = Buffer.from(F);
    for (let y = Y0; y < 480; y++) { let r = 0; while (lum(F, (y * W + CX + r) * 4) >= 90 && r < 200) r++; for (let x = 300; x < 724; x++) if (y > 402 || Math.abs(x - CX) <= r + 7) o[(y * W + x) * 4 + 3] = 0; }
    const R = P.map(([y, h]) => [CX + h + (h ? TH / 2 : 0), y + (h ? 0 : TH / 2)]), Q = [...R, ...R.slice(0, -1).reverse().map(([x, y]) => [2 * CX - x, y])], p = spline(Q);
    const big = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W * 4}" height="${600 * 4}" viewBox="0 0 ${W} 600"><path d="${p} Z" fill="${SK}"/><path d="${p}" fill="none" stroke="${LN}" stroke-width="${TH}" stroke-linejoin="round"/></svg>`)).resize(W, 600, { kernel: 'lanczos3' }).ensureAlpha().raw().toBuffer();
    for (let y = Y0; y < 480; y++) for (let x = 0; x < W; x++) { const j = (y * W + x) * 4, a = big[j + 3] / 255; if (!a) continue; const b = o[j + 3] / 255, q = a + b * (1 - a); for (let c = 0; c < 3; c++) o[j + c] = Math.round((big[j + c] * a + o[j + c] * b * (1 - a)) / q); o[j + 3] = Math.round(q * 255); }
    await save(o, `face_base_${name}_orig.png`); await sharp(path.join(D2, 'neck_default_orig.png')).toFile(path.join(D2, `neck_${name}_orig.png`));
    const b = Buffer.from(BL); for (let j = 0; j < b.length; j += 4) if (b[j + 3] && lum(o, j) < 100) b[j + 3] = 0; await save(b, `blush_${name}_orig.png`); }
})();
