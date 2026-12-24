// (12/24 C9~: 옷 밑단 아래로 보이는 다리는 안 셈 — 같은 칸 40px 아래에 옷이 있는 몸 점만 = 옷 옆으로 나온 살)
// 티 + 치마를 같이 입었을 때 허리 옆(y 680~780, 몸통 바깥 45px 띠)에서 몸 점(알파 ≥ 128)이 옷 둘 다 < 128 인 곳 수 — 0 이어야 함(12/24 관리자 검수: 데님 허리 옆 살 혹)
const sharp = require('sharp'); const W = 1024;
async function waistExposed(bodyF, layers, y0 = 680, y1 = 780) { const rd = async (f) => sharp(f).ensureAlpha().raw().toBuffer(); const b = await rd(bodyF); const Ls = await Promise.all(layers.map(rd)); const res = [];
  for (const side of [0, 1]) { let n = 0; const pts = []; for (let y = y0; y < y1; y++) { // 몸통 = 가운데(512)에서 바깥으로 이어진 조각의 바깥 끝 45px
      let e = 512; if (!side) { while (e > 0 && b[(y * W + e - 1) * 4 + 3] >= 128) e--; } else { while (e < W - 1 && b[(y * W + e + 1) * 4 + 3] >= 128) e++; }
      for (let k = 0; k < 45; k++) { const x = side ? e - k : e + k; const j = (y * W + x) * 4; if (b[j + 3] < 128) continue; if (Ls.every((L) => L[j + 3] < 128) && Ls.some((L) => { for (let d = 1; d <= 40 && y + d < 1536; d++) if (L[((y + d) * W + x) * 4 + 3] >= 128) return true; return false; })) { n++; if (pts.length < 200) pts.push([x, y]); } } }
    res.push({ n, pts }); }
  return res; }
module.exports = { waistExposed };
if (require.main === module) (async () => { const path = require('path'); const R = path.join(__dirname, '../..');
  for (const sk of ['denim_mini', 'leather_pleats']) for (const p of ['', 'back_']) { const r = await waistExposed(path.join(R, p ? 'face/doll2/back_body_orig.png' : 'bun/doll/body_orig.png'), [path.join(R, 'wear/A/doll/' + p + 'tee_orig.png'), path.join(__dirname, 'doll/' + p + sk + '_orig.png')]); console.log(p + sk, r.map((q) => q.n).join('/'), JSON.stringify(r[0].pts.slice(0, 8))); } })();
