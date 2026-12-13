// 👁️ 기본 눈 좌우 맞추기 (테스터 12/14 "하이라이트 위치·크기 좌우 다름")
//   NODE_PATH=server/node_modules node server/tools/eye-hl-sym.mjs   (원본에 한 번 — 다시 돌려도 결과 같음)
// 기본 눈(eyes_basic_*) 홍채 가운데 = 왼 422 · 오른 602 → 얼굴 가운데 x=512 기준 대칭
// 왼눈 반쪽(눈 줄 y 420~600)을 512 기준으로 뒤집어 오른눈에 덮음 → 반짝임 동그라미가 두 눈 다 '홍채 바깥쪽 위'
//   (새 눈 모양 파츠에선 안쪽 위가 윗눈꺼풀에 가려서 바깥쪽으로)
//  - eyes_basic_fixed (선·홍채·반짝임), eyes_basic_mask (렌즈 색 칠할 곳)
//  - eyes_basic_hl (렌즈·새 눈 위에 다시 얹는 반짝임): 왼눈 fixed 의 동그라미를 밝기로 뽑아 두 눈에 (예전 hl 은 왼쪽이 잘린 모양·오른쪽 옆 가는 호)
import sharp from 'sharp';

const W = 1024, H = 1536, D = 'public/doll', Y0 = 420, Y1 = 600;
const load = async (f) => (await sharp(`${D}/${f}`).ensureAlpha().raw().toBuffer());
const save = (buf, f) => sharp(buf, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(`${D}/${f}`);
const mirror = (B) => {
  for (let y = Y0; y <= Y1; y++) for (let x = 513; x < W; x++) {
    const s = (y * W + (1024 - x)) * 4, d = (y * W + x) * 4;
    for (let c = 0; c < 4; c++) B[d + c] = B[s + c];
  }
};
const fx = await load('eyes_basic_fixed.png');
mirror(fx);
await save(fx, 'eyes_basic_fixed.png');
const mk = await load('eyes_basic_mask.png');
mirror(mk);
await save(mk, 'eyes_basic_mask.png');
const hl = Buffer.alloc(W * H * 4);
const lum = (p) => 0.3 * fx[p * 4] + 0.59 * fx[p * 4 + 1] + 0.11 * fx[p * 4 + 2];
for (let y = 481; y <= 509; y++) for (let x = 392; x <= 420; x++) {
  const a = Math.min(1, Math.max(0, (lum(y * W + x) - 85) / 150));
  if (a <= 0) continue;
  for (const xx of [x, 1024 - x]) { const d = (y * W + xx) * 4; hl[d] = hl[d + 1] = hl[d + 2] = 255; hl[d + 3] = Math.round(a * 255); }
}
await save(hl, 'eyes_basic_hl.png');
console.log('ok');
