// 💅 기획 23 N-3 손끝 편집본 → 기본 몸(B1)의 손만 바꾼 합본 + 손톱 자리 (저장소 맨 위에서)
//   node server/tools/hand-tips.mjs --edit <doll-hand-tips.png> [--base docs/art-ref/nana-base-blank-v1.png] [--out docs/art-ref/nana-base-blank-v1-hands.png]
//   그다음: node server/tools/extract-layer.mjs --base <out> --name body --kind body   (body_mask·body_fixed 다시 만들기)
// 하는 일
//  1) 편집본을 기본 몸 크기로 늘림 (편집본은 기본 몸을 그대로 줄인 크기라 팔·몸통이 딱 맞음 — 확인함)
//  2) 양손 상자(팔꿈치 아래 ~ 손끝, 소매·몸통 밖) 안만 편집본 픽셀로 바꿈 — 피부색은 기본 몸 팔 색에 맞춤, 상자 위쪽은 부드럽게 섞음
//     → 눈·눈썹·입(편집본에만 있는 얼굴)과 옷 소매·팔 모양은 기본 몸 그대로
//  3) 손톱 자리 = 손끝의 연분홍 타원 10개 → 템플릿(1024×1536) 좌표 [x, y, 폭, 기울기] 출력 (paperdoll NAIL_AT)
import sharp from 'sharp';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1]]] : a), []));
const BASE = args.base || 'docs/art-ref/nana-base-blank-v1.png', EDIT = args.edit, OUT = args.out || 'docs/art-ref/nana-base-blank-v1-hands.png';
if (!EDIT) { console.error('사용법: --edit 손끝편집본.png [--base 기본몸] [--out 합본]'); process.exit(1); }
const T = { foot: [512, 1480], headTop: 196 };

const bi = await sharp(BASE).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = bi.info.width, H = bi.info.height, b = bi.data;
const e = await sharp(EDIT).resize(W, H, { fit: 'fill' }).flatten({ background: '#ffffff' }).removeAlpha().raw().toBuffer();
// 기본 몸 → 템플릿 (extract-layer 와 같은 계산: 흰 배경 아닌 곳 상자)
let y0 = H, y1 = -1, x0 = W, x1 = -1;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 3; if (!(b[i] > 232 && b[i + 1] > 232 && b[i + 2] > 232)) { if (y < y0) y0 = y; if (y > y1) y1 = y; if (x < x0) x0 = x; if (x > x1) x1 = x; } }
const st = (T.foot[1] - T.headTop) / (y1 - y0), bcx = (x0 + x1) / 2;
const toT = (x, y) => [T.foot[0] + (x - bcx) * st, T.foot[1] + (y - y1) * st];

const BOX = [[200, 570, 1300, 1680], [1126, 1500, 1300, 1680]]; // 기본 몸 1696×2528 좌표 — 소매 끝(y≈1260)·몸통 선(x≈590 / 1105) 밖
const FEATHER = 40;
const isSkin = (d, i) => d[i] > 150 && d[i] > d[i + 1] + 15 && d[i + 1] > d[i + 2] && d[i] < 252;
const out = Buffer.from(b);
const nails = [];
for (const [bx0, bx1, by0, by1] of BOX) {
  // 피부색 맞추기: 팔(상자 위쪽 100줄) 피부 평균 비
  const sb = [0, 0, 0, 0], se = [0, 0, 0, 0];
  for (let y = by0; y < by0 + 100; y++) for (let x = bx0; x < bx1; x++) {
    const i = (y * W + x) * 3;
    if (isSkin(b, i)) { sb[0] += b[i]; sb[1] += b[i + 1]; sb[2] += b[i + 2]; sb[3]++; }
    if (isSkin(e, i)) { se[0] += e[i]; se[1] += e[i + 1]; se[2] += e[i + 2]; se[3]++; }
  }
  const k = [0, 1, 2].map((c) => sb[c] / sb[3] / (se[c] / se[3]));
  for (let y = by0; y < by1; y++) for (let x = bx0; x < bx1; x++) {
    const i = (y * W + x) * 3, t = Math.min(1, (y - by0) / FEATHER);
    const white = e[i] > 240 && e[i + 1] > 240 && e[i + 2] > 240;
    for (let c = 0; c < 3; c++) {
      const v = white ? e[i + c] : Math.min(255, e[i + c] * k[c]);
      out[i + c] = Math.round(b[i + c] * (1 - t) + v * t);
    }
  }
  // 손톱 = 손끝 연분홍 (피부보다 밝고 초록·파랑 차이가 작음) 덩어리
  const pink = new Uint8Array(W * H);
  for (let y = by0 + 60; y < by1; y++) for (let x = bx0; x < bx1; x++) {
    const i = (y * W + x) * 3, r = e[i], g = e[i + 1], bl = e[i + 2];
    if (r > 233 && g - bl < 17 && r - g > 40 && r - g < 80) pink[y * W + x] = 1;
  }
  const seen = new Uint8Array(W * H);
  for (let p = 0; p < W * H; p++) if (pink[p] && !seen[p]) {
    const q = [p]; seen[p] = 1; const px = [];
    while (q.length) { const c = q.pop(); px.push(c); const cx = c % W, cy = (c / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = (cy + dy) * W + cx + dx; if (pink[n] && !seen[n]) { seen[n] = 1; q.push(n); } } }
    if (px.length < 60) continue;
    let mx = 0, my = 0; for (const c of px) { mx += c % W; my += (c / W) | 0; } mx /= px.length; my /= px.length;
    let sxx = 0, syy = 0, sxy = 0; for (const c of px) { const dx = (c % W) - mx, dy = ((c / W) | 0) - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
    sxx /= px.length; syy /= px.length; sxy /= px.length;
    const tr = sxx + syy, det = sxx * syy - sxy * sxy, l2 = tr / 2 - Math.sqrt(Math.max(0, tr * tr / 4 - det));
    nails.push({ x: mx, y: my, w: 4 * Math.sqrt(l2), n: px.length, side: bx0 < W / 2 ? 'L' : 'R' });
  }
}
await sharp(out, { raw: { width: W, height: H, channels: 3 } }).png().toFile(OUT);
// 손톱 방향 = 손바닥 가운데 → 손톱 (손끝 쪽이 위가 되게 기울기 = atan2)
const res = [];
for (const side of ['L', 'R']) {
  const ns = nails.filter((n) => n.side === side);
  const pcx = ns.reduce((a, n) => a + n.x, 0) / ns.length + (side === 'L' ? 90 : -90), pcy = ns.reduce((a, n) => a + n.y, 0) / ns.length - 110;
  for (const n of ns) {
    const [tx, ty] = toT(n.x, n.y), ang = Math.atan2(n.x - pcx, -(n.y - pcy));
    res.push([+tx.toFixed(1), +ty.toFixed(1), +(n.w * st).toFixed(1), +ang.toFixed(2)]);
  }
}
console.log(`합본 → ${OUT} (st ${st.toFixed(4)}), 손톱 ${res.length}개`);
console.log(JSON.stringify(res));
