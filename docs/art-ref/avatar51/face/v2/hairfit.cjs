// 새 머리 H1~H6(gpt/hf, 앞 = 왼쪽 그림 · 뒤 = 오른쪽 그림) → 01-a 틀 머리 층
//   hair_front_<id>  : 앞 그림 전부(앞머리 · 옆 가닥 · 늘어진 머리). 옷 위에 그려짐
//   hair_back_<id>   : 양쪽 머리 바깥 끝 사이(가닥 사이 틈 포함)에 보이는 뒷머리 안쪽 면(어두운 머리색) — 몸 · 목 뒤에 그려져 목 옆 · 어깨 위 틈만 보임.
//                      아래 끝은 가로 직선이 아니라 가닥 쪽이 긴 아치 + 6px 선(4배 표본)
//   hair_shade_<id>  : 이마 그늘(앞머리 알파를 3px 내려 흐림, 기본 얼굴 피부 안만) — 모양은 hf0 값, 색은 반투명 어두운 자두색(SHADE_D)
//   back_hair_<id>   : 뒤 그림, 앞과 같은 배율 · 같은 정수리 높이 · 가운데 512
//   hair_behind 는 만들지 않음(이 머리들은 귀를 다 덮음)
// 맞추기: 눈 줄(src r → 틀 345)에서 얼굴 구멍 폭이 240 이 되게 가로 배율, 세로 배율은 그 이하(정수리가 틀 위 20 밑으로) · 가로/세로 1.08 배까지만
// 색: 01-a 머리색(hf0.hairRef)으로 채널 곱 · 선: 밝기가 바탕 밝기의 45% 밑 = 선(3팀 규칙), 바깥 선을 6px 로 깎음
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
};
const LIFTS = JSON.parse(process.env.LIFTS || '{}');
// 이마 그늘 = 반투명 어두운 색(12/24 관리자: 어두운 피부에서 밝은 그늘색이 뜨지 않게). 밝은 피부에서 밝기 줄어드는 양은 hf0 그늘(196,96,92)과 같게 알파 배율
const SHADE_D = [58, 14, 26], SHADE_K = (177 - 128) / (177 - 0.299 * 58 - 0.587 * 14 - 0.114 * 26);
const LIFT0 = 12; // 12/24 paperdoll51 FACE_UP.eye = 12 (눈 12px 위) → 머리도 12px 위로
const EYE_Y = 345, HOLE = 240, CROWN_MIN = 20, KMAX = 0.72, STRETCH = 1.08, LWT = +(process.env.LWT || 6.2);
const lum = (d, j) => 0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2];
const save = (n, b) => sharp(b, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D2, n + '_orig.png'));
function segsOf(d, w, h) { const col = []; for (let x = 0; x < w; x++) { let c = 0; for (let y = 0; y < h; y += 2) if (d[(y * w + x) * 4 + 3] > 40) c++; col.push(c); } const s = []; let st = -1; for (let x = 0; x <= w; x++) { const o = x < w && col[x] > 0; if (o && st < 0) st = x; if (!o && st >= 0) { if (x - st > 20) s.push([st, x - 1]); st = -1; } } return s; }
function topOf(d, w, x0, x1, h) { for (let y = 0; y < h; y++) for (let x = x0; x <= x1; x++) if (d[(y * w + x) * 4 + 3] > 128) return y; return 0; }
// 바깥 선 6px 로 깎기(wear/A/fitA.cjs 와 같은 방법, 선 기준만 밝기 비율)
function thinOuter(b, Lline) { const a = (k) => b[k * 4 + 3], isLine = (k) => a(k) > 0 && (lum(b, k * 4) < Lline || a(k) < 250), isFill = (k) => a(k) >= 250 && lum(b, k * 4) >= Lline; /* 가장자리 반투명 점(밝게 섞임)은 선으로 */
  const seen = new Uint8Array(N), st = []; for (let k = W; k < N - W; k++) if (isLine(k) && (a(k - 1) === 0 || a(k + 1) === 0 || a(k - W) === 0 || a(k + W) === 0 || a(k) < 128)) { seen[k] = 1; st.push(k); }
  while (st.length) { const k = st.pop(); for (const q of [k - 1, k + 1, k - W, k + W]) if (q >= 0 && q < N && !seen[q] && isLine(q)) { seen[q] = 1; st.push(q); } }
  // 투명까지 거리(체임퍼 3-4, /3) → 가는 가닥(능선 = 반경 4 안 최대 거리 < LWT×0.8) 은 안 깎음: 선만으로 된 가닥 끝이 잘려 떨어지지 않게
  const dt = new Float32Array(N); for (let k = 0; k < N; k++) dt[k] = a(k) >= 128 ? 1e6 : 0; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const k = y * W + x; if (!dt[k]) continue; dt[k] = Math.min(dt[k], dt[k - 1] + 3, dt[k - W] + 3, dt[k - W - 1] + 4, dt[k - W + 1] + 4); } for (let y = H - 2; y > 0; y--) for (let x = W - 2; x > 0; x--) { const k = y * W + x; if (!dt[k]) continue; dt[k] = Math.min(dt[k], dt[k + 1] + 3, dt[k + W] + 3, dt[k + W + 1] + 4, dt[k + W - 1] + 4); }
  const ridge = (k) => { const x = k % W, y = (k / W) | 0; let m = 0; for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; m = Math.max(m, dt[yy * W + xx] / 3); } return m; };
  const R = 12, fac = new Float32Array(N).fill(1); let cut = 0; for (let k = 0; k < N; k++) { if (!seen[k]) continue; const x = k % W, y = (k / W) | 0; let best = 1e9, bo = 1e9; for (let dy = -R; dy <= R; dy++) { const yy = y + dy; if (yy < 0 || yy >= H) continue; for (let dx = -R; dx <= R; dx++) { const xx = x + dx; if (xx < 0 || xx >= W) continue; const d2 = dx * dx + dy * dy, q = yy * W + xx; if (d2 < best && isFill(q)) best = d2; if (d2 < bo && a(q) < 128) bo = d2; } } if (best > R * R) continue; const d = Math.sqrt(best); if (Math.sqrt(bo) > d) continue; const f = Math.max(0, Math.min(1, LWT + 0.5 - d)); if (f < 1 && ridge(k) < LWT * 0.8) continue; if (f < 1) { fac[k] = f; cut++; } }
  const a0 = new Uint8Array(N); for (let k = 0; k < N; k++) a0[k] = b[k * 4 + 3]; for (let k = 0; k < N; k++) if (fac[k] < 1) b[k * 4 + 3] = Math.round(b[k * 4 + 3] * fac[k]);
  // 깎아서 떨어진 가닥 끝 되살리기: 작은 덩어리(알파 > 40, 5000px 미만) 둘레 10px 안의 깎인 점은 원래 알파로
  const lab = new Int32Array(N).fill(-1); let healed = 0; for (let k = 0; k < N; k++) { if (b[k * 4 + 3] <= 40 || lab[k] >= 0) continue; const st = [k], mem = []; lab[k] = k; while (st.length) { const q = st.pop(); mem.push(q); const x = q % W; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const r = q + dy * W + dx; if (r < 0 || r >= N || Math.abs((r % W) - x) > 1) continue; if (b[r * 4 + 3] > 40 && lab[r] < 0) { lab[r] = k; st.push(r); } } }
    if (mem.length >= 5000 || mem.length < 50) continue; /* 50px 밑 부스러기는 dropSmall 이 지움 */ for (const q of mem) { const x = q % W, y = (q / W) | 0; for (let dy = -10; dy <= 10; dy++) for (let dx = -10; dx <= 10; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const r = yy * W + xx; if (fac[r] < 1 && b[r * 4 + 3] < a0[r]) { b[r * 4 + 3] = a0[r]; healed++; } } } }
  return cut - healed; }
