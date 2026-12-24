// 앞 맨몸 다듬기(12/24 관리자 검수) → bun/doll/body_{orig,mask,gloss,fixed}.png
//   고치기 전 판 = bun/doll/body_*_pre1224.png (뒷몸 back_body 는 그 판으로 만들어 합격 → backbody.cjs 도 그 판을 읽음)
//   1) 옛 민소매 · 속바지 자국(회색 · 푸른 점) 표시 → 2) 몸통(목 밑 ~ 허벅지 위) 안쪽을 크게 흐려 자국 없이 매끈하게(뒷몸과 같은 방식)
//   3) 남은 자국 점은 이웃 피부색 → 4) 발가락 네모 얼룩: 발(y ≥ FY) 안쪽 밝은 점만 작게 흐림(발가락 사이 선과 그 둘레 2px 는 그대로)
//   7) 발톱 층(toenail_orig · _mask): 몸 밖(발 사이)에 남은 점을 몸 모양 안으로 자름(고치기 전 판 toenail_*_pre1224.png)
//   5) 바깥선 새로 6px 한 줄: 모양(알파)을 3×3 두 번 흐려 계단만 없애고(윤곽 · 크기 그대로), 4배 표본 거리로 선을 다시 그림
//      목 위 자른 곳(얼굴 · 목 층이 덮는 곳)은 선 없이, 손(손목 밖)은 원래 점 그대로(손가락 사이가 뭉치지 않게)
//   6) 층 나누기 = 3팀 bun/tools/body.cjs layer() 와 같은 규칙(base = layers.json body #f99d7c, 선 비율 la 72~128)
//   node frontbody.cjs → 숫자 보고
const path = require('path'), fs = require('fs'), sharp = require('sharp'); const W = 1024, H = 1536, N = W * H;
const D = path.join(__dirname, '../../bun/doll'), SRC = path.join(D, 'body_orig_pre1224.png');
const TORSO = [452, 900], EDGE = 8, R = 12, FY = 1372, LW = 6.0, SS = 4, HX = 262, NECKY = 470, BASE = [249, 157, 124];
const lum = (b, j) => 0.299 * b[j * 4] + 0.587 * b[j * 4 + 1] + 0.114 * b[j * 4 + 2];
function boxBlur(col, wt, r) { // 가중치 있는 상자 흐림(가로 · 세로)
  const C2 = new Float32Array(N * 3), W2 = new Float32Array(N);
  for (let y = 0; y < H; y++) { let s = [0, 0, 0], w = 0; for (let x = -r; x < W + r; x++) { const xa = x + r, xr = x - r - 1; if (xa < W) { const j = y * W + xa; w += wt[j]; for (let c = 0; c < 3; c++) s[c] += col[j * 3 + c]; } if (xr >= 0) { const j = y * W + xr; w -= wt[j]; for (let c = 0; c < 3; c++) s[c] -= col[j * 3 + c]; } if (x >= 0 && x < W) { const j = y * W + x; W2[j] = w; for (let c = 0; c < 3; c++) C2[j * 3 + c] = s[c]; } } }
  const C3 = new Float32Array(N * 3), W3 = new Float32Array(N);
  for (let x = 0; x < W; x++) { let s = [0, 0, 0], w = 0; for (let y = -r; y < H + r; y++) { const ya = y + r, yr = y - r - 1; if (ya < H) { const j = ya * W + x; w += W2[j]; for (let c = 0; c < 3; c++) s[c] += C2[j * 3 + c]; } if (yr >= 0) { const j = yr * W + x; w -= W2[j]; for (let c = 0; c < 3; c++) s[c] -= C2[j * 3 + c]; } if (y >= 0 && y < H) { const j = y * W + x; W3[j] = w; for (let c = 0; c < 3; c++) C3[j * 3 + c] = s[c]; } } }
  return [C3, W3]; }
