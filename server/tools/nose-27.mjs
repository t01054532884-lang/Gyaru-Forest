// 👃 코 6종 (25번, 그림 27번 묶음 12/14) → 기본 몸 틀(1024×1536) 코 레이어
// 실행 (저장소 맨 위에서): NODE_PATH=server/node_modules node server/tools/nose-27.mjs <face-nose-*.png 폴더> [--out public/doll]
// 입력: 그림만 잘라 둔 투명 PNG (크기 제각각, 코끝 = 그림 아래 가운데)
// 배치: 기본 몸의 코끝 자리 TIP 에 그림 아래 가운데를 맞추고, 크기는 SIZE (머리 폭 420px 기준 — 콧대 있는 코 세로 60~90, 점 코만 작게)
// 나누기 (face-part.mjs 코 규칙과 같음): skin = 피부색 곱하기(그림자·선) · fixed = 피부보다 밝은 하이라이트(흰색 반투명)
//   + 몸 그림의 기본 점 코를 피부색(곱하기 1)으로 덮음 — 안 덮으면 코가 두 개
import sharp from 'sharp';
import path from 'node:path';
import fs from 'node:fs';

const argv = process.argv.slice(2);
const OUT = argv.includes('--out') ? argv[argv.indexOf('--out') + 1] : 'public/doll';
const SRC = argv.find((a, i) => !a.startsWith('--') && argv[i - 1] !== '--out');
const T = { w: 1024, h: 1536 };
const TIP = [511, 573]; // 코끝 (기본 몸 body_fixed 의 점 코 (511,568) 바로 아래)
// [폭 기준 px | null, 높이 기준 px | null] — 하나만 주면 비율 유지
const SIZE = { dot: [null, 40], // 12/15 33번 새 기본 코: 짧은 곡선 콧날(66×200) → 세로 40
  small: [46, null], upturn: [46, null], button: [null, 42], line: [null, 80], sharp: [null, 76] };
// 진하기 (곱하기 그림자를 몇 배로): 오똑 코 그림은 선이 아주 옅어서 피부 위에서 거의 안 보임 → 진하게
const GAIN = { dot: 2, small: 1.4, upturn: 1.2, button: 1.1, line: 1.3, sharp: 2.2 };
const REF = [246, 199, 168]; // 그림 피부색 근처 (기본 피부 #f6c7a8)

const bf = await sharp('public/doll/body_fixed.png').ensureAlpha().raw().toBuffer();
for (const [id, [w0, h0]] of Object.entries(SIZE)) {
  const file = path.join(SRC, `face-nose-${id}.png`);
  if (!fs.existsSync(file)) continue; // 폴더에 있는 그림만 (12/15: 기본 코만 새로 옴)
  const m = await sharp(file).metadata();
  const w = Math.round(w0 || (h0 * m.width) / m.height), h = Math.round(h0 || (w0 * m.height) / m.width);
  const img = await sharp(file).ensureAlpha().resize(w, h, { kernel: 'lanczos3' }).png().toBuffer();
  const { data: d } = await sharp({ create: { width: T.w, height: T.h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: img, left: Math.round(TIP[0] - w / 2), top: TIP[1] - h }]).raw().toBuffer({ resolveWithObject: true });
  const N = T.w * T.h, skin = new Uint8ClampedArray(N * 4), fixed = new Uint8ClampedArray(N * 4);
  const put = (L, p, r, g, b, a) => { L[p * 4] = r; L[p * 4 + 1] = g; L[p * 4 + 2] = b; L[p * 4 + 3] = a; };
  for (let p = 0; p < N; p++) {
    const r = d[p * 4], g = d[p * 4 + 1], b = d[p * 4 + 2], a = d[p * 4 + 3];
    if (a < 8) continue;
    const k = (r / REF[0] + g / REF[1] + b / REF[2]) / 3;
    if (k > 1.04) put(fixed, p, 255, 255, 255, Math.min(255, Math.round(a * Math.min(1, (k - 1) * 4))));
    else {
      const gn = GAIN[id] || 1, ch = (c, R) => Math.round(Math.max(0, 255 - (255 - 255 * Math.min(1, c / R)) * gn));
      put(skin, p, ch(r, REF[0]), ch(g, REF[1]), ch(b, REF[2]), a);
    }
  }
  // 기본 점 코 덮기
  for (let y = 556; y < 580; y++) for (let x = 498; x < 524; x++) {
    let hit = false;
    for (let j = -3; j <= 3 && !hit; j++) for (let i = -3; i <= 3; i++) if (bf[((y + j) * T.w + x + i) * 4 + 3] > 10) { hit = true; break; }
    if (!hit) continue;
    const p = y * T.w + x, a = skin[p * 4 + 3] / 255;
    for (let c = 0; c < 3; c++) skin[p * 4 + c] = Math.round(skin[p * 4 + c] * a + 255 * (1 - a));
    skin[p * 4 + 3] = 255;
  }
  const save = (buf, name) => sharp(Buffer.from(buf), { raw: { width: T.w, height: T.h, channels: 4 } }).png().toFile(path.join(OUT, name));
  await save(skin, `face-nose-${id}_skin.png`);
  await save(fixed, `face-nose-${id}_fixed.png`);
  await save(new Uint8ClampedArray(N * 4), `face-nose-${id}_mask.png`);
  console.log(id, `${w}×${h}`);
}
