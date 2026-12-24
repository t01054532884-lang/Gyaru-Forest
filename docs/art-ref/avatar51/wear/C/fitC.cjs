// 옷 C1~C8 (gpt/hf/C*.webp: 위 = 첫 옷, 아래 = 두 번째 옷, 왼쪽 앞 · 오른쪽 뒤) → 01-a 몸 틀(1024×1536) 층, 앞 + 뒤
//   점 짝 [틀x, 틀y, 원본x, 원본y] 로 TPS(../A/warp.cjs). 왼쪽 반만 적고 오른쪽은 좌우 대칭으로 만듦(틀 가운데 512, 원본 가운데는 옷마다)
//   뒤: 뒷몸 = 앞 몸 좌우 뒤집기 → 틀 x 뒤집고(1024 − x), 원본 x 는 뒤 그림 안 같은 쪽(cb + cf − x) — wear/A 와 같음
//   바깥 선: 윤곽은 원래 그림 그대로, 선 안쪽을 천 색으로 메워 6px (../../face/v2/hairfit.cjs thinInner 와 같은 방법 — line.cjs)
//   층 나누기: 3팀 규칙(splitTone) → <id>_orig · _mask · _gloss · _fixed, 금속 · 보석 등 색 고정은 <id>_<부분>_orig 따로
//   node fitC.cjs [이름,...]
const path = require('path'), fs = require('fs'), sharp = require('sharp'); const { warp, W, H } = require('../A/warp.cjs'); const L = require('./line.cjs');
const HF = path.join(__dirname, '../../gpt/hf'), OUT = path.join(__dirname, 'doll'), N = W * H;
const mir = (pts, cs) => { const o = []; for (const p of pts) { o.push(p); if (p[0] !== 512) o.push([1024 - p[0], p[1], 2 * cs - p[2], p[3]]); } return o; };
const back = (pairs, cf, cb) => pairs.map(([x, y, s, t]) => [1024 - x, y, cb + cf - s, t]);
const boxOf = (pairs, m = 46) => { const xs = pairs.map((p) => p[0]), ys = pairs.map((p) => p[1]); return [Math.max(0, Math.floor(Math.min(...xs) - m)), Math.max(0, Math.floor(Math.min(...ys) - m)), Math.min(W - 1, Math.ceil(Math.max(...xs) + m)), Math.min(H - 1, Math.ceil(Math.max(...ys) + m))]; }; // 정수 칸(소수면 warp 가 못 씀)
// C1 라인 저지(크롭, 긴 소매, 목 세운 깃) — 원본 앞 가운데 511.5, 뒤 1536
const JERSEY = mir([[484, 452, 432, 55], [512, 456, 511.5, 62], [476, 482, 420, 140], [432, 494, 335, 175], [403, 507, 270, 205],
  [378, 575, 190, 330], [350, 645, 120, 470], [322, 712, 70, 590], [308, 742, 50, 630], [296, 772, 40, 668], [342, 784, 160, 690], [348, 752, 165, 650],
  [372, 705, 230, 560], [405, 640, 300, 440], [436, 585, 352, 335], [446, 650, 382, 450], [442, 692, 372, 512], [512, 694, 511.5, 515], [512, 570, 511.5, 300]], 511.5);
// C1 하트 티 — 기본 티(wear/A TEE)의 틀 점에 하트 티 원본 자리를 맞춤. 원본 앞 가운데 512, 뒤 1535.5
const HTEE = mir([[477, 471, 430, 825], [512, 490, 512, 895], [445, 478, 330, 850], [372, 562, 208, 1048], [402, 584, 292, 1100], [429, 604, 330, 1085],
  [438, 620, 340, 1112], [441, 634, 355, 1180], [437, 659, 350, 1215], [404, 711, 345, 1290], [455, 729, 420, 1305], [512, 734, 512, 1312], [512, 600, 512, 1080], [512, 680, 512, 1230]], 512);
