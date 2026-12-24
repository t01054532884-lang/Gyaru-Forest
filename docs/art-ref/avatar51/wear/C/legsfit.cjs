// 다리에 딱 붙는 양말 · 스타킹 점 짝(12/24 need-art) → pairs-legs.json (fitC.cjs 가 읽음)
//   원본 다리 칸마다 줄 14개: 원본 가장 바깥 불투명 점(그물 구멍이 있어도) 왼 · 오 → 틀 몸 다리 가장자리 ± m, 세로는 ty0 ~ ty1 로 곧게
//   몸 = 앞 bun/doll/body_orig, 뒤 face/doll2/back_body_orig (다리 칸은 이전 줄 가운데에서 찾아 발까지 따라감)
//   줄은 위 · 아래 5% 를 뺀 사이(둥근 테 · 발끝은 좁아서 몸 폭에 맞추면 퍼짐)
//   node legsfit.cjs
const path = require('path'), fs = require('fs'), sharp = require('sharp'); const HF = path.join(__dirname, '../../gpt/hf'), R = path.join(__dirname, '../..'); const W = 1024;
const SPEC = {
  snow_tights: { src: 'C26-snowtights-leopardwarmer.webp', f: [[385, 18, 651, 976], [708, 18, 973, 976]], b: [[1487, 19, 1753, 957], [1812, 19, 2078, 957]], ty0: 845, ty1: 1428, m: 2 },
  fishnet: { src: 'C19b-fishnet.webp', f: [[321, 53, 662, 1638], [692, 53, 1033, 1638]], b: [[1429, 54, 1769, 1628], [1799, 54, 2140, 1628]], ty0: 845, ty1: 1428, m: 1 },
  rudolph_knee: { src: 'C27-leopardwarmer-reindeersocks.webp', f: [[360, 864, 659, 1639], [700, 864, 995, 1639]], b: [[1464, 872, 1767, 1631], [1804, 872, 2107, 1631]], ty0: 985, ty1: 1428, m: 3 }, /* 루돌프 니삭스(털 테) */
  knee_socks: { src: 'C19a-kneesocks.webp', f: [[362, 18, 652, 968], [708, 17, 997, 968]], b: [[1481, 19, 1758, 930], [1808, 19, 2085, 930]], ty0: 985, ty1: 1428, m: 3 },
};
const runAt = (d, y, x) => { if (d[(y * W + x) * 4 + 3] < 128) { let k = 1; while (k < 40) { if (d[(y * W + x + k) * 4 + 3] >= 128) { x += k; break; } if (d[(y * W + x - k) * 4 + 3] >= 128) { x -= k; break; } k++; } if (k >= 40) return null; } let l = x, r = x; while (d[(y * W + l - 1) * 4 + 3] >= 128) l--; while (d[(y * W + r + 1) * 4 + 3] >= 128) r++; return [l, r]; };
(async () => { const body = { f: await sharp(path.join(R, 'bun/doll/body_orig.png')).ensureAlpha().raw().toBuffer(), b: await sharp(path.join(R, 'face/doll2/back_body_orig.png')).ensureAlpha().raw().toBuffer() };
  const out = {}; for (const [id, s] of Object.entries(SPEC)) { const { data, info } = await sharp(path.join(HF, s.src)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const SW = info.width; const op = (x, y) => data[(y * SW + x) * 4 + 3] >= 128;
    for (const side of ['f', 'b']) { const parts = []; s[side].forEach((bx, li) => { const P = []; let cx = li ? 579 : 445; const n = 14;
        for (let i = 0; i <= n; i++) { const t = 0.05 + 0.9 * i / n; /* 맨 위 · 맨 아래 줄은 둥근 테 · 발끝이라 좁음 → 빼고 늘려 맞춤 */ const ys = Math.round(bx[1] + 3 + (bx[3] - bx[1] - 6) * t); let l = -1, r = -1; for (let x = bx[0]; x <= bx[2]; x++) if (op(x, ys)) { if (l < 0) l = x; r = x; } if (l < 0) continue;
          const yf = Math.round(s.ty0 + (s.ty1 - s.ty0) * t); const br = runAt(body[side], Math.min(yf, 1410), cx); if (!br) continue; cx = Math.round((br[0] + br[1]) / 2);
          P.push([br[0] - s.m, yf, l, ys], [br[1] + s.m, yf, r, ys], [cx, yf, (l + r) / 2, ys]); }
        parts.push({ clip: [bx[0] - 6, bx[1] - 6, bx[2] + 6, bx[3] + 6], pairs: P }); });
      out[(side === 'b' ? 'back_' : '') + id] = { src: s.src, parts }; } console.log(id, out[id].parts.map((p) => p.pairs.length).join('/')); }
  fs.writeFileSync(path.join(__dirname, 'pairs-legs.json'), JSON.stringify(out)); })();
