// 51 네일 화면 손 → public/doll51/nail (3팀 12/24, 관리자팀 요청)
// 재료: docs/art-ref/avatar51/nail/layers (그림 세션 hands.cjs 결과, 1536×1024 · 읽기만)
// 만드는 것: hands_skin.webp (회색 명암) · hands_fixed.webp (선 · 빛) · nails_bare.webp (분홍 맨손톱 10개 한 장) · nail51.json
//   - 두 손이 있는 칸만 잘라 SCALE 배로 줄임. 좌표는 줄인 그림 기준
//   - 손톱마다: 뿌리(root) · 손끝 방향(u, 손바닥 가운데에서 먼 쪽) · 길이 · 폭 · 뿌리→손끝 거리(tip, 손 알파가 끝나는 곳)
// 실행 (garu-forest 에서): NODE_PATH=server/node_modules node docs/art-ref/avatar51/tools/nail51-build.cjs
const path = require('path'), fs = require('fs'), sharp = require('sharp');
const ROOT = path.resolve(__dirname, '../../../..'), SRC = path.join(ROOT, 'docs/art-ref/avatar51/nail/layers'), OUT = path.join(ROOT, 'public/doll51/nail');
const SCALE = 0.75, PAD = 70; // 긴 손톱이 손끝 밖으로 자랄 자리 (원본 px)
const W = 1536, H = 1024;
const raw = async (f) => (await sharp(path.join(SRC, f)).ensureAlpha().raw().toBuffer());

