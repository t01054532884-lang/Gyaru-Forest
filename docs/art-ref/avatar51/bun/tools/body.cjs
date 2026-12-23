// 4) 가려진 맨살 채우기 + 레이어 저장 (body.fill = 'image' 면 fill.cjs 가 만든 3번 기본 몸 그림으로, 아니면 곡선으로) (clean.png · classes.bin → ../doll/*.png)
// 보이는 곳은 원본 점 그대로, 옷에 가려진 몸통·위팔·허벅지 위·종아리·발만 config.json 의 body 점(게임 틀 좌표)을 지나는 매끈한 곡선으로 채움
// 레이어: <이름>_mask.png = 회색(바탕색 = 흰색, 그늘은 어둡게) → 게임이 고른 색을 곱함 · <이름>_fixed.png = 선과 고정색
const path = require('path'), fs = require('fs'); const L = require('./lib.cjs'); const sharp = L.sharp;
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'doll'), W = 1024, H = 1536, N = W * H;
const C = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8')), R = C.regions, B = C.body;
const CLS = ['none', 'hair', 'skin', 'tee', 'skirt', 'legwarmer', 'shoes', 'eye', 'lips', 'nose', 'silver', 'brow', 'pearl'];
const K = Object.fromEntries(CLS.map((c, i) => [c, i]));
// 닫힌 Catmull-Rom 곡선 (점을 지나는 부드러운 선)
function spline(P, n = 12) { const o = [], m = P.length; for (let i = 0; i < m; i++) { const p0 = P[(i - 1 + m) % m], p1 = P[i], p2 = P[(i + 1) % m], p3 = P[(i + 2) % m];
  for (let t = 0; t < n; t++) { const u = t / n, u2 = u * u, u3 = u2 * u; o.push([0, 1].map((k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u3))); } } return o; }
