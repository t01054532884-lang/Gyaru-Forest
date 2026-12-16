// 👗 옷이 얼굴을 가리지 않게 (12/16 제작자 피드백 1): 앞 모습 상의·원피스·목 소품 그림에서 얼굴(턱선 위) 자리를 지움
//   NODE_PATH=server/node_modules node server/tools/face-clip.mjs
// 얼굴 자리 = 앞 몸 그림(body_mask·body_fixed)이 있는 곳 중 목 시작(CHIN_Y) 위 — 턱선은 몸 그림에 있으니 옷을 지우면 칼라가 턱 뒤로 들어간 모양이 됨
// 지우는 그림: <kind>-<id>_{mask,fixed,skin,waist,mask2}.png (뒷모습 _back_ 은 그대로, 몸 지우개 _erase 는 그대로 — 지우면 기본 티 목선이 드러남)
// 잘린 칼라 윗변엔 선(3px, 짙은 밤색)을 그려 턱 뒤로 들어간 모양으로 (fixed 에 추가)
import sharp from 'sharp';
import fs from 'node:fs';
const OUT = 'public/doll', W = 1024, H = 1536, CHIN_Y = 658;
const raw = async (f) => (await sharp(f).ensureAlpha().raw().toBuffer());
const bm = await raw(`${OUT}/body_mask.png`), bf = await raw(`${OUT}/body_fixed.png`);
const face = new Uint8Array(W * H);
for (let p = 0; p < CHIN_Y * W; p++) if (bm[p * 4 + 3] > 0 || bf[p * 4 + 3] > 0) face[p] = 1;
const files = fs.readdirSync(OUT).filter((f) => /^(top-|dress-|neck-(check_scarf|fur_muffler|fur_scarf))[a-z_]*_(mask|fixed|skin|waist|mask2)\.png$/.test(f) && !f.includes('_back_'));
let n = 0;
for (const f of files) {
  const d = await raw(`${OUT}/${f}`); let hit = 0;
  for (let p = 0; p < CHIN_Y * W; p++) if (face[p] && d[p * 4 + 3]) { d[p * 4 + 3] = 0; hit++; }
  if (!hit) continue;
  await sharp(d, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(`${OUT}/${f}.tmp`);
  fs.renameSync(`${OUT}/${f}.tmp`, `${OUT}/${f}`); n++; console.log(f, hit);
}
// 선: 잘린 옷(이 그림 묶음의 mask∪fixed) 중 얼굴 자리에서 3px 안 → fixed 에 선 색
const LINE = [56, 24, 24];
const ids = new Set(files.map((f) => f.replace(/_(mask|fixed|skin|waist|mask2)\.png$/, '')));
for (const id of ids) {
  const fx = `${OUT}/${id}_fixed.png`; if (!fs.existsSync(fx)) continue;
  const cloth = new Uint8Array(W * H);
  for (const k of ['mask', 'fixed', 'mask2']) { const fn = `${OUT}/${id}_${k}.png`; if (!fs.existsSync(fn)) continue; const d = await raw(fn); for (let p = 0; p < W * H; p++) if (d[p * 4 + 3] > 128) cloth[p] = 1; }
  const fd = await raw(fx); let c = 0;
  for (let y = CHIN_Y - 120; y < CHIN_Y + 4; y++) for (let x = 3; x < W - 3; x++) { const p = y * W + x; if (!cloth[p] || face[p]) continue;
    let near = false; for (let dy = -3; dy <= 3 && !near; dy++) for (let dx = -3; dx <= 3; dx++) { const q = p + dy * W + dx; if (dx * dx + dy * dy <= 10 && face[q] && q < CHIN_Y * W) { near = true; break; } }
    if (near && !(fd[p * 4 + 3] > 200 && Math.max(fd[p * 4], fd[p * 4 + 1], fd[p * 4 + 2]) < 90)) { fd.set([...LINE, 255], p * 4); c++; } }
  if (!c) continue;
  await sharp(fd, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(fx + '.tmp'); fs.renameSync(fx + '.tmp', fx); console.log('line', id, c);
}
console.log('clipped', n);
