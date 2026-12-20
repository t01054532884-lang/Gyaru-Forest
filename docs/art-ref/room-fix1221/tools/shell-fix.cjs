// 🎀 리본 핑크 방 빈 그림 다듬기 (12/21 관리자팀 시작 방 피드백, 0크레딧)
//  방은 등각(평행 투영)이라 벽·바닥이 평면 → 칸 좌표로 펴서 고치고 다시 화면으로 접음. 좌표(origin·tile·rowH)·크기·파일 이름 그대로
//  1) 웨인스코팅: 원래 뒷벽 첫 패널 한 칸(2타일 폭)을 본으로 양쪽 벽에 같은 높이·같은 크기로 반복 → 모서리에서 몰딩이 이어짐, 리본은 패널 가운데
//     커튼 자락은 원래 그림을 위에 다시 얹음
//  2) 마루: 원래 줄을 세로 중간값으로 지우고, 반 타일 폭 판자 줄을 일정 간격으로 다시 그림 (판자 끝 이음매 엇갈림)
//  3) 액자 6개: 3×2 같은 크기·같은 간격 + 얇은 그림자 (남은 옛 테두리는 주변 벽지로 번져 메움)
//  4) 문틀 두께 일정(문짝은 원래 그림을 안쪽 칸에 맞춤), 창문 유리 안쪽 위·옆 그늘(벽 두께)
//  5) 하트 네온 주변 벽에 은은한 핑크 빛
// 사용: node shell-fix.cjs <in.webp> <n> <originX> <out.webp|png> [--debug <prefix>]
const sharp = require('sharp');
const [IN, n, OX, OUT] = [process.argv[2], +process.argv[3], +process.argv[4], process.argv[5]];
const DBG = process.argv.includes('--debug') ? process.argv[process.argv.indexOf('--debug') + 1] : null;
const TW = 100.6, TH = 54.9, RH = 113, OY = 525, P = 64, WH = 4.4, WY = Math.round(WH * P);
const L = [-TW / 2, TH / 2], R = [TW / 2, TH / 2];
// 크기별 대략 자리 (펴진 좌표 px, 64px = 1칸; 벽 y=0 ↔ 높이 4.4줄, y=WY ↔ 바닥) — 그림 보고 잼, 아래에서 정확히 다시 찾음
const PRM = { 8: { t0: 212, frames: [38, 40, 270, 146], gaps: [111, 190, 93], door: [270, 492], curt: [[88, 210], [330, 470]], glass: [212, 92, 336, 172] },
  10: { t0: 212, frames: [37, 40, 312, 144], gaps: [128, 220, 92], door: [365, 618], curt: [[200, 350], [460, 610]], glass: [350, 90, 476, 166] },
  12: { t0: 242, frames: [27, 44, 332, 172], gaps: [126, 226, 111], door: [510, 748], curt: [[333, 480], [570, 740]], glass: [470, 102, 594, 186] } }[n];
