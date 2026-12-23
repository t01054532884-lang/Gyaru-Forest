// 3차 눈 (touchface 다음에 실행): 기준 그림의 왼눈(상태 좋은 쪽)을 눈꺼풀·아이라인·속눈썹·흰자 테두리까지 통째로 따서 좌우에 씀
// - 살색으로 덮지 않음: 눈 칸 안에서 피부·머리색이 아닌 '잉크'는 전부 eyes_fixed (홍채 원 안도 건너뛰지 않음)
// - 홍채는 아이라인 안쪽 눈구멍(OPEN) 모양으로 잘림(eyes_clip). 홍채 원 가운데·크기를 기준 그림에 맞춤
// - 앞머리 위로 나온 속눈썹은 eyes_lash 로도 (앞머리 위에 그림) · 속눈썹 둘레 빈 틈은 머리카락으로 메움 · 흰 점 지움
const path = require('path'), fs = require('fs'), sharp = require('sharp'); const L = require('./seglib.cjs');
const T = path.resolve(__dirname, '../trace'), D = path.resolve(__dirname, '../doll2'), W = 1024, H = 1536, N = W * H, AX = 511;
const EYE = [[480, 540], [482, 515], [474, 490], [452, 472], [426, 462], [402, 458], [372, 452], [340, 440], [310, 452], [314, 490], [330, 520], [348, 546], [378, 566], [424, 566], [458, 556]];
const OPEN = [[361, 511], [368, 505], [380, 503], [396, 503], [414, 503], [432, 504], [448, 508], [462, 516], [473, 526], [462, 534], [446, 538], [428, 541], [408, 542], [390, 540], [377, 533], [367, 522]];
const IRIS = { L: [416, 512], r: 34 };
const ld = async (n) => (await sharp(path.join(D, n + '.png')).ensureAlpha().raw().toBuffer());
const save = (n, B) => sharp(B, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D, n + '.png'));
(async () => {
  const { data: d } = await sharp(path.join(T, 'head_sym.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const eyeM = L.polyMask(W, H, [EYE, L.mirP(EYE)]), open = L.polyMask(W, H, [OPEN, L.mirP(OPEN)]);
  const irisR = [2 * AX - IRIS.L[0], IRIS.L[1]];
  const inIris = (x, y) => Math.hypot(x - (x < AX ? IRIS.L[0] : irisR[0]), y - IRIS.L[1]) < IRIS.r;
  const front = await ld('hair-twin_front_mask');
  const EF = Buffer.alloc(N * 4), EL = Buffer.alloc(N * 4), EW = Buffer.alloc(N * 4), EC = Buffer.alloc(N * 4);
  const put = (B, i, r, g, b, a) => { const o = i * 4; B[o] = r; B[o + 1] = g; B[o + 2] = b; B[o + 3] = Math.round(Math.max(0, Math.min(1, a)) * 255); };
  let ink = 0;
  for (let i = 0; i < N; i++) {
    if (!eyeM[i]) continue; const x = i % W, y = i / W | 0, r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2]; const [h, s, v] = L.hsv(r, g, b);
    if (open[i]) { put(EC, i, 255, 255, 255, 1); const w = inIris(x, y) ? [250, 246, 250] : [Math.max(r, 236), Math.max(g, 226), Math.max(b, 234)]; put(EW, i, w[0], w[1], w[2], 1); continue; }
    const skinLike = (h >= 345 || h <= 35) && s > 0.1 && s < 0.62 && v > 150;
    const hairLike = h > 315 && h < 352 && s > 0.55 && v > 110;
    if (skinLike || hairLike) continue;
    const a = Math.max(0, Math.min(1, (170 - v) / 60)); if (a < 0.04) continue;
    const k = v < 90 ? 0.75 : 0.88; put(EF, i, Math.round(r * k), Math.round(g * k * 0.92), Math.round(b * k), a); ink++;
    if (front[i * 4 + 3] > 20) put(EL, i, Math.round(r * k), Math.round(g * k * 0.92), Math.round(b * k), a);
  }
  await Promise.all([save('eyes_fixed', EF), save('eyes_lash', EL), save('eyes_white', EW), save('eyes_clip', EC)]);
  // iris.json: 가운데·크기만 고침
  const IJ = path.join(D, 'iris.json'); const I = JSON.parse(fs.readFileSync(IJ, 'utf8')); I.L = IRIS.L; I.R = irisR; I.r = IRIS.r; fs.writeFileSync(IJ, JSON.stringify(I, null, 1));
  // 속눈썹 둘레 빈 틈(배경 테 벗기기에서 깎인 짙은 머리) → 앞머리로 메움
  const lays = await Promise.all(['hair-twin_back_mask', 'hair-twin_front_mask', 'head_mask', 'eyes_fixed', 'eyes_white', 'hair-twin_bow_fixed'].map(ld));
  const zone = L.dilate(W, H, eyeM, 6); let filled = 0;
  for (let it = 0; it < 14; it++) { const set = [];
    for (let i = W; i < N - W; i++) { if (!zone[i] || front[i * 4 + 3] >= 250) continue; let cov = 0; for (const B of lays) cov = Math.max(cov, B[i * 4 + 3]); cov = Math.max(cov, front[i * 4 + 3]); if (cov >= 250) continue;
      let sm = 0, c = 0; for (const j of [i - 1, i + 1, i - W, i + W]) if (front[j * 4 + 3] >= 250) { sm += front[j * 4]; c++; } if (c >= 1) set.push([i, sm / c]); }
    for (const [i, g] of set) { front[i * 4] = front[i * 4 + 1] = front[i * 4 + 2] = Math.round(g); front[i * 4 + 3] = 255; filled++; } }
  await save('hair-twin_front_mask', front);
  // 속눈썹 끝 흰 점: 눈 칸 둘레 앞머리 윤기에서 흰 픽셀 지움
  const hf = await ld('hair-twin_front_fixed'); let wr = 0; for (let i = 0; i < N; i++) if (zone[i] && hf[i * 4 + 3] && hf[i * 4] > 190 && hf[i * 4 + 1] > 190 && hf[i * 4 + 2] > 190) { hf[i * 4 + 3] = 0; wr++; }
  await save('hair-twin_front_fixed', hf);
  console.log('eyes3 ok', { ink, filled, whiteRemoved: wr });
})();
