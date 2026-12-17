// W1 퍼 레그워머 뒷모습 (12/18, 0크레딧, 3팀 belt49 fur_warmer-back-holes): 앞 그림에서 리본·하트 참을 지우고 옆 퍼로 메움 → legs-fur_warmer_back_{mask,fixed}.png (BACK45 방식)
//  지울 곳(Z): 핫핑크 리본 픽셀(줄마다 왼끝~오른끝) ± PAD, 리본 매듭 줄(y<KNOT)은 리본 바깥쪽 끝부터 매듭 안쪽 끝 + PAD 까지 (하트 참 포함)
//  메우기: Z 픽셀마다 다리 안쪽으로 SHIFT 만큼 옮긴 자리의 mask·fixed 를 복사 (그 자리도 Z면 SHIFT 를 더 늘림) → 퍼 결이 이어짐
//  skin(무릎 맨살)은 뒤에서 안 씀 (back45 = skin 없음)
const sharp = require('sharp');
const G = process.argv[2] || 'C:/Users/t0105/garu-app', D = G + '/public/doll/', W = 1024, H = 1536, N = W * H;
const PAD = 7, KNOT = 1240, SHIFT = [60, 75, 90, 105, 120, 135, 150, 40];
const rd = (f) => sharp(D + f).ensureAlpha().raw().toBuffer();
(async () => {
  const M = await rd('legs-fur_warmer_mask.png'), F = await rd('legs-fur_warmer_fixed.png');
  const pk = (p) => F[p * 4 + 3] > 60 && F[p * 4] > 150 && F[p * 4] - F[p * 4 + 1] > 70;
  const Z = new Uint8Array(N);
  for (const side of [0, 1]) { // 0 = 왼다리(리본 왼쪽 바깥), 1 = 오른다리
    const xa = side ? 512 : 0, xb = side ? W : 512; let knotIn = side ? W : 0;
    for (let y = 1150; y < 1380; y++) { let l = -1, r = -1; for (let x = xa; x < xb; x++) if (pk(y * W + x)) { if (l < 0) l = x; r = x; } if (l >= 0 && y < KNOT) knotIn = side ? Math.min(knotIn, l) : Math.max(knotIn, r); }
    for (let y = 1150; y < 1380; y++) { let l = -1, r = -1; for (let x = xa; x < xb; x++) if (pk(y * W + x)) { if (l < 0) l = x; r = x; }
      if (l < 0) continue; let x0 = l - PAD, x1 = r + PAD;
      if (y < KNOT) { if (side) x1 = Math.max(x1, W - 1 - 0) && r + PAD + 30; else x0 = l - PAD - 30; } // 매듭 줄: 바깥쪽 하트 참까지
      for (let yy = y - PAD; yy <= y + PAD; yy++) for (let x = Math.max(xa, x0); x <= Math.min(xb - 1, x1); x++) Z[yy * W + x] = 1; }
  }
  const OM = Buffer.from(M), OF = Buffer.from(F); let fill = 0, miss = 0;
  for (let p = 0; p < N; p++) { if (!Z[p]) continue; const x = p % W, dir = x < 512 ? 1 : -1; OM[p * 4 + 3] = 0; OF[p * 4 + 3] = 0;
    const had = M[p * 4 + 3] > 20 || F[p * 4 + 3] > 20; if (!had) continue; // 원래 비어 있던 곳(다리 밖)은 그대로 비움
    let ok = false; for (const s of SHIFT) { const q = p + dir * s; const ao = Math.max(M[p * 4 + 3], F[p * 4 + 3]), aq = Math.max(M[q * 4 + 3], F[q * 4 + 3]); if (Z[q] || aq < Math.min(ao, 230)) continue; /* 원래만큼 불투명한 자리에서만 (구멍 방지) */ M.copy(OM, p * 4, q * 4, q * 4 + 4); F.copy(OF, p * 4, q * 4, q * 4 + 4); ok = true; break; }
    ok ? fill++ : miss++; }
  // 남은 핫핑크(경계 흐린 픽셀) 지움
  for (let p = 0; p < N; p++) if (OF[p * 4 + 3] && OF[p * 4] > 150 && OF[p * 4] - OF[p * 4 + 1] > 60) OF[p * 4 + 3] = 0;
  const sv = (b, f) => sharp(b, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(D + f);
  await sv(OM, 'legs-fur_warmer_back_mask.png'); await sv(OF, 'legs-fur_warmer_back_fixed.png');
  console.log('메움', fill, '못 메움', miss);
})();