function dropSmall(b, min = 100) { /* 알파 > 40 덩어리(edgecheck 와 같은 기준) 중 작은 것 */ const lab = new Uint8Array(N); let n = 0; for (let k = 0; k < N; k++) { if (b[k * 4 + 3] <= 40 || lab[k]) continue; const st = [k], mem = []; lab[k] = 1; while (st.length) { const q = st.pop(); mem.push(q); const x = q % W, y = (q / W) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const r = yy * W + xx; if (b[r * 4 + 3] > 40 && !lab[r]) { lab[r] = 1; st.push(r); } } } if (mem.length < min) { for (const q of mem) b[q * 4 + 3] = 0; n++; } } return n; }
async function place(src, seg, kx, ky, tx, ty) { const [x0, x1] = seg; const w = x1 - x0 + 1, h = src.info.height; const crop = await sharp(src.file).extract({ left: x0, top: 0, width: w, height: h }).resize(Math.max(1, Math.round(w * kx)), Math.max(1, Math.round(h * ky)), { fit: 'fill', kernel: 'lanczos3' }).png().toBuffer();
  const m = await sharp(crop).metadata(); let L = Math.round(tx + x0 * kx), T = Math.round(ty); const ex = Math.max(0, -L), ey = Math.max(0, -T); const cw = Math.min(m.width - ex, W - L - ex), chh = Math.min(m.height - ey, H - T - ey);
  const part = await sharp(crop).extract({ left: ex, top: ey, width: cw, height: chh }).png().toBuffer();
  return sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: part, left: L + ex, top: T + ey }]).raw().toBuffer(); }
