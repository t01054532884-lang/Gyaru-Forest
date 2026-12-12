// 💉 얼굴형(F-1) 준비: 앞모습 머리 레이어에 남은 '기본 얼굴 턱선 찌꺼기'를 지우고, 뒷머리는 얼굴 뒤까지 채움 (저장소 맨 위에서)
//   node server/tools/hair-jaw-clean.mjs [--styles long,bob,twin,bun] [--dir public/doll] [--crown 340 --temple 450  (올림머리: 정수리·관자놀이 맨살 메움)]
// 왜: 머리 그림을 뽑을 때 기본 몸 턱선·귀 테두리 조각(얇은 선·흰 점)이 머리 레이어에 같이 들어감.
//     동글 얼굴에선 몸 턱선과 겹쳐 안 보였지만, 턱이 좁은 얼굴형(계란·V·긴)에선 그 자리에 점선처럼 드러남.
// 하는 일 (턱 띠 y 540~730, 기본 몸 실루엣 안쪽만)
//  1) 앞·뒷머리: 얇은 조각(열기 연산 r=6 로 사라지는 것)만 지움 — 넓은 머리채(볼 위로 내려오는 옆머리)는 그대로
//  2) 뒷머리: 그 줄의 얼굴 바로 옆(12px 안)에 뒷머리가 붙어 있으면 얼굴 실루엣 안쪽(가운데까지)을 뒷머리 색(중앙값)으로 덮어 채움 — 얼굴 밖은 안 건드림
//     → 턱이 좁아져도 얼굴 옆으로 배경 대신 뒷머리가 보임 (동글 얼굴에선 몸이 덮어서 안 보임)
import sharp from 'sharp';
import path from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1]]] : a), []));
const DIR = args.dir || 'public/doll', STYLES = (args.styles || 'long,bob,twin,bun').split(',');
const W = 1024, H = 1536, Y0 = 540, Y1 = 730, R = 6;
const raw = async (f) => new Uint8Array(await sharp(path.join(DIR, f)).ensureAlpha().raw().toBuffer());
const save = (f, d) => sharp(Buffer.from(d), { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(DIR, f));
// 기본 몸 실루엣 = 피부(mask) + 선(fixed) — 턱 테두리 선은 fixed 에만 있음
const bm = await raw('body_mask.png'), bfx = await raw('body_fixed.png'), body = new Uint8Array(W * H * 4);
for (let p = 0; p < W * H; p++) body[p * 4 + 3] = Math.max(bm[p * 4 + 3], bfx[p * 4 + 3]);
// 기본 몸 실루엣 (턱 띠) + 3px 넓힘
const inBody = new Uint8Array(W * H);
for (let y = Y0; y < Y1; y++) for (let x = 0; x < W; x++) if (body[(y * W + x) * 4 + 3] > 20) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) inBody[(y + dy) * W + x + dx] = 1;
function morph(src, r, isMax) { // 정사각 창 최소/최대 (가로 → 세로)
  const t = new Uint8Array(W * H), o = new Uint8Array(W * H);
  for (let y = Y0 - 20; y < Y1 + 20; y++) for (let x = r; x < W - r; x++) { let v = isMax ? 0 : 1; for (let k = -r; k <= r; k++) { const s = src[y * W + x + k]; v = isMax ? v | s : v & s; } t[y * W + x] = v; }
  for (let y = Y0 - 20 + r; y < Y1 + 20 - r; y++) for (let x = 0; x < W; x++) { let v = isMax ? 0 : 1; for (let k = -r; k <= r; k++) { const s = t[(y + k) * W + x]; v = isMax ? v | s : v & s; } o[y * W + x] = v; }
  return o;
}
// 앞머리 알파는 뒷머리 채울 때 '옆에 머리가 있나' 보려고 미리 읽어 둠
const FRONT_A = new Map();
for (const st of STYLES) { const a = await raw(`hair_${st}_front_mask.png`), b = await raw(`hair_${st}_front_fixed.png`), A = new Uint8Array(W * H); for (let p = 0; p < W * H; p++) A[p] = a[p * 4 + 3] > 120 || b[p * 4 + 3] > 120 ? 1 : 0; FRONT_A.set(st, A); }
const HAIR_FRONT_NEAR = (st, q) => FRONT_A.get(st)[q] === 1;
for (const st of STYLES) for (const part of ['back', 'front']) {
  const mf = `hair_${st}_${part}_mask.png`, ff = `hair_${st}_${part}_fixed.png`;
  const m = await raw(mf), f = await raw(ff);
  const A = new Uint8Array(W * H);
  for (let p = 0; p < W * H; p++) A[p] = m[p * 4 + 3] > 40 || f[p * 4 + 3] > 40 ? 1 : 0;
  const open = morph(morph(A, R, false), R, true);
  let cut = 0, fill = 0;
  for (let y = Y0; y < Y1; y++) for (let x = 0; x < W; x++) {
    const p = y * W + x;
    if (inBody[p] && !open[p] && (m[p * 4 + 3] || f[p * 4 + 3])) { m[p * 4 + 3] = 0; f[p * 4 + 3] = 0; cut++; }
  }
  let v = 0;
  if (part === 'back') { // 뒷머리 색 = 띠 안, 몸 밖 뒷머리 회색 중앙값
    const g = [];
    for (let y = Y0; y < Y1; y++) for (let x = 0; x < W; x++) { const p = (y * W + x) * 4; if (!inBody[y * W + x] && m[p + 3] > 200) g.push(m[p]); }
    g.sort((a, b) => a - b);
    v = g.length > 200 ? g[g.length >> 1] : 0;
  }
  let lastL = -1, lastR = -1;
  if (part === 'back' && v) for (let y = Y0; y < Y1; y++) {
    let xl = -1, xr = -1;
    for (let x = 0; x < 512; x++) if (body[(y * W + x) * 4 + 3] > 20) { xl = x; break; }
    for (let x = W - 1; x >= 512; x--) if (body[(y * W + x) * 4 + 3] > 20) { xr = x; break; }
    if (xl < 0) { if (lastL < 0) continue; xl = lastL; xr = lastR; } // 몸 마스크가 비는 줄(턱 끝·목 사이)은 윗줄 자리 그대로
    lastL = xl; lastR = xr;
    for (const [edge, dir] of [[xl, 1], [xr, -1]]) {
      // 얼굴 바로 옆(12px 안)에 뒷머리가 붙어 있는 줄만 — 뒷머리 그늘은 fixed 에 있어서 mask·fixed 둘 다 봄. 얼굴과 머리 사이가 원래 비어 있는 곳(트윈 꼬리 안쪽)은 안 채움
      let near = 0, first = 0;
      for (let k = 3; k <= 12; k++) { const q = y * W + edge - dir * k; if (A[q]) { near++; if (!first) first = k; } }
      if (near < 4) continue;
      for (let x = edge - dir * Math.min(first, 4); dir > 0 ? x <= 512 : x >= 512; x += dir) {
        const p = (y * W + x) * 4;
        m[p] = m[p + 1] = m[p + 2] = v; m[p + 3] = 255; f[p + 3] = 0; fill++;
      }
    }
  }
  await save(mf, m);
  await save(ff, f);
  console.log(st, part, '지운 픽셀', cut, '채운 픽셀', fill);
}
// --crown <y>: 올림머리처럼 그림의 머리통이 기본 몸 B1 보다 작은 스타일 — 앞머리 레이어에서 y 위쪽 정수리에 비는 맨살(선 말고)을
// 머리색(앞머리 회색 위쪽 75% × 0.96)으로 메우고, 메운 곳 옆 원래 머리 외곽선(이음매)은 지움. 뒷모습 back-hair.mjs --crown 과 같은 방식 (B1 머리 윤곽선은 그대로 보임)
if (args.crown) {
  const Y = +args.crown, Y2 = +(args.temple || Y), SIDE = 150; // --temple <y>: 그 아래로는 관자놀이(가운데에서 SIDE px 밖)만 — 이마·얼굴은 안 덮음
  for (const st of STYLES) {
    const mf = `hair_${st}_front_mask.png`, ff = `hair_${st}_front_fixed.png`;
    const m = await raw(mf), f = await raw(ff);
    const gs = []; for (let p = 0; p < Y * W; p++) if (m[p * 4 + 3] > 200) gs.push(m[p * 4]);
    // 원래 머리 밝은 쪽(75%)보다 아주 살짝만 어둡게 (어두운 톤은 금발에서 올리브색 머리띠처럼 보였음, 관리자팀 12/13)
    gs.sort((a, b) => a - b); const g = Math.round((gs[Math.floor(gs.length * 0.75)] ?? 230) * 0.96);
    const KX = +(args.keepx || 115), filled = new Uint8Array(W * Y2);
    let n = 0;
    for (let p = 0; p < Y2 * W; p++) if ((p < Y * W || Math.abs((p % W) - 512) > SIDE) && bm[p * 4 + 3] > 128 && bfx[p * 4 + 3] < 64 && m[p * 4 + 3] < 128 && f[p * 4 + 3] < 128) {
      const a = m[p * 4 + 3] / 255;
      m[p * 4] = m[p * 4 + 1] = m[p * 4 + 2] = Math.round(m[p * 4] * a + g * (1 - a)); m[p * 4 + 3] = 255; filled[p] = 1; n++;
    }
  // 메운 곳과 원래 머리 사이에 남은 머리 외곽선(이음매)은 지우고 같은 색으로 — 바깥 테두리는 몸 머리 윤곽선 하나만 (똥머리 둘레 가운데 ±KX 는 그대로)
  {
    const RS = 8, near = new Uint8Array(W * Y2);
    for (let p = 0; p < W * Y2; p++) if (filled[p]) { const x = p % W, y = (p / W) | 0; for (let j = -RS; j <= RS; j++) for (let i = -RS; i <= RS; i++) { const yy = y + j, xx = x + i; if (yy >= 0 && yy < Y2 && xx >= 0 && xx < W) near[yy * W + xx] = 1; } }
    let s = 0;
    for (let p = 0; p < W * Y2; p++) if (near[p] && f[p * 4 + 3] && Math.abs((p % W) - 512) > KX) {
      m[p * 4] = m[p * 4 + 1] = m[p * 4 + 2] = g; m[p * 4 + 3] = Math.max(m[p * 4 + 3], f[p * 4 + 3]);
      f[p * 4 + 3] = 0; s++;
    }
    console.log('이음매 선', s, 'px 지움');
  }
    await save(ff, f);
    await save(mf, m);
    console.log(st, 'front crown: y <', Y, '맨살', n, 'px → 회색', g);
  }
}
