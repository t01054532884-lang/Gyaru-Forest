// 2) 배경 번짐 지우기 (frame.png → clean.png)
// - 실루엣 가장자리에서 배경색(밝고 옅은 분홍) 점을 어두운 선에 닿을 때까지 걷어 냄 (머리카락 사이 · 테두리 흐림)
// - 머리 쪽 닫힌 배경 틈(귀 옆 머리카락 사이 등): 밝고 옅은 덩어리 중 눈 칸 밖에 있는 것
// - 바깥 외곽선 반투명 테: 어두운 정도로 알파를 다시 매겨 분홍 섞인 색을 선 색으로 (매끈한 한 줄)
const path = require('path'), fs = require('fs'); const L = require('./lib.cjs'); const sharp = L.sharp;
const ROOT = path.resolve(__dirname, '..'), W = 1024, H = 1536, N = W * H;
const C = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8')), CL = C.clean || {};
(async () => {
  const p = await sharp(path.join(ROOT, 'work/frame.png')).ensureAlpha().raw().toBuffer();
  // 투명 원본: 배경 지우기는 건너뛰고, 몸에서 떨어진 흐린 점(작은 덩어리)만 지움
  if (CL.skip) { const lab = new Int32Array(N); let n = 0; const info = [];
    for (let s = 0; s < N; s++) { if (!p[s * 4 + 3] || lab[s]) continue; n++; const st = [s], mem = []; lab[s] = n; let mx = 0;
      while (st.length) { const j = st.pop(); mem.push(j); mx = Math.max(mx, p[j * 4 + 3]); const x = j % W; for (const k of [j - 1, j + 1, j - W, j + W, j - W - 1, j - W + 1, j + W - 1, j + W + 1]) if (k >= 0 && k < N && p[k * 4 + 3] && !lab[k] && Math.abs((k % W) - x) <= 1) { lab[k] = n; st.push(k); } }
      info.push({ mem, mx }); }
    info.sort((x, y) => y.mem.length - x.mem.length); let gone = 0, groups = 0;
    for (const g of info.slice(1)) if (g.mem.length < (CL.speckMax ?? 400) || g.mx < 128) { for (const j of g.mem) p[j * 4 + 3] = 0; gone += g.mem.length; groups++; }
    await L.save(path.join(ROOT, 'work/clean.png'), p, W, H); console.log('clean: 투명 원본 — 흐린 점 지움', { groups, px: gone, kept: info.length - groups }); return; }
  const lumA = (j) => L.lum(p[j * 4], p[j * 4 + 1], p[j * 4 + 2]), satA = (j) => Math.max(p[j * 4], p[j * 4 + 1], p[j * 4 + 2]) - Math.min(p[j * 4], p[j * 4 + 1], p[j * 4 + 2]);
  const bgLike = (j) => lumA(j) > (CL.bgLum ?? 178) && satA(j) < (CL.bgSat ?? 72);
  const inS = (j) => p[j * 4 + 3] > 0;
  const rm = new Uint8Array(N), st = [];
  for (let j = W; j < N - W; j++) if (inS(j) && bgLike(j) && (!inS(j - 1) || !inS(j + 1) || !inS(j - W) || !inS(j + W))) { rm[j] = 1; st.push(j); }
  while (st.length) { const j = st.pop(); const x = j % W; for (const k of [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, j - W, j + W]) if (k >= 0 && k < N && !rm[k] && inS(k) && bgLike(k)) { rm[k] = 1; st.push(k); } }
  // 머리 쪽 닫힌 틈 (턱 위, 눈 칸 밖)
  const [eyeX0, eyeX1, headY] = CL.eyeBand || [395, 630, 480];
  const seen = new Uint8Array(N); let pockets = 0;
  for (let s0 = 0; s0 < headY * W; s0++) { if (seen[s0] || rm[s0] || !inS(s0) || !bgLike(s0)) continue; const q = [s0], mem = []; seen[s0] = 1; let inEye = false;
    while (q.length) { const j = q.pop(); mem.push(j); const x = j % W, y = (j / W) | 0; if (x > eyeX0 && x < eyeX1 && y > (CL.eyeY0 ?? 360)) inEye = true; for (const k of [j - 1, j + 1, j - W, j + W]) if (k >= 0 && k < headY * W && !seen[k] && !rm[k] && inS(k) && bgLike(k)) { seen[k] = 1; q.push(k); } }
    if (!inEye && mem.length > 12) { for (const j of mem) rm[j] = 1; pockets++; } }
  for (let j = 0; j < N; j++) if (rm[j]) p[j * 4 + 3] = 0;
  // 바깥 테: 배경에 닿은 점은 어두운 정도로 알파 (선 색 = 둘레 가장 어두운 점의 색)
  const bgN = (j) => !inS(j) || rm[j];
  let rim = 0;
  for (let pass = 0; pass < 2; pass++) { const edge = []; for (let j = W; j < N - W; j++) if (p[j * 4 + 3] && (bgN(j - 1) || bgN(j + 1) || bgN(j - W) || bgN(j + W))) edge.push(j);
    for (const j of edge) { const l = lumA(j); if (l < 95) continue; let best = j, bl = l; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const k = j + dy * W + dx; if (k < 0 || k >= N || !p[k * 4 + 3]) continue; const lk = lumA(k); if (lk < bl) { bl = lk; best = k; } }
      if (best === j) continue; const a = Math.max(0, Math.min(1, 1.2 * (248 - l) / (248 - bl))); for (let c = 0; c < 3; c++) p[j * 4 + c] = p[best * 4 + c]; p[j * 4 + 3] = Math.round(p[j * 4 + 3] * a); if (pass === 0) rim++; if (a < 0.06) rm[j] = 1; } }
  await L.save(path.join(ROOT, 'work/clean.png'), p, W, H);
  let n = 0; for (let j = 0; j < N; j++) if (rm[j]) n++;
  console.log('clean', { removed: n, pockets, rim });
})();
