// 🎄 46번 1.0.2 그림 (12/18, 관리자팀 힉스필드 GPT Image 2.6) 다듬기 — garu-forest/server 에서 실행 (sharp)
//   node C:/Users/t0105/garu-app/server/tools/xmas-art.mjs bg <src.png> <out.png>      옷 편집본: 테두리와 이어진 흰 배경만 투명 (몸 안 흰 양말은 남음) → wear-layer.mjs
//   node .../xmas-art.mjs prop <src.png> <out.png> [긴변=512]                       소품: 투명 둘레 잘라 긴 변 맞춤 (bg 가 불투명으로 왔으면 흰 배경도 지움)
//   node .../xmas-art.mjs hybrid <GPT 원본> <edit-wear-*.png> <CUT>                  상의: 밑단 아래 몸통을 기본 몸으로 되돌린 편집본 (GPT 가 쇼츠를 길게 그린 것, 12/18 두 상의 = 1432·1446)
//   node .../xmas-art.mjs period <src.png> <out.png> [512]                           격자 무늬(체크·하트): 반복 주기 재서 정수 배로 잘라 512
//   node .../xmas-art.mjs hearts <src.png> <out.png> [512]                           하트 무늬: GPT 하트 하나를 오려 반 칸 엇갈림 6×6 격자로 다시 놓음
//   node .../xmas-art.mjs tile <src.png> <out.png> [512]                             무늬: 512 이어지는 타일 (반 칸 밀어 이음매 검사 그림 <out>-check.jpg)
import sharp from 'sharp';

const [mode, SRC, OUT, n] = process.argv.slice(2);
const raw = async (f) => { const { data, info } = await sharp(f).toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { d: data, w: info.width, h: info.height }; };

