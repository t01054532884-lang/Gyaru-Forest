// 3차 머리 (eyes3 다음에 실행) — 기획 51 6절: 반복 S자 웨이브 금지, 굵고 부드러운 컬 3~4덩어리, 앞·옆·뒷머리 층 구분
// 트윈테일 꼬리: 같은 기준 그림(4-style-intro)의 맨 왼쪽 금발 포니테일(굵은 컬 4덩어리, 크기 제각각, 위→아래로 흐름)을
//   따서 회색 mask 로 바꾸고(머리색 곱하기) 리본 밑에 얹음. 오른쪽은 뒤집어 씀. 앞머리·정수리·색·윤기는 지금 것 유지
// 옆머리: 얼굴 옆으로 내려오는 가닥을 뒷머리에서 떼어 hair-twin_side 층으로 (얼굴 위, 앞머리 밑)
// 옛 머리 좌표(1024×1536) — compose2 에서 k 0.805 로 줄여 얹음
const path = require('path'), sharp = require('sharp'); const L = require('./seglib.cjs');
const REF = path.resolve(__dirname, '../../../../plan/ref-51/4-style-intro.webp');
const D = path.resolve(__dirname, '../doll2'), W = 1024, H = 1536, N = W * H, AX = 511;
// 기준 그림 좌표(1024×1536)에서 손으로 잰 포니테일 컬 덩어리 (얼굴·귀·귀걸이·재킷 빼고) — 2.6배 확대 화면 좌표
const PX = [[150, 130], [240, 150], [250, 200], [232, 300], [252, 380], [262, 470], [262, 600], [280, 640], [300, 700], [292, 790], [262, 850], [240, 880], [236, 980], [40, 980], [40, 860], [58, 782], [28, 700], [22, 620], [28, 540], [38, 470], [38, 400], [40, 330], [68, 268], [100, 200]];
const SRC = PX.map(([x, y]) => [x / 2.6, 520 + y / 2.6]);
const S = 2.25, A_SRC = [100, 575], A_DST = [262, 228]; // 기준 → 옛 머리 좌표
const ld = async (n) => (await sharp(path.join(D, n + '.png')).ensureAlpha().raw().toBuffer());
const save = (n, B) => sharp(B, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D, n + '.png'));
(async () => {
  // 1) 기준 그림에서 컬 덩어리 따기
  const { data: R, info } = await sharp(REF).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const RW = info.width, RH = info.height, RN = RW * RH;
  const poly = L.polyMask(RW, RH, [SRC.map(([x, y]) => [Math.round(x), Math.round(y)])]);
  const hsv = new Float32Array(RN * 3); for (let i = 0; i < RN; i++) { const [h, s, v] = L.hsv(R[i * 4], R[i * 4 + 1], R[i * 4 + 2]); hsv[i * 3] = h; hsv[i * 3 + 1] = s; hsv[i * 3 + 2] = v; }
  const isHair = (i) => { const h = hsv[i * 3], s = hsv[i * 3 + 1], v = hsv[i * 3 + 2]; return (h <= 58 || h >= 350) && v > 55 && s < 0.8; };
  let m = new Uint8Array(RN); for (let i = 0; i < RN; i++) if (poly[i] && isHair(i)) m[i] = 1;
  m = L.fillHoles(RW, RH, L.largest(RW, RH, L.erode(RW, RH, L.dilate(RW, RH, m, 1), 1)));
  const vs = []; for (let i = 0; i < RN; i++) if (m[i]) vs.push(hsv[i * 3 + 2]); vs.sort((a, b) => a - b); const Vp = vs[Math.floor(vs.length * 0.9)];
  // 2) 옛 머리 좌표로 옮기기
  const tail = Buffer.alloc(N * 4);
  const samp = (x, y) => { const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0; let g = 0, a = 0; for (const [dx, dy, w] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]]) { const xx = x0 + dx, yy = y0 + dy; if (xx < 0 || yy < 0 || xx >= RW || yy >= RH) continue; const i = yy * RW + xx; if (!m[i]) continue; g += Math.min(255, 255 * hsv[i * 3 + 2] / Vp) * w; a += w; } return a > 0 ? [g / a, a] : [0, 0]; };
  for (let y = 0; y < H; y++) for (let x = 0; x < AX; x++) { const sx = A_SRC[0] + (x - A_DST[0]) / S, sy = A_SRC[1] + (y - A_DST[1]) / S; if (sx < 0 || sy < 0 || sx >= RW - 1 || sy >= RH - 1) continue; const [g, a] = samp(sx, sy); if (a < 0.02) continue;
    for (const xx of [x, 2 * AX - x]) { const o = (y * W + xx) * 4; tail[o] = tail[o + 1] = tail[o + 2] = Math.round(g); tail[o + 3] = Math.round(255 * Math.min(1, a * 1.15)); } }
  // 바깥 외곽선 (같은 굵기, 진한 자두색)
  const ta = new Uint8Array(N); for (let i = 0; i < N; i++) ta[i] = tail[i * 4 + 3] > 128 ? 1 : 0;
  const tl = Buffer.alloc(N * 4); for (let i = 2 * W; i < N - 2 * W; i++) { if (!ta[i]) continue; let edge = false; for (const j of [i - 1, i + 1, i - W, i + W, i - 2, i + 2, i - 2 * W, i + 2 * W]) if (!ta[j]) edge = true; if (edge) { tl[i * 4] = 0x4a; tl[i * 4 + 1] = 0x1d; tl[i * 4 + 2] = 0x3a; tl[i * 4 + 3] = 235; } }
  // 3) 뒷머리: 정수리 둥근 부분 + 얼굴 뒤만 남기고 옛 꼬리(S자) 지움 → 새 꼬리를 그 밑에
  const bm = await ld('hair-twin_back_mask'), bf = await ld('hair-twin_back_fixed');
  const keep = (x, y) => (((x - 511) / 262) ** 2 + ((y - 372) / 250) ** 2 < 1) || (x > 282 && x < 740 && y < 600);
  let cut = 0; for (let i = 0; i < N; i++) { const x = i % W, y = i / W | 0; if (!keep(x, y)) { if (bm[i * 4 + 3]) cut++; bm[i * 4 + 3] = 0; bf[i * 4 + 3] = 0; } }
  for (let y = 530; y < 600; y++) for (let e = 282; e < 372; e++) { const f = Math.max(0, Math.min(1, (600 - y) / 70 + (e - 340) / 60)); for (const x of [e, 2 * AX - e]) { const o = (y * W + x) * 4 + 3; bm[o] = Math.round(bm[o] * f); bf[o] = Math.round(bf[o] * f); } }
  // 옆머리: 얼굴 옆 가닥(귀 앞) → 따로 떼어 냄
  const sideM = Buffer.alloc(N * 4), sideF = Buffer.alloc(N * 4); let side = 0;
  for (let i = 0; i < N; i++) { const x = i % W, y = i / W | 0, ex = x <= AX ? x : 2 * AX - x; if (ex > 270 && ex < 336 && y > 392 && y < 640 && bm[i * 4 + 3]) { for (let c = 0; c < 4; c++) { sideM[i * 4 + c] = bm[i * 4 + c]; sideF[i * 4 + c] = bf[i * 4 + c]; } bm[i * 4 + 3] = 0; bf[i * 4 + 3] = 0; side++; } }
  const under = (dst, src) => { for (let i = 0; i < N; i++) { const o = i * 4, sa = dst[o + 3] / 255, ta2 = src[o + 3] / 255; if (!ta2) continue; const a = sa + ta2 * (1 - sa); for (let c = 0; c < 3; c++) dst[o + c] = Math.round((dst[o + c] * sa + src[o + c] * ta2 * (1 - sa)) / a); dst[o + 3] = Math.round(a * 255); } };
  // 꼬리 안쪽 끝(곧은 세로 자름)과 얼굴·정수리 사이 빈틈: 꼬리 끝 색을 얼굴 쪽으로 이어 그림(얼굴 뒤라 보이는 틈만 채워짐)
  { const hm = await ld('head_mask'); const occ = (i) => bm[i * 4 + 3] > 100 || hm[i * 4 + 3] > 100 || sideM[i * 4 + 3] > 100; let gap = 0; const filled = [];
    for (let y = 230; y < 682; y++) for (const sgn of [1, -1]) {
      let xr = -1; for (let e = 360; e > 40; e--) { const x = sgn > 0 ? e : 2 * AX - e, i = y * W + x; if (tail[i * 4 + 3] > 128) { xr = e; break; } }
      if (xr < 0) continue; const reach = y < 560 ? 80 : Math.round(80 * Math.sqrt(Math.max(0, 1 - ((y - 560) / 120) ** 2))); let stop = -1; for (let e = xr + 1; e <= xr + 80 && e < 380; e++) { const x = sgn > 0 ? e : 2 * AX - e; if (occ(y * W + x)) { stop = e; break; } } if (stop < 0) stop = xr + reach; else stop = Math.min(stop, xr + Math.max(reach, stop - xr)); if (stop <= xr + 1) continue;
      const src = (y * W + (sgn > 0 ? xr - 3 : 2 * AX - (xr - 3))) * 4; const g = Math.round(tail[src] * 0.92);
      for (let e = xr - 2; e < stop + 3; e++) { const x = sgn > 0 ? e : 2 * AX - e, o = (y * W + x) * 4; tail[o] = tail[o + 1] = tail[o + 2] = Math.min(tail[o + 3] > 128 ? tail[o] : 255, g); tail[o + 3] = 255; tl[o + 3] = 0; gap++; filled.push(o); } }
    { const isF = new Uint8Array(N); for (const o of filled) isF[o / 4] = 1; const g0 = new Float32Array(N); for (const o of filled) g0[o / 4] = tail[o];
      for (const o of filled) { const i = o / 4; let sm = 0, c = 0; for (let k = -24; k <= 24; k++) { const j = i + k * W; if (j >= 0 && j < N && isF[j]) { sm += g0[j]; c++; } } const xx = i % W, yy = (i / W) | 0; const g = Math.round(Math.min(sm / c, 232) * (0.86 + 0.07 * Math.sin(xx * 0.42 + yy * 0.015) + 0.03 * Math.sin(xx * 1.3))); tail[o] = tail[o + 1] = tail[o + 2] = g; } }
    console.log('tail gap filled', gap); }
  under(bm, tail); under(bf, tl);
  // 머리 위 부스러기(리본·정수리 둘레 삐친 조각): 작은 덩어리 지움
  { const fm = await ld('hair-twin_front_mask'), ff = await ld('hair-twin_front_fixed'), bw = await ld('hair-twin_bow_fixed');
    for (const [M, F, nm] of [[bm, bf, 'back'], [fm, ff, 'front'], [bw, null, 'bow']]) { const on = new Uint8Array(N); for (let i = 0; i < N; i++) if (M[i * 4 + 3] > 40) on[i] = 1;
      // 가는 털: 1px 깎았다가 되돌리기 (y < 330 만)
      const er = L.erode(W, H, on, 1), op = L.dilate(W, H, er, 1); let r = 0; for (let i = 0; i < 330 * W; i++) if (on[i] && !op[i]) { M[i * 4 + 3] = 0; if (F) F[i * 4 + 3] = 0; on[i] = 0; r++; }
      const lab = new Int32Array(N).fill(-1); for (let s0 = 0; s0 < N; s0++) { if (!on[s0] || lab[s0] >= 0) continue; const st = [s0], comp = []; lab[s0] = s0; while (st.length) { const i = st.pop(); comp.push(i); const x = i % W; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && on[j] && lab[j] < 0) { lab[j] = s0; st.push(j); } } if (comp.length < (nm === "bow" ? 500 : 6000)) for (const i of comp) { M[i * 4 + 3] = 0; if (F) F[i * 4 + 3] = 0; r++; } }
      console.log('hair specks', nm, r); }
    await Promise.all([save('hair-twin_front_mask', fm), save('hair-twin_front_fixed', ff), save('hair-twin_bow_fixed', bw)]); }
  await Promise.all([save('hair-twin_back_mask', bm), save('hair-twin_back_fixed', bf), save('hair-twin_side_mask', sideM), save('hair-twin_side_fixed', sideF)]);
  console.log('hair3 ok', { oldTailCut: cut, sidePx: side, Vp });
})();
