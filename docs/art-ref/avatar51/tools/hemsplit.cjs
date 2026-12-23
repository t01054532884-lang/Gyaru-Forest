// 티 · 치마 층을 티 밑단 선을 따라 다시 나눔 (관리자팀 12/24). 전에는 y 733 가로 직선으로 나뉘어 치마 윗귀퉁이가 티 색으로 물들었음
// 실행 (garu-app 에서): NODE_PATH=server/node_modules node docs/art-ref/avatar51/tools/hemsplit.cjs [원본 폴더] → 그 뒤 doll51-build.cjs
const path = require('path'), sharp = require('sharp');
const OUT = path.resolve(__dirname, '../bun/doll'), SRC = process.argv[2] || OUT, W = 1024, H = 1536, KS = ['orig', 'mask', 'fixed'];
const raw = async (f) => (await sharp(path.join(SRC, f)).ensureAlpha().raw().toBuffer());
(async () => {
  const T = {}, S = {}; for (const k of KS) { T[k] = await raw(`tee_${k}.png`); S[k] = await raw(`skirt_${k}.png`); }
  const at = (x, y) => (y * W + x) * 4, cp = (a, i, b, j) => { for (let c = 0; c < 4; c++) b[j + c] = a[i + c]; }, clr = (b, i) => { b[i] = b[i + 1] = b[i + 2] = b[i + 3] = 0; };
  const darkO = (x, y) => { const j = at(x, y), o = T.orig[j + 3] > 128 ? T.orig : S.orig; return o[j + 3] > 128 && 0.299 * o[j] + 0.587 * o[j + 1] + 0.114 * o[j + 2] < 95; };
  // 밑단 선: 가운데(515, 730)에서 양옆으로 어두운 줄을 따라감 → 줄 아래 끝
  const hem = new Map(); const run = (x, y) => { let best = null; for (let d = 0; d <= 5; d++) for (const yy of [y - d, y + d]) if (best === null && darkO(x, yy)) best = yy; if (best === null) return null; let a = best, b = best; while (darkO(x, a - 1)) a--; while (darkO(x, b + 1)) b++; return [a, b]; };
  const mid = run(515, 730); hem.set(515, mid);
  for (const s of [-1, 1]) { let [a, b] = mid; for (let x = 515 + s; x > 405 && x < 625; x += s) { const r = run(x, (a + b) >> 1); if (!r) break; if (r[1] - r[0] > 14) { hem.set(x, null); break; } [a, b] = r; hem.set(x, r); } }
  const xs = [...hem].filter(([, v]) => v).map(([x]) => x), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = hem.get(x0)[1], y1 = hem.get(x1)[1];
  console.log('밑단', x0, hem.get(x0), '가운데', mid, x1, hem.get(x1));
  const hb = (x) => (x < x0 ? y0 : x > x1 ? y1 : hem.get(x)[1]);
  let moved = 0;
  for (let x = 300; x < 730; x++) { const h = hb(x);
    for (let y = h + 1; y < 745; y++) { const j = at(x, y); if (T.orig[j + 3] || T.mask[j + 3] || T.fixed[j + 3]) { for (const k of KS) { cp(T[k], j, S[k], j); clr(T[k], j); } moved++; } }
    // 티 쪽에 있어야 할 밑단 점(치마 층에 있던 것)
    if (x >= x0 && x <= x1) for (let y = 690; y <= h; y++) { const j = at(x, y); if (!T.orig[j + 3] && S.orig[j + 3]) for (const k of KS) cp(S[k], j, T[k], j); }
  }
  // 치마를 티 밑으로 24px 이어 줌 (줄 바로 아래 밝은 점 색으로, 티 안쪽만)
  for (let x = x0 + 5; x <= x1 - 5; x++) { const h = hb(x); let y = h + 1; while (y < h + 8 && !(S.mask[at(x, y) + 3] > 250)) y++; const j = at(x, y);
    for (let yy = y - 1; yy > h - 24; yy--) { const i = at(x, yy); if (yy <= h && T.orig[i + 3] < 250) continue; if (yy <= h) { cp(S.mask, j, S.mask, i); cp(S.orig, j, S.orig, i); clr(S.fixed, i); } } }
  // 떨어진 조각(팔 · 목 · 다리 선 부스러기) 지우기: 가장 큰 덩어리만
  for (const L of [T, S]) { const id = new Int32Array(W * H), sizes = [0]; const on = (p) => L.orig[p * 4 + 3] > 40; let n = 0;
    for (let p = 0; p < W * H; p++) if (on(p) && !id[p]) { n++; let c = 0; const st = [p]; id[p] = n; while (st.length) { const q = st.pop(); c++; for (const r of [q - 1, q + 1, q - W, q + W]) if (r >= 0 && r < W * H && on(r) && !id[r]) { id[r] = n; st.push(r); } } sizes.push(c); }
    console.log('덩어리', sizes.slice(1).sort((a, b) => b - a).slice(0, 8)); }
  for (const [n, L] of [['tee', T], ['skirt', S]]) for (const k of KS) await sharp(L[k], { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(OUT, `${n}_${k}.png`));
  console.log('옮긴 점', moved);
})();
