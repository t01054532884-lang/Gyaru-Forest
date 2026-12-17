// 49번 겨울 퍼 레이어 다듬기 (wear-layer.mjs 다음 단계, 12/18 그림 세션)
//  1) 색 고정 옷(롱 퍼 럭스 · 호피 헌팅캡): 베이지 호피가 맨살(skin)로 잘못 빠져 피부색으로 칠해짐 → skin 픽셀을 편집본 원래 색으로 fixed 에 옮김
//  2) 퍼 볼레로: 앞이 열린 사이로 보이는 안쪽 티가 mask(옷 색)로 빠져 볼레로 색이 됨 → 선으로 나뉜 천 덩어리 중 기본 몸과 거의 같은 덩어리 = 안쪽 티 → fixed 흰 티(밝기 그대로)
//  3) 퍼 클러치: GPT 가 몸을 살짝 다시 그려 티·쇼츠 선까지 잡힘 → 손 · 가방 자리(x≥660, y≥800)만 남김
// 처음 wear-layer 결과에 한 번만 돌림 (다시 돌리면 2·3은 그대로지만 1은 skin 이 비어 있어 변화 없음)
// 사용: node fix49.cjs <garu-app 경로>
const sharp = require('sharp');
const G = process.argv[2] || 'C:/Users/t0105/garu-app', D = G + '/public/doll/', E = G + '/docs/art-ref/hf49/';
const W = 1024, H = 1536, N = W * H;
const rd = async (f) => sharp(f).ensureAlpha().raw().toBuffer();
const wr = (buf, f) => sharp(buf, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(f);
(async () => {
  // 템플릿 → 기본 몸(1696×2528) 좌표 (wear-layer / extract-layer 와 같은 배율 · 자리)
  const bi = await sharp(G + '/docs/art-ref/nana-base-blank-v1.png').removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const BW = bi.info.width, BH = bi.info.height, b = bi.data;
  let by0 = BH, by1 = -1, bx0 = BW, bx1 = -1;
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) { const i = (y * BW + x) * 3; if (!(b[i] > 232 && b[i + 1] > 232 && b[i + 2] > 232)) { if (y < by0) by0 = y; if (y > by1) by1 = y; if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; } }
  const st = (1480 - 196) / (by1 - by0), ox = 512 - (bx0 + bx1) / 2 * st, oy = 1480 - by1 * st;
  const editAt = async (name) => {
    const e = await sharp(E + 'edit-wear-' + name + '.png').ensureAlpha().resize(BW, BH, { fit: 'fill' }).raw().toBuffer();
    return (p) => { const x = Math.round((p % W - ox) / st), y = Math.round(((p / W | 0) - oy) / st); if (x < 0 || y < 0 || x >= BW || y >= BH) return null; const i = (y * BW + x) * 4; return [e[i], e[i + 1], e[i + 2], e[i + 3]]; };
  };
  const baseAt = (p) => { const x = Math.round((p % W - ox) / st), y = Math.round(((p / W | 0) - oy) / st); if (x < 0 || y < 0 || x >= BW || y >= BH) return null; const i = (y * BW + x) * 3; return [b[i], b[i + 1], b[i + 2]]; };
  // 1) 색 고정 옷 skin → fixed
  for (const [file, name] of [['legs-fur_warmer_lux', 'fur_warmer_lux'], ['acc-leopard_trapper', 'leopard_trapper']]) {
    const S = await rd(D + file + '_skin.png'), F = await rd(D + file + '_fixed.png'), at = await editAt(name); let n = 0;
    for (let p = 0; p < N; p++) { const a = S[p * 4 + 3]; if (!a) continue; const c = at(p); if (!c) continue; F[p * 4] = c[0]; F[p * 4 + 1] = c[1]; F[p * 4 + 2] = c[2]; F[p * 4 + 3] = Math.max(F[p * 4 + 3], a); S[p * 4 + 3] = 0; n++; }
    await wr(S, D + file + '_skin.png'); await wr(F, D + file + '_fixed.png'); console.log(file, 'skin→fixed', n);
  }
  // 2) 볼레로 안쪽 티: 천이 선 틈으로 퍼와 이어져 있어 덩어리로는 못 나눔 → 자리로 나눔
  //    · 볼레로 밑단 아래(y≥878)의 천 = 티 · 그 위는 가운데(x=515)에서 양옆으로 처음 만나는 선(fixed)까지의 천 = 앞 트임 사이로 보이는 티
  {
    const file = 'top-fur_bolero', M = await rd(D + file + '_mask.png'), F = await rd(D + file + '_fixed.png'); let moved = 0;
    const toTee = (p) => { if (M[p * 4 + 3] < 8) return; const v = M[p * 4]; F[p * 4] = F[p * 4 + 1] = F[p * 4 + 2] = v; F[p * 4 + 3] = M[p * 4 + 3]; M[p * 4 + 3] = 0; moved++; };
    for (let y = 878; y < H; y++) for (let x = 0; x < W; x++) toTee(y * W + x);
    for (let y = 700; y < 878; y++) { const row = y * W; if (F[(row + 515) * 4 + 3] > 60) continue;
      let l = 515, r = 515; while (l > 430 && F[(row + l - 1) * 4 + 3] <= 60) l--; while (r < 600 && F[(row + r + 1) * 4 + 3] <= 60) r++;
      if (r - l < 90) for (let x = l; x <= r; x++) toTee(row + x); }
    await wr(M, D + file + '_mask.png'); await wr(F, D + file + '_fixed.png'); console.log(file, '안쪽 티 → 흰 고정', moved);
  }
  // 3) 클러치: 손 · 가방 자리만
  for (const k of ['mask', 'skin', 'fixed', 'erase']) {
    const f = D + 'hand-fur_clutch_' + k + '.png', B = await rd(f); let n = 0;
    for (let p = 0; p < N; p++) { const x = p % W, y = p / W | 0; if (B[p * 4 + 3] && !(x >= 660 && y >= 800)) { B[p * 4 + 3] = 0; n++; } }
    await wr(B, f); console.log('hand-fur_clutch', k, '지움', n);
  }
})();
// 4) 헌팅캡 정수리 구멍 · 5) 클러치 다리 옆 선 → fix49b.cjs (이 다음에 돌림)
