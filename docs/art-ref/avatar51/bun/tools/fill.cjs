// 3b) 옷 밑 몸 그림 준비 (config.json body.fill = 'image' 일 때) → work/fill.png · work/fillkind.bin · doll/head_bald_candidate_orig.png
//   원본: body.src (01-a 자리에 맞춘 기본 몸 그림, 예: gpt/03-body-fit.webp)
//   - 허벅지 · 종아리 바깥선을 줄마다 01-a 보이는 다리 선에 맞춰 가로로 늘림 (치마 끝 · 레그워머 위 이음새가 끊기지 않게)
//   - 피부색 · 선 색을 01-a 기준으로 바꿈
//   - 회색 속옷(민소매 · 반바지) = kind 2, 발톱 = kind 3, 피부 = kind 1
//   - 턱 아래(chinY + 8)만 몸으로 씀. 위쪽 맨머리는 머리 뒤판 후보 그림으로만 따로 저장
const path = require('path'), fs = require('fs'); const L = require('./lib.cjs'); const sharp = L.sharp;
const ROOT = path.resolve(__dirname, '..'), REPO = path.resolve(ROOT, '../../../..'), W = 1024, H = 1536, N = W * H;
const C = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8')), R = C.regions, B = C.body;
const med = (a) => { const b = a.slice().sort((x, y) => x - y); return b[b.length >> 1]; };
const ss = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
(async () => {
  const p = await sharp(path.join(ROOT, 'work/clean.png')).ensureAlpha().raw().toBuffer();
  const cls = fs.readFileSync(path.join(ROOT, 'work/classes.bin'));
  const q = await sharp(path.join(REPO, B.src)).ensureAlpha().raw().toBuffer();
  const HSV = (b, j) => L.hsv(b[j * 4], b[j * 4 + 1], b[j * 4 + 2]);
  const top = R.chinY + 8;
  // 1) 다리 바깥선 맞추기: 줄마다 01-a 보이는 피부의 바깥 끝 − 기본 몸 그림 바깥 끝
  const edge = (buf, y, side, ok) => { if (side < 0) { for (let x = 360; x < 512; x++) if (ok(buf, y * W + x)) return x; } else { for (let x = 664; x > 512; x--) if (ok(buf, y * W + x)) return x; } return null; };
  const qa = (b, j) => b[j * 4 + 3] >= 128, sk = (b, j) => cls[j] === 2 && p[j * 4 + 3] >= 128;
  const [y0, y1] = B.legRows, [s0, s1] = B.legSeamFade; // 다리 보이는 줄 · 위(치마 속) / 아래(레그워머 속)로 줄어드는 길이
  const off = { '-1': new Float32Array(H), '1': new Float32Array(H) };
  for (const side of [-1, 1]) { const raw = []; for (let y = y0; y <= y1; y++) { const a = edge(p, y, side, sk), b = edge(q, y, side, qa); raw.push(a != null && b != null ? a - b : null); }
    const sm = raw.map((v, i) => { const w = raw.slice(Math.max(0, i - 4), i + 5).filter((x) => x != null); return w.length ? med(w) : 0; });
    for (let y = y0; y <= y1; y++) off[side][y] = sm[y - y0];
    for (let y = y0 - s0; y < y0; y++) off[side][y] = sm[0] * ss((y - (y0 - s0)) / s0);
    for (let y = y1 + 1; y <= y1 + s1; y++) off[side][y] = sm[sm.length - 1] * (1 - ss((y - y1) / s1)); }
  const w = Buffer.alloc(N * 4);
  for (let y = 0; y < H; y++) { const ol = off['-1'][y], or = off['1'][y]; const bl = edge(q, y, -1, qa), br = edge(q, y, 1, qa);
    for (let x = 0; x < W; x++) { let sx = x;
      if (ol && bl != null && x < 512) { const lt = bl + ol; sx = x < lt ? (x < Math.min(lt, bl) - 4 ? x : -1) : bl + (x - lt) * (512 - bl) / (512 - lt); }
      if (or && br != null && x >= 512) { const rt = br + or; sx = x > rt ? (x > Math.max(rt, br) + 4 ? x : -1) : 512 + (x - 512) * (br - 512) / (rt - 512); }
      if (sx < 0 || sx > W - 1) continue; const x0 = Math.floor(sx), f = sx - x0, x1 = Math.min(W - 1, x0 + 1), j = y * W + x;
      for (let c = 0; c < 4; c++) w[j * 4 + c] = Math.round(q[(y * W + x0) * 4 + c] * (1 - f) + q[(y * W + x1) * 4 + c] * f); } }
  // 2) 종류 나누기: 회색 속옷 · 발톱 · 피부
  const kind = new Uint8Array(N); const gray = new Uint8Array(N), toe = new Uint8Array(N);
  for (let j = 0; j < N; j++) { if (w[j * 4 + 3] < 8) continue; const [h, s, v] = HSV(w, j), y = (j / W) | 0; const x = j % W; const [ix0, iy0, ix1, iy1] = B.innerBox; if (x >= ix0 && x <= ix1 && y >= iy0 && y <= iy1 && s < 0.14 && v > 105) gray[j] = 1; if (y >= B.toeTop && v > 175 && (s < 0.3 || h > 300 || h < 5)) toe[j] = 1; }
  // 속옷 덩어리에 붙은 선(목둘레 · 진동 · 반바지 끝 · 속옷 옆선)까지 속옷으로
  const g2 = L.dilate(gray, W, H, 5); const tz = L.dilate(toe, W, H, 2);
  for (let j = 0; j < N; j++) { if (w[j * 4 + 3] < 8) continue; const v = HSV(w, j)[2]; kind[j] = gray[j] || (g2[j] && v < 128) ? 2 : toe[j] || (tz[j] && v > 150 && HSV(w, j)[1] < 0.42) ? 3 : 1; }
  // 3) 색 맞추기: 피부 · 선을 01-a 기준으로
  const a1 = [[], [], []], l1 = [[], [], []], a3 = [[], [], []], l3 = [[], [], []];
  for (let j = 0; j < N; j++) { const y = (j / W) | 0; if (y < 600) continue;
    if (cls[j] === 2 && p[j * 4 + 3] > 250) { const v = HSV(p, j)[2]; for (let c = 0; c < 3; c++) (v >= 150 ? a1 : v <= 72 ? l1 : [[], [], []])[c].push(p[j * 4 + c]); }
    if (kind[j] === 1 && w[j * 4 + 3] > 250) { const v = HSV(w, j)[2]; for (let c = 0; c < 3; c++) (v >= 150 ? a3 : v <= 72 ? l3 : [[], [], []])[c].push(w[j * 4 + c]); } }
  const rs = [0, 1, 2].map((c) => med(a1[c]) / Math.max(1, med(a3[c]))), rl = [0, 1, 2].map((c) => med(l1[c]) / Math.max(1, med(l3[c])));
  const out = Buffer.alloc(N * 4);
  for (let j = 0; j < N; j++) { if (w[j * 4 + 3] < 1 || ((j / W) | 0) < top) continue; for (let c = 0; c < 4; c++) out[j * 4 + c] = w[j * 4 + c];
    if (kind[j] === 1) { const v = HSV(w, j)[2], t = v <= 72 ? 1 : v >= 150 ? 0 : (150 - v) / 78; for (let c = 0; c < 3; c++) out[j * 4 + c] = Math.max(0, Math.min(255, Math.round(w[j * 4 + c] * (rs[c] * (1 - t) + rl[c] * t)))); } }
  // 턱 근처(top ± 6) 는 위에서 아래로 서서히 나타나게
  for (let y = top; y < top + 6; y++) for (let x = 0; x < W; x++) { const j = y * W + x; out[j * 4 + 3] = Math.round(out[j * 4 + 3] * (y - top + 1) / 7); }
  await L.save(path.join(ROOT, 'work/fill.png'), out, W, H); fs.writeFileSync(path.join(ROOT, 'work/fillkind.bin'), Buffer.from(kind));
  // 4) 맨머리 두상 = 머리 뒤판 후보 (게임 순서에는 안 넣음, 얼굴 윤곽은 01-a 그대로)
  const hd = Buffer.alloc(N * 4); for (let j = 0; j < (top + 12) * W; j++) { if (q[j * 4 + 3] < 1) continue; for (let c = 0; c < 4; c++) hd[j * 4 + c] = q[j * 4 + c]; const y = (j / W) | 0; if (y > top) hd[j * 4 + 3] = Math.round(q[j * 4 + 3] * (1 - (y - top) / 12)); }
  await L.save(path.join(ROOT, 'doll/head_bald_candidate_orig.png'), hd, W, H);
  let bot = 0, pb = 0; for (let j = 0; j < N; j++) { if (q[j * 4 + 3] >= 128) bot = Math.max(bot, (j / W) | 0); if (p[j * 4 + 3] >= 128) pb = Math.max(pb, (j / W) | 0); }
  const cnt = [0, 0, 0, 0]; for (let j = 0; j < N; j++) if (out[j * 4 + 3] >= 8) cnt[kind[j]]++;
  const info = { src: B.src, skinRatio: rs.map((v) => +v.toFixed(3)), lineRatio: rl.map((v) => +v.toFixed(3)), offsetLeft: [y0, Math.round(off['-1'][y0]), Math.round(off['-1'][(y0 + y1) >> 1]), Math.round(off['-1'][y1])], offsetRight: [y0, Math.round(off['1'][y0]), Math.round(off['1'][(y0 + y1) >> 1]), Math.round(off['1'][y1])], skin: cnt[1], innerwear: cnt[2], toenail: cnt[3], bareSole: bot, shoeSole: pb, floatPx: pb - bot };
  fs.writeFileSync(path.join(ROOT, 'work/fill.json'), JSON.stringify(info, null, 1)); console.log(JSON.stringify(info));
})();
