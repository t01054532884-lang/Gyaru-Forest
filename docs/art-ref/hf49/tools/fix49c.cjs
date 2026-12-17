// 3팀 검수(belt49, 12/18) 반영 — 레그워머 2종 (fix49 · fix49b 다음)
//  1) W1·W2 발 지우기: 밑단 아래 발(기본 몸 흰 양말 + 발 선)은 편집본에서 '기본 몸과 같은 곳'(y≥1380) → mask·skin·fixed·erase 에서 지움
//     (3팀이 줄로 자르지 않고 신발 위에 그대로 그리게)
//  2) W2 정강이 구멍: 베이지 호피가 기본 몸 다리 살색과 같아 '안 바뀐 곳'으로 빠짐 → 다리마다 줄별 왼끝~오른끝 사이 빈칸을 편집본 색으로 fixed 에 채움
//  3) W1 회색 테두리: 퍼 가장자리의 밝고 색이 약한 픽셀이 fixed(색 안 바뀜)로 빠져 브라운·블랙에서 회색 테두리 → mask 로 옮김 (핫핑크 리본은 채도가 높아 남음)
// 사용: node fix49c.cjs <garu-app 경로>
const sharp = require('sharp');
const G = process.argv[2] || 'C:/Users/t0105/garu-app', D = G + '/public/doll/', E = G + '/docs/art-ref/hf49/';
const W = 1024, H = 1536, N = W * H;
const rd = async (f) => sharp(f).ensureAlpha().raw().toBuffer();
const wr = (buf, f) => sharp(buf, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(f);
(async () => {
  const bi = await sharp(G + '/docs/art-ref/nana-base-blank-v1.png').removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const BW = bi.info.width, BH = bi.info.height, b = bi.data;
  let by0 = BH, by1 = -1, bx0 = BW, bx1 = -1;
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) { const i = (y * BW + x) * 3; if (!(b[i] > 232 && b[i + 1] > 232 && b[i + 2] > 232)) { if (y < by0) by0 = y; if (y > by1) by1 = y; if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; } }
  const st = (1480 - 196) / (by1 - by0), ox = 512 - (bx0 + bx1) / 2 * st, oy = 1480 - by1 * st;
  const map = (p) => { const x = Math.round((p % W - ox) / st), y = Math.round(((p / W | 0) - oy) / st); return x < 0 || y < 0 || x >= BW || y >= BH ? -1 : y * BW + x; };
  for (const [file, name] of [['legs-fur_warmer', 'fur_warmer'], ['legs-fur_warmer_lux', 'fur_warmer_lux']]) {
    const e = await sharp(E + 'edit-wear-' + name + '.png').ensureAlpha().resize(BW, BH, { fit: 'fill' }).raw().toBuffer();
    const L = {}; for (const k of ['mask', 'skin', 'fixed', 'erase']) L[k] = await rd(D + file + '_' + k + '.png');
    // 1) 발
    let feet = 0;
    for (let p = 1380 * W; p < N; p++) { const q = map(p); if (q < 0) continue; const d = Math.abs(e[q * 4] - b[q * 3]) + Math.abs(e[q * 4 + 1] - b[q * 3 + 1]) + Math.abs(e[q * 4 + 2] - b[q * 3 + 2]);
      if (d < 30 || e[q * 4 + 3] < 128) { let hit = 0; for (const k in L) if (L[k][p * 4 + 3]) { L[k][p * 4 + 3] = 0; hit = 1; } feet += hit; } }
    // 발 지운 뒤 남은 작은 조각(발 선 끝 등, 60px 이하) 지움
    const on = (p) => L.mask[p * 4 + 3] > 20 || L.fixed[p * 4 + 3] > 20 || L.skin[p * 4 + 3] > 20;
    const seen = new Uint8Array(N), qq = new Int32Array(N); let crumbs = 0;
    for (let s = 1300 * W; s < N; s++) { if (seen[s] || !on(s)) continue; let h = 0, t = 0; qq[t++] = s; seen[s] = 1; while (h < t) { const p = qq[h++], x = p % W; for (const n of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) if (n >= 0 && n < N && !seen[n] && on(n)) { seen[n] = 1; qq[t++] = n; } }
      if (t <= 60) { for (let k = 0; k < t; k++) for (const kk in L) L[kk][qq[k] * 4 + 3] = 0; crumbs += t; } }
    let fill = 0, halo = 0;
    if (name === 'fur_warmer_lux') { // 2) 다리마다 줄별 채우기
      for (let y = 1140; y < 1480; y++) for (const [x0, x1] of [[300, 511], [512, 724]]) {
        let l = -1, r = -1; for (let x = x0; x < x1; x++) if (on(y * W + x)) { if (l < 0) l = x; r = x; }
        if (l < 0) continue;
        for (let x = l; x <= r; x++) { const p = y * W + x; if (on(p)) continue; const q = map(p); if (q < 0 || e[q * 4 + 3] < 128) continue; const f = L.fixed; f[p * 4] = e[q * 4]; f[p * 4 + 1] = e[q * 4 + 1]; f[p * 4 + 2] = e[q * 4 + 2]; f[p * 4 + 3] = 255; fill++; } }
    } else { // 3) 회색 테두리
      const M = L.mask, F = L.fixed;
      for (let p = 0; p < N; p++) { if (F[p * 4 + 3] < 20) continue; const r = F[p * 4], g = F[p * 4 + 1], bb = F[p * 4 + 2], mx = Math.max(r, g, bb), mn = Math.min(r, g, bb);
        if (mx > 110 && mx - mn < 60 && r - g < 50) { const v = Math.min(255, Math.round(mx * 255 / 235)); M[p * 4] = M[p * 4 + 1] = M[p * 4 + 2] = v; M[p * 4 + 3] = F[p * 4 + 3]; F[p * 4 + 3] = 0; halo++; } }
    }
    for (const k in L) await wr(L[k], D + file + '_' + k + '.png');
    console.log(file, '발 지움', feet, '부스러기', crumbs, '정강이 채움', fill, '회색 테두리→mask', halo);
  }
})();