(async () => { const only = process.argv[2] ? process.argv[2].split(',') : Object.keys(HAIRS); const rep = {};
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
    const cutF = thinOuter(front, Lline), cutB = thinOuter(back, Lline); const dsF = dropSmall(front), dsB = dropSmall(back);
    const lineCol = (() => { const v = [[], [], []]; for (let j = 0; j < N; j += 2) if (front[j * 4 + 3] > 250 && lum(front, j * 4) < Lline) for (let k = 0; k < 3; k++) v[k].push(front[j * 4 + k]); return v.map((a) => a.sort((x, y) => x - y)[a.length >> 1]); })();
    const darkFill = (() => { const v = []; for (let j = 0; j < N; j += 2) if (front[j * 4 + 3] > 250 && lum(front, j * 4) >= Lline) v.push(j); v.sort((p, q) => lum(front, p * 4) - lum(front, q * 4)); const j = v[Math.floor(v.length * 0.12)]; return [front[j * 4], front[j * 4 + 1], front[j * 4 + 2]]; })();
    const inner = darkFill.map((c, k) => Math.round(c * 0.8 + lineCol[k] * 0.2));
    // 뒷머리 안쪽 면: 줄마다 가운데(512)에서 양쪽으로 가닥 안쪽 가장자리 L · R (둘 다 있을 때만), 가닥 밑으로 6px 겹침
    const Ls = {}, Rs = {}; let yEnd = -1; for (let y = 200; y < H; y++) { let l = -1, r = -1, l2 = -1, r2 = -1; for (let x = 511; x > 120; x--) if (front[(y * W + x) * 4 + 3] > 128) { l = x; break; } for (let x = 512; x < 904; x++) if (front[(y * W + x) * 4 + 3] > 128) { r = x; break; } if (l < 0 || r < 0) { if (y > 420) break; continue; } for (let x = 0; x < 512; x++) if (front[(y * W + x) * 4 + 3] > 128) { l2 = x; break; } for (let x = W - 1; x >= 512; x--) if (front[(y * W + x) * 4 + 3] > 128) { r2 = x; break; } Ls[y] = l2 + 4; Rs[y] = r2 - 4; yEnd = y; } /* 바깥 끝(가닥 사이 틈까지 메움) → 가닥 밑으로 4px 들어감 */
    const hback = Buffer.alloc(N * 4); let nBack = 0; const S = 4;
    if (yEnd > 420) { // 아래 끝 아치: 가운데가 D 만큼 짧고 가닥 쪽이 김. 끝 줄 = yEnd − 8
      const yb = yEnd - 8, D = Math.min(70, (yb - 420) * 0.5), mid = (Ls[yb] + Rs[yb]) / 2, half = Math.max(20, (Rs[yb] - Ls[yb]) / 2); const cutY = (x) => yb - D * (1 - Math.min(1, ((x - mid) / half) ** 2));
      for (let y = 200; y <= yb; y++) { if (Ls[y] === undefined) continue; for (let x = Ls[y]; x <= Rs[y]; x++) { let inA = 0, lnA = 0; for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) { const yf = y + (sy + 0.5) / S, xf = x + (sx + 0.5) / S, cy = cutY(xf); if (yf <= cy) { inA++; if (yf > cy - 6 && yf > 430) lnA++; } } if (!inA) continue; const j = (y * W + x) * 4, t = lnA / inA; for (let k = 0; k < 3; k++) hback[j + k] = Math.round(inner[k] * (1 - t) + lineCol[k] * t); hback[j + 3] = Math.round((255 * inA) / (S * S)); nBack++; } } }
    // 이마 그늘
    const shade = Buffer.alloc(N * 4); { const m = Buffer.alloc(N); for (let j = 0; j < N; j++) m[j] = front[j * 4 + 3]; const bo = await sharp(m, { raw: { width: W, height: H, channels: 1 } }).blur(V.shadeSigma).raw().toBuffer({ resolveWithObject: true }); const bl = (j) => bo.data[j * bo.info.channels] / 255;
      const sk = Buffer.alloc(N); for (let j = 0; j < N; j++) sk[j] = face[j * 4 + 3] > 200 && lum(face, j * 4) >= V.blushSkinL ? 255 : 0; const ske = Buffer.alloc(N); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const j = y * W + x; ske[j] = sk[j] && sk[j - 1] && sk[j + 1] && sk[j - W] && sk[j + W] ? 255 : 0; } const sks = await sharp(ske, { raw: { width: W, height: H, channels: 1 } }).blur(0.8).raw().toBuffer({ resolveWithObject: true });
      for (let y = 150; y < 380; y++) for (let x = 300; x < 724; x++) { const j = y * W + x; const a = V.shadeA * bl((y - V.shadeDrop) * W + x) * (1 - front[j * 4 + 3] / 255) * (sks.data[j * sks.info.channels] / 255); if (a < 0.01) continue; shade[j * 4] = SHADE_D[0]; shade[j * 4 + 1] = SHADE_D[1]; shade[j * 4 + 2] = SHADE_D[2]; shade[j * 4 + 3] = Math.round(255 * a * SHADE_K); } }
    await save('hair_front_' + P.id, front); dropSmall(hback, 1000); await save('hair_back_' + P.id, hback); await save('hair_shade_' + P.id, shade); await save('back_hair_' + P.id, back);
    rep[key] = { id: P.id, line_lum: +Lline.toFixed(1), kx: +kx.toFixed(3), ky: +ky.toFixed(3), hole_src: hw, hole_frame: Math.round(hw * kx), crown_frame: Math.round(crownF), bangs_eye_row: EYE_Y, line_cut: [cutF, cutB], small_removed: [dsF, dsB], back_inner_px: nBack, inner: inner, line: lineCol };
    console.log(key, JSON.stringify(rep[key])); }
  const rp = path.join(__dirname, 'hairfit-report.json'); const old = fs.existsSync(rp) ? JSON.parse(fs.readFileSync(rp, 'utf8')) : {}; fs.writeFileSync(rp, JSON.stringify({ ...old, ...rep }, null, 1)); })();
