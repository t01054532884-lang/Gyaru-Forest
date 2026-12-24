// 새 머리 H1~H11(gpt/hf, 앞 = 왼쪽 그림 · 뒤 = 오른쪽 그림) → 01-a 틀 머리 층
//   hair_front_<id>  : 앞 그림 전부(앞머리 · 옆 가닥 · 늘어진 머리). 옷 위에 그려짐
//   hair_back_<id>   : 양쪽 가닥 안쪽 가장자리 사이의 뒷머리 안쪽 면(어두운 머리색) — 몸 · 목 뒤에 그려져 목 옆 · 어깨 위 틈만 보임.
//                      틀 가장자리에서 앞머리 · 맨몸 · 목 · 얼굴을 안 지나고 닿는 곳(= 앞머리 윤곽 밖)은 0px
//                      아래 끝은 가로 직선이 아니라 가닥 쪽이 긴 아치 + 6px 선(4배 표본)
//   hair_shade_<id>  : 이마 그늘(앞머리 알파를 3px 내려 흐림, 기본 얼굴 피부 안만) — 모양은 hf0 값, 색은 반투명 어두운 자두색(SHADE_D)
//   back_hair_<id>   : 뒤 그림, 앞과 같은 배율 · 같은 정수리 높이 · 가운데 512
//   hair_behind 는 만들지 않음(이 머리들은 귀를 다 덮음)
// 맞추기: 눈 줄(src r → 틀 345)에서 얼굴 구멍 폭이 240 이 되게 가로 배율, 세로 배율은 그 이하(정수리가 틀 위 20 밑으로) · 가로/세로 1.08 배까지만
// 색: 01-a 머리색(hf0.hairRef)으로 채널 곱 · 선: 밝기가 바탕 밝기의 45% 밑 = 선(3팀 규칙), 바깥 선은 윤곽(원래 그림)은 두고 안쪽을 머리색으로 메워 6px(thinInner)
//   node hairfit.cjs [H1,H2,...]
const path = require('path'), fs = require('fs'), sharp = require('sharp');
const A = path.resolve(__dirname, '../..'), D2 = path.join(__dirname, '../doll2'), W = 1024, H = 1536, N = W * H;
const C = JSON.parse(fs.readFileSync(path.join(__dirname, '../config.json'), 'utf8')); const V = C.hf0;
const HAIRS = { // id = 게임 HAIR_STYLES id, r = 눈 줄(원본 y, 앞머리 끝 바로 밑), 그 줄에서 구멍 폭 · 가운데는 자동
  H1: { id: 'hime', src: 'H1-hime', r: 400, lineK: 0.62 }, // 히메 그림 선이 밝기 30~36 이라 기준을 올림
  H2: { id: 'high_pony', src: 'H2-highpony', r: 690 },
  H3: { id: 'side_wave', src: 'H3-sidewave', r: 420 },
  H4: { id: 'two_side_up', src: 'H4-twosideup', r: 520 },
  H5: { id: 'wolf', src: 'H5-wolfcut', r: 540 },
  H6: { id: 'mori_curl', src: 'H6-bigcurl', r: 505 },
  // 12/24 H7~H11(관리자팀 그림 2496×1664): r = 앞머리 끝(가운데 ±80 의 가장 아래) + 약 50
  H7: { id: 'side_pony', src: 'H7-lowside', r: 680, thick: true },
  H8: { id: 'long', src: 'H8-longwave', r: 670 },
  H9: { id: 'twin', src: 'H9-twintail', r: 632, backEnd: 450, nape: { yc: 500, half: 92 } },
  H10: { id: 'bob', src: 'H10-roundbob', r: 657 },
  H11: { id: 'updo', src: 'H11-partyupdo', r: 870, thick: true, backEnd: 450, nape: { yc: 466, half: 92 } },
};
const LIFTS = JSON.parse(process.env.LIFTS || '{}');
// 이마 그늘 = 반투명 어두운 색(12/24 관리자: 어두운 피부에서 밝은 그늘색이 뜨지 않게). 밝은 피부에서 밝기 줄어드는 양은 hf0 그늘(196,96,92)과 같게 알파 배율
const SHADE_D = [58, 14, 26], SHADE_K = (177 - 128) / (177 - 0.299 * 58 - 0.587 * 14 - 0.114 * 26);
const LIFT0 = 12; // 12/24 paperdoll51 FACE_UP.eye = 12 (눈 12px 위) → 머리도 12px 위로
const EYE_Y = 345, HOLE = 240, CROWN_MIN = 20, KMAX = 0.72, STRETCH = 1.08;
const lum = (d, j) => 0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2];
const save = (n, b) => sharp(b, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D2, n + '_orig.png'));
function segsOf(d, w, h) { const col = []; for (let x = 0; x < w; x++) { let c = 0; for (let y = 0; y < h; y += 2) if (d[(y * w + x) * 4 + 3] > 40) c++; col.push(c); } const s = []; let st = -1; for (let x = 0; x <= w; x++) { const o = x < w && col[x] > 0; if (o && st < 0) st = x; if (!o && st >= 0) { if (x - st > 20) s.push([st, x - 1]); st = -1; } } return s; }
function topOf(d, w, x0, x1, h) { for (let y = 0; y < h; y++) for (let x = x0; x <= x1; x++) if (d[(y * w + x) * 4 + 3] > 128) return y; return 0; }
// 바깥 선 6px 로(12/24 관리자 검수 뒤 바꿈): 바깥 윤곽(알파 128)은 원래 그림 그대로 두고, 선의 안쪽을 머리 색으로 메움.
//   전에는 바깥쪽을 깎아서 윤곽이 톱니 · 덧댄 조각 · 끊긴 끝이 됐음. 이제 윤곽 = 원래 그림을 매끈하게 줄인 것, 선 안쪽 가장자리 = 윤곽에서 LW px 안쪽 곡선.
//   대상: 바깥에 닿은 선 점(선 점끼리 이어짐) 중 투명까지 거리 dt > LW 이고, 가장 가까운 머리색(채움) 점이 투명 쪽 반대(각 > 120°) 이고 dt + df ≤ TMAX(바깥 선 두께 한도 · 가닥 사이 선은 안 건드림)
//   색 = 가장 가까운 채움 점 색, dt 가 LW ± 0.5 면 섞음. 원래 선이 6px 보다 가는 곳(가닥 끝)은 그대로
const LW = 6, TMAX = 16, RS = 16, SS = 4;
// 정확한 거리(펠젠슈발브 1차원 두 번) — 0 = 바깥, 결과 = 제곱 거리
function edt2(inside, w, h) { const INF = 1e12, f = new Float64Array(Math.max(w, h)), d = new Float64Array(Math.max(w, h)), v = new Int32Array(Math.max(w, h)), z = new Float64Array(Math.max(w, h) + 1); const g = new Float32Array(w * h);
  const one = (n) => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < n; q++) { let s2; for (;;) { const p = v[k]; s2 = ((f[q] + q * q) - (f[p] + p * p)) / (2 * q - 2 * p); if (s2 <= z[k]) { k--; if (k < 0) { k = 0; break; } } else break; } k++; v[k] = q; z[k] = s2; z[k + 1] = INF; } k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const p = v[k]; d[q] = (q - p) * (q - p) + f[p]; } };
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = inside[y * w + x] ? INF : 0; one(h); for (let y = 0; y < h; y++) g[y * w + x] = d[y]; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = g[y * w + x]; one(w); for (let x = 0; x < w; x++) g[y * w + x] = d[x]; } return g; }
async function thinInner(b, Lline) { const a = (k) => b[k * 4 + 3], isLine = (k) => a(k) > 0 && lum(b, k * 4) < Lline, isFill = (k) => a(k) >= 250 && lum(b, k * 4) >= Lline, tr = (k) => a(k) < 128;
  const seen = new Uint8Array(N), st = []; for (let k = W; k < N - W; k++) if (isLine(k) && (tr(k - 1) || tr(k + 1) || tr(k - W) || tr(k + W) || a(k) < 250)) { seen[k] = 1; st.push(k); }
  while (st.length) { const k = st.pop(); for (const q of [k - 1, k + 1, k - W, k + W]) if (q >= 0 && q < N && !seen[q] && isLine(q)) { seen[q] = 1; st.push(q); } }
  // 4배 알파(cubic) → 반에서 자른 모양까지 정확한 거리 → 점마다 '선 띠 안' 표본 비율
  let x0 = W, y0 = H, x1 = -1, y1 = -1; for (let k = 0; k < N; k++) if (a(k)) { const x = k % W, y = (k / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } x0 = Math.max(0, x0 - 4); y0 = Math.max(0, y0 - 4); x1 = Math.min(W - 1, x1 + 4); y1 = Math.min(H - 1, y1 + 4);
  const w = x1 - x0 + 1, h = y1 - y0 + 1, w4 = w * SS, h4 = h * SS; const al = Buffer.alloc(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) al[y * w + x] = a((y + y0) * W + x + x0);
  const big = await sharp(al, { raw: { width: w, height: h, channels: 1 } }).resize(w4, h4, { kernel: 'cubic' }).extractChannel(0).raw().toBuffer(); const ins = new Uint8Array(w4 * h4); for (let k = 0; k < ins.length; k++) ins[k] = big[k] >= 128 ? 1 : 0;
  const g = edt2(ins, w4, h4), B2 = (LW * SS) ** 2; const frac = new Float32Array(N).fill(1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let ci = 0, cb = 0; for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) { const q = (y * SS + sy) * w4 + x * SS + sx; if (!ins[q]) continue; ci++; if (g[q] <= B2) cb++; } frac[(y + y0) * W + x + x0] = ci ? cb / ci : 1; }
  // 메울 점 M: 바깥 선 · 띠 밖(일부라도) · 채움이 투명 반대쪽 · 두께 한도 안
  const M = new Uint8Array(N); for (let k = 0; k < N; k++) { if (!seen[k] || a(k) < 250 || frac[k] >= 1) continue; const x = k % W, y = (k / W) | 0; let bt = 1e9, bf = 1e9, tx = 0, ty = 0, fx = 0, fy = 0;
    for (let dy = -RS; dy <= RS; dy++) { const yy = y + dy; if (yy < 0 || yy >= H) continue; for (let dx = -RS; dx <= RS; dx++) { const xx = x + dx; if (xx < 0 || xx >= W) continue; const d2 = dx * dx + dy * dy; if (d2 > RS * RS) continue; const q = yy * W + xx; if (d2 < bt && tr(q)) { bt = d2; tx = dx; ty = dy; } if (d2 < bf && isFill(q)) { bf = d2; fx = dx; fy = dy; } } }
    if (bt > RS * RS || bf > RS * RS || Math.sqrt(bt) + Math.sqrt(bf) > TMAX) continue; if ((tx * fx + ty * fy) / (Math.hypot(tx, ty) * Math.hypot(fx, fy)) > -0.3) continue; M[k] = 1; }
  // 다듬기: 외톨이 M 빼고, M 에 둘러싸인 띠 밖 선 점 넣기
  for (let pass = 0; pass < 2; pass++) { const M2 = Uint8Array.from(M); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const k = y * W + x; let c = 0; for (const q of [k - 1, k + 1, k - W, k + W, k - W - 1, k - W + 1, k + W - 1, k + W + 1]) c += M[q]; if (M[k] && c < 2) M2[k] = 0; else if (!M[k] && seen[k] && a(k) >= 250 && frac[k] < 0.5 && c >= 5) M2[k] = 1; } M.set(M2); }
  // 메울 색: 채움 점에서 껍질 벗기듯 안으로(이웃 평균) → 두 번 부드럽게
  const col = new Float32Array(N * 3), known = new Uint8Array(N); for (let k = 0; k < N; k++) if (isFill(k) && !M[k]) { known[k] = 1; for (let c = 0; c < 3; c++) col[k * 3 + c] = b[k * 4 + c]; }
  let left = 0; for (let k = 0; k < N; k++) if (M[k]) left++; for (let it = 0; it < 40 && left; it++) { const add = []; for (let k = 0; k < N; k++) { if (!M[k] || known[k]) continue; let n = 0; const s3 = [0, 0, 0]; for (const q of [k - 1, k + 1, k - W, k + W, k - W - 1, k - W + 1, k + W - 1, k + W + 1]) if (q >= 0 && q < N && known[q]) { n++; for (let c = 0; c < 3; c++) s3[c] += col[q * 3 + c]; } if (n) add.push([k, s3.map((v) => v / n)]); } for (const [k, c3] of add) { known[k] = 1; for (let c = 0; c < 3; c++) col[k * 3 + c] = c3[c]; left--; } if (!add.length) break; }
  for (let pass = 0; pass < 2; pass++) { const c2 = Float32Array.from(col); for (let k = W; k < N - W; k++) { if (!M[k] || !known[k]) continue; let n = 0; const s3 = [0, 0, 0]; for (const q of [k, k - 1, k + 1, k - W, k + W]) if (known[q]) { n++; for (let c = 0; c < 3; c++) s3[c] += col[q * 3 + c]; } for (let c = 0; c < 3; c++) c2[k * 3 + c] = s3[c] / n; } col.set(c2); }
  let n = 0; for (let k = 0; k < N; k++) { if (!M[k] || !known[k]) continue; const t = 1 - frac[k]; for (let c = 0; c < 3; c++) b[k * 4 + c] = Math.round(b[k * 4 + c] * (1 - t) + col[k * 3 + c] * t); n++; } return n; }
