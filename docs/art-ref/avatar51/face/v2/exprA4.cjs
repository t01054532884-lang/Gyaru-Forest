// 표정 4종(A4-expr4: 윙크 · 활짝 웃음 / 당황 · 심쿵)을 기본 얼굴에 얹는 부품으로 — 눈 · 눈썹 · 입만(볼터치 · 코 · 얼굴선은 바탕 층 그대로)
// 자리: 당황 칸의 두 홍채 가운데 → 기본 눈(509.5 ± 61.5, y360). 네 칸은 같은 배치라 같은 변환. 눈은 홍채 넓이가 기본 눈과 같게 눈 가운데 기준으로 한 번 더 줄임
//      눈썹 · 입은 무표정 칸(심쿵 눈썹 · 심쿵 입)의 가운데를 기본 brows · mouth 가운데에 맞춘 만큼 위아래로 옮김
// 알파: 칸의 피부색과의 색 거리(눈썹 · 눈 [30,70], 입 [14,40]) → 피부를 뺀 색으로 되돌림. 머리 윤곽선(가장 큰 어두운 덩어리) · 코 점 · 작은 조각은 뺌
// 출력: doll2/expr_<name>_orig.png(눈썹 · 입), doll2/expr_<name>_eyes_orig.png(A4 눈 — expreyes.cjs 가 심쿵 하트만 쓰고 기본 눈으로 덮어씀)
const path = require('path'), fs = require('fs'); const sharp = require('sharp'); const D2 = path.join(__dirname, '../doll2'), W = 1024, H = 1536, N = W * H;
const C = JSON.parse(fs.readFileSync(path.join(__dirname, '../config.json'), 'utf8'));
const V = C.exprA4 || (C.exprA4 = { src: 'gpt/hf/A4-expr4.webp', cellD: [799, 684], cells: { wink: [0, 0], laugh: [1, 0], panic: [0, 1], heart: [1, 1] }, irisA4: [[508, 1078], [741, 1077]], eyeC: [[448, 360], [571, 360]],
  zones: { brow: [370, 880, 880, 1005], eye: [350, 1005, 900, 1140], mouth: [540, 1150, 710, 1265] }, nose: [600, 1105, 650, 1150], ramp: { brow: [30, 70], eye: [30, 70], mouth: [14, 40] }, minPiece: 25, skinBox: [560, 830, 690, 890] });
