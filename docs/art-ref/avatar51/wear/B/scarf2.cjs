// 머플러 3종 2차(12/24) — fitC → pad 다음에: node scarf2.cjs  (neck.cjs post 대신)
//   앞(check_scarf · fur_muffler · fur_scarf): 목 칸(x 485~542)은 앞 말림 윗선(구멍 아래)까지, 바깥은 턱 밑 높이에서 둥근 어깨로 자름 → 뿔 · 안쪽 띠 · 살 구멍 없앰
//     자른 자리에는 선(2.2px)을 새로 그음, 4배 SDF 로 모서리 둥글게. fur_scarf 는 두 자락 사이 끈 · 집게를 위아래 줄로 메워 지움
//   뒤(back_*): 앞 그림의 고리 윗부분(목 뒤로 도는 띠)을 위아래 뒤집어 목덜미(띠 윗선 458) ~ 어깨에 놓음, 양 끝은 둥글게 닫음 → 게임에서 뒷머리 아래
const fs = require('fs'), path = require('path'), sharp = require('sharp');
const D = path.join(__dirname, 'doll'), rep = require('../C/doll/fit-report.json'); const W = 1024, H = 1686, OY = 150, S4 = 4, SOFT = 2.8;
const IDS = process.argv[2] ? process.argv[2].split(',') : ['check_scarf', 'fur_muffler', 'fur_scarf'] /* 한 번만 돌릴 것: 다시 돌리면 fitC → pad 부터 */, NL = 485, NR = 542; const X0 = 360, Y0 = 400, CW = 320, CH = 200; // 작업 칸(틀 좌표)
const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
function edt(feat, w, h) { const INF = 1e12, M = Math.max(w, h), f = new Float64Array(M), v = new Int32Array(M), z = new Float64Array(M + 1); const g = new Float64Array(w * h);
  const pass = (n, get, set) => { for (let i = 0; i < n; i++) f[i] = get(i); let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < n; q++) { let s; while (true) { s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); if (s <= z[k]) k--; else break; } k++; v[k] = q; z[k] = s; z[k + 1] = INF; } k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; set(q, (q - v[k]) ** 2 + f[v[k]]); } };
  for (let x = 0; x < w; x++) pass(h, (y) => (feat[y * w + x] ? 0 : INF), (y, val) => { g[y * w + x] = val; });
  const row = new Float64Array(w); for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) row[x] = g[y * w + x]; pass(w, (x) => row[x], (x, val) => { g[y * w + x] = Math.sqrt(val); }); } return g; }
const sdfOf = (bin, w, h) => { const inF = new Uint8Array(w * h), outF = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) bin[i] ? (inF[i] = 1) : (outF[i] = 1); const dO = edt(outF, w, h), dI = edt(inF, w, h); const s = new Float32Array(w * h); for (let i = 0; i < w * h; i++) s[i] = bin[i] ? dO[i] - 0.5 : -(dI[i] - 0.5); return s; };
const rd = (f) => sharp(f).ensureAlpha().raw().toBuffer();
const layers = (nm) => fs.readdirSync(D).filter((f) => f.startsWith(nm + '_') && /_(orig|mask|gloss|fixed|metal_orig)\.png$/.test(f) && !f.slice(nm.length + 1).startsWith('x'));
const at = (x, y) => ((y + OY) * W + x) * 4;
// 칸 안 4배: 알파 ∧ K(y ≥ C(x)) → 열림(open px) → keep(1배) · 자른 자리 선(1배)
async function cut(orig, C, open, LW = 2.2) { const w = CW * S4, h = CH * S4; const a = Buffer.alloc(CW * CH); for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) a[y * CW + x] = orig[at(X0 + x, Y0 + y) + 3];
  const up = await sharp(a, { raw: { width: CW, height: CH, channels: 1 } }).resize(w, h, { kernel: 'lanczos3' }).blur(1.2).extractChannel(0).raw().toBuffer();
  const binA = new Uint8Array(w * h), bin = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) { binA[i] = up[i] >= 128 ? 1 : 0; const x = X0 + ((i % w) + 0.5) / S4, y = Y0 + (((i / w) | 0) + 0.5) / S4; bin[i] = binA[i] && y >= C(x) ? 1 : 0; }
  let s = sdfOf(bin, w, h); const r = open * S4; for (let i = 0; i < w * h; i++) bin[i] = s[i] > r ? 1 : 0; s = sdfOf(bin, w, h); for (let i = 0; i < w * h; i++) s[i] += r;
  const R = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) R[i] = binA[i] && s[i] <= 0 ? 1 : 0; const dR = edt(R, w, h);
  const keep = new Float32Array(CW * CH), line = new Float32Array(CW * CH);
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { let k = 0, l = 0; for (let dy = 0; dy < S4; dy++) for (let dx = 0; dx < S4; dx++) { const i = (y * S4 + dy) * w + x * S4 + dx; const kc = clamp(0.5 + s[i] / SOFT); k += kc; l += clamp(0.5 + (LW * S4 - dR[i]) / SOFT) * kc; } keep[y * CW + x] = k / 16; line[y * CW + x] = l / 16; }
  return { keep, line }; }
