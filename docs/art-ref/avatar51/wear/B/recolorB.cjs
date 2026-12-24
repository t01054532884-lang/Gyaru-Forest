// 색 바꾸기 손질 2판(12/24 관리자 검수: 칸 단위로 자르면 1px 계단 · 부스러기) — pad.cjs 다음에: node recolorB.cjs (fitC 새로 뽑은 층에서 시작, 1686 그림, 줄 = 틀 y + 150)
//   모양은 4배로 키워(lanczos → 흐림 1.2 → 문턱) 거리장(SDF)으로 만들고, 열림으로 부스러기 · 가는 가시를 없앤 뒤 가장자리 0.7px 흐림으로 줄임
//   게임 쌓는 순서(paperdoll51 recolored): mask → gloss → fixed, 그 위에 색 고정 층(_metal · _lens)
//   sunglasses · sunglasses_pink: fixed = 외곽선 고리(바깥 · 렌즈 쪽 OW px), mask = 테 면(1px 넓게 → 선 밑으로) + 아래쪽 옅은 음영, gloss = 위쪽 하이라이트 한 줄,
//     metal = 큐빅 징(둥근 알, 원래 자리), lens = 테 구멍 안으로만(테 위로 안 넘침)
//   snow_pin: 눈꽃 칸(보석 둘레 GEM ~ R) — fixed = 실루엣 전체 선 색, metal = 은빛 면(선 2px 안쪽) + 큐빅 반짝이, 핀 막대는 둥근 끝 캡슐(막대 위 원래 색), 보석은 원래 층 그대로
const fs = require('fs'), path = require('path'), sharp = require('sharp');
const D = path.join(__dirname, 'doll'), RP = path.join(__dirname, '../C/doll/fit-report.json'); const W = 1024, H = 1686, N = W * H, S4 = 4, SOFT = 0.7 * S4;
const rd = async (f) => sharp(path.join(D, f)).ensureAlpha().raw().toBuffer(); const sv = (f, b) => sharp(b, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D, f));
const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
// 거리 변환(Felzenszwalb): feat=1 칸까지 거리
function edt(feat, w, h) { const INF = 1e12, M = Math.max(w, h), f = new Float64Array(M), v = new Int32Array(M), z = new Float64Array(M + 1); const g = new Float64Array(w * h);
  const pass = (n, get, set) => { for (let i = 0; i < n; i++) f[i] = get(i); let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < n; q++) { let s; while (true) { s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); if (s <= z[k]) k--; else break; } k++; v[k] = q; z[k] = s; z[k + 1] = INF; } k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; set(q, (q - v[k]) ** 2 + f[v[k]]); } };
  for (let x = 0; x < w; x++) pass(h, (y) => (feat[y * w + x] ? 0 : INF), (y, val) => { g[y * w + x] = val; });
  const row = new Float64Array(w); for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) row[x] = g[y * w + x]; pass(w, (x) => row[x], (x, val) => { g[y * w + x] = Math.sqrt(val); }); } return g; }
const sdfOf = (bin, w, h) => { const inF = new Uint8Array(w * h), outF = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) bin[i] ? (inF[i] = 1) : (outF[i] = 1); const dO = edt(outF, w, h), dI = edt(inF, w, h); const s = new Float32Array(w * h); for (let i = 0; i < w * h; i++) s[i] = bin[i] ? dO[i] - 0.5 : -(dI[i] - 0.5); return s; };
// 알파(1배, 칸 [x0,y0,cw,ch]) → 4배 SDF(4배 칸 단위), 작은 조각(< minA) 버림, 열림 · 닫힘(1배 px)
async function shape(alpha, [x0, y0, cw, ch], { minA = 40, open = 0.9, close = 0.6 } = {}) {
  const a = Buffer.alloc(cw * ch); for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) a[y * cw + x] = alpha[(y0 + y) * W + x0 + x];
  const seen = new Uint8Array(cw * ch); for (let i = 0; i < cw * ch; i++) { if (seen[i] || a[i] <= 100) continue; const st = [i], comp = []; seen[i] = 1; while (st.length) { const k = st.pop(); comp.push(k); const x = k % cw; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const q = k + dy * cw + dx; if (q < 0 || q >= cw * ch || Math.abs((q % cw) - x) > 1 || seen[q] || a[q] <= 100) continue; seen[q] = 1; st.push(q); } } if (comp.length < minA) for (const k of comp) a[k] = 0; }
  const w = cw * S4, h = ch * S4; const up = await sharp(a, { raw: { width: cw, height: ch, channels: 1 } }).resize(w, h, { kernel: 'lanczos3' }).blur(1.2).extractChannel(0).raw().toBuffer();
  const bin = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) bin[i] = up[i] >= 128 ? 1 : 0; let s = sdfOf(bin, w, h);
  if (open) { const r = open * S4; for (let i = 0; i < w * h; i++) bin[i] = s[i] > r ? 1 : 0; s = sdfOf(bin, w, h); for (let i = 0; i < w * h; i++) s[i] += r; }
  if (close) { const r = close * S4; for (let i = 0; i < w * h; i++) bin[i] = s[i] > -r ? 1 : 0; s = sdfOf(bin, w, h); for (let i = 0; i < w * h; i++) s[i] -= r; }
  return { s, w, h, x0, y0, cw, ch }; }
