// 큐빅 얹기 네일(12/24 관리자: 고른 손톱 모양 · 색 위에 뿌리 쪽 큰 알 1 + 작은 알 2~4, 손가락마다 조금 다르게, 엄지는 크게)
//   알: src/gem-*.png (cut.cjs, 힉스필드 gpt_image_2_6 투명 1장). 실제 브랜드 없음, 투명 · 은빛만.
//   나오는 것: out/nail-gem-{len}-{shape}-{v}.png — 512×512 = 손톱 마스크(public/makeup/nail/mask/nail-mask-{len}-{shape}.png 128×128)의 4배 같은 틀.
//     v = a · b · c(손가락 3가지 배치) · t(엄지, 큰 알 더 크게). 마스크를 4px(4배 틀) 안쪽으로 줄인 칸 밖은 잘라 냄 → 짧은 손톱에서도 안 넘침.
//     알마다 1.5px 진한 선(51 선 색) + 아래 1.5px 옅은 그림자 → 하늘 · 흰 바탕에서도 알이 보임.
//   쓰는 법(3팀): nailPiece 에서 바탕색 · 그늘 · 아트 뒤, 광택 전에 drawImage(gem, 0, 0, 512, 512 의 maskBox 칸 → 손톱 W×H) — 마스크와 같은 칸을 잘라 같은 크기로(source-over).
//   node gemnail.cjs
const sharp = require('sharp'), path = require('path'), fs = require('fs'); const R = path.join(__dirname, '../../../..'), MASK = path.join(R, 'public/makeup/nail/mask'), OUT = path.join(__dirname, 'out'), SRC = path.join(__dirname, 'src');
const Z = 4, S = 128 * Z, LINE = [56, 16, 32];
// [알 파일, 가운데 x, 가운데 y(128 틀), 지름(128 틀)] — 뿌리 = 아래(y 126), 손톱 폭 x 41~86
const BIG = 'gem-00.png', BIG2 = 'gem-02.png', HEART = 'gem-06.png', SM = ['gem-08.png', 'gem-09.png', 'gem-10.png', 'gem-12.png', 'gem-13.png', 'gem-14.png'];
const LAY = { // 비대칭(위로 둥글게 늘어놓으면 발바닥 무늬처럼 보여서 대각선 · 한쪽으로)
  a: [[BIG, 63, 108, 21], [SM[0], 80, 94, 7.5], [SM[4], 73, 84, 5.5], [SM[3], 47, 114, 6]],
  b: [[BIG2, 57, 108, 20], [SM[1], 79, 110, 8.5], [SM[5], 79, 97, 6.5], [SM[3], 74, 87, 5], [SM[4], 46, 95, 5]],
  c: [[HEART, 61, 106, 21], [SM[2], 79, 95, 7], [SM[4], 47, 116, 5.5]],
  t: [[BIG, 65, 105, 26], [SM[0], 49, 94, 8], [SM[1], 81, 116, 6.5], [SM[4], 56, 84, 5.5]],
};
(async () => { fs.mkdirSync(OUT, { recursive: true }); const cache = {};
  const gem = async (f, d) => { const k = f + d; if (cache[k]) return cache[k]; const m = await sharp(path.join(SRC, f)).metadata(); const sc = (d * Z) / Math.max(m.width, m.height); const w = Math.max(1, Math.round(m.width * sc)), h = Math.max(1, Math.round(m.height * sc)); return (cache[k] = { buf: await sharp(path.join(SRC, f)).resize(w, h, { kernel: 'lanczos3' }).raw().toBuffer(), w, h }); };
  let n = 0; for (const len of ['short', 'mid', 'long']) for (const shape of ['round', 'almond', 'square', 'stiletto']) {
    const mk = await sharp(path.join(MASK, `nail-mask-${len}-${shape}.png`)).ensureAlpha().resize(S, S, { kernel: 'lanczos3' }).raw().toBuffer(); const ins = new Uint8Array(S * S); const E = 4; // 4px 안쪽
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let ok = mk[(y * S + x) * 4 + 3] > 128; for (let dy = -E; dy <= E && ok; dy += 2) for (let dx = -E; dx <= E && ok; dx += 2) { const yy = y + dy, xx = x + dx; if (yy < 0 || yy >= S || xx < 0 || xx >= S || mk[(yy * S + xx) * 4 + 3] <= 128) ok = false; } ins[y * S + x] = ok ? 1 : 0; }
    for (const v of Object.keys(LAY)) { const o = Buffer.alloc(S * S * 4); const g = Buffer.alloc(S * S * 4);
      for (const [f, cx, cy, d] of LAY[v]) { const q = await gem(f, d); const x0 = Math.round(cx * Z - q.w / 2), y0 = Math.round(cy * Z - q.h / 2); for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w; x++) { const X = x0 + x, Y = y0 + y; if (X < 0 || Y < 0 || X >= S || Y >= S) continue; const s = (y * q.w + x) * 4, a = q.buf[s + 3] / 255; if (!a) continue; const j = (Y * S + X) * 4; for (let c = 0; c < 3; c++) g[j + c] = Math.round(q.buf[s + c] * a + g[j + c] * (1 - a) * g[j + 3] / 255 / Math.max(1e-6, a + (1 - a) * g[j + 3] / 255)); g[j + 3] = Math.round(255 * (a + (1 - a) * g[j + 3] / 255)); } }
      // 그림자(아래 6px · 4배 틀) → 선(알 둘레 8px) → 알
      const near = (X, Y, r) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (dx * dx + dy * dy > r * r) continue; const xx = X + dx, yy = Y + dy; if (xx >= 0 && yy >= 0 && xx < S && yy < S && g[(yy * S + xx) * 4 + 3] > 140) return true; } return false; };
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const j = (y * S + x) * 4; if (!ins[y * S + x]) continue; const ga = g[j + 3] / 255; let ba = 0, br = [0, 0, 0];
        if (ga < 1 && near(x, y, 6)) { ba = 0.85; br = LINE; } else if (ga < 1 && y >= 6 && near(x, y - 6, 6)) { ba = 0.3; br = [70, 20, 45]; }
        const a = ga + ba * (1 - ga); if (!a) continue; for (let c = 0; c < 3; c++) o[j + c] = Math.round((g[j + c] * ga + br[c] * ba * (1 - ga)) / a); o[j + 3] = Math.round(255 * a); }
      await sharp(o, { raw: { width: S, height: S, channels: 4 } }).png().toFile(path.join(OUT, `nail-gem-${len}-${shape}-${v}.png`)); n++; } }
  console.log(n, 'files'); })();
