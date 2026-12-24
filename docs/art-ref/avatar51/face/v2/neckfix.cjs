// 목 그림 아래 가장자리 다듬기(12/24 관리자: 티 목선에 닿는 아래 끝 y 470~490 이 톱니 · 검은 점) → face/doll2/neck_<얼굴형>_orig.png
//   고치기 전 판 = neck_<얼굴형>_orig_pre1224.png (처음 한 번 복사, 다시 돌리면 늘 그 판에서 시작)
//   1) y ≥ YD 의 어두운 점(최대 채널 < 150): 옆선 칸(줄 YD-1 의 세로선 x)은 남기고, 그 밖(옆선 끝 ㄴ자 조각 · 흩어진 점)은 지움
//   2) y ≥ YS 의 모양(알파)을 3×3 두 번 흐려 4배 표본에서 0.5 로 다시 자름 → 계단 없는 곡선 + 덮는 비율 가장자리. 새로 생긴 점 색은 위 · 안쪽 이웃 색
//   node neckfix.cjs → 숫자
const path = require('path'), fs = require('fs'), sharp = require('sharp'); const W = 1024, H = 1536, N = W * H; const YD = 464, YS = 462, SS = 4;
const D = path.join(__dirname, '../doll2'); const FACES = ['default', 'baby', 'catwalk', 'diva', 'heart', 'idol', 'runway', 'slim', 'square'];
const V = (b, k) => Math.max(b[k * 4], b[k * 4 + 1], b[k * 4 + 2]);
(async () => { for (const f of FACES) { const fp = path.join(D, 'neck_' + f + '_orig.png'), bk = path.join(D, 'neck_' + f + '_orig_pre1224.png'); if (!fs.existsSync(bk)) fs.copyFileSync(fp, bk);
    const o = await sharp(bk).ensureAlpha().raw().toBuffer(); let x0 = W, x1 = 0, yb = 0; for (let k = 0; k < N; k++) if (o[k * 4 + 3] > 10) { const x = k % W, y = (k / W) | 0; if (y >= YS) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); } yb = Math.max(yb, y); } const cx = (x0 + x1) / 2;
    // 1) 어두운 점: 줄 YD-1 의 어두운 세로선 칸(옆선) 안은 그대로 두고(선이 끝까지 이어지게), 그 밖의 어두운 점(ㄴ자 발 · 흩어진 점)은 지움
    const ref = new Uint8Array(W); for (let x = x0; x <= x1; x++) { let c = 0; for (let y = 450; y < 463; y++) { const k = y * W + x; if (o[k * 4 + 3] > 60 && V(o, k) < 150) c++; } if (c >= 7) ref[x] = 1; }
    // 0) 옆선 위 안쪽 꼭지(줄 444~452, 옆선 칸 밖 어두운 점) → 안쪽 피부색 · 옆선과 피부 사이 빈 칸(줄 450~475) → 옆 피부색으로 채움
    let tick = 0, hole = 0; const inner = (y, x) => { const dir = x < (x0 + x1) / 2 ? 1 : -1; for (let t = 1; t < 30; t++) { const kk = y * W + x + dir * t; if (o[kk * 4 + 3] > 200 && V(o, kk) >= 150) return kk; } return -1; };
    for (let y = 444; y < 453; y++) for (let x = x0; x <= x1; x++) { const k = y * W + x; if (ref[x] || !o[k * 4 + 3] || V(o, k) >= 150) continue; const q = inner(y, x); if (q < 0) continue; for (let c = 0; c < 4; c++) o[k * 4 + c] = o[q * 4 + c]; tick++; }
    for (let y = 450; y < 476; y++) { let l = -1, r = -1; for (let x = x0; x <= x1; x++) { const k = y * W + x; if (o[k * 4 + 3] > 200 && V(o, k) >= 150) { if (l < 0) l = x; r = x; } } if (l < 0) continue; for (let x = x0 + 1; x < x1; x++) { const k = y * W + x; if (o[k * 4 + 3] > 60) continue; const inGap = (x < l && x > x0 + 4 && ref[x - 1] && !ref[x]) || (x > r && x < x1 - 4 && ref[x + 1] && !ref[x]); if (!inGap) continue; const q = inner(y, x); if (q < 0) continue; for (let c = 0; c < 4; c++) o[k * 4 + c] = o[q * 4 + c]; hole++; } } for (let x = x0; x <= x1; x++) if (ref[x] && !ref[x - 1]) ref[x - 1] = 2; for (let x = x1; x >= x0; x--) if (ref[x] === 1 && !ref[x + 1]) ref[x + 1] = 2;
    let dark = 0; for (let y = YD; y <= yb; y++) for (let x = x0; x <= x1; x++) { const k = y * W + x; if (!o[k * 4 + 3] || V(o, k) >= 150 || ref[x]) continue; o[k * 4 + 3] = 0; dark++; }
    // 2) 아래 가장자리 곡선
    const m0 = new Float32Array(N); for (let k = 0; k < N; k++) m0[k] = o[k * 4 + 3] / 255; const blur = (m) => { const r = new Float32Array(N); for (let y = YS - 6; y < Math.min(H - 1, yb + 8); y++) for (let x = x0 - 8; x <= x1 + 8; x++) { let t = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) t += m[(y + dy) * W + x + dx]; r[y * W + x] = t / 9; } return r; };
    const mb = blur(blur(m0)); const at = (fx, fy) => { const x = Math.floor(fx), y = Math.floor(fy), u = fx - x, v = fy - y; const g = (xx, yy) => mb[yy * W + xx]; return g(x, y) * (1 - u) * (1 - v) + g(x + 1, y) * u * (1 - v) + g(x, y + 1) * (1 - u) * v + g(x + 1, y + 1) * u * v; };
    let changed = 0; for (let y = YS; y <= yb + 4; y++) { const t = Math.min(1, (y - YS) / 4); for (let x = x0 - 6; x <= x1 + 6; x++) { let c = 0; for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) if (at(x + (sx + 0.5) / SS - 0.5, y + (sy + 0.5) / SS - 0.5) >= 0.5) c++; const k = y * W + x; const na = Math.round(255 * c / (SS * SS) * t + o[k * 4 + 3] * (1 - t)); if (Math.abs(na - o[k * 4 + 3]) < 2) continue;
        if (!o[k * 4 + 3] && na) { let q = -1; for (let r = 1; r < 6 && q < 0; r++) for (const kk of [k - r * W, k + (x < cx ? r : -r), k - r * W + (x < cx ? r : -r)]) if (o[kk * 4 + 3] > 200) { q = kk; break; } if (q >= 0) for (let cc = 0; cc < 3; cc++) o[k * 4 + cc] = o[q * 4 + cc]; }
        o[k * 4 + 3] = na; changed++; } }
    // 남은 작은 어두운 점(아래 띠, 밝은 점에 둘러싸인 V < 150) 한 번 더
    let left = 0; for (let y = YD; y <= yb + 4; y++) for (let x = x0 - 6; x <= x1 + 6; x++) { const k = y * W + x; if (o[k * 4 + 3] > 20 && V(o, k) < 150 && !ref[x]) left++; }
    await sharp(o, { raw: { width: W, height: H, channels: 4 } }).png().toFile(fp); console.log(f, JSON.stringify({ x: [x0, x1], bottom: yb, dark_fixed: dark, edge_px: changed, dark_left: left, tick, hole })); } })();
