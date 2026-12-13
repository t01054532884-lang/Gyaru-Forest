// ✋ 손에 쥔 소품(핫팩 등) 손가락 → 피부색 따라가게 + 몸 손가락 지우기 (12/13 관리자팀 요청, winter-wear.mjs 다음에)
//   NODE_PATH=server/node_modules node server/tools/hand-skin.mjs --name hand-hotpack
// 1) <name>_fixed 의 살구색 손가락 → <name>_skin (밝기만, 게임이 몸 피부색을 곱함) — 피부색을 바꿔도 맞음
// 2) <name>_erase: 소품 아래로 삐져나온 몸 손가락 (열마다 소품 맨 아래보다 아래, 손 자리 상자 안) — paperdoll 이 몸 그릴 때 지움
// 3) 지운 자리에서 손목 아래 윤곽선이 끊기니 소품 가장자리까지 짧은 선으로 이어 줌 (fixed)
import sharp from 'sharp';
import fs from 'node:fs';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1]]] : a), []));
const NAME = args.name || 'hand-hotpack', DIR = 'public/doll';
const W = 1024, H = 1536, N = W * H;
// 손 자리 (hotpack 그림 기준: 소품 x 148~295 · 몸 손가락 y 940~1010) — 다른 소품이면 값 바꿔서
const BOX = { x0: 140, x1: 309, y1: 1050 }, RIGHT_BOT = 945;
const LINK = [[311, 937], [293, 941]]; // 손목 아래 윤곽선 끝 → 소품 오른쪽 아래 가장자리

const raw = async (f) => sharp(f).toColourspace('srgb').ensureAlpha().raw().toBuffer();
const fixed = await raw(`${DIR}/${NAME}_fixed.png`), mask = await raw(`${DIR}/${NAME}_mask.png`);
const skin = Buffer.alloc(N * 4), erase = Buffer.alloc(N * 4);
const isFinger = (r, g, b) => g > b + 15 && r - b > 60 && r > 120;
const vals = [];
for (let p = 0; p < N; p++) { const j = p * 4; if (fixed[j + 3] > 128 && isFinger(fixed[j], fixed[j + 1], fixed[j + 2])) vals.push(fixed[j] * 0.3 + fixed[j + 1] * 0.59 + fixed[j + 2] * 0.11); }
vals.sort((a, b) => a - b);
const ref = vals[Math.floor(vals.length * 0.9)] || 200;
let nSkin = 0;
for (let p = 0; p < N; p++) {
  const j = p * 4;
  if (fixed[j + 3] < 8 || !isFinger(fixed[j], fixed[j + 1], fixed[j + 2])) continue;
  const v = Math.round(255 * Math.min(1, (fixed[j] * 0.3 + fixed[j + 1] * 0.59 + fixed[j + 2] * 0.11) / ref));
  skin[j] = skin[j + 1] = skin[j + 2] = v;
  skin[j + 3] = fixed[j + 3];
  fixed[j + 3] = 0;
  nSkin++;
}
// 소품 맨 아래 (열마다)
const bottom = new Int32Array(W).fill(-1);
for (let x = BOX.x0; x <= BOX.x1; x++) for (let y = BOX.y1; y > 700; y--) { const j = (y * W + x) * 4; if (fixed[j + 3] > 128 || skin[j + 3] > 128 || mask[j + 3] > 128) { bottom[x] = y; break; } }
let nErase = 0;
for (let x = BOX.x0; x <= BOX.x1; x++) {
  const b = bottom[x] >= 0 ? Math.max(bottom[x], x > 290 ? RIGHT_BOT : 0) : RIGHT_BOT;
  for (let y = b + 2; y <= BOX.y1; y++) { const j = (y * W + x) * 4; erase[j + 3] = 255; nErase++; }
}
// 이어 주는 선 (몸 윤곽선 색)
const LC = [74, 42, 46];
const [[ax, ay], [bx, by]] = LINK;
for (let k = 0; k <= 40; k++) {
  const x = ax + ((bx - ax) * k) / 40, y = ay + ((by - ay) * k) / 40;
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    const d = Math.hypot(dx, dy);
    if (d > 3) continue;
    const j = (Math.round(y + dy) * W + Math.round(x + dx)) * 4, a = Math.round(255 * Math.min(1, 3.2 - d));
    if (a > fixed[j + 3]) { fixed[j] = LC[0]; fixed[j + 1] = LC[1]; fixed[j + 2] = LC[2]; fixed[j + 3] = a; }
  }
}
const out = (buf, f) => sharp(buf, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(`${DIR}/${NAME}_${f}.png`);
await Promise.all([out(fixed, 'fixed'), out(skin, 'skin'), out(erase, 'erase')]);
const meta = JSON.parse(fs.readFileSync(`${DIR}/${NAME}.json`, 'utf8'));
meta.handSkin = { skin: nSkin, erase: nErase, note: 'server/tools/hand-skin.mjs' };
fs.writeFileSync(`${DIR}/${NAME}.json`, JSON.stringify(meta, null, 1) + '\n');
console.log(NAME, { skin: nSkin, erase: nErase, ref: Math.round(ref) });
