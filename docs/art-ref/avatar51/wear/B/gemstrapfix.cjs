// 반짝 폰 스트랩 손질(12/24 관리자): bags.cjs → pad.cjs 다음에 한 번.  node gemstrapfix.cjs
//   1) 폰(원본 사각형 underPoly 를 틀로 옮기고 3px 넓힘, 분홍 · 은 빼고) = 빛 줄까지 전부 fixed(색 바꿔도 안 변함)
//   2) 선: 폰 둘레 2.5px 띠 = 51 선 색(56,16,32), 구슬 · 하트의 진한 갈색 외곽(밝기 < 105, 분홍 음영은 빼고)도 51 선 색 쪽으로 → 갈색 선 없앰
//   3) 톱니: 앞 + under 합친 알파를 σ 0.8 로 흐린 뒤 다시 세워(0.5 기준 2.2배) 가장자리 매끈하게, 앞 · under 비율은 그대로
//   4) 엄지 위 폰 조각: 폰 칸에서 앞 · under 둘 다 있는 칸과 둘레 4칸이 under 인 외톨이 앞 칸 → 전부 under(엄지손톱 위 검은 점 = 이것)
//   back_ 은 같은 손질을 좌우 거울 자리로
const sharp = require('sharp'), path = require('path'), fs = require('fs'); const L = require('../C/line.cjs'); const D = path.join(__dirname, 'doll');
const W = 1024, H = 1686, N = W * H, OY = 150, LINE = [56, 16, 32];
const rd = async (f) => fs.existsSync(f) ? (await sharp(f).ensureAlpha().raw().toBuffer()) : Buffer.alloc(N * 4);
const sv = (f, b) => sharp(b, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D, f));
const lum = (d, j) => 0.3 * d[j] + 0.59 * d[j + 1] + 0.11 * d[j + 2];
(async () => { const e = { to: [236, 826], grip: [47, 62], k: 0.88, underPoly: [[3, 30], [55, 11], [100, 113], [45, 139]] }; /* bags.cjs ITEMS.gem_strap 과 같게 */ const P0 = e.underPoly.map(([x, y]) => [e.to[0] + (x - e.grip[0]) * e.k, e.to[1] + (y - e.grip[1]) * e.k + OY]);
  for (const back of [false, true]) { const P = back ? 'back_' : ''; const poly = back ? P0.map(([x, y]) => [W - 1 - x, y]) : P0;
    const inPoly = new Uint8Array(N); { const ys = poly.map((p) => p[1]); for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) { const xs = []; for (let i = 0; i < poly.length; i++) { const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % poly.length]; if ((y0 <= y && y < y1) || (y1 <= y && y < y0)) xs.push(x0 + ((y - y0) * (x1 - x0)) / (y1 - y0)); } xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.floor(xs[i]) - 3; x <= Math.ceil(xs[i + 1]) + 3; x++) if (x >= 0 && x < W) inPoly[y * W + x] = 1; } }
    const F = await rd(path.join(D, P + 'gem_strap_orig.png')), U = await rd(path.join(D, P + 'under_gem_strap_orig.png')), M = await rd(path.join(D, P + 'gem_strap_metal_orig.png')), MU = await rd(path.join(D, P + 'under_gem_strap_metal_orig.png'));
    const pinkish = (d, j) => d[j] - d[j + 2] > 50 && d[j] > 110; const silver = (d, j) => Math.max(d[j], d[j + 1], d[j + 2]) - Math.min(d[j], d[j + 1], d[j + 2]) < 25 && lum(d, j) > 150;
    // 4) 엄지 위 폰 조각 → under
    let moved = 0; for (let i = 0; i < N; i++) { if (!inPoly[i] || !F[i * 4 + 3]) continue; const both = U[i * 4 + 3] > 0; let lone = !both; if (lone) for (const q of [i - 1, i + 1, i - W, i + W]) if (!(U[q * 4 + 3] > 0)) { lone = false; break; } if (!both && !lone) continue; if (pinkish(F, i * 4)) continue; const a = Math.min(255, U[i * 4 + 3] + F[i * 4 + 3]); if (!U[i * 4 + 3]) F.copy(U, i * 4, i * 4, i * 4 + 3); U[i * 4 + 3] = a; F[i * 4 + 3] = 0; moved++; }
    // 3) 톱니: 합친 알파 매끈하게
    const A = new Float32Array(N); for (let i = 0; i < N; i++) A[i] = (F[i * 4 + 3] + U[i * 4 + 3]) / 255; const g = [0.0702, 0.1311, 0.1907, 0.2160, 0.1907, 0.1311, 0.0702]; const T1 = new Float32Array(N), T2 = new Float32Array(N);
    for (let y = 0; y < H; y++) for (let x = 3; x < W - 3; x++) { let s = 0; for (let k = -3; k <= 3; k++) s += A[y * W + x + k] * g[k + 3]; T1[y * W + x] = s; } for (let y = 3; y < H - 3; y++) for (let x = 0; x < W; x++) { let s = 0; for (let k = -3; k <= 3; k++) s += T1[(y + k) * W + x] * g[k + 3]; T2[y * W + x] = s; }
    for (let i = 0; i < N; i++) { const na = Math.max(0, Math.min(1, (T2[i] - 0.5) * 2.2 + 0.5)); if (!A[i]) { if (na > 0.05) { let best = -1; for (const q of [i - 1, i + 1, i - W, i + W, i - W - 1, i - W + 1, i + W - 1, i + W + 1]) if (A[q] > 0.5) { best = q; break; } const src = best >= 0 && U[best * 4 + 3] > F[best * 4 + 3] ? U : F; for (let c = 0; c < 3; c++) src[i * 4 + c] = LINE[c]; src[i * 4 + 3] = Math.round(255 * na); } continue; } const r = na / A[i]; F[i * 4 + 3] = Math.round(F[i * 4 + 3] * r); U[i * 4 + 3] = Math.round(U[i * 4 + 3] * r); }
    // 폰 칸(분홍 · 은 아닌 곳)
    const isPhone = new Uint8Array(N); for (let i = 0; i < N; i++) { if (!inPoly[i]) continue; for (const d of [F, U]) if (d[i * 4 + 3] > 20 && !pinkish(d, i * 4) && !silver(d, i * 4) && !M[i * 4 + 3] && !MU[i * 4 + 3]) isPhone[i] = 1; }
    // 2) 선 색
    const R = 2.5; for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) { const i = y * W + x; for (const d of [F, U]) { const j = i * 4; if (!d[j + 3]) continue; let w = 0;
        if (isPhone[i]) { let edge = false; for (let dy = -3; dy <= 3 && !edge; dy++) for (let dx = -3; dx <= 3 && !edge; dx++) { if (dx * dx + dy * dy > R * R) continue; if (!isPhone[(y + dy) * W + x + dx]) edge = true; } if (edge) w = 1; }
        else if (!pinkish(d, j)) { const l = lum(d, j); if (l < 105) w = Math.min(1, (105 - l) / 45); }
        if (w > 0) for (let c = 0; c < 3; c++) d[j + c] = Math.round(d[j + c] * (1 - w) + LINE[c] * w); } }
    // 1) 나누기: 구슬 · 하트 = mask(바탕 = 구슬 분홍 가운데값), 폰 = fixed
    const pk = []; for (let i = 0; i < N; i++) if (F[i * 4 + 3] > 250 && pinkish(F, i * 4) && lum(F, i * 4) > 80) pk.push(i); pk.sort((a, b) => lum(F, a * 4) - lum(F, b * 4)); const bi = pk[pk.length >> 1] * 4, base = [F[bi], F[bi + 1], F[bi + 2]];
    for (const [nm, d] of [[P + 'gem_strap', F], [P + 'under_gem_strap', U]]) { const { mask, gloss, fixed } = L.splitTone(Buffer.from(d), base); for (let i = 0; i < N; i++) if (isPhone[i] && d[i * 4 + 3]) { mask[i * 4 + 3] = 0; gloss[i * 4 + 3] = 0; d.copy(fixed, i * 4, i * 4, i * 4 + 4); }
      await sv(nm + '_orig.png', d); await sv(nm + '_mask.png', mask); await sv(nm + '_gloss.png', gloss); await sv(nm + '_fixed.png', fixed); }
    console.log(P || 'front', 'moved under', moved, 'base', base); } })();
