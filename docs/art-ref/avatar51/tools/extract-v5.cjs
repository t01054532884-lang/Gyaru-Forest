// ⚠ 시안 5 기록용 — 실행하면 doll/ 을 시안 5로 덮어씀. 후보는 시안 4 (tools/extract.cjs)
// 기획 51 시안 2·3: 제작자 기획서 그림(docs/plan/ref-51/2-avatar-make.webp)에서 퍼피아이·버튼노즈·글로시립 부품을 따 와 게임 레이어로 나눔 (크레딧 0). 시안 3 = 눈 넓게·눈꺼풀 내림·눈꼬리 속눈썹 덩어리, 코 점 하나
// → docs/art-ref/avatar51/doll/ (SPEC.md 규격 1024×1536, public/doll 과 같은 이름)
// 눈: 원본 = 왼눈(화면 오른쪽 눈, 눈꼬리가 오른쪽). 오른쪽 그대로 → 화면 오른쪽 눈 (606,512), 좌우 뒤집어 → 화면 왼쪽 눈 (416,512)
//   선·속눈썹·쌍꺼풀 = 피부보다 어두운 정도로 알파를 뽑아 진한 자두색 한 색으로 (원본 피부색 테 안 남음) → _fixed
//   눈두덩·눈 밑 옅은 그늘 = 회색 → _skin / 눈 구멍(손으로 따라 그린 곡선) → _clip / 흰자 → _white
//   홍채는 지우고, 원본 홍채의 결·윗그늘·반짝임만 색을 뺀 흑백 음영으로 _fixed 에 얹음 (렌즈 색이 살게, 지름 바깥 안 나감)
const sharp = require('sharp'), path = require('path');
const SRC = path.resolve(__dirname, '../../../plan/ref-51/2-avatar-make.webp'), OUT = path.resolve(__dirname, '../doll'), W = 1024, H = 1536;
const lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const LN = [52, 16, 30];
// ── 눈 (원본 좌표) — 시안 3: 가로 SX · 세로 SY 로 넓히고(흰자 적게), 윗눈꺼풀을 홍채 위 1/3까지 내림, 위로 선 가는 속눈썹은 빼고 눈꼬리에 굵은 속눈썹 한 덩어리 ──
const E = { x: 505, y: 345, w: 160, h: 100, c: [582, 403.5], iris: [582, 403], ir: 35, skin: [242, 150, 124], SX: 1.18, SY: 1.1, LID: 4, CLUMP: true, DIP: 4, to: { R: [606, 512], L: [416, 512] } };
const LIDF = (x) => E.LID * cl(1 - Math.abs(x - 584) / 52) ** 0.7; // 윗눈꺼풀 내림 (가운데 많이, 앞·뒤 끝은 그대로)
const HOLE_TOP0 = [[529, 423], [532, 417], [539, 409], [547, 400], [557, 391], [569, 385], [584, 382], [599, 383], [611, 390], [621, 400], [629, 409], [635, 415]];
const HOLE_TOP = [[529, 423], [532, 417], [539, 409], [547, 400], [557, 391], [569, 385], [584, 382], [599, 383], [611, 390], [621, 400], [629, 409], [635, 415]].map(([x, y]) => [x, y + LIDF(x)]);
const HOLE_BOT0 = [[635, 415], [629, 420], [619, 424.5], [602, 426.5], [582, 427], [562, 426.5], [546, 425.5], [535, 424.5]];
const DIPF = (x) => E.DIP * cl(1 - Math.abs(x - 582) / 44) ** 0.8; // 시안 5: 아래 선 가운데를 내려 홍채 아래 둥근 선이 보이게
const HOLE_BOT = [[635, 415], [629, 420], [619, 425], [608, 428], [596, 429.5], [582, 430], [568, 429.5], [556, 428], [546, 426], [535, 424.5]].map(([x, y]) => [x, y + DIPF(x)]);
const topAt = (x) => { const P = HOLE_TOP; for (let i = 0; i < P.length - 1; i++) if (x >= P[i][0] && x <= P[i + 1][0]) return P[i][1] + (P[i + 1][1] - P[i][1]) * (x - P[i][0]) / (P[i + 1][0] - P[i][0]); return 423; };
// 아이라인 윗변 (이 위의 가는 속눈썹·쌍꺼풀은 빼고 다시 그림)
const LINER_TOP = [[522, 418], [532, 404], [545, 391], [560, 379], [575, 372], [595, 369], [615, 369], [630, 372], [646, 379], [660, 386]];
const linerTop = (x) => { for (let i = 0; i < LINER_TOP.length - 1; i++) { const [a, b] = [LINER_TOP[i], LINER_TOP[i + 1]]; if (x >= a[0] && x <= b[0]) return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return x < 522 ? 430 : 386; };
const spline = (P) => { let d = `M${P[0][0]} ${P[0][1]}`; for (let i = 0; i < P.length - 1; i++) { const p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2;
  d += ` C ${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6}, ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6}, ${p2[0]} ${p2[1]}`; } return d; };
// 오른눈 기준 눈 좌표(원본) → 게임 좌표
const mapR = ([x, y]) => [E.to.R[0] + (x - E.c[0]) * E.SX, E.to.R[1] + (y - E.c[1]) * E.SY];
async function eye() {
  const { x: X0, y: Y0, w: CW, h: CH } = E, Z = 4;
  const holePath = (spline(HOLE_TOP) + ' ' + spline([...HOLE_BOT, HOLE_TOP[0]]).replace(/^M[^C]*/, '')).replace(/(-?\d+\.?\d*) (-?\d+\.?\d*)/g, (m, a, b) => `${((+a - X0) * Z).toFixed(1)} ${((+b - Y0) * Z).toFixed(1)}`) + ' Z';
  const holePath0 = (spline(HOLE_TOP0) + ' ' + spline([...HOLE_BOT0, HOLE_TOP0[0]]).replace(/^M[^C]*/, '')).replace(/(-?\d+\.?\d*) (-?\d+\.?\d*)/g, (m, a, b) => `${((+a - X0) * Z).toFixed(1)} ${((+b - Y0) * Z).toFixed(1)}`) + ' Z';
  const hole0 = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${CW * Z}" height="${CH * Z}"><path d="${holePath0}" fill="#fff"/></svg>`)).resize(CW, CH).ensureAlpha().extractChannel(3).raw().toBuffer();
  const holeA = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${CW * Z}" height="${CH * Z}"><path d="${holePath}" fill="#fff"/></svg>`)).resize(CW, CH).ensureAlpha().extractChannel(3).raw().toBuffer();
  const src = await sharp(SRC).extract({ left: X0, top: Y0, width: CW, height: CH }).removeAlpha().raw().toBuffer();
  const N = CW * CH, fixed = Buffer.alloc(N * 4), irisOv = Buffer.alloc(N * 4), skin = Buffer.alloc(N * 4), white = Buffer.alloc(N * 4), clip = Buffer.alloc(N * 4);
  const LS = lum(...E.skin), LW = 232;
  const sum = new Float64Array(60), cnt = new Float64Array(60);
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const i = y * CW + x, rr = Math.hypot(x + X0 - E.iris[0], y + Y0 - E.iris[1]); if (holeA[i] > 200 && rr < E.ir && lum(src[i * 3], src[i * 3 + 1], src[i * 3 + 2]) < 175) { sum[rr | 0] += lum(src[i * 3], src[i * 3 + 1], src[i * 3 + 2]); cnt[rr | 0]++; } }
  const mean = (rr) => { let s = 0, c = 0; for (let k = Math.max(0, (rr | 0) - 2); k <= Math.min(59, (rr | 0) + 2); k++) { s += sum[k]; c += cnt[k]; } return c ? s / c : 100; };
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
    const i = y * CW + x, o = i * 4, r = src[i * 3], g = src[i * 3 + 1], b = src[i * 3 + 2], L = lum(r, g, b), sat = Math.max(r, g, b) - Math.min(r, g, b), h = holeA[i] / 255;
    const gx = x + X0, gy = y + Y0, frame = gx > 656 || gx < 516 || (gx > 640 && gy < 366) || gy > 440;
    const win = cl((1.0 - Math.hypot((gx - 588) / 84, (gy - 398) / 52)) / 0.14);
    if (h > 0) { clip[o] = clip[o + 1] = clip[o + 2] = 255; clip[o + 3] = holeA[i];
      const t = cl((gy - 386) / 36), wc = [196 + 59 * t, 182 + 70 * t, 194 + 60 * t].map((v) => cl(v, 0, 255)); white[o] = wc[0]; white[o + 1] = wc[1]; white[o + 2] = wc[2]; white[o + 3] = holeA[i]; }
    const rr = Math.hypot(gx - E.iris[0], gy - E.iris[1]);
    if (rr < E.ir + 0.5 && hole0[i] > 128) { // 홍채 음영 (따로 원형 그대로 옮김)
      const dev = L - mean(rr), edge = cl(E.ir + 0.5 - rr); let fa = 0, fc;
      if (L > 175 && sat < 90) { fc = [255, 255, 255]; fa = cl((L - 168) / 12); } else if (dev < 0) { fc = [0, 0, 0]; fa = 0; /* 검정 윗그늘은 코드 홍채 반짝임을 회색으로 만들어서 뺌 (관리자팀 12/23) */ } else { fc = [255, 255, 255]; fa = 0; }
      irisOv[o] = fc[0]; irisOv[o + 1] = fc[1]; irisOv[o + 2] = fc[2]; irisOv[o + 3] = Math.round(255 * fa * edge); }
    let fa = 0;
    if (h > 0.5 && rr >= E.ir + 0.5 && hole0[i] > 128 && gy < 419) fa = cl((0.86 - L / LW) / 0.5) * h; // 흰자 위 선·그늘
    if (!frame) {
      // 눈꺼풀을 내린 칸(원래 구멍이었던 홍채 윗부분)은 아이라인이 됨: 어두운 정도 그대로
      const rS = L / LS, a = cl((0.8 - rS) / 0.45) * win, k = 1 - h;
      // 아이라인 윗변 위 = 가는 속눈썹·쌍꺼풀 → 뺌 (눈꼬리 쪽 x>628 은 서서히 남김 — 덩어리 속눈썹과 이어지게)
      const above = cl((linerTop(gx) - gy + 0.5) / 1.5), innerCut = cl((582 - gx) / 10) * cl((topAt(gx) + 1.5 - gy) / 1.5), keep = (E.CLUMP ? 1 - above : 1) * (1 - innerCut); // 안쪽 아이라인 원본은 빼고 가는 선으로 다시 그림
      if (k > 0) { fa = fa * h + a * k * keep;
        if (a < 1 && rS < 0.985) { const gv = Math.round(255 * cl(rS, 0.86, 1)); skin[o] = skin[o + 1] = skin[o + 2] = gv; skin[o + 3] = Math.round(255 * cl((0.95 - rS) / 0.08) * (1 - a) * k * win * 0.8 * keep); } }
    } else fa *= h;
    fa = Math.max(fa, cl(hole0[i] / 255 - h) * cl((gy - 400) / -1 + 1)); // 내린 윗눈꺼풀 칸 = 아이라인으로 꽉 채움 (아래 칸 제외)
    if (h > 0 && hole0[i] < 128) fa *= 1 - h; // 넓힌 아래 칸 = 비움
    fixed[o] = LN[0]; fixed[o + 1] = LN[1]; fixed[o + 2] = LN[2]; fixed[o + 3] = Math.round(255 * cl(fa));
  }
  const raw = { raw: { width: CW, height: CH, channels: 4 } }, blank = () => sharp({ create: { width: W, height: H, channels: 4, background: '#0000' } });
  // 원본 칸 → 게임 1024×1536 (오른눈 그대로, 왼눈 좌우 뒤집기). sx·sy 배율, 원본 점 P 가 게임 점 D 로
  const place = async (buf, sx, sy, P, D) => { const SW = Math.round(CW * sx), SH = Math.round(CH * sy), R = await sharp(buf, raw).resize(SW, SH, { kernel: 'lanczos3' }).png().toBuffer(), Lb = await sharp(R).flop().png().toBuffer();
    const lr = Math.round(D[0] + (X0 - P[0]) * sx), top = Math.round(D[1] + (Y0 - P[1]) * sy), ll = 1022 - lr - SW;
    return blank().composite([{ input: R, left: lr, top }, { input: Lb, left: ll, top }]).png().toBuffer(); };
  const IRD = mapR(E.iris), N0 = 'face-eyes-normal';
  const clipP = await place(clip, E.SX, E.SY, E.c, E.to.R);
  const ovP = await sharp(await place(irisOv, E.SY, E.SY, E.iris, IRD)).composite([{ input: clipP, blend: 'dest-in' }]).png().toBuffer();
  // 눈꼬리 굵은 속눈썹 한 덩어리 (오른눈 좌표로 그리고 왼눈은 뒤집기) + 쌍꺼풀 선 다시
  const P = (x, y) => mapR([x, y]).map((v) => v.toFixed(1)).join(' ');
  const innerLine = (() => { const xs = []; for (let x = 527; x <= 590; x += 3) xs.push(x); const t = (x) => 1.4 + 6 * cl((x - 527) / 60) ** 1.4;
    return `<path d="M${xs.map((x) => P(x, topAt(x) + 0.6)).join(' L ')} L ${xs.slice().reverse().map((x) => P(x, topAt(x) - t(x))).join(' L ')} Z" fill="rgb(${LN})"/>`; })();
  const clump = innerLine + `<path d="M${P(606, 370)} C ${P(624, 367)}, ${P(640, 362)}, ${P(652, 352)} C ${P(650, 362)}, ${P(647, 367)}, ${P(643, 371)} C ${P(652, 369)}, ${P(659, 366)}, ${P(665, 362)} C ${P(661, 371)}, ${P(655, 377)}, ${P(648, 381)} C ${P(656, 381)}, ${P(662, 381)}, ${P(668, 380)} C ${P(658, 389)}, ${P(648, 393)}, ${P(638, 397)} L ${P(634, 410)} C ${P(628, 394)}, ${P(620, 380)}, ${P(606, 370)} Z" fill="rgb(${LN})"/>
    <path d="M${P(584, 370)} C ${P(596, 367)}, ${P(606, 363)}, ${P(618, 356)} C ${P(614, 363)}, ${P(606, 368)}, ${P(598, 371)} Z" fill="rgb(${LN})"/>
    <path d="M${HOLE_BOT.slice(1, -1).map(([x, y]) => P(x, y + 0.8)).join(' L ')}" stroke="rgb(${LN})" stroke-width="1.8" fill="none" stroke-linecap="round" opacity=".55"/>
    <path d="M${P(548, 372)} C ${P(570, 356)}, ${P(606, 350)}, ${P(636, 360)}" stroke="rgb(${LN})" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".7"/>`;
  const svgR = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${E.CLUMP ? clump : ''}</svg>`)).png().toBuffer(), svgL = await sharp(svgR).flop().png().toBuffer();
  const fixP = await sharp(await place(fixed, E.SX, E.SY, E.c, E.to.R)).composite([{ input: svgR }, { input: svgL, left: 0, top: 0 }, { input: ovP }]).png().toBuffer();
  await sharp(fixP).toFile(path.join(OUT, N0 + '_fixed.png'));
  await sharp(clipP).toFile(path.join(OUT, N0 + '_clip.png'));
  await sharp(await place(white, E.SX, E.SY, E.c, E.to.R)).toFile(path.join(OUT, N0 + '_white.png'));
  await sharp(await place(await sharp(skin, raw).blur(2.2).raw().toBuffer(), E.SX, E.SY, E.c, E.to.R)).toFile(path.join(OUT, N0 + '_skin.png'));
  await blank().png().toFile(path.join(OUT, N0 + '_mask.png'));
  const IR = { R: IRD, d: 2 * E.ir * E.SY }; IR.L = [1022 - IR.R[0], IR.R[1]];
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
// ── 코 (시안 3): 점 하나(작은 빛) + 옅은 그늘만. 선·콧구멍·콧대 줄 없음. 기획서 버튼노즈의 코끝 점·그늘 자리 ──
async function nose() {
  const T = [511, 573], svg = (b) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><filter id="b" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="2.4"/></filter></defs>${b}</svg>`)).png();
  await svg(`<g filter="url(#b)"><ellipse cx="${T[0]}" cy="${T[1] + 1}" rx="7.5" ry="3.2" fill="#a8a8a8" opacity=".45"/><ellipse cx="${T[0] - 1}" cy="${T[1] - 6}" rx="2.6" ry="6" fill="#c4c4c4" opacity=".25"/></g>`).toFile(path.join(OUT, 'face-nose-button_skin.png'));
  await svg(`<ellipse cx="${T[0] + 0.5}" cy="${T[1] - 5}" rx="2.2" ry="2" fill="#fff" opacity=".9"/>`).toFile(path.join(OUT, 'face-nose-button_fixed.png'));
  await sharp({ create: { width: W, height: H, channels: 4, background: '#0000' } }).png().toFile(path.join(OUT, 'face-nose-button_mask.png'));
  return { tip: T };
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
