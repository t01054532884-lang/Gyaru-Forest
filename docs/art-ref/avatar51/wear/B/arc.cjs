// 머리띠를 새 머리 윤곽(두피 97, 12/24 머리 크기 맞춤판)에 휘어 붙이는 점 짝 — node arc.cjs [id,...] → pairs-band.json
//   원본 띠: 띠 아래 가운데에서 각도마다 광선 → 안쪽 가장자리 + 두께 T(중앙값)/2 = 가운데 선 P(s) (s = 꼭대기에서 잰 호 길이)
//   틀: 헤어 5종(long · wolf · bob · hime · mori_curl) 평균 윤곽을 안으로 (IN + T·k/2) 들인 선 Q — 호 길이 k·s 자리에 짝
//   짝마다 법선 방향 여러 칸(띠 안 · 가운데 · 바깥, 귀 · 장식용 더 바깥)을 같이 → TPS 로 휘어도 두께 · 장식 크기 그대로(배율 k)
const fs = require('fs'), path = require('path'), sharp = require('sharp'); const HF = path.join(__dirname, '../../gpt/hf');
// 평균 윤곽 왼쪽 x (y = 100, 110, ... 390), 꼭대기 y 97
const OL = [468, 437, 419, 403, 390, 380, 371, 364, 357, 351, 346, 342, 338, 334, 331, 328, 325, 323, 321, 319, 317, 316, 314, 312, 311, 310, 308, 307, 305, 304];
const BANDS = {
  headband_pearl: ['B4-catears-pearl.png', [276, 932, 1076, 1588], 0.40], back_headband_pearl: ['B4-catears-pearl.png', [1424, 932, 2224, 1588], 0.40],
  cat_ears: ['B4-catears-pearl.png', [248, 88, 1100, 836], 0.385], back_cat_ears: ['B4-catears-pearl.png', [1400, 88, 2248, 836], 0.385],
  xmas_star_band: ['B5-starband-rudolph.png', [256, 44, 1048, 776], 0.47], back_xmas_star_band: ['B5-starband-rudolph.png', [1448, 44, 2244, 776], 0.47],
  rudolph_band: ['B5-starband-rudolph.png', [236, 852, 1068, 1628], 0.45, { rig: [[430, 1225, -36, [240, 850, 540, 1345]], [875, 1225, 36, [755, 850, 1070, 1345]]], tilt: 0 }], // rig = 뿔 · 하트 · 방울 · 귀 묶음: [하트 밑 띠 가운데 x, y, 원본 띠 방향(도), 묶음 칸] — 광선이 방울에 먼저 닿아 자동 측정이 틀림 — 휘지 않고 통째로(배율 k, 띠 방향만 돌림)
  back_rudolph_band: ['B5-starband-rudolph.png', [1432, 852, 2264, 1628], 0.45, { rig: [[1685, 1232, -39, [1420, 850, 1745, 1345]], [2020, 1232, 39, [1945, 850, 2270, 1345]]], tilt: 12 }], // 뒤 그림은 뿔 밑 자리가 앞과 다름
};
function targetCurve(IN) { // 왼쪽 아래 → 꼭대기 → 오른쪽 아래, 안으로 IN 들인 선(호 길이 표)
  const half = [[512, 97]]; for (let i = 0; i < OL.length; i++) half.push([OL[i], 100 + i * 10]); const L = half.slice().reverse(), R = half.slice(1).map(([x, y]) => [1024 - x, y]); const raw = L.concat(R);
  const pts = raw.map((p, i) => { const a = raw[Math.max(0, i - 1)], b = raw[Math.min(raw.length - 1, i + 1)]; let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l; const nx = ty, ny = -tx; /* 바깥 법선(시계 방향 진행) */ return [p[0] - nx * IN, p[1] - ny * IN, nx, ny]; });
  const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const apex = s[OL.length]; return { pts, s: s.map((v) => v - apex) };
}
function at(C, sv) { const { pts, s } = C; let i = 1; while (i < s.length - 1 && s[i] < sv) i++; const t = (sv - s[i - 1]) / (s[i] - s[i - 1]); const a = pts[i - 1], b = pts[i]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t]; }
async function one(id) { const [src, box, k, opt = {}] = BANDS[id]; const { data, info } = await sharp(path.join(HF, src)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const SW = info.width; const A = (x, y) => { x = Math.round(x); y = Math.round(y); if (x < box[0] || x > box[2] || y < box[1] || y > box[3]) return 0; return data[(y * SW + x) * 4 + 3]; };
  const cx = (box[0] + box[2]) / 2, cy = box[3]; const rays = [];
  for (let th = 178; th >= 2; th -= 1) { const r = th * Math.PI / 180, dx = Math.cos(r), dy = -Math.sin(r); let rin = -1, rout = -1; for (let q = 4; q < 1200; q++) { const a = A(cx + dx * q, cy + dy * q); if (rin < 0 && a > 128) rin = q; else if (rin >= 0 && a <= 128) { rout = q; break; } } if (rin > 0 && rout > 0) rays.push({ th, rin, run: rout - rin, dx, dy }); }
  const mid = rays.filter((r) => r.th > 25 && r.th < 155).map((r) => r.run).sort((a, b) => a - b); const T = mid[Math.floor(mid.length * 0.35)];
  const P = rays.map((r) => ({ th: r.th, x: cx + r.dx * (r.rin + T / 2), y: cy + r.dy * (r.rin + T / 2) })); const s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y)); const ia = P.findIndex((p) => p.th <= 90); const s0 = s[ia]; P.forEach((p, i) => (p.s = s[i] - s0));
  const IN = 3 + T * k / 2, C = targetCurve(IN); const pairs = []; const OFF = [-0.5, 0, 0.5, 1.6, 3, 5];
  for (let i = 0; i < P.length; i += 6) { const p = P[i], a = P[Math.max(0, i - 2)], b = P[Math.min(P.length - 1, i + 2)]; let tx = b.x - a.x, ty = b.y - a.y; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l; const nx = ty, ny = -tx; const q = at(C, p.s * k);
    for (const o of OFF) pairs.push([+(q[0] + q[2] * o * T * k).toFixed(1), +(q[1] + q[3] * o * T * k).toFixed(1), +(p.x + nx * o * T).toFixed(1), +(p.y + ny * o * T).toFixed(1)]); }
  /* 묶음(rig): 띠 위 자리의 원본 · 틀 가운데 선 점과 접선으로 닮은꼴 변환 → 묶음 칸 안 점은 그 변환으로(휘지 않게), 칸 가장자리 40px 에서 띠 짝과 섞음 */
  const tang = (arr, i, f) => { const a = arr[Math.max(0, i - 3)], b = arr[Math.min(arr.length - 1, i + 3)]; return Math.atan2(f(b)[1] - f(a)[1], f(b)[0] - f(a)[0]); };
  for (const [rx, ry, rdeg, rb] of opt.rig || []) { const thA = Math.atan2(cy - ry, rx - cx) * 180 / Math.PI; let bi = 0, bd = 1e9; P.forEach((p, i) => { const d = Math.abs(p.th - thA); if (d < bd) { bd = d; bi = i; } }); const pa = { x: rx, y: ry, s: P[bi].s }, qa = at(C, pa.s * k); const ps = rdeg * Math.PI / 180; const q1 = at(C, pa.s * k - 4), q2 = at(C, pa.s * k + 4); const pt = Math.atan2(q2[1] - q1[1], q2[0] - q1[0]); const sg = rx < (box[0] + box[2]) / 2 ? -1 : 1; const d = pt - ps + sg * (opt.tilt || 0) * Math.PI / 180, cs = Math.cos(d), sn = Math.sin(d); if (process.env.DBG) console.log("rig", rx, ry, "pa", pa.x.toFixed(0), pa.y.toFixed(0), "s", pa.s.toFixed(0), "qa", qa[0].toFixed(0), qa[1].toFixed(0), "ps", (ps * 57.3).toFixed(0), "pt", (pt * 57.3).toFixed(0)); const T2 = (x, y) => [qa[0] + k * (cs * (x - pa.x) - sn * (y - pa.y)), qa[1] + k * (sn * (x - pa.x) + cs * (y - pa.y))];
    const inR = (x, y) => x >= rb[0] && x <= rb[2] && y >= rb[1] && y <= rb[3]; for (let j = pairs.length - 1; j >= 0; j--) if (inR(pairs[j][2], pairs[j][3])) pairs.splice(j, 1); for (let y = rb[1]; y <= rb[3]; y += 24) for (let x = rb[0]; x <= rb[2]; x += 24) { const t = T2(x, y); pairs.push([+t[0].toFixed(1), +t[1].toFixed(1), x, y]); } }
  const ends = [at(C, P[0].s * k), at(C, P[P.length - 1].s * k)].map((q) => q.slice(0, 2).map(Math.round));
  return { src, clip: [box[0] - 6, box[1] - 6, box[2] + 6, box[3] + 6], pairs, T, k, arc: Math.round((P[P.length - 1].s - P[0].s) * k), ends }; }
(async () => { const ids = process.argv[2] ? process.argv[2].split(',') : Object.keys(BANDS); const f = path.join(__dirname, 'pairs-band.json'); const out = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
  for (const id of ids) { const r = await one(id); out[id] = r; console.log(id, 'T', r.T, 'k', r.k, '호', r.arc, '끝', JSON.stringify(r.ends), '짝', r.pairs.length); } fs.writeFileSync(f, JSON.stringify(out)); })();