// C2 퍼 재킷(퍼 카라 숏재킷, 긴 소매 · 퍼 소매 끝) — 원본 앞 가운데 624, 뒤 1872. 깃 V 안 안감(뒤판 안쪽)은 투명(안에 입은 옷 · 몸이 보이게)
const FURJ = mir([[486, 462, 560, 95], [468, 470, 470, 100], [425, 492, 385, 200], [398, 512, 327, 280], [372, 590, 288, 385], [350, 650, 240, 495], [330, 705, 200, 575],
  [312, 735, 132, 620], [296, 790, 115, 755], [348, 805, 290, 805], [362, 748, 341, 650], [392, 690, 375, 580], [415, 630, 414, 500], [436, 588, 418, 475],
  [444, 640, 442, 580], [442, 738, 405, 800], [512, 752, 624, 832], [512, 612, 624, 505], [512, 690, 624, 690]], 624);
// C2 퍼 볼레로(짧은 소매, 가슴 밑까지) — 원본 앞 가운데 624, 뒤 1872
const BOLERO = mir([[488, 462, 560, 1000], [466, 468, 455, 990], [425, 492, 353, 1060], [400, 512, 295, 1110], [378, 575, 234, 1240], [336, 650, 200, 1390],
  [412, 668, 330, 1440], [436, 610, 372, 1465], [440, 680, 380, 1565], [512, 686, 624, 1575], [512, 560, 624, 1200]], 624);
// C3 데님 미니(곧은 미니, 엉덩이를 덮게 넓힘) — 원본 앞 가운데 702, 뒤 1793
// 12/24: 티와 같이 입으면 허리 옆에 살이 나와 허리 위 바깥 점을 넓힘(421→411, 가운데 점 399,729 추가, 395,750→391)
const DENIM = mir([[424, 690, 427, 110], [512, 694, 702, 100], [411, 708, 416, 150], [399, 729, 390.5, 225], [391, 750, 365, 300], [376, 800, 325, 500], [378, 868, 328, 700], [392, 888, 386, 760],
  [512, 895, 702, 780], [512, 790, 702, 450]], 702);
// C3 레더 플리츠 — 기본 치마(wear/A SKIRT) 틀 점에 맞춤. 원본 앞 가운데 695, 뒤 1798
const LEATHER = mir([[424, 688, 432, 890], [512, 694, 695, 886], [397, 714, 403, 960], [512, 730, 695, 985], [322, 806, 193, 1300], [338, 850, 218, 1450], [388, 868, 368, 1520],
  [430, 876, 456, 1560], [512, 884, 695, 1584], [512, 800, 695, 1250]], 695);
// C4 슬립 원피스(끈) — 원본 앞 가운데 676, 뒤 1820
// 12/24: 옆구리(y 697~725)에 살이 비쳐 가운데 점(413,697) 추가 — 원래 선(440,640)~(395,750) 가운데 418 보다 5px 바깥
const SLIP = mir([[458, 488, 543, 40], [456, 548, 541, 160], [434, 580, 501, 260], [512, 572, 676, 240], [440, 640, 525, 400], [413, 697, 503.5, 480], [395, 750, 482, 560], [374, 805, 461, 660],
  [376, 860, 447, 760], [512, 868, 676, 800], [512, 690, 676, 500]], 676);
// C4 블랙 미니 원피스(반소매, 호피 테두리, 하트 체인 벨트 = 색 고정 층) — 원본 앞 가운데 675, 뒤 1821
const BLACKOP = mir([[477, 471, 566, 868], [512, 490, 675, 925], [445, 478, 455, 920], [372, 562, 386, 1060], [402, 584, 440, 1110], [429, 604, 500, 1112], [438, 620, 520, 1150],
  [440, 650, 537, 1250], [395, 750, 491, 1360], [374, 805, 468, 1450], [376, 850, 473, 1550], [382, 870, 481, 1600], [512, 878, 675, 1625], [512, 580, 675, 1050], [512, 700, 675, 1320]], 675);
