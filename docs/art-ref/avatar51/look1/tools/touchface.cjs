// 관리자 고칠 점 반영 (exphead 다음에 실행): 입술 1.18배 + 살짝 벌림, 볼 블러셔(fixed, 피부색과 무관하게 얹힘)
const fs = require('fs'), path = require('path'), sharp = require('sharp'); const D = path.resolve(__dirname, '../doll2'), W = 1024, H = 1536;
const C = [511, 603], K = 1.18;
async function scaleAround(n) {
  const f = path.join(D, n + '.png'); const r = await sharp(f).resize(Math.round(W * K), Math.round(H * K), { kernel: 'lanczos3' }).png().toBuffer();
  const left = Math.round(C[0] * K - C[0]), top = Math.round(C[1] * K - C[1]);
  const piece = await sharp(r).extract({ left, top, width: W, height: H }).png().toBuffer();
  return piece;
}
(async () => {
  // 입: 좌우 뒤집지 않은 기준 입(head_raw)을 그대로 가져와 가운데(511)로 옮김 — 살짝 벌어진 모양·윤기 그대로
  { const L = require('./seglib.cjs'); const { data: R } = await sharp(path.resolve(__dirname, '../trace/head_raw.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const CX = 517, CY = 601, RX = 36, RY = 26, DX = 511 - CX, N = W * H;
    const lip = new Uint8Array(N); for (let y = CY - RY; y <= CY + RY; y++) for (let x = CX - RX; x <= CX + RX; x++) { if (((x - CX) / RX) ** 2 + ((y - CY) / RY) ** 2 > 1) continue; const i = y * W + x; const [h, sa, v] = L.hsv(R[i * 4], R[i * 4 + 1], R[i * 4 + 2]); if (((h > 318 || h < 4) && sa > 0.47) || (v > 215 && sa < 0.4 && Math.abs(y - CY) < 6 && Math.abs(x - CX) < 16)) lip[i] = 1; }
    const lc = L.fillHoles(W, H, L.largest(W, H, L.erode(W, H, L.dilate(W, H, lip, 2), 2)));
    const vs = []; for (let i = 0; i < N; i++) if (lc[i]) vs.push(L.hsv(R[i * 4], R[i * 4 + 1], R[i * 4 + 2])[2]); vs.sort((p, q) => p - q); const Yl = vs[Math.floor(vs.length * 0.85)];
    const M = Buffer.alloc(N * 4), F = Buffer.alloc(N * 4);
    for (let i = 0; i < N; i++) if (lc[i]) { const x = i % W + DX, y = i / W | 0, o = (y * W + x) * 4; const r = R[i * 4], g = R[i * 4 + 1], b2 = R[i * 4 + 2]; const [, sa, v] = L.hsv(r, g, b2);
      const gray = Math.min(255, Math.round(255 * v / Yl)); M[o] = M[o + 1] = M[o + 2] = gray; M[o + 3] = 255;
      if (v > 215 && sa < 0.4) { const t = Math.min(1, (v - 215) / 30) * Math.min(1, (0.4 - sa) / 0.15); F[o] = F[o + 1] = F[o + 2] = 255; F[o + 3] = Math.round(255 * t); }
      else if (v < 120) { const t = Math.min(1, (120 - v) / 40); F[o] = Math.round(r * 0.7); F[o + 1] = Math.round(g * 0.5); F[o + 2] = Math.round(b2 * 0.6); F[o + 3] = Math.round(255 * t); } }
    // 가장자리 부드럽게
    { const bl = (src) => { const o = new Float32Array(N); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; let s = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += src[i + dy * W + dx]; o[i] = s / 9; } return o; };
      const m0 = new Float32Array(N); for (let i = 0; i < N; i++) m0[i] = lc[i] ? 1 : 0; const sa = bl(bl(m0));
      for (let i = W; i < N - W; i++) { if (sa[i] <= 0.02) continue; const x = i % W + DX, y = i / W | 0, o = (y * W + x) * 4; const a = Math.max(0, Math.min(1, (sa[i] - 0.15) / 0.6));
        if (!lc[i]) { let g = 0, c = 0; for (const j of [i - 1, i + 1, i - W, i + W, i - W - 1, i - W + 1, i + W - 1, i + W + 1]) if (lc[j]) { const q = (((j / W) | 0) * W + j % W + DX) * 4; g += M[q]; c++; } if (!c) { for (const j of [i - 2, i + 2, i - 2 * W, i + 2 * W]) if (lc[j]) { const q = (((j / W) | 0) * W + j % W + DX) * 4; g += M[q]; c++; } } if (!c) continue; M[o] = M[o + 1] = M[o + 2] = Math.round(g / c); }
        M[o + 3] = Math.round(255 * a); } }
    const Mb = await sharp(M, { raw: { width: W, height: H, channels: 4 } }).resize(W * 2, H * 2, { kernel: 'cubic' }).resize(W, H, { kernel: 'lanczos3' }).png().toBuffer();
    await sharp(Mb).toFile(path.join(D, 'lips_mask.png')); await sharp(F, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D, 'lips_fixed.png')); console.log('lips from raw', Yl); }
  // 얼굴: 눈 둘레 네모 자국 지우기 + 턱선 아래(목) 잘라 내기 — 목은 몸 그림에 있음
  { const fm = path.join(D, 'head_mask.png'), ff = path.join(D, 'head_fixed.png'); const m = await sharp(fm).ensureAlpha().raw().toBuffer(), f = await sharp(ff).ensureAlpha().raw().toBuffer();
    const JAW = [[270, 575], [330, 578], [355, 573], [378, 600], [402, 621], [430, 637], [460, 649], [490, 655], [511, 657]];
    const jaw = (x) => { const xx = x <= 511 ? x : 1022 - x; for (let k = 1; k < JAW.length; k++) if (xx <= JAW[k][0]) { const [x0, y0] = JAW[k - 1], [x1, y1] = JAW[k]; return y0 + (y1 - y0) * (xx - x0) / (x1 - x0); } return xx < JAW[0][0] ? JAW[0][1] : 657; };
    for (let i = 0; i < W * H; i++) { const x = i % W, y = i / W | 0; const below = y > jaw(x) + 1;
      if (below && x > 250 && x < 774) { m[i * 4 + 3] = 0; f[i * 4 + 3] = 0; continue; }
      if (m[i * 4 + 3] && y > 600 && x > 340 && x < 684) m[i * 4 + 3] = 255; // 예전 목 흐림 되돌림
      const ex = x <= 511 ? x : 1022 - x; if (m[i * 4 + 3]) { const dEdge = Math.min(ex - 326, 482 - ex, y - 452, 562 - y); if (dEdge > -16) { const w = Math.max(0, Math.min(1, (dEdge + 16) / 24)); const g = Math.round(m[i * 4] + (Math.max(m[i * 4], 244) - m[i * 4]) * w); m[i * 4] = m[i * 4 + 1] = m[i * 4 + 2] = g; } } }
    // 눈 둘레 이음 부드럽게
    await sharp(m, { raw: { width: W, height: H, channels: 4 } }).png().toFile(fm + '.tmp.png'); fs.renameSync(fm + '.tmp.png', fm);
    await sharp(f, { raw: { width: W, height: H, channels: 4 } }).png().toFile(ff + '.tmp.png'); fs.renameSync(ff + '.tmp.png', ff); }
  // 볼 블러셔
  const blush = ([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="62" ry="33" fill="url(#b${x})"/>`;
  const grad = ([x, y]) => `<radialGradient id="b${x}" cx="${x}" cy="${y}" r="62" gradientUnits="userSpaceOnUse" gradientTransform="translate(0 ${y * (1 - 33 / 62)}) scale(1 ${33 / 62})"><stop offset="0" stop-color="#ff5a82" stop-opacity=".40"/><stop offset=".6" stop-color="#ff5a82" stop-opacity=".2"/><stop offset="1" stop-color="#ff5a82" stop-opacity="0"/></radialGradient>`;
  const P = [[408, 568], [614, 568]];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs>${P.map(grad).join('')}</defs>${P.map(blush).join('')}<ellipse cx="513" cy="560" rx="5" ry="3.2" fill="#c0606a" opacity=".38"/><path d="M507,561 Q511,564.5 516,561.5" stroke="#9a3f50" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".55"/><circle cx="509" cy="553" r="2.2" fill="#fff" opacity=".85"/></svg>`;
  const hf = path.join(D, 'head_fixed.png'); const hb = await sharp(hf).png().toBuffer();
  // 블러셔는 선 밑에: 블러셔 먼저 깔고 선을 위에
  await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: Buffer.from(svg) }, { input: hb }]).png().toFile(hf);
  // 머리 외곽 배경 테 벗기기 (리본 위 분홍 번짐): 바깥에 닿은 배경색 픽셀을 몇 번 깎음
  { const L = require('./seglib.cjs'); const src = await sharp(path.resolve(__dirname, '../trace/head_sym.png')).ensureAlpha().raw().toBuffer();
    const names = ['hair-twin_back_mask', 'hair-twin_back_fixed', 'hair-twin_front_mask', 'hair-twin_front_fixed', 'hair-twin_bow_fixed'];
    const bufs = await Promise.all(names.map((n) => sharp(path.join(D, n + '.png')).ensureAlpha().raw().toBuffer()));
    const N = W * H, any = new Uint8Array(N); for (const b of bufs) for (let i = 0; i < N; i++) if (b[i * 4 + 3] > 20) any[i] = 1;
    const under = new Uint8Array(N); for (const n of ['head_mask', 'eyes_white', 'eyes_fixed', 'eyes_lash']) { const b = await sharp(path.join(D, n + '.png')).ensureAlpha().raw().toBuffer(); for (let i = 0; i < N; i++) if (b[i * 4 + 3] > 20) under[i] = 1; }
    const solid = (j) => any[j] || under[j]; // 얼굴이 밑에 있으면 바깥이 아님
    const bgLike = (i) => { const [h, sa, v] = L.hsv(src[i * 4], src[i * 4 + 1], src[i * 4 + 2]); return v > 55 && v < 185 && (h > 290 || h < 8) && sa > 0.28; };
    let nrm = 0; for (let k = 0; k < 9; k++) { const rm = []; for (let i = W; i < N - W; i++) if (any[i] && !under[i] && bgLike(i) && (!solid(i - 1) || !solid(i + 1) || !solid(i - W) || !solid(i + W))) rm.push(i); for (const i of rm) any[i] = 0; nrm += rm.length; }
    for (let j = 0; j < names.length; j++) { const b = bufs[j]; for (let i = 0; i < N; i++) if (!any[i]) b[i * 4 + 3] = 0; await sharp(b, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D, names[j] + '.png')); }
    console.log('hair rim peeled', nrm); }
  // 앞머리 위 속눈썹 자리 구멍 메우기 (속눈썹 가장자리로 바탕이 비쳐 흰 테가 생김)
  { const fm = path.join(D, 'hair-twin_front_mask.png'); const m = await sharp(fm).ensureAlpha().raw().toBuffer(); const lash = await sharp(path.join(D, 'eyes_lash.png')).ensureAlpha().raw().toBuffer(); const ef = await sharp(path.join(D, 'eyes_fixed.png')).ensureAlpha().raw().toBuffer(); const hm = await sharp(path.join(D, 'head_mask.png')).ensureAlpha().raw().toBuffer();
    const N = W * H, tgt = new Uint8Array(N); for (let i = 0; i < N; i++) { const y = i / W | 0; if (y > 420 && y < 540 && (lash[i * 4 + 3] || ef[i * 4 + 3]) && m[i * 4 + 3] < 250 && hm[i * 4 + 3] < 128) tgt[i] = 1; }
    // 속눈썹 둘레 3px 도 같이
    for (let k = 0; k < 3; k++) { const add = []; for (let i = W; i < N - W; i++) if (!tgt[i] && m[i * 4 + 3] < 250 && hm[i * 4 + 3] < 128 && (i / W | 0) > 420 && (i / W | 0) < 540 && (tgt[i - 1] || tgt[i + 1] || tgt[i - W] || tgt[i + W])) add.push(i); for (const i of add) tgt[i] = 1; }
    let n = 0; for (let k = 0; k < 12; k++) { const set = []; for (let i = W; i < N - W; i++) if (tgt[i] && m[i * 4 + 3] < 250) { let sm = 0, c = 0; for (const j of [i - 1, i + 1, i - W, i + W]) if (m[j * 4 + 3] >= 250) { sm += m[j * 4]; c++; } if (c) set.push([i, sm / c]); } for (const [i, g] of set) { m[i * 4] = m[i * 4 + 1] = m[i * 4 + 2] = Math.round(g); m[i * 4 + 3] = 255; n++; } }
    await sharp(m, { raw: { width: W, height: H, channels: 4 } }).png().toFile(fm + '.tmp.png'); fs.renameSync(fm + '.tmp.png', fm); console.log('lash holes filled', n); }
  // 머리 윤기 띠: 빗살처럼 끊긴 흰 줄을 부드러운 넓은 띠로 (흰 부분만 흐리게)
  for (const n of ['hair-twin_front_fixed', 'hair-twin_back_fixed']) {
    const f = path.join(D, n + '.png'); const { data } = await sharp(f).raw().toBuffer({ resolveWithObject: true });
    const hi = Buffer.alloc(data.length), rest = Buffer.from(data);
    for (let i = 0; i < data.length; i += 4) { const p = i / 4, x = p % W, y = p / W | 0; if (y > 440 && y < 560 && ((x > 300 && x < 490) || (x > 532 && x < 722))) { if (data[i] > 200 && data[i + 1] > 200 && data[i + 2] > 200) rest[i + 3] = 0; continue; } // 속눈썹 끝 흰 점 빼기
      if (data[i] > 200 && data[i + 1] > 200 && data[i + 2] > 200) { hi[i] = hi[i + 1] = hi[i + 2] = 255; hi[i + 3] = data[i + 3]; rest[i + 3] = 0; } }
    const soft = await sharp(hi, { raw: { width: W, height: H, channels: 4 } }).blur(3).raw().toBuffer();
    for (let i = 3; i < soft.length; i += 4) soft[i] = Math.min(255, soft[i] * 1.25);
    await sharp(rest, { raw: { width: W, height: H, channels: 4 } }).composite([{ input: soft, raw: { width: W, height: H, channels: 4 } }]).png().toFile(f + '.tmp.png');
    fs.renameSync(f + '.tmp.png', f);
  }
  // 링 귀걸이 금색을 조금 더 노랗게 (기준 그림 금테 느낌)
  { const f = path.join(D, 'acc-hoop_fixed.png'); const { data } = await sharp(f).raw().toBuffer({ resolveWithObject: true }); for (let i = 0; i < data.length; i += 4) if (data[i + 3]) { const r = data[i], g = data[i + 1], b = data[i + 2]; data[i] = Math.min(255, r * 1.0); data[i + 1] = Math.min(255, g * 1.02); data[i + 2] = Math.round(b * 0.55); } await sharp(data, { raw: { width: W, height: H, channels: 4 } }).png().toFile(f + '.tmp.png'); fs.renameSync(f + '.tmp.png', f); }
  console.log('touch ok');
})();
