// 👁️ 눈 모양 그림을 눈마다 가운데 기준으로 줄이기 (제작자 12/13 "큰 눈이 너무 커요, 실제 눈 기준으로")
// 실행 (저장소 맨 위에서): NODE_PATH=server/node_modules node server/tools/eye-scale.mjs --src <원본 폴더> --id big --sx 0.86 --sy 0.78
//  원본 = face-part.mjs 가 만든 face-eyes-<id>_{mask,skin,fixed,clip}.png (줄인 걸 다시 줄이지 않게 원본 폴더를 따로 줌 — 원본은 git 의 이전 판)
//  눈 가운데 = public/doll/face-parts.json 의 eyes-<id> (cx, cy). 왼쪽 반(x<512)·오른쪽 반을 따로 줄여 붙임 → face-parts.json 의 w·h 도 고침
//  가로 sx · 세로 sy 를 다르게 주면 아몬드형(가로로 길고 세로는 덜 부풀린) 쪽으로
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const a = Object.fromEntries(process.argv.slice(2).reduce((acc, v, i, arr) => (v.startsWith('--') ? [...acc, [v.slice(2), arr[i + 1]]] : acc), []));
const SRC = a.src, ID = a.id || 'big', SX = Number(a.sx || 0.86), SY = Number(a.sy || 0.78), OUT = a.out || 'public/doll';
const W = 1024, H = 1536;
const geoFile = path.join(OUT, 'face-parts.json');
const geo = JSON.parse(fs.readFileSync(geoFile, 'utf8'));
const key = 'eyes-' + ID;
// 원본 자리(처음 한 번 저장) — 다시 돌려도 같은 결과
geo._orig ||= {};
geo._orig[key] ||= geo[key];
const eyes = geo._orig[key];
for (const layer of ['mask', 'skin', 'fixed', 'clip']) {
  const f = path.join(SRC, `face-eyes-${ID}_${layer}.png`);
  if (!fs.existsSync(f)) continue;
  const parts = [];
  for (const [i, e] of eyes.entries()) {
    const x0 = i ? 512 : 0; // 반쪽
    const half = await sharp(f).extract({ left: x0, top: 0, width: 512, height: H }).toBuffer();
    const nw = Math.round(512 * SX), nh = Math.round(H * SY);
    const small = await sharp(half).resize(nw, nh, { kernel: 'lanczos3', fit: 'fill' }).toBuffer();
    // 눈 가운데(cx, cy)가 그대로 있게: 반쪽 안 좌표 (cx - x0) → 줄인 뒤 (cx - x0)·SX
    const left = Math.round(x0 + (e.cx - x0) - (e.cx - x0) * SX), top = Math.round(e.cy - e.cy * SY);
    // 반쪽 밖으로 넘치지 않게 잘라 붙임
    const L = Math.max(left, x0), T = Math.max(top, 0);
    const cut = await sharp(small).extract({ left: L - left, top: T - top, width: Math.min(nw - (L - left), x0 + 512 - L), height: Math.min(nh - (T - top), H - T) }).toBuffer();
    parts.push({ input: cut, left: L, top: T });
  }
  await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(parts).png().toFile(path.join(OUT, `face-eyes-${ID}_${layer}.png`));
}
geo[key] = eyes.map((e) => ({ ...e, w: Math.round(e.w * SX), h: Math.round(e.h * SY) }));
fs.writeFileSync(geoFile, JSON.stringify(geo, null, 2));
console.log(key, geo[key]);
