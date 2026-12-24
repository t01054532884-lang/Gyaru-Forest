// B 머리 소품 맞춤(12/24) — fitC.cjs 가 같이 돌려 wear/B/doll 에 저장. prop(원본, 칸, 틀 가운데 x · y, 배율 k): 가로 · 세로 같은 배율, 칸 가운데 → (cx, cy)
//   기준 머리(01-a): 얼굴 366~658 · 눈 y 350 · 눈썹 ~300 · 귀 340~375 / 650~685(귓불 ~400) · 기본(번) 정수리 ~70, 단발 정수리 ~10
//   머리띠 · 귀마개는 끝이 귀 위 옆머리 속(y ~330), 리본 · 핀은 오른쪽 위 / 왼쪽 옆머리, 티아라 · 꽃왕관은 앞머리 위, 귀걸이는 귓불 아래
const path = require('path'); const OUTB = path.join(__dirname, 'doll');
const aff = (sc, tc, k, sy0, ty0, w, h) => { const P = []; for (const [u, v] of [[-1, 0], [1, 0], [-1, 1], [1, 1], [0, 0.5]]) P.push([tc + u * w * k / 2, ty0 + v * h * k, sc + u * w / 2, sy0 + v * h]); return P; };
const part = ([x0, y0, x1, y1], cx, cy, k) => ({ clip: [x0 - 6, y0 - 6, x1 + 6, y1 + 6], pairs: aff((x0 + x1) / 2, cx, k, y0, cy - (y1 - y0) * k / 2, x1 - x0, y1 - y0) });
// 은 · 진주 · 흰 큐빅은 색 고정 층(<id>_metal_orig.png, splitMetal 칸 = 그림 전체 · 가장자리까지)
const SUBALL = { name: 'metal', zone: [[0, 0, 1023, 1535]], edge: 'all' };
const prop = (src, box, cx, cy, k, o = {}) => ({ src, parts: [part(box, cx, cy, k)], outDir: OUTB, smooth: true, sub: SUBALL, ...o });
const muff = (cl, cr, cm, l0, l1, r0, r1, bl, br) => [[358, 370, cl, 1430], [358 - (cl - l0) * 0.3, 370, l0, 1430], [358 + (l1 - cl) * 0.3, 370, l1, 1430], [358, 331, cl, 1300], [358, 409, cl, 1560], [666, 370, cr, 1430], [666 - (cr - r0) * 0.3, 370, r0, 1430], [666 + (r1 - cr) * 0.3, 370, r1, 1430], [666, 331, cr, 1300], [666, 409, cr, 1560], [512, 104, cm, 900], [333, 280, bl, 1200], [691, 280, br, 1200]] /* 12/24 두피 97: 띠 꼭대기 104, 옆은 새 윤곽 안쪽 */;
const hat = (src, [x0, y0, x1, y1], kx, rows, scx = (x0 + x1) / 2) => { const P = []; for (const [sy, ty] of rows) for (const u of [0, 0.25, 0.5, 0.75, 1]) { const sx = x0 + (x1 - x0) * u; P.push([512 + (sx - scx) * kx, ty, sx, sy]); } return { src, parts: [{ clip: [x0 - 6, y0 - 6, x1 + 6, y1 + 6], pairs: P }], outDir: OUTB, smooth: true, sub: SUBALL }; };
const P = {
  // 리본 4(B7): 오른쪽 위 머리
  big_ribbon: prop('B7-ribbons4.png', [308, 40, 1056, 816], 652, 150, 0.31),
  leopard_ribbon: prop('B7-ribbons4.png', [1440, 52, 2184, 812], 652, 150, 0.27),
  ribbon: prop('B7-ribbons4.png', [316, 872, 1048, 1628], 652, 155, 0.25),
  ribbon_brown: prop('B7-brown.png', [1432, 868, 2192, 1628], 652, 155, 0.25),
  // 핀 4(B8): 옆머리 · 앞머리 가장자리
  hair_clips: prop('B8-pins4-filled.png', [280, 104, 1124, 756], 404, 214, 0.22),
  snow_pin: prop('B8-pins4-filled.png', [1360, 136, 2236, 700], 624, 212, 0.24),
  star_clip: prop('B8-pins4.png', [344, 904, 1052, 1584], 628, 205, 0.18),
  heart: prop('B8-pins4.png', [1348, 944, 2208, 1512], 402, 222, 0.18),
  // 선글라스 2(B9 위, 머리 위): 테 + 렌즈 층(_lens, 반투명 · 다리 지움 · 색 고정, glasses.cjs)
  sunglasses: prop('B9-glasses-frame.png', [112, 296, 1140, 700], 512, 166, /* 12/24 검수: 38px 내려 앞머리 위에 얹힘 */ 0.29, { layer: { src: 'B9-glasses-lens.png', name: 'lens' } }),
  sunglasses_pink: prop('B9-glasses-frame.png', [1356, 300, 2388, 696], 512, 166, 0.29, { layer: { src: 'B9-glasses-lens.png', name: 'lens' } }),
  // 티아라 3 · 꽃왕관: 앞머리 위
  tiara: prop('B9-glasses-tiaras-filled.png', [184, 944, 1068, 1392], 512, 118, 0.26),
  tiara_heart: prop('B9-glasses-tiaras-filled.png', [1416, 984, 2328, 1392], 512, 120, 0.26),
  ruby_tiara: prop('B6-santahat-rubytiara-flower-filled.png', [244, 1084, 1012, 1508], 512, 120, 0.29),
  flower: prop('B6-santahat-rubytiara-flower.png', [1356, 1148, 2228, 1512], 512, 112, 0.38),
  // 머리띠 4 · 귀마개(앞 · 뒤): 띠 끝 = 귀 위 옆머리 속
  headband_pearl: prop('B4-catears-pearl.png', [276, 932, 1076, 1588], 512, 171, 0.5), back_headband_pearl: prop('B4-catears-pearl.png', [1424, 932, 2224, 1588], 512, 171, 0.5),
  cat_ears: prop('B4-catears-pearl.png', [248, 88, 1100, 836], 512, 166, 0.44), back_cat_ears: prop('B4-catears-pearl.png', [1400, 88, 2248, 836], 512, 166, 0.44),
  xmas_star_band: prop('B5-starband-rudolph.png', [256, 44, 1048, 776], 512, 169, 0.44), back_xmas_star_band: prop('B5-starband-rudolph.png', [1448, 44, 2244, 776], 512, 169, 0.44),
  rudolph_band: prop('B5-starband-rudolph.png', [236, 852, 1068, 1628], 512, 167, 0.42), back_rudolph_band: prop('B5-starband-rudolph.png', [1432, 852, 2264, 1628], 512, 167, 0.42),
  // 귀마개: 털 방울은 귀 위(가운데 358 · 666, y 370, 0.3배), 띠는 정수리 쪽으로 늘여 잇기(TPS 점) — 한 배율이면 방울이 얼굴 · 눈꼬리를 덮음
  fur_earmuff: { src: 'B3-bandana-earmuff.png', parts: [{ clip: [226, 890, 1158, 1598], pairs: muff(355, 1026, 692, 233, 478, 903, 1148, 363, 1017) }], outDir: OUTB, smooth: true, sub: SUBALL },
  back_fur_earmuff: { src: 'B3-bandana-earmuff.png', parts: [{ clip: [1338, 890, 2274, 1598], pairs: muff(1466, 2144, 1806, 1344, 1588, 2022, 2266, 1477, 2131) }], outDir: OUTB, smooth: true, sub: SUBALL },
  // 모자 4(B1 · B3 · B6, 12/24): 틀 y −45 ~ 눈썹 위에 넣으려고 가로 kx · 세로는 줄마다(rows: [원본 y, 틀 y]) — 비니는 방울 작게 · 몸통 조금 납작, 산타 · 트래퍼는 거의 원래 비율
  knit_beanie: hat('B1-beanie-trapper.png', [305, 37, 981, 773], 0.6, [[37, -43], [230, 25], [560, 195], [773, 292]]), back_knit_beanie: hat('B1-beanie-trapper.png', [1516, 37, 2188, 803], 0.6, [[37, -43], [230, 25], [560, 195], [803, 307]]),
  leopard_trapper: hat('B1-beanie-trapper.png', [287, 862, 999, 1629], 0.6, [[862, -43], [1370, 285], [1629, 452]]), back_leopard_trapper: hat('B1-beanie-trapper.png', [1497, 863, 2208, 1627], 0.6, [[863, -43], [1370, 285], [1627, 452]]),
  santa_hat: hat('B6-santahat-rubytiara-flower.png', [189, 129, 1245, 859], 0.54, [[129, -43], [859, 335]], 585), back_santa_hat: hat('B6-santahat-rubytiara-flower.png', [1367, 145, 2321, 880], 0.54, [[145, -43], [880, 337]], 1770),
  bandana: hat('B3-bandana-earmuff.png', [258, 70, 1123, 596], 0.52, [[70, 45], [596, 318]]), back_bandana: hat('B3-bandana-earmuff.png', [1444, 73, 2166, 840], 0.57, [[73, 35], [840, 472]]),
  // 귀걸이 2(B15): 짝마다 귓불(362, 402) · (662, 402) 아래
  gem_earring: { src: 'B15-earrings4.png', parts: [part([1420, 1056, 1760, 1548], 362, 402 + 492 * 0.12 / 2, 0.12), part([1840, 1048, 2180, 1548], 662, 402 + 500 * 0.12 / 2, 0.12)], outDir: OUTB, smooth: true, sub: SUBALL },
  xmas_ornament_ear: { src: 'B15-earrings4.png', parts: [part([316, 1024, 636, 1560], 362, 402 + 536 * 0.12 / 2, 0.12), part([712, 1024, 1028, 1560], 662, 402 + 536 * 0.12 / 2, 0.12)], outDir: OUTB, smooth: true, sub: SUBALL },
};
// 12/24 머리 크기 맞춤판(두피 97): 머리띠 · 고양이 귀는 arc.cjs 가 새 윤곽에 휘어 붙인 점 짝(pairs-band.json)으로 덮어씀
const BJ = path.join(__dirname, 'pairs-band.json'); if (require('fs').existsSync(BJ)) for (const [id, a] of Object.entries(JSON.parse(require('fs').readFileSync(BJ, 'utf8')))) P[id] = { src: a.src, parts: [{ clip: a.clip, pairs: a.pairs }], outDir: OUTB, smooth: true, sub: SUBALL };
// 12/24 틀 1024×1686(oy −150): 모든 B 소품을 틀 y 를 +150 내려 맞추고(fitC 는 1536 그대로) pad.cjs 가 아래에 150 줄을 붙여 1686 으로 — 그림 줄 r = 틀 y (r − 150). 그림은 y −45(줄 105) 아래만
const OY = 150; for (const id of Object.keys(P)) { for (const pt of P[id].parts) pt.pairs = pt.pairs.map(([x, y, s, t]) => [x, y + OY, s, t]); P[id].tall = OY; }
module.exports = P;
