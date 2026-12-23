// 🖼 첫 로딩 그림 (제작자 12/23, docs/plan/ref-51/4-style-intro.webp 1024×1536) → 세로·가로 판
//   세로: 폭은 그대로(양 끝 두 명이 안 잘리게) 위 = 밤하늘, 아래 = 바닥을 이어 붙임 · 가로: 가운데 그림 + 양옆은 그림의 색만 번지게
// 실행: cd server && node tools/bake-title-gyaru.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const sharp = createRequire(import.meta.url)('sharp');
const R = fileURLToPath(new URL('../../', import.meta.url));
const SRC = R + 'docs/plan/ref-51/4-style-intro.webp', W = 1024, H = 1536;
const grad = (w, h, stops, horiz) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><linearGradient id="g" x1="0" y1="0" x2="${horiz ? 1 : 0}" y2="${horiz ? 0 : 1}">${stops.map(([o, a]) => `<stop offset="${o}" stop-color="#fff" stop-opacity="${a}"/>`).join('')}</linearGradient><rect width="${w}" height="${h}" fill="url(#g)"/></svg>`);
const avg = async (top) => { const { data } = await sharp(SRC).extract({ left: 0, top, width: W, height: 8 }).resize(1, 1).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return { r: data[0], g: data[1], b: data[2] }; };
{
  const up = 330, dn = 460, TH = H + up + dn;
  const sky = await avg(0), floor = await avg(H - 8);
  // 바닥: 아래쪽 200px 을 뒤집어 늘리고 흐리게 → 끝은 바닥색으로
  const flip = await sharp(SRC).extract({ left: 0, top: H - 200, width: W, height: 200 }).flip().resize(W, dn, { fit: 'fill' }).blur(6).composite([{ input: grad(W, dn, [[0, 1], [1, 0.15]]), blend: 'dest-in' }]).png().toBuffer();
  const pic = await sharp(SRC).ensureAlpha().composite([{ input: grad(W, H, [[0, 0], [0.05, 1], [1, 1]]), blend: 'dest-in' }]).png().toBuffer();
  const base = await sharp({ create: { width: W, height: TH, channels: 3, background: sky } }).composite([
    { input: { create: { width: W, height: dn + 100, channels: 3, background: floor } }, left: 0, top: up + H - 100 },
    { input: flip, left: 0, top: up + H }, { input: pic, left: 0, top: up }]).png().toBuffer();
  await sharp(base).webp({ quality: 84 }).toFile(R + 'public/title/title-gyaru-tall.webp');
}
{
  const TW = 1920, TH = 1080, w = 720, h = 1080, top = 0;
  const tiny = await sharp(await sharp(SRC).resize(w, h).extract({ left: 0, top, width: w, height: TH }).png().toBuffer()).resize(5, 9, { fit: 'fill' }).png().toBuffer(); // 얼굴이 비치지 않게 색만
  const back = await sharp(tiny).resize(TW, TH, { fit: 'fill', kernel: 'cubic' }).blur(60).modulate({ brightness: 0.62 }).png().toBuffer();
  const mid = await sharp(await sharp(SRC).resize(w, h).extract({ left: 0, top, width: w, height: TH }).ensureAlpha().png().toBuffer()).composite([{ input: grad(w, TH, [[0, 0], [0.09, 1], [0.91, 1], [1, 0]], true), blend: 'dest-in' }]).png().toBuffer();
  await sharp(back).composite([{ input: mid, left: Math.round((TW - w) / 2), top: 0 }]).webp({ quality: 84 }).toFile(R + 'public/title/title-gyaru-wide.webp');
}
