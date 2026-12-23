// 8) 3팀용 몸 윤곽 · 좌표 → ../doll/body-outline.json (원본 01-a 픽셀 = 게임 좌표)
// 맨몸(옷 없이, 머리 포함) 실루엣의 줄별 칸(4px 마다) + 옷 입은 실루엣 줄별 칸 + 바깥 윤곽선 점(시계 방향, 2px 간격으로 솎음)
const path = require('path'), fs = require('fs'); const L = require('./lib.cjs'); const sharp = L.sharp;
const ROOT = path.resolve(__dirname, '..'), W = 1024, H = 1536, N = W * H;
const spans = (m, y) => { const r = []; let st = -1; for (let x = 0; x <= W; x++) { const v = x < W && m[y * W + x]; if (v && st < 0) st = x; if (!v && st >= 0) { r.push([st, x - 1]); st = -1; } } return r; };
function contour(m) { // 바깥 윤곽 따라가기 (Moore)
  let s = -1; for (let j = 0; j < N && s < 0; j++) if (m[j]) s = j; const D = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const pts = []; let x = s % W, y = (s / W) | 0, d = 6, n = 0; const sx = x, sy = y;
  do { pts.push([x, y]); let k; for (k = 0; k < 8; k++) { const dd = (d + 6 + k) % 8, nx = x + D[dd][0], ny = y + D[dd][1]; if (nx >= 0 && ny >= 0 && nx < W && ny < H && m[ny * W + nx]) { x = nx; y = ny; d = dd; break; } } if (k === 8) break; } while ((x !== sx || y !== sy) && ++n < 40000);
  return pts.filter((_, i) => i % 2 === 0); }
(async () => {
  const load = async (f) => { const p = await sharp(path.join(ROOT, f)).ensureAlpha().raw().toBuffer(); const m = new Uint8Array(N); for (let j = 0; j < N; j++) m[j] = p[j * 4 + 3] >= 128 ? 1 : 0; return L.largest(m, W, H); };
  const nude = await load('work/nude.png'), dressed = await load('work/compose.png');
  const rows = (m) => { const o = {}; for (let y = 0; y < H; y += 4) { const s = spans(m, y); if (s.length) o[y] = s; } return o; };
  const bn = L.bbox(nude, W, H);
  const out = { note: '번헤어 기본 몸 (원본 gpt/01-a.webp 픽셀 = 게임 1024×1536 좌표). nude = 옷 없는 몸(머리 포함), dressed = 기본 옷 입은 모습. rows: y → [[x0,x1],...] (4px 마다). contour: 맨몸 바깥 윤곽 점', frame: { w: W, h: H, top: bn.y0, sole: bn.y1, waistCx: +L.waistCenter(nude, W, H).toFixed(1) },
    keypoints: '관절점 · 각도는 synchro/REF-BODY.md (같은 원본 좌표) 그대로 — 우리 레이어를 다시 쌓은 그림이 그 표와 각도 차 0.0~0.1° 로 맞음', nude: { bbox: bn, rows: rows(nude), contour: contour(nude) }, dressed: { bbox: L.bbox(dressed, W, H), rows: rows(dressed) } };
  fs.writeFileSync(path.join(ROOT, 'doll/body-outline.json'), JSON.stringify(out)); console.log('outline', out.frame, 'contour', out.nude.contour.length);
})();
