// 눈꼬리 날개: 07 눈은 머리 윤곽에서 잘려 끝이 세로로 끊김 → 끊긴 끝을 지우고 01-a 날개 끝까지 가늘어지는 날개를 4배 크기로 그려 붙임.
// eyes(덮어씀) + eyes_wing(옆머리 위로 그리는 바깥쪽 짙은 선 · 날개만)
const path = require('path'); const { sharp, W, H, N } = require('../tools/flib.cjs'); const { save, CF } = require('./build.cjs');
(async () => { const V = CF.v2Wing, D2 = path.join(__dirname, '../doll2'); const e = await sharp(path.join(D2, 'eyes_orig.png')).ensureAlpha().raw().toBuffer();
  const dark = (j) => e[j * 4 + 3] > 128 && e[j * 4] + e[j * 4 + 1] < 110; const LC = (() => { const q = [[], [], []]; for (let j = 0; j < N; j++) if (dark(j) && e[j * 4] < 50) for (let k = 0; k < 3; k++) q[k].push(e[j * 4 + k]); return q.map((v) => (v.sort((a, b) => a - b), v[v.length >> 1])); })();
  const paths = []; const Z = 4, CB = [300, 250, 724, 420];
  for (const [side, tip] of [[-1, V.tipL], [1, V.tipR]]) { // 끊긴 끝 열
    let xc = side < 0 ? 1e9 : -1; for (let y = 300; y < 370; y++) for (let x = side < 0 ? 340 : 512; side < 0 ? x < 512 : x < 700; x++) if (e[(y * W + x) * 4 + 3] > 128) { if (side < 0) xc = Math.min(xc, x); else xc = Math.max(xc, x); }
    const xa = xc - side * V.trim; // 이 열 바깥은 지움, 여기서 날개 시작
    for (let y = 250; y < 420; y++) for (let x = side < 0 ? 300 : xa + 1; side < 0 ? x < xa : x < 724; x++) e[(y * W + x) * 4 + 3] = 0;
    // xa 열의 눈꺼풀 선(짙은 줄): tip 높이에 가장 가까운 짙은 덩어리
    const runs = []; let r0 = -1; for (let y = 290; y < 380; y++) { const d = dark(y * W + xa); if (d && r0 < 0) r0 = y; if (!d && r0 >= 0) { runs.push([r0, y - 1]); r0 = -1; } } runs.sort((a, b) => Math.abs((a[0] + a[1]) / 2 - V.lidY) - Math.abs((b[0] + b[1]) / 2 - V.lidY)); const [yT, yB] = runs[0];
    const X = (x) => (x - CB[0]) * Z, Y = (y) => (y - CB[1]) * Z; const mx = (xa + tip[0]) / 2;
    const t0 = yT - V.padTop, b0 = yB + V.padBot, xs = xa - side * V.overlap; /* 눈 덩어리 안쪽으로 겹쳐 시작(이음새 없음) */ paths.push(`M${X(xs)},${Y(t0)} L${X(xa)},${Y(t0)} Q${X(mx)},${Y(t0 + (tip[1] - t0) * 0.3 - V.lift)} ${X(tip[0])},${Y(tip[1])} Q${X(mx)},${Y(b0 - (b0 - tip[1]) * 0.15)} ${X(xa)},${Y(b0)} L${X(xs)},${Y(b0)} Z`);
    console.log(side < 0 ? 'L' : 'R', 'cut', xc, 'start', xa, 'lid', yT, yB, 'tip', tip); }
  const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join(''); const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${(CB[2] - CB[0]) * Z}" height="${(CB[3] - CB[1]) * Z}"><path d="${paths.join(' ')}" fill="${hex(LC)}"/></svg>`;
  const wg = await sharp(Buffer.from(svg)).resize({ width: CB[2] - CB[0], kernel: 'lanczos3' }).ensureAlpha().raw().toBuffer(); const ww = CB[2] - CB[0];
  const wing = Buffer.alloc(N * 4); for (let y = CB[1]; y < CB[3]; y++) for (let x = CB[0]; x < CB[2]; x++) { const s = ((y - CB[1]) * ww + x - CB[0]) * 4, j = (y * W + x) * 4; const a = wg[s + 3] / 255; if (!a) continue; for (let k = 0; k < 3; k++) wing[j + k] = LC[k]; wing[j + 3] = wg[s + 3];
    const ia = e[j + 3] / 255 * (1 - a), ta = a + ia; for (let k = 0; k < 3; k++) e[j + k] = Math.round((LC[k] * a + e[j + k] * ia) / ta); e[j + 3] = Math.round(ta * 255); }
  // 옆머리 위: 날개 + 바깥 짙은 선(위 속눈썹 줄 아래쪽)
  for (let y = V.overTop; y < 380; y++) for (let x = 0; x < W; x++) { if (Math.abs(x - 512) < V.overX) continue; const j = y * W + x; if (dark(j)) { const k = j * 4; const a = e[k + 3] / 255, b = wing[k + 3] / 255, ia = b * (1 - a), ta = a + ia; for (let c = 0; c < 3; c++) wing[k + c] = Math.round((e[k + c] * a + wing[k + c] * ia) / ta); wing[k + 3] = Math.round(ta * 255); } }
  { /* 옆머리 위 레이어: 40px 미만 떨어진 조각(경계에서 잘린 속눈썹 끝) 빼기 */ const m = new Uint8Array(N); for (let j = 0; j < N; j++) if (wing[j * 4 + 3] > 20) m[j] = 1; const seen = new Uint8Array(N); for (let i0 = 0; i0 < N; i0++) { if (!m[i0] || seen[i0]) continue; const st = [i0]; seen[i0] = 1; for (let i = 0; i < st.length; i++) { const j = st[i], x = j % W; for (const q of [j - 1, j + 1, j - W, j + W, j - W - 1, j - W + 1, j + W - 1, j + W + 1]) { if (q < 0 || q >= N || Math.abs((q % W) - x) > 1) continue; if (m[q] && !seen[q]) { seen[q] = 1; st.push(q); } } } let core = 0; for (const j of st) if (wing[j * 4 + 3] > 127) core++; if (core < 40) for (const j of st) wing[j * 4 + 3] = 0; } }
  await save('eyes', e); await save('eyes_wing', wing); })();
