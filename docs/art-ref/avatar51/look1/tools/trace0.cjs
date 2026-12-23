// 기준 그림 → 옛 캔버스: 자르기 → s 배 키우기(lanczos) → θ 돌려 기울기 바로잡기 → 눈 가운데를 (511,516) 에
// node trace0.cjs <part> : head | body  →  ../trace/<part>_raw.png (1024×(p.H || 1536))
const sharp = require('sharp'), path = require('path');
const REF = path.resolve(__dirname, '../../../../plan/ref-51/4-style-intro.webp');
const PARTS = {
  // 전신 원본(큰 판 1024×2240): 같은 변환
  full: { crop: [236, 540, 370, 810], eyeL: [386.4, 723], eyeR: [456.8, 717], dst: [511, 516], dstGap: 190, H: 2240 },
  // 몸: 기울기 없음, 가운데 x 424(초커 하트·코르셋·두 발 가운데) → 511, 발바닥 y 1300 → 1480, 1.95 배 (최종 좌표)
  body: { crop: [236, 740, 380, 600], rot: 0, scale: 1.95, anchor: [424, 1300], dst: [511, 1480] },
  // 눈 (386.4,723) (456.8,717) → (416,516) (606,516)
  head: { crop: [236, 540, 370, 470], eyeL: [386.4, 723], eyeR: [456.8, 717], dst: [511, 516], dstGap: 190 },
};
async function place(p, out) {
  const [x0, y0, w, h] = p.crop; let s, th;
  if (p.scale) { s = p.scale; th = (p.rot || 0) * Math.PI / 180; } else { const dx = p.eyeR[0] - p.eyeL[0], dy = p.eyeR[1] - p.eyeL[1]; s = p.dstGap / Math.hypot(dx, dy); th = -Math.atan2(dy, dx); }
  const deg = th * 180 / Math.PI;
  const W1 = Math.round(w * s), H1 = Math.round(h * s);
  const big = await sharp(REF).extract({ left: x0, top: y0, width: w, height: h }).resize(W1, H1, { kernel: 'lanczos3' }).png().toBuffer();
  const rot = deg === 0 ? { data: big, info: { width: W1, height: H1 } } : await sharp(big).rotate(deg, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer({ resolveWithObject: true });
  const W2 = rot.info.width, H2 = rot.info.height;
  const m = p.anchor || [(p.eyeL[0] + p.eyeR[0]) / 2, (p.eyeL[1] + p.eyeR[1]) / 2];
  const q = [(m[0] - x0) * s - W1 / 2, (m[1] - y0) * s - H1 / 2], c = Math.cos(th), sn = Math.sin(th);
  const q2 = [c * q[0] - sn * q[1] + W2 / 2, sn * q[0] + c * q[1] + H2 / 2];
  const left = Math.round(p.dst[0] - q2[0]), top = Math.round(p.dst[1] - q2[1]);
  // 캔버스에 놓기 (넘치는 곳은 잘라냄)
  const L = Math.max(0, -left), T = Math.max(0, -top), Wd = Math.min(W2 - L, 1024 - Math.max(0, left)), Hd = Math.min(H2 - T, (p.H || 1536) - Math.max(0, top));
  const piece = await sharp(rot.data).extract({ left: L, top: T, width: Wd, height: Hd }).png().toBuffer();
  await sharp({ create: { width: 1024, height: (p.H || 1536), channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: piece, left: Math.max(0, left), top: Math.max(0, top) }]).png().toFile(out);
  console.log({ s: +s.toFixed(3), deg: +deg.toFixed(2), left, top });
}
module.exports = { PARTS, place };
if (require.main === module) { const k = process.argv[2] || 'head'; place(PARTS[k], path.resolve(__dirname, `../trace/${k}_raw.png`)); }
