// 머리 원본(head_sym) → 게임 레이어 (옛 좌표, ../doll2/)
// 머리카락: mask = 밝기/기준밝기(회색, 머리색 곱하기) · fixed = 진한 선(또렷하게) + 흰 윤기
// 얼굴: head_mask(피부 회색) · head_fixed(선) / 눈: eyes_white·eyes_clip·eyes_fixed·eyes_lash + iris.json / 입술: lips_mask·lips_fixed
// 리본·귀걸이: 원래 색 그대로 fixed
const path = require('path'), fs = require('fs'); const L = require('./seglib.cjs'); const sharp = require('sharp');
const T = path.resolve(__dirname, '../trace'), OUT = path.resolve(__dirname, '../doll2'); fs.mkdirSync(OUT, { recursive: true });
const AX = 511;
const KEEP = [[511, 170], [462, 174], [450, 150], [425, 112], [392, 80], [362, 82], [346, 112], [330, 150], [290, 150], [240, 160], [190, 182], [158, 205], [130, 225], [104, 285], [90, 350], [84, 430], [76, 540], [66, 660], [78, 740], [104, 810], [122, 870], [150, 925], [200, 948], [262, 938], [292, 900], [294, 830], [286, 770], [298, 720], [318, 690], [380, 656], [440, 646], [511, 652]];
const FRONT = [[511, 150], [440, 165], [380, 190], [330, 230], [302, 300], [294, 400], [298, 470], [330, 500], [511, 500]];
const BOW = [[456, 176], [452, 140], [425, 100], [392, 70], [355, 74], [336, 112], [326, 160], [280, 160], [222, 178], [196, 220], [196, 280], [196, 340], [210, 390], [252, 396], [300, 380], [338, 330], [372, 282], [410, 250], [450, 230], [462, 200]];
const EYE = [[478, 536], [474, 515], [458, 496], [432, 482], [402, 470], [372, 456], [340, 446], [314, 458], [318, 490], [334, 518], [350, 542], [378, 562], [422, 562], [456, 552]]; // 왼눈 + 속눈썹·날개
const LIPS = [[478, 588], [490, 580], [511, 578], [532, 580], [544, 588], [546, 606], [534, 624], [511, 630], [488, 624], [476, 606]];
const EAR_RING = [[300, 555], [352, 552], [358, 600], [352, 650], [300, 652], [292, 600]];
const IRIS = { L: [418, 519], r: 35 };
async function run() {
  const src = await sharp(path.join(T, 'head_sym.png')).sharpen({ sigma: 1.1, m1: 0.6, m2: 2.2 }).raw().toBuffer({ resolveWithObject: true });
  const d = src.data, W = src.info.width, H = src.info.height, N = W * H;
  const full = (P) => L.polyMask(W, H, [L.symP(P)]), pair = (P) => L.polyMask(W, H, [P, L.mirP(P)]);
  const keep = full(KEEP), G = L.grad(W, H, d);
  const seeds = []; for (let i = 0; i < N; i++) if (!keep[i] || d[i * 4 + 3] < 128) seeds.push(i);
  const bg = L.flood(W, H, seeds, (i) => !keep[i] || d[i * 4 + 3] < 128 || G[i] < 11);
  const sil0 = new Uint8Array(N); for (let i = 0; i < N; i++) sil0[i] = bg[i] ? 0 : 1;
  const sil = L.fillHoles(W, H, L.largest(W, H, sil0));
  const HSV = new Float32Array(N * 3), Y = new Float32Array(N);
  for (let i = 0; i < N; i++) { const [h, s, v] = L.hsv(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); HSV[i * 3] = h; HSV[i * 3 + 1] = s; HSV[i * 3 + 2] = v; Y[i] = 0.3 * d[i * 4] + 0.55 * d[i * 4 + 1] + 0.15 * d[i * 4 + 2]; }
  const skin = new Uint8Array(N); for (let i = 0; i < N; i++) if (sil[i]) { const h = HSV[i * 3], s = HSV[i * 3 + 1], v = HSV[i * 3 + 2]; if ((h >= 350 || h <= 32) && s > 0.18 && s < 0.62 && v > 150) skin[i] = 1; }
  const eyeM = pair(EYE), lipM = L.polyMask(W, H, [LIPS]), ringM = pair(EAR_RING), bowM = pair(BOW), frontM = full(FRONT);
  let face = L.largest(W, H, L.erode(W, H, skin, 1), 580 * W + 440); face = L.dilate(W, H, face, 2);
  for (let i = 0; i < N; i++) if (lipM[i] || (eyeM[i] && (i / W | 0) > 486)) face[i] = 1; // 입술·눈 구멍은 얼굴에 (피부를 그 밑에 채움)
  face = L.fillHoles(W, H, face); for (let i = 0; i < N; i++) if (!sil[i]) face[i] = 0;
  // 리본: 어둡고 채도 낮은 덩어리 (리본 칸 안)
  const bow = new Uint8Array(N); for (let i = 0; i < N; i++) if (bowM[i] && sil[i] && HSV[i * 3 + 2] < 175 && HSV[i * 3 + 1] < 0.62) bow[i] = 1;
  let bowC = L.fillHoles(W, H, L.erode(W, H, L.dilate(W, H, bow, 2), 2)); bowC = L.dilate(W, H, L.erode(W, H, bowC, 3), 3);
  // 귀걸이: 금색 + 둘레 선
  const gold = new Uint8Array(N); for (let i = 0; i < N; i++) if (ringM[i] && sil[i]) { const h = HSV[i * 3], s = HSV[i * 3 + 1], v = HSV[i * 3 + 2]; if (h > 12 && h < 60 && s > 0.18 && v > 110) gold[i] = 1; }
  const goldC = L.dilate(W, H, gold, 3); for (let i = 0; i < N; i++) if (!ringM[i] || face[i] && !gold[i]) goldC[i] = 0;
  const hair = new Uint8Array(N); for (let i = 0; i < N; i++) hair[i] = sil[i] && !face[i] && !bowC[i] && !goldC[i] ? 1 : 0;
  // 눈 위쪽 속눈썹이 앞머리 위로 나온 곳(어두운 획) → eyes_lash 로 (머리카락에서 뺌)
  const dark = (i) => HSV[i * 3 + 2] < 112;
  const lash = new Uint8Array(N); for (let i = 0; i < N; i++) if (eyeM[i] && hair[i] && dark(i) && (i / W | 0) > 450) lash[i] = 1;
  const lashC = L.dilate(W, H, lash, 1); for (let i = 0; i < N; i++) if (!eyeM[i]) lashC[i] = 0;
  const pct = (sel, arr, q) => { const v = []; for (let i = 0; i < N; i += 3) if (sel[i]) v.push(arr[i]); v.sort((a, b) => a - b); return v[Math.floor(v.length * q)] || 200; };
  const V = new Float32Array(N); for (let i = 0; i < N; i++) V[i] = HSV[i * 3 + 2];
  const Yh = pct(hair, V, 0.88), Ys = pct(face, V, 0.92);
  const Bf = () => Buffer.alloc(N * 4);
  const hairBack = Bf(), hairBackF = Bf(), hairFront = Bf(), hairFrontF = Bf(), headM = Bf(), headF = Bf(), bowF = Bf(), ringF = Bf();
  const lineA = (i) => Math.max(0, Math.min(1, (118 - HSV[i * 3 + 2]) / 26)); // 진한 선 — 좁은 폭으로 또렷하게
  const put = (B, i, r, g, b, a) => { const o = i * 4; B[o] = r; B[o + 1] = g; B[o + 2] = b; B[o + 3] = Math.round(Math.max(0, Math.min(1, a)) * 255); };
  for (let i = 0; i < N; i++) {
    const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], s = HSV[i * 3 + 1];
    if (hair[i] && !lashC[i]) {
      const front = frontM[i], M = front ? hairFront : hairBack, F = front ? hairFrontF : hairBackF;
      const gray = Math.min(255, 255 * V[i] / Yh); put(M, i, gray, gray, gray, 1);
      const la = lineA(i); if (la > 0) put(F, i, Math.round(r * 0.7), Math.round(g * 0.5), Math.round(b * 0.6), la);
      const hi = Math.max(0, Math.min(1, (V[i] - Yh * 1.0) / (255 - Yh + 1))) * Math.max(0, Math.min(1, (0.55 - s) / 0.3)); if (hi > 0.05 && la === 0) put(F, i, 255, 255, 255, hi);
    }
    if (face[i]) {
      const gray = Math.min(255, 255 * V[i] / Ys); put(headM, i, gray, gray, gray, 1);
      const la = lineA(i); if (la > 0 && !eyeM[i] && !lipM[i]) put(headF, i, Math.round(r * 0.7), Math.round(g * 0.5), Math.round(b * 0.6), la);
    }
    if (bowC[i]) put(bowF, i, r, g, b, 1);
    if (goldC[i]) put(ringF, i, r, g, b, 1);
  }
  // 얼굴: 눈·입술 자리는 둘레 피부로 메움 (확산)
  const hole = new Uint8Array(N); for (let i = 0; i < N; i++) if (face[i] && (eyeM[i] || lipM[i])) hole[i] = 1;
  diffuse(headM, hole, W, H, 160);
  // 목 아래쪽은 흐리게 (몸 그림의 목과 이어지게)
  for (let y = 628; y < 660; y++) for (let x = 440; x < 584; x++) { const i = y * W + x, o = i * 4 + 3; const t = Math.max(0, Math.min(1, (656 - y) / 22)); headM[o] = Math.round(headM[o] * t); headF[o] = Math.round(headF[o] * t); }
  // ── 눈 ──
  const eyeWhite = Bf(), eyeClip = Bf(), eyeFixed = Bf(), eyeLash = Bf();
  const irisR = [2 * AX - IRIS.L[0], IRIS.L[1]];
  const inIris = (x, y) => Math.hypot(x - (x < AX ? IRIS.L[0] : irisR[0]), y - IRIS.L[1]) < IRIS.r - 2;
  const open0 = new Uint8Array(N); for (let i = 0; i < N; i++) if (eyeM[i]) { const x = i % W, y = i / W | 0, s = HSV[i * 3 + 1], v = HSV[i * 3 + 2]; if ((s < 0.32 && v > 175) || (inIris(x, y) && v >= 100 && s > 0.25)) open0[i] = 1; }
  let open = L.erode(W, H, L.dilate(W, H, open0, 1), 1);
  { // 눈 구멍: 기준 그림을 재서 손으로 (윗눈꺼풀은 홍채 위를 조금 더 덮게 4px 내림)
    const OPEN = [[362, 513], [370, 507], [382, 505], [398, 502], [414, 501], [430, 502], [446, 506], [460, 514], [474, 528], [462, 534], [446, 539], [428, 542], [408, 543], [390, 540], [376, 532], [367, 522]];
    open = L.polyMask(W, H, [OPEN, L.mirP(OPEN)]);
  }
  for (let i = 0; i < N; i++) {
    if (!eyeM[i]) continue; const x = i % W, y = i / W | 0, r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], s = HSV[i * 3 + 1], v = HSV[i * 3 + 2];
    if (open[i]) { put(eyeClip, i, 255, 255, 255, 1); const w = inIris(x, y) ? [250, 246, 250] : [r, g, b]; put(eyeWhite, i, w[0], w[1], w[2], 1); }
    if (inIris(x, y)) { if (v > 228 && s < 0.3) put(eyeFixed, i, 255, 255, 255, Math.min(1, (v - 215) / 25)); continue; } // 홍채 안: 반짝임만
    const la = Math.max(0, Math.min(1, (125 - v) / 30));
    if (la > 0) put(lashC[i] ? eyeLash : eyeFixed, i, Math.round(r * 0.8), Math.round(g * 0.7), Math.round(b * 0.75), la);
  }
  // 눈 그늘(피부 색 곱하기용): 원본에서 눈 둘레 섀도 — 피부 mask 에 이미 들어감
  // ── 입술 ──
  const lipsM = Bf(), lipsF = Bf(); const lip = new Uint8Array(N); for (let i = 0; i < N; i++) if (lipM[i]) { const h = HSV[i * 3], s = HSV[i * 3 + 1]; if ((h > 315 || h < 8) && s > 0.42) lip[i] = 1; }
  const lipC = L.fillHoles(W, H, L.erode(W, H, L.dilate(W, H, lip, 2), 2)); const Yl = pct(lipC, V, 0.85);
  for (let i = 0; i < N; i++) if (lipC[i]) { const s = HSV[i * 3 + 1], v = HSV[i * 3 + 2], gray = Math.min(255, 255 * V[i] / Yl); put(lipsM, i, gray, gray, gray, 1); if (v > 225 && s < 0.35) put(lipsF, i, 255, 255, 255, Math.min(1, (v - 210) / 30)); const la = Math.max(0, Math.min(1, (100 - v) / 30)); if (la > 0) put(lipsF, i, d[i * 4] * 0.7, d[i * 4 + 1] * 0.5, d[i * 4 + 2] * 0.6, la); }
  // ── 뒷머리 구멍(몸에 가렸던 곳) 메우기: 남길 곳 가장자리 아래쪽 띠 ──
  const S = (B, n) => L.save(path.join(OUT, n + '.png'), W, H, B);
  await Promise.all([S(hairBack, 'hair-twin_back_mask'), S(hairBackF, 'hair-twin_back_fixed'), S(hairFront, 'hair-twin_front_mask'), S(hairFrontF, 'hair-twin_front_fixed'), S(bowF, 'hair-twin_bow_fixed'), S(headM, 'head_mask'), S(headF, 'head_fixed'), S(eyeWhite, 'eyes_white'), S(eyeClip, 'eyes_clip'), S(eyeFixed, 'eyes_fixed'), S(eyeLash, 'eyes_lash'), S(lipsM, 'lips_mask'), S(lipsF, 'lips_fixed'), S(ringF, 'acc-hoop_fixed')]);
  // 기준 색(미리보기 기본값): 머리·피부·입술·홍채
  const avg = (sel) => { let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < N; i += 2) if (sel(i)) { r += d[i * 4]; g += d[i * 4 + 1]; b += d[i * 4 + 2]; n++; } const h = (v) => Math.round(v / n).toString(16).padStart(2, '0'); return '#' + h(r) + h(g) + h(b); };
  const near = (Yv, Yref) => Math.abs(Yv - Yref) < 10; const Yb = Y; Y.set(V);
  const base = { hair: avg((i) => hair[i] && near(Y[i], Yh)), skin: avg((i) => face[i] && !hole[i] && near(Y[i], Ys)), lips: avg((i) => lipC[i] && near(Y[i], Yl)), lens: avg((i) => eyeM[i] && inIris(i % W, i / W | 0) && HSV[i * 3 + 1] > 0.3 && HSV[i * 3 + 2] > 120 && HSV[i * 3 + 2] < 230) };
  fs.writeFileSync(path.join(OUT, 'iris.json'), JSON.stringify({ L: IRIS.L, R: irisR, r: IRIS.r, base }, null, 1));
  console.log('head layers ok', base, { Yh: Math.round(Yh), Ys: Math.round(Ys), Yl: Math.round(Yl) });
}
function diffuse(B, hole, W, H, it) { // 구멍 픽셀을 이웃 평균으로 여러 번 채움 (회색 값만)
  const idx = []; for (let i = 0; i < W * H; i++) if (hole[i]) idx.push(i);
  const known = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) known[i] = hole[i] ? 0 : (B[i * 4 + 3] > 0 && B[i * 4] > 190 ? 1 : 0); // 어두운 선 픽셀은 근거로 안 씀
  const v = new Float32Array(W * H); for (let i = 0; i < W * H; i++) v[i] = hole[i] ? 0 : B[i * 4];
  for (let k = 0; k < it; k++) for (const i of idx) { let s = 0, n = 0; for (const j of [i - 1, i + 1, i - W, i + W]) if (known[j] || hole[j] && v[j] > 0) { s += v[j]; n++; } if (n) v[i] = s / n; }
  for (const i of idx) { const g = Math.round(v[i] || 230); B[i * 4] = B[i * 4 + 1] = B[i * 4 + 2] = g; B[i * 4 + 3] = 255; }
}
run();