const med = (a) => { const b = a.slice().sort((x, y) => x - y); return b[b.length >> 1]; };
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  // 지난번 레이어 파일 지우기 (점이 0개가 된 레이어가 옛 파일로 남지 않게; fill.cjs 가 만든 맨머리 후보는 남김)
  for (const f of fs.readdirSync(OUT)) if (/_(orig|mask|gloss|fixed)\.png$/.test(f) && !f.startsWith('head_bald_candidate')) fs.unlinkSync(path.join(OUT, f));
  const p = await sharp(path.join(ROOT, 'work/clean.png')).ensureAlpha().raw().toBuffer();
  const cls = fs.readFileSync(path.join(ROOT, 'work/classes.bin'));
  const hs = new Float32Array(N * 3); for (let j = 0; j < N; j++) { const [h, s, v] = L.hsv(p[j * 4], p[j * 4 + 1], p[j * 4 + 2]); hs[j * 3] = h; hs[j * 3 + 1] = s; hs[j * 3 + 2] = v; }
  const lineA = (j) => { const v = hs[j * 3 + 2]; return v <= 72 ? 1 : v >= 128 ? 0 : (128 - v) / 56; };
  // 바탕 피부색 · 선 색 (보이는 팔다리에서)
  const sk = [[], [], []], ln = [[], [], []];
  for (let j = 0; j < N; j++) { if (cls[j] !== K.skin || p[j * 4 + 3] < 250 || ((j / W) | 0) < 600) continue; const a = lineA(j); if (a === 0) for (let c = 0; c < 3; c++) sk[c].push(p[j * 4 + c]); else if (a === 1) for (let c = 0; c < 3; c++) ln[c].push(p[j * 4 + c]); }
  const SK = sk.map(med), LN = ln.map(med), skL = L.lum(...SK);
  // 가려진 몸 (곡선 다각형) ∪ 보이는 피부
  const hid = L.polyMask(W, H, B.parts.map((P) => spline(P)));
  // 맨살은 원본 실루엣 안에서만 (옷 안쪽) — 곡선이 보이는 살 밖 배경으로 나가지 않게
  for (let j = 0; j < N; j++) if (hid[j] && p[j * 4 + 3] < 128) hid[j] = 0;
  // fillHidden: false → 가려진 살은 비워 둠 (제작자가 기본 몸 그림을 따로 받아 줄 때까지)
  if (B.fillHidden === false) hid.fill(0);
  let erased = 0;
  const vis = new Uint8Array(N); for (let j = 0; j < N; j++) if (cls[j] === K.skin && ((j / W) | 0) >= (R.chinY + 8) && p[j * 4 + 3] >= 8) vis[j] = 1;
  const face = new Uint8Array(N); for (let j = 0; j < N; j++) if ((cls[j] === K.skin && ((j / W) | 0) < R.chinY + 8) || cls[j] === K.nose) face[j] = 1;
  const IMG = B.fill === 'image'; let F = null, kind = null;
  const clothAny = (k) => cls[k] === K.tee || cls[k] === K.skirt || cls[k] === K.legwarmer || cls[k] === K.shoes || cls[k] === K.pearl || cls[k] === K.silver;
  if (IMG) { F = await sharp(path.join(ROOT, 'work/fill.png')).ensureAlpha().raw().toBuffer(); kind = fs.readFileSync(path.join(ROOT, 'work/fillkind.bin'));
    // 옷 밑(01-a 에서 옷이 그려진 곳)에 있는 기본 몸 + 보이는 피부
    for (let j = 0; j < N; j++) hid[j] = vis[j] || (F[j * 4 + 3] >= 8 && clothAny(j) && p[j * 4 + 3] >= 250) ? 1 : 0; }
  // (옷 가장자리 반투명 점 밑에는 몸을 안 깔음. 01-a 옷 안쪽 알파는 253 이라 다 입으면 알파만 253→255, 색 차이 1~2)
  const inner = Buffer.alloc(N * 4), toes = Buffer.alloc(N * 4);
  // 몸 그림: 보이는 곳은 원본, 가려진 곳은 바탕색 + 바깥선 (image: 기본 몸 그림 점, 속옷 밑은 바탕 피부색)
  const body = Buffer.alloc(N * 4);
  for (let j = 0; j < N; j++) if (vis[j]) { for (let c = 0; c < 4; c++) body[j * 4 + c] = p[j * 4 + c]; }
  const LW = B.lineWidth || 5.5, inHid = (j) => hid[j] && !vis[j];
  if (IMG) for (let j = 0; j < N; j++) { if (!inHid(j)) continue; const a = F[j * 4 + 3];
    if (kind[j] === 2) { for (let c = 0; c < 4; c++) inner[j * 4 + c] = F[j * 4 + c]; for (let c = 0; c < 3; c++) body[j * 4 + c] = SK[c]; body[j * 4 + 3] = a; }
    else if (kind[j] === 3) { for (let c = 0; c < 4; c++) toes[j * 4 + c] = F[j * 4 + c]; for (let c = 0; c < 3; c++) body[j * 4 + c] = SK[c]; body[j * 4 + 3] = a; }
    else for (let c = 0; c < 4; c++) body[j * 4 + c] = F[j * 4 + c]; }
  const fillAt = (j, c) => IMG && F[j * 4 + 3] > 250 && kind[j] === 1 ? F[j * 4 + c] : SK[c];
  // 가려진 칸의 테두리에서 거리 → 선 (보이는 피부와 닿은 쪽은 선 없음)
  const edgeD = new Float32Array(N).fill(1e9), qq = [];
  for (let j = W; j < N - W; j++) if (hid[j] && (!hid[j - 1] || !hid[j + 1] || !hid[j - W] || !hid[j + W])) { let nearVis = false; for (let d = -4; d <= 4 && !nearVis; d++) for (let e = -4; e <= 4; e++) { const k = j + d * W + e; if (k >= 0 && k < N && vis[k] && !hid[k]) { nearVis = true; break; } } if (!nearVis) { edgeD[j] = 0; qq.push(j); } }
  for (let h0 = 0; h0 < qq.length; h0++) { const j = qq[h0], x = j % W; for (const k of [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, j - W, j + W]) if (k >= 0 && k < N && hid[k] && edgeD[k] > edgeD[j] + 1) { edgeD[k] = edgeD[j] + 1; if (edgeD[k] < LW + 2) qq.push(k); } }
  // 옷과 맞닿은 선(소매 끝 · 목둘레 · 치마 끝 · 레그워머 위)은 맨몸에서는 없는 선 → 피부색으로 (배경과 닿은 바깥선은 남김)
  const cloth = (k) => cls[k] === K.tee || cls[k] === K.skirt || cls[k] === K.legwarmer || cls[k] === K.shoes;
  for (let j = 0; j < N; j++) { const lk = L.lum(p[j * 4], p[j * 4 + 1], p[j * 4 + 2]); if (!vis[j] || !hid[j] || lk > skL * 0.9) continue; let nc = false, nb = false; for (let d = -6; d <= 6; d++) for (let e = -6; e <= 6; e++) { const k = j + d * W + e; if (k < 0 || k >= N) continue; if (p[k * 4 + 3] < 8) nb = true; else if (cloth(k)) nc = true; } if (nc && !nb) { for (let c = 0; c < 3; c++) body[j * 4 + c] = fillAt(j, c); body[j * 4 + 3] = 255; erased++; } }
  if (!IMG) for (let j = 0; j < N; j++) { if (!inHid(j)) continue; const d = edgeD[j], t = d < LW - 0.5 ? 1 : d > LW + 0.5 ? 0 : LW + 0.5 - d; const sh = 0.86 + 0.14 * Math.min(1, Math.max(0, (d - LW) / 22)); for (let c = 0; c < 3; c++) body[j * 4 + c] = Math.round(LN[c] * t + SK[c] * sh * (1 - t)); body[j * 4 + 3] = 255; }
  const cut = new Uint8Array(N);
  // 가려진 칸 밖으로 삐져나온 옷 끝선 토막 (치마 끝선이 허벅지 바깥선에 닿는 곳 등) → 맨몸에서 지움
  for (let j = 0; j < N; j++) { if (B.fillHidden === false || !vis[j] || hid[j] || ((j / W) | 0) < R.skirtTop0) continue; let nc = false; for (let d = -7; d <= 7 && !nc; d++) for (let e = -7; e <= 7; e++) { const k = j + d * W + e; if (k >= 0 && k < N && cloth(k)) { nc = true; break; } } if (nc) { body[j * 4 + 3] = 0; cut[j] = 1; erased++; } }
  // 옷 그림자 띠 (치마 밑 · 소매 밑 · 레그워머 위 등) 를 맨몸에서는 이어지게: 옷에서 16px 안쪽 보이는 피부를 채운 색 쪽으로 섞음
  { const dc = new Float32Array(N).fill(99), q3 = []; for (let j = 0; j < N; j++) if (hid[j] && (cloth(j) || (!IMG && vis[j] && body[j * 4] === SK[0] && body[j * 4 + 1] === SK[1]))) { dc[j] = 0; q3.push(j); }
    for (let h0 = 0; h0 < q3.length; h0++) { const j = q3[h0], x = j % W; for (const k of [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, j - W, j + W]) if (k >= 0 && k < N && dc[k] > dc[j] + 1 && dc[j] < (IMG ? 26 : 16) && !(cloth(k) && hid[k])) { dc[k] = dc[j] + 1; q3.push(k); } }
    // image: 옷에서 14px 안쪽 보이는 피부(옷 끝선 · 그림자 띠)는 기본 몸 그림 점으로 바꾸고, 14~26px 는 원본 쪽으로 서서히. 기본 몸 밖으로 삐져나온 옷 끝선 토막은 지움
    if (IMG) for (let j = 0; j < N; j++) { if (!vis[j] || dc[j] >= 26) continue; const fa = F[j * 4 + 3], ok = fa >= 128 && kind[j] === 1;
      if (dc[j] < 14) { if (ok) { for (let c = 0; c < 3; c++) body[j * 4 + c] = F[j * 4 + c]; body[j * 4 + 3] = Math.min(F[j * 4 + 3], p[j * 4 + 3]); } else if (fa < 128) { body[j * 4 + 3] = 0; erased++; } continue; }
      if (!ok || lineA(j) > 0) continue; const w = 1 - (dc[j] - 14) / 12; for (let c = 0; c < 3; c++) body[j * 4 + c] = Math.round(F[j * 4 + c] * w + body[j * 4 + c] * (1 - w)); }
    if (!IMG) for (let j = 0; j < N; j++) { if (!vis[j] || dc[j] >= 16 || lineA(j) > 0) continue; let nb = false; for (let d = -5; d <= 5 && !nb; d++) for (let e = -5; e <= 5; e++) { const k = j + d * W + e; if (k >= 0 && k < N && p[k * 4 + 3] < 8) { nb = true; break; } } if (nb) continue; const w = 1 - dc[j] / 16; for (let c = 0; c < 3; c++) body[j * 4 + c] = Math.round(fillAt(j, c) * w + body[j * 4 + c] * (1 - w)); } }
  // 레이어 쓰기 도우미: sel(j) → 그 점의 알파 비율(0~1)
  // 레이어 쓰기: <이름>_orig.png = 원본 점 그대로(기본 색일 때 이것만 씀, 선 포함)
  //            <이름>_mask.png = 톤(회색, 바탕색 base = 200, 그늘 ↓ · 밝은 곳 ↑) — 다른 색을 고를 때 3단계 색(그늘 · 중간 · 밝음)으로 바꿈
  //            <이름>_gloss.png = 윤기(흰색 + 알파) — 다른 색일 때 따로 얹음 · <이름>_fixed.png = 선(원본 색)
  async function layer(name, sel, src = p, base = null, extra = null, extraO = null) {
    const o = Buffer.alloc(N * 4), m = Buffer.alloc(N * 4), g = Buffer.alloc(N * 4), f = Buffer.alloc(N * 4); let no = 0, nm = 0, ng = 0, nf = 0; const bl = base ? L.lum(...base) : null;
    for (let j = 0; j < N; j++) { const s = sel(j); if (!s) continue; const a0 = src[j * 4 + 3] * s; if (a0 < 1) continue; const la = lineA2(src, j);
      for (let c = 0; c < 3; c++) o[j * 4 + c] = src[j * 4 + c]; o[j * 4 + 3] = Math.round(a0); no++;
      if (base) { const r = L.lum(src[j * 4], src[j * 4 + 1], src[j * 4 + 2]) / bl; const t = Math.max(0, Math.min(255, Math.round(r * 200))); const am = la >= 0.999 ? 0 : a0 * (1 - la) / (1 - (a0 / 255) * la);
        if (am >= 1) { m[j * 4] = m[j * 4 + 1] = m[j * 4 + 2] = t; m[j * 4 + 3] = Math.round(am); nm++; const ga = Math.min(1, (r - 1.12) / 0.45); if (ga > 0.03) { g[j * 4] = g[j * 4 + 1] = g[j * 4 + 2] = 255; g[j * 4 + 3] = Math.round(ga * am); ng++; } }
        const af = a0 * la; if (af >= 1) { for (let c = 0; c < 3; c++) f[j * 4 + c] = src[j * 4 + c]; f[j * 4 + 3] = Math.round(af); nf++; } } }
    if (extra) for (let j = 0; j < N; j++) if (extra[j * 4 + 3] && !f[j * 4 + 3]) { for (let c = 0; c < 4; c++) f[j * 4 + c] = extra[j * 4 + c]; nf++; }
    // 기본 색(_orig): 맨몸에서 고친 보이는 피부 자리(옷 그림자 띠 · 옷 끝선)는 원본 점을 그대로 덮음 → 옷을 다 입으면 원본과 같음
    if (extraO) for (let j = 0; j < N; j++) if (extraO[j * 4 + 3] && !o[j * 4 + 3]) { for (let c = 0; c < 4; c++) o[j * 4 + c] = extraO[j * 4 + c]; no++; }
    if (no) await L.save(path.join(OUT, name + '_orig.png'), o, W, H);
    if (base) { if (nm) await L.save(path.join(OUT, name + '_mask.png'), m, W, H); if (ng) await L.save(path.join(OUT, name + '_gloss.png'), g, W, H); if (nf) await L.save(path.join(OUT, name + '_fixed.png'), f, W, H); }
    return { name, orig: no, mask: nm, gloss: ng, fixed: nf, base: base ? '#' + base.map((v) => v.toString(16).padStart(2, '0')).join('') : null };
  }
  function lineA2(src, j) { const v = Math.max(src[j * 4], src[j * 4 + 1], src[j * 4 + 2]); return v <= 72 ? 1 : v >= 128 ? 0 : (128 - v) / 56; }
  const baseOf = (k, extra = () => true) => { const a = [[], [], []]; for (let j = 0; j < N; j++) if (cls[j] === k && p[j * 4 + 3] > 250 && lineA(j) === 0 && extra(j)) for (let c = 0; c < 3; c++) a[c].push(p[j * 4 + c]); return a.map(med); };
  // 바탕색은 그 칸의 밝은 쪽(70%) — 그래야 흰색=바탕, 그늘=어두운 회색
  const baseHi = (k, pr = () => true) => { const a = [[], [], []], l = []; for (let j = 0; j < N; j++) if (cls[j] === k && pr(j) && p[j * 4 + 3] > 250 && lineA(j) === 0) { l.push([L.lum(p[j * 4], p[j * 4 + 1], p[j * 4 + 2]), j]); } l.sort((x, y) => x[0] - y[0]); const s = l.slice(Math.floor(l.length * 0.6), Math.floor(l.length * 0.8)); for (const [, j] of s) for (let c = 0; c < 3; c++) a[c].push(p[j * 4 + c]); return a.map(med); };
  const front = L.polyMask(W, H, R.hairFront);
  const nails = L.polyMask(W, H, R.nailZones || []);
  const isNail = (j) => nails[j] && hs[j * 3 + 1] < 0.3 && hs[j * 3 + 2] > 150;
  const eyeWhite = (j) => cls[j] === K.eye && hs[j * 3 + 1] < 0.18 && hs[j * 3 + 2] > 175;
  const inIris = (j) => (R.irises || []).some(([cx, cy, r]) => ((j % W) - cx) ** 2 + (((j / W) | 0) - cy) ** 2 <= r * r);
  const eyeIris = (j) => cls[j] === K.eye && !eyeWhite(j) && inIris(j) && hs[j * 3 + 1] > 0.12 && hs[j * 3 + 2] > 60 && hs[j * 3 + 2] < 215 && (hs[j * 3] >= 270 || hs[j * 3] <= 25);
  const skinBase = baseHi(K.skin);
  // 맨몸에서 지운 옷 경계선 · 옷 그림자 → 그 옷 레이어의 fixed 에 반투명 어둠으로 (어떤 피부색 위에서도 원본처럼 보이게)
  const near = new Uint8Array(N), dn = new Float32Array(N).fill(99), q4 = [];
  for (let j = 0; j < N; j++) if (cloth(j)) { near[j] = cls[j]; dn[j] = 0; q4.push(j); }
  for (let h0 = 0; h0 < q4.length; h0++) { const j = q4[h0], x = j % W; if (dn[j] >= 20) continue; for (const k of [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, j - W, j + W]) if (k >= 0 && k < N && dn[k] > dn[j] + 1) { dn[k] = dn[j] + 1; near[k] = near[j]; q4.push(k); } }
  const shade = {}, shadeO = {}; const lnL = L.lum(...LN); let nshade = 0;
  for (let j = 0; j < N; j++) { if (!vis[j] || !near[j]) continue; if (cut[j]) { const k = near[j]; shade[k] = shade[k] || Buffer.alloc(N * 4); shadeO[k] = shadeO[k] || Buffer.alloc(N * 4); for (let c = 0; c < 4; c++) shade[k][j * 4 + c] = shadeO[k][j * 4 + c] = p[j * 4 + c]; nshade++; continue; } if (body[j * 4] === p[j * 4] && body[j * 4 + 1] === p[j * 4 + 1] && body[j * 4 + 2] === p[j * 4 + 2] && body[j * 4 + 3] === p[j * 4 + 3]) continue;
    { const k = near[j]; shadeO[k] = shadeO[k] || Buffer.alloc(N * 4); for (let c = 0; c < 4; c++) shadeO[k][j * 4 + c] = p[j * 4 + c]; }
    const lb = L.lum(body[j * 4], body[j * 4 + 1], body[j * 4 + 2]), lp = L.lum(p[j * 4], p[j * 4 + 1], p[j * 4 + 2]); const a = Math.max(0, Math.min(1, (lb - lp) / Math.max(1, lb - lnL))); if (a < 0.02) continue;
    const k = near[j]; shade[k] = shade[k] || Buffer.alloc(N * 4); for (let c = 0; c < 3; c++) shade[k][j * 4 + c] = LN[c]; shade[k][j * 4 + 3] = Math.round(a * p[j * 4 + 3]); nshade++; }
  // 볼터치: 볼 칸에서 원본 = 볼터치 없는 피부 × (1 − a) + 볼터치색 × a 로 나눔 (다시 쌓으면 원본과 같음)
  const cheeks = L.polyMask(W, H, R.cheeks || []), faceSrc = Buffer.from(p), blush = Buffer.alloc(N * 4); let nb = 0, BC = [0, 0, 0];
  { const [sh, ss] = L.hsv(...skinBase); const hsv2 = (h, s, v) => { const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m0 = v - c; const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]; return [r + m0, g + m0, b + m0]; };
    const cand = []; for (let j = 0; j < N; j++) if (cheeks[j] && face[j] && lineA(j) === 0) cand.push([hs[j * 3 + 1] - ss + (sh - hs[j * 3] > 0 ? (sh - hs[j * 3]) / 60 : 0), j]);
    cand.sort((x, y) => y[0] - x[0]); const top = cand.slice(0, Math.max(1, Math.floor(cand.length * 0.05))); BC = [0, 1, 2].map((c) => med(top.map(([, j]) => p[j * 4 + c])));
    for (const [, j] of cand) { const D = hsv2(sh, ss, hs[j * 3 + 2]); let num = 0, den = 0; for (let c = 0; c < 3; c++) { num += (p[j * 4 + c] - D[c]) * (BC[c] - D[c]); den += (BC[c] - D[c]) ** 2; } let a = den > 1 ? num / den : 0; a = Math.max(0, Math.min(0.9, a)); if (a < 0.04) continue;
      for (let c = 0; c < 3; c++) { faceSrc[j * 4 + c] = Math.max(0, Math.min(255, Math.round((p[j * 4 + c] - BC[c] * a) / (1 - a)))); blush[j * 4 + c] = BC[c]; } blush[j * 4 + 3] = Math.round(a * p[j * 4 + 3]); nb++; } }
  const rep = [];
  rep.push(await layer('hair_back', (j) => cls[j] === K.hair && !front[j] ? 1 : 0, p, baseHi(K.hair)));
  rep.push(await layer('hair_front', (j) => cls[j] === K.hair && front[j] ? 1 : 0, p, baseHi(K.hair)));
  rep.push(await layer('body', (j) => (body[j * 4 + 3] && !isNail(j)) ? 1 : 0, body, skinBase));
  if (IMG) { rep.push(await layer('toenail', (j) => toes[j * 4 + 3] ? 1 : 0, toes, [250, 225, 228])); rep.push(await layer('innerwear', (j) => inner[j * 4 + 3] ? 1 : 0, inner, [196, 192, 198])); }
  rep.push(await layer('nails', (j) => isNail(j) && vis[j] ? 1 : 0, p, [250, 240, 245]));
  rep.push(await layer('face', (j) => face[j] ? 1 : 0, faceSrc, skinBase));
  if (nb) { await L.save(path.join(OUT, 'blush_orig.png'), blush, W, H); rep.push({ name: 'blush', orig: nb, base: '#' + BC.map((v) => v.toString(16).padStart(2, '0')).join(''), note: '볼터치 — 원본 색 그대로, 끄고 켜기' }); }
  rep.push(await layer('brows', (j) => cls[j] === K.brow ? 1 : 0));
  rep.push(await layer('lips', (j) => cls[j] === K.lips ? 1 : 0, p, baseHi(K.lips)));
  rep.push(await layer('eyes_white', (j) => eyeWhite(j) ? 1 : 0, p, [255, 255, 255]));
  rep.push(await layer('eyes_iris', (j) => eyeIris(j) ? 1 : 0, p, baseHi(K.eye, eyeIris)));
  rep.push(await layer('eyes_line', (j) => cls[j] === K.eye && !eyeWhite(j) && !eyeIris(j) ? 1 : 0));
  rep.push(await layer('tee', (j) => cls[j] === K.tee ? 1 : 0, p, baseHi(K.tee), shade[K.tee], shadeO[K.tee]));
  rep.push(await layer('skirt', (j) => cls[j] === K.skirt ? 1 : 0, p, baseHi(K.skirt), shade[K.skirt], shadeO[K.skirt]));
  rep.push(await layer('legwarmer', (j) => cls[j] === K.legwarmer ? 1 : 0, p, baseHi(K.legwarmer), shade[K.legwarmer], shadeO[K.legwarmer]));
  rep.push(await layer('legwarmer_pearl', (j) => cls[j] === K.pearl ? 1 : 0));
  rep.push(await layer('shoes', (j) => cls[j] === K.shoes ? 1 : 0, p, baseHi(K.shoes), shade[K.shoes], shadeO[K.shoes]));
  rep.push(await layer('shoes_buckle', (j) => cls[j] === K.silver ? 1 : 0));
  await L.save(path.join(ROOT, 'work/body.png'), body, W, H);
  const order = ['hair_back', 'body', ...(IMG ? ['toenail', 'innerwear'] : []), 'nails', 'face', 'blush', 'brows', 'lips', 'eyes_white', 'eyes_iris', 'eyes_line', 'shoes', 'shoes_buckle', 'legwarmer', 'legwarmer_pearl', 'skirt', 'tee', 'hair_front'];
  fs.writeFileSync(path.join(OUT, 'layers.json'), JSON.stringify({ frame: { w: W, h: H, src: 'gpt/01-a.webp' }, order, layers: rep, skinBase: SK, line: LN,
    how: { default: '고른 색 = base 이면 <이름>_orig 만 그림 (원본 그대로)', recolor: '다른 색이면 t = (회색/200) ÷ (그 레이어 mask 회색의 가운데값/200) → 0~0.5 깊은 그늘 D→S, 0.5~0.85 S→C(HSV 로 섞음), 0.85~1.05 C 그대로, 1.05~1.4 C→H, 그 위 gloss(흰색에 C 25%), 그 위 fixed(선; 머리 레이어는 선도 깊은 그늘 D = S×0.6 쪽으로 60% 섞음). compose.cjs ramp() 와 같음', shadow: 'S = C 색상을 붉은 쪽으로 14°(노랑 계열 22°) · 채도×1.15+0.05(밝은 색 +0.22) · 밝기×0.55 에 붉은 어둠 [110,30,55] 을 밝은 색 12% / 어두운 색 25% 섞음, D = S×0.6', highlight: 'H = C 를 흰색 쪽으로 40%', innerwear: '기본 속옷(회색 민소매 · 반바지) — 피부색을 바꿔도 그대로, 옷 밑에 늘 깔림', toenail: '발 네일 자리 (신발을 벗으면 보임)', headCandidate: 'head_bald_candidate_orig.png = 맨머리 두상, hair 를 뺐을 때 쓸 머리 뒤판 후보 (order 에 없음)', fixedOnly: 'eyes_line · shoes_buckle · legwarmer_pearl · blush · brows(자두갈색) 는 색 안 바뀜' } }, null, 1));
  console.log(JSON.stringify({ SK, LN, erased, nshade, rep }, null, 0));
})();
