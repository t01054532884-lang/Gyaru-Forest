// 🖤 46번 갸루 크리스마스 소품 6 + 뒷모습 2 (관리자팀 그림 a28f205) → public/room2d/props/*.webp + props.json (2팀 12/18)
// 실행 (저장소 맨 위에서): SHARP_DIR=<node_modules 가 있는 폴더> node server/tools/xmas-props-46.mjs
// winter-props.mjs 와 같은 방식: 투명 둘레 자르기 → 긴 변 LONG px → webp · anchor = 아래 가운데
import { createRequire } from 'node:module';
// sharp: server/node_modules (없으면 SHARP_DIR=<sharp 있는 node_modules 폴더의 부모> 로)
const sharp = createRequire(process.env.SHARP_DIR ? process.env.SHARP_DIR + '/x.js' : import.meta.url)('sharp');
import fs from 'node:fs';

const SRC = 'docs/art-ref/room/xmas';
// [id, 이름, kind, cells, 긴 변, 뒷모습]
const PROPS = [
  ['xmas_black_tree', '블랙 갸루 트리', 'floor', [1, 1], 440, true],
  ['xmas_gift_pile', '호피 선물 상자 더미', 'small', [1, 1], 320, true],
  ['xmas_neon_sign', "'MERRY GYARU' 네온", 'wall', [2, 1], 380, false],
  ['xmas_silver_wreath', '실버 리스', 'wall', [1, 1], 280, false],
  ['xmas_disco_ornament', '미러볼 오너먼트', 'top', [1, 1], 250, false],
  ['xmas_santa_boot', '산타 부츠 화분', 'top', [1, 1], 280, false],
];
const out = async (file, long, to) => {
  const t = await sharp(file).ensureAlpha().trim({ threshold: 1 }).toBuffer({ resolveWithObject: true });
  const k = Math.min(1, long / Math.max(t.info.width, t.info.height));
  const w = Math.round(t.info.width * k), h = Math.round(t.info.height * k);
  await sharp(t.data).resize(w, h, { kernel: 'lanczos3' }).webp({ quality: 90, alphaQuality: 100, effort: 6 }).toFile(to);
  return { w, h };
};
const doc = JSON.parse(fs.readFileSync('public/room2d/props.json', 'utf8')), list = doc.items;
for (const [id, name, kind, cells, long, back] of PROPS) {
  const { w, h } = await out(`${SRC}/${id}.png`, long, `public/room2d/props/${id}.webp`);
  const row = { id, name, kind, cells, file: `props/${id}.webp`, w, h, anchor: [Math.round(w / 2), h - 4], src: `${SRC}/${id}.png` };
  if (back) {
    await out(`${SRC}/${id}_back.png`, long, `public/room2d/props/${id}_back.webp`);
    row.back = `props/${id}_back.webp`;
  }
  const i = list.findIndex((p) => p.id === id);
  if (i >= 0) list[i] = row; else list.push(row);
  console.log(id, w, h, back ? '+back' : '');
}
fs.writeFileSync('public/room2d/props.json', JSON.stringify(doc, null, 1) + '\n');
