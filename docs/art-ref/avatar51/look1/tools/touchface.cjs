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
  const lm = await scaleAround('lips_mask'), lf = await scaleAround('lips_fixed');
  // 살짝 벌어진 입: 윗입술·아랫입술 사이 어두운 틈 + 아주 옅은 이 빛
  const open = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><radialGradient id="o" cx="511" cy="604" r="14" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#5a1030"/><stop offset="1" stop-color="#8a2048"/></radialGradient></defs><path d="M497,604 Q504,600.5 511,600.5 Q518,600.5 525,604 Q518,608 511,608 Q504,608 497,604 Z" fill="url(#o)"/><path d="M503,602.6 Q511,600.8 519,602.6 L518,603.8 Q511,602.6 504,603.8 Z" fill="#fff" opacity=".55"/></svg>`;
  await sharp(lm).png().toFile(path.join(D, 'lips_mask.png'));
  await sharp(lf).composite([{ input: Buffer.from(open) }]).png().toFile(path.join(D, 'lips_fixed.png'));
  // 볼 블러셔
  const blush = ([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="40" ry="21" fill="url(#b${x})"/>`;
  const grad = ([x, y]) => `<radialGradient id="b${x}" cx="${x}" cy="${y}" r="40" gradientUnits="userSpaceOnUse" gradientTransform="translate(0 ${y * (1 - 21 / 40)}) scale(1 ${21 / 40})"><stop offset="0" stop-color="#ff5a82" stop-opacity=".55"/><stop offset=".6" stop-color="#ff5a82" stop-opacity=".26"/><stop offset="1" stop-color="#ff5a82" stop-opacity="0"/></radialGradient>`;
  const P = [[408, 568], [614, 568]];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs>${P.map(grad).join('')}</defs>${P.map(blush).join('')}<path d="M390,570 l4,-3 M398,572 l4,-3 M406,571 l4,-3" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".0"/></svg>`;
  const hf = path.join(D, 'head_fixed.png'); const hb = await sharp(hf).png().toBuffer();
  // 블러셔는 선 밑에: 블러셔 먼저 깔고 선을 위에
  await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: Buffer.from(svg) }, { input: hb }]).png().toFile(hf);
  // 머리 외곽 배경 테 벗기기 (리본 위 분홍 번짐): 바깥에 닿은 배경색 픽셀을 몇 번 깎음
  { const L = require('./seglib.cjs'); const src = await sharp(path.resolve(__dirname, '../trace/head_sym.png')).ensureAlpha().raw().toBuffer();
    const names = ['hair-twin_back_mask', 'hair-twin_back_fixed', 'hair-twin_front_mask', 'hair-twin_front_fixed', 'hair-twin_bow_fixed'];
    const bufs = await Promise.all(names.map((n) => sharp(path.join(D, n + '.png')).ensureAlpha().raw().toBuffer()));
    const N = W * H, any = new Uint8Array(N); for (const b of bufs) for (let i = 0; i < N; i++) if (b[i * 4 + 3] > 20) any[i] = 1;
    const bgLike = (i) => { const [h, sa, v] = L.hsv(src[i * 4], src[i * 4 + 1], src[i * 4 + 2]); return v > 60 && v < 165 && (h > 295 || h < 5) && sa > 0.3; };
    let nrm = 0; for (let k = 0; k < 5; k++) { const rm = []; for (let i = W; i < N - W; i++) if (any[i] && bgLike(i) && (!any[i - 1] || !any[i + 1] || !any[i - W] || !any[i + W])) rm.push(i); for (const i of rm) any[i] = 0; nrm += rm.length; }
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
