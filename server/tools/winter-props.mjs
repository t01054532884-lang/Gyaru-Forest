// ❄️ 13번 W 겨울 방 소품 20 · 벽지/바닥 3 · 겨울 방 틀 (12/13 GPT) → public/room2d/
// 실행 (저장소 맨 위에서): NODE_PATH=server/node_modules node server/tools/winter-props.mjs <w-winter 폴더> [--only id,id,...]
//  12/13 수정 7장: curtain_snow · wall_garland_lights · wall_snow_window · wall_wreath + floor-check_rug_red (--only 로 이것만)
//  소품: 투명 둘레 잘라 긴 변 LONG px (기존 room2d/props 와 같은 크기대 300~420) + props.json 줄 (anchor = 아래 가운데)
//  벽지·바닥: 1254 이음매 없는 타일 → 512 (public/room2d/tex/) · 방 틀: room-shell 과 같은 크기로
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const SRC = process.argv[2];
// [id, 이름, kind, cells, 긴 변]
const PROPS = [
  ['xmas_tree_big', '큰 크리스마스 트리', 'floor', [1, 1], 440],
  ['xmas_tree_small', '탁상 크리스마스 트리', 'top', [1, 1], 300],
  ['fireplace', '리본 벽난로', 'floor', [2, 1], 400],
  ['kotatsu', '체크 코타츠', 'floor', [2, 2], 380],
  ['cocoa_cart', '핫초코 카트', 'floor', [2, 1], 400],
  ['snowman', '털모자 눈사람', 'floor', [1, 1], 360],
  ['gift_pile', '선물 더미', 'small', [1, 1], 320],
  ['sleigh_chair', '루돌프 썰매 의자', 'floor', [2, 1], 400],
  ['snowglobe', '스노우볼', 'top', [1, 1], 260],
  ['candle_xmas', '크리스마스 캔들', 'top', [1, 1], 240],
  ['gingerbread_house', '진저브레드 하우스', 'top', [1, 1], 280],
  ['cocoa_mug', '핫초코 머그', 'top', [1, 1], 230],
  ['xmas_stocking', '크리스마스 양말', 'wall', [1, 1], 260],
  ['ornament_basket', '오너먼트 바구니', 'small', [1, 1], 290],
  ['mini_tree', '미니 트리 화분', 'top', [1, 1], 280],
  ['poinsettia', '포인세티아 화분', 'small', [1, 1], 300],
  ['lamp_star', '별 스탠드 조명', 'floor', [1, 1], 420],
  ['rug_fur_white', '흰 퍼 러그', 'rug', [3, 2], 460],
  ['wall_neon_merry', 'Merry Xmas 네온', 'wall', [2, 1], 380],
  ['wall_winter_frame', '겨울 풍경 액자', 'wall', [1, 1], 300],
  ['curtain_snow', '눈꽃 레이스 커튼', 'wall', [2, 2], 400],
  ['wall_garland_lights', '전구 가랜드', 'wall', [2, 1], 400],
  ['wall_snow_window', '눈 스프레이 창문', 'wall', [2, 2], 380],
  ['wall_wreath', '리본 리스', 'wall', [1, 1], 280],
];
const oi = process.argv.indexOf('--only');
const ONLY = oi > 0 ? new Set(process.argv[oi + 1].split(',')) : null;
// 투명 둘레 자르기: 둘레에 떨어진 점(그림 밖 티끌)은 빼고 — 줄·칸마다 진한 점이 3개 넘는 곳만 그림으로
async function trimArt(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, rows = new Uint32Array(H), cols = new Uint32Array(W);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (data[(y * W + x) * 4 + 3] > 40) { rows[y]++; cols[x]++; }
  const span = (a) => { let i = 0, j = a.length - 1; while (i < j && a[i] <= 3) i++; while (j > i && a[j] <= 3) j--; return [i, j]; };
  const [y0, y1] = span(rows), [x0, x1] = span(cols);
  const buf = await sharp(data, { raw: info }).extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 }).png().toBuffer();
  return { data: buf, info: { width: x1 - x0 + 1, height: y1 - y0 + 1 } };
}
const doc = JSON.parse(fs.readFileSync('public/room2d/props.json', 'utf8')), list = doc.items;
for (const [id, name, kind, cells, long] of PROPS) {
  if (ONLY && !ONLY.has(id)) continue;
  const t = ONLY ? await trimArt(path.join(SRC, 'props', `${id}.png`)) : await sharp(path.join(SRC, 'props', `${id}.png`)).ensureAlpha().trim({ threshold: 1 }).toBuffer({ resolveWithObject: true });
  const k = Math.min(1, long / Math.max(t.info.width, t.info.height));
  const w = Math.round(t.info.width * k), h = Math.round(t.info.height * k);
  await sharp(t.data).resize(w, h, { kernel: 'lanczos3' }).webp({ quality: 90, alphaQuality: 100, effort: 6 }).toFile(`public/room2d/props/${id}.webp`); // 12/14 앱 용량: 소품은 webp
  const row = { id, name, kind, cells, file: `props/${id}.webp`, w, h, anchor: [Math.round(w / 2), h - 4], src: `garu-app/docs/art-ref/w-winter/props/${id}.png` };
  const i = list.findIndex((p) => p.id === id);
  if (i >= 0) list[i] = row; else list.push(row);
  console.log(id, w, h);
}
fs.writeFileSync('public/room2d/props.json', JSON.stringify(doc, null, 1) + '\n');
fs.mkdirSync('public/room2d/tex', { recursive: true });
for (const id of ['wall-xmas', 'wall-snowflake', 'floor-snow', 'floor-check_rug_red']) {
  if (ONLY && !ONLY.has(id)) continue;
  await sharp(path.join(SRC, 'tex', `${id}.png`)).resize(512, 512, { kernel: 'lanczos3' }).webp({ quality: 88 }).toFile(`public/room2d/tex/${id}.webp`);
  console.log(id, 512);
}
if (ONLY) process.exit(0);
const shell = await sharp('public/room2d/room-shell-ribbon-pink.webp').metadata();
await sharp(path.join(SRC, 'tex', 'room-shell-white-xmas.png')).resize(shell.width, shell.height, { fit: 'fill', kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toFile('public/room2d/room-shell-white-xmas.png');
console.log('room-shell-white-xmas', shell.width, shell.height);