(async () => {
  const src = await sharp(SRC).ensureAlpha().raw().toBuffer(); const out = Buffer.from(src); const rep = {};
  // 1) 자국 점
  const bad = new Uint8Array(N); for (let j = 0; j < N; j++) { if (!out[j * 4 + 3]) continue; const r = out[j * 4], b = out[j * 4 + 2]; if (b >= r - 10 && lum(out, j) > 90) bad[j] = 1; }
  rep.marks = bad.reduce((a, b) => a + b, 0);
  // 거리(몸 안쪽 몇 px)
  const dist = new Float32Array(N).fill(1e9); for (let j = 0; j < N; j++) if (out[j * 4 + 3] < 128) dist[j] = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const j = y * W + x; dist[j] = Math.min(dist[j], dist[j - 1] + 1, dist[j - W] + 1, dist[j - W - 1] + 1.414, dist[j - W + 1] + 1.414); }
  for (let y = H - 2; y > 0; y--) for (let x = W - 2; x > 0; x--) { const j = y * W + x; dist[j] = Math.min(dist[j], dist[j + 1] + 1, dist[j + W] + 1, dist[j + W + 1] + 1.414, dist[j + W - 1] + 1.414); }
  // 2) 몸통 안쪽 흐림(두 번, 두 번째는 안쪽 점만 다시 가중)
  const inside = (j) => dist[j] > EDGE && !bad[j]; const col = new Float32Array(N * 3), wt = new Float32Array(N); for (let j = 0; j < N; j++) if (inside(j)) { wt[j] = 1; for (let c = 0; c < 3; c++) col[j * 3 + c] = out[j * 4 + c]; }
  const [C1, W1] = boxBlur(col, wt, R); for (let j = 0; j < N; j++) if (W1[j] > 0 && inside(j)) { for (let c = 0; c < 3; c++) C1[j * 3 + c] /= W1[j]; W1[j] = 1; } else { W1[j] = 0; for (let c = 0; c < 3; c++) C1[j * 3 + c] = 0; }
  const [C2, W2] = boxBlur(C1, W1, R); let nt = 0;
  for (let y = TORSO[0]; y < TORSO[1]; y++) for (let x = HX; x < W - HX; x++) { const j = y * W + x; if (!out[j * 4 + 3] || dist[j] <= EDGE - 2 || !(W2[j] > 0)) continue; const t = Math.min(1, (dist[j] - (EDGE - 2)) / 3) * Math.min(1, (y - TORSO[0]) / 6, (TORSO[1] - y) / 12); for (let c = 0; c < 3; c++) out[j * 4 + c] = Math.round(out[j * 4 + c] * (1 - t) + (C2[j * 3 + c] / W2[j]) * t); nt++; }
  rep.torso_smoothed = nt;
  // 3) 남은 자국 점 → 이웃 피부
  let nb = 0; for (let it = 0; it < 8; it++) for (let j = W; j < N - W; j++) { if (!bad[j]) continue; let s = [0, 0, 0], n = 0; for (const d of [-1, 1, -W, W, -W - 1, -W + 1, W - 1, W + 1]) { const q = j + d; if (out[q * 4 + 3] > 200 && !bad[q]) { n++; for (let c = 0; c < 3; c++) s[c] += out[q * 4 + c]; } } if (n >= 3) { for (let c = 0; c < 3; c++) out[j * 4 + c] = Math.round(s[c] / n); bad[j] = 0; nb++; } }
  rep.marks_filled = nb;
  // 4) 발가락 얼룩: 발 안 밝은 점(선 아님, 가장자리 4px 밖)만 반경 3 흐림 — 선(어두운 점)은 가중 0 이라 발가락 사이 선이 번지지 않음
  { const fc = new Float32Array(N * 3), fw = new Float32Array(N); const dk = new Uint8Array(N); for (let j = 0; j < N; j++) if (out[j * 4 + 3] > 0 && lum(out, j) < 130 && dist[j] > 6) dk[j] = 1; const nearDk = new Uint8Array(N); for (let y = FY - 14; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { let h = 0; for (let dy = -2; dy <= 2 && !h; dy++) for (let dx = -2; dx <= 2; dx++) if (dk[(y + dy) * W + x + dx]) { h = 1; break; } nearDk[y * W + x] = h; } /* 발가락 사이 선(바깥선에서 6px 넘게 안쪽의 어두운 점) 둘레 2px 는 흐림에서 뺌 */ const ok = (j) => ((j / W) | 0) >= FY - 10 && out[j * 4 + 3] > 250 && !nearDk[j] && lum(out, j) >= 135; /* 바깥선 근처도 피부 점만(선은 5 에서 새로 그림) */ for (let j = 0; j < N; j++) if (ok(j)) { fw[j] = 1; for (let c = 0; c < 3; c++) fc[j * 3 + c] = out[j * 4 + c]; }
    const [F1, Fw1] = boxBlur(fc, fw, 5); let nf = 0; for (let y = FY; y < H; y++) for (let x = 0; x < W; x++) { const j = y * W + x; if (!ok(j) || !(Fw1[j] > 0)) continue; const t = Math.min(1, (y - FY) / 8); for (let c = 0; c < 3; c++) out[j * 4 + c] = Math.round(out[j * 4 + c] * (1 - t) + (F1[j * 3 + c] / Fw1[j]) * t); nf++; } rep.feet_smoothed = nf; }
  // 5) 바깥선 다시
  { const m0 = new Float32Array(N); for (let j = 0; j < N; j++) m0[j] = out[j * 4 + 3] / 255;
    const blur = (m) => { const o = new Float32Array(N); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { let t = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) t += m[(y + dy) * W + x + dx]; o[y * W + x] = t / 9; } return o; };
    const mb = blur(blur(m0)); let bx0 = W, bx1 = 0, by0 = H, by1 = 0; for (let j = 0; j < N; j++) if (mb[j] > 0.02) { const x = j % W, y = (j / W) | 0; bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); by0 = Math.min(by0, y); by1 = Math.max(by1, y); }
    bx0 -= 4; by0 -= 4; bx1 += 4; by1 = Math.min(H - 1, by1 + 4); const GW = (bx1 - bx0 + 1) * SS, GH = (by1 - by0 + 1) * SS; const ins = new Uint8Array(GW * GH);
    const mAt = (fx, fy) => { const x = Math.floor(fx), y = Math.floor(fy), u = fx - x, v = fy - y; const g = (xx, yy) => (xx < 0 || yy < 0 || xx >= W || yy >= H) ? 0 : mb[yy * W + xx]; return g(x, y) * (1 - u) * (1 - v) + g(x + 1, y) * u * (1 - v) + g(x, y + 1) * (1 - u) * v + g(x + 1, y + 1) * u * v; };
    for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) ins[gy * GW + gx] = mAt(bx0 + (gx + 0.5) / SS - 0.5, by0 + (gy + 0.5) / SS - 0.5) >= 0.5 ? 1 : 0;
    // 목 위 자른 곳: 그 위(틀 밖 취급 안 함) — 목 줄(NECKY) 위 가운데 칸은 '안'으로 이어 그려 선이 안 생기게
    for (let gy = 0; gy < GH; gy++) { const y = by0 + gy / SS; if (y >= NECKY) break; for (let gx = 0; gx < GW; gx++) { const x = bx0 + gx / SS; if (Math.abs(x - 512) < 40 && ins[gy * GW + gx] === 0 && m0[Math.min(H - 1, Math.round(y)) * W + Math.round(x)] > 0) ins[gy * GW + gx] = 1; } }
    const INF = 1e12, M = Math.max(GW, GH); const f = new Float64Array(M), d1 = new Float64Array(M), v = new Int32Array(M), z = new Float64Array(M + 1);
    const edt1 = (n) => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < n; q++) { let sq; while (true) { const p = v[k]; sq = ((f[q] + q * q) - (f[p] + p * p)) / (2 * q - 2 * p); if (sq <= z[k]) { k--; if (k < 0) { k = 0; break; } } else break; } k++; v[k] = q; z[k] = sq; z[k + 1] = INF; } k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const p = v[k]; d1[q] = (q - p) * (q - p) + f[p]; } };
    const Dd = new Float64Array(GW * GH); for (let i = 0; i < GW * GH; i++) Dd[i] = ins[i] ? INF : 0;
    // 목 위 자른 가장자리(위쪽 틀 칸)는 거리 계산에서 '안'처럼: 맨 윗줄 위를 안으로 보려고 위로 넉넉히 → 목 가운데 칸 맨 위 줄은 INF 그대로 두면 됨(위가 0 이 아니라서)
    for (let gx = 0; gx < GW; gx++) { for (let gy = 0; gy < GH; gy++) f[gy] = Dd[gy * GW + gx]; edt1(GH); for (let gy = 0; gy < GH; gy++) Dd[gy * GW + gx] = d1[gy]; }
    for (let gy = 0; gy < GH; gy++) { for (let gx = 0; gx < GW; gx++) f[gx] = Dd[gy * GW + gx]; edt1(GW); for (let gx = 0; gx < GW; gx++) Dd[gy * GW + gx] = d1[gx]; }
    const med = (a) => a.sort((p, q) => p - q)[a.length >> 1]; const lc = [[], [], []]; for (let j = 0; j < N; j += 3) { if (src[j * 4 + 3] < 250) continue; if (lum(src, j) < 50) for (let c = 0; c < 3; c++) lc[c].push(src[j * 4 + c]); } const LC = lc.map(med);
    const res = Buffer.alloc(N * 4); const lw4 = LW * SS; let nl = 0;
    for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) { const j = y * W + x; if (x < HX || x > W - 1 - HX) { if (y >= 600 && y < 960) { src.copy(res, j * 4, j * 4, j * 4 + 4); continue; } }
      let cin = 0, cl = 0; for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) { const gi = ((y - by0) * SS + sy) * GW + (x - bx0) * SS + sx; if (!ins[gi]) continue; cin++; if (Math.sqrt(Dd[gi]) <= lw4) cl++; } if (!cin) continue;
      const neckTop = y < NECKY + 2 && Math.abs(x - 512) < 40; // 목 자른 곳: 원래 알파 · 색 그대로
      if (neckTop) { src.copy(res, j * 4, j * 4, j * 4 + 4); continue; }
      let base; if (out[j * 4 + 3] > 200 && lum(out, j) > 110) base = [out[j * 4], out[j * 4 + 1], out[j * 4 + 2]]; else if (W2[j] > 0) base = [0, 1, 2].map((c) => C2[j * 3 + c] / W2[j]); else base = BASE;
      const lf = cl / cin; for (let c = 0; c < 3; c++) res[j * 4 + c] = Math.round(base[c] * (1 - lf) + LC[c] * lf); res[j * 4 + 3] = Math.round(cin / (SS * SS) * 255); nl++; }
    // 손 칸 경계(HX) 10px 섞기: 원래 점과 새 점
    for (let y = 600; y < 960; y++) for (const side of [0, 1]) for (let d = 0; d < 10; d++) { const x = side ? W - 1 - HX - d : HX + d; const j = y * W + x; const t = d / 10; for (let c = 0; c < 4; c++) res[j * 4 + c] = Math.round(src[j * 4 + c] * (1 - t) + res[j * 4 + c] * t); }
    res.copy(out); rep.line = { LW, LC: LC.join(','), px: nl }; }
  // 떨어진 작은 조각(< 40px) 지움
  { const lab = new Int32Array(N).fill(-1); let removed = 0, comps = 0; for (let j = 0; j < N; j++) { if (out[j * 4 + 3] < 30 || lab[j] >= 0) continue; const st = [j], mem = []; lab[j] = 1; while (st.length) { const q = st.pop(); mem.push(q); for (const d of [-1, 1, -W, W]) { const r = q + d; if (r >= 0 && r < N && lab[r] < 0 && out[r * 4 + 3] >= 30) { lab[r] = 1; st.push(r); } } } if (mem.length < 40) { for (const q of mem) out[q * 4 + 3] = 0; removed += mem.length; } else comps++; } rep.pieces = comps; rep.small_removed = removed; }
  // 6) 층 나누기(3팀 규칙)
  const o = Buffer.alloc(N * 4), m = Buffer.alloc(N * 4), g = Buffer.alloc(N * 4), fx = Buffer.alloc(N * 4); const bl = 0.299 * BASE[0] + 0.587 * BASE[1] + 0.114 * BASE[2];
  for (let j = 0; j < N; j++) { const a0 = out[j * 4 + 3]; if (a0 < 1) continue; for (let c = 0; c < 4; c++) o[j * 4 + c] = out[j * 4 + c]; const vv = Math.max(out[j * 4], out[j * 4 + 1], out[j * 4 + 2]); const la = vv <= 72 ? 1 : vv >= 128 ? 0 : (128 - vv) / 56;
    const r = lum(out, j) / bl; const t = Math.max(0, Math.min(255, Math.round(r * 200))); const am = la >= 0.999 ? 0 : a0 * (1 - la) / (1 - (a0 / 255) * la);
    if (am >= 1) { m[j * 4] = m[j * 4 + 1] = m[j * 4 + 2] = t; m[j * 4 + 3] = Math.round(am); const ga = Math.min(1, (r - 1.12) / 0.45); if (ga > 0.03) { g[j * 4] = g[j * 4 + 1] = g[j * 4 + 2] = 255; g[j * 4 + 3] = Math.round(ga * am); } }
    const af = a0 * la; if (af >= 1) { for (let c = 0; c < 3; c++) fx[j * 4 + c] = out[j * 4 + c]; fx[j * 4 + 3] = Math.round(af); } }
  const save = (n, b) => sharp(b, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D, n));
  await save('body_orig.png', o); await save('body_mask.png', m); await save('body_gloss.png', g); await save('body_fixed.png', fx);
  // 7) 발톱 층 자르기
  for (const n of ['orig', 'mask']) { const fp = path.join(D, 'toenail_' + n + '.png'), bk = path.join(D, 'toenail_' + n + '_pre1224.png'); if (!fs.existsSync(bk)) fs.copyFileSync(fp, bk); const t = await sharp(bk).ensureAlpha().raw().toBuffer(); let cut = 0; for (let j = 0; j < N; j++) { if (!t[j * 4 + 3]) continue; const ba = out[j * 4 + 3]; const na = Math.round(t[j * 4 + 3] * (ba > 200 ? 1 : ba / 200)); if (na < t[j * 4 + 3]) cut++; t[j * 4 + 3] = na < 8 ? 0 : na; } await save('toenail_' + n + '.png', t); rep['toenail_' + n + '_cut'] = cut; }
  console.log(JSON.stringify(rep)); })();