// 흐린 점: 알파 < 128 인데 둘레 2px 안에 알파 ≥ 128 이 없는 점 → 0
// 바깥 선을 6px 까지 굵게(12/24 H7 · H11: 크게 줄인 그림은 원래 선이 5px 언저리) — P.thick 인 머리만.
//   윤곽(알파 128)에서 거리 dt < LW 인 채움 점을 선 색으로(dt 가 LW ± 0.5 면 섞음). 넓은 곳(dt ≥ 1.6 LW 인 점에서 2.6 LW 안)만, 목표 LW + 0.4 — 가는 가닥 끝은 그대로
function thickenOuter(b, Lline, lineCol) { // 4배 표본(알파를 4배로 키워 거리 · 넓은 곳을 재고, 한 칸 = 16 표본 중 선 안쪽 비율) — 1배로 재면 작은 고리 안쪽 선이 계단이 됨(12/24 관리자)
  let x0 = W, y0 = H, x1 = 0, y1 = 0; for (let k = 0; k < N; k++) if (b[k * 4 + 3] >= 128) { const x = k % W, y = (k / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } x0 = Math.max(0, x0 - 4); y0 = Math.max(0, y0 - 4); x1 = Math.min(W - 1, x1 + 4); y1 = Math.min(H - 1, y1 + 4);
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, S = 4, sw = bw * S, sh = bh * S; const a = new Float32Array(bw * bh); for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) a[y * bw + x] = b[((y + y0) * W + x + x0) * 4 + 3] / 255;
  const at = (fx, fy) => { const x = Math.min(bw - 2, Math.max(0, Math.floor(fx))), y = Math.min(bh - 2, Math.max(0, Math.floor(fy))), u = Math.min(1, Math.max(0, fx - x)), v = Math.min(1, Math.max(0, fy - y)); return a[y * bw + x] * (1 - u) * (1 - v) + a[y * bw + x + 1] * u * (1 - v) + a[(y + 1) * bw + x] * (1 - u) * v + a[(y + 1) * bw + x + 1] * u * v; };
  const ins = new Uint8Array(sw * sh); for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) ins[y * sw + x] = at((x + 0.5) / S - 0.5, (y + 0.5) / S - 0.5) >= 0.5 ? 1 : 0;
  const dt = edt2(ins, sw, sh); const core = new Uint8Array(sw * sh); for (let k = 0; k < sw * sh; k++) core[k] = Math.sqrt(dt[k]) >= 1.6 * LW * S ? 0 : 1; const dc = edt2(core, sw, sh); const LT = (LW + 0.4) * S; let n = 0;
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const k = (y + y0) * W + x + x0; if (b[k * 4 + 3] < 250 || lum(b, k * 4) < Lline) continue; let c = 0; for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) { const q = (y * S + sy) * sw + x * S + sx; if (ins[q] && Math.sqrt(dt[q]) < LT && Math.sqrt(dc[q]) <= 2.6 * LW * S) c++; } if (!c) continue; const t = c / (S * S); for (let q = 0; q < 3; q++) b[k * 4 + q] = Math.round(b[k * 4 + q] * (1 - t) + lineCol[q] * t); n++; }
  return n; }