function apply(bufs, names, keep, line, LC) { for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const j = at(X0 + x, Y0 + y), k = keep[y * CW + x], l = line[y * CW + x]; const a0 = bufs[names.indexOf(names.find((n) => n.endsWith('_orig.png') && !n.endsWith('metal_orig.png')))][j + 3]; if (!a0) continue; const ao = Math.min(a0, 255 * k), f = ao / a0;
    bufs.forEach((b, bi) => { const n = names[bi]; if (!b[j + 3]) { if (!(l > 0 && (/_fixed\.png$/.test(n) || (/_orig\.png$/.test(n) && !/metal/.test(n))))) return; } const isLine = /_fixed\.png$/.test(n) || (/_orig\.png$/.test(n) && !/metal/.test(n)); let A = (b[j + 3] / 255) * f; if (/_(mask|gloss)\.png$/.test(n)) A *= 1 - l;
      if (isLine && l > 0) { const oa = l + A * (1 - l); for (let c = 0; c < 3; c++) b[j + c] = Math.round((LC[c] * l + b[j + c] * A * (1 - l)) / Math.max(oa, 1e-6)); A = oa; } b[j + 3] = Math.round(A * 255); }); } }
const save = (bufs, names) => Promise.all(names.map((n, i) => sharp(bufs[i], { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D, n + '.tmp.png')).then(() => fs.renameSync(path.join(D, n + '.tmp.png'), path.join(D, n)))));
(async () => { for (const id of IDS) { const LC = (rep[id]?.line_rgb || '62,17,36').split(',').map(Number);
    // ── 앞 ──
    { const names = layers(id), bufs = await Promise.all(names.map((n) => rd(path.join(D, n)))); const orig = bufs[names.indexOf(id + '_orig.png')]; const orig0 = Buffer.from(orig);
      if (id === 'fur_scarf') { /* 끈 · 집게 지우기: 두 자락 사이 틈이 시작하는 줄(ya) ~ 끈 아래 줄(yb)을 yb 줄로 채우되, 자락 안쪽 선은 ya → yb 위치로 비스듬히 옮김 */ let gy = 505; while (gy < 540 && orig0[at(513, gy) + 3] >= 60) gy++; const ya = gy + 1, yb = 551; const edge = (y, dir) => { let x = 513; while (x > 466 && x < 560 && orig0[at(x, y) + 3] < 128) x += dir; return x; }; const dL = edge(yb, -1) - edge(ya, -1), dR = edge(yb, 1) - edge(ya, 1);
        bufs.forEach((b, bi) => { if (/metal/.test(names[bi])) { for (let y = ya - 4; y <= yb; y++) for (let x = 466; x <= 560; x++) b[at(x, y) + 3] = 0; return; } const src = Buffer.from(b); for (let y = ya + 1; y < yb; y++) { const t = (y - ya) / (yb - ya); for (let x = 466; x <= 560; x++) { const sx = x + Math.round((x < 513 ? dL : dR) * (1 - t)); src.copy(b, at(x, y), at(sx, yb), at(sx, yb) + 4); } } }); console.log('끈 지움 ya', ya, 'dL', dL, 'dR', dR); }
      const raw = {}; for (let x = NL - 6; x <= NR + 6; x++) { let st = 0, t0 = 0; for (let y = 380; y < 600; y++) { const a = orig[at(x, y) + 3]; if (st === 0 && a >= 128) st = 1; else if (st === 1 && a < 128) { st = 2; t0 = y; } else if (st === 2 && a >= 128) { if (y - t0 >= 3) raw[x] = y; break; } } }
      const hb = {}; for (let x = NL; x <= NR; x++) { const v = []; for (let d = -3; d <= 3; d++) if (raw[x + d]) v.push(raw[x + d]); if (v.length >= 3) hb[x] = v.sort((p, q) => p - q)[v.length >> 1]; } /* 위에서부터: 고리 띠 → 구멍 → 앞 말림 윗선, 7칸 중앙값 */
      const xs = Object.keys(hb).map(Number); const lin = (x) => { if (hb[x]) return hb[x]; let best = null; for (const q of xs) if (best === null || Math.abs(q - x) < Math.abs(best - x)) best = q; return best === null ? 478 : hb[best]; };
      const top0 = Math.max(464, Math.min(lin(NL), lin(NR)) - 9); const ss = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }; const C = (x) => (x >= NL && x <= NR ? top0 + (lin(Math.round(x)) - top0) * ss(Math.min(x - NL, NR - x) / 9) : top0 + 16 * ((x < NL ? NL - x : x - NR) / 40) ** 2);
      const { keep, line } = await cut(orig, C, 2.0); apply(bufs, names, keep, line, LC); await save(bufs, names); console.log(id, '앞 윗선 · 목 옆', 'top0', top0, 'hb 가운데', lin(513)); }
    // ── 뒤: 앞 그림(fitC 의 back_ = 앞과 같은 그림)의 고리 윗부분을 뒤집기 ──
    { const nm = 'back_' + id, names = layers(nm), src = await Promise.all(names.map((n) => rd(path.join(D, n)))); const so = src[names.indexOf(nm + '_orig.png')];
      let ht = null, hb2 = null, st = 0; for (let y = 420; y < 600; y++) { const a = so[at(513, y) + 3]; if (st === 0 && a >= 128) st = 1; else if (st === 1 && a < 128) { ht = y; st = 2; } else if (st === 2 && a >= 128) { hb2 = y; break; } }
      const yc = (ht + hb2) / 2, T = hb2 - (id === 'fur_muffler' ? 451 : 458); /* 퍼 머플러 띠가 두꺼워 7px 위로(twin 뒷머리 밑으로 안 삐져나오게) */ const bufs = src.map(() => Buffer.alloc(W * H * 4));
      for (let y = 0; y < 1536; y++) { const ys = Math.round(2 * yc - (y + T)); if (!(ys < yc) || ys < 0 || ys >= 1536) continue; for (let x = 0; x < W; x++) src.forEach((b, i) => b.copy(bufs[i], at(x, y), at(x, ys), at(x, ys) + 4)); }
      const capY = Math.ceil(yc - T) + 3; const { keep, line } = await cut(bufs[names.indexOf(nm + '_orig.png')], () => capY, 3.0); apply(bufs, names, keep, line, LC); await save(bufs, names); console.log(nm, '뒤 띠', 'ht', ht, 'hb', hb2, '끝', capY); } } })();