// 다리 · 발 옷(C5 · C6): 짝마다 따로 늘이고 줄임(affine) — 원본 가운데 x sc, 위 sy0, 폭 w, 높이 h → 틀 가운데 tc, 위 ty0, 배율 kx · ky
//   다리 가운데: 왼 440 · 오른 584(legs 첫 값 bx 만큼 안쪽으로)(앞 · 뒤 같음, 뒤 원본 왼쪽 짝 → 틀 왼쪽). 신발 밑 1523(wear/A 신발과 같음)
const affine = (sc, tc, kx, ky, sy0, ty0, w, h) => { const P = []; for (const [u, v] of [[-1, 0], [1, 0], [-1, 1], [1, 1], [0, 0.5]]) P.push([tc + u * w * kx / 2, ty0 + v * h * ky, sc + u * w / 2, sy0 + v * h]); return P; };
const legs = (bx, y0, y1, ty0, ty1, kx, xs) => { const ky = (ty1 - ty0) / (y1 - y0); return xs.map(([x0, x1], i) => ({ clip: [x0 - 6, y0 - 6, x1 + 6, y1 + 6], pairs: affine((x0 + x1) / 2, i ? 584 - bx : 440 + bx, kx, ky, y0, ty0, x1 - x0, y1 - y0) })); };
// 긴 부츠: 발목 · 발등 줄은 몸 발(1390 줄 397~499)보다 넓게 — 원본 줄 가장자리 [원본y, 왼x, 오른x] → 틀 반폭 hw 로 점 짝 더함
const boot = (y0, y1, ty0, ty1, xs, tcs, rows) => { const ky = (ty1 - ty0) / (y1 - y0); return xs.map(([x0, x1], i) => { const P = affine((x0 + x1) / 2, tcs[i], 0.5, ky, y0, ty0, x1 - x0, y1 - y0);
  for (const [sy, hw, ...e] of rows) { const [l, r] = e[i]; const ty = ty0 + (sy - y0) * ky; P.push([tcs[i] - hw, ty, l, sy], [tcs[i] + hw, ty, r, sy]); } return { clip: [x0 - 6, y0 - 6, x1 + 6, y1 + 6], pairs: P }; }); };
// C7 집업 후디(모자는 목 뒤, 모자 안감은 투명 → 목이 보이게) — 원본 앞 가운데 624, 뒤 1872
const HOOD = mir([[512, 440, 624, 58], [452, 468, 423, 150], [430, 488, 400, 200], [403, 507, 335, 270], [378, 575, 273, 400], [350, 645, 199, 500], [316, 712, 104, 650],
  [302, 742, 75, 720], [292, 780, 75, 850], [346, 792, 175, 860], [354, 758, 250, 785], [382, 705, 325, 700], [417, 642, 364, 600], [432, 622, 390, 548], [446, 606, 418, 490], [449, 624, 440, 545],
  [446, 650, 444, 600], [442, 692, 455, 655], [512, 694, 624, 660], [512, 570, 624, 330]], 624);
// C7 립 니트(긴 소매 크롭, 앞 끈) — 원본 앞 가운데 624, 뒤 1871
const KNIT = mir([[477, 471, 470, 950], [512, 488, 624, 985], [432, 494, 341, 1000], [403, 512, 300, 1060], [378, 575, 247, 1200], [350, 645, 180, 1300], [316, 712, 122, 1400],
  [302, 742, 88, 1450], [296, 782, 80, 1575], [346, 792, 150, 1598], [354, 758, 210, 1525], [382, 705, 304, 1400], [417, 642, 361, 1300], [432, 622, 382, 1277], [442, 603, 407, 1236], [444, 622, 433, 1300],
  [446, 650, 440, 1380], [444, 692, 455, 1470], [512, 694, 624, 1480], [512, 570, 624, 1200]], 624);
