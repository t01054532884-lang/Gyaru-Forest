// 옮긴 옷 레이어 청소: 옷 마스크 바깥의 가는 선(옛 팔 윤곽 자국)과 작은 부스러기를 지움
const path = require('path'), sharp = require('sharp');
const D = path.resolve(__dirname, '../doll2'), W = 1024, H = 1536, N = W * H;
const ld = async (n) => (await sharp(path.join(D, n + '.png')).ensureAlpha().raw().toBuffer());
(async () => {
  const masks = await Promise.all(['corset_mask', 'skirt_mask', 'shoes_mask', 'body_mask'].map(ld));
  const inM = new Uint8Array(N); for (const m of masks) for (let i = 0; i < N; i++) if (m[i * 4 + 3] > 30) inM[i] = 1;
  // 4px 넓히기
  let cur = inM; for (let k = 0; k < 4; k++) { const nx = cur.slice(); for (let i = 0; i < N; i++) if (!cur[i]) { const x = i % W; if ((x > 0 && cur[i - 1]) || (x < W - 1 && cur[i + 1]) || (i >= W && cur[i - W]) || (i < N - W && cur[i + W])) nx[i] = 1; } cur = nx; }
  // 치마 마스크: 옛 손이 있던 구멍을 줄 단위로 메움 (아래 검은 단 위까지)
  { const sm = await ld('skirt_mask'); let filled = 0;
    for (let y = 740; y < 880; y++) { let a = -1, b = -1; for (let x = 0; x < W; x++) if (sm[(y * W + x) * 4 + 3] > 128) { if (a < 0) a = x; b = x; }
      if (a < 0) continue; let last = -1;
      for (let x = a; x <= b; x++) { const o = (y * W + x) * 4; if (sm[o + 3] > 128) { last = x; continue; } let nx = x; while (nx <= b && sm[(y * W + nx) * 4 + 3] <= 128) nx++; if (nx - x > 45) { x = nx - 1; continue; } const L = (y * W + last) * 4, R = (y * W + nx) * 4;
        for (let k = x; k < nx; k++) { const t = (k - last) / (nx - last), q = (y * W + k) * 4; for (let c = 0; c < 3; c++) sm[q + c] = Math.round(sm[L + c] * (1 - t) + sm[R + c] * t); sm[q + 3] = 255; filled++; } x = nx - 1; } }
    await sharp(sm, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D, 'skirt_mask.tmp.png')); require('fs').renameSync(path.join(D, 'skirt_mask.tmp.png'), path.join(D, 'skirt_mask.png')); console.log('skirt holes filled', filled); }
  // 코르셋 선: 마스크 바깥으로 흘러내린 옛 팔 선(프릴 아래 y ≥ 628)을 지움
  { const cm = await ld('corset_mask'), cf = await ld('corset_fixed'); const inC = new Uint8Array(N); for (let i = 0; i < N; i++) if (cm[i * 4 + 3] > 30) inC[i] = 1;
    let c2 = inC; for (let k = 0; k < 4; k++) { const nx = c2.slice(); for (let i = W; i < N - W; i++) if (!c2[i] && (c2[i - 1] || c2[i + 1] || c2[i - W] || c2[i + W])) nx[i] = 1; c2 = nx; }
    let r = 0; for (let i = 628 * W; i < N; i++) if (cf[i * 4 + 3] && !c2[i] && Math.abs(i % W - 511) > 70) { cf[i * 4 + 3] = 0; r++; }
    await sharp(cf, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D, 'corset_fixed.tmp.png')); require('fs').renameSync(path.join(D, 'corset_fixed.tmp.png'), path.join(D, 'corset_fixed.png')); console.log('corset lines', r); }
  // 신발 사이 보라 배경 자국 지우기 + 가운데 1px 틈 메우기 · 치마 옆 흰 점 지우기
  { const L = require('./seglib.cjs');
    for (const n of ['shoes_fixed', 'shoes_mask']) { const d = await ld(n); let r = 0;
      for (let y = 1288; y < 1392; y++) for (let x = 476; x < 548; x++) { const o = (y * W + x) * 4; if (!d[o + 3]) continue; const [h, s, v] = L.hsv(d[o], d[o + 1], d[o + 2]); if (n === 'shoes_fixed' ? (h > 308 && h < 332 && s > 0.4 && s < 0.62 && v > 92 && v < 128) : false) { d[o + 3] = 0; r++; } }
      if (n === 'shoes_fixed') { const on = (i) => d[i * 4 + 3] > 30; const seen = new Uint8Array(N); for (let y = 1288; y < 1392; y++) for (let x = 476; x < 548; x++) { const s0 = y * W + x; if (!on(s0) || seen[s0]) continue; const st = [s0], comp = []; seen[s0] = 1; while (st.length) { const i = st.pop(); comp.push(i); for (const j of [i - 1, i + 1, i - W, i + W]) if (on(j) && !seen[j]) { seen[j] = 1; st.push(j); } } if (comp.length < 60) for (const i of comp) { d[i * 4 + 3] = 0; r++; } } }
      await sharp(d, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D, n + '.tmp.png')); require('fs').renameSync(path.join(D, n + '.tmp.png'), path.join(D, n + '.png')); if (r) console.log(n, 'purple', r); }
    { const sm = await ld('skirt_mask'), cm = await ld('corset_mask'), cf = await ld('corset_fixed'), sf = await ld('skirt_fixed'); let r = 0;
      for (let it = 0; it < 3; it++) for (let y = 735; y < 830; y++) for (let x = 340; x < 684; x++) { const i = y * W + x, o = i * 4; if (sm[o + 3] > 200 || cm[o + 3] > 200 || cf[o + 3] > 200 || sf[o + 3] > 200) continue; let cov = 0, tot = 0, g = 0, gc = 0; for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const q = ((y + dy) * W + x + dx) * 4; tot++; if (sm[q + 3] > 200 || cm[q + 3] > 200 || cf[q + 3] > 200 || sf[q + 3] > 200) cov++; if (sm[q + 3] > 200) { g += sm[q]; gc++; } } if (cov / tot > 0.62 && gc) { sm[o] = sm[o + 1] = sm[o + 2] = Math.round(g / gc); sm[o + 3] = 255; r++; } }
      await sharp(sm, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D, 'skirt_mask.tmp.png')); require('fs').renameSync(path.join(D, 'skirt_mask.tmp.png'), path.join(D, 'skirt_mask.png')); if (r) console.log('skirt pinholes', r); }
    for (const n of ['skirt_fixed', 'corset_fixed']) { const d = await ld(n); let r = 0; for (let i = 0; i < N; i++) { const o = i * 4; if (d[o + 3] && Math.abs(i % W - 511) > 60 && d[o] > 215 && d[o + 1] > 215 && d[o + 2] > 215) { d[o + 3] = 0; r++; } }
      await sharp(d, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D, n + '.tmp.png')); require('fs').renameSync(path.join(D, n + '.tmp.png'), path.join(D, n + '.png')); console.log(n, 'white', r); } }
  for (const n of ['corset_fixed', 'skirt_fixed', 'legwear_fixed', 'corset_mask', 'skirt_mask']) {
    const d = await ld(n); const cand = new Uint8Array(N); for (let i = 0; i < N; i++) if (d[i * 4 + 3] > 20 && (!cur[i] || n === 'legwear_fixed' || n === 'corset_mask')) cand[i] = 1;
    const lab = new Int32Array(N).fill(-1); let removed = 0;
    for (let s = 0; s < N; s++) { if (!cand[s] || lab[s] >= 0) continue; const st = [s], comp = []; lab[s] = s; let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
      while (st.length) { const i = st.pop(); comp.push(i); const x = i % W, y = i / W | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W, i - W - 1, i - W + 1, i + W - 1, i + W + 1]) if (j >= 0 && j < N && cand[j] && lab[j] < 0) { lab[j] = s; st.push(j); } }
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1, thin = comp.length / Math.max(bw, bh);
      const kill = n === 'legwear_fixed' ? (y1 < 880) : (comp.length < 300 || thin < 4.5);
      if (kill) { for (const i of comp) d[i * 4 + 3] = 0; removed += comp.length; } }
    await sharp(d, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D, n + '.tmp.png'));
    require('fs').renameSync(path.join(D, n + '.tmp.png'), path.join(D, n + '.png'));
    console.log(n, 'removed', removed);
  }
})();
