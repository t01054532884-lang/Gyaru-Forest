// 한 원본에 두 옷 칸이 겹칠 때(12/24 C21: 니트 소매 끝 · 퍼 코트 깃이 같은 줄) 덩어리별로 나눠 따로 저장
//   node split.cjs <원본.webp> <출력 접두어> → 위(앞 · 뒤 큰 덩어리 2개) = <접두어>a.png, 아래 = <접두어>b.png (gpt/hf)
//   작은 덩어리는 중심이 든 큰 덩어리 칸으로, 둘 다면 가까운 쪽
const path = require('path'), sharp = require('sharp'); const HF = path.join(__dirname, '../../gpt/hf');
(async () => { const [src, pre] = process.argv.slice(2); const { data, info } = await sharp(path.join(HF, src)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const W = info.width, H = info.height, N = W * H;
  const lab = new Int32Array(N), comps = []; for (let k = 0; k < N; k++) { if (lab[k] || data[k * 4 + 3] === 0) continue; const id = comps.length + 1; const st = [k]; lab[k] = id; let n = 0, x0 = W, y0 = H, x1 = 0, y1 = 0;
    while (st.length) { const q = st.pop(); n++; const x = q % W, y = (q / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; for (const r of [q - 1, q + 1, q - W, q + W]) { if (r < 0 || r >= N || lab[r] || data[r * 4 + 3] === 0) continue; if (Math.abs((r % W) - x) > 1) continue; lab[r] = id; st.push(r); } }
    comps.push({ id, n, b: [x0, y0, x1, y1] }); }
  const big = comps.filter((c) => c.n > 3000).sort((a, b) => a.b[1] - b.b[1]); const top = big.slice(0, 2), bot = big.slice(2);
  const ctr = (b) => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; const side = new Uint8Array(comps.length + 1);
  for (const c of comps) { const [cx, cy] = ctr(c.b); let best = null, bd = 1e18; for (const [g, list] of [[1, top], [2, bot]]) for (const B of list) { const inside = cx >= B.b[0] && cx <= B.b[2] && cy >= B.b[1] && cy <= B.b[3]; const [bx, by] = ctr(B.b); const d = (inside ? 0 : 1e9) + (cx - bx) ** 2 + (cy - by) ** 2; if (d < bd) { bd = d; best = g; } } side[c.id] = best; }
  for (const g of [1, 2]) { const o = Buffer.from(data); for (let k = 0; k < N; k++) if (lab[k] && side[lab[k]] !== g) o[k * 4 + 3] = 0; await sharp(o, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(HF, pre + (g === 1 ? 'a' : 'b') + '.png')); }
  console.log('big', big.map((c) => c.b.join(',')).join(' | ')); })();
