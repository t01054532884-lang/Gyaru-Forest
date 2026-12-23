// 옷 그림 → 1024×1536 몸 틀로 옮기기: 점 짝(틀 좌표 ↔ 원본 좌표)으로 TPS(얇은 판 스플라인) 뒤로 매핑, 4×4 표본 + 쌍선형
//   pairs: [[틀x, 틀y, 원본x, 원본y], ...]  box: [x0, y0, x1, y1] 틀에서 칠할 칸  clip: 원본에서 쓸 칸 [x0, y0, x1, y1] (그 밖은 투명)
const W = 1024, H = 1536;
function solveTPS(P, V) { // P: [[x,y]] 제어점(틀), V: 값(원본 좌표 한 축) → 계수
  const n = P.length, M = n + 3; const A = Array.from({ length: M }, () => new Float64Array(M + 1));
  const U = (r2) => (r2 < 1e-12 ? 0 : r2 * Math.log(r2) * 0.5);
  for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) { const dx = P[i][0] - P[j][0], dy = P[i][1] - P[j][1]; A[i][j] = U(dx * dx + dy * dy); } A[i][n] = 1; A[i][n + 1] = P[i][0]; A[i][n + 2] = P[i][1]; A[n][i] = 1; A[n + 1][i] = P[i][0]; A[n + 2][i] = P[i][1]; A[i][M] = V[i]; }
  for (let i = 0; i < n; i++) A[i][i] += 1e-6; // 아주 작은 규제
  for (let c = 0; c < M; c++) { let p = c; for (let r = c + 1; r < M; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; const d = A[c][c]; if (Math.abs(d) < 1e-14) continue; for (let k = c; k <= M; k++) A[c][k] /= d; for (let r = 0; r < M; r++) if (r !== c && A[r][c]) { const f = A[r][c]; for (let k = c; k <= M; k++) A[r][k] -= f * A[c][k]; } }
  const w = new Float64Array(M); for (let i = 0; i < M; i++) w[i] = A[i][M]; return { P, w, U };
}
function evalTPS(T, x, y) { const n = T.P.length; let v = T.w[n] + T.w[n + 1] * x + T.w[n + 2] * y; for (let i = 0; i < n; i++) { const dx = x - T.P[i][0], dy = y - T.P[i][1]; v += T.w[i] * T.U(dx * dx + dy * dy); } return v; }
// src: {data, width, height} RGBA
function warp(src, pairs, box, clip, SS = 4) {
  const P = pairs.map((p) => [p[0], p[1]]); const TX = solveTPS(P, pairs.map((p) => p[2])), TY = solveTPS(P, pairs.map((p) => p[3]));
  const out = Buffer.alloc(W * H * 4); const [bx0, by0, bx1, by1] = box; const SW = src.width, SH = src.height, d = src.data; const cl = clip || [0, 0, SW - 1, SH - 1];
  // 2px 격자에서 TPS 값을 미리 계산해 사이는 쌍선형(속도)
  const G = 2, gw = Math.ceil((bx1 - bx0 + 2) / G) + 2, gh = Math.ceil((by1 - by0 + 2) / G) + 2; const gx = new Float64Array(gw * gh), gy = new Float64Array(gw * gh);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const x = bx0 - 1 + i * G, y = by0 - 1 + j * G; gx[j * gw + i] = evalTPS(TX, x, y); gy[j * gw + i] = evalTPS(TY, x, y); }
  const map = (x, y) => { const fi = (x - (bx0 - 1)) / G, fj = (y - (by0 - 1)) / G; const i = Math.min(gw - 2, Math.max(0, Math.floor(fi))), j = Math.min(gh - 2, Math.max(0, Math.floor(fj))); const u = fi - i, v = fj - j; const k = j * gw + i; return [gx[k] * (1 - u) * (1 - v) + gx[k + 1] * u * (1 - v) + gx[k + gw] * (1 - u) * v + gx[k + gw + 1] * u * v, gy[k] * (1 - u) * (1 - v) + gy[k + 1] * u * (1 - v) + gy[k + gw] * (1 - u) * v + gy[k + gw + 1] * u * v]; };
  const samp = (sx, sy, acc) => { if (sx < cl[0] || sy < cl[1] || sx > cl[2] || sy > cl[3]) return; const x = Math.floor(sx - 0.5), y = Math.floor(sy - 0.5), u = sx - 0.5 - x, v = sy - 0.5 - y; for (const [xx, yy, wt] of [[x, y, (1 - u) * (1 - v)], [x + 1, y, u * (1 - v)], [x, y + 1, (1 - u) * v], [x + 1, y + 1, u * v]]) { if (xx < cl[0] || yy < cl[1] || xx > cl[2] || yy > cl[3] || xx < 0 || yy < 0 || xx >= SW || yy >= SH) continue; const q = (yy * SW + xx) * 4, a = d[q + 3] * wt; acc[0] += d[q] * a; acc[1] += d[q + 1] * a; acc[2] += d[q + 2] * a; acc[3] += a; } };
  for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) { const acc = [0, 0, 0, 0]; for (let a = 0; a < SS; a++) for (let b = 0; b < SS; b++) { const [sx, sy] = map(x + (b + 0.5) / SS, y + (a + 0.5) / SS); samp(sx, sy, acc); } if (acc[3] < 1) continue; const j = (y * W + x) * 4; out[j] = Math.round(acc[0] / acc[3]); out[j + 1] = Math.round(acc[1] / acc[3]); out[j + 2] = Math.round(acc[2] / acc[3]); out[j + 3] = Math.min(255, Math.round(acc[3] / (SS * SS))); }
  return out;
}
module.exports = { warp, solveTPS, evalTPS, W, H };
