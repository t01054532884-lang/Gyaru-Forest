// 🏕️ 힐링캠프 추가 소품 12장 (14번 GPT, 12/13) → public/camp/<id>.webp (투명 둘레 잘라 요청서 크기로)
// 실행 (저장소 맨 위에서): NODE_PATH=server/node_modules node server/tools/camp-art.mjs <c-camp2 폴더>
//  모닥불 4프레임은 네 장을 합친 테두리 하나로 똑같이 잘라서 장작 자리가 프레임끼리 안 흔들리게 + 장작 자리 차이를 출력
import sharp from 'sharp';
import path from 'node:path';

const SRC = process.argv[2];
const OUT = 'public/camp';
const SIZE = { 'camp-log-seat': 384, 'camp-skewer': 128, 'camp-tent': 512, 'camp-tent-snow': 512, 'camp-dock': 768, 'camp-bobber': 64, 'camp-shop-sora': 512, 'camp-hammock': 640 };

async function bbox(f) {
  const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  let x0 = W, x1 = 0, y0 = H, y1 = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (data[(y * W + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return { x0, y0, x1, y1, W, H, data };
}
// 장작(갈색) 자리: 아래쪽 갈색 픽셀의 무게중심
function logCenter({ data, W, H }) {
  let n = 0, sx = 0, sy = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = (y * W + x) * 4, r = data[p], g = data[p + 1], b = data[p + 2];
    if (data[p + 3] > 200 && r > 90 && r < 200 && g > 40 && g < 130 && b < 90 && r - g > 40) { n++; sx += x; sy += y; }
  }
  return [+(sx / n).toFixed(1), +(sy / n).toFixed(1), n];
}

const fires = await Promise.all([1, 2, 3, 4].map((i) => bbox(path.join(SRC, `camp-fire-${i}.png`))));
const U = { x0: Math.min(...fires.map((b) => b.x0)), y0: Math.min(...fires.map((b) => b.y0)), x1: Math.max(...fires.map((b) => b.x1)), y1: Math.max(...fires.map((b) => b.y1)) };
const uw = U.x1 - U.x0 + 1, uh = U.y1 - U.y0 + 1, fk = 256 / Math.max(uw, uh);
console.log('fire union', U, 'logs:', fires.map(logCenter));
for (let i = 1; i <= 4; i++) {
  await sharp(path.join(SRC, `camp-fire-${i}.png`)).extract({ left: U.x0, top: U.y0, width: uw, height: uh })
    .resize(Math.round(uw * fk), Math.round(uh * fk), { kernel: 'lanczos3' }).webp({ quality: 88, alphaQuality: 90 }).toFile(path.join(OUT, `camp-fire-${i}.webp`));
}
console.log('camp-fire', Math.round(uw * fk), Math.round(uh * fk));
for (const [id, max] of Object.entries(SIZE)) {
  const t = await sharp(path.join(SRC, `${id}.png`)).ensureAlpha().trim({ threshold: 1 }).toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = t.info, k = Math.min(1, max / Math.max(w, h));
  await sharp(t.data).resize(Math.round(w * k), Math.round(h * k), { kernel: 'lanczos3' }).webp({ quality: 88, alphaQuality: 90 }).toFile(path.join(OUT, `${id}.webp`));
  console.log(id, Math.round(w * k), Math.round(h * k));
}
