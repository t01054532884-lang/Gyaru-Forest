// 턱 옆(옆 가닥 안쪽) 정리 — 좁은 얼굴형에서 드러나는 것만
// 1) (--face 일 때만. 지금은 안 씀 — 귀는 earfit.cjs 로 얼굴 뒤에 온전히 붙임) slim · heart 귀 끝 정리. 줄마다 얼굴 가운데에서 바깥으로 피부 → 윤곽선(어두운 줄)을 지나, 윤곽선 바깥 ~ 옆 가닥 사이에 드러나는 점만 지움(귀 밑 덩어리 · 살색 티). 가닥 밑과 그 바깥 귀는 그대로
// 2) hair_back: 같은 칸에서 3×3 열기로 1~2px 가는 실선을 지우고, 옆 가닥(hair_front) 밖으로 나온 점도 지움
const path = require('path'), fs = require('fs'); const sharp = require('sharp'); const D2 = path.join(__dirname, '../doll2'), W = 1024, H = 1536, N = W * H;
const Y0 = 382, Y1 = 440, CX = 512, maxRun = 8; const lum = (b, j) => 0.299 * b[j * 4] + 0.587 * b[j * 4 + 1] + 0.114 * b[j * 4 + 2];
const load = (f) => sharp(path.join(D2, f)).ensureAlpha().raw().toBuffer(); const save = (f, b) => sharp(b, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D2, f));
(async () => {
  const hf = await load('hair_front_orig.png');
  if (process.argv.includes('--face')) for (const f of fs.readdirSync(D2).filter((n) => /^face_base_(slim|heart)_orig\.png$/.test(n))) { const b = await load(f); let rm = 0;
    for (let y = Y0; y < Y1; y++) for (const side of [-1, 1]) { let x = CX, st = 0, run = 0; for (; x > 280 && x < 744; x += side) { const j = y * W + x, a = b[j * 4 + 3]; if (st === 0) { if (a > 128 && lum(b, j) < 90) { st = 1; run = 1; } else if (a < 30) break; } else if (st === 1) { if (a > 60 && lum(b, j) < 110) { run++; if (run > maxRun) { st = 2; } } else { st = 2; } } if (st === 2) { if (hf[j * 4 + 3] >= 128) break; let near = false; for (let d = 1; d <= 4; d++) { const q = j + side * d; if (hf[q * 4 + 3] >= 128) { near = true; break; } } if (a && near) { b[j * 4 + 3] = 0; rm++; } } } } /* 옆 가닥에 닿으면 멈춤 — 가닥 밑 · 바깥 귀는 그대로(머리 뺀 얼굴용) */
    for (let y = Y0 - 10; y < Y1; y++) for (let x = 300; x < 724; x++) { const j = y * W + x; if (!b[j * 4 + 3]) continue; let nb = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && b[((y + dy) * W + x + dx) * 4 + 3] > 20) nb++; if (nb < 2) { b[j * 4 + 3] = 0; rm++; } } /* 외딴 점 */
    await save(f, b); console.log(f, 'px removed', rm); }
  const f = 'hair_back_orig.png', b = await load(f); const m = new Uint8Array(N); for (let j = 0; j < N; j++) m[j] = b[j * 4 + 3] > 40 ? 1 : 0; let rm = 0;
  const inZone = (x, y) => y >= 392 && y < 445 && ((x > 370 && x < 430) || (x > 594 && x < 654));
  const er = new Uint8Array(N); for (let y = 385; y < 452; y++) for (let x = 360; x < 664; x++) { let on = 1; for (let dy = -1; dy <= 1 && on; dy++) for (let dx = -1; dx <= 1; dx++) if (!m[(y + dy) * W + x + dx]) { on = 0; break; } er[y * W + x] = on; }
  for (let y = 392; y < 445; y++) for (let x = 360; x < 664; x++) { if (!inZone(x, y)) continue; const j = y * W + x; if (!b[j * 4 + 3]) continue; let keep = 0; for (let dy = -1; dy <= 1 && !keep; dy++) for (let dx = -1; dx <= 1; dx++) if (er[(y + dy) * W + x + dx]) { keep = 1; break; } if (!keep) { b[j * 4 + 3] = 0; rm++; } }
  { const hf = await load('hair_front_orig.png'); for (let y = 380; y < 445; y++) for (let x = 360; x < 664; x++) { if (!((x > 370 && x < 430) || (x > 594 && x < 654))) continue; const j = y * W + x; if (b[j * 4 + 3] && hf[j * 4 + 3] < 128) { b[j * 4 + 3] = 0; rm++; } } } /* 옆 가닥 밖으로 1px 삐져나온 뒷머리 */
  await save(f, b); console.log(f, 'thin px removed', rm);
})();
