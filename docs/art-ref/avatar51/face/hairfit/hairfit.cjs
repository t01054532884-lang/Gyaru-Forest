// 머리 크기 맞추기(12/24 제작자: updo 기준) — node hairfit.cjs <style,...>  → face/hairfit/doll2/<층>_orig.png (원본 face/doll2 는 그대로)
//   한 머리의 모든 층(hair_front · hair_back · hair_shade · back_hair, 번은 hair_behind 까지)을 같은 워프로 옮김
//   세로: 맨 위 T0 → T1(updo 두피 ≈ 97), y ≤ YA 는 일정 배율, YA~YB 에서 부드럽게 1로(YB 아래 = 앞머리 끝 · 눈 · 얼굴 그대로)
//   가로: 정수리 줄(y < 230)은 512 기준 SC 배율, 얼굴 줄(y > 300)은 |x−512| ≤ H 그대로 + 바깥(옆머리)만 SB 배율, 어깨 아래(Y0~Y1)에서 다시 1
//   묶음(TIED 칸)은 크기 그대로 두피와 같이 내려옴(칸 안 가중치 = 1 → 세로 이동만)
//   줄어든 곳의 선은 줄어든 만큼 다시 굵게(배율 < 0.9 인 방향으로 어두운 선을 r px 넓힘) → 선 5~6px 유지
const fs = require('fs'), path = require('path'), sharp = require('sharp'); const W = 1024, H = 1536, N = W * H;
const SRC = path.join(__dirname, '../doll2'), OUT = path.join(__dirname, 'doll2'); fs.mkdirSync(OUT, { recursive: true });
const P = {
  wolf: { T0: 9, SC: 0.84, SB: 0.56 },
  long: { T0: 8, SC: 0.84, SB: 0.52 },
  bob: { T0: 8, SC: 0.84, SB: 0.55 },
  hime: { T0: 63, SC: 0.92, SB: 0.79 },
  mori_curl: { T0: 8, SC: 0.86, SB: 0.69 },
  // 묶은 머리: TIED = [x0, y0, x1, y1, 묶은 자리 x, y, 가장자리 폭] — 칸 안은 묶은 자리와 같이 옮김(크기 그대로)
  '': { T0: 80, SC: 1, SB: 1, TIED: [[250, 8, 425, 205, 340, 130, 24], [560, 8, 778, 205, 670, 130, 24]] },
  twin: { T0: 8, SC: 0.86, SB: 0.72, TIED: [[180, 20, 300, 1536, 320, 85, 90], [724, 20, 850, 1536, 704, 85, 90]] },
  two_side_up: { T0: 8, SC: 0.86, SB: 0.71, TIED: [[200, 55, 330, 270, 322, 130, 60, 260], [694, 55, 820, 270, 690, 130, 60, 260]] },
  // updo = 기준: 크기 그대로(속눈썹 끝 자리만 옮김)
  updo: { T0: 97, SC: 1, SB: 1 },
  // 좌우가 다른 머리: SBL · SBR 따로
  side_pony: { T0: 18, SC: 0.86, SBL: 0.82, SBR: 0.56 },
  side_wave: { T0: 61, SC: 0.9, SBL: 0.91, SBR: 0.46, GAPR: [385, 540, 22] },
  high_pony: { T0: 72, SC: 0.95, SBL: 0.8, SBR: 1, TIED: [[440, 0, 655, 92, 545, 82, 22], [655, 40, 830, 1536, 650, 95, 26]] },
};
const DEF = { T1: 97, YA: 270, YB: 340, H: 148, Y0: 430, Y1: 640 };
const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
function fwd(o, x, y) { // 원본 (x,y) → 새 자리
  const c = (o.T1 - o.T0) / (o.YB - o.YA) * 2 / ((o.YB - o.YA) + 2 * (o.YA - o.T0)) * (o.YB - o.YA); // 위쪽 일정 이동 기울기
  let dy; if (y >= o.YB) dy = 0; else if (y >= o.YA) dy = c * (o.YB - y) ** 2 / (2 * (o.YB - o.YA)); else dy = c * (o.YB - o.YA) / 2 + c * (o.YA - y);
  const d = Math.abs(x - 512), sg = x < 512 ? -1 : 1, SBs = sg < 0 ? (o.SBL ?? o.SB) : (o.SBR ?? o.SB), Hs = sg < 0 ? (o.HL ?? o.H) : (o.HR ?? o.H); const wv = 1 - ss(230, 300, y); const sb = 1 - (1 - SBs) * (1 - ss(o.Y0, o.Y1, y));
  const gp = sg < 0 ? o.GAPL : o.GAPR; /* GAP = [y0, y1, px]: 볼 옆 틈 줄이기 — 이 줄들만 옆머리를 얼굴 쪽으로 px 만큼 */ const gs = gp ? gp[2] * Math.min(ss(gp[0] - 40, gp[0], y), 1 - ss(gp[1], gp[1] + 60, y)) * ss(Hs, Hs + 110, d) : 0;
  const fl = (d <= Hs ? d : Hs + (d - Hs) * sb) - gs, fc = d * o.SC; let nd = wv * fc + (1 - wv) * fl;
  /* 속눈썹 끝 보이게(12/24): 눈 줄(y 275~395)만 옆머리 안쪽 선을 바깥으로 LS px — 얼굴 구멍 쪽을 늘리고 그 바깥 머리를 조금 눌러 받음 */ const LS = sg < 0 ? o.LASHL : o.LASHR; if (LS) { const [s, dA] = LS, rw = ss(275, 305, y) * (1 - ss(345, 395, y)); nd += s * rw * ss(dA, dA + 50, nd) * (1 - ss(dA + 50, dA + 170, nd)); }
  let X = 512 + sg * nd, Y = y + dy;
  for (const t of o.TIED || []) { const [x0, y0, x1, y1, ax, ay, fe = 30, feB = fe] = t; const w = Math.min(ss(x0 - fe, x0, x), 1 - ss(x1, x1 + fe, x), ss(y0 - fe, y0, y), 1 - ss(y1, y1 + feB, y)); /* feB = 아래쪽 가장자리 폭(묶음 아래 머리를 길게 같이 내림) */ if (w <= 0) continue; const A = fwd({ ...o, TIED: [] }, ax, ay); X = X * (1 - w) + (x + A[0] - ax) * w; Y = Y * (1 - w) + (y + A[1] - ay) * w; }
  return [X, Y];
}
function invMap(o) { const S = 4, gw = W / S + 1, gh = H / S + 1, mx = new Float32Array(gw * gh), my = new Float32Array(gw * gh);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const tx = i * S, ty = j * S; let sx = tx, sy = ty; for (let it = 0; it < 30; it++) { const [fx, fy] = fwd(o, sx, sy); sx += (tx - fx) * 0.8; sy += (ty - fy) * 0.8; } mx[j * gw + i] = sx; my[j * gw + i] = sy; }
  return (x, y) => { const i = Math.min(gw - 2, Math.floor(x / S)), j = Math.min(gh - 2, Math.floor(y / S)), u = x / S - i, v = y / S - j; const L = (m) => (m[j * gw + i] * (1 - u) + m[j * gw + i + 1] * u) * (1 - v) + (m[(j + 1) * gw + i] * (1 - u) + m[(j + 1) * gw + i + 1] * u) * v; return [L(mx), L(my)]; }; }
