// 손에 쥐는 소품(under 층이 있는 것) 앞 · under 경계 손질(12/24 관리자). bags.cjs → pad.cjs (→ gemstrapfix.cjs) 다음에 한 번.  node heldfix.cjs [id,…]
//   1) 엄지 칸(앞 x 220~310 · y 800~880, 뒤는 거울) 안 앞 층의 외톨이 진한 점(알파 >= 150 덩어리 12px 이하) → under 층으로 옮기고(under 의 같은 모양 구멍을 메움) 앞 층은 4px 바깥 둘레 값으로 메움(옛 몸 엄지 구멍 모양대로 남았던 폰 점)
//   2) under 층을 앞 층 쪽으로 3px 넓혀 겹침: under 둘레 3px 안의 앞 층 픽셀을 under 에도 넣음(알파 = under + 앞) → 장갑을 껴도 엄지 윤곽 선이 안 남음. 평소엔 앞 층이 덮어 같음
//   층마다(orig · mask · gloss · fixed · metal_orig) 같은 자리. under 쪽에 없는 층은 새로 만들지 않음
const sharp = require('sharp'), path = require('path'), fs = require('fs'); const D = path.join(__dirname, 'doll'); const W = 1024, H = 1686, N = W * H, OY = 150;
const IDS = (process.argv[2] || fs.readdirSync(D).filter((f) => /^under_.*_orig\.png$/.test(f) && !/_metal_orig/.test(f)).map((f) => f.slice(6, -9)).join(',')).split(',');
const SUF = ['orig', 'mask', 'gloss', 'fixed', 'metal_orig'];
const rd = async (f) => (fs.existsSync(f) ? sharp(f).ensureAlpha().raw().toBuffer() : null);
(async () => { const rep = {};
  for (const id of IDS) for (const back of [false, true]) { const P = back ? 'back_' : ''; const F = {}, U = {};
    for (const s of SUF) { F[s] = await rd(path.join(D, `${P}${id}_${s}.png`)); U[s] = await rd(path.join(D, `${P}under_${id}_${s}.png`)); } if (!F.orig || !U.orig) continue;
    const x0 = back ? W - 1 - 310 : 220, x1 = back ? W - 1 - 220 : 310, y0 = 800 + OY, y1 = 880 + OY;
    // 1) 외톨이 점: 앞 층 중 하나라도 알파 >= 150 인 덩어리
    const strong = (i) => SUF.some((s) => F[s] && F[s][i * 4 + 3] >= 150); const seen = new Uint8Array(N); let dots = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * W + x; if (seen[i] || !strong(i)) continue; const st = [i], mem = []; seen[i] = 1; let big = false;
      while (st.length) { const j = st.pop(); mem.push(j); if (mem.length > 12) big = true; for (const q of [j - 1, j + 1, j - W, j + W, j - W - 1, j - W + 1, j + W - 1, j + W + 1]) if (!seen[q] && strong(q)) { seen[q] = 1; st.push(q); } }
      if (big) continue; dots += mem.length; let mx = 0, my = 0; for (const j of mem) { mx = Math.max(mx, Math.abs((j % W) - x)); my = Math.max(my, Math.abs(((j / W) | 0) - y)); }
      const ref = (y - 4) * W + x - 4; for (const j of mem) for (const s of SUF) { if (!F[s]) continue; const u = U[s]; if (u && F[s][j * 4 + 3] > u[j * 4 + 3]) F[s].copy(u, j * 4, j * 4, j * 4 + 4); F[s].copy(F[s], j * 4, ref * 4, ref * 4 + 4); } }
    // 2) under 3px 넓혀 겹침
    const ua = U.orig, band = new Uint8Array(N); for (let i = 0; i < N; i++) if (ua[i * 4 + 3] > 0) { const x = i % W, y = (i / W) | 0; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { if (dx * dx + dy * dy > 10) continue; const q = (y + dy) * W + x + dx; if (q >= 0 && q < N) band[q] = 1; } }
    let ov = 0; for (let i = 0; i < N; i++) { if (!band[i] || !F.orig[i * 4 + 3]) continue; ov++; for (const s of SUF) { const f = F[s], u = U[s]; if (!f || !u || !f[i * 4 + 3]) continue; const j = i * 4; if (!u[j + 3]) f.copy(u, j, j, j + 3); u[j + 3] = Math.min(255, u[j + 3] + f[j + 3]); } }
    for (const s of SUF) { if (F[s]) await sharp(F[s], { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D, `${P}${id}_${s}.png`)); if (U[s]) await sharp(U[s], { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D, `${P}under_${id}_${s}.png`)); }
    rep[P + id] = { dots, overlap: ov }; }
  console.log(JSON.stringify(rep)); })();