// 뒷모습 목덜미 끝(12/24 관리자: twin · updo 끝이 박쥐 날개처럼 두 갈래) — P.nape = { yc, half }: 아래 끝을 y = yc − (yc − 양끝 높이) · (dx / half)² 곡선으로(가운데가 가장 낮게 모임)
//   곡선보다 위가 빈 칸은 그 칸 10px 위 머리색으로 채우고, 곡선 밑은 지움, 곡선 안쪽 6px 는 선 색(4배 표본)
function napeFix(b, P, lineCol) { const { yc, half } = P; const o = Buffer.from(b); const bot = (x) => { for (let y = 620; y > 360; y--) if (o[(y * W + x) * 4 + 3] >= 128) return y; return -1; }; const yl = bot(512 - half), yr = bot(512 + half), ye = (yl + yr) / 2; const cut = (x) => yc - (yc - (x < 512 ? yl : yr)) * ((x - 512) / half) ** 2; const R = 45; /* 양쪽 끝 높이 따로(옛 끝과 바로 이어지게) */ let n = 0;
  // 곡선 위 R px 띠는 옛 선 · 날개를 덮게 다시 칠함: 띠 바로 위 3줄 × 5칸 평균 머리색(세로로 이어짐) → 곡선 안쪽 LW 는 선 색, 곡선 밑은 지움(모두 4배 표본)
  for (let x = 512 - half + 1; x < 512 + half; x++) { if (bot(x) < 0) continue; const cy = cut(x), src = Math.floor(Math.min(cy - R, bot(x) - 32) - 1); /* 옛 끝(V 꼭짓점 선)이 섞이는 띠 위쪽에 남지 않게 */ const w = Math.min(1, (half - Math.abs(x - 512)) / 6); /* 양끝 6px 는 옛 그림과 섞음 */
    const col = [0, 1, 2].map((q) => { let s = 0, c = 0; for (let dy = 0; dy < 3; dy++) for (let dx = -2; dx <= 2; dx++) { const j2 = ((src - dy) * W + x + dx) * 4; if (o[j2 + 3] > 200) { s += o[j2 + q]; c++; } } return c ? s / c : 0; });
    for (let y = src + 1; y <= Math.max(bot(x), cy) + 2; y++) { const j = (y * W + x) * 4; let cov = 0, ln = 0; for (let sy = 0; sy < 4; sy++) for (let sx = 0; sx < 4; sx++) { const fx = x + (sx + 0.5) / 4, fy = y + (sy + 0.5) / 4, c2 = cut(fx); if (fy <= c2) { cov++; if (fy > c2 - LW) ln++; } } if (!cov) { if (o[j + 3]) n++; b[j + 3] = Math.round(o[j + 3] * (1 - w)); continue; } const t = ln / cov; const ww = t > 0 || o[j + 3] < 128 ? 1 : w * Math.min(1, (y - src) / 16); /* 띠 윗부분 16px 는 옛 결과 섞어 가닥 선이 툭 끊기지 않게 */ for (let q = 0; q < 3; q++) b[j + q] = Math.round(o[j + q] * (1 - ww) + (col[q] * (1 - t) + lineCol[q] * t) * ww); b[j + 3] = Math.round(o[j + 3] * (1 - ww) + 255 * cov / 16 * ww); n++; } } return n; }
