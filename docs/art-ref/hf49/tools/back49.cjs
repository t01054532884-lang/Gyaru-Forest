// 49 뒷모습 2장 (12/18, 관리자팀 승인 · GPT Image 2.6 1k ×2 = 2.5크레딧): 헌팅캡 · 볼레로 → BACK45 방식 _back_mask / _back_fixed
//  raw/<name>_back_raw.png (흰 배경 또는 이미 투명 — 볼레로는 투명으로 나옴) → 가장자리에서 이어진 흰 배경 투명 → 앞 그림 bbox 폭·가운데·위 기준선에 맞춰 1024×1536 판에 얹음 (server/tools/back45.mjs 와 같은 방식)
//  나누기: 어두운 선(max<95) → fixed · 무채색(채도<26) → mask(92% 밝기=255) · 색(호피·핫핑크) → fixed
//  헌팅캡은 k=0.82 (앞 폭에 맞추면 뒤 모자가 목까지 내려와서 조금 작게, 가운데·위 기준 그대로)
//  볼레로 앞 기준은 mask 만 (fixed 에 안쪽 흰 티가 있어 아래로 길어짐)
// 사용: node back49.cjs <garu-app 경로>
const sharp = require('sharp');
const G = process.argv[2] || 'C:/Users/t0105/garu-app', D = G + '/public/doll/', R = G + '/docs/art-ref/hf49/raw/';
const W = 1024, H = 1536;
const ITEMS = [{ name: 'acc-leopard_trapper', raw: 'leopard_trapper_back_raw.png', keys: ['mask', 'fixed'], k: 0.82 }, { name: 'top-fur_bolero', raw: 'fur_bolero_back_raw.png', keys: ['mask'] }];
(async () => {
  for (const it of ITEMS) {
    // 1) 배경 투명
    const { data: d, info } = await sharp(R + it.raw).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const w = info.width, h = info.height;
    const bg = new Uint8Array(w * h), q = new Int32Array(w * h); let a = 0, t = 0; const wh = (p) => d[p * 4 + 3] < 20 || d[p * 4] > 236 && d[p * 4 + 1] > 236 && d[p * 4 + 2] > 236;
    for (let x = 0; x < w; x++) for (const y of [0, h - 1]) { const p = y * w + x; if (wh(p) && !bg[p]) { bg[p] = 1; q[t++] = p; } }
    for (let y = 0; y < h; y++) for (const x of [0, w - 1]) { const p = y * w + x; if (wh(p) && !bg[p]) { bg[p] = 1; q[t++] = p; } }
    while (a < t) { const p = q[a++], x = p % w; for (const n of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) if (n >= 0 && n < w * h && !bg[n] && wh(n)) { bg[n] = 1; q[t++] = n; } }
    let bx = [w, h, -1, -1];
    for (let p = 0; p < w * h; p++) { if (bg[p]) { d[p * 4 + 3] = 0; continue; } const x = p % w, y = p / w | 0; bx = [Math.min(bx[0], x), Math.min(bx[1], y), Math.max(bx[2], x), Math.max(bx[3], y)]; }
    // 흰 배경과 맞닿은 1px 흐린 테두리 반투명
    for (let p = 0; p < w * h; p++) if (!bg[p] && wh(p)) { const x = p % w; if ((x > 0 && bg[p - 1]) || (x < w - 1 && bg[p + 1]) || bg[p - w] || bg[p + w]) d[p * 4 + 3] = 90; }
    // 2) 앞 기준 상자
    let F = [W, H, -1, -1];
    for (const k of it.keys) { const f = await sharp(D + it.name + '_' + k + '.png').ensureAlpha().raw().toBuffer();
      for (let p = 0; p < W * H; p++) { const j = p * 4; if (f[j + 3] > 128 && (k !== 'fixed' || Math.max(f[j], f[j + 1], f[j + 2]) >= 95)) { const x = p % W, y = p / W | 0; F = [Math.min(F[0], x), Math.min(F[1], y), Math.max(F[2], x), Math.max(F[3], y)]; } } }
    const bw = bx[2] - bx[0] + 1, bh = bx[3] - bx[1] + 1, s = (F[2] - F[0] + 1) / bw * (it.k || 1), nw = Math.round(bw * s), nh = Math.round(bh * s);
    const x0 = Math.round((F[0] + F[2]) / 2 - nw / 2), y0 = F[1];
    const piece = await sharp(d, { raw: { width: w, height: h, channels: 4 } }).extract({ left: bx[0], top: bx[1], width: bw, height: bh }).resize(nw, nh).raw().toBuffer();
    const full = Buffer.alloc(W * H * 4);
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) { const X = x0 + x, Y = y0 + y; if (X < 0 || X >= W || Y < 0 || Y >= H) continue; piece.copy(full, (Y * W + X) * 4, (y * nw + x) * 4, (y * nw + x) * 4 + 4); }
    // 3) 나누기
    const isLine = (r, g, b) => Math.max(r, g, b) < 95, isCloth = (r, g, b) => Math.max(r, g, b) - Math.min(r, g, b) < 26, vs = [];
    for (let p = 0; p < W * H; p++) { const j = p * 4; if (full[j + 3] > 128 && !isLine(full[j], full[j + 1], full[j + 2]) && isCloth(full[j], full[j + 1], full[j + 2])) vs.push(Math.max(full[j], full[j + 1], full[j + 2])); }
    vs.sort((x, y) => x - y); const ref = vs[Math.floor(vs.length * 0.92)] || 255;
    const mask = Buffer.alloc(W * H * 4), fixed = Buffer.alloc(W * H * 4);
    for (let p = 0; p < W * H; p++) { const j = p * 4, al = full[j + 3]; if (al < 8) continue; const r = full[j], g = full[j + 1], b = full[j + 2];
      if (!isLine(r, g, b) && isCloth(r, g, b)) { const v = Math.round(255 * Math.min(1, Math.max(r, g, b) / ref)); mask[j] = mask[j + 1] = mask[j + 2] = v; mask[j + 3] = al; }
      else { fixed[j] = r; fixed[j + 1] = g; fixed[j + 2] = b; fixed[j + 3] = al; } }
    const sv = (b, f) => sharp(b, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(D + it.name + f);
    await sv(mask, '_back_mask.png'); await sv(fixed, '_back_fixed.png');
    console.log(it.name, { front: F, at: [x0, y0, nw, nh], ref });
  }
})();
