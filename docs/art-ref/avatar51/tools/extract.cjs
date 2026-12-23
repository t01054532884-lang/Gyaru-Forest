// 기획 51 시안 2: 제작자 기획서 그림(docs/plan/ref-51/2-avatar-make.webp)에서 퍼피아이·버튼노즈·글로시립 부품을 따 와 게임 레이어로 나눔 (크레딧 0)
// → docs/art-ref/avatar51/doll/ (SPEC.md 규격 1024×1536, public/doll 과 같은 이름)
// 눈: 원본 = 왼눈(화면 오른쪽 눈, 눈꼬리가 오른쪽). 오른쪽 그대로 → 화면 오른쪽 눈 (606,512), 좌우 뒤집어 → 화면 왼쪽 눈 (416,512)
//   선·속눈썹·쌍꺼풀 = 피부보다 어두운 정도로 알파를 뽑아 진한 자두색 한 색으로 (원본 피부색 테 안 남음) → _fixed
//   눈두덩·눈 밑 옅은 그늘 = 회색 → _skin / 눈 구멍(손으로 따라 그린 곡선) → _clip / 흰자 → _white
//   홍채는 지우고, 원본 홍채의 결·윗그늘·반짝임만 색을 뺀 흑백 음영으로 _fixed 에 얹음 (렌즈 색이 살게, 지름 바깥 안 나감)
const sharp = require('sharp'), path = require('path');
const SRC = path.resolve(__dirname, '../../../plan/ref-51/2-avatar-make.webp'), OUT = path.resolve(__dirname, '../doll'), W = 1024, H = 1536;
const lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const LN = [52, 16, 30];
// ── 눈 (원본 좌표) ──
const E = { x: 505, y: 345, w: 160, h: 100, c: [582, 403.5], iris: [582, 403], ir: 35, skin: [242, 150, 124], S: 1.1, to: { R: [606, 512], L: [416, 512] } };
const HOLE_TOP = [[529, 423], [532, 417], [539, 409], [547, 400], [557, 391], [569, 385], [584, 382], [599, 383], [611, 390], [621, 400], [629, 409], [635, 415]];
const HOLE_BOT = [[635, 415], [629, 420], [619, 424.5], [602, 426.5], [582, 427], [562, 426.5], [546, 425.5], [535, 424.5]];
const spline = (P) => { let d = `M${P[0][0]} ${P[0][1]}`; for (let i = 0; i < P.length - 1; i++) { const p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2;
  d += ` C ${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6}, ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6}, ${p2[0]} ${p2[1]}`; } return d; };