// 판 번호: 파일 내용 sha1 앞 8자리. 게임이 그림 주소에 ?v= 로 붙임 (배포 직후 새 json + 옛 그림 섞임 막기)
const verOf = (dir) => Object.fromEntries(fs.readdirSync(dir).filter((f) => f.endsWith('.webp') && fs.statSync(path.join(dir, f)).isFile()).sort().map((f) => [f, require('crypto').createHash('sha1').update(fs.readFileSync(path.join(dir, f))).digest('hex').slice(0, 8)]));
// ── 외곽선 · 음영을 새로 (제작자 12/24 "외곽선 지저분 · 음영이 선만 있어 어색"): 손 실루엣에서 거리장을 만들어 얇고 고른 선 + 부드러운 그라데이션 ──
const LINE = [88, 30, 42], LINE_W = 4.3, INSET = 3.2; // 선 색 · 두께 · 원래 바깥선에서 들여 그리는 양 (1536 px)
async function redraw(skin, fx, KN) {
  const S2 = 2, w = W * S2, h = H * S2, sil = Buffer.alloc(W * H); let yb = 0;
  for (let p = 0; p < W * H; p++) { sil[p] = Math.max(skin[p * 4 + 3], fx[p * 4 + 3]); if (skin[p * 4 + 3] > 200) yb = Math.max(yb, (p / W) | 0); }
  yb -= 6; const ext = Buffer.from(sil); for (let y = yb; y < H; y++) sil.copy(ext, y * W, (yb - 4) * W, (yb - 3) * W); // 손목 아래로 이어 그려 끝에 가로선이 안 생기게
  const one = (b, ww, hh) => sharp(b, { raw: { width: ww, height: hh, channels: 1 } });
  const up = await sharp(await one(ext, W, H).blur(1.8).toColourspace('b-w').raw().toBuffer(), { raw: { width: W, height: H, channels: 1 } }).resize(w, h, { kernel: 'cubic' }).toColourspace('b-w').raw().toBuffer();
  // 정확한 거리 (Felzenszwalb): 안쪽 점 → 가장 가까운 바깥
  const D = new Float32Array(w * h), INF = 1e9; for (let p = 0; p < w * h; p++) D[p] = up[p] >= 128 ? INF : 0;
  const n = Math.max(w, h), v = new Int32Array(n), z = new Float64Array(n + 1), g = new Float64Array(n);
  const d1 = (off, st, len) => { let k = 0; for (let q = 0; q < len; q++) g[q] = D[off + q * st]; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < len; q++) { let s = (g[q] + q * q - g[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]); while (s <= z[k]) { k--; s = (g[q] + q * q - g[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]); } k++; v[k] = q; z[k] = s; z[k + 1] = INF; } k = 0; for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; D[off + q * st] = Math.min(INF, (q - v[k]) ** 2 + g[v[k]]); } };
  for (let x = 0; x < w; x++) d1(x, w, h); for (let y = 0; y < h; y++) d1(y * w, 1, w);
  const d = new Float32Array(W * H), cs = new Float32Array(W * H), cl = new Float32Array(W * H), c01 = (a) => Math.max(0, Math.min(1, a));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = y * W + x; let a = 0, b = 0, m = 0; for (let e = 0; e < 4; e++) { const r = Math.sqrt(D[(y * 2 + (e >> 1)) * w + x * 2 + (e & 1)]) / 2 - INSET; a += r; const s = c01(r * 1.4 + 0.5); b += s; m += s * c01((LINE_W - r) * 1.4 + 0.5); } d[p] = a / 4; cs[p] = b / 4; cl[p] = m / 4; }
  // 부드러운 바탕 그늘 = 원래 칠한 그늘을 넓게 흐린 것
  const box = (a, r) => { const o = new Float32Array(a.length), t2 = new Float32Array(a.length); for (let y = 0; y < H; y++) { let s = 0; for (let x = -r; x < W; x++) { if (x + r < W) s += a[y * W + x + r]; if (x - r - 1 >= 0) s -= a[y * W + x - r - 1]; if (x >= 0) t2[y * W + x] = s; } } for (let x = 0; x < W; x++) { let s = 0; for (let y = -r; y < H; y++) { if (y + r < H) s += t2[(y + r) * W + x]; if (y - r - 1 >= 0) s -= t2[(y - r - 1) * W + x]; if (y >= 0) o[y * W + x] = s / (2 * r + 1) ** 2; } } return o; };
  let A = new Float32Array(W * H), B = new Float32Array(W * H); for (let p = 0; p < W * H; p++) if (d[p] > LINE_W + 1) { A[p] = 255 - skin[p * 4]; B[p] = 1; }
  for (let i = 0; i < 3; i++) { A = box(A, 7); B = box(B, 7); }
  const dm = box(box(d.map((q) => Math.min(q, 60)), 3), 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = y * W + x, j = p * 4, cut = y > yb ? 0 : 1; const a = Math.round(cs[p] * 255 * cut), L = Math.round(cl[p] * 255 * cut);
    let s = 0; if (a) { const gx = x > 0 && x < W - 1 ? dm[p + 1] - dm[p - 1] : 0, gy = y > 0 && y < H - 1 ? dm[p + W] - dm[p - W] : 0, m = Math.hypot(gx, gy) || 1, dir = Math.max(0, (-gx * 0.8 - gy * 0.6) / m), r = Math.max(0, d[p] - LINE_W); s = (B[p] > 0.02 ? (A[p] / B[p]) * 1.15 : 0) + 20 * Math.exp(-r / 5) + 34 * dir * Math.exp(-((r / 13) ** 2)) + KN[p]; }
    const q = Math.max(120, Math.round(255 - s)); skin[j] = skin[j + 1] = skin[j + 2] = q; skin[j + 3] = a; fx[j] = LINE[0]; fx[j + 1] = LINE[1]; fx[j + 2] = LINE[2]; fx[j + 3] = L; }
}
(async () => {
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  const meta = JSON.parse(fs.readFileSync(path.join(SRC, 'nails.json'), 'utf8'));
  const skin = await raw('hands_skin.png');
  // 두 손 칸 (피부 · 선 · 손톱 다 합친 것) + 위 · 옆 여백
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  const files = ['hands_skin.png', 'hands_fixed.png', ...meta.nails.map((n) => n.name + '.png')];
  const bufs = {};
  for (const f of files) { const b = await raw(f); bufs[f] = b; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (b[(y * W + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  x0 = Math.max(0, x0 - PAD); y0 = Math.max(0, y0 - PAD); x1 = Math.min(W - 1, x1 + PAD); y1 = Math.min(H - 1, y1 + 4);
  // 손톱 밑 피부를 고르게 (관리자팀 12/24): 네일을 좁혀도 밑의 얼룩이 안 드러나게, 손톱 자리 둘레를 손가락 밝기로
  for (const n of meta.nails) { const t = (n.angleDeg * Math.PI) / 180, ux = Math.cos(t), uy = Math.sin(t), R = Math.ceil(n.len); for (let y = Math.floor(n.cy) - R; y <= n.cy + R; y++) for (let x = Math.floor(n.cx) - R; x <= n.cx + R; x++) { if (x < 0 || y < 0 || x >= W || y >= H) continue; const dx = x - n.cx, dy = y - n.cy, al = Math.abs(dx * ux + dy * uy), pp = Math.abs(-dx * uy + dy * ux), j = (y * W + x) * 4; if (al > n.len / 2 + 16 || pp > n.width * 0.72 || !skin[j + 3]) continue; const g = Math.round(252 - 26 * Math.max(0, (pp / n.width - 0.42) / 0.3)); skin[j] = skin[j + 1] = skin[j + 2] = g; } }
  // ── 손 다듬기 (제작자 12/24 "스티커처럼 보여"): 손끝을 살짝 좁히고 · 관절에 옅은 음영 · 외곽선을 얇게 ──
  const fx = bufs['hands_fixed.png'], cen = { L: [0, 0, 0], R: [0, 0, 0] }, sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (skin[(y * W + x) * 4 + 3] > 128) { const p = cen[x < W / 2 ? 'L' : 'R']; p[0] += x; p[1] += y; p[2]++; }
  const src = [Buffer.from(skin), Buffer.from(fx)], KN = new Float32Array(W * H);
  for (const n of meta.nails) { const c = cen[n.name.includes('-L-') ? 'L' : 'R'], t = (n.angleDeg * Math.PI) / 180; let ux = Math.cos(t), uy = Math.sin(t); if (ux * (n.cx - c[0] / c[2]) + uy * (n.cy - c[1] / c[2]) < 0) { ux = -ux; uy = -uy; }
    const rx = n.cx - (ux * n.len) / 2, ry = n.cy - (uy * n.len) / 2, joints = /thumb|pinky/.test(n.name) ? [-56, -128] : [-60, -152];
    for (let y = Math.max(1, Math.floor(n.cy) - 260); y < Math.min(H - 2, n.cy + 260); y++) for (let x = Math.max(1, Math.floor(n.cx) - 260); x < Math.min(W - 2, n.cx + 260); x++) { const dx = x - rx, dy = y - ry, al = dx * ux + dy * uy, pp = -dx * uy + dy * ux, ap = Math.abs(pp); if (ap > 76 || al < -175 || al > n.len * 1.6) continue; const j = (y * W + x) * 4;
      const k = 1 - 0.09 * sm(-95, 5, al), f = k + (1 - k) * sm(46, 74, ap); // 손끝 쪽 폭 91%
      if (f < 0.9995) { const q = pp / f, sx = rx + ux * al - uy * q, sy = ry + uy * al + ux * q, X = Math.floor(sx), Y = Math.floor(sy), a = sx - X, b = sy - Y, w = [(1 - a) * (1 - b), a * (1 - b), (1 - a) * b, a * b], o = [(Y * W + X) * 4, (Y * W + X + 1) * 4, ((Y + 1) * W + X) * 4, ((Y + 1) * W + X + 1) * 4]; [skin, fx].forEach((D, i) => { let A = 0; const C = [0, 0, 0]; for (let e = 0; e < 4; e++) { const al4 = src[i][o[e] + 3] * w[e]; A += al4; for (let c4 = 0; c4 < 3; c4++) C[c4] += src[i][o[e] + c4] * al4; } D[j + 3] = Math.round(A); if (A > 0) for (let c4 = 0; c4 < 3; c4++) D[j + c4] = Math.round(C[c4] / A); }); }
      // 관절: 옅게 번지는 그늘 + 짧은 주름 2~3줄 (선만 있으면 어색 → 가장자리로 갈수록 사라지게)
      for (let q = 0; q < 2; q++) { const e = al - joints[q]; if (Math.abs(e) > 34 || ap > 40) continue; const side = 1 - sm(10, 30, ap); let g = (q ? 13 : 9) * Math.exp(-((e / 11) ** 2)) * (1 - sm(14, 38, ap)); for (const [o, len, a] of q ? [[-8, 15, 15], [0, 21, 24], [8, 14, 14]] : [[-3.5, 15, 16], [4.5, 12, 13]]) g += a * Math.exp(-(((e - o + (o < 0 ? -1 : 1) * (pp / 15) ** 2) / 1.9) ** 2)) * (1 - sm(len * 0.35, len, ap)) * side; KN[y * W + x] = Math.max(KN[y * W + x], g); } } }
  await redraw(skin, fx, KN);
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1, ow = Math.round(cw * SCALE), oh = Math.round(ch * SCALE);
  const save = async (buf, name, opt) => {
    await sharp(buf, { raw: { width: W, height: H, channels: 4 } }).extract({ left: x0, top: y0, width: cw, height: ch }).resize(ow, oh, { kernel: 'lanczos3' }).webp(opt).toFile(path.join(OUT, name));
    return fs.statSync(path.join(OUT, name)).size;
  };
  // 분홍 맨손톱 10개 → 한 장
  const bare = Buffer.alloc(W * H * 4);
  for (const n of meta.nails) { const b = bufs[n.name + '.png']; for (let j = 0; j < W * H; j++) { const a = b[j * 4 + 3]; if (!a) continue; const A = bare[j * 4 + 3] / 255, B = a / 255, o = B + A * (1 - B); for (let c = 0; c < 3; c++) bare[j * 4 + c] = Math.round((b[j * 4 + c] * B + bare[j * 4 + c] * A * (1 - B)) / o); bare[j * 4 + 3] = Math.round(o * 255); } }
  const sizes = {
    skin: await save(skin, 'hands_skin.webp', { quality: 90, alphaQuality: 100 }),
    fixed: await save(bufs['hands_fixed.png'], 'hands_fixed.webp', { quality: 92, alphaQuality: 100 }),
    bare: await save(bare, 'nails_bare.webp', { quality: 92, alphaQuality: 100 }),
  };
  // 손바닥 가운데 (그림 왼손 · 오른손): 피부 알파 무게중심
  const palm = { L: [0, 0, 0], R: [0, 0, 0] };
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (skin[(y * W + x) * 4 + 3] > 128) { const p = palm[x < W / 2 ? 'L' : 'R']; p[0] += x; p[1] += y; p[2]++; }
  for (const k of ['L', 'R']) palm[k] = [palm[k][0] / palm[k][2], palm[k][1] / palm[k][2]];
  const alphaAt = (x, y) => { const xi = Math.round(x), yi = Math.round(y); if (xi < 0 || yi < 0 || xi >= W || yi >= H) return 0; return Math.max(skin[(yi * W + xi) * 4 + 3], bufs['hands_fixed.png'][(yi * W + xi) * 4 + 3]); };
  const nails = meta.nails.map((n) => {
    const side = n.name.includes('-L-') ? 'L' : 'R', pc = palm[side];
    const a = (n.angleDeg * Math.PI) / 180; let u = [Math.cos(a), Math.sin(a)];
    if (u[0] * (n.cx - pc[0]) + u[1] * (n.cy - pc[1]) < 0) u = [-u[0], -u[1]]; // 손끝 = 손바닥에서 먼 쪽
    const root = [n.cx - (u[0] * n.len) / 2, n.cy - (u[1] * n.len) / 2];
    let tip = n.len; while (tip < n.len * 2.5 && alphaAt(root[0] + u[0] * tip, root[1] + u[1] * tip) > 60) tip++; // 뿌리 → 손 윤곽 끝(선 바깥)
    const S = (v) => +(v * SCALE).toFixed(1);
    return { name: n.name.replace('nail-', ''), root: [S(root[0] - x0), S(root[1] - y0)], u: u.map((v) => +v.toFixed(4)), len: S(n.len), width: S(n.width), tip: S(tip) };
  });
  const out = { note: '51 네일 화면 손 (nail51-build.cjs 로 만듦 — 직접 고치지 말 것). 좌표 = 이 폴더 그림 px. 쌓기: hands_skin(회색 × 피부색, 그늘은 붉은 쪽) → hands_fixed → 네일(없으면 nails_bare)', size: [ow, oh], scale: SCALE, crop: [x0, y0, cw, ch], baseSkin: meta.baseSkin, nails };
  out.v = verOf(OUT);
  fs.writeFileSync(path.join(OUT, 'nail51.json'), JSON.stringify(out));
  console.log('ok', ow + '×' + oh, sizes, 'total', Math.round((sizes.skin + sizes.fixed + sizes.bare) / 1024) + 'KB');
  console.log(nails.map((n) => `${n.name} len ${n.len} tip ${n.tip}`).join('\n'));
})();
