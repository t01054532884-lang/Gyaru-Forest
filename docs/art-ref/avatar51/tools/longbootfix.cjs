// 니하이 롱부츠 관통선 (제작자 12/29): 입구 뒤쪽 테두리가 다리 앞을 가로질렀음 → 다리 자리에서는 지우고(다리 뒤로), 다리 옆 빈틈은 부츠 안쪽 어두운 색으로 채움
//  사용: NODE_PATH=server/node_modules node docs/art-ref/avatar51/tools/longbootfix.cjs <고치기 전 long_boots PNG 폴더>   (고친 파일에 다시 돌리지 않기)
const s = require('sharp'), path = require('path'), fs = require('fs');
const IN = process.argv[2], A = 'docs/art-ref/avatar51/', OUT = A + 'wear/C/doll/', W = 1024, H = 1536, DARK = [0x5c, 0x14, 0x32];
const ld = (f) => s(f).ensureAlpha().raw().toBuffer(), RAW = { raw: { width: W, height: H, channels: 4 } };
(async () => { for (const [b, body] of [['', A + 'bun/doll/body_orig.png'], ['back_', A + 'face/doll2/back_body_orig.png']]) {
  const leg = await ld(body), src = await ld(path.join(IN, b + 'long_boots_orig.png')), L = {}; for (const k of ['orig', 'mask', 'fixed', 'gloss']) { const f = path.join(IN, `${b}long_boots_${k}.png`); if (fs.existsSync(f)) L[k] = await ld(f); }
  const al = (x, y) => src[(y * W + x) * 4 + 3]; let cols = 0;
  for (let x = 370; x <= 655; x++) { let top = -1, o0 = -1, o1 = -1; for (let y = 1010; y < 1062; y++) { const a = al(x, y); if (top < 0) { if (a > 128) top = y; } else if (o0 < 0) { if (a < 128) o0 = y; } else if (a >= 128) { o1 = y - 1; break; } }
    if (o0 < 0 || o1 < 0) continue; cols++;
    for (let y = 1005; y <= o1 + 1; y++) { const i = (y * W + x) * 4, keep = 1 - leg[i + 3] / 255; // 다리(외곽선 포함) 밖만 남김
      for (const k in L) { const d = L[k]; if (y >= o0 - 1 && (k === 'orig' || k === 'fixed')) { const a = d[i + 3] / 255; for (let c = 0; c < 3; c++) d[i + c] = Math.round(d[i + c] * a + DARK[c] * (1 - a)); // 입구 안 빈틈 = 안쪽 어두운 색
        d[i + 3] = y > o1 ? Math.max(d[i + 3], Math.round(255 * keep)) : Math.round(255 * keep); } else if (y <= o1) d[i + 3] = Math.round(d[i + 3] * keep); } } }
  if (cols < 180 || cols > 240) throw new Error('입구 폭이 이상함 ' + cols);
  for (const k in L) await s(L[k], RAW).png().toFile(`${OUT}${b}long_boots_${k}.png`); console.log(b + '입구 줄', cols); } })();
