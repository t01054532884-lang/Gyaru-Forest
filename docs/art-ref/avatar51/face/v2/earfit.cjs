// 얼굴형마다 귀 다시 붙이기 — 기본 얼굴의 왼귀 그대로(모양 · 크기), 오른귀는 좌우 대칭(x → 1023 − x)
// 1) 기본 얼굴에서 귀 = 줄마다 얼굴 가운데 → 바깥으로 피부 · 윤곽선을 지난 바깥 점. 귀가 붙는 자리 = 윤곽선 바깥 끝 바로 옆
// 2) 얼굴형마다: 붙는 자리의 기울기를 그 얼굴 윤곽선 기울기에 맞춰 귀를 돌리고, 붙는 자리 전부가 윤곽선 밑으로 M px 들어가게 가로로 옮김
// 3) 귀를 얼굴 뒤에 깔고 그 위에 얼굴(귀 뺀)을 얹음. 기본 얼굴은 그대로. 원본은 face_base_<shape>_src_orig.png 로 한 번 보관
const path = require('path'), fs = require('fs'); const sharp = require('sharp'); const D2 = path.join(__dirname, '../doll2'), W = 1024, H = 1536, N = W * H;
const C = JSON.parse(fs.readFileSync(path.join(__dirname, '../config.json'), 'utf8')); const V = C.earFit || (C.earFit = { M: 4, Y0: 296, Y1: 420 });
const load = (f) => sharp(f).ensureAlpha().raw().toBuffer(); const lum = (b, j) => 0.299 * b[j * 4] + 0.587 * b[j * 4 + 1] + 0.114 * b[j * 4 + 2];
// 왼쪽 줄 하나 훑기: 윤곽선 바깥 끝 x(oe), 그 바깥 점들
// 윤곽선은 앞 T px 까지만(그보다 길면 바깥은 귀 안쪽 선)
const scan = (b, y) => { let st = 0, run = 0; for (let x = 512; x > 260; x--) { const j = y * W + x, a = b[j * 4 + 3]; if (st === 0) { if (a > 128 && lum(b, j) < 90) { st = 1; run = 1; } else if (a < 30) return { oe: x + 1, beyond: x }; } else if (st === 1) { if (!(a > 60 && lum(b, j) < 110) || run >= V.T) return { oe: x + 1, beyond: x }; run++; } } return { oe: -1, beyond: -1 }; };
const mirror = (b) => { const o = Buffer.alloc(N * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) b.copy(o, (y * W + (W - 1 - x)) * 4, (y * W + x) * 4, (y * W + x) * 4 + 4); return o; };
const fit = (pts) => { const n = pts.length; let sy = 0, sx = 0, syy = 0, sxy = 0; for (const [x, y] of pts) { sy += y; sx += x; syy += y * y; sxy += x * y; } const s = (n * sxy - sx * sy) / (n * syy - sy * sy); return s; };
(async () => {
  const def = await load(path.join(D2, 'face_base_default_orig.png'));
  // 기본 왼귀
  // 윤곽선 바깥 점 중 가장 큰 덩어리(알파 > 30, 8방향) = 귀. 붙는 자리 = 귀가 있는 줄의 윤곽선 바깥 끝 바로 옆
  const cand = new Uint8Array(N), oeRow = new Map(); for (let y = V.Y0; y < V.Y1; y++) { const { oe, beyond } = scan(def, y); if (beyond < 0) continue; oeRow.set(y, oe); for (let x = beyond; x > 260; x--) if (def[(y * W + x) * 4 + 3] > 30) cand[y * W + x] = 1; }
  let best = []; { const seen = new Uint8Array(N); for (let j = 0; j < N; j++) { if (!cand[j] || seen[j]) continue; const comp = [], st = [j]; seen[j] = 1; while (st.length) { const k = st.pop(); comp.push(k); for (const dy of [-1, 0, 1]) for (const dx of [-1, 0, 1]) { const q = k + dy * W + dx; if (q >= 0 && q < N && cand[q] && !seen[q]) { seen[q] = 1; st.push(q); } } } if (comp.length > best.length) best = comp; } }
  const ear = Buffer.alloc(N * 4), rows = new Set(); { const m = new Uint8Array(N); for (const k of best) m[k] = 1; for (let k = 0; k < N; k++) { if (!m[k] && !(def[k * 4 + 3] && def[k * 4 + 3] <= 30 && (m[k - 1] || m[k + 1] || m[k - W] || m[k + W]))) continue; def.copy(ear, k * 4, k * 4, k * 4 + 4); } for (const k of best) rows.add(Math.floor(k / W)); }
  const att = [...rows].sort((p, q) => p - q).map((y) => [oeRow.get(y) - 1, y]);
  const sA = fit(att), P = [att.reduce((t, p) => t + p[0], 0) / att.length, att.reduce((t, p) => t + p[1], 0) / att.length]; const yA0 = att[0][1], yA1 = att[att.length - 1][1];
  const rep = [`ear rows ${yA0}-${yA1} slope ${sA.toFixed(3)}`];
  for (const sh of ['slim', 'heart', 'square', 'baby']) { const f = path.join(D2, `face_base_${sh}_orig.png`), src = path.join(D2, `face_base_${sh}_src_orig.png`); if (!fs.existsSync(src)) fs.copyFileSync(f, src);
    let face = await load(src); const outer = new Map();
    // 귀 빼기: 그 얼굴의 귀가 있는 줄(윤곽선 바깥에 6px 넘게 남는 줄)에서만 윤곽선 앞 T px 바깥을 지움. 다른 줄(턱 대각선)은 손대지 않음
    const strip = (b) => { const ok = []; for (let y = V.Y0 - 10; y < V.Y1 + 10; y++) { const { oe, beyond } = scan(b, y); if (oe > 0) outer.set(y, oe); let n = 0; if (beyond >= 0) for (let x = beyond; x > 260; x--) if (b[(y * W + x) * 4 + 3] > 30) n++; if (n > 6 && y >= yA0 - 4 && y <= yA1 + 4) ok.push(y); } if (!ok.length) return; const y0 = ok[0], y1 = ok[ok.length - 1]; for (let y = y0; y <= y1; y++) { const { beyond } = scan(b, y); if (beyond < 0) continue; for (let x = beyond; x > 260; x--) b[(y * W + x) * 4 + 3] = 0; } };
    // 왼쪽: 귀 빼기(얼굴만). 오른쪽은 뒤집어서 같은 방법
    strip(face); let fm = mirror(face); const outerL = new Map(outer); outer.clear(); strip(fm); face = mirror(fm);
    const sB = fit(att.map(([, y]) => [outerL.get(y), y])); const d = Math.atan(sB) - Math.atan(sA), cs = Math.cos(d), sn = Math.sin(d);
    const rot = ([x, y]) => [P[0] + (x - P[0]) * cs + (y - P[1]) * sn, P[1] - (x - P[0]) * sn + (y - P[1]) * cs];
    let dx = -1e9, why = ""; for (const p of att) { const [x, y] = rot(p); const o = outerL.get(Math.round(y)); if (o !== undefined && o + V.M - x > dx) { dx = o + V.M - x; why = `${p[1]}:${p[0]}->${x.toFixed(1)},o${o}`; } } if (process.env.DBG) console.log(sh, why);
    // 돌리고 옮긴 귀(겹선형, 미리 곱한 알파)
    const E = Buffer.alloc(N * 4); for (let Y = V.Y0 - 30; Y < V.Y1 + 30; Y++) for (let X = 280; X < 470; X++) { const u = X - dx - P[0], v = Y - P[1]; const sx = P[0] + u * cs - v * sn, sy = P[1] + u * sn + v * cs; const x0 = Math.floor(sx), y0 = Math.floor(sy), fx = sx - x0, fy = sy - y0; let r = 0, g = 0, bl = 0, a = 0; for (const [ox, oy, w] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]]) { const j = ((y0 + oy) * W + x0 + ox) * 4, al = ear[j + 3] / 255 * w; r += ear[j] * al; g += ear[j + 1] * al; bl += ear[j + 2] * al; a += al; } if (a > 0.01) { const j = (Y * W + X) * 4; E[j] = r / a; E[j + 1] = g / a; E[j + 2] = bl / a; E[j + 3] = Math.round(a * 255); } }
    const Er = mirror(E); const out = Buffer.alloc(N * 4);
    for (let j = 0; j < N; j++) { let r = 0, g = 0, b = 0, a = 0; for (const L of [E, Er, face]) { const la = L[j * 4 + 3] / 255; if (!la) continue; r = L[j * 4] * la + r * (1 - la); g = L[j * 4 + 1] * la + g * (1 - la); b = L[j * 4 + 2] * la + b * (1 - la); a = la + a * (1 - la); } if (a > 0) { out[j * 4] = Math.round(r / a); out[j * 4 + 1] = Math.round(g / a); out[j * 4 + 2] = Math.round(b / a); out[j * 4 + 3] = Math.round(a * 255); } }
    // r,g,b 위에서 미리 곱한 값으로 섞었으니 a 로 나눠 되돌림
    await sharp(out, { raw: { width: W, height: H, channels: 4 } }).png().toFile(f); rep.push(`${sh} turn ${(d * 180 / Math.PI).toFixed(1)}° dx ${dx.toFixed(1)}`); }
  fs.writeFileSync(path.join(__dirname, '../config.json'), JSON.stringify(C, null, 1)); console.log(rep.join('\n'));
})();
