// 색 바꾸기 손질(12/24 3팀 시트 face51/acc51-recolor.png) — pad.cjs 다음에: node recolorB.cjs (1686 그림, 줄 = 틀 y + 150)
//   sunglasses · sunglasses_pink: 테 면(선 안쪽, 바깥 · 렌즈 쪽 1px 선 + 부드러운 가장자리는 그대로)을 fixed → mask 로, 경첩 · 징(밝은 칸)은 고정. base = 테 면 가운데 색, mid 다시 셈
//   snow_pin: 눈꽃 살(가운데 보석 · 핀 막대 빼고)의 면을 밝은 은빛 + 큐빅 반짝이로 metal 층에, 선은 2px 만 fixed. 가운데 보석은 mask 그대로(색 바뀜)
const fs = require('fs'), path = require('path'), sharp = require('sharp'); const D = path.join(__dirname, 'doll'), RP = path.join(__dirname, '../C/doll/fit-report.json'); const W = 1024, H = 1686, N = W * H, OY = 150;
const rd = async (f) => sharp(path.join(D, f)).ensureAlpha().raw().toBuffer(); const sv = (f, b) => sharp(b, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D, f));
const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
const inner = (o, k, r) => { const x = k % W; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (dx * dx + dy * dy > r * r + 1) continue; const q = k + dy * W + dx; if (q < 0 || q >= N || Math.abs((q % W) - x) > r || o[q * 4 + 3] < 200) return false; } return true; };
(async () => { const rep = JSON.parse(fs.readFileSync(RP, 'utf8'));
  for (const id of ['sunglasses', 'sunglasses_pink']) { const o = await rd(id + '_orig.png'), mask = await rd(id + '_mask.png'), fixed = await rd(id + '_fixed.png'); let x0 = W, x1 = 0; for (let k = 0; k < N; k++) if (o[k * 4 + 3] > 100) { const x = k % W; if (x < x0) x0 = x; if (x > x1) x1 = x; }
    const sel = []; for (let k = 0; k < N; k++) { const x = k % W; if (!fixed[k * 4 + 3] || Math.max(o[k * 4], o[k * 4 + 1], o[k * 4 + 2]) > 110) continue; if (inner(o, k, 1)) sel.push(k); }
    const L = sel.map((k) => lum(o[k * 4], o[k * 4 + 1], o[k * 4 + 2])).sort((a, b) => a - b), bl = L[L.length >> 1]; const ref = sel.find((k) => Math.abs(lum(o[k * 4], o[k * 4 + 1], o[k * 4 + 2]) - bl) < 0.6) ?? sel[0]; const base = [o[ref * 4], o[ref * 4 + 1], o[ref * 4 + 2]];
    const old = rep[id] && rep[id].base ? rep[id].base.match(/\w\w/g).map((h) => parseInt(h, 16)) : base; const sc = lum(...old) / bl;
    for (let k = 0; k < N; k++) if (mask[k * 4 + 3]) { const t = Math.min(255, Math.round(mask[k * 4] * sc)); mask[k * 4] = mask[k * 4 + 1] = mask[k * 4 + 2] = t; }
    for (const k of sel) { const t = Math.max(150, Math.min(255, Math.round(lum(o[k * 4], o[k * 4 + 1], o[k * 4 + 2]) / bl * 200))); mask[k * 4] = mask[k * 4 + 1] = mask[k * 4 + 2] = t; mask[k * 4 + 3] = 255; fixed[k * 4 + 3] = 0; }
    const ts = []; for (let k = 0; k < N; k++) if (mask[k * 4 + 3] > 128) ts.push(mask[k * 4]); ts.sort((a, b) => a - b);
    await sv(id + '_mask.png', mask); await sv(id + '_fixed.png', fixed); rep[id] = { ...rep[id], base: '#' + base.map((v) => v.toString(16).padStart(2, '0')).join(''), mid: +(ts[ts.length >> 1] / 200).toFixed(3), recolor: '테 면 ' + sel.length + '칸 → mask(12/24)' }; console.log(id, '테 면', sel.length, 'base', rep[id].base, 'mid', rep[id].mid); }
  { const id = 'snow_pin', C = [668, 210 + OY], R = 54, GEM = 16, S0 = [556, 264 + OY], S1 = [642, 226 + OY]; const o = await rd(id + '_orig.png'), mask = await rd(id + '_mask.png'), gloss = await rd(id + '_gloss.png'), fixed = await rd(id + '_fixed.png'), met = await rd(id + '_metal_orig.png');
    const dSeg = (x, y) => { const vx = S1[0] - S0[0], vy = S1[1] - S0[1], t = Math.max(0, Math.min(1, ((x - S0[0]) * vx + (y - S0[1]) * vy) / (vx * vx + vy * vy))); return Math.hypot(x - S0[0] - t * vx, y - S0[1] - t * vy); };
    let n = 0, sp = 0; const rnd = (k) => ((Math.sin(k * 12.9898) * 43758.5453) % 1 + 1) % 1;
    for (let y = C[1] - R; y <= C[1] + R; y++) for (let x = C[0] - R; x <= C[0] + R; x++) { const k = y * W + x, d = Math.hypot(x - C[0], y - C[1]); if (d > R || d <= GEM || dSeg(x, y) < 10 || o[k * 4 + 3] < 200 || !inner(o, k, 2)) continue;
      const u = (y - (C[1] - R)) / (2 * R); let v = Math.round(246 - 52 * u + 10 * Math.cos(d / 5)); const tint = [v - 6, v - 4, v + 4]; let c = tint; if (rnd(k) < 0.035 && inner(o, k, 3)) { c = [255, 255, 255]; sp++; for (const q of [k - 1, k + 1, k - W, k + W]) if (met[q * 4 + 3]) { met[q * 4] = met[q * 4 + 1] = 250; met[q * 4 + 2] = 255; } }
      for (let j = 0; j < 3; j++) { met[k * 4 + j] = Math.max(0, Math.min(255, c[j])); o[k * 4 + j] = met[k * 4 + j]; } met[k * 4 + 3] = 255; fixed[k * 4 + 3] = 0; mask[k * 4 + 3] = 0; gloss[k * 4 + 3] = 0; n++; }
    for (const [f, b] of [['_orig.png', o], ['_mask.png', mask], ['_gloss.png', gloss], ['_fixed.png', fixed], ['_metal_orig.png', met]]) await sv(id + f, b); rep[id] = { ...rep[id], recolor: '눈꽃 살 ' + n + '칸 → 은빛 metal, 반짝이 ' + sp + '(12/24)' }; console.log(id, '은빛', n, '반짝이', sp); }
  fs.writeFileSync(RP, JSON.stringify(rep, null, 1)); })();