function clearFaint(b) { let n = 0; const a0 = new Uint8Array(N); for (let k = 0; k < N; k++) a0[k] = b[k * 4 + 3]; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y * W + x; if (!a0[k] || a0[k] >= 128) continue; let ok = false; for (let dy = -2; dy <= 2 && !ok; dy++) for (let dx = -2; dx <= 2; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H && a0[yy * W + xx] >= 128) { ok = true; break; } } if (!ok) { b[k * 4 + 3] = 0; n++; } } return n; }
function dropSmall(b, min = 100) { /* 알파 > 40 덩어리(edgecheck 와 같은 기준) 중 작은 것 */ const lab = new Uint8Array(N); let n = 0; for (let k = 0; k < N; k++) { if (b[k * 4 + 3] <= 40 || lab[k]) continue; const st = [k], mem = []; lab[k] = 1; while (st.length) { const q = st.pop(); mem.push(q); const x = q % W, y = (q / W) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const r = yy * W + xx; if (b[r * 4 + 3] > 40 && !lab[r]) { lab[r] = 1; st.push(r); } } } if (mem.length < min) { for (const q of mem) b[q * 4 + 3] = 0; n++; } } return n; }
async function place(src, seg, kx, ky, tx, ty) { const [x0, x1] = seg; const w = x1 - x0 + 1, h = src.info.height; const crop = await sharp(src.file).extract({ left: x0, top: 0, width: w, height: h }).resize(Math.max(1, Math.round(w * kx)), Math.max(1, Math.round(h * ky)), { fit: 'fill', kernel: 'lanczos3' }).png().toBuffer();
  const m = await sharp(crop).metadata(); let L = Math.round(tx + x0 * kx), T = Math.round(ty); const ex = Math.max(0, -L), ey = Math.max(0, -T); const cw = Math.min(m.width - ex, W - L - ex), chh = Math.min(m.height - ey, H - T - ey);
  const part = await sharp(crop).extract({ left: ex, top: ey, width: cw, height: chh }).png().toBuffer();
  return sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: part, left: L + ex, top: T + ey }]).raw().toBuffer(); }
