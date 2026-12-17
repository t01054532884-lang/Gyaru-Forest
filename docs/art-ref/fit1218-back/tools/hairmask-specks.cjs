// 앞머리 색 마스크 부스러기 지우기 (12/18, hairmask-band.cjs 다음 단계 · 울프)
// 부스러기는 1~2px 다리로 큰 머리 덩어리에 붙어 있어서 그냥 덩어리로는 안 나뉨 → 2px 깎아(침식) 다리를 끊고 봄
//  S = 색(mask) 중 선(_fixed)이 아닌 곳 · E = 앞머리 층이 비어 있고 밑에 몸(얼굴·귀, body_mask)이 있는 곳
//  1) S 를 2px 침식한 '심' 덩어리 중 MAXPX 이하 + 원래 테두리의 E 비율 ≥ RATIO → 그 심에서 2px 안 S 와 함께 지움
//  2) 어느 남은 심에서도 2px 밖인 얇은 S 조각 중 E 비율 ≥ RATIO → 지움 (선 사이 가닥 끝은 선에 둘러싸여 비율이 낮아 남음)
//  머리 밖(배경) 쪽 틈을 메운 색은 밑에 몸이 없어서 E 가 아님 → 남음
// 사용: node hairmask-specks.cjs <public/doll> <id...> [--max=1500] [--ratio=0.4] [--r=2] [--dry]
const sharp = require('sharp'); const a = process.argv.slice(2); const D = a[0] + '/', ids = a.slice(1).filter((s) => !s.startsWith('--')), dry = a.includes('--dry');
const opt = (k, d) => +((a.find((s) => s.startsWith('--' + k + '=')) || '').split('=')[1] || d);
const MAX = opt('max', 1500), RATIO = opt('ratio', 0.4), R = opt('r', 2); const W = 1024, H = 1536, N = W * H;
const rd = (f) => sharp(D + f).ensureAlpha().raw().toBuffer();
const nb4 = (p) => { const x = p % W; return [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]; };
(async () => { for (const id of ids) {
  const M = await rd(`hair_${id}_front_mask.png`), L = await rd(`hair_${id}_front_fixed.png`), BM = await rd('body_mask.png');
  const S = new Uint8Array(N), E = new Uint8Array(N);
  for (let p = 0; p < N; p++) { S[p] = M[p * 4 + 3] > 40 && L[p * 4 + 3] <= 60 ? 1 : 0; E[p] = M[p * 4 + 3] <= 40 && L[p * 4 + 3] <= 60 && BM[p * 4 + 3] > 0 ? 1 : 0; }
  const core = new Uint8Array(N);
  for (let y = R; y < H - R; y++) for (let x = R; x < W - R; x++) { let ok = 1; for (let dy = -R; dy <= R && ok; dy++) for (let dx = -R; dx <= R; dx++) if (!S[(y + dy) * W + x + dx]) { ok = 0; break; } core[y * W + x] = ok; }
  // 원래 S 픽셀이 어느 심 덩어리에 속하는지: 2px 안 가장 가까운 심 (BFS 확장)
  const lab = new Int32Array(N).fill(-1), q = new Int32Array(N); const info = [];
  for (let s = 0; s < N; s++) { if (!core[s] || lab[s] >= 0) continue; const id2 = info.length; let h = 0, t = 0; q[t++] = s; lab[s] = id2; while (h < t) { const p = q[h++]; for (const n of nb4(p)) if (n >= 0 && n < N && core[n] && lab[n] < 0) { lab[n] = id2; q[t++] = n; } } info.push({ n: t, be: 0, bl: 0 }); }
  const own = new Int32Array(N).fill(-1); let h = 0, t = 0;
  for (let p = 0; p < N; p++) if (core[p]) { own[p] = lab[p]; q[t++] = p; }
  const dist = new Uint8Array(N); while (h < t) { const p = q[h++]; if (dist[p] >= R) continue; for (const n of nb4(p)) if (n >= 0 && n < N && S[n] && own[n] < 0) { own[n] = own[p]; dist[n] = dist[p] + 1; q[t++] = n; } }
  for (let p = 0; p < N; p++) { const o = own[p]; if (o < 0) continue; info[o].n2 = (info[o].n2 || 0) + 1; for (const n of nb4(p)) { if (n < 0 || n >= N) continue; if (E[n]) info[o].be++; else if (!S[n]) info[o].bl++; } }
  let c1 = 0, p1 = 0; const kill = info.map((c) => (c.n2 || 0) <= MAX && c.be / (c.be + c.bl || 1) >= RATIO);
  for (let p = 0; p < N; p++) if (own[p] >= 0 && kill[own[p]]) { M[p * 4 + 3] = 0; S[p] = 0; p1++; }
  c1 = kill.filter(Boolean).length;
  // 2) 남은 얇은 조각
  const seen = new Uint8Array(N); let c2 = 0, p2 = 0;
  for (let s = 0; s < N; s++) { if (!S[s] || own[s] >= 0 || seen[s]) continue; let hh = 0, tt = 0, be = 0, bl = 0, nearKept = false; q[tt++] = s; seen[s] = 1;
    while (hh < tt) { const p = q[hh++]; for (const n of nb4(p)) { if (n < 0 || n >= N) continue; if (E[n]) be++; else if (!S[n]) bl++; else if (own[n] >= 0) nearKept = true; else if (!seen[n]) { seen[n] = 1; q[tt++] = n; } } }
    if (tt <= MAX && be / (be + bl || 1) >= RATIO) { c2++; for (let k = 0; k < tt; k++) { M[q[k] * 4 + 3] = 0; p2++; } } }
  console.log(id, '부스러기 심', c1, 'px', p1, '· 얇은 조각', c2, 'px', p2);
  if (!dry) await sharp(M, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(D + `hair_${id}_front_mask.png`);
} })();