const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
(async () => { const { data: A, info } = await sharp(path.join(__dirname, '../..', V.src)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const AW = info.width, AH = info.height;
  const [p0, p1] = V.irisA4, k = (V.eyeC[1][0] - V.eyeC[0][0]) / Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), ac = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2], dc = [(V.eyeC[0][0] + V.eyeC[1][0]) / 2, V.eyeC[0][1]];
  // 기본 눈 홍채 넓이(분홍 점 수, 한쪽)
  const pinkN = (b, w, h, box) => { let n = 0; for (let y = box[1]; y < box[3]; y++) for (let x = box[0]; x < box[2]; x++) { const j = (y * w + x) * 4; if (b[j + 3] > 128 && b[j] > 120 && b[j] - b[j + 1] > 60 && b[j + 2] > b[j + 1] + 10) n++; } return n; };
  const ed = await sharp(path.join(D2, 'eyes_default_orig.png')).ensureAlpha().raw().toBuffer(); const defIris = pinkN(ed, W, H, [380, 300, 512, 420]);
  const cellIris = pinkN(A, AW, AH, [p0[0] - 60, p0[1] - 45, p0[0] + 60, p0[1] + 45]) * k * k; const es = Math.sqrt(defIris / cellIris);
  const parts = {}; // name → { zone: Float32 alpha + rgb at A4 coords (panic-frame) }
  for (const [name, [qx, qy]] of Object.entries(V.cells)) { const ox = V.cellD[0] * qx, oy = V.cellD[1] * (qy - 1); const at = (x, y) => ((y + oy) * AW + x + ox) * 4;
    const sk = [[], [], []]; for (let y = V.skinBox[1]; y < V.skinBox[3]; y++) for (let x = V.skinBox[0]; x < V.skinBox[2]; x++) { const j = at(x, y); for (let q = 0; q < 3; q++) sk[q].push(A[j + q]); } const S = sk.map((a) => a.sort((p, q) => p - q)[a.length >> 1]);
    // 머리 윤곽선: 칸의 불투명한 실루엣 가장자리에서 band px 안쪽 띠(속눈썹 끝이 윤곽선에 닿아 있어 덩어리로는 못 나눔)
    const isHead = (x, y) => { for (let d = 1; d <= V.band; d++) for (const [ex, ey] of [[d, 0], [-d, 0], [0, d], [0, -d], [d, d], [-d, d], [d, -d], [-d, -d]]) { const xx = x + ex + ox, yy = y + ey + oy; if (xx < 0 || yy < 0 || xx >= AW || yy >= AH || A[(yy * AW + xx) * 4 + 3] < 128) return true; } return false; };
    // 귀 쪽 얼굴 윤곽선: 줄마다 바깥에서 안으로 처음 나오는 어두운 점부터 olW px(속눈썹이 붙어 있어도 윤곽선 굵기만큼만)
    // 얼굴 윤곽선 따라가기: 위(눈썹 줄, 깨끗한 곳)에서 시작해 줄마다 바깥 · 안쪽 끝이 앞 줄에서 몇 px 안에 있는 어두운 줄만 윤곽선으로.
    // 속눈썹이 붙어도 안쪽 끝은 앞 줄 + 2px · 바깥 끝 + olT 까지만, 귀 선이 바깥에 붙어도 바깥 끝은 앞 줄 − 2px 까지만. 지우는 칸 = 바깥 − 3 ~ 안쪽 + 3
    const olX = new Map(); for (const dir of [1, -1]) { const dk = (x, y) => { const j = ((y + oy) * AW + x + ox) * 4; return A[j + 3] > 128 && lum(A[j], A[j + 1], A[j + 2]) < 120; };
      const y0 = 870; let xo = dir > 0 ? 340 : 905; while (!dk(xo, y0)) xo += dir; let xi = xo; while (dk(xi + dir, y0)) xi += dir; let po = xo, pi = xi;
      for (let y = y0; y < 1270; y++) { let lo = null, hi = null; for (let x = po - 3 * dir; (x - (pi + 3 * dir)) * dir <= 0; x += dir) if (dk(x, y)) { if (lo === null) lo = x; hi = x; }
        if (lo !== null) { let rl = lo; while (dk(rl - dir, y) && Math.abs(rl - lo) < 40) rl -= dir; const fat = Math.abs(hi - rl) > V.olT; /* 바깥에 귀 선이 붙어 굵으면 바깥 끝은 안 움직임 */ const lo2 = fat ? Math.max(lo * dir, po * dir) * dir : lo; const no = (lo2 - (po - 2 * dir)) * dir < 0 ? po - 2 * dir : lo2; let ni = hi; if ((ni - (pi + 2 * dir)) * dir > 0) ni = pi + 2 * dir; if ((ni - (no + V.olT * dir)) * dir > 0) ni = no + V.olT * dir; po = no; pi = ni; } else { po += 0; }
        const e = olX.get(y) || [null, null]; e[dir > 0 ? 0 : 1] = dir > 0 ? [po - 3, pi + 3] : [pi - 3, po + 3]; olX.set(y, e); } }
    const isOL = (x, y) => { const o = olX.get(y); if (!o) return false; const [L, R] = o; return (L && x <= L[1]) || (R && x >= R[0]); };
    parts[name] = {}; for (const [zn, z] of Object.entries(V.zones)) { const zw = z[2] - z[0], zh = z[3] - z[1], a = new Float32Array(zw * zh), rgb = new Float32Array(zw * zh * 3); const [lo, hi] = V.ramp[zn];
      for (let y = 0; y < zh; y++) for (let x = 0; x < zw; x++) { const X = z[0] + x, Y = z[1] + y; if (isHead(X, Y) || isOL(X, Y)) continue; if (X >= V.nose[0] && X < V.nose[2] && Y >= V.nose[1] && Y < V.nose[3]) continue; const j = at(X, Y); const p = [A[j], A[j + 1], A[j + 2]]; const d = Math.hypot(p[0] - S[0], p[1] - S[1], p[2] - S[2]); let al = Math.max(0, Math.min(1, (d - lo) / (hi - lo))); { const o = olX.get(Y); if (o) { const [Lb, Rb] = o; let dd = 1e9; if (Lb) dd = Math.min(dd, X - Lb[1]); if (Rb) dd = Math.min(dd, Rb[0] - X); if (dd < V.feather) al *= Math.max(0, dd / V.feather); } } /* 윤곽선을 뺀 자리 옆은 부드럽게(속눈썹 끝이 각지게 잘리지 않게) */ if (!al) continue; const i = y * zw + x; a[i] = al; for (let q = 0; q < 3; q++) rgb[i * 3 + q] = Math.max(0, Math.min(255, (p[q] - (1 - al) * S[q]) / al)); }
      // 작은 조각 지움
      { const lb = new Int32Array(zw * zh).fill(-1); for (let i = 0; i < zw * zh; i++) { if (a[i] < 0.3 || lb[i] >= 0) continue; const st = [i], px = []; lb[i] = 1; while (st.length) { const q = st.pop(); px.push(q); const x = q % zw; for (const r of [x > 0 ? q - 1 : -1, x < zw - 1 ? q + 1 : -1, q - zw, q + zw]) if (r >= 0 && r < zw * zh && a[r] >= 0.3 && lb[r] < 0) { lb[r] = 1; st.push(r); } } if (px.length < V.minPiece) for (const q of px) a[q] = 0; } for (let i = 0; i < zw * zh; i++) if (a[i] < 0.3 && lb[i] < 0) { let nb = false; const x = i % zw; for (const r of [x > 0 ? i - 1 : -1, x < zw - 1 ? i + 1 : -1, i - zw, i + zw]) if (r >= 0 && r < zw * zh && lb[r] >= 0 && a[r] >= 0.3) nb = true; if (!nb) a[i] = 0; } }
      parts[name][zn] = { z, zw, zh, a, rgb, S }; } }
  // 눈썹 · 입 위아래 맞춤: 심쿵 칸
  const cen = (P) => { let s = 0, sy = 0; for (let i = 0; i < P.zw * P.zh; i++) { s += P.a[i]; sy += P.a[i] * (P.z[1] + Math.floor(i / P.zw)); } return sy / s; };
  const toD = (x, y) => [dc[0] + (x - ac[0]) * k, dc[1] + (y - ac[1]) * k]; const bD = await sharp(path.join(D2, 'brows_orig.png')).ensureAlpha().raw().toBuffer(), mD = await sharp(path.join(D2, 'mouth_orig.png')).ensureAlpha().raw().toBuffer();
  const cenL = (b) => { let s = 0, sy = 0; for (let j = 0; j < N; j++) { const a = b[j * 4 + 3]; s += a; sy += a * Math.floor(j / W); } return sy / s; };
  const dyB = cenL(bD) - toD(0, cen(parts.heart.brow))[1], dyM = cenL(mD) - toD(0, cen(parts.heart.mouth))[1];
  // 그리기: 도안 칸 → 인형 좌표(겹선형)
  const rep = [`k ${k.toFixed(4)} eyeScale ${es.toFixed(3)} browDy ${dyB.toFixed(1)} mouthDy ${dyM.toFixed(1)}`];
  for (const name of Object.keys(V.cells)) { const all = Buffer.alloc(N * 4), eyes = Buffer.alloc(N * 4);
    for (const [zn, P] of Object.entries(parts[name])) { const dy = zn === 'brow' ? dyB : zn === 'mouth' ? dyM : 0; const [dx0, dy0] = toD(P.z[0], P.z[1]), [dx1, dy1] = toD(P.z[2], P.z[3]);
      for (let Y = Math.floor(dy0 + dy) - 8; Y <= Math.ceil(dy1 + dy) + 8; Y++) for (let X = Math.floor(dx0) - 8; X <= Math.ceil(dx1) + 8; X++) { let x = X, y = Y - dy; if (zn === 'eye') { const c = V.eyeC[X < dc[0] ? 0 : 1]; x = c[0] + (X - c[0]) / es; y = c[1] + (Y - c[1]) / es; }
        const sx = (x - dc[0]) / k + ac[0] - P.z[0], sy = (y - dc[1]) / k + ac[1] - P.z[1]; const x0 = Math.floor(sx), y0 = Math.floor(sy), fx = sx - x0, fy = sy - y0; let a = 0, r = 0, g = 0, b = 0;
        for (const [ox, oy, w] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]]) { const xx = x0 + ox, yy = y0 + oy; if (xx < 0 || yy < 0 || xx >= P.zw || yy >= P.zh) continue; const i = yy * P.zw + xx, al = P.a[i] * w; a += al; r += P.rgb[i * 3] * al; g += P.rgb[i * 3 + 1] * al; b += P.rgb[i * 3 + 2] * al; }
        if (a < 0.02) continue; const j = (Y * W + X) * 4; for (const B of zn === 'eye' ? [eyes] : [all]) { const ba = B[j + 3] / 255, oa = a + ba * (1 - a); B[j] = Math.round((r + B[j] * ba * (1 - a)) / oa); B[j + 1] = Math.round((g + B[j + 1] * ba * (1 - a)) / oa); B[j + 2] = Math.round((b + B[j + 2] * ba * (1 - a)) / oa); B[j + 3] = Math.round(oa * 255); } } }
    // 눈 칸의 외딴 조각(속눈썹 끝이 윤곽선에 붙어 있던 자리 · 귀 선 조각) 지움: 알파 > 0.3 덩어리 중 postMin px 미만, 그 둘레 1px 반투명도 같이
    for (const B of [all, eyes]) { const m = new Uint8Array(N), lb = new Int32Array(N).fill(-1); for (let y = 300; y < 410; y++) for (let x = 340; x < 690; x++) if (eyes[(y * W + x) * 4 + 3] > 76) m[y * W + x] = 1; const kill = new Uint8Array(N);
      for (let j = 0; j < N; j++) { if (!m[j] || lb[j] >= 0) continue; const st = [j], px = []; lb[j] = 1; while (st.length) { const q = st.pop(); px.push(q); for (const dy of [-1, 0, 1]) for (const dx of [-1, 0, 1]) { const r = q + dy * W + dx; if (m[r] && lb[r] < 0) { lb[r] = 1; st.push(r); } } } if (px.length < V.postMin) for (const q of px) for (const dy of [-1, 0, 1]) for (const dx of [-1, 0, 1]) kill[q + dy * W + dx] = 1; }
      for (let y = 300; y < 410; y++) for (let x = 340; x < 690; x++) { const j = y * W + x; if (kill[j] && eyes[j * 4 + 3]) B[j * 4 + 3] = 0; } }
    await sharp(all, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D2, `expr_${name}_orig.png`)); await sharp(eyes, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D2, `expr_${name}_eyes_orig.png`)); }
  fs.writeFileSync(path.join(__dirname, '../config.json'), JSON.stringify(C, null, 1)); console.log(rep.join('\n'));
})();