function sample(b, x, y) { const x0 = Math.floor(x), y0 = Math.floor(y), u = x - x0, v = y - y0, r = [0, 0, 0, 0];
  for (const [dx, dy, w] of [[0, 0, (1 - u) * (1 - v)], [1, 0, u * (1 - v)], [0, 1, (1 - u) * v], [1, 1, u * v]]) { const xx = x0 + dx, yy = y0 + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H || !w) continue; const j = (yy * W + xx) * 4, a = b[j + 3] / 255 * w; r[0] += b[j] * a; r[1] += b[j + 1] * a; r[2] += b[j + 2] * a; r[3] += a; }
  return r[3] > 0 ? [r[0] / r[3], r[1] / r[3], r[2] / r[3], r[3] * 255] : [0, 0, 0, 0]; }
const LINEV = 100, LW = 6;
const LASH_D = 158; // 속눈썹 끝 x 360 / 659 (eyes_default) + 6px 여유
async function lashNeed(o, src) { const fr = await sharp(src).ensureAlpha().raw().toBuffer(); const res = {}; for (const sg of [-1, 1]) { let dmin = 1e9; for (let y = 316; y <= 336; y += 2) for (let x = 512; x > 0 && x < W; x += sg * 0 + (sg < 0 ? -1 : 1)) { if (Math.abs(x - 512) < 60) continue; if (fr[(y * W + x) * 4 + 3] > 128) { const [X] = fwd({ ...o, LASHL: 0, LASHR: 0 }, x, y); dmin = Math.min(dmin, Math.abs(X - 512)); break; } } res[sg] = dmin; } return res; }
async function one(style) { const o = { ...DEF, ...P[style] }; if (!P[style]) throw new Error("값 없음: " + style);
  { const ln = await lashNeed(o, path.join(SRC, 'hair_front' + (style ? '_' + style : '') + '_orig.png')); for (const [sg, k] of [[-1, 'LASHL'], [1, 'LASHR']]) if (o.lashFit && o[k] === undefined && ln[sg] < LASH_D) /* 기본은 끔: 머리를 밀면 찢어지거나 불룩해짐 → eyes_over 를 모든 머리 위에 그리는 쪽 권장 */ o[k] = [LASH_D - ln[sg], ln[sg] - 45]; o.lash = ln; } const inv = invMap(o);
  // 원본 칸마다 배율(가로 sx, 세로 sy) = 앞으로 사상의 미분 → 줄어드는 만큼 원본 선을 미리 넓힘(워프 뒤 6px)
  const RX = new Uint8Array(N), RY = new Uint8Array(N); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const [p0, q0] = fwd(o, x, y), [p] = fwd(o, x + 1, y), [, q] = fwd(o, x, y + 1); const sx = Math.abs(p - p0), sy = q - q0; RX[y * W + x] = sx < 0.92 ? Math.round(LW * (1 - sx) / sx / 2) : 0; RY[y * W + x] = sy < 0.92 ? Math.round(LW * (1 - sy) / sy / 2) : 0; }
  let fold = 0, jmin = 9; for (let y = 0; y < 900; y += 2) for (let x = 100; x < 924; x += 2) { const [a0, b0] = fwd(o, x, y), [a1, b1] = fwd(o, x + 1, y), [a2, b2] = fwd(o, x, y + 1); const J = (a1 - a0) * (b2 - b0) - (a2 - a0) * (b1 - b0); jmin = Math.min(jmin, J); if (J <= 0.05) fold++; }
  const sfx = style ? '_' + style : ''; const names = ['hair_front', 'hair_back', 'hair_shade', 'back_hair'].map((n) => n + sfx).concat(style ? [] : ['hair_behind']); const rep = {};
  for (const nm of names) { const f = path.join(SRC, nm + '_orig.png'); if (!fs.existsSync(f)) continue; const src0 = await sharp(f).ensureAlpha().raw().toBuffer(); const src = Buffer.from(src0); const dark = (k) => src0[k * 4 + 3] > 160 && Math.max(src0[k * 4], src0[k * 4 + 1], src0[k * 4 + 2]) < LINEV; let nAdd = 0;
    for (let y = 4; y < H - 4; y++) for (let x = 4; x < W - 4; x++) { const k = y * W + x; if (src0[k * 4 + 3] < 128 || dark(k)) continue; const rx = RX[k], ry = RY[k]; if (!rx && !ry) continue; let hit = -1, best = 1e9; for (let t = 1; t <= rx; t++) for (const q of [k - t, k + t]) if (dark(q) && t < best) { best = t; hit = q; } for (let t = 1; t <= ry; t++) for (const q of [k - t * W, k + t * W]) if (dark(q) && t < best) { best = t; hit = q; } if (hit >= 0) { for (let ch = 0; ch < 3; ch++) src[k * 4 + ch] = src0[hit * 4 + ch]; nAdd++; } }
    const o2 = Buffer.alloc(N * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const [a, b] = inv(x, y); const px = sample(src, a, b); const j = (y * W + x) * 4; for (let c = 0; c < 4; c++) o2[j + c] = Math.round(px[c]); }
    /* 끝 외곽선 다듬기(12/24 관리자: updo 앞머리 끝 노란 점 · 끊김): ① 바깥 8px 안의 칠 칸 중 네 방향 모두 칠 길이 ≤ 2 인 가는 칸 → 선 색 ② 바깥 가장자리 반투명 칸이 밝으면 선 색(알파 그대로) */ let tipN = 0; { const isFill = (k) => o2[k * 4 + 3] >= 128 && Math.max(o2[k * 4], o2[k * 4 + 1], o2[k * 4 + 2]) >= LINEV, isLn = (k) => o2[k * 4 + 3] >= 128 && !isFill(k), tr = (k) => o2[k * 4 + 3] < 128; const near = new Uint8Array(N); for (let y = 8; y < H - 8; y++) for (let x = 8; x < W - 8; x++) { const k = y * W + x; if (!tr(k)) continue; for (let dy = -8; dy <= 8; dy += 2) for (let dx = -8; dx <= 8; dx += 2) near[k + dy * W + dx] = 1; }
      const run = (k, st) => { let n = 1; for (let t = 1; t < 4 && isFill(k + st * t); t++) n++; for (let t = 1; t < 4 && isFill(k - st * t); t++) n++; return n; }; const fix = []; for (let y = 8; y < H - 8; y++) for (let x = 8; x < W - 8; x++) { const k = y * W + x; if (isFill(k)) { let nl = 0; for (const s of [1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1]) if (isLn(k + s)) nl++; if (nl >= 6) { fix.push(k); continue; } } /* ③ 선 속 밝은 점(8칸 중 6칸 이상이 선) */ if (!near[k]) continue; if (isFill(k) && run(k, 1) <= 2 && run(k, W) <= 2 && run(k, W + 1) <= 2 && run(k, W - 1) <= 2) fix.push(k); else if (o2[k * 4 + 3] > 0 && o2[k * 4 + 3] < 250 && Math.max(o2[k * 4], o2[k * 4 + 1], o2[k * 4 + 2]) >= LINEV) fix.push(k); }
      for (const k of fix) { let q = -1; for (let t = 1; t <= 3 && q < 0; t++) for (const s of [1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1]) if (isLn(k + s * t)) { q = k + s * t; break; } if (q >= 0) { for (let c = 0; c < 3; c++) o2[k * 4 + c] = o2[q * 4 + c]; tipN++; } } }
    /* 흐린 점 지우기: 알파 < 128 인데 2px 안에 알파 ≥ 128 이 없는 칸(리샘플 찌꺼기) */ { const al = new Uint8Array(N); for (let k = 0; k < N; k++) al[k] = o2[k * 4 + 3]; for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { const k = y * W + x, v = al[k]; if (!v || v >= 128) continue; let ok = false; for (let dy = -2; dy <= 2 && !ok; dy++) for (let dx = -2; dx <= 2; dx++) if (al[k + dy * W + dx] >= 128) { ok = true; break; } if (!ok) o2[k * 4 + 3] = 0; } }
    await sharp(o2, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(OUT, nm + '_orig.png')); rep[nm] = nAdd + '/끝' + tipN; }
  const fr = await sharp(path.join(OUT, 'hair_front' + sfx + '_orig.png')).ensureAlpha().raw().toBuffer(); const AL = (x, y) => fr[(y * W + x) * 4 + 3] > 128; let top = -1; for (let y = 0; y < H && top < 0; y++) for (let x = 0; x < W; x++) if (AL(x, y)) { top = y; break; } const sp = (y) => { let l = -1, r2 = -1; for (let x = 0; x < W; x++) if (AL(x, y)) { if (l < 0) l = x; r2 = x; } return [l, r2, r2 - l + 1]; };
  console.log(style || 'bun', 'top', top, 'top@512', (() => { for (let y = 0; y < H; y++) if (AL(512, y)) return y; })(), 'y300', sp(300).join('/'), 'lash', JSON.stringify([o.LASHL?.[0]?.toFixed(0) || 0, o.LASHR?.[0]?.toFixed(0) || 0]), 'fold', fold, 'jmin', jmin.toFixed(2), JSON.stringify(rep)); }
(async () => { for (const s of process.argv[2].split(',')) await one(s === 'bun' ? '' : s); })();
module.exports = { fwd, P, DEF };
