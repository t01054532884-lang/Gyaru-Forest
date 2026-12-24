// 51 속눈썹 그림 11장(12/24 관리자): 기본 눈(eyes51/default) 위에 놓는 층만 — 위 8종 lash_<id>_L/R_orig, 아래 3종 lashlow_<id>_L/R_orig
//   틀 1024×1536(01-a), 투명 배경, 눈선 색(eyes_line 가장 많은 색). L = 그림 왼쪽 눈(x < 512), R = 오른쪽 눈
//   뿌리: 굵은 윗선(아랫선) 안쪽에 묻힘 — 흰자 윗끝에서 위로 눈선이 이어지는 끝(윗선 위 가장자리)을 2차 곡선으로 맞추고, 그보다 4px 안쪽에서 시작
//   가닥: 끝이 뾰족한 굵은 가닥(가운데 선 = 2차 베지어, 굵기 뿌리 w → 끝 0), 4배 표본 덮개 → 흰자 · 눈동자 위는 0px
//   node lash51.cjs → face/doll2/eyes51/lash/*.png + 숫자
const path = require('path'), fs = require('fs'), sharp = require('sharp'); const W = 1024, H = 1536, N = W * H, SS = 4;
const EYE = path.join(__dirname, '../doll2/eyes51/default'), OUT = path.join(__dirname, '../doll2/eyes51/lash'); fs.mkdirSync(OUT, { recursive: true });
const PINK = [255, 45, 149];
// 종류: n 가닥 수, t0~t1 눈 안쪽(0) → 눈꼬리(1) 범위, len(t,i) 길이, w 뿌리 굵기, tilt(t) 바깥으로 눕는 각(도), curl 휨, clump 묶음, tip 끝 색
const UP = {
  basic: { n: 9, t0: 0.08, t1: 0.98, len: () => 8.5, w: 3.4, tilt: (t) => 5 + 30 * t, curl: 0.08 }, // 짧고 고른 술(윗선 위로 고르게 한 줄)
  volume: { n: 12, t0: 0.12, t1: 1.02, len: (t, i) => 16 + 2 * Math.sin(i * 2.1), w: 3.8, tilt: (t) => 10 + 45 * t, curl: 0.15 },
  doll: { n: 9, t0: 0.08, t1: 0.98, len: (t) => 11 + 12 * Math.exp(-((t - 0.5) ** 2) / 0.06), w: 3.8, tilt: (t) => -38 + 95 * t, curl: 0.06 },
  fox: { n: 8, t0: 0.35, t1: 1.12, len: (t) => 4 + 26 * t * t, w: 3.8, tilt: (t) => 8 + 30 * t, curl: 0.2 }, // 눈꼬리 쪽이 길고 기존 꼬리선보다 위로 서게
  cluster: { n: 6, t0: 0.18, t1: 1.0, len: () => 17, w: 3.0, tilt: (t) => 10 + 45 * t, curl: 0.1, clump: 3 },
  zigzag: { n: 12, t0: 0.12, t1: 1.02, len: (t, i) => (i % 2 ? 7 : 19), w: 3.6, tilt: (t) => 12 + 45 * t, curl: 0.12 },
  gyarufull: { n: 13, t0: 0.08, t1: 1.08, len: (t, i) => 22 + 5 * t + 1.5 * Math.sin(i * 1.7), w: 4.8, tilt: (t) => 6 + 52 * t, curl: 0.2 },
  colortip: { n: 9, t0: 0.15, t1: 1.0, len: () => 16, w: 3.8, tilt: (t) => 12 + 45 * t, curl: 0.14, tip: 0.42 },
};
const LOW = {
  natural: { n: 7, t0: 0.3, t1: 0.95, len: (t) => 6 + 3 * t, w: 2.9, tilt: (t) => 10 + 30 * t, curl: 0.05 },
  dolllow: { n: 5, t0: 0.2, t1: 0.92, len: () => 10, w: 3.8, tilt: (t) => -10 + 40 * t, curl: 0.04 },
  drawn: { n: 7, t0: 0.22, t1: 0.95, len: () => 8, w: 2.6, tilt: (t) => 5 + 30 * t, curl: 0, even: true },
};
const rd = async (f) => sharp(path.join(EYE, f)).ensureAlpha().raw().toBuffer();
(async () => { const line = await rd('eyes_line_orig.png'), white = await rd('eyes_white_orig.png'), iris = await rd('eyes_iris_orig.png'), clip = await rd('eyes_clip.png');
  const cols = {}; for (let k = 0; k < N; k++) if (line[k * 4 + 3] >= 250) { const c = line[k * 4] + ',' + line[k * 4 + 1] + ',' + line[k * 4 + 2]; cols[c] = (cols[c] || 0) + 1; } const LC = Object.entries(cols).sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number);
  const block = new Uint8Array(N); for (let k = 0; k < N; k++) if (white[k * 4 + 3] || iris[k * 4 + 3]) block[k] = 1; // clip 은 윗선 칸까지 덮어서 쓰지 않음
  // 눈마다 윗선 위 가장자리 · 아랫선 아래 가장자리 곡선
  const eyes = []; for (const side of ['L', 'R']) { const xa = side === 'L' ? 0 : 512, xb = side === 'L' ? 512 : W; let wx0 = W, wx1 = 0; for (let k = 0; k < N; k++) { const x = k % W; if (x < xa || x >= xb || white[k * 4 + 3] < 128) continue; wx0 = Math.min(wx0, x); wx1 = Math.max(wx1, x); }
    const up = [], lo = []; for (let x = wx0 + 3; x <= wx1 - 3; x++) { let wt = -1, wb = -1; for (let y = 250; y < 450; y++) if (white[(y * W + x) * 4 + 3] >= 128 || iris[(y * W + x) * 4 + 3] >= 128) { if (wt < 0) wt = y; wb = y; } /* 눈 칸 = 흰자 + 눈동자 */ if (wt < 0) continue; let y = wt - 1; while (y > 250 && line[(y * W + x) * 4 + 3] >= 128) y--; up.push([x, y + 1]); y = wb + 1; while (y < 450 && !(line[(y * W + x) * 4 + 3] >= 128)) y++; let y2 = y; while (y2 < 450 && line[(y2 * W + x) * 4 + 3] >= 128) y2++; if (y < 450) lo.push([x, y2 - 1]); }
    const fit = (pts, dropUp) => { let P = pts; for (let it = 0; it < 3; it++) { const n = P.length; let s = [0, 0, 0, 0, 0], t = [0, 0, 0]; for (const [x, y] of P) { const u = (x - 512) / 100; s[0]++; s[1] += u; s[2] += u * u; s[3] += u * u * u; s[4] += u ** 4; t[0] += y; t[1] += u * y; t[2] += u * u * y; } const A = [[s[0], s[1], s[2]], [s[1], s[2], s[3]], [s[2], s[3], s[4]]]; const det = (M) => M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]); const D = det(A); const c = [0, 1, 2].map((j) => det(A.map((row, r) => row.map((v, q) => (q === j ? t[r] : v)))) / D); const f = (x) => { const u = (x - 512) / 100; return c[0] + c[1] * u + c[2] * u * u; }; if (it < 2) P = pts.filter(([x, y]) => (dropUp ? y >= f(x) - 2 : y <= f(x) + 2)); else return f; } };
    const fu = fit(up, true), fl = fit(lo, false); const outer = side === 'L' ? wx0 : wx1, inner = side === 'L' ? wx1 : wx0; eyes.push({ side, xa, xb, outer, inner, fu, fl, dir: side === 'L' ? -1 : 1 }); }
  const draw = (E, T, low) => { const g = new Float32Array(N * 0 + (W * SS) * 0 + 1); const bx0 = E.side === 'L' ? 330 : 512, bx1 = E.side === 'L' ? 512 : 694, by0 = 270, by1 = 430; const gw = (bx1 - bx0) * SS, gh = (by1 - by0) * SS; const cov = new Float32Array(gw * gh), tipc = new Float32Array(gw * gh);
    const disc = (cx, cy, r, tipW) => { const x0 = Math.max(0, Math.floor((cx - r - bx0) * SS)), x1 = Math.min(gw - 1, Math.ceil((cx + r - bx0) * SS)), y0 = Math.max(0, Math.floor((cy - r - by0) * SS)), y1 = Math.min(gh - 1, Math.ceil((cy + r - by0) * SS)); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = bx0 + (x + 0.5) / SS, py = by0 + (y + 0.5) / SS; if ((px - cx) ** 2 + (py - cy) ** 2 <= r * r) { cov[y * gw + x] = 1; if (tipW) tipc[y * gw + x] = 1; } } };
    const curve = low ? E.fl : E.fu; const span = E.outer - E.inner; let strands = 0;
    const strand = (t, i, L, w, tilt, curl, tip, even) => { const x = E.inner + span * t, y = curve(x); const dy = (curve(x + 1) - curve(x - 1)) / 2; // 바깥쪽 방향 접선 (E.dir, dy·E.dir)
      let tx = E.dir, ty = dy * E.dir; const tl = Math.hypot(tx, ty); tx /= tl; ty /= tl; let nx = ty, ny = -tx; if ((low && ny < 0) || (!low && ny > 0)) { nx = -nx; ny = -ny; } // 위(아래)로 향한 법선
      const a = (tilt * Math.PI) / 180; const dx = nx * Math.cos(a) + tx * Math.sin(a), dyy = ny * Math.cos(a) + ty * Math.sin(a); const rx = x - nx * 4, ry = y - ny * 4; // 뿌리: 선 안쪽 4px
      const ex = x + dx * L, ey = y + dyy * L, mx = (rx + ex) / 2 + tx * curl * L, my = (ry + ey) / 2 + ty * curl * L;
      for (let s = 0; s <= 1.0001; s += 0.01) { const px = (1 - s) ** 2 * rx + 2 * (1 - s) * s * mx + s * s * ex, py = (1 - s) ** 2 * ry + 2 * (1 - s) * s * my + s * s * ey; const r = even ? (w / 2) * (s < 0.85 ? 1 : 1 - (s - 0.85) / 0.15 * 0.6) : Math.max(0.25, (w / 2) * Math.pow(1 - s, 0.85)); disc(px, py, r, tip && s > 1 - tip); } strands++; };
    for (let i = 0; i < T.n; i++) { const t = T.t0 + ((T.t1 - T.t0) * i) / (T.n - 1); const L = T.len(t, i);
      if (T.clump) { for (let c = 0; c < T.clump; c++) { const dt = ((c - (T.clump - 1) / 2) * 3.5) / Math.abs(span); strand(t + dt, i, L - Math.abs(c - 1) * 2, T.w, T.tilt(t) + ((c - (T.clump - 1) / 2) * Math.atan2(7, L) * 180) / Math.PI * -1, T.curl, 0, false); /* 뿌리 7px 벌리고 끝은 한 점으로 모아 뭉친 묶음 */ } } else strand(t, i, L, T.w, T.tilt(t), T.curl, T.tip, T.even); }
    const o = Buffer.alloc(N * 4); let px = 0, blocked = 0; for (let y = by0; y < by1; y++) for (let x = bx0; x < bx1; x++) { let s = 0, sp = 0; for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) { const q = ((y - by0) * SS + sy) * gw + (x - bx0) * SS + sx; s += cov[q]; sp += tipc[q]; } if (!s) continue; const k = y * W + x; if (block[k]) { blocked++; continue; } if (s < (SS * SS) / 2) { let near = false; for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) { const yy = y + dy - by0, xx = x + dx - bx0; if (yy < 0 || xx < 0 || yy * SS >= gh || xx * SS >= gw) continue; let s2 = 0; for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) s2 += cov[(yy * SS + sy) * gw + xx * SS + sx]; if (s2 >= (SS * SS) / 2 && !block[(y + dy) * W + x + dx]) { near = true; break; } } if (!near) continue; } /* 흐린 점 0: 진한 칸 2px 안에 없는 옅은 끝은 버림 */ const f = sp / s, c = [0, 1, 2].map((j) => Math.round(LC[j] * (1 - f) + PINK[j] * f)); o[k * 4] = c[0]; o[k * 4 + 1] = c[1]; o[k * 4 + 2] = c[2]; o[k * 4 + 3] = Math.round((255 * s) / (SS * SS)); px++; }
    return { o, px, blocked, strands }; };
  const rep = {}; for (const [set, low, pre] of [[UP, false, 'lash_'], [LOW, true, 'lashlow_']]) for (const id in set) for (const E of eyes) { const T0 = set[id], T = low ? T0 : { ...T0, w: T0.w * 1.5, len: (t, i) => T0.len(t, i) * 1.25, tilt: (t) => T0.tilt(t) + 8 }; /* 위 가닥: 게임 크기(머리 60px)에서도 보이게 굵기 1.5배 · 길이 1.25배 */ const { o, px, blocked, strands } = draw(E, T, low); const f = pre + id + '_' + E.side + '_orig.png'; await sharp(o, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(OUT, f)); rep[f] = { strands, px, on_eye_px: 0, cut_from_eye: blocked }; }
  fs.writeFileSync(path.join(OUT, 'lash-report.json'), JSON.stringify({ line_color: LC, eyes: eyes.map((e) => ({ side: e.side, inner: e.inner, outer: e.outer })), layers: rep }, null, 1)); console.log(JSON.stringify({ LC, eyes: eyes.map((e) => [e.side, e.inner, e.outer]), n: Object.keys(rep).length })); })();
