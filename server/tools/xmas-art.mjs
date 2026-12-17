// 🎄 46번 1.0.2 그림 (12/18, 관리자팀 힉스필드 GPT Image 2.6) 다듬기 — garu-forest/server 에서 실행 (sharp)
//   node C:/Users/t0105/garu-app/server/tools/xmas-art.mjs bg <src.png> <out.png>      옷 편집본: 테두리와 이어진 흰 배경만 투명 (몸 안 흰 양말은 남음) → wear-layer.mjs
//   node .../xmas-art.mjs prop <src.png> <out.png> [긴변=512]                       소품: 투명 둘레 잘라 긴 변 맞춤 (bg 가 불투명으로 왔으면 흰 배경도 지움)
//   node .../xmas-art.mjs hybrid <GPT 원본> <edit-wear-*.png> <CUT>                  상의: 밑단 아래 몸통을 기본 몸으로 되돌린 편집본 (GPT 가 쇼츠를 길게 그린 것, 12/18 두 상의 = 1432·1446)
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
} else if (mode === 'tile') {
  const S = +(n || 512);
  await sharp(SRC).removeAlpha().resize(S, S, { kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toFile(OUT);
  // 이음매 검사: 2×2 로 깔고 반 칸 민 그림
  const t = await sharp(OUT).toBuffer();
  const big = await sharp({ create: { width: S * 3, height: S * 3, channels: 3, background: '#fff' } }).composite([0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => ({ input: t, left: i * S, top: j * S })))).png().toBuffer();
  await sharp(big).extract({ left: S / 2, top: S / 2, width: S * 2, height: S * 2 }).resize(S).jpeg({ quality: 85 }).toFile(OUT.replace(/\.png$/, '-check.jpg'));
  console.log(OUT, S);
}