async function eye() {
  const { x: X0, y: Y0, w: CW, h: CH } = E, Z = 4;
  const holePath = (spline(HOLE_TOP) + ' ' + spline([...HOLE_BOT, HOLE_TOP[0]]).replace(/^M[^C]*/, '')).replace(/(-?\d+\.?\d*) (-?\d+\.?\d*)/g, (m, a, b) => `${((+a - X0) * Z).toFixed(1)} ${((+b - Y0) * Z).toFixed(1)}`) + ' Z';
  const holeA = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${CW * Z}" height="${CH * Z}"><path d="${holePath}" fill="#fff"/></svg>`)).resize(CW, CH).ensureAlpha().extractChannel(3).raw().toBuffer();
  const src = await sharp(SRC).extract({ left: X0, top: Y0, width: CW, height: CH }).removeAlpha().raw().toBuffer();
  const N = CW * CH, fixed = Buffer.alloc(N * 4), skin = Buffer.alloc(N * 4), white = Buffer.alloc(N * 4), clip = Buffer.alloc(N * 4);
  const LS = lum(...E.skin), LW = 232;
  // 홍채 반지름별 평균 밝기 (동공·테두리 같은 둥근 무늬는 코드 홍채에 맡기고, 위아래 그늘·반짝임만 남기려고)
  const sum = new Float64Array(60), cnt = new Float64Array(60);
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const i = y * CW + x, rr = Math.hypot(x + X0 - E.iris[0], y + Y0 - E.iris[1]); if (holeA[i] > 200 && rr < E.ir) { sum[rr | 0] += lum(src[i * 3], src[i * 3 + 1], src[i * 3 + 2]); cnt[rr | 0]++; } }
  const mean = (rr) => { let s = 0, c = 0; for (let k = Math.max(0, (rr | 0) - 2); k <= Math.min(59, (rr | 0) + 2); k++) { s += sum[k]; c += cnt[k]; } return c ? s / c : 100; };
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
    const i = y * CW + x, o = i * 4, r = src[i * 3], g = src[i * 3 + 1], b = src[i * 3 + 2], L = lum(r, g, b), sat = Math.max(r, g, b) - Math.min(r, g, b), h = holeA[i] / 255;
    const gx = x + X0, gy = y + Y0, frame = gx > 656 || gx < 516 || (gx > 640 && gy < 366) || gy > 440;
    const win = cl((1.0 - Math.hypot((gx - 588) / 84, (gy - 398) / 52)) / 0.14); // 눈 둘레 타원 창 (타일 테·피부 얼룩이 네모로 안 남게)
    if (h > 0) { clip[o] = clip[o + 1] = clip[o + 2] = 255; clip[o + 3] = holeA[i];
      const t = cl((gy - 381) / 40), wc = [cl(196 + 59 * t, 0, 255), cl(182 + 70 * t, 0, 255), cl(194 + 60 * t, 0, 255)]; white[o] = wc[0]; white[o + 1] = wc[1]; white[o + 2] = wc[2]; white[o + 3] = holeA[i]; }
    let fa = 0, fc = LN;
    const rr = Math.hypot(gx - E.iris[0], gy - E.iris[1]);
    if (h > 0.5 && rr < E.ir + 0.5) { // 홍채 안: 흑백 음영
      const dev = L - mean(rr), edge = cl(E.ir + 0.5 - rr);
      if (L > 190 && sat < 70) { fc = [255, 255, 255]; fa = cl((L - 185) / 50) * 0.8; }
      else if (dev < 0) { fc = [20, 6, 12]; fa = cl(-dev / 90, 0, 0.5); }
      else { fc = [255, 240, 245]; fa = cl(dev / 160, 0, 0.18); }
      fa *= edge * h;
    } else if (h > 0.5) { // 흰자 위 선·그늘 (흰자 기준)
      fa = cl((0.86 - L / LW) / 0.5) * h;
    }
    if (!frame) { // 피부 위: 선은 fixed, 옅은 그늘은 skin
      const rS = L / LS, a = cl((0.8 - rS) / 0.45) * win, k = 1 - h;
      if (k > 0) { fa = fa * h + a * k; fc = h > 0.5 ? fc : LN;
        if (a < 1 && rS < 0.985) { const gv = Math.round(255 * cl(rS, 0.86, 1)); skin[o] = skin[o + 1] = skin[o + 2] = gv; skin[o + 3] = Math.round(255 * cl((0.95 - rS) / 0.08) * (1 - a) * k * win * 0.8); } }
    } else fa *= h;
    fixed[o] = fc[0]; fixed[o + 1] = fc[1]; fixed[o + 2] = fc[2]; fixed[o + 3] = Math.round(255 * cl(fa));
  }
  const raw = { raw: { width: CW, height: CH, channels: 4 } };
  const place = async (buf) => { const SW = Math.round(CW * E.S), SH = Math.round(CH * E.S), R = await sharp(buf, raw).resize(SW, SH, { kernel: 'lanczos3' }).png().toBuffer(), Lb = await sharp(R).flop().png().toBuffer();
    const lr = Math.round(E.to.R[0] + (X0 - E.c[0]) * E.S), top = Math.round(E.to.R[1] + (Y0 - E.c[1]) * E.S), ll = Math.round(E.to.L[0] - (X0 + CW - E.c[0]) * E.S);
    return sharp({ create: { width: W, height: H, channels: 4, background: '#0000' } }).composite([{ input: R, left: lr, top }, { input: Lb, left: ll, top }]).png(); };
  const N0 = 'face-eyes-normal';
  const skinB = await sharp(skin, raw).blur(2.2).raw().toBuffer(); // 눈두덩 그늘은 번지게 (얼룩 없이)
  for (const [n, b] of [['fixed', fixed], ['skin', skinB], ['white', white], ['clip', clip]]) await (await place(b)).toFile(path.join(OUT, `${N0}_${n}.png`));
  await sharp({ create: { width: W, height: H, channels: 4, background: '#0000' } }).png().toFile(path.join(OUT, N0 + '_mask.png'));
  const IR = { R: [E.to.R[0] + (E.iris[0] - E.c[0]) * E.S, E.to.R[1] + (E.iris[1] - E.c[1]) * E.S], d: 2 * E.ir * E.S }; IR.L = [2 * 511 - IR.R[0], IR.R[1]];
  return IR;
}

