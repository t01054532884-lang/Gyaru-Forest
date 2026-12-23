// 앞머리가 눈(게임 자리: 눈 0.87 배 · FACE_UP 12px 위)을 얼마나 가리는지 · 앞머리 끝이 기본 번헤어보다 내려오는지
//   node bangcheck.cjs → 머리마다: 눈 · 속눈썹 점 중 가려진 수, 눈 둘레(x 380~644) 앞머리 가장 낮은 끝 y (번헤어와 비교)
const path = require('path'); const sharp = require('sharp'); const W = 1024, H = 1536, N = W * H;
const D = path.join(__dirname, '../doll2'), SC = 0.87, PIV = [[456, 352], [568, 352]], UP = 12;
const raw = async (f) => sharp(f).ensureAlpha().raw().toBuffer();
(async () => {
  const ey = await raw(path.join(D, 'eyes_default_orig.png')), ov = await raw(path.join(D, 'eyes_over_orig.png'));
  const eye = new Uint8Array(N); // 게임 눈 자리
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = x < 512 ? 0 : 1, [px, py] = PIV[i]; const sx = Math.round(px + (x - px) / SC), sy = Math.round(py + (y + UP - py) / SC); if (sx < 0 || sy < 0 || sx >= W || sy >= H || (i === 0) !== (sx < 512)) continue; const j = (sy * W + sx) * 4 + 3; if (ey[j] > 100 || ov[j] > 100) eye[y * W + x] = 1; }
  let ne = 0, eTop = H; for (let k = 0; k < N; k++) if (eye[k]) { ne++; eTop = Math.min(eTop, (k / W) | 0); }
  // 앞머리 끝 = x 380~644 칸마다, 위(y 100)에서 내려오며 처음 머리가 끊기는 y 의 최댓값(얼굴 구멍 위쪽) — 옆머리는 빼려고 가운데 칸만
  const bang = (b) => { let lo = 0; for (let x = 400; x <= 624; x++) { let y = 100; while (y < 600 && b[(y * W + x) * 4 + 3] <= 128) y++; while (y < 600 && b[(y * W + x) * 4 + 3] > 128) y++; if (y < 600) lo = Math.max(lo, y); } return lo; };
  const rows = [['bun(기본)', path.join(__dirname, '../../bun/doll/hair_front_orig.png')], ...['hime', 'high_pony', 'side_wave', 'two_side_up', 'wolf', 'mori_curl'].map((id) => [id, path.join(D, 'hair_front_' + id + '_orig.png')])];
  const out = { eye_px: ne, eye_top: eTop };
  for (const [id, f] of rows) { const b = await raw(f); let cov = 0; let side = 0; for (let k = 0; k < N; k++) if (eye[k] && b[k * 4 + 3] > 128) { cov++; const x = k % W; if (x < 400 || x > 624) side++; } out[id] = { eye_covered: cov, of_which_outer_corner: side, bang_end_y: bang(b) }; }
  console.log(JSON.stringify(out));
})();
