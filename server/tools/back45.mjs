// 🎀 45번 뒷모습 소품 (12/15, docs/art-ref/hf45/, 관리자팀 힉스필드 GPT Image): 소품만 1024×1024 투명 → 게임 틀 1024×1536 자리에 맞춰 public/doll
//   NODE_PATH=server/node_modules node server/tools/back45.mjs
// 자리: 앞 그림(<name>_mask → 없으면 _fixed, 작은 조각 뺌)의 bbox 폭에 맞춰 크기, 같은 가운데 · 위 기준선 (신발 = 아래 기준선 = 발바닥)
//   핀(flower·heart·snow_pin·hair_clips)은 뒤에서 좌우 자리가 뒤집힘 (앞 왼쪽 → 뒤 오른쪽)
//   신발 3종(clear_heels·heart_heels·chunky_sneakers)은 앞 그림에 다리 선이 섞여 있음 → 아래 200px(발 부분)으로만 폭을 잼
// 나누기: 아주 어두운 선 → fixed · 무채색(흰~회색) → mask(92% 밝기 = 255, 색 곱하기) · 금·빨강 등 색 → fixed
//   acc_ribbons(리본) 는 앞처럼 fixed 만 (게임이 fixed 를 고른 색으로 바꿈)
// + acc-sunglasses_hd.png: 흐릿한 앞 선글라스를 같은 자리에 교체 (색 그대로라 fixed 만)
import sharp from 'sharp';
import fs from 'node:fs';
const DIR = 'docs/art-ref/hf45', OUT = 'public/doll', W = 1024, H = 1536;
const FLIP = new Set(['acc-flower', 'acc-heart', 'acc-snow_pin', 'acc-hair_clips']);
const FOOT = new Set(['shoes-clear_heels', 'shoes-heart_heels', 'shoes-chunky_sneakers']);
const FIXED_ONLY = new Set(['acc_ribbons']);
const rawOf = async (f) => { const { data, info } = await sharp(f).toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { d: data, w: info.width, h: info.height }; };
// 알파 > 128 덩어리 중 전체의 2% 넘는 것만 (점·얼굴 테두리 조각 뺌) → bbox
function bbox(m, w, h, y0 = 0) {
  const lab = new Int32Array(w * h).fill(-1), q = new Int32Array(w * h), comps = []; let tot = 0;
  for (let s = 0; s < w * h; s++) { if (!m[s] || lab[s] >= 0 || ((s / w) | 0) < y0) continue; let a = 0, t = 0, b = [w, h, -1, -1]; q[t++] = s; lab[s] = comps.length;
    while (a < t) { const p = q[a++], x = p % w, y = (p / w) | 0; b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y);
      for (const r of [p - 1, p + 1, p - w, p + w]) if (r >= 0 && r < w * h && m[r] && lab[r] < 0 && Math.abs((r % w) - x) <= 1 && ((r / w) | 0) >= y0) { lab[r] = comps.length; q[t++] = r; } }
    comps.push({ n: t, b }); tot += t; }
  const big = comps.filter((c) => c.n > tot * 0.02); const B = [w, h, -1, -1];
  for (const c of big) { B[0] = Math.min(B[0], c.b[0]); B[1] = Math.min(B[1], c.b[1]); B[2] = Math.max(B[2], c.b[2]); B[3] = Math.max(B[3], c.b[3]); }
  return B;
}
const alphaMask = (im) => { const m = new Uint8Array(im.w * im.h); for (let p = 0; p < m.length; p++) m[p] = im.d[p * 4 + 3] > 128 ? 1 : 0; return m; };
// 앞 기준 = mask·mask2·fixed 합친 것 중 어두운 선이 아닌 칠한 부분 (얼굴 테두리·다리 선 같은 선 조각은 빠짐)
async function frontBox(name, xr = [0, W]) {
  let m = null, w = W, h = H;
  for (const k of ['mask', 'mask2', 'fixed']) { const fn = `${OUT}/${name}_${k}.png`; if (!fs.existsSync(fn)) continue; const im = await rawOf(fn); w = im.w; h = im.h; m ??= new Uint8Array(w * h);
    for (let p = 0; p < w * h; p++) { const j = p * 4; if ((p % w) >= xr[0] && (p % w) < xr[1] && im.d[j + 3] > 128 && (k !== 'fixed' || Math.max(im.d[j], im.d[j + 1], im.d[j + 2]) >= 95)) m[p] = 1; } }
  let B = bbox(m, w, h);
  if (FOOT.has(name)) { const f = bbox(m, w, h, B[3] - 200); B = [f[0], B[3] - 200, f[2], B[3]]; } // 발 부분 폭만
  return B;
}
const isLine = (r, g, b) => Math.max(r, g, b) < 95, isCloth = (r, g, b) => Math.max(r, g, b) - Math.min(r, g, b) < 26;
// 뒤 그림 조각(bx = 뒤 그림 x 범위)을 앞 기준 상자(F)에 맞춰 1024×1536 판(full)에 얹음
async function put(full, src, bk, bx, F, { flip = false, foot = false, k = 1, cx0 = null } = {}) {
  const m = alphaMask(bk); for (let p = 0; p < m.length; p++) if ((p % bk.w) < bx[0] || (p % bk.w) >= bx[1]) m[p] = 0;
  const B = bbox(m, bk.w, bk.h), bw = B[2] - B[0] + 1, bh = B[3] - B[1] + 1, fw = F[2] - F[0] + 1, s = (fw / bw) * k, nw = Math.round(bw * s), nh = Math.round(bh * s);
  let cx = cx0 ?? (F[0] + F[2]) / 2; if (flip) cx = W - cx;
  const x0 = Math.round(cx - nw / 2), y0 = foot ? F[3] + 1 - nh : F[1];
  const piece = await sharp(src).extract({ left: B[0], top: B[1], width: bw, height: bh }).resize(nw, nh).raw().ensureAlpha().toBuffer();
  for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) { const X = x0 + x, Y = y0 + y; if (X < 0 || X >= W || Y < 0 || Y >= H) continue; const i = (y * nw + x) * 4, o = (Y * W + X) * 4; if (piece[i + 3] > full[o + 3]) piece.copy(full, o, i, i + 4); }
  return [x0, y0, nw, nh];
}
const OPT = { 'acc-santa_hat': { k: 0.85, cx0: 512 } }; // 앞 그림 폭에 오른쪽 방울이 들어감 → 머리 가운데·조금 작게
async function place(src, name, { flip = false, foot = false } = {}) {
  const bk = await rawOf(src), full = Buffer.alloc(W * H * 4);
  if (foot) { // 신발: 한 짝씩 (앞 그림 왼·오른 반쪽 ↔ 뒤 그림 왼·오른 반쪽), 발바닥 맞춤
    const F = [await frontBox(name, [0, 512]), await frontBox(name, [512, W])], at = [];
    for (let i = 0; i < 2; i++) at.push(await put(full, src, bk, i ? [bk.w / 2, bk.w] : [0, bk.w / 2], F[i], { foot: true }));
    return { full, F, at };
  }
  const F = await frontBox(name), at = await put(full, src, bk, [0, bk.w], F, { flip, ...(OPT[name] || {}) });
  return { full, F, at };
}
const save = (b, f) => sharp(b, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(f);
function split(full, fixedOnly) {
  const mask = Buffer.alloc(W * H * 4), fixed = Buffer.alloc(W * H * 4), vs = [];
  for (let p = 0; p < W * H; p++) { const j = p * 4; if (full[j + 3] > 128 && !isLine(full[j], full[j + 1], full[j + 2]) && isCloth(full[j], full[j + 1], full[j + 2])) vs.push(Math.max(full[j], full[j + 1], full[j + 2])); }
  vs.sort((a, b) => a - b); const ref = vs[Math.floor(vs.length * 0.92)] || 255;
  for (let p = 0; p < W * H; p++) { const j = p * 4, a = full[j + 3]; if (a < 8) continue; const r = full[j], g = full[j + 1], b = full[j + 2];
    if (!fixedOnly && !isLine(r, g, b) && isCloth(r, g, b)) { const v = Math.round(255 * Math.min(1, Math.max(r, g, b) / ref)); mask[j] = mask[j + 1] = mask[j + 2] = v; mask[j + 3] = a; }
    else { fixed[j] = r; fixed[j + 1] = g; fixed[j + 2] = b; fixed[j + 3] = a; } }
  return { mask, fixed, ref };
}
for (const f of fs.readdirSync(DIR).filter((f) => f.endsWith('_back.png'))) {
  const name = f.replace(/_back\.png$/, '');
  const { full, F, at } = await place(`${DIR}/${f}`, name, { flip: FLIP.has(name), foot: name.startsWith('shoes-') });
  const { mask, fixed, ref } = split(full, FIXED_ONLY.has(name));
  if (name === 'shoes-nana-legwarmer') { // 털(mask) / 통굽 부츠(mask2 = color2): 선으로 나뉜 칠 덩어리 중 신발 아래쪽 40%에 가운데가 있는 것 = 부츠
    const lab = new Int32Array(W * H).fill(-1), q = new Int32Array(W * H), y0 = at[0][1], hh = at[0][3]; let n = 0; const m2 = Buffer.alloc(W * H * 4);
    for (let s = 0; s < W * H; s++) { if (!mask[s * 4 + 3] || lab[s] >= 0) continue; let A = 0, T = 0, sy = 0; q[T++] = s; lab[s] = n;
      while (A < T) { const p = q[A++]; sy += (p / W) | 0; for (const r of [p - 1, p + 1, p - W, p + W]) if (r >= 0 && r < W * H && mask[r * 4 + 3] && lab[r] < 0) { lab[r] = n; q[T++] = r; } }
      if (sy / T > y0 + hh * 0.6) for (let k = 0; k < T; k++) { const j = q[k] * 4; mask.copy(m2, j, j, j + 4); mask[j + 3] = 0; }
      n++; }
    await save(m2, `${OUT}/${name}_back_mask2.png`); }
  if (!FIXED_ONLY.has(name)) await save(mask, `${OUT}/${name}_back_mask.png`);
  await save(fixed, `${OUT}/${name}_back_fixed.png`);
  console.log(name, { front: F, at, ref });
}
// 선글라스 고해상도: 앞 자리 그대로 (색 그대로 = fixed, mask 는 비움)
{ const { full, F, at } = await place(`${DIR}/acc-sunglasses_hd.png`, 'acc-sunglasses');
  await save(full, `${OUT}/acc-sunglasses_fixed.png`); await save(Buffer.alloc(W * H * 4), `${OUT}/acc-sunglasses_mask.png`);
  console.log('acc-sunglasses (hd)', { front: F, at }); }
// 뒷몸 발의 흰 양말 → 신발 뒤 그림을 신을 때 맨살로 (body_back_socks_erase = 지울 곳, _skin = 맨살 칠할 곳)
{ const f = await rawOf(`${OUT}/body_back_fixed.png`), m = await rawOf(`${OUT}/body_back_mask.png`), er = Buffer.alloc(W * H * 4), sk = Buffer.alloc(W * H * 4);
  const fill = new Uint8Array(W * H);
  for (let p = 1320 * W; p < W * H; p++) { const j = p * 4; if (f.d[j + 3] > 128 && Math.min(f.d[j], f.d[j + 1], f.d[j + 2]) > 200) fill[p] = 1; }
  for (let p = 1320 * W; p < W * H; p++) { let on = fill[p];
    if (!on && f.d[p * 4 + 3] > 0 && ((p / W) | 0) < 1350) { let up = false, dn = false; for (let k = 1; k <= 10; k++) { if (m.d[(p - k * W) * 4 + 3] > 128) up = true; if (fill[p + k * W]) dn = true; } on = up && dn; } // 양말 윗선 (흐린 가장자리 포함)
    if (on) { const j = p * 4; er[j + 3] = 255; sk[j] = sk[j + 1] = sk[j + 2] = 255; sk[j + 3] = 255; } }
  await save(er, `${OUT}/body_back_socks_erase.png`); await save(sk, `${OUT}/body_back_socks_skin.png`); console.log('socks ok'); }