// ── 입술 (글로시립): 회색 명암 → _mask (립 색이 입혀짐), 입선·이·반짝임 → _fixed (반짝임은 원본만큼) ──
const LIPS = { x: 552, y: 780, w: 156, h: 104, S: 0.45, to: [511, 607] };
async function lips() {
  const { x: X0, y: Y0, w: CW, h: CH } = LIPS, src = await sharp(SRC).extract({ left: X0, top: Y0, width: CW, height: CH }).removeAlpha().raw().toBuffer(), N = CW * CH;
  const mask = Buffer.alloc(N * 4), fixed = Buffer.alloc(N * 4); let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, Ls = 0, Lc = 0;
  const lipT = (r, g, b) => cl((b - g + 12) / 26);
  for (let i = 0; i < N; i++) { const r = src[i * 3], g = src[i * 3 + 1], b = src[i * 3 + 2], L = lum(r, g, b); if (lipT(r, g, b) > 0.8 && L < 200) { Ls += L; Lc++; } }
  const Lref = Ls / Lc;
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const i = y * CW + x, o = i * 4, r = src[i * 3], g = src[i * 3 + 1], b = src[i * 3 + 2], L = lum(r, g, b), sat = Math.max(r, g, b) - Math.min(r, g, b);
    const gx = x + X0, gy = y + Y0; const win = cl((1 - Math.hypot((gx - 628) / 70, (gy - 834) / 42)) / 0.12); if (win <= 0) continue; // 타일 테·하트 빼는 타원 창
    const dark = cl((70 - L) / 40), hi = cl((L - 205) / 35) * cl((90 - sat) / 40) * (gy > 809 ? 1 : 0), lp = Math.max(lipT(r, g, b), dark, hi * 0.9) * win;
    if (lp < 0.02) continue;
    const gv = Math.round(cl(225 * Math.min(L, Lref * 1.18) / Lref, 120, 255)); mask[o] = mask[o + 1] = mask[o + 2] = gv; mask[o + 3] = Math.round(255 * lp);
    if (lp > 0.5) { x0 = Math.min(x0, gx); x1 = Math.max(x1, gx); y0 = Math.min(y0, gy); y1 = Math.max(y1, gy); }
    if (dark > 0) { fixed[o] = LN[0]; fixed[o + 1] = LN[1]; fixed[o + 2] = LN[2]; fixed[o + 3] = Math.round(255 * dark); }
    else if (hi > 0) { fixed[o] = fixed[o + 1] = fixed[o + 2] = 255; fixed[o + 3] = Math.round(255 * hi * 0.85); } }
  const c = [(x0 + x1) / 2, (y0 + y1) / 2], raw = { raw: { width: CW, height: CH, channels: 4 } }, SW = Math.round(CW * LIPS.S), SH = Math.round(CH * LIPS.S);
  const left = Math.round(LIPS.to[0] + (X0 - c[0]) * LIPS.S), top = Math.round(LIPS.to[1] + (Y0 - c[1]) * LIPS.S);
  for (const [n, b] of [['mask', mask], ['fixed', fixed]]) { const R = await sharp(b, raw).resize(SW, SH, { kernel: 'lanczos3' }).png().toBuffer();
    await sharp({ create: { width: W, height: H, channels: 4, background: '#0000' } }).composite([{ input: R, left, top }]).png().toFile(path.join(OUT, 'face-lips-full_' + n + '.png')); }
  await sharp({ create: { width: W, height: H, channels: 4, background: '#0000' } }).png().toFile(path.join(OUT, 'face-lips-full_skin.png'));
  return { src: [x0, y0, x1, y1], size: [(x1 - x0) * LIPS.S, (y1 - y0) * LIPS.S] };
}
// ── 코 (버튼노즈): 원본 피부보다 어두운 곳 = 회색 그늘 → _skin (콧구멍도 그늘로, 선 없음), 밝은 곳 = 작은 빛 → _fixed ──
const NOSE = { x: 640, y: 580, w: 104, h: 62, S: 0.5, tip: [691, 633], to: [511, 573] };
async function nose() {
  const { x: X0, y: Y0, w: CW, h: CH } = NOSE, src = await sharp(SRC).extract({ left: X0, top: Y0, width: CW, height: CH }).removeAlpha().raw().toBuffer(), N = CW * CH;
  let bs = 0, bc = 0; for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) if (x < 8 || x > CW - 9) { const i = y * CW + x; bs += lum(src[i * 3], src[i * 3 + 1], src[i * 3 + 2]); bc++; }
  const Lb = bs / bc, skin = Buffer.alloc(N * 4), fixed = Buffer.alloc(N * 4);
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const i = y * CW + x, o = i * 4, r = src[i * 3], g = src[i * 3 + 1], b = src[i * 3 + 2], L = lum(r, g, b), sat = Math.max(r, g, b) - Math.min(r, g, b);
    const win = cl((1 - Math.hypot((x + X0 - NOSE.tip[0]) / 44, (y + Y0 - NOSE.tip[1] + 12) / 26)) / 0.45), rr = L / Lb;
    if (rr < 0.92) { const gv = Math.round(255 * cl(rr * 1.05, 0.6, 1)); skin[o] = skin[o + 1] = skin[o + 2] = gv; skin[o + 3] = Math.round(255 * cl((0.92 - rr) / 0.12) * win); }
    const hi = cl((L - Lb - 18) / 40) * cl((110 - sat) / 50) * win; if (hi > 0) { fixed[o] = fixed[o + 1] = fixed[o + 2] = 255; fixed[o + 3] = Math.round(255 * hi * 0.8); } }
  const raw = { raw: { width: CW, height: CH, channels: 4 } }, SW = Math.round(CW * NOSE.S), SH = Math.round(CH * NOSE.S);
  const left = Math.round(NOSE.to[0] + (X0 - NOSE.tip[0]) * NOSE.S), top = Math.round(NOSE.to[1] + (Y0 - NOSE.tip[1]) * NOSE.S);
  for (const [n, b] of [['skin', await sharp(skin, raw).blur(1.0).raw().toBuffer()], ['fixed', fixed]]) { const R = await sharp(b, raw).resize(SW, SH, { kernel: 'lanczos3' }).png().toBuffer();
    await sharp({ create: { width: W, height: H, channels: 4, background: '#0000' } }).composite([{ input: R, left, top }]).png().toFile(path.join(OUT, 'face-nose-button_' + n + '.png')); }
  await sharp({ create: { width: W, height: H, channels: 4, background: '#0000' } }).png().toFile(path.join(OUT, 'face-nose-button_mask.png'));
  return { Lb };
}
module.exports = { eye, lips, nose, E };
if (require.main === module) (async () => {
  const what = process.argv[2] || 'all', IR = {};
  if (what === 'all' || what === 'eye') Object.assign(IR, await eye());
  if (what === 'all' || what === 'lips') console.log('lips', await lips());
  if (what === 'all' || what === 'nose') console.log('nose', await nose());
  if (IR.d) { const FS = 0.877193, m = IR.d / 58, rd = (v) => +v.toFixed(2), a = (IR.L[0] - 412 - 5 * m) / FS, b = (IR.R[0] - 612 + 5 * m) / FS;
    const iris = { dx: rd((a + b) / 2), mx: rd((a - b) / 2), dy: rd((IR.L[1] - 510 + 3 * m) / FS), k: rd(0.84 * m), clean: true };
    require('fs').writeFileSync(path.join(OUT, 'iris-normal.json'), JSON.stringify(iris));
    await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${['L', 'R'].map((s) => `<circle cx="${IR[s][0]}" cy="${IR[s][1]}" r="${IR.d / 2}" fill="none" stroke="#00c8ff" stroke-width="2"/><circle cx="${IR[s][0]}" cy="${IR[s][1]}" r="2.5" fill="#00c8ff"/>`).join('')}</svg>`)).png().toFile(path.join(OUT, 'iris-target.png'));
    console.log('iris circle', IR, iris); }
  console.log('ok');
})();
