// 흰 배경 소품 묶음 그림 → 소품 하나씩 투명 PNG로 자르기
// node cut.mjs <sheet.png> <outDir> <prefix>
import fs from 'fs'; import { PNG } from 'pngjs';
const [src, outDir, prefix] = process.argv.slice(2);
const p = PNG.sync.read(fs.readFileSync(src));
const W = p.width, H = p.height, D = p.data;
const ink = new Uint8Array(W * H);
for (let i = 0; i < W * H; i++) { const r = D[i * 4], g = D[i * 4 + 1], b = D[i * 4 + 2]; if (Math.min(r, g, b) < 236) ink[i] = 1; }
// 묶기용 넓히기 (가까운 조각을 한 소품으로)
const G = 14, grow = new Uint8Array(W * H);
// 가로 → 세로 분리형 넓히기
const tmp = new Uint8Array(W * H);
for (let y = 0; y < H; y++) { let last = -1e9; for (let x = 0; x < W; x++) { if (ink[y * W + x]) last = x; if (x - last <= G) tmp[y * W + x] = 1; } last = 1e9; for (let x = W - 1; x >= 0; x--) { if (ink[y * W + x]) last = x; if (last - x <= G) tmp[y * W + x] = 1; } }
for (let x = 0; x < W; x++) { let last = -1e9; for (let y = 0; y < H; y++) { if (tmp[y * W + x]) last = y; if (y - last <= G) grow[y * W + x] = 1; } last = 1e9; for (let y = H - 1; y >= 0; y--) { if (tmp[y * W + x]) last = y; if (last - y <= G) grow[y * W + x] = 1; } }
// 연결 영역
const lab = new Int32Array(W * H); let n = 0; const boxes = [];
const st = new Int32Array(W * H);
for (let i = 0; i < W * H; i++) {
  if (!grow[i] || lab[i]) continue;
  n++; let sp = 0; st[sp++] = i; lab[i] = n; let x0 = W, y0 = H, x1 = 0, y1 = 0, cnt = 0;
  while (sp) { const j = st[--sp]; const x = j % W, y = j / W | 0; if (ink[j]) cnt++;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    for (const k of [j - 1, j + 1, j - W, j + W]) if (k >= 0 && k < W * H && grow[k] && !lab[k] && Math.abs((k % W) - x) <= 1) { lab[k] = n; st[sp++] = k; } }
  boxes.push({ id: n, x0, y0, x1, y1, cnt });
}
const keep = boxes.filter((b) => b.cnt > 1500).sort((a, b) => (Math.round(a.y0 / 200) - Math.round(b.y0 / 200)) || a.x0 - b.x0);
fs.mkdirSync(outDir, { recursive: true });
const out = [];
keep.forEach((b, k) => {
  const pad = 6, x0 = Math.max(0, b.x0 - pad), y0 = Math.max(0, b.y0 - pad), x1 = Math.min(W - 1, b.x1 + pad), y1 = Math.min(H - 1, b.y1 + pad);
  const w = x1 - x0 + 1, h = y1 - y0 + 1; const o = new PNG({ width: w, height: h });
  // 이 소품 영역(lab==id)만, 바깥 흰색은 테두리에서 채우기로 투명
  const bg = new Uint8Array(w * h); const q = [];
  const isWhite = (x, y) => { const s = ((y0 + y) * W + x0 + x) * 4; return Math.min(D[s], D[s + 1], D[s + 2]) >= 228 || lab[(y0 + y) * W + x0 + x] !== b.id; };
  for (let x = 0; x < w; x++) { q.push(x, 0, x, h - 1); } for (let y = 0; y < h; y++) { q.push(0, y, w - 1, y); }
  while (q.length) { const y = q.pop(), x = q.pop(); if (x < 0 || y < 0 || x >= w || y >= h) continue; const i = y * w + x; if (bg[i] || !isWhite(x, y)) continue; bg[i] = 1; q.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1); }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = ((y0 + y) * W + x0 + x) * 4, d = (y * w + x) * 4; for (let c = 0; c < 3; c++) o.data[d + c] = D[s + c]; o.data[d + 3] = bg[y * w + x] ? 0 : 255; }
  const name = `${prefix}-${String(k + 1).padStart(2, '0')}.png`;
  fs.writeFileSync(`${outDir}/${name}`, PNG.sync.write(o)); out.push(`${name} ${w}x${h}`);
});
console.log(out.join('\n'));