function outsideOf(front) { const blk = (k) => front[k * 4 + 3] > 128 || BODY[k * 4 + 3] > 128 || NECK[k * 4 + 3] > 128 || FACE[k * 4 + 3] > 128; const o = new Uint8Array(N), st = []; for (let x = 0; x < W; x++) for (const y of [0, H - 1]) { const k = y * W + x; if (!blk(k) && !o[k]) { o[k] = 1; st.push(k); } } for (let y = 0; y < H; y++) for (const x of [0, W - 1]) { const k = y * W + x; if (!blk(k) && !o[k]) { o[k] = 1; st.push(k); } }
  while (st.length) { const q = st.pop(), x = q % W; for (const r of [x > 0 ? q - 1 : -1, x < W - 1 ? q + 1 : -1, q - W, q + W]) if (r >= 0 && r < N && !o[r] && !blk(r)) { o[r] = 1; st.push(r); } } return o; }
let BODY, NECK, FACE;
(async () => { BODY = await sharp(path.join(A, 'bun/doll/body_orig.png')).ensureAlpha().raw().toBuffer(); NECK = await sharp(path.join(D2, 'neck_default_orig.png')).ensureAlpha().raw().toBuffer(); FACE = await sharp(path.join(D2, 'face_base_default_orig.png')).ensureAlpha().raw().toBuffer(); const only = process.argv[2] ? process.argv[2].split(',') : Object.keys(HAIRS); const rep = {};
  const face = await sharp(path.join(D2, 'face_base_default_orig.png')).ensureAlpha().raw().toBuffer();
  for (const key of only) { const P = HAIRS[key]; const file = path.join(A, 'gpt/hf', P.src + '.webp'); const { data: d, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const sw = info.width, sh = info.height;
    const segs = segsOf(d, sw, sh), fr = segs[0], bk = segs[segs.length - 1]; const crown = topOf(d, sw, fr[0], fr[1], sh), crownB = topOf(d, sw, bk[0], bk[1], sh);
    // 눈 줄에서 구멍: 앞 그림 가운데에서 좌우로 투명 칸
    const c0 = Math.round((fr[0] + fr[1]) / 2); let hl = c0, hr = c0; const op = (x) => d[(P.r * sw + x) * 4 + 3] > 128; if (op(c0)) throw key + ' 눈 줄 가운데가 머리'; while (hl > fr[0] && !op(hl - 1)) hl--; while (hr < fr[1] && !op(hr + 1)) hr++; const hw = hr - hl + 1, hc = (hl + hr) / 2;
    const ky = Math.min(KMAX, (EYE_Y - CROWN_MIN) / (P.r - crown)), kx = Math.max(ky, Math.min(STRETCH * ky, HOLE / hw)); const ty = EYE_Y - P.r * ky - (LIFTS[P.id] ?? P.lift ?? LIFT0), tx = 512 - hc * kx; /* lift = FACE_UP(눈 12px 위) 뒤 앞머리가 속눈썹을 안 가리게 올림 */
    const src = { file, info }; let front = await place(src, fr, kx, ky, tx, ty);
    const crownF = ty + crown * ky; // 뒤: 같은 배율, 정수리 높이 같게, 머리통 가운데(정수리 120px 밑 줄의 좌우 끝 가운데)를 512 로
    const yh = crownB + 120; let bx0 = sw, bx1 = -1; for (let x = bk[0]; x <= bk[1]; x++) if (d[(yh * sw + x) * 4 + 3] > 128) { bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); } let back = await place(src, bk, kx, ky, 512 - ((bx0 + bx1) / 2) * kx, crownF - crownB * ky);
    // 색 맞춤
    const mean = (b) => { const s = [0, 0, 0]; let c = 0; for (let j = 0; j < N; j++) { if (b[j * 4 + 3] < 250) continue; const l = lum(b, j * 4); if (l < 60 || l > 140) continue; for (let k = 0; k < 3; k++) s[k] += b[j * 4 + k]; c++; } return s.map((v) => v / c); };
    const mH = mean(front), gain = V.hairRef.map((v, k) => v / mH[k]); for (const b of [front, back]) for (let j = 0; j < N; j++) for (let k = 0; k < 3; k++) b[j * 4 + k] = Math.min(255, Math.round(b[j * 4 + k] * gain[k]));
    // 선 기준: 바탕 밝기(가장 많은 색) × 0.45
    const baseL = (() => { const m = new Map(); for (let j = 0; j < N; j++) { if (front[j * 4 + 3] < 250) continue; const k = ((front[j * 4] >> 3) << 10) | ((front[j * 4 + 1] >> 3) << 5) | (front[j * 4 + 2] >> 3); m.set(k, (m.get(k) || 0) + 1); } const k = [...m].sort((a, b) => b[1] - a[1])[0][0]; return 0.299 * (((k >> 10) & 31) * 8 + 4) + 0.587 * (((k >> 5) & 31) * 8 + 4) + 0.114 * ((k & 31) * 8 + 4); })(); const Lline = (0.299 * V.hairRef[0] + 0.587 * V.hairRef[1] + 0.114 * V.hairRef[2]) * (P.lineK || 0.45); /* 바탕 = 01-a 머리색 밝기(가장 많은 색은 머리마다 광택 · 그늘로 흔들림) */
    const lineCol = (() => { const v = [[], [], []]; for (let j = 0; j < N; j += 2) if (front[j * 4 + 3] > 250 && lum(front, j * 4) < Lline) for (let k = 0; k < 3; k++) v[k].push(front[j * 4 + k]); return v.map((a) => a.sort((x, y) => x - y)[a.length >> 1]); })();
    const cutF = await thinInner(front, Lline), cutB = await thinInner(back, Lline); const nape = P.nape ? napeFix(back, P.nape, lineCol) : 0; const thick = P.thick ? [thickenOuter(front, Lline, lineCol), thickenOuter(back, Lline, lineCol)] : [0, 0]; const fF = clearFaint(front), fB = clearFaint(back); const dsF = dropSmall(front), dsB = dropSmall(back);
    const darkFill = (() => { const v = []; for (let j = 0; j < N; j += 2) if (front[j * 4 + 3] > 250 && lum(front, j * 4) >= Lline) v.push(j); v.sort((p, q) => lum(front, p * 4) - lum(front, q * 4)); const j = v[Math.floor(v.length * 0.12)]; return [front[j * 4], front[j * 4 + 1], front[j * 4 + 2]]; })();
    const inner = darkFill.map((c, k) => Math.round(c * 0.8 + lineCol[k] * 0.2));
    // 뒷머리 안쪽 면: 줄마다 가운데(512)에서 양쪽으로 가닥 안쪽 가장자리 L · R (둘 다 있을 때만), 가닥 밑으로 6px 겹침
    const Ls = {}, Rs = {}; let yEnd = -1; for (let y = 200; y < H; y++) { let l = -1, r = -1, l2 = -1, r2 = -1; for (let x = 511; x > 120; x--) if (front[(y * W + x) * 4 + 3] > 128) { l = x; break; } for (let x = 512; x < 904; x++) if (front[(y * W + x) * 4 + 3] > 128) { r = x; break; } if (l < 0 || r < 0) { if (y > 420) break; continue; } Ls[y] = l - 6; Rs[y] = r + 6; yEnd = y; if (P.backEnd && y >= P.backEnd) break; } /* backEnd = 묶은 머리: 안쪽 면은 턱선까지만(목 옆으로 배경 · 어깨가 보이게) */ /* 가닥 안쪽 가장자리 사이(목 · 어깨 뒤), 가닥 밑으로 6px 겹침 */
    const hback = Buffer.alloc(N * 4); let nBack = 0, archTop = H; const S = 4;
    if (yEnd > 420) { // 아래 끝 아치: 가운데가 D 만큼 짧고 가닥 쪽이 김. 끝 줄 = yEnd − 8
      const yb = yEnd - 8, D = Math.min(70, (yb - 420) * 0.5), mid = (Ls[yb] + Rs[yb]) / 2, half = Math.max(20, (Rs[yb] - Ls[yb]) / 2); const cutY = (x) => yb - D * (1 - Math.min(1, ((x - mid) / half) ** 2)); archTop = yb - D;
      for (let y = 200; y <= yb; y++) { if (Ls[y] === undefined) continue; for (let x = Ls[y]; x <= Rs[y]; x++) { let inA = 0, lnA = 0; for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) { const yf = y + (sy + 0.5) / S, xf = x + (sx + 0.5) / S, cy = cutY(xf); if (yf <= cy) { inA++; if (yf > cy - 6 && yf > 430) lnA++; } } if (!inA) continue; const j = (y * W + x) * 4, t = lnA / inA; for (let k = 0; k < 3; k++) hback[j + k] = Math.round(inner[k] * (1 - t) + lineCol[k] * t); hback[j + 3] = Math.round((255 * inA) / (S * S)); nBack++; } } }
    // 바깥으로 보이는 안쪽 면 지움: 막는 것 = 앞머리 · 맨몸 · 목 · 얼굴(알파 > 128), 4 방향으로 틀 가장자리에서 채움
    const outside = outsideOf(front); let backOut0 = 0; for (let k = 0; k < N; k++) if (outside[k] && hback[k * 4 + 3]) { backOut0++; hback[k * 4 + 3] = 0; }
    // 안쪽 면 가장자리가 가닥 사이 주머니(바깥과 안 이어진 빈 곳)에 가로로 드러나면 그 주머니를 통째로 채움 — 아치 위(archTop − 10)에 다 들어가는 주머니만
    let pocket = 0; { const blk = (k) => front[k * 4 + 3] > 128 || BODY[k * 4 + 3] > 128 || NECK[k * 4 + 3] > 128 || FACE[k * 4 + 3] > 128; const seen = new Uint8Array(N);
      for (let k = 0; k < N; k++) { if (seen[k] || outside[k] || blk(k) || hback[k * 4 + 3] >= 128) continue; const st = [k], mem = []; seen[k] = 1; let touch = false, low = false; while (st.length) { const q = st.pop(); mem.push(q); if ((q / W | 0) > archTop - 10) low = true; const x = q % W; for (const r of [x > 0 ? q - 1 : -1, x < W - 1 ? q + 1 : -1, q - W, q + W]) { if (r < 0 || r >= N) continue; if (hback[r * 4 + 3] >= 128 && !blk(r)) touch = true; if (!seen[r] && !outside[r] && !blk(r) && hback[r * 4 + 3] < 128) { seen[r] = 1; st.push(r); } } }
        if (!touch || low) continue; for (const q of mem) { const x = q % W; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const r = q + dy * W + dx; if (r < 0 || r >= N || Math.abs((r % W) - x) > 3 || outside[r] || hback[r * 4 + 3] === 255) continue; for (let c = 0; c < 3; c++) hback[r * 4 + c] = inner[c]; hback[r * 4 + 3] = 255; pocket++; } } } } /* 3px 넓혀 가닥 가장자리(반투명) 밑까지 */
    // 이마 그늘
    const shade = Buffer.alloc(N * 4); { const m = Buffer.alloc(N); for (let j = 0; j < N; j++) m[j] = front[j * 4 + 3]; const bo = await sharp(m, { raw: { width: W, height: H, channels: 1 } }).blur(V.shadeSigma).raw().toBuffer({ resolveWithObject: true }); const bl = (j) => bo.data[j * bo.info.channels] / 255;
      const sk = Buffer.alloc(N); for (let j = 0; j < N; j++) sk[j] = face[j * 4 + 3] > 200 && lum(face, j * 4) >= V.blushSkinL ? 255 : 0; const ske = Buffer.alloc(N); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const j = y * W + x; ske[j] = sk[j] && sk[j - 1] && sk[j + 1] && sk[j - W] && sk[j + W] ? 255 : 0; } const sks = await sharp(ske, { raw: { width: W, height: H, channels: 1 } }).blur(0.8).raw().toBuffer({ resolveWithObject: true });
      for (let y = 150; y < 380; y++) for (let x = 300; x < 724; x++) { const j = y * W + x; const a = V.shadeA * bl((y - V.shadeDrop) * W + x) * (1 - front[j * 4 + 3] / 255) * (sks.data[j * sks.info.channels] / 255); if (a < 0.01) continue; shade[j * 4] = SHADE_D[0]; shade[j * 4 + 1] = SHADE_D[1]; shade[j * 4 + 2] = SHADE_D[2]; shade[j * 4 + 3] = Math.round(255 * a * SHADE_K); } }
    await save('hair_front_' + P.id, front); dropSmall(hback, 1000); const fH = clearFaint(hback); /* 아치 끝 흐린 점 */ await save('hair_back_' + P.id, hback); await save('hair_shade_' + P.id, shade); await save('back_hair_' + P.id, back);
    rep[key] = { id: P.id, line_lum: +Lline.toFixed(1), kx: +kx.toFixed(3), ky: +ky.toFixed(3), hole_src: hw, hole_frame: Math.round(hw * kx), crown_frame: Math.round(crownF), bangs_eye_row: EYE_Y, line_cut: [cutF, cutB], small_removed: [dsF, dsB], faint_removed: [fF, fB, fH], thickened: thick, nape, back_inner_px: nBack, back_inner_outside_removed: backOut0, back_pocket_filled: pocket, inner: inner, line: lineCol };
    console.log(key, JSON.stringify(rep[key])); }
  const rp = path.join(__dirname, 'hairfit-report.json'); const old = fs.existsSync(rp) ? JSON.parse(fs.readFileSync(rp, 'utf8')) : {}; fs.writeFileSync(rp, JSON.stringify({ ...old, ...rep }, null, 1)); })();