const cov4 = (sh, off) => { const c = new Float32Array(sh.w * sh.h); for (let i = 0; i < c.length; i++) c[i] = clamp(0.5 + (sh.s[i] - off * S4) / SOFT); return c; };
const down = (sh, c4) => { const o = new Float32Array(sh.cw * sh.ch); for (let y = 0; y < sh.ch; y++) for (let x = 0; x < sh.cw; x++) { let t = 0; for (let dy = 0; dy < S4; dy++) for (let dx = 0; dx < S4; dx++) t += c4[(y * S4 + dy) * sh.w + x * S4 + dx]; o[y * sh.cw + x] = t / 16; } return o; };
const shift4 = (sh, c4, dy1) => { const o = new Float32Array(c4.length), d = Math.round(dy1 * S4); for (let y = 0; y < sh.h; y++) { const ys = y + d; if (ys < 0 || ys >= sh.h) continue; o.set(c4.subarray(ys * sh.w, ys * sh.w + sh.w), y * sh.w); } return o; };
// 큐빅 알(4배로 그려 줄임): 선 0.9px · 은백 그러데이션 · 왼쪽 위 흰 반짝 · 오른쪽 아래 옅은 분홍 반사
function studs(buf, list, LC) { for (const [cx, cy, r] of list) { const x0 = Math.floor(cx - r - 2), y0 = Math.floor(cy - r - 2), n = Math.ceil(2 * r + 4);
  for (let y = y0; y < y0 + n; y++) for (let x = x0; x < x0 + n; x++) { const acc = [0, 0, 0, 0]; for (let sy = 0; sy < S4; sy++) for (let sx = 0; sx < S4; sx++) { const px = x + (sx + 0.5) / S4, py = y + (sy + 0.5) / S4, d = Math.hypot(px - cx, py - cy); if (d > r) continue; const u = (py - cy) / r, hl = Math.hypot(px - (cx - 0.35 * r), py - (cy - 0.38 * r)) < 0.32 * r, rf = Math.hypot(px - (cx + 0.3 * r), py - (cy + 0.35 * r)) < 0.25 * r;
      const v = 238 - 48 * (u + 1) / 2 + 14 * Math.cos(d * 2.2); const c = d > r - 0.9 ? LC : hl ? [255, 255, 255] : rf ? [250, 214, 232] : [v - 4, v - 2, v + 6]; acc[0] += c[0]; acc[1] += c[1]; acc[2] += c[2]; acc[3]++; }
    if (!acc[3]) continue; const k = (y * W + x) * 4, a = acc[3] / 16, ob = buf[k + 3] / 255, oa = a + ob * (1 - a); for (let j = 0; j < 3; j++) buf[k + j] = Math.round((acc[j] / acc[3] * a + buf[k + j] * ob * (1 - a)) / oa); buf[k + 3] = Math.round(oa * 255); } } }
