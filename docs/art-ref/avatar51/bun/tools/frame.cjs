// 1) 원본 → 게임 틀(1024×1536, 머리 맨 위 90 · 신발 밑 1480 · 허리 띠 가운데 512)
// 원본이 바뀌면 config.json 의 src·rect·hide·holes 만 고치고 다시 돌림 → ../work/frame.png (RGBA, 알파 = 실루엣) · frame.json
const path = require('path'), fs = require('fs'); const L = require('./lib.cjs'); const sharp = L.sharp;
const ROOT = path.resolve(__dirname, '..'), REPO = path.resolve(ROOT, '../../../..');
const C = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8'));
const W = 1024, H = 1536, TOP = 90, SOLE = 1480, CX = 512;
(async () => {
  const S = C.outline; const [rx, ry, rw, rh] = S.rect || [0, 0, 0, 0]; const file = path.join(REPO, S.src);
  // 투명 원본(확정 원본 01-a 등): 원본 픽셀 = 게임 좌표, 그대로 씀 (기획 51 7-2)
  if (S.transparent) { const raw = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); if (raw.info.width !== W || raw.info.height !== H) throw new Error('투명 원본은 1024×1536 이어야 함');
    fs.mkdirSync(path.join(ROOT, 'work'), { recursive: true }); await L.save(path.join(ROOT, 'work/frame.png'), raw.data, W, H);
    const m = new Uint8Array(W * H); for (let j = 0; j < W * H; j++) m[j] = raw.data[j * 4 + 3] >= 128 ? 1 : 0; const b = L.bbox(m, W, H);
    const T = { src: S.src, transparent: true, scale: 1, ox: 0, oy: 0, box: b, waistCx: +L.waistCenter(m, W, H).toFixed(1) }; fs.writeFileSync(path.join(ROOT, 'work/frame.json'), JSON.stringify(T, null, 1)); console.log('frame', T); return; }
  const crop = await sharp(file).extract({ left: rx, top: ry, width: rw, height: rh }).ensureAlpha().raw().toBuffer();
  const m0 = L.silhouette(crop, rw, rh, { hide: S.hide, holes: S.holes }); const b0 = L.bbox(m0, rw, rh);
  const s = (SOLE - TOP) / (b0.y1 - b0.y0 + 1);
  const W1 = Math.round(rw * s), H1 = Math.round(rh * s);
  const big = await sharp(file).extract({ left: rx, top: ry, width: rw, height: rh }).resize(W1, H1, { kernel: 'lanczos3' }).ensureAlpha().raw().toBuffer();
  const mm = Buffer.alloc(rw * rh); for (let j = 0; j < rw * rh; j++) mm[j] = m0[j] ? 255 : 0;
  // 실루엣 알파를 JS 로 키움 (sharp 1채널 raw 는 깨짐): 쌍선형 + 3×3 평균으로 가장자리 부드럽게
  const ma0 = new Float32Array(W1 * H1); for (let y = 0; y < H1; y++) for (let x = 0; x < W1; x++) { const fx = (x + 0.5) / s - 0.5, fy = (y + 0.5) / s - 0.5, x0 = Math.max(0, Math.floor(fx)), y0 = Math.max(0, Math.floor(fy)), x1 = Math.min(rw - 1, x0 + 1), y1 = Math.min(rh - 1, y0 + 1), tx = Math.min(1, Math.max(0, fx - x0)), ty = Math.min(1, Math.max(0, fy - y0)); ma0[y * W1 + x] = (mm[y0 * rw + x0] * (1 - tx) * (1 - ty) + mm[y0 * rw + x1] * tx * (1 - ty) + mm[y1 * rw + x0] * (1 - tx) * ty + mm[y1 * rw + x1] * tx * ty); }
  const ma = new Uint8Array(W1 * H1); for (let y = 1; y < H1 - 1; y++) for (let x = 1; x < W1 - 1; x++) { let t = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) t += ma0[(y + dy) * W1 + x + dx]; const v = t / 9; ma[y * W1 + x] = Math.max(0, Math.min(255, Math.round((v - 128) * 2.2 + 128))); }
  const mb = new Uint8Array(W1 * H1); for (let j = 0; j < W1 * H1; j++) mb[j] = ma[j] >= 128 ? 1 : 0;
  const cx = L.waistCenter(mb, W1, H1), b1 = L.bbox(mb, W1, H1);
  const ox = Math.round(CX - cx), oy = Math.round(TOP - b1.y0);
  const out = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H1; y++) for (let x = 0; x < W1; x++) { const X = x + ox, Y = y + oy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const a = ma[y * W1 + x]; if (!a) continue; const o = (Y * W + X) * 4, i = (y * W1 + x) * 4; out[o] = big[i]; out[o + 1] = big[i + 1]; out[o + 2] = big[i + 2]; out[o + 3] = a; }
  fs.mkdirSync(path.join(ROOT, 'work'), { recursive: true });
  await L.save(path.join(ROOT, 'work/frame.png'), out, W, H);
  // 원본 → 게임 틀 변환 (다른 그림을 같은 틀에 겹칠 때 씀): X = (sx − rx) · s + ox,  Y = (sy − ry) · s + oy
  const T = { src: S.src, rect: S.rect, scale: s, ox, oy, srcBox: b0 };
  fs.writeFileSync(path.join(ROOT, 'work/frame.json'), JSON.stringify(T, null, 1));
  console.log('frame', T);
})();
