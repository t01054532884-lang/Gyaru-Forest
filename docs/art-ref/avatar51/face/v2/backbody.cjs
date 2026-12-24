// 옷 없는 뒷몸(마네킹) → doll2/back_body_orig.png
//   몸통 · 팔 · 손 · 다리 = 앞 몸(bun/doll/body_orig)을 좌우로 뒤집은 것 → 앞뒤로 돌 때 어깨 · 손 · 허리 · 다리 위치가 같음
//   머리 · 목(y < NJ) = 옛 뒷몸(gpt/04-body-back-fit) 그대로, 발(y ≥ AJ) = 옛 뒷몸의 뒤꿈치 발을 앞 몸 발목 폭에 맞게 가로로 늘림
//   몸통 안쪽은 크게 흐리게 해서 밋밋하게(가슴 · 엉덩이 · 옷 자국 없음), 회색 · 푸른 점(옛 민소매 자국)은 지우고 주변 피부색으로 채움
const path = require('path'); const sharp = require('sharp'); const W = 1024, H = 1536, N = W * H;
const OLD = path.join(__dirname, '../../gpt/04-body-back-fit.webp'), FRONT = path.join(__dirname, '../../bun/doll/body_orig_pre1224.png') /* 12/24 앞 몸을 고치기 전 판(뒷몸은 이것으로 만들어 합격함) */, OUT = path.join(__dirname, '../doll2/back_body_orig.png');
const NJ = 472, AJ = 1300, BLEND = 4, TORSO = [NJ, 892], EDGE = 8, R = 12;
const lum = (b, j) => 0.299 * b[j * 4] + 0.587 * b[j * 4 + 1] + 0.114 * b[j * 4 + 2];
(async () => {
  // 옛 뒷몸: 다리를 발바닥 1425 로 늘린 판(이전 방식 그대로)
  const ob = await sharp(OLD).ensureAlpha().raw().toBuffer(); let sb = 0; for (let j = 0; j < N; j++) if (ob[j * 4 + 3] > 128) sb = (j / W) | 0; const y0 = 900, k = (1425 - y0) / (sb - y0);
  const old = Buffer.alloc(N * 4); for (let y = 0; y < H; y++) { const sy = y < y0 ? y : y0 + (y - y0) / k; const iy = Math.floor(sy), f = sy - iy; if (iy >= H - 1) continue; for (let x = 0; x < W; x++) { const j = (y * W + x) * 4, p = (iy * W + x) * 4, q = p + W * 4; const a0 = ob[p + 3] * (1 - f), a1 = ob[q + 3] * f, a = a0 + a1; if (a < 0.5) continue; for (let c = 0; c < 3; c++) old[j + c] = Math.round((ob[p + c] * a0 + ob[q + c] * a1) / a); old[j + 3] = Math.round(a); } }
  const fr = await sharp(FRONT).ensureAlpha().flop().raw().toBuffer();
  const out = Buffer.from(fr);
  // 1) 옛 민소매 자국(회색 · 푸른 점) 표시
  const bad = new Uint8Array(N); for (let j = 0; j < N; j++) { if (!out[j * 4 + 3]) continue; const r = out[j * 4], b = out[j * 4 + 2]; if (b >= r - 10 && lum(out, j) > 90) bad[j] = 1; }
  // 2) 바깥에서 거리(몸 안쪽 몇 px 인지)
  const dist = new Float32Array(N).fill(1e9); for (let j = 0; j < N; j++) if (out[j * 4 + 3] < 128) dist[j] = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const j = y * W + x; dist[j] = Math.min(dist[j], dist[j - 1] + 1, dist[j - W] + 1, dist[j - W - 1] + 1.414, dist[j - W + 1] + 1.414); }
  for (let y = H - 2; y > 0; y--) for (let x = W - 2; x > 0; x--) { const j = y * W + x; dist[j] = Math.min(dist[j], dist[j + 1] + 1, dist[j + W] + 1, dist[j + W + 1] + 1.414, dist[j + W - 1] + 1.414); }
  // 3) 몸통 안쪽(EDGE 보다 깊은 곳) = 안쪽 점만 모아 R 반경 상자 흐림(두 번)
  const inside = (j) => dist[j] > EDGE && !bad[j]; let col = new Float32Array(N * 3), wt = new Float32Array(N); for (let j = 0; j < N; j++) if (inside(j)) { wt[j] = 1; for (let c = 0; c < 3; c++) col[j * 3 + c] = out[j * 4 + c]; }
  const box = (C, Wt) => { const C2 = new Float32Array(N * 3), W2 = new Float32Array(N); for (let y = 0; y < H; y++) { let s = [0, 0, 0], w = 0; for (let x = -R; x < W + R; x++) { const xa = x + R, xr = x - R - 1; if (xa < W) { const j = y * W + xa; w += Wt[j]; for (let c = 0; c < 3; c++) s[c] += C[j * 3 + c]; } if (xr >= 0) { const j = y * W + xr; w -= Wt[j]; for (let c = 0; c < 3; c++) s[c] -= C[j * 3 + c]; } if (x >= 0 && x < W) { const j = y * W + x; W2[j] = w; for (let c = 0; c < 3; c++) C2[j * 3 + c] = s[c]; } } }
    const C3 = new Float32Array(N * 3), W3 = new Float32Array(N); for (let x = 0; x < W; x++) { let s = [0, 0, 0], w = 0; for (let y = -R; y < H + R; y++) { const ya = y + R, yr = y - R - 1; if (ya < H) { const j = ya * W + x; w += W2[j]; for (let c = 0; c < 3; c++) s[c] += C2[j * 3 + c]; } if (yr >= 0) { const j = yr * W + x; w -= W2[j]; for (let c = 0; c < 3; c++) s[c] -= C2[j * 3 + c]; } if (y >= 0 && y < H) { const j = y * W + x; W3[j] = w; for (let c = 0; c < 3; c++) C3[j * 3 + c] = s[c]; } } } return [C3, W3]; };
  let [C1, W1] = box(col, wt); for (let j = 0; j < N; j++) if (W1[j] > 0) { for (let c = 0; c < 3; c++) C1[j * 3 + c] /= W1[j]; W1[j] = inside(j) ? 1 : 0; for (let c = 0; c < 3; c++) C1[j * 3 + c] *= W1[j]; } else W1[j] = 0;
  const [C2, W2] = box(C1, W1);
  for (let y = TORSO[0]; y < TORSO[1]; y++) for (let x = 0; x < W; x++) { const j = y * W + x; if (!out[j * 4 + 3] || dist[j] <= EDGE - 2 || !(W2[j] > 0)) continue; const t = Math.min(1, (dist[j] - (EDGE - 2)) / 3); for (let c = 0; c < 3; c++) out[j * 4 + c] = Math.round(out[j * 4 + c] * (1 - t) + (C2[j * 3 + c] / W2[j]) * t); }
  // 4) 남은 자국 점(가장자리 근처 포함)은 이웃 피부색으로 채움
  for (let it = 0; it < 6; it++) for (let j = W; j < N - W; j++) { if (!bad[j]) continue; let s = [0, 0, 0], n = 0; for (const d of [-1, 1, -W, W, -W - 1, -W + 1, W - 1, W + 1]) { const q = j + d; if (out[q * 4 + 3] > 200 && !bad[q]) { n++; for (let c = 0; c < 3; c++) s[c] += out[q * 4 + c]; } } if (n >= 3) { for (let c = 0; c < 3; c++) out[j * 4 + c] = Math.round(s[c] / n); bad[j] = 0; } }
  for (let j = 0; j < N; j++) if (bad[j]) out[j * 4 + 3] = 0;
  // 5) 머리 · 목 = 옛 뒷몸(NJ 위), BLEND 줄 섞기
  for (let y = 0; y < NJ + BLEND; y++) { const t = y < NJ - BLEND ? 1 : Math.max(0, (NJ + BLEND - y) / (2 * BLEND)); for (let x = 0; x < W; x++) { const j = (y * W + x) * 4; if (t >= 1) { for (let c = 0; c < 4; c++) out[j + c] = old[j + c]; continue; } const a = old[j + 3] * t + out[j + 3] * (1 - t); if (a < 0.5) { out[j + 3] = 0; continue; } for (let c = 0; c < 3; c++) out[j + c] = Math.round((old[j + c] * old[j + 3] * t + out[j + c] * out[j + 3] * (1 - t)) / a); out[j + 3] = Math.round(a); } }
  // 6) 발 = 옛 뒷몸 뒤꿈치 발, 발목(AJ 줄) 폭을 앞 몸 발목 폭에 맞춤(발마다 가로 1차 맞춤)
  const span = (b, y, xa, xb) => { let l = -1, r = -1; for (let x = xa; x < xb; x++) if (b[(y * W + x) * 4 + 3] > 128) { if (l < 0) l = x; r = x; } return [l, r]; };
  const feet = []; for (const [xa, xb] of [[300, 512], [512, 724]]) { const [fl, frr] = span(fr, AJ, xa, xb), [ol, orr] = span(old, AJ, xa, xb); feet.push({ xa, xb, a: (frr - fl) / (orr - ol), fl, ol }); }
  for (let y = AJ - BLEND; y < H; y++) { const t = y >= AJ + BLEND ? 1 : (y - (AJ - BLEND)) / (2 * BLEND); for (const ft of feet) for (let x = ft.xa; x < ft.xb; x++) { const sx = ft.ol + (x - ft.fl) / ft.a; const ix = Math.floor(sx), f = sx - ix; const j = (y * W + x) * 4; const p = (y * W + ix) * 4, q = p + 4; const a0 = old[p + 3] * (1 - f), a1 = old[q + 3] * f, oa = a0 + a1; const nc = [0, 1, 2].map((c) => oa > 0 ? (old[p + c] * a0 + old[q + c] * a1) / oa : 0);
      const a = oa * t + out[j + 3] * (1 - t); if (a < 0.5) { out[j + 3] = 0; continue; } for (let c = 0; c < 3; c++) out[j + c] = Math.round((nc[c] * oa * t + out[j + c] * out[j + 3] * (1 - t)) / a); out[j + 3] = Math.round(a); } }
  // 6b) 몸통 옆선 매끈하게: 팔과 떨어진 줄(TS0~TS1)에서 가운데 조각의 왼 · 오른 끝을 줄마다 재서 가우스(σ 10줄)로 고르고 그 사이를 다시 채움
  { const TS0 = 600, TS1 = 870, SG = 10; const L = [], Rr = []; for (let y = TS0 - 40; y <= TS1 + 40; y++) { let segs = [], st = -1; for (let x = 0; x <= W; x++) { const o = x < W && out[(y * W + x) * 4 + 3] > 128; if (o && st < 0) st = x; if (!o && st >= 0) { segs.push([st, x - 1]); st = -1; } } const at = (x) => segs.find((g) => g[0] <= x && g[1] >= x); const mid = at(512); const gl = mid || at(445), gr = mid || at(580); L.push(gl ? gl[0] : NaN); Rr.push(gr ? gr[1] : NaN); }
    const sm = (A, i) => { let t = 0, w = 0; for (let d = -3 * SG; d <= 3 * SG; d++) { const v = A[i + d]; if (v === undefined || isNaN(v)) continue; const g = Math.exp(-d * d / (2 * SG * SG)); t += v * g; w += g; } return t / w; };
    // 다리 사이가 갈라지는 줄부터는 바깥쪽 끝만 고름
    for (let y = TS0; y <= TS1; y++) { const i = y - (TS0 - 40); const tb = Math.min(1, (y - TS0) / 20, (TS1 - y) / 20); const nl = L[i] + (sm(L, i) - L[i]) * tb, nr = Rr[i] + (sm(Rr, i) - Rr[i]) * tb;
      for (let x = Math.floor(Math.min(L[i], nl)) - 2; x <= Math.ceil(Math.max(L[i], nl)) + 2; x++) { const j = (y * W + x) * 4; const cov = Math.max(0, Math.min(1, x + 0.5 - nl + 0.5)); if (cov <= 0) { out[j + 3] = 0; continue; } if (!out[j + 3]) for (let c = 0; c < 3; c++) out[j + c] = out[j + 4 * 3 + c]; out[j + 3] = Math.round(255 * cov); }
      for (let x = Math.floor(Math.min(Rr[i], nr)) - 2; x <= Math.ceil(Math.max(Rr[i], nr)) + 2; x++) { const j = (y * W + x) * 4; const cov = Math.max(0, Math.min(1, nr + 0.5 - x + 0.5)); if (cov <= 0) { out[j + 3] = 0; continue; } if (!out[j + 3]) for (let c = 0; c < 3; c++) out[j + c] = out[j - 4 * 3 + c]; out[j + 3] = Math.round(255 * cov); } } }
  // 7) 바깥선 새로: 앞 몸은 옷 밑 몸이라 몸통 옆선이 없고 계단이 있음 → 모양(알파)을 3×3 두 번 흐려 매끈하게, 4배 표본으로 거리 재서 LW 두께 선을 새로 그림
  { const LW = 5.6, SS = 4; const m0 = new Float32Array(N); for (let j = 0; j < N; j++) m0[j] = out[j * 4 + 3] / 255;
    const blur = (m) => { const o = new Float32Array(N); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { let t = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) t += m[(y + dy) * W + x + dx]; o[y * W + x] = t / 9; } return o; };
    const mb = blur(blur(m0)); let bx0 = W, bx1 = 0, by0 = H, by1 = 0; for (let j = 0; j < N; j++) if (mb[j] > 0.02) { const x = j % W, y = (j / W) | 0; bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); by0 = Math.min(by0, y); by1 = Math.max(by1, y); }
    bx0 -= 4; by0 -= 4; bx1 += 4; by1 += 4; const GW = (bx1 - bx0 + 1) * SS, GH = (by1 - by0 + 1) * SS; const ins = new Uint8Array(GW * GH);
    const mAt = (fx, fy) => { const x = Math.floor(fx), y = Math.floor(fy), u = fx - x, v = fy - y; const g = (xx, yy) => (xx < 0 || yy < 0 || xx >= W || yy >= H) ? 0 : mb[yy * W + xx]; return g(x, y) * (1 - u) * (1 - v) + g(x + 1, y) * u * (1 - v) + g(x, y + 1) * (1 - u) * v + g(x + 1, y + 1) * u * v; };
    for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) ins[gy * GW + gx] = mAt(bx0 + (gx + 0.5) / SS - 0.5, by0 + (gy + 0.5) / SS - 0.5) >= 0.5 ? 1 : 0;
    // 바깥까지 거리(유클리드, Felzenszwalb), 4배 칸 단위
    const INF = 1e12; const f = new Float64Array(Math.max(GW, GH)), d1 = new Float64Array(Math.max(GW, GH)), v = new Int32Array(Math.max(GW, GH)), z = new Float64Array(Math.max(GW, GH) + 1);
    const edt1 = (n) => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < n; q++) { let sq; while (true) { const p = v[k]; sq = ((f[q] + q * q) - (f[p] + p * p)) / (2 * q - 2 * p); if (sq <= z[k]) { k--; if (k < 0) { k = 0; break; } } else break; } k++; v[k] = q; z[k] = sq; z[k + 1] = INF; } k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const p = v[k]; d1[q] = (q - p) * (q - p) + f[p]; } };
    const D = new Float64Array(GW * GH); for (let i = 0; i < GW * GH; i++) D[i] = ins[i] ? INF : 0;
    for (let gx = 0; gx < GW; gx++) { for (let gy = 0; gy < GH; gy++) f[gy] = D[gy * GW + gx]; edt1(GH); for (let gy = 0; gy < GH; gy++) D[gy * GW + gx] = d1[gy]; }
    for (let gy = 0; gy < GH; gy++) { for (let gx = 0; gx < GW; gx++) f[gx] = D[gy * GW + gx]; edt1(GW); for (let gx = 0; gx < GW; gx++) D[gy * GW + gx] = d1[gx]; }
    // 선 색 = 앞 몸 선(어두운 점) 가운데 값, 안쪽 기본 피부 = 밝은 점 가운데 값
    const med = (arr) => arr.sort((p, q) => p - q)[arr.length >> 1]; const lc = [[], [], []], sk = [[], [], []]; for (let j = 0; j < N; j += 3) { if (fr[j * 4 + 3] < 250) continue; const l = lum(fr, j); if (l < 50) for (let c = 0; c < 3; c++) lc[c].push(fr[j * 4 + c]); else if (l > 150 && fr[j * 4] > fr[j * 4 + 2] + 40) for (let c = 0; c < 3; c++) sk[c].push(fr[j * 4 + c]); }
    const LC = lc.map(med), SK = sk.map(med);
    const NECK = [0, 1, 2].map((c) => { let t = 0; for (let x = 495; x <= 527; x++) t += old[((NJ - 29) * W + x) * 4 + c]; return t / 33; });
    const res = Buffer.alloc(N * 4); const lw4 = LW * SS;
    for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) { let cin = 0, cl = 0; for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) { const gi = ((y - by0) * SS + sy) * GW + (x - bx0) * SS + sx; if (!ins[gi]) continue; cin++; if (Math.sqrt(D[gi]) <= lw4) cl++; } if (!cin) continue;
      const j = y * W + x; let base; const dd = dist[j]; if (y >= NJ - 28 && y < NJ + 24 && Math.abs(x - 511) < 60) { const jb = (NJ + 24) * W + x; const t = (y - (NJ - 28)) / 52; const ca = NECK, cb = out[jb * 4 + 3] > 200 && lum(out, jb) > 110 ? [out[jb * 4], out[jb * 4 + 1], out[jb * 4 + 2]] : SK; base = [0, 1, 2].map((c) => ca[c] * (1 - t) + cb[c] * t); } else if (out[j * 4 + 3] > 200 && dd > LW + 3 && lum(out, j) > 110) base = [out[j * 4], out[j * 4 + 1], out[j * 4 + 2]]; else if (W2[j] > 0) base = [0, 1, 2].map((c) => C2[j * 3 + c] / W2[j]); else base = SK;
      const lf = cl / cin; for (let c = 0; c < 3; c++) res[j * 4 + c] = Math.round(base[c] * (1 - lf) + LC[c] * lf); res[j * 4 + 3] = Math.round(cin / (SS * SS) * 255); }
    res.copy(out); console.log('선 다시 그림 LW', LW, 'LC', LC.join(','), '피부', SK.join(',')); }
  // 7b) 손(12/24 관리자 검수: 손목~손등이 회색으로 탁하고 손가락이 뭉침) → 손목 바깥(x < HX · x > W−1−HX)은 뒤집은 앞 손 점 그대로, 10px 에 걸쳐 섞음.
  //     앞 손의 손톱(밝고 분홍 · 채도 낮음)은 손바닥 쪽이라 피부색으로
  { const HX = 262, BW = 10, HY = [660, 940]; let nh = 0, nn = 0; const nails = []; const skin = (() => { const v = [[], [], []]; for (let y = 760; y < 860; y++) for (let x = 190; x < 250; x++) { const j = (y * W + x) * 4; if (fr[j + 3] > 250 && lum(fr, y * W + x) > 120 && fr[j] - fr[j + 2] > 70) for (let c = 0; c < 3; c++) v[c].push(fr[j + c]); } return v.map((a) => a.sort((p, q) => p - q)[a.length >> 1]); })();
    for (let y = HY[0]; y < HY[1]; y++) for (let x = 0; x < W; x++) { const dx = x < W / 2 ? HX - x : x - (W - 1 - HX); if (dx < -BW) continue; const t = Math.min(1, (dx + BW) / BW), j = (y * W + x) * 4; const src = [fr[j], fr[j + 1], fr[j + 2], fr[j + 3]];
      if (src[3] > 0 && src[0] > 200 && src[2] > 135 && lum(fr, y * W + x) > 140) { const m = Math.min(1, (src[2] - 135) / 25); /* 손톱 = 피부보다 푸른 기(B) 높음 */ for (let c = 0; c < 3; c++) src[c] = Math.round(src[c] * (1 - m) + skin[c] * m); nn++; nails.push([x, y]); }
      for (let c = 0; c < 4; c++) out[j + c] = Math.round(out[j + c] * (1 - t) + src[c] * t); nh++; }
    // 손 안 작은 구멍(앞 손 손톱 광택 자리 등, 바깥과 안 이어진 투명 덩어리 < 60px 이고 틀 가장자리에 안 닿음) → 피부
    let nf = 0; { const outside = new Uint8Array(N), st = []; for (let x = 0; x < W; x++) for (const y of [0, H - 1]) st.push(y * W + x); for (let y = 0; y < H; y++) st.push(y * W, y * W + W - 1); for (const k of st) outside[k] = 1; while (st.length) { const q = st.pop(); const qx = q % W; for (const r of [qx > 0 ? q - 1 : -1, qx < W - 1 ? q + 1 : -1, q - W, q + W]) if (r >= 0 && r < N && !outside[r] && out[r * 4 + 3] < 128) { outside[r] = 1; st.push(r); } }
      const seen = new Uint8Array(N); for (let y = HY[0]; y < HY[1]; y++) for (let x = 0; x < W; x++) { const k = y * W + x; if (outside[k] || seen[k] || out[k * 4 + 3] >= 128) continue; const dx = x < W / 2 ? HX - x : x - (W - 1 - HX); if (dx < 0) continue; const q2 = [k], mem = []; seen[k] = 1; while (q2.length) { const q = q2.pop(); mem.push(q); for (const r of [q - 1, q + 1, q - W, q + W]) if (!seen[r] && !outside[r] && out[r * 4 + 3] < 128) { seen[r] = 1; q2.push(r); } } if (mem.length >= 60) continue; for (const q of mem) { for (let c = 0; c < 3; c++) out[q * 4 + c] = skin[c]; out[q * 4 + 3] = 255; nf++; } } }
    console.log('손 = 앞 손 뒤집기', nh, '구멍 메움', nf, 'px, 손톱 → 피부', nn, 'px, 피부', skin.join(',')); }
  // 8) 떨어진 작은 조각(< 40px) 지움
  const lab = new Int32Array(N).fill(-1); const comps = []; for (let j = 0; j < N; j++) { if (out[j * 4 + 3] < 30 || lab[j] >= 0) continue; const st = [j], mem = []; lab[j] = comps.length; while (st.length) { const q = st.pop(); mem.push(q); for (const d of [-1, 1, -W, W]) { const r = q + d; if (r >= 0 && r < N && lab[r] < 0 && out[r * 4 + 3] >= 30) { lab[r] = comps.length; st.push(r); } } } comps.push(mem); }
  let removed = 0; for (const m of comps) if (m.length < 40) { for (const q of m) out[q * 4 + 3] = 0; removed += m.length; }
  await sharp(out, { raw: { width: W, height: H, channels: 4 } }).png().toFile(OUT);
  console.log('back_body: 앞 몸 뒤집기 + 머리(y<' + NJ + ') + 뒤꿈치 발(y≥' + AJ + ') 발 폭 배율', feet.map((f) => f.a.toFixed(3)).join(' / '), '조각', comps.filter((m) => m.length >= 40).length, '작은 조각 지움', removed + 'px');
})();