// C8 코르셋 톱(끈) — 원본 앞 가운데 623, 뒤 1872
const CORSET = mir([[458, 488, 427, 60], [438, 575, 375, 330], [512, 592, 623, 400], [446, 655, 423, 600], [424, 715, 387, 700], [430, 742, 412, 800], [512, 752, 623, 860], [512, 660, 623, 600]], 623);
// C8 오프숄더(어깨 밑 띠 + 짧은 소매) — 원본 앞 가운데 624, 뒤 1872
const OFFSH = mir([[400, 510, 283, 1060], [512, 515, 624, 1065], [388, 560, 259, 1150], [370, 610, 262, 1300], [405, 625, 395, 1330], [438, 630, 408, 1350], [440, 670, 428, 1450],
  [430, 712, 410, 1555], [448, 728, 470, 1598], [512, 734, 624, 1605], [512, 620, 624, 1300], [512, 560, 624, 1170]], 624);
const PIECES = {
  jersey: { src: 'C1-jersey-hearttee.webp', clip: [20, 30, 1003, 730], pairs: JERSEY },
  back_jersey: { src: 'C1-jersey-hearttee.webp', clip: [1044, 30, 2028, 730], pairs: back(JERSEY, 511.5, 1536) },
  heart_tee: { src: 'C1-jersey-hearttee.webp', clip: [180, 800, 845, 1330], pairs: HTEE, erase: 'htee_dots', sub: { name: 'print', zone: [[462, 505, 562, 610]] } },
  back_heart_tee: { src: 'C1-jersey-hearttee.webp', clip: [1200, 800, 1870, 1330], pairs: back(HTEE, 512, 1535.5) },
  fur_collar_jacket: { src: 'C2-furjacket-bolero.webp', clip: [80, 40, 1168, 860], pairs: FURJ, hole: [[624, 200]] },
  back_fur_collar_jacket: { src: 'C2-furjacket-bolero.webp', clip: [1328, 40, 2416, 860], pairs: back(FURJ, 624, 1872) },
  fur_bolero: { src: 'C2-furjacket-bolero.webp', clip: [160, 930, 1088, 1600], pairs: BOLERO },
  denim_mini: { src: 'C3-denim-leather.webp', clip: [300, 60, 1104, 820], pairs: DENIM, under: 'none' },
  back_denim_mini: { src: 'C3-denim-leather.webp', clip: [1390, 60, 2195, 815], pairs: back(DENIM, 702, 1793), under: 'none' },
  leather_pleats: { src: 'C3-denim-leather.webp', clip: [140, 860, 1250, 1610], pairs: LEATHER },
  back_leather_pleats: { src: 'C3-denim-leather.webp', clip: [1244, 860, 2352, 1605], pairs: back(LEATHER, 695, 1798) },
  slip_dress: { strap: { x: [435, 490], y: [480, 562] }, src: 'C4-slip-blackmini.webp', clip: [430, 20, 925, 830], pairs: SLIP },
  back_slip_dress: { strap: { x: [435, 490], y: [480, 562] }, src: 'C4-slip-blackmini.webp', clip: [1570, 20, 2070, 830], pairs: back(SLIP, 676, 1820) },
  black_onepiece: { src: 'C4-slip-blackmini.webp', clip: [360, 845, 990, 1645], pairs: BLACKOP, sub: { name: 'chain', zone: [[380, 670, 644, 730]] } },
  back_black_onepiece: { src: 'C4-slip-blackmini.webp', clip: [1505, 845, 2135, 1645], pairs: back(BLACKOP, 675, 1821), sub: { name: 'chain', zone: [[380, 670, 644, 730]] } },
  long_boots: { src: 'C5-boots-sneakers.webp', parts: boot(17, 1032, 1020, 1523, [[381, 654], [705, 978]], [448, 576], [[500, 49, [413, 610], [749, 947]], [700, 60, [431, 610], [749, 928]], [800, 62, [412, 625], [735, 947]]]), hole: [[500, 60], [824, 60]] },
  back_long_boots: { src: 'C5-boots-sneakers.webp', parts: boot(18, 1031, 1020, 1523, [[1482, 1759], [1807, 2084]], [446, 574], [[600, 48, [1529, 1702], [1864, 2037]], [700, 60, [1529, 1708], [1858, 2037]], [800, 64, [1510, 1741], [1824, 2055]]]), hole: [[1603, 61], [1928, 61]] },
  chunky_sneakers: { src: 'C5-boots-sneakers.webp', parts: legs(0, 1071, 1636, 1272, 1523, 0.44, [[296, 669], [691, 1063]]) },
  back_chunky_sneakers: { src: 'C5-boots-sneakers.webp', parts: legs(0, 1090, 1627, 1284, 1523, 0.44, [[1401, 1775], [1790, 2165]]) },
  loose_socks: { src: 'C6-loosesocks-furwarmer.webp', parts: legs(0, 15, 805, 1005, 1500, 0.42, [[333, 661], [692, 1020]]), hole: [[480, 62], [839, 62]] },
  back_loose_socks: { src: 'C6-loosesocks-furwarmer.webp', parts: legs(0, 19, 818, 1005, 1500, 0.42, [[1436, 1766], [1803, 2133]]), hole: [[1584, 66], [1951, 66]] },
  fur_warmer: { src: 'C6-loosesocks-furwarmer.webp', parts: legs(0, 881, 1622, 1020, 1318, 0.36, [[271, 673], [689, 1091]]), sub: { name: 'charm', zone: [[380, 1020, 660, 1110]] } },
  back_fur_warmer: { src: 'C6-loosesocks-furwarmer.webp', parts: legs(0, 887, 1631, 1020, 1318, 0.36, [[1375, 1777], [1793, 2194]]) },
  zip_hoodie: { src: 'C7-hoodie-ribknit.webp', clip: [30, 40, 1218, 890], pairs: HOOD, poly: [[545, 128], [620, 124], [695, 128], [701, 140], [694, 160], [663, 200], [636, 240], [620, 256], [604, 240], [575, 200], [548, 160], [539, 140]], sub: { name: 'zip', zone: [[488, 470, 536, 700]] } },
  back_zip_hoodie: { src: 'C7-hoodie-ribknit.webp', clip: [1278, 80, 2466, 890], pairs: back(HOOD, 624, 1872) },
  knit_crop: { src: 'C7-hoodie-ribknit.webp', clip: [34, 890, 1214, 1620], pairs: KNIT, sub: { name: 'eyelet', zone: [[470, 480, 555, 570]] } },
  back_knit_crop: { src: 'C7-hoodie-ribknit.webp', clip: [1282, 890, 2460, 1620], pairs: back(KNIT, 624, 1871) },
  corset_top: { strap: { x: [415, 482], y: [480, 549], lace: 7 }, src: 'C8-corset-offshoulder.webp', clip: [340, 40, 906, 890], pairs: CORSET, sub: { name: 'hook', zone: [[496, 590, 528, 750]] } },
  back_corset_top: { strap: { x: [415, 482], y: [480, 549], lace: 7 }, src: 'C8-corset-offshoulder.webp', clip: [1588, 40, 2156, 930], pairs: back(CORSET, 623, 1872) },
  off_shoulder: { src: 'C8-corset-offshoulder.webp', clip: [222, 1000, 1026, 1625], pairs: OFFSH, sub: { name: 'buckle', zone: [[470, 520, 555, 590]] } },
  back_off_shoulder: { src: 'C8-corset-offshoulder.webp', clip: [1470, 1000, 2274, 1625], pairs: back(OFFSH, 624, 1872) },
  back_fur_bolero: { src: 'C2-furjacket-bolero.webp', clip: [1408, 930, 2336, 1625], pairs: back(BOLERO, 624, 1872) },
};
// 긴 소매 팔 맞추기(12/24 관리자 검수) — 소매 바깥(o) · 안쪽(i) 틀 점을 몸 팔 가장자리 3px 바깥으로, 소매 끝 모서리(c)는 그 선을 늘림. 앞 · 뒤 같은 spec(arm.cjs)
const ARM = {
  jersey: { m: 4, o: [[403, 507], [378, 575], [350, 645], [322, 712], [308, 742]], i: [[405, 640], [372, 705], [348, 752]], mid: true, c: [{ p: [296, 772], kind: 'o', extra: 4 }, { p: [342, 784], kind: 'i' }] },
  fur_collar_jacket: { o: [[398, 512], [372, 590], [350, 650], [330, 705], [312, 735]], i: [[436, 588], [415, 630], [392, 690], [362, 748]], mid: true, c: [{ p: [296, 790], kind: 'o', extra: 9 }, { p: [348, 805], kind: 'i' }] },
  zip_hoodie: { o: [[403, 507], [378, 575], [350, 645], [316, 712], [302, 742]], i: [[417, 642], [382, 705], [354, 758]], mid: true, c: [{ p: [292, 780], kind: 'o', extra: 4 }, { p: [346, 792], kind: 'i' }] },
  knit_crop: { o: [[403, 512], [378, 575], [350, 645], [316, 712], [302, 742]], i: [[417, 642], [382, 705], [354, 758]], mid: true, c: [{ p: [296, 782], kind: 'o', extra: 4 }, { p: [346, 792], kind: 'i' }] },
};
// C9~C16(12/24): 상의 · 치마 · 바지 · 원피스 점 짝 = auto.cjs → pairs-auto.json(왼쪽 반, 오른쪽은 mir), 뒤 = back(앞 짝, 앞 가운데, 뒤 가운데)
const AUTO = JSON.parse(fs.readFileSync(path.join(__dirname, 'pairs-auto.json'), 'utf8'));
for (const [id, a] of Object.entries(AUTO)) { const pr = mir(a.pairs, a.cf); PIECES[id] = { src: a.src, clip: a.clip, pairs: pr }; PIECES['back_' + id] = { src: a.src, clip: a.clip_back, pairs: back(pr, a.cf, a.cb) }; }
// C9~C16 색 고정 부분(금속 · 진주 · 큐빅 = 밝고 채도 낮은 점, line.cjs splitMetal) — 장식이 있는 칸만(흰 줄 · 천 윤기는 빼고)
const SUBS = { sailor_top: [[492, 558, 532, 600]], lace_blouse: [[500, 530, 520, 680]], cardigan_ribbon: [[500, 560, 524, 584], [500, 636, 524, 668]],
  cargo_mini: [[380, 712, 644, 750], [376, 795, 404, 824], [620, 795, 648, 824]], back_cargo_mini: [[376, 795, 404, 824], [620, 795, 648, 824], [404, 698, 424, 726], [600, 698, 620, 726]],
  low_jeans: [[482, 730, 542, 800], [315, 755, 415, 1375], [610, 755, 710, 1375]], back_low_jeans: [[325, 752, 415, 1370], [610, 752, 705, 1372]],
  tennis_skirt: [[350, 765, 450, 852]], tutu: [[474, 706, 550, 772]], fur_mini: [[480, 712, 545, 770]], checker_mini: [[395, 695, 425, 720], [598, 700, 625, 720], [395, 760, 640, 822]], pleats: [[558, 705, 594, 754]],
  lace_babydoll: [[496, 624, 528, 662]], velvet_party: [[440, 540, 585, 700]], back_velvet_party: [[500, 578, 524, 675]],
  fur_boots: [[395, 1210, 630, 1268]], heart_heels: [[400, 1330, 440, 1366], [584, 1330, 620, 1366]], back_heart_heels: [[415, 1362, 440, 1390], [552, 1362, 578, 1390]] };