// 테두리에서 흰색(모두 > TH)만 따라 들어가 투명으로. 가장자리 한 줄은 반투명으로 부드럽게
function clearBg({ d, w, h }, TH = 236) {
  const N = w * h, seen = new Uint8Array(N), q = new Int32Array(N); let t = 0;
  const white = (p) => d[p * 4 + 3] < 20 || (d[p * 4] > TH && d[p * 4 + 1] > TH && d[p * 4 + 2] > TH);
  const push = (p) => { if (!seen[p] && white(p)) { seen[p] = 1; q[t++] = p; } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  for (let a = 0; a < t; a++) { const p = q[a], x = p % w; if (x > 0) push(p - 1); if (x < w - 1) push(p + 1); if (p >= w) push(p - w); if (p < N - w) push(p + w); }
  for (let p = 0; p < N; p++) if (seen[p]) d[p * 4 + 3] = 0;
  // 배경과 닿은 밝은 테두리 픽셀(안티에일리어싱) 반투명
  for (let p = w; p < N - w; p++) if (!seen[p] && (seen[p - 1] || seen[p + 1] || seen[p - w] || seen[p + w])) { const l = (d[p * 4] + d[p * 4 + 1] + d[p * 4 + 2]) / 3; if (l > 200) d[p * 4 + 3] = Math.min(d[p * 4 + 3], Math.round(255 * (255 - l) / 55)); }
  return t;
}
const save = (r, f) => sharp(r.d, { raw: { width: r.w, height: r.h, channels: 4 } }).png({ compressionLevel: 9 }).toFile(f);

if (mode === 'bg') {
  const r = await raw(SRC); const k = clearBg(r); await save(r, OUT); console.log(OUT, r.w, r.h, '배경 지움', k);
} else if (mode === 'prop') {
  const r = await raw(SRC); let opaque = 0;
  for (let p = 0; p < r.w * r.h; p++) if (r.d[p * 4 + 3] > 250) opaque++;
  if (opaque > r.w * r.h * 0.97) clearBg(r); // 투명 배경이 안 왔으면
  const buf = await sharp(r.d, { raw: { width: r.w, height: r.h, channels: 4 } }).png().toBuffer();
  const tr = await sharp(buf).trim({ threshold: 1 }).toBuffer({ resolveWithObject: true });
  const L = +(n || 512); const s = L / Math.max(tr.info.width, tr.info.height);
  await sharp(tr.data).resize(Math.round(tr.info.width * s), Math.round(tr.info.height * s), { kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toFile(OUT);
  console.log(OUT, Math.round(tr.info.width * s), Math.round(tr.info.height * s));
} else if (mode === 'hybrid') {
  // 상의 편집본: GPT 가 기본 몸 쇼츠를 허리까지 길게 다시 그려서(12/18 실버 크롭·핑크 코트) wear-layer 가 쇼츠를 상의로 잡음
  //   → 기본 몸 크기(1696×2528)로 늘린 편집본에서 기본 몸 y ≥ CUT 의 몸통(그 줄의 티·쇼츠 옆선 사이)만 기본 몸 그림으로 되돌림
  //   그러면 wear-layer 의 상의 규칙(쇼츠 버림 · belly 맨살 채움 · 지우개)이 기존 크롭(santa_crop)과 똑같이 작동
  //   node xmas-art.mjs hybrid <GPT 원본.png> <edit-wear-*.png> <CUT>   (12/18: 실버 크롭 1432 · 핑크 코트 1446)
  const CUT = +n, BASE = 'C:/Users/t0105/garu-app/docs/art-ref/nana-base-blank-v1.png';
  const bi = await sharp(BASE).removeAlpha().raw().toBuffer({ resolveWithObject: true }); const BW = bi.info.width, BH = bi.info.height, b = bi.data;
  const e = await sharp(SRC).toColourspace('srgb').ensureAlpha().resize(BW, BH, { fit: 'fill', kernel: 'lanczos3' }).raw().toBuffer();
  const r = { d: e, w: BW, h: BH }; clearBg(r);
  const dark = (x, y) => { const i = (y * BW + x) * 3; return b[i] < 120; };
  // 몸통 옆선 (그 줄 기본 몸의 티·쇼츠 왼쪽/오른쪽 선)
  const side = (y) => { let L = -1, R = -1; for (let x = 540; x <= 720; x++) if (dark(x, y)) { L = x; break; } for (let x = 1140; x >= 960; x--) if (dark(x, y)) { R = x; break; } return [L, R]; };
  const light = (o) => { const rr = e[o], gg = e[o + 1], bb = e[o + 2]; return e[o + 3] > 128 && Math.max(rr, gg, bb) - Math.min(rr, gg, bb) < 34 && 0.3 * rr + 0.59 * gg + 0.11 * bb >= 110; };
  const SKIN = [232, 160, 136]; // 기본 피부 비율(g/r 0.69 · b/r 0.586) → wear-layer 가 맨살(skin)로 나눔
  let n2 = 0;
  // ① 기둥마다: 1395 아래에서 처음 나오는 GPT 회색 천(쇼츠) 7px 위부터 기본 몸 쇼츠 윗선(SHORTS=1575)까지 = 맨살 (상의 밑단·소매는 회색 천이 아니라 그대로)
  const SHORTS = 1575;
  for (let x = 560; x <= 1140; x++) {
    let y0 = -1; for (let y = Math.min(CUT, 1395); y < SHORTS; y++) if (light((y * BW + x) * 4)) { y0 = y; break; }
    if (y0 < 0) continue;
    for (let y = Math.max(y0 - 7, 1300); y < SHORTS; y++) { const [L, R] = side(y); if (L < 0 || x <= L + 4 || x >= R - 4) continue; const o = (y * BW + x) * 4; e[o] = SKIN[0]; e[o + 1] = SKIN[1]; e[o + 2] = SKIN[2]; e[o + 3] = 255; n2++; }
  }
  // ② 쇼츠 윗선부터 아래 = 기본 몸 그대로 (옆선 ±3) + 옆 60px 안 GPT 회색 천(기본 몸보다 넓게 그린 쇼츠 조각) 투명
  for (let y = SHORTS - 6; y < 1700; y++) {
    const [L, R] = side(y); if (L < 0 || R < 0) continue;
    for (const x of [...Array(57).keys()].flatMap((d) => [L - 4 - d, R + 4 + d])) { const o = (y * BW + x) * 4; if (light(o)) e[o + 3] = 0; }
    for (let x = L - 3; x <= R + 3; x++) { const i = (y * BW + x) * 3, o = (y * BW + x) * 4; const bg = b[i] > 232 && b[i + 1] > 232 && b[i + 2] > 232; e[o] = b[i]; e[o + 1] = b[i + 1]; e[o + 2] = b[i + 2]; e[o + 3] = bg ? 0 : 255; n2++; }
  }
  // ③ 1395~쇼츠 윗선 사이 옆 60px 안 GPT 회색 천도 투명
  for (let y = 1395; y < SHORTS - 6; y++) { const [L, R] = side(y); if (L < 0 || R < 0) continue; for (const x of [...Array(57).keys()].flatMap((d) => [L - 4 - d, R + 4 + d])) { const o = (y * BW + x) * 4; if (light(o)) e[o + 3] = 0; } }
  await save(r, OUT); console.log(OUT, '몸통 되돌림 px', n2);
} else if (mode === 'hearts') {
  // 하트 무늬: GPT 그림의 하트 간격이 불규칙해서 끝이 안 맞음 → 가운데 하트 하나를 오려 512 타일에 반 칸 엇갈림 격자(한 줄 6개 × 6줄)로 다시 놓음
  const S = +(n || 512), COLS = 6;
  const { data: d, info } = await sharp(SRC).removeAlpha().raw().toBuffer({ resolveWithObject: true }); const W = info.width, H = info.height;
  const dark = (p) => d[p * 3] < 90 && d[p * 3 + 1] < 90 && d[p * 3 + 2] < 90;
  // 바탕색 = 밝은 픽셀 평균
  let bg = [0, 0, 0], nb = 0; for (let p = 0; p < W * H; p += 7) if (!dark(p)) { bg[0] += d[p * 3]; bg[1] += d[p * 3 + 1]; bg[2] += d[p * 3 + 2]; nb++; }
  bg = bg.map((v) => Math.round(v / nb));
  // 가운데에서 가장 가까운 검은 덩어리
  const seen = new Uint8Array(W * H); let best = null;
  for (let p = 0; p < W * H; p++) if (dark(p) && !seen[p]) { const q = [p]; seen[p] = 1; let x0 = W, y0 = H, x1 = 0, y1 = 0, c = 0;
    while (q.length) { const v = q.pop(), x = v % W, y = (v / W) | 0; c++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; for (const m of [v - 1, v + 1, v - W, v + W]) if (m >= 0 && m < W * H && !seen[m] && dark(m)) { seen[m] = 1; q.push(m); } }
    if (c < 300 || x0 === 0 || y0 === 0 || x1 === W - 1 || y1 === H - 1) continue;
    const dc = Math.hypot((x0 + x1) / 2 - W / 2, (y0 + y1) / 2 - H / 2); if (!best || dc < best.dc) best = { dc, x0, y0, x1, y1 }; }
  const pad = 3, hw = best.x1 - best.x0 + 1 + pad * 2, hh = best.y1 - best.y0 + 1 + pad * 2;
  // 하트 조각: 바탕색과 비슷한 곳은 투명 (밝기로 부드럽게)
  const cut = await sharp(SRC).removeAlpha().extract({ left: best.x0 - pad, top: best.y0 - pad, width: hw, height: hh }).raw().toBuffer();
  const rgba = Buffer.alloc(hw * hh * 4); for (let i = 0; i < hw * hh; i++) { const r = cut[i * 3], g = cut[i * 3 + 1], b2 = cut[i * 3 + 2]; const dist = Math.hypot(r - bg[0], g - bg[1], b2 - bg[2]) / Math.hypot(bg[0], bg[1], bg[2]); rgba[i * 4] = r; rgba[i * 4 + 1] = g; rgba[i * 4 + 2] = b2; rgba[i * 4 + 3] = Math.max(0, Math.min(255, Math.round(dist * 2 * 255))); }
  const step = S / COLS, scale = (step * 0.5) / Math.max(hw, hh); // 하트 크기 = 칸의 절반
  const heart = await sharp(rgba, { raw: { width: hw, height: hh, channels: 4 } }).resize(Math.round(hw * scale), Math.round(hh * scale), { kernel: 'lanczos3' }).png().toBuffer();
  const hm = await sharp(heart).metadata(); const comps = [];
  for (let r = 0; r < COLS; r++) for (let c = 0; c < COLS; c++) { const cx = (c + 0.5 + (r % 2) * 0.5) * step, cy = (r + 0.5) * step;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { const L = Math.round(cx + ox - hm.width / 2), T = Math.round(cy + oy - hm.height / 2); if (L > -hm.width && L < S && T > -hm.height && T < S) comps.push({ L, T }); } }
  // 가장자리에 걸친 하트는 큰 캔버스에 놓고 가운데만 잘라 냄
  const big = await sharp({ create: { width: S * 3, height: S * 3, channels: 3, background: { r: bg[0], g: bg[1], b: bg[2] } } }).composite(comps.map(({ L, T }) => ({ input: heart, left: L + S, top: T + S }))).png().toBuffer();
  await sharp(big).extract({ left: S, top: S, width: S, height: S }).png({ compressionLevel: 9 }).toFile(OUT);
  console.log(OUT, '바탕', bg.join(','), '하트', hm.width, hm.height);
} else if (mode === 'tile' || mode === 'period') {
  // period: 격자 무늬(체크·하트)는 GPT 타일 끝이 안 맞음 → 가로·세로 반복 주기를 자기상관으로 재서 정수 배만큼 잘라 이어지게
  const S = +(n || 512);
  let img = sharp(SRC).removeAlpha();
  if (mode === 'period') {
    const { data: d, info } = await sharp(SRC).removeAlpha().greyscale().raw().toBuffer({ resolveWithObject: true }); const W = info.width, H = info.height;
    const prof = (horiz) => { const L = horiz ? W : H, o = new Float64Array(L); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) o[horiz ? x : y] += d[y * W + x]; const m = o.reduce((a, v) => a + v, 0) / L; return o.map((v) => v - m); };
    const per = (p) => { let best = 0, bp = 0; for (let k = 40; k < p.length / 2; k++) { let c = 0; for (let i = 0; i + k < p.length; i++) c += p[i] * p[i + k]; c /= p.length - k; if (c > best) { best = c; bp = k; } }
      // 가장 센 주기의 약수 중 거의 같은 세기면 작은 쪽 (2배 주기 고르는 것 방지) 대신 그대로 — 정수 배로 자르면 어느 쪽이든 이어짐
      return bp; };
    const px = per(prof(true)), py = per(prof(false));
    const nx = Math.floor((W - 8) / px), ny = Math.floor((H - 8) / py), cw = nx * px, ch = ny * py;
    console.log('주기', px, py, '→', nx, '×', ny, '번 반복', cw, ch);
    img = sharp(SRC).removeAlpha().extract({ left: Math.floor((W - cw) / 2), top: Math.floor((H - ch) / 2), width: cw, height: ch });
  }
  await img.resize(S, S, { kernel: 'lanczos3', fit: 'fill' }).png({ compressionLevel: 9 }).toFile(OUT);
  // 이음매 검사: 2×2 로 깔고 반 칸 민 그림
  const t = await sharp(OUT).toBuffer();
  const big = await sharp({ create: { width: S * 3, height: S * 3, channels: 3, background: '#fff' } }).composite([0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => ({ input: t, left: i * S, top: j * S })))).png().toBuffer();
  await sharp(big).extract({ left: S / 2, top: S / 2, width: S * 2, height: S * 2 }).resize(S).jpeg({ quality: 85 }).toFile(OUT.replace(/\.png$/, '-check.jpg'));
  console.log(OUT, S);
}
