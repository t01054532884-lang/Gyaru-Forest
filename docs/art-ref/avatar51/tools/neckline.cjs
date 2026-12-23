// 목 옆 선 마감 (관리자팀 12/24): 티 층에 남은 목 선 부스러기를 지우고, 목 층 선을 01-a 선으로 이어 줌. hemsplit · jaw4 뒤에 한 번 실행
const path = require('path'), sharp = require('sharp'); const A = path.resolve(__dirname, '..'), W = 1024, H = 1536;
const raw = (f) => sharp(path.join(A, f)).ensureAlpha().raw().toBuffer(), save = (b, f) => sharp(b, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(A, f));
(async () => { const O = await raw('gpt/01-a.webp'), lum = (d, j) => 0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2];
  await Promise.all(['orig', 'mask', 'fixed'].map(async (k) => { const f = `bun/doll/tee_${k}.png`, b = await raw(f); for (let y = 455; y < 469; y++) for (let x = 480; x < 548; x++) b[(y * W + x) * 4 + 3] = 0; await save(b, f); }));
  await Promise.all(['default', 'baby', 'slim', 'heart', 'square'].map(async (s) => { const f = `face/doll2/neck_${s}_orig.png`, b = await raw(f); for (let y = 448; y < 472; y++) for (let x = 477; x < 550; x++) { if (x > 493 && x < 533) continue; const j = (y * W + x) * 4; if (O[j + 3] > 100 && lum(O, j) < 75) for (let c = 0; c < 4; c++) b[j + c] = O[j + c]; } await save(b, f); }));
})();
