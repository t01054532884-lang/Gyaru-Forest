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
  const src = [Buffer.from(skin), Buffer.from(fx)];
  for (const n of meta.nails) { const c = cen[n.name.includes('-L-') ? 'L' : 'R'], t = (n.angleDeg * Math.PI) / 180; let ux = Math.cos(t), uy = Math.sin(t); if (ux * (n.cx - c[0] / c[2]) + uy * (n.cy - c[1] / c[2]) < 0) { ux = -ux; uy = -uy; }
    const rx = n.cx - (ux * n.len) / 2, ry = n.cy - (uy * n.len) / 2, joints = /thumb|pinky/.test(n.name) ? [-56, -128] : [-60, -152];
    for (let y = Math.max(1, Math.floor(n.cy) - 260); y < Math.min(H - 2, n.cy + 260); y++) for (let x = Math.max(1, Math.floor(n.cx) - 260); x < Math.min(W - 2, n.cx + 260); x++) { const dx = x - rx, dy = y - ry, al = dx * ux + dy * uy, pp = -dx * uy + dy * ux, ap = Math.abs(pp); if (ap > 76 || al < -175 || al > n.len * 1.6) continue; const j = (y * W + x) * 4;
      const k = 1 - 0.09 * sm(-95, 5, al), f = k + (1 - k) * sm(46, 74, ap); // 손끝 쪽 폭 91%
      if (f < 0.9995) { const q = pp / f, sx = rx + ux * al - uy * q, sy = ry + uy * al + ux * q, X = Math.floor(sx), Y = Math.floor(sy), a = sx - X, b = sy - Y, w = [(1 - a) * (1 - b), a * (1 - b), (1 - a) * b, a * b], o = [(Y * W + X) * 4, (Y * W + X + 1) * 4, ((Y + 1) * W + X) * 4, ((Y + 1) * W + X + 1) * 4]; [skin, fx].forEach((D, i) => { let A = 0; const C = [0, 0, 0]; for (let e = 0; e < 4; e++) { const al4 = src[i][o[e] + 3] * w[e]; A += al4; for (let c4 = 0; c4 < 3; c4++) C[c4] += src[i][o[e] + c4] * al4; } D[j + 3] = Math.round(A); if (A > 0) for (let c4 = 0; c4 < 3; c4++) D[j + c4] = Math.round(C[c4] / A); }); }
      if (skin[j + 3]) for (const jt of joints) for (const off of [-3.5, 4]) { const len = off < 0 ? 17 : 12, d = al - (jt + off - (pp / 24) ** 2 * (off < 0 ? 3 : -3)); if (Math.abs(d) < 8 && ap < len + 5) { const g = 34 * Math.exp(-((d / 2.1) ** 2)) * (1 - sm(len - 8, len + 4, ap)); for (let c4 = 0; c4 < 3; c4++) skin[j + c4] = Math.max(0, Math.round(skin[j + c4] - g)); } } } }
  // 외곽선 바깥쪽을 3.4px 깎음 (10 → 6.6px)
  { const R = 3.4, al = new Uint8Array(W * H), pts = []; for (let p = 0; p < W * H; p++) al[p] = Math.max(skin[p * 4 + 3], fx[p * 4 + 3]); for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.hypot(x, y); if (d <= R + 0.5) pts.push([y * W + x, Math.min(1, R + 0.5 - d)]); }
    const out = new Uint8Array(al); for (let y = 5; y < H - 5; y++) for (let x = 5; x < W - 5; x++) { const p = y * W + x; if (!al[p]) continue; let m = al[p]; for (const [o, w] of pts) { const v = 255 - (255 - al[p + o]) * w; if (v < m) m = v; } out[p] = m; }
    for (let p = 0; p < W * H; p++) if (out[p] < al[p]) { const k = out[p] / al[p]; skin[p * 4 + 3] = Math.round(skin[p * 4 + 3] * k); fx[p * 4 + 3] = Math.round(fx[p * 4 + 3] * k); } }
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
  fs.writeFileSync(path.join(OUT, 'nail51.json'), JSON.stringify(out));
  console.log('ok', ow + '×' + oh, sizes, 'total', Math.round((sizes.skin + sizes.fixed + sizes.bare) / 1024) + 'KB');
  console.log(nails.map((n) => `${n.name} len ${n.len} tip ${n.tip}`).join('\n'));
})();
