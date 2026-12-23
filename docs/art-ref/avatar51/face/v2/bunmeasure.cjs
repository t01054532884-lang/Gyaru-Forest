// 번 크기 재기(앞 · 뒤 같은 방법): 번 바깥 끝 x(위 260줄 중 가장 바깥), 번 아래 홈 y(가장 넓은 줄 아래 100줄 안에서 바깥선이 가장 안으로 들어온 줄), 위 끝 y, 안쪽 끝 x(번 꼭대기와 가운데 홈 높이의 중간을 넘는 열). 폭 = 안쪽 − 바깥, 높이 = 홈 − 위
const sharp = require('sharp'); const W = 1024;
async function measure(f) { const b = await sharp(f).ensureAlpha().raw().toBuffer(); const A = (x, y) => b[(y * W + x) * 4 + 3] > 128; let top = 1e9; for (let y = 0; y < 700; y++) for (let x = 150; x < 874; x++) if (A(x, y)) { top = Math.min(top, y); break; }
  const res = []; for (const side of [-1, 1]) { const out = (y) => { if (side < 0) { let x = 150; while (x < 512 && !A(x, y)) x++; return x; } let x = 873; while (x > 512 && !A(x, y)) x--; return x; }; const ow = (y) => side < 0 ? -out(y) : out(y);
    let wr = top, wv = -1e9; for (let y = top; y < top + 260; y++) if (ow(y) > wv) { wv = ow(y); wr = y; } let ny = wr, nv = 1e9; for (let y = wr; y < wr + 100; y++) if (ow(y) < nv) { nv = ow(y); ny = y; }
    const tcol = (x) => { let y = 0; while (y < 700 && !A(x, y)) y++; return y; }; let px = 512, pv = 1e9; for (let x = 512 + side * 30; x !== 512 + side * 330; x += side) if (tcol(x) < pv) { pv = tcol(x); px = x; } const dip = tcol(512), thr = (pv + dip) / 2; let ix = px; while (ix !== 512 && tcol(ix) < thr) ix -= side;
    res.push({ outer: out(wr), notchY: ny, top: pv, inner: ix, w: Math.abs(ix - out(wr)), h: ny - pv }); } return res; }
module.exports = { measure }; if (require.main === module) (async () => { for (const f of process.argv.slice(2)) console.log(f.split(/[\\/]/).pop(), JSON.stringify(await measure(f))); })();