// C16 퍼 부츠(종아리까지, 가로 0.4 · 세로 0.42) · 하트 힐(발목 끈 1318 ~ 밑 1523, 가로 0.32 · 세로 0.265) — 원본 왼쪽 짝 → 틀 왼쪽
PIECES.fur_boots = { src: 'C16-furboots-platformheel.webp', parts: legs(0, 20, 823, 1186, 1523, 0.4, [[324, 671], [688, 1039]]) };
PIECES.back_fur_boots = { src: 'C16-furboots-platformheel.webp', parts: legs(0, 20, 823, 1186, 1523, 0.4, [[1424, 1771], [1796, 2147]]) };
PIECES.heart_heels = { src: 'C16-furboots-platformheel.webp', parts: legs(0, 864, 1639, 1318, 1523, 0.32, [[316, 671], [692, 1047]]) };
PIECES.back_heart_heels = { src: 'C16-furboots-platformheel.webp', parts: legs(0, 876, 1639, 1318, 1523, 0.32, [[1412, 1775], [1792, 2159]]) };
for (const [k, z] of Object.entries(SUBS)) PIECES[k].sub = { name: 'metal', zone: z };
// 겨드랑이 가시 깎기(line.cjs despur) — C9~ 반소매 상의 · 퍼프 원피스, 겨드랑이 칸(좌우)
const SPUR = [[395, 578, 462, 632], [562, 578, 629, 632]]; for (const k of ['leopard_tee', 'sailor_top', 'lace_blouse', 'cardigan_ribbon', 'lace_babydoll']) for (const p of ['', 'back_']) PIECES[p + k].despur = SPUR;
for (const [k, v] of Object.entries(ARM)) { PIECES[k].arm = v; PIECES['back_' + k].arm = v; }
const BODY = { front: path.join(__dirname, '../../bun/doll/body_orig.png'), back: path.join(__dirname, '../../face/doll2/back_body_orig.png') };
// 어깨를 덮는 옷(12/24 2차 검수: 어깨 바깥 몸 선 비침 0) — 어깨 끝을 몸 끝 2px 바깥까지(line.cjs shoulderCover)
const SHOULDER = ['jersey', 'heart_tee', 'fur_collar_jacket', 'fur_bolero', 'zip_hoodie', 'knit_crop', 'black_onepiece', 'leopard_tee', 'sailor_top', 'lace_blouse', 'cardigan_ribbon', 'lace_babydoll'];
// 허리 옆 몸 비침 검사 대상(qa): 치마 · 바지는 기본 티와 같이, 원피스는 혼자 · 티와 같이
const BOTTOMS = ['denim_mini', 'leather_pleats', 'cargo_mini', 'low_jeans', 'tennis_skirt', 'frill_tiered', 'tutu', 'fur_mini', 'checker_mini', 'pleats'], DRESSES = ['slip_dress', 'black_onepiece', 'lace_babydoll', 'velvet_party'];
module.exports = { PIECES, ARM, BODY, SHOULDER, BOTTOMS, DRESSES };
if (require.main === module) (async () => { fs.mkdirSync(OUT, { recursive: true }); const cache = {}; const only = process.argv[2] ? process.argv[2].split(',') : null; const rep = {};
  for (const [name, P] of Object.entries(PIECES)) { if (only && !only.includes(name)) continue;
    if (!cache[P.src]) { const { data, info } = await sharp(path.join(HF, P.src)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); cache[P.src] = { data, width: info.width, height: info.height }; }
    let src = cache[P.src]; if (P.erase) src = L.erase(src, P.erase); if (P.hole) src = L.hole(src, P.hole); if (P.poly) src = L.poly(src, P.poly);
    const r = {}; let o; if (P.parts) { o = Buffer.alloc(N * 4); r.faint = r.small = r.thinned = r.thickened = 0; for (const pt of P.parts) { const q = warp(src, pt.pairs, boxOf(pt.pairs, 40), pt.clip); /* 짝마다 따로 선 정리(겹친 곳에서 두 선이 한 덩어리로 다듬어지지 않게) */ r.faint += L.clearFaint(q); r.small += L.dropSmall(q); r.thinned += await L.thinInner(q); r.thickened += L.thinInner.last.thick; r.line_rgb = L.thinInner.last.LC.join(","); for (let j = 0; j < N; j++) { const a = q[j * 4 + 3]; if (!a) continue; const ba = o[j * 4 + 3] / 255, aa = a / 255, oa = aa + ba * (1 - aa); for (let c = 0; c < 3; c++) o[j * 4 + c] = Math.round((q[j * 4 + c] * aa + o[j * 4 + c] * ba * (1 - aa)) / oa); o[j * 4 + 3] = Math.round(oa * 255); } } }
    else { let pairs = P.pairs; if (P.arm) { const A = require('./arm.cjs'); const bd = await sharp(name.startsWith('back_') ? BODY.back : BODY.front).ensureAlpha().raw().toBuffer(); const sn = A.snapArm(pairs, P.arm, bd); pairs = sn.pairs; r.arm_moved = sn.log.length; r.arm_refine = []; for (let it = 0; it < 3; it++) { const g = warp(src, pairs, boxOf(pairs), P.clip); const rf = A.refineArm(pairs, P.arm, bd, g); r.arm_refine.push(rf.n + '점 ' + rf.worst.toFixed(1) + 'px'); if (!rf.n) break; pairs = rf.pairs; } if (sn.log.some((t) => t.startsWith('없음'))) console.log(name, sn.log.filter((t) => t.startsWith('없음'))); } o = warp(src, pairs, P.box || boxOf(pairs), P.clip); r.faint = L.clearFaint(o); r.small = L.dropSmall(o); r.thinned = await L.thinInner(o); r.thickened = L.thinInner.last.thick; r.line_rgb = L.thinInner.last.LC.join(','); }
    if (P.despur) { r.despur = L.despur(o, P.despur); r.faint3 = L.clearFaint(o); } r.small2 = L.dropSmall(o); if (SHOULDER.includes(name.replace('back_', ''))) { const bd = await sharp(name.startsWith('back_') ? BODY.back : BODY.front).ensureAlpha().raw().toBuffer(); r.shoulder = await L.shoulderCover(o, bd, 455, 545, 2, 30, name.includes('black_onepiece')); } if (P.arm) r.rim = L.rimFix(o); if (P.strap) r.strap = L.strapFix(o, P.strap); if (P.arm) { const A = require('./arm.cjs'); const bd = await sharp(name.startsWith('back_') ? BODY.back : BODY.front).ensureAlpha().raw().toBuffer(); const ex0 = A.exposed(bd, o); let cov = 0; const LCc = (L.thinInner.last.LC || [46, 8, 19]); /* 남은 경계 점(몸 알파 ≥ 128, 옷 < 128)은 옷 선 색으로 덮음 */ for (const q of ex0) for (const [x, y] of q.pts) { const j = (y * W + x) * 4; for (let c = 0; c < 3; c++) o[j + c] = LCc[c]; o[j + 3] = Math.max(o[j + 3], 255); cov++; } r.arm_covered = cov; r.arm_exposed = A.exposed(bd, o).map((q) => q.n).join('/'); }
    if (P.sub) { const { sub, n } = L.splitMetal(o, P.sub.zone); r[P.sub.name] = n; await L.save(path.join(OUT, name + '_' + P.sub.name + '_orig.png'), sub); }
    await L.save(path.join(OUT, name + '_orig.png'), o); const base = L.baseColor(o); const { mask, gloss, fixed, mid } = L.splitTone(o, base);
    await L.save(path.join(OUT, name + '_mask.png'), mask); await L.save(path.join(OUT, name + '_gloss.png'), gloss); await L.save(path.join(OUT, name + '_fixed.png'), fixed);
    r.base = '#' + base.map((v) => v.toString(16).padStart(2, '0')).join(''); r.mid = mid; rep[name] = r; console.log(name, JSON.stringify(r)); }
  const rp = path.join(OUT, 'fit-report.json'); const old = fs.existsSync(rp) ? JSON.parse(fs.readFileSync(rp, 'utf8')) : {}; fs.writeFileSync(rp, JSON.stringify({ ...old, ...rep }, null, 1)); })();