const bboxOf = (o, m = 12) => { let x0 = W, y0 = H, x1 = 0, y1 = 0; for (let k = 0; k < N; k++) if (o[k * 4 + 3] > 20) { const x = k % W, y = (k / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return [x0 - m, y0 - m, x1 - x0 + 2 * m + 1, y1 - y0 + 2 * m + 1]; };
const STUDS = { sunglasses: [[371.5, 303.5, 3.4], [372.5, 314.5, 3.4], [374, 325.5, 3.4], [651.5, 301.5, 3.4], [651, 312.5, 3.4], [649, 323.5, 3.4]], sunglasses_pink: [[370, 296, 3.2], [653, 296, 3.2]] };
(async () => { const rep = JSON.parse(fs.readFileSync(RP, 'utf8'));
  for (const id of ['sunglasses', 'sunglasses_pink']) { const o = await rd(id + '_orig.png'), lens = await rd(id + '_lens_orig.png'); const al = Buffer.alloc(N); for (let k = 0; k < N; k++) al[k] = o[k * 4 + 3];
    const box = bboxOf(o), sh = await shape(al, box); let mx = 0; for (const v of sh.s) if (v > mx) mx = v; const thick = (2 * mx) / S4, OW = Math.max(1.8, Math.min(2.6, thick * 0.3));
    const S = cov4(sh, 0), F = cov4(sh, OW), Fd = cov4(sh, OW - 1), Fe = cov4(sh, OW + 0.7); const up = shift4(sh, Fe, -2.2), dn = shift4(sh, Fe, 2.6); const hl = new Float32Array(Fe.length), sd = new Float32Array(Fe.length); for (let i = 0; i < Fe.length; i++) { hl[i] = Fe[i] * (1 - up[i]); sd[i] = Fe[i] * (1 - dn[i]); }
    // 테 구멍(렌즈 자리): 4배 실루엣을 바깥에서 채워 남은 안쪽
    const fill = new Uint8Array(sh.w * sh.h), st = []; for (let x = 0; x < sh.w; x++) st.push(x, (sh.h - 1) * sh.w + x); for (let y = 0; y < sh.h; y++) st.push(y * sh.w, y * sh.w + sh.w - 1); for (const k of st) fill[k] = 1; while (st.length) { const k = st.pop(), x = k % sh.w; for (const q of [k - 1, k + 1, k - sh.w, k + sh.w]) { if (q < 0 || q >= fill.length || fill[q] || Math.abs((q % sh.w) - x) > 1 || sh.s[q] > 0) continue; fill[q] = 1; st.push(q); } } const hole = new Float32Array(fill.length); for (let i = 0; i < fill.length; i++) hole[i] = fill[i] ? 0 : 1 - S[i];
    const [S1, F1, Fd1, hl1, sd1, ho1] = [S, F, Fd, hl, sd, hole].map((c) => down(sh, c)); const LC = rep[id].line_rgb.split(',').map(Number);
    const fc = []; for (let i = 0; i < F1.length; i++) if (F1[i] > 0.95) { const k = ((sh.y0 + ((i / sh.cw) | 0)) * W + sh.x0 + (i % sh.cw)) * 4; if (o[k + 3] > 200 && Math.max(o[k], o[k + 1], o[k + 2]) <= 110) fc.push([o[k], o[k + 1], o[k + 2]]); } fc.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]); const base = fc.length ? fc[fc.length >> 1] : [60, 18, 36];
    const mask = Buffer.alloc(N * 4), gloss = Buffer.alloc(N * 4), fixed = Buffer.alloc(N * 4), met = Buffer.alloc(N * 4), orig = Buffer.alloc(N * 4), ln = Buffer.alloc(N * 4); let nf = 0;
    for (let i = 0; i < S1.length; i++) { const x = sh.x0 + (i % sh.cw), y = sh.y0 + ((i / sh.cw) | 0), k = (y * W + x) * 4; const am = Math.min(Fd1[i], S1[i]), ar = clamp(S1[i] - F1[i]), t = Math.round(200 - 46 * sd1[i] + 10 * hl1[i]), ag = 0.62 * hl1[i];
      if (am > 0.004) { mask[k] = mask[k + 1] = mask[k + 2] = t; mask[k + 3] = Math.round(am * 255); nf++; } if (ag > 0.01) { gloss[k] = gloss[k + 1] = gloss[k + 2] = 255; gloss[k + 3] = Math.round(ag * 255); } if (ar > 0.004) { fixed[k] = LC[0]; fixed[k + 1] = LC[1]; fixed[k + 2] = LC[2]; fixed[k + 3] = Math.round(ar * 255); }
      const la = (lens[k + 3] / 255) * ho1[i]; if (la > 0.004) { lens.copy(ln, k, k, k + 3); ln[k + 3] = Math.round(la * 255); }
      // 원본(색 안 고를 때): 면 = base × t/200 → 하이라이트 → 선
      const c = [0, 0, 0]; let a = 0; const ov = (cc, aa) => { const oa = aa + a * (1 - aa); if (oa > 0) for (let j = 0; j < 3; j++) c[j] = (cc[j] * aa + c[j] * a * (1 - aa)) / oa; a = oa; }; if (am > 0.004) ov(base.map((v) => Math.min(255, (v * t) / 200)), am); if (ag > 0.01) ov([255, 255, 255], ag * 0.55); if (ar > 0.004) ov(LC, ar);
      if (a > 0.004) { for (let j = 0; j < 3; j++) orig[k + j] = Math.round(c[j]); orig[k + 3] = Math.round(a * 255); } }
    studs(met, STUDS[id], LC);
    for (const [f, b] of [['_orig.png', orig], ['_mask.png', mask], ['_gloss.png', gloss], ['_fixed.png', fixed], ['_metal_orig.png', met], ['_lens_orig.png', ln]]) await sv(id + f, b);
    rep[id] = { ...rep[id], base: '#' + base.map((v) => v.toString(16).padStart(2, '0')).join(''), mid: 1, recolor: '4배 SDF 테(선 ' + OW.toFixed(1) + 'px · 면 ' + nf + '칸 · 징 ' + STUDS[id].length + ')(12/24 2판)' }; console.log(id, '테 굵기', thick.toFixed(1), '선', OW.toFixed(2), '면', nf, 'base', rep[id].base); }
  { const id = 'snow_pin', o = await rd(id + '_orig.png'), mask = await rd(id + '_mask.png'), gloss = await rd(id + '_gloss.png'), fixed = await rd(id + '_fixed.png'), met = await rd(id + '_metal_orig.png');
    // 보석 가운데: 처음 추정(668, 360) 둘레 25px 안 mask 칸 무게중심
    let gx = 0, gy = 0, gn = 0; for (let y = 335; y <= 385; y++) for (let x = 643; x <= 693; x++) { const k = (y * W + x) * 4; if (mask[k + 3] > 128 && Math.hypot(x - 668, y - 360) < 25) { gx += x; gy += y; gn++; } } const C = [gx / gn, gy / gn], R = 66, GEM = 16, KEEP = 14.5 /* 보석 원래 층 반지름(둥근 테까지) */, HW = 7.3, LC = rep[id].line_rgb.split(',').map(Number);
    const P0 = [540, 404.5 + 0.45 * 20], P1 = [622, 404.5 - 0.45 * 62]; const dv = [C[0] - P1[0], C[1] - P1[1]], dl = Math.hypot(...dv), E = [P1[0] + dv[0] * (1 - (GEM - 2) / dl), P1[1] + dv[1] * (1 - (GEM - 2) / dl)];
    const dSeg = (x, y, A, B) => { const vx = B[0] - A[0], vy = B[1] - A[1], t = clamp(((x - A[0]) * vx + (y - A[1]) * vy) / (vx * vx + vy * vy)); return Math.hypot(x - A[0] - t * vx, y - A[1] - t * vy); }; const dCap = (x, y) => Math.min(dSeg(x, y, P0, P1), dSeg(x, y, P1, E));
    const al = Buffer.alloc(N); for (let k = 0; k < N; k++) al[k] = o[k * 4 + 3]; const box = [Math.floor(C[0] - R - 14), Math.floor(C[1] - R - 14), 2 * R + 29, 2 * R + 29]; const sh = await shape(al, box, { open: 0.7, close: 0.8 });
    const S = cov4(sh, 0), F = cov4(sh, 2.0); const capC = new Float32Array(S.length), capO = new Float32Array(S.length); for (let i = 0; i < S.length; i++) { const x = sh.x0 + ((i % sh.w) + 0.5) / S4, y = sh.y0 + (((i / sh.w) | 0) + 0.5) / S4, d = dCap(x, y); capC[i] = clamp(0.5 + ((HW - d) * S4) / SOFT) * S[i]; capO[i] = clamp(0.5 + ((HW + 2 - d) * S4) / SOFT); }
    const Fs = new Float32Array(S.length); for (let i = 0; i < S.length; i++) Fs[i] = F[i] * (1 - capO[i]); const [S1, Fs1, cC1] = [S, Fs, capC].map((c) => down(sh, c));
    const rnd = (k) => ((Math.sin(k * 12.9898) * 43758.5453) % 1 + 1) % 1; let n = 0, sp = 0;
    for (let i = 0; i < S1.length; i++) { const x = sh.x0 + (i % sh.cw), y = sh.y0 + ((i / sh.cw) | 0), k = (y * W + x) * 4, d = Math.hypot(x - C[0], y - C[1]); if (d > R || d <= KEEP) continue; const kc = cC1[i];
      // fixed: 실루엣 전체 선 색(막대 캡슐 안은 원래 막대 색)
      const fa = S1[i]; if (fa > 0.004) { const oc = fixed[k + 3] ? [fixed[k], fixed[k + 1], fixed[k + 2]] : LC; for (let j = 0; j < 3; j++) fixed[k + j] = Math.round(LC[j] * (1 - kc) + oc[j] * kc); fixed[k + 3] = Math.round(fa * 255); } else fixed[k + 3] = 0;
      // mask · gloss: 눈꽃 칸에서는 없앰(막대 끝 분홍 포크 부스러기 → 막대는 둥근 끝 · 은 줄만)
      mask[k + 3] = 0; gloss[k + 3] = 0;
      // metal: 은빛 면 + 반짝이, 막대 캡슐 안은 원래 은 줄
      const fs1 = Fs1[i], mo = kc * clamp(1.5 - Math.abs(y - (405.5 - 0.446 * (x - 560))) * 0.913) * clamp((Math.hypot(x - E[0], y - E[1]) - 7) / 5) /* 막대 은 줄을 새로(원래 줄 y = 405.5 − 0.446(x − 560)), 끝 7~12px 에서 사라짐 — 막대 몸은 fixed 선 색 */; if (fs1 > 0.004 || mo > 0.004) { const u = (y - (C[1] - R)) / (2 * R); const v = Math.round(246 - 52 * u + 10 * Math.cos(d / 5)); let c = [v - 6, v - 4, v + 4]; if (fs1 > 0.95 && rnd(k) < 0.035) { c = [255, 255, 255]; sp++; } const mc = [238, 238, 246], aa = fs1 + mo * (1 - fs1); for (let j = 0; j < 3; j++) met[k + j] = Math.round((c[j] * fs1 + mc[j] * mo * (1 - fs1)) / Math.max(aa, 1e-3)); met[k + 3] = Math.round(aa * 255); if (fs1 > 0.5) n++; } else met[k + 3] = 0;
      // 원본: 선 → mask(원래 색) → 은
      if (S1[i] > 0.004) { const c = [fixed[k], fixed[k + 1], fixed[k + 2]]; let a = fixed[k + 3] / 255; const ov = (cc, aa) => { const na = aa + a * (1 - aa); for (let j = 0; j < 3; j++) c[j] = (cc[j] * aa + c[j] * a * (1 - aa)) / Math.max(na, 1e-3); a = na; }; if (mask[k + 3]) ov([o[k], o[k + 1], o[k + 2]], mask[k + 3] / 255); if (met[k + 3]) ov([met[k], met[k + 1], met[k + 2]], met[k + 3] / 255); for (let j = 0; j < 3; j++) o[k + j] = Math.round(c[j]); o[k + 3] = Math.round(a * 255); } else o[k + 3] = 0; }
    for (const [f, b] of [['_orig.png', o], ['_mask.png', mask], ['_gloss.png', gloss], ['_fixed.png', fixed], ['_metal_orig.png', met]]) await sv(id + f, b);
    rep[id] = { ...rep[id], recolor: '4배 SDF 눈꽃(선 2px · 은빛 ' + n + '칸 · 반짝이 ' + sp + ', 막대 둥근 끝)(12/24 2판)' }; console.log(id, '보석', C.map((v) => v.toFixed(1)).join(','), '은빛', n, '반짝이', sp); }
  fs.writeFileSync(RP, JSON.stringify(rep, null, 1)); })();