const T0 = PRM.t0; // 웨인스코팅 윗선 = 양쪽 벽 같게 (원래 8·10칸 왼벽 ~210·뒷벽 ~218, 12칸 ~240~250 으로 벽마다·자리마다 달랐음)
const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
(async () => {
  const { data: src, info } = await sharp(IN).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const W = info.width, H = info.height;
  const bil = (buf, w, h, x, y) => { x = Math.max(0, Math.min(w - 1.001, x)); y = Math.max(0, Math.min(h - 1.001, y)); const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, o = [0, 0, 0, 0];
    for (const [dx, dy, wt] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]]) { const i = ((y0 + dy) * w + x0 + dx) * 4; for (let k = 0; k < 4; k++) o[k] += buf[i + k] * wt; } return o; };
  const rect = (w, h, fn) => { const o = Buffer.alloc(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [sx, sy] = fn(x / P, y / P); o.set(bil(src, W, H, sx, sy).map(Math.round), (y * w + x) * 4); } return { d: o, w, h }; };
  const wallFn = (V) => (a, y) => [OX + a * V[0], OY + a * V[1] - (WH - y) * RH];
  const F = rect(n * P, n * P, (a, b) => [OX + a * L[0] + b * R[0], OY + a * L[1] + b * R[1]]);
  const WL = rect(n * P, WY, wallFn(L)), WB = rect(n * P, WY, wallFn(R));
  const px = (im, x, y) => (y * im.w + x) * 4;
  const luma = (d, i) => 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
  const sat = (d, i) => { const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]); return mx ? (mx - mn) / mx : 0; };
  const isWhite = (d, i) => luma(d, i) > 175 && sat(d, i) < 0.22;
  const isLeaf = (d, i) => d[i] > 170 && d[i + 1] < 110 && sat(d, i) > 0.5;
  const oB = Buffer.from(WB.d), oL = Buffer.from(WL.d), info2 = {};

  // ── 문 찾기 (뒷벽): 높이 0.8줄에서 진한 핫핑크 문짝이 가장 길게 이어진 x 범위 → 위로 문짝 끝 → 양옆·위 흰 틀
  const door = {}; { const y = WY - 50; let best = [0, -1], s0 = -1, last = -9;
    for (let x = PRM.door[0]; x <= PRM.door[1]; x++) { if (isLeaf(oB, px(WB, x, y))) { if (x - last > 4) s0 = x; last = x; if (last - s0 > best[1] - best[0]) best = [s0, last]; } }
    door.l0 = best[0]; door.l1 = best[1]; const cx = (door.l0 + door.l1) >> 1;
    let t = y, miss = 0; while (t > 10 && miss < 4) { t--; isLeaf(oB, px(WB, cx, t)) || luma(oB, px(WB, cx, t)) > 150 && sat(oB, px(WB, cx, t)) > 0.3 ? (miss = 0) : miss++; if (isWhite(oB, px(WB, cx, t)) && isWhite(oB, px(WB, cx, t - 1)) && isWhite(oB, px(WB, cx, t - 2))) break; }
    door.lt = t + 1; let f = t; while (f > 5 && isWhite(oB, px(WB, cx, f - 1))) f--; door.ft = f;
    const yy = y - 30; let a = door.l0; while (a > PRM.door[0] - 10 && !isWhite(oB, px(WB, a, yy))) a--; while (a > PRM.door[0] - 10 && isWhite(oB, px(WB, a - 1, yy))) a--; door.f0 = a;
    let b = door.l1; while (b < PRM.door[1] + 10 && !isWhite(oB, px(WB, b, yy))) b++; while (b < PRM.door[1] + 10 && isWhite(oB, px(WB, b + 1, yy))) b++; door.f1 = b; }
  info2.door = door;

  // ── 1) 웨인스코팅: 뒷벽 첫 패널(원래 y 218~바닥, x 5~133 = 2타일)을 T0~바닥 높이로 늘려 본으로
  // 본 = 8칸 그림 뒷벽 첫 패널 (왼 기둥 가운데 x 7 ~ 오른 기둥 가운데 x 131, y 218~바닥) — 10·12칸도 같은 본, 높이에 맞춰 가로세로 같은 비율로
  const TPH = WY - T0, TPW = Math.round(124 * TPH / (WY - 218)), tile = Buffer.alloc(TPW * TPH * 4);
  { const B8 = await sharp(require('path').join(__dirname, '../before/room-shell-ribbon-pink.webp')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let y = 0; y < TPH; y++) for (let x = 0; x < TPW; x++) { const rx = 7 + x * 124 / TPW, ry = 218 + y * (WY - 1 - 218) / (TPH - 1); const a = rx / P, yy = ry / P; tile.set(bil(B8.data, B8.info.width, B8.info.height, 511 + a * R[0], OY + a * R[1] - (WH - yy) * RH).map(Math.round), (y * TPW + x) * 4); } }
  // 이음매 없애기: 본 양끝 8px 을 두 끝 평균 색으로 맞춤
  for (let y = 0; y < TPH; y++) { const a = (y * TPW) * 4, b = (y * TPW + TPW - 1) * 4, M = [0, 1, 2].map((k) => (tile[a + k] + tile[b + k]) / 2), A = [0, 1, 2].map((k) => tile[a + k]), B = [0, 1, 2].map((k) => tile[b + k]);
    for (let x = 0; x < 8; x++) { const w = 1 - x / 8; for (let k = 0; k < 3; k++) { tile[(y * TPW + x) * 4 + k] = clamp(tile[(y * TPW + x) * 4 + k] + (M[k] - A[k]) * w); tile[(y * TPW + TPW - 1 - x) * 4 + k] = clamp(tile[(y * TPW + TPW - 1 - x) * 4 + k] + (M[k] - B[k]) * w); } } }
  // 구간마다 패널을 정수 개로 (문틀 옆에서 반쪽 패널 안 생기게): 왼벽 [0,끝], 뒷벽 [0,문틀] · [문틀,끝]
  const segs = { L: [[0, n * P]], B: [[0, door.f0], [door.f1 + 1, n * P]] };
  const tileX = (segList, x) => { for (const [a, b] of segList) if (x >= a && x < b) { if (b - a < 80) return 3; /* 짧은 구간(문틀 옆 등) = 패널 없이 기둥만 */ const k = Math.max(1, Math.round((b - a) / TPW)), pw = (b - a) / k; return Math.min(TPW - 1, Math.floor(((x - a) % pw) / pw * TPW)); } return -1; };
  const curt = (x) => PRM.curt.some(([a, b]) => x >= a && x <= b);
  for (const [im, ob, back] of [[WL, oL, false], [WB, oB, true]]) {
    for (let y = T0 - 6; y < WY; y++) for (let x = 0; x < im.w; x++) {
      if (back && x >= door.f0 - 1 && x <= door.f1 + 1) continue;
      const i = px(im, x, y);
      if (y < T0) { // 옛 윗선(뒷벽 218 > 212 이라 남는 띠는 없음; 왼벽 212 그대로) — 웨인스코팅 바로 위 띠는 손대지 않음
        continue; }
      if (!back && curt(x) && y < T0 + 24 && (luma(ob, i) < 110 || (sat(ob, i) > 0.45 && luma(ob, i) < 215))) continue; // 커튼 자락(검정·핫핑크 레이스)만 위에 남김
      const tx = tileX(back ? segs.B : segs.L, x); if (tx < 0) continue; tile.copy(im.d, i, ((y - T0) * TPW + tx) * 4, ((y - T0) * TPW + tx) * 4 + 4); }
    for (let y = T0; y < WY; y++) for (let x = 0; x < 3; x++) { const i = px(im, x, y); for (let k = 0; k < 3; k++) im.d[i + k] *= 0.84 + 0.05 * x; } // 모서리 그늘
  }
  // 뒷벽 옛 웨인스코팅 윗선(212~218 사이 벽지)이 왼벽보다 낮았음 → 이제 212 로 같음. 왼벽 커튼 자락 아래 웨인스코팅은 새 본

  // ── 4) 문틀: 두께 T 일정, 문짝(원래)은 안쪽 칸에 맞춰 늘림
  { const T = 12, o0 = door.f0, o1 = door.f1, top = door.ft, in0 = o0 + T, in1 = o1 - T, inT = top + T;
    for (let y = top; y < WY; y++) for (let x = o0; x <= o1; x++) { const i = px(WB, x, y);
      if (x >= in0 && x <= in1 && y >= inT) { const c = bil(oB, WB.w, WB.h, door.l0 + (x - in0) / (in1 - in0) * (door.l1 - door.l0), door.lt + (y - inT) / (WY - 1 - inT) * (WY - 1 - door.lt)); for (let k = 0; k < 4; k++) WB.d[i + k] = Math.round(c[k]); continue; }
      const dl = x - o0, dr = o1 - x, dt = y - top, din = Math.min(x < in0 ? in0 - x : 99, x > in1 ? x - in1 : 99, y < inT && x >= in0 - 1 && x <= in1 + 1 ? inT - y : 99);
      let v = 244; if (Math.min(dl, dr, dt) < 2) v = 158; else if (din <= 2) v = 196; else if (Math.min(dl, dt) < 5) v = 255; else if (dr < 5) v = 226;
      WB.d[i] = v; WB.d[i + 1] = Math.round(v * 0.92); WB.d[i + 2] = Math.round(v * 0.95); WB.d[i + 3] = 255; }
    info2.doorNew = { outer: [o0, top, o1], T }; }

  // ── 2) 마루
  if (n === 12) { // 12칸 그림은 벽이 좌표보다 ~47px 아래까지 그려져 있어(옛 그림 어긋남) 벽 쪽 바닥 띠에 흰 웨인스코팅이 섞임 → 벽에서 1칸 안쪽 마루로 채움
    for (let y = 0; y < F.h; y++) for (let x = 0; x < F.w; x++) if (x < 80 || y < 80) { const sx = x < 80 ? x + 96 : x, sy = y < 80 ? y + 96 : y; F.d.copy(F.d, px(F, x, y), px(F, sx, sy), px(F, sx, sy) + 4); } }
  { const w = F.w, h = F.h, o = Buffer.from(F.d), col = new Array(9);
    for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) for (let k = 0; k < 3; k++) { let m = 0; for (let dy = -4; dy <= 4; dy++) col[m++] = F.d[px(F, x, Math.max(0, Math.min(h - 1, y + dy))) + k]; col.sort((a, b) => a - b); o[px(F, x, y) + k] = col[4]; }
    const PW = 32; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const tone = [], joints = []; for (let p = 0; p < h / PW + 1; p++) { tone.push(0.96 + rnd() * 0.08); const js = []; let a = 40 + rnd() * 200; while (a < w) { js.push(Math.round(a)); a += 170 + rnd() * 120; } joints.push(js); }
    for (let y = 0; y < h; y++) { const p = Math.floor(y / PW), yy = y % PW; let mul = tone[p]; if (yy < 2) mul *= 0.6; else if (yy === 2) mul *= 1.1;
      for (let x = 0; x < w; x++) { let m = mul; for (const j of joints[p]) if (x >= j && x < j + 2 && yy >= 2) m *= 0.72; const i = px(F, x, y); for (let k = 0; k < 3; k++) o[i + k] = clamp(o[i + k] * m); } }
    F.d = o; }

  // ── 3) 액자 3×2
  { const [gx0, gy0, gx1, gy1] = PRM.frames, cw = (gx1 - gx0) / 3, ch = (gy1 - gy0) / 2, cells = [];
    const dark = (x, y) => { const i = px(WB, x, y); return luma(oB, i) < 75 || (sat(oB, i) < 0.1 && luma(oB, i) > 110 && luma(oB, i) < 235); }; // 액자 검은 테두리·은색 틀
    // 액자 사이 틈 = 어두운 픽셀이 가장 적은 세로줄 2개 · 가로줄 1개 (가운데 1/3 안에서)
    const colN = [], rowN = []; for (let x = gx0; x <= gx1; x++) { let k = 0; for (let y = gy0; y <= gy1; y++) k += dark(x, y); colN.push(k); } for (let y = gy0; y <= gy1; y++) { let k = 0; for (let x = gx0; x <= gx1; x++) k += dark(x, y); rowN.push(k); }
    const minAt = (arr, lo, hi) => { let bi = lo; for (let i = lo; i <= hi; i++) if (arr[i] < arr[bi]) bi = i; return bi; };
    const cx1 = PRM.gaps[0], cx2 = PRM.gaps[1], ry = PRM.gaps[2]; // 틈 자리는 그림 보고 잼 (액자 안 그림이 어두워 자동으로는 흔들림)
    const xs = [gx0 - 6, cx1, cx2, gx1 + 6], ys = [gy0 - 6, ry, gy1 + 6];
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) { const x0 = xs[c] + (c ? 2 : 0), x1 = xs[c + 1] - (c < 2 ? 2 : 0), y0 = ys[r] + (r ? 2 : 0), y1 = ys[r + 1] - (r ? 0 : 2); /* 틈에서 2px 안쪽만 (옆 액자 테두리 안 섞이게) */ const cn = [], rn = [];
      for (let x = x0; x < x1; x++) { let k = 0; for (let y = y0; y < y1; y++) k += dark(x, y); cn.push(k); } for (let y = y0; y < y1; y++) { let k = 0; for (let x = x0; x < x1; x++) k += dark(x, y); rn.push(k); }
      const thx = (y1 - y0) * 0.18, thy = (x1 - x0) * 0.18; const a = cn.findIndex((v) => v > thx), b = cn.length - 1 - [...cn].reverse().findIndex((v) => v > thx), e = rn.findIndex((v) => v > thy), f = rn.length - 1 - [...rn].reverse().findIndex((v) => v > thy);
      cells.push([x0 + a, y0 + e, x0 + b, y0 + f]); }
    const ux0 = Math.min(...cells.map((b) => b[0])), uy0 = Math.min(...cells.map((b) => b[1])), ux1 = Math.max(...cells.map((b) => b[2])), uy1 = Math.max(...cells.map((b) => b[3]));
    const gap = Math.max(5, Math.round((ux1 - ux0) * 0.03)), fw = Math.round((ux1 - ux0 + 1 - 2 * gap) / 3), fh = Math.round((uy1 - uy0 + 1 - gap) / 2);
    const X0 = ux0, Y0 = uy0, pos = (k) => [X0 + (k % 3) * (fw + gap), Y0 + ((k / 3) | 0) * (fh + gap)];
    const cover = (x, y) => { for (let k = 0; k < 6; k++) { const [X, Y] = pos(k); if (x >= X && x < X + fw + 3 && y >= Y && y < Y + fh + 3) return true; } return false; };
    const hm = new Set(); for (let y = uy0 - 3; y <= uy1 + 5; y++) for (let x = ux0 - 3; x <= ux1 + 5; x++) if (!cover(x, y)) hm.add(y * WB.w + x); // 새 액자 밖 = 틈·테두리 둘레 전부 주변 벽지로 번져 메움
    // 옛 테두리 자국: 1px 넓혀서 주변 벽지로 번짐
    const filled = hm.size;
    for (let it = 0; it < 60 && hm.size; it++) { const done = []; for (const k of hm) { let c = [0, 0, 0], m = 0; for (const d of [1, -1, WB.w, -WB.w, WB.w + 1, WB.w - 1, -WB.w + 1, -WB.w - 1]) { if (hm.has(k + d)) continue; const j = (k + d) * 4; for (let q = 0; q < 3; q++) c[q] += WB.d[j + q]; m++; } if (m >= 2) done.push([k, c.map((v) => Math.round(v / m))]); } for (const [k, c] of done) { WB.d.set(c, k * 4); hm.delete(k); } }
    for (let k = 0; k < 6; k++) { const b = cells[k], [X, Y] = pos(k), sw = b[2] - b[0], sh = b[3] - b[1];
      for (let y = 0; y < fh + 3; y++) for (let x = 0; x < fw + 3; x++) { if (x < fw && y < fh) continue; if (x < 3 || y < 3) continue; const i = px(WB, X + x, Y + y); const a = (x >= fw + 2 || y >= fh + 2) ? 0.8 : 0.62; for (let q = 0; q < 3; q++) WB.d[i + q] *= a; }
      for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) { const c = bil(oB, WB.w, WB.h, b[0] + 6 + (x - 6) / (fw - 13) * (sw - 12), b[1] + 6 + (y - 6) / (fh - 13) * (sh - 12)); /* 옛 테두리(6px) 안쪽 그림만 새 테두리 안에 */ WB.d.set(c.map(Math.round), px(WB, X + x, Y + y)); }
      // 테두리 다시 그림: 바깥 검정 1 · 은색 4(왼위 밝게) · 안쪽 검정 1 — 6개 모두 같은 두께
      for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) { const e = Math.min(x, y, fw - 1 - x, fh - 1 - y); if (e > 5) continue; const i = px(WB, X + x, Y + y);
        let v; if (e === 0 || e === 5) v = [34, 26, 30]; else { const lit = (x <= e || y <= e) ? 1 : 0, g = lit ? 236 - (e - 1) * 10 : 176 - (e - 1) * 8; v = [g, g - 2, g + 4]; } WB.d[i] = v[0]; WB.d[i + 1] = v[1]; WB.d[i + 2] = v[2]; WB.d[i + 3] = 255; } }
    info2.frames = { cells, size: [fw, fh], gap, at: [X0, Y0], inpaint: filled, rest: hm.size }; }

  // ── 5) 하트 네온 빛 (액자 아래 아주 밝은 픽셀 → 흐려서 핑크로 더함)
  { const w = WB.w, m = new Float32Array(w * WY), xm = door.f0 - 2; let cnt = 0;
    for (let y = PRM.frames[3] + 6; y < T0 - 4; y++) for (let x = 0; x < xm; x++) { const i = px(WB, x, y); if (oB[i] > 238 && oB[i + 1] > 205 && oB[i + 2] > 225) { m[y * w + x] = 1; cnt++; } }
    const R2 = 24, tmp = new Float32Array(m.length), g = new Float32Array(m.length);
    for (let y = 0; y < WY; y++) { let s = 0; for (let x = -R2; x < w; x++) { if (x + R2 < w) s += m[y * w + x + R2]; if (x - R2 - 1 >= 0) s -= m[y * w + x - R2 - 1]; if (x >= 0) tmp[y * w + x] = s; } }
    for (let x = 0; x < w; x++) { let s = 0; for (let y = -R2; y < WY; y++) { if (y + R2 < WY) s += tmp[(y + R2) * w + x]; if (y - R2 - 1 >= 0) s -= tmp[(y - R2 - 1) * w + x]; if (y >= 0) g[y * w + x] = s / (2 * R2 + 1) ** 2; } }
    for (let y = 0; y < T0; y++) for (let x = 0; x < xm; x++) { const a = Math.min(1, g[y * w + x] * 3) * 0.42; if (a < 0.01) continue; const i = px(WB, x, y); WB.d[i] = clamp(WB.d[i] + (255 - WB.d[i]) * a); WB.d[i + 1] = clamp(WB.d[i + 1] + (160 - WB.d[i + 1]) * a * 0.55); WB.d[i + 2] = clamp(WB.d[i + 2] + (220 - WB.d[i + 2]) * a * 0.7); }
    info2.neonPx = cnt; }

  // ── 4b) 창문 깊이 (왼벽, 펴진 x 는 모서리→바깥 = 화면에선 큰 x 가 왼쪽): 유리 안 위쪽·화면 왼쪽(큰 x) 가장자리 그늘
  { const [a0, b0, a1, b1] = PRM.glass; let n2 = 0;
    for (let y = b0; y <= b1; y++) for (let x = a0; x <= a1; x++) { const i = px(WL, x, y); if (!(oL[i] > 225 && oL[i + 1] > 225 && oL[i + 2] > 225)) continue;
      let t = y - b0; for (let yy = y - 1; yy >= b0 && oL[px(WL, x, yy)] > 225 && oL[px(WL, x, yy) + 1] > 225; yy--) ; let up = 0; for (let yy = y; yy >= b0 && oL[px(WL, x, yy) + 1] > 225; yy--) up++; let side = 0; for (let xx = x; xx <= a1 && oL[px(WL, xx, y) + 1] > 225; xx++) side++;
      let m = 1; if (up <= 8) m = Math.min(m, 0.78 + up * 0.0275); if (side <= 6) m = Math.min(m, 0.84 + side * 0.027); if (m < 1) { WL.d[i] = clamp(WL.d[i] * m); WL.d[i + 1] = clamp(WL.d[i + 1] * m * 0.97); WL.d[i + 2] = clamp(WL.d[i + 2] * m); n2++; } }
    info2.windowShade = n2; }

  if (DBG) for (const [im, nm] of [[F, 'floor'], [WL, 'left'], [WB, 'back']]) await sharp(im.d, { raw: { width: im.w, height: im.h, channels: 4 } }).png().toFile(`${DBG}-${nm}.png`);
  // ── 화면으로 접기: 바닥·벽 평면 안만 바꾸고 바깥(테두리)은 원래 그대로
  const out = Buffer.from(src);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const dx = x - OX, dy = y - OY, i = (y * W + x) * 4;
    const a = (dy / (TH / 2) - dx / (TW / 2)) / 2, b = (dy / (TH / 2) + dx / (TW / 2)) / 2;
    let ext = n === 12 && a >= 0 && b >= 0 && a <= n + 0.9 && b <= n + 0.9 && (a > n || b > n) && luma(src, i) >= 60; // 12칸: 좌표 밖까지 그려진 옛 웨인스코팅·바닥 → 바닥으로
    if (ext) { const steps = 24; for (let t = 1; t <= steps && ext; t++) { const aa2 = a > n ? a - (a - n) * t / steps : a, bb2 = b > n ? b - (b - n) * t / steps : b; const X = Math.round(OX + aa2 * L[0] + bb2 * R[0]), Y = Math.round(OY + aa2 * L[1] + bb2 * R[1]); if (luma(src, (Y * W + X) * 4) < 60) ext = false; } } // 안쪽에 검은 테두리가 있으면 테두리 밖 = 그대로
    if (ext) { const c = bil(F.d, F.w, F.h, (a > n - 0.06 ? a - 1 : a) * P, (b > n - 0.06 ? b - 1 : b) * P); /* 한 칸 안쪽 무늬 (판자 줄 2개 간격이라 이어짐) */ for (let k = 0; k < 3; k++) out[i + k] = Math.round(c[k]); continue; }
    if (a >= 0 && b >= 0 && a <= n && b <= n) { if (a > n - 0.05 || b > n - 0.05) continue; const c = bil(F.d, F.w, F.h, a * P, b * P); for (let k = 0; k < 3; k++) out[i + k] = Math.round(c[k]); continue; }
    const aa = Math.abs(dx) / (TW / 2), hh = (OY + aa * TH / 2 - y) / RH; if (hh < 0 || hh > 4.0) continue;
    let wa = aa; if (aa > n - 0.03) { if (!(n === 12 && aa <= n + 0.9 && luma(src, i) >= 60)) continue; for (let t = 1; t <= 24; t++) { const X = Math.round(OX + Math.sign(dx) * (n + (aa - n) * (1 - t / 24)) * TW / 2); if (luma(src, (y * W + X) * 4) < 60) { wa = -1; break; } } if (wa < 0 || (WH - hh) * P < T0 - 6) continue; wa = n - 0.06 - (aa - n) * 0.4; } /* 벽지 부분은 원래 그림 그대로, 웨인스코팅 높이만 맞춤 */ // 12칸: 좌표 밖 벽 끝 = 가장자리 무늬를 접어 이어 붙임 (커튼·문틀 안 겹치게)
    const im = dx < 0 ? WL : WB, c = bil(im.d, im.w, im.h, wa * P, (WH - hh) * P); for (let k = 0; k < 3; k++) out[i + k] = Math.round(c[k]); }
  const sh = sharp(out, { raw: { width: W, height: H, channels: 4 } });
  await (OUT.endsWith('.png') ? sh.png() : sh.webp({ quality: 90, alphaQuality: 100 })).toFile(OUT);
  console.log(JSON.stringify({ n, ...info2 }));
})();
