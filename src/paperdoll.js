// 🎎 2D 종이인형 렌더러 (기획 docs/plan/15-2D캐릭터-시안.md 1·2장)
// - 10단 레이어를 아래→위로 겹침: 1 뒷머리 · 2 몸(피부) · 3 하의 · 4 상의 · 5 신발 · 6~7 얼굴(눈·화장) · 8 앞머리 · 9 머리 장식 · 10 손 소품
// - 부품 1개 = 3장: line(선) · mask(색칠 영역 — 흰색 = 그 색 그대로, 회색 = 셀 음영) · fixed(고정 색: 하이라이트·밑창·곰인형)
//   게임이 mask 에만 색을 곱해 입히고(multiply) 선·고정 색은 그대로 → 색마다 다시 그리지 않음
// - 큰 그림 1024×1536, 기준점 (512,1480). 작은 그림 256×256, 기준점 (128,240) = 큰 그림 좌표를 1/6 로 그림
// - 그림체: 나나 참고 시트 v1 (docs/art-ref/nana-sheet-v1.png) — 진한 갈색 선 · 2단 셀 음영 · 약 3등신(머리 = 키의 ~1/3, 관리자팀 12/5)
//   지금 부품은 시트를 보고 코드로 그린 SVG (1차). 사람이 그린 SVG 파일이 오면 PARTS 의 함수만 파일 불러오기로 바꾸면 됨
// - 저장값은 그대로: look(skin·hair·hairStyle) · wear(top·bottom·shoes·acc) · makeup(v2). 서버 변경 없음
import { FACE_PARTS, facePart, CLOTHES as CLOTHES_FLAGS } from './avatar.js';
import { EYE_LIDS } from './eyeLids.js';
import { drawFace, FW, FH, withDefault, lensDesignUrl, faceArtReady, nailArtReady, nailPiece, piercingEar, putArt, PIERCE_AT, drawBox, drawBrowBox } from './face.js';
import { A51 } from './avatar51Flag.js';
let p51 = null; // 51 새 아바타 그리기 모듈 (켜졌을 때만 불러옴)

export const BIG = { w: 1024, h: 1536, foot: [512, 1480] };
export const SMALL = { w: 256, h: 256, foot: [128, 240] };
// 3등신 템플릿: 머리 위 y≈90 · 턱 y≈650 · 어깨 y≈675 · 허리 y≈830 · 엉덩이 y≈885 · 무릎 y≈1180 · 발바닥 y=1480
// 눈·머리 위치 = 실제 기본 몸 그림(docs/art-ref/nana-base-body-v1.png → server/tools/extract-layer.mjs 가 잰 값, public/doll/hair_twin.json)
export const EYES = { L: [412, 510], R: [612, 510] }; // 기본 눈 표정 그림 E1 (public/doll/eyes_basic.json)
// 🎎 2D 캐릭터 스위치 (제작자 확정: 캐릭터·방 모두 2D). CHAR2D_DEFAULT 를 true 로 바꾸면 모든 이용자가 2D
//   주소 ?char=2d = 이번만 2D, ?char=3d = 이번만 3D (켠 뒤에도 3D 확인용). 3D 코드는 그대로 남김
export const CHAR2D_DEFAULT = true; // 2D 방이 '내 방'으로 연결된 빌드부터 켬 (관리자팀: test 만 배포, main 은 출시 결정 전까지 예전 버전)
const charQ = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('char') : null;
export const CHAR2D = charQ === '2d' ? true : charQ === '3d' ? false : CHAR2D_DEFAULT;

// 시험용 추가 부품 (상점 판매 X, 가격표 없음): 나나 세트·장식
export const DOLL_EXTRA = {
  crop: { kind: 'top', name: '크롭탑' },
  shorts: { kind: 'bottom', name: '반바지' },
  legwarmer: { kind: 'shoes', name: '털 레그워머' },
  ribbon_brown: { kind: 'acc', name: '갈색 리본', color: '#8a5533' },
  bear_bag: { kind: 'hand', name: '곰인형 가방' },
};

// ── SVG 도우미 (큰 그림 좌표) ──
const LINE = '#5a3326'; // 시트의 진한 갈색 선
const LW = 7;
const SHADE = '#cfcfcf'; // mask 셀 음영 (곱하면 한 톤 어두움)
const SHADE2 = '#b4b4b4';
const svg = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="${BIG.w}" height="${BIG.h}" viewBox="0 0 ${BIG.w} ${BIG.h}">${inner}</svg>`;
const fill = (d, c = '#ffffff') => `<path d="${d}" fill="${c}"/>`;
const stroke = (d, w = LW, c = LINE) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
const ell = (cx, cy, rx, ry, c = '#ffffff', rot = 0) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${c}"${rot ? ` transform="rotate(${rot} ${cx} ${cy})"` : ''}/>`;
const ellL = (cx, cy, rx, ry, w = LW, rot = 0) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${LINE}" stroke-width="${w}"${rot ? ` transform="rotate(${rot} ${cx} ${cy})"` : ''}/>`;
const mirror = (inner) => `<g transform="translate(${BIG.w},0) scale(-1,1)">${inner}</g>`;
const both = (inner) => inner + mirror(inner);
const shift = ([dx, dy], inner) => (dx || dy ? `<g transform="translate(${dx},${dy})">${inner}</g>` : inner);
// 점들을 지나는 부드러운 닫힌 선 (중점 사이를 2차 곡선으로)
function smooth(pts) {
  const n = pts.length;
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let d = `M${mid(pts[n - 1], pts[0]).join(' ')}`;
  for (let i = 0; i < n; i++) {
    const m = mid(pts[i], pts[(i + 1) % n]);
    d += ` Q${pts[i][0]} ${pts[i][1]} ${m[0]} ${m[1]}`;
  }
  return d + ' Z';
}

// 걷기: 다리 앞뒤 (작은 그림만). 왼발 앞 = 왼다리 살짝 바깥·위, 오른다리 뒤
const legOff = (frame) => (frame === 'walkL' ? [[-8, -20], [6, 10]] : frame === 'walkR' ? [[-6, 10], [8, -20]] : [[0, 0], [0, 0]]);

// ── 몸 기준 모양 (옷은 이 몸 외곽선에 맞춤) ──
const HEAD = smooth([[512, 196], [640, 212], [718, 300], [730, 420], [706, 540], [640, 628], [512, 670], [384, 628], [318, 540], [294, 420], [306, 300], [384, 212]]);
const NECK = 'M476 620 L548 620 L552 690 L472 690 Z';
const TORSO = 'M440 672 Q512 664 584 672 L632 690 Q650 700 646 720 L612 762 L602 830 Q606 858 622 886 L402 886 Q418 858 422 830 L412 762 L378 720 Q374 700 392 690 Z';
const ARM_L = 'M398 694 Q330 778 250 850 L176 922 Q160 950 186 962 Q204 966 220 950 L270 900 Q340 836 424 746 Z';
const LEG_L = 'M404 880 L504 880 Q502 1030 494 1180 L490 1440 L428 1440 L414 1180 Q404 1030 404 880 Z';

// ── 머리 (뒷머리 = 머리통 돔 + 꼬리 / 앞머리 = 옆으로 넘긴 앞머리) ──
const DOME = smooth([[512, 90], [690, 120], [800, 240], [820, 400], [790, 520], [234, 520], [204, 400], [224, 240], [334, 120]]);
// 왼쪽 트윈테일 (오른쪽은 좌우 뒤집기): 리본 아래에서 바깥·아래로 물결치며 내려옴
const TAIL_L = smooth([[318, 178], [236, 196], [168, 250], [126, 330], [128, 392], [92, 440], [74, 520], [98, 580], [66, 640], [62, 720], [92, 770], [76, 830], [112, 880], [160, 872], [182, 834], [214, 870], [262, 856], [276, 800], [254, 760], [290, 720], [300, 650], [274, 600], [300, 548], [296, 480], [270, 430], [306, 380], [314, 300]]);
const TAIL_L_SHADE = smooth([[300, 300], [262, 380], [276, 450], [246, 520], [276, 600], [252, 680], [278, 760], [298, 690], [286, 610], [304, 540], [292, 460], [306, 380]]);
const LONG = smooth([[512, 90], [700, 120], [820, 260], [846, 440], [830, 620], [856, 780], [824, 930], [760, 990], [690, 950], [620, 990], [512, 960], [404, 990], [334, 950], [264, 990], [200, 930], [168, 780], [194, 620], [178, 440], [204, 260], [324, 120]]);
const BOB = smooth([[512, 90], [700, 120], [820, 260], [840, 440], [820, 600], [846, 690], [780, 720], [720, 680], [512, 700], [304, 680], [244, 720], [178, 690], [204, 600], [184, 440], [204, 260], [324, 120]]);
// 앞머리: 정수리에서 옆으로 넘긴 결 + 아래 끝 뾰족뾰족 (눈썹 y≈373 위쪽까지만)
const BANGS = smooth([[248, 480], [226, 330], [290, 186], [420, 118], [560, 108], [700, 156], [792, 268], [800, 410], [778, 480], [748, 380], [712, 412], [676, 330], [628, 396], [590, 300], [548, 380], [494, 290], [452, 370], [404, 318], [362, 400], [318, 350], [286, 440]]);
const BANG_LINES = 'M560 118 Q480 200 452 370 M560 118 Q610 220 628 396 M420 128 Q350 240 362 400 M700 166 Q730 280 712 412 M560 118 Q520 220 494 290';
const SIDE_LOCK = smooth([[254, 380], [232, 470], [240, 560], [262, 640], [286, 600], [276, 520], [284, 440]]);

// 🖼️ 실제 그림 부품 — server/tools/extract-layer.mjs 로 뽑은 PNG (mask = 머리색 곱하기, fixed = 선·리본)
// 실제 그림 부품 한 장 = mask(곱하기 색칠: 머리색·옷 색·렌즈 색) · skin(맨살 → 피부색) · fixed(선·무늬·고정 색)
// 👗 기획 23 W 옷·잡화 54종 (server/tools/wear-layer.mjs → public/doll/<칸>-<id>_{mask,skin,fixed,erase}.png) + ❄️ 13번 W 겨울 19종 (server/tools/winter-wear.mjs, 같은 파일 규칙)
// erase = 기본 몸의 티·쇼츠가 이 옷 밖으로 삐져나오는 곳 (몸 그릴 때 지움 — 옷 칸만. 잡화는 지우개 안 씀)
const WEAR = {
  top: ['knit_crop', 'fur_collar_jacket', 'lace_blouse', 'off_shoulder', 'zip_hoodie', 'corset_top', 'santa_crop', 'leopard_tee', 'sailor_top', 'cardigan_ribbon', 'cable_knit', 'fur_coat', 'rudolph_knit', 'santa_cape', 'short_padding', 'ski_jacket', 'jersey', 'xmas_silver_crop', 'xmas_pink_coat', 'fur_bolero'], // jersey·tutu = 42번 그림(12/15, wear-layer.mjs)
  bottom: ['cargo_mini', 'leather_pleats', 'denim_mini', 'frill_tiered', 'checker_mini', 'low_jeans', 'fur_mini', 'tennis_skirt', 'check_mini_winter', 'tutu'],
  dress: ['black_onepiece', 'slip_dress', 'santa_dress', 'lace_babydoll', 'knit_onepiece', 'velvet_party', 'xmas_black_santa'],
  shoes: ['maryjane_platform', 'fur_boots', 'long_boots', 'chunky_sneakers', 'heart_heels', 'ugg_mini', 'ribbon_loafer', 'clear_heels', 'buckle_boots', 'fur_ugg'],
  legs: ['loose_socks', 'knee_socks', 'fishnet', 'leg_warmer_knit', 'rudolph_knee', 'snow_tights', 'xmas_fur_warmer', 'fur_warmer', 'fur_warmer_lux'],
  hand: ['mini_bag_heart', 'fur_bag', 'leopard_tote', 'chain_bag', 'plush_bag_bunny', 'phone_deco', 'gift_box_bag', 'mittens', 'hotpack', 'gem_strap', 'fur_clutch',
    'enamel_mini_shoulder', 'zebra_bowling', 'stud_box', 'phone_pouch'], // 👜 기획 50 9-1 가방 4개 (그림 세션 a4a6d70 · SVG) — 뒤 = _back 그림(BACK45)
  acc: ['big_ribbon', 'hair_clips', 'santa_hat', 'fur_earmuff', 'cat_ears', 'tiara_heart', 'headband_pearl', 'bandana', 'knit_beanie', 'rudolph_band', 'snow_pin', 'heart', 'flower', 'gem_earring', 'tiara', 'ruby_tiara', 'sunglasses', 'xmas_star_band', 'xmas_ornament_ear', 'leopard_trapper',
    'star_clip', 'sunglasses_pink', 'leopard_ribbon'], // ⭐ 기획 50 큰 별 집게핀 · 핑크 렌즈 선글라스 (그림 906a48c) · 호피 겹 리본 (75f487b) — 뒤 = _back 그림 // 퀘스트·만들기·옛 상점 7종 진짜 그림 (36번 12/15) — gem_strap 은 손 소품 자리라 hand
  belt: [], // 🔗 기획 49 새 칸 — 2차 그림(스터드·라인스톤 벨트)이 오면 id 를 넣음 (public/doll/belt-<id>_{mask,skin,fixed}.png)
  neck: ['choker_heart', 'pearl_necklace', 'cross_chain', 'hoop_big', 'star_drop', 'fur_scarf', 'fur_muffler', 'check_scarf',
    'star_hoop', 'cross_layer'], // ⭐ 기획 50 큰 별 링 귀걸이(ear) · 십자 참 겹 목걸이 (그림 906a48c) — 뒤는 안 그림(다른 목걸이와 같음)
};
// 색 고르기가 없는 소품(실제 색으로 그림): 흰·실버 부분이 mask 로 빠져도 염색하지 않음
const ACC_TRUE = new Set(['heart', 'flower', 'gem_earring', 'gem_strap', 'tiara', 'ruby_tiara', 'sunglasses', 'sunglasses_pink', 'leopard_ribbon', 'xmas_star_band', 'xmas_ornament_ear']); // 🖤 46번 별 머리띠·귀걸이 = 그림 색 그대로
// 🔍 확대용 고해상도 앞머리 (기획 33 3차, server/tools/hair-zoom.mjs → face_zoom_<id>_{mask,fixed} 2048×3072)
//   메이크업 확대 화면(renderDoll zoom)에서만, 지금 앞머리 위에 덮어 그림 (정수리·묶음은 지금 그림이 그대로 덮음)
//   long 은 앞머리 모양(가운데 가르마)이 게임 그림(옆으로 넘김)과 달라 보류 — 다시 받으면 여기 넣기
const ZOOM_HAIR = new Set(['high_pony', 'twin', 'bob', 'hime', 'side_pony', 'wolf', 'bun', 'mori_curl', 'side_wave', 'two_side_up', 'updo', 'long']); // 41번 확대 앞머리 11종 (12/15) + 긴 머리(33-4차, 23e281e)
export const hasZoomHair = (o) => ZOOM_HAIR.has(o?.hairStyle); // 2배로 그리면 느려서(폰 약 4배) 확대용 앞머리가 있을 때만
const WEAR_ERASE = new Set(['top', 'bottom', 'dress']);
// 👕 43번 뒷모습 옷 그림 (12/15, server/tools/back43.mjs) — 뒤에선 이 그림 + 뒷몸 티·쇼츠 지우개(_back_erase) + 앞 그림 맨살·옆선
const BACK43 = new Set(['sailor_top', 'rudolph_knit', 'cardigan_ribbon', 'santa_crop', 'leopard_tee', 'santa_dress', 'checker_mini', 'check_mini_winter', 'velvet_party',
  'cable_knit', 'corset_top', 'fur_coat', 'fur_collar_jacket', 'jersey', 'knit_crop', 'lace_blouse', 'off_shoulder', 'santa_cape', 'short_padding', 'ski_jacket', 'zip_hoodie', 'cargo_mini', 'denim_mini', 'frill_tiered', 'fur_mini', 'leather_pleats', 'low_jeans', 'tennis_skirt', 'tutu', 'black_onepiece', 'knit_onepiece', 'lace_babydoll', 'slip_dress', 'xmas_pink_coat']); // + 44번 뒷모습 24종 (12/15) + 핑크 퍼 코트(12/18 3팀 핏 검수)
// 뒤에서 다른 옷 그림을 씀: 하트 티 앞 하트 칠이 mask 명암으로 남아 등에 하트가 비침(관리자팀 12/15) → 같은 모양 기본 티
const BACK_AS = { heart_tee: 'tee' };
const NO_ERASE = new Set(['tutu']); // 튜튜는 쇼츠를 다 덮어서 지우개 그림이 없음(빈 칸)
// 🔁 뒷모습 그림 없이 앞 그림을 좌우 뒤집어 뒤에 씀 (49 D5 · 앞뒤가 같은 모양): 롱 퍼 럭스 = 레그워머는 뒤도 같은 퍼, 클러치 = 반대 손에 든 모양
//   헌팅캡(얼굴 트임)·볼레로(앞 트임·리본)는 뒤집으면 틀려서 뒷모습 그림을 따로 받음
// 👕 앞 그림 안쪽에 흰 티가 같이 그려진 짧은 겉옷 — 뒷모습 그림은 겉옷 등판만이라 아래 등이 맨몸 바탕(연보라)으로 보였음 (49 D5 볼레로)
const TEE_UNDER_BACK = new Set(['fur_bolero']);
const FLIP_BACK = new Set(['fur_warmer_lux', 'fur_clutch']);
const HELD = new Set(['mittens', 'hotpack', 'phone_deco', 'gem_strap', 'fur_clutch', 'zebra_bowling']); // zebra_bowling = 50 볼링백 손에 쥠 // fur_clutch = 49 W5 손에 든 클러치 (뒷모습 그림 오면 머리 위) // 손에 끼거나 든 소품 (뒷모습에서도 머리 위) — 나머지 손 소품은 멘 가방
const HAND_ERASE = new Set(['hotpack']); // ✋ 쥔 손가락을 그린 소품: 몸 손가락을 지움 (server/tools/hand-skin.mjs)
const R3 = (name) => ({ mask: `/doll/${name}_mask.png`, skin: `/doll/${name}_skin.png`, fixed: `/doll/${name}_fixed.png`, line: null });
// 🎀 45번 뒷모습 소품 (12/15, server/tools/back45.mjs — 관리자팀 hf45 그림을 앞 자리에 맞춤): 머리 소품 15 + 목도리 3 + 신발 10(+레그워머·부츠·하트 통굽)
const BACK45 = new Set(['bandana', 'big_ribbon', 'cat_ears', 'flower', 'fur_earmuff', 'hair_clips', 'headband_pearl', 'heart', 'knit_beanie', 'ruby_tiara', 'rudolph_band', 'santa_hat', 'snow_pin', 'tiara', 'tiara_heart',
  'check_scarf', 'fur_muffler', 'fur_scarf', 'buckle_boots', 'chunky_sneakers', 'clear_heels', 'fur_boots', 'fur_ugg', 'heart_heels', 'long_boots', 'maryjane_platform', 'ribbon_loafer', 'ugg_mini',
  'xmas_star_band', 'sunglasses', 'sunglasses_pink', 'star_clip', 'leopard_ribbon', 'gem_earring', 'xmas_ornament_ear', 'fishnet', 'xmas_fur_warmer', 'leg_warmer_knit', 'leopard_trapper', 'fur_bolero', 'fur_warmer', ...WEAR.hand.filter((id) => !FLIP_BACK.has(id))]); // 🔁 FLIP_BACK(클러치)은 뒷모습 그림 없음 · 49 W3 헌팅캡·W4 볼레로 뒷모습 (05dbfff) · W1 퍼 레그워머 뒷모습 (b6b5689) // + 12/18 3팀 핏 검수: 별 머리띠·선글라스·귀걸이 2·망사·퍼 워머·손 소품 10 (fit1218-back)
// 맨살 없음 (신발 뒤는 뒷몸 흰 양말을 맨살로 바꿔 깜 — 아래 socksBare) · 레그워머 부츠는 뒤도 mask2(color2)
const back45 = (k, id) => ({ mask: `/doll/${k}-${id}_back_mask.png`, fixed: `/doll/${k}-${id}_back_fixed.png`, skin: null, line: null, mask2: null, backArt: true });
const R3E = (name) => ({ ...R3(name), erase: `/doll/${name}_erase.png` });
const BACKVIEW = ['long', 'twin', 'bob', 'bun', 'updo', 'hime', 'side_wave', 'high_pony', 'two_side_up', 'wolf', 'mori_curl', 'side_pony'];
// 그림이 아직 없는 새 헤어(기획 31) → 대신 보일 지금 머리. 그림이 들어오면 REAL·BACKVIEW 에 넣으면 자동으로 진짜 그림
const HAIR_STAND_IN = { hime: 'long', high_pony: 'twin', side_wave: 'long', two_side_up: 'twin', wolf: 'bob', mori_curl: 'long', side_pony: 'long' };
const RH = (h) => ({ back: { ...R3(`hair_${h}_back`), skin: null, trim: `/doll/hair_${h}_back_trim.png` }, front: { ...R3(`hair_${h}_front`), skin: null, trim: `/doll/hair_${h}_front_trim.png` } }); // trim = 머리색 테두리 깎기 (12/18)
// 편집본 v1 (관리자팀 7e03d39, 얼굴 비운 기본 몸 B1 위에서 하나씩) — server/tools/extract-all-v1.sh 로 뽑음
const REAL = {
  body: { front: { mask: null, skin: '/doll/body_mask.png', fixed: '/doll/body_fixed.png' }, back: { mask: null, skin: '/doll/body_back_mask.png', fixed: '/doll/body_back_fixed.png' } },
  hair_long: RH('long'), hair_bob: RH('bob'), hair_twin: RH('twin'), hair_bun: RH('bun'), hair_updo: RH('updo'),
  hair_hime: RH('hime'), hair_side_wave: RH('side_wave'), hair_high_pony: RH('high_pony'),
  hair_two_side_up: RH('two_side_up'), hair_wolf: RH('wolf'), hair_mori_curl: RH('mori_curl'), hair_side_pony: RH('side_pony'), // 나머지 4종 (관리자팀 b08e30e) // 기획 31 v2 (관리자팀 c60b831, 12/14)
  // 💇 뒷모습 머리 실제 그림 (기획 23번 H-B, server/tools/back-hair.mjs) — 없는 스타일은 앞 그림 뒷머리 + 코드 뒤통수
  backview: Object.fromEntries(BACKVIEW.map((h) => [h, { mask: `/doll/hair_${h}_backview_mask.png`, fixed: `/doll/hair_${h}_backview_fixed.png`, skin: null, line: null, trim: `/doll/hair_${h}_backview_trim.png` }])),
  items: {
    // 기본 옷 9종: GPT 20번 다시 그림(12/14, server/tools/basic-wear-20.sh) — 상의·하의는 지우개(erase)로 몸의 티·쇼츠를 지움
    crop: R3E('top-nana-crop'), tee: R3E('top-basic-tee'), heart_tee: R3E('top-heart-tee'),
    ...Object.fromEntries(Object.entries(WEAR).flatMap(([k, ids]) => ids.map((id) => [id, { ...R3(`${k}-${id}`), back: BACK43.has(id) ? { ...R3(`${k}-${id}_back`), erase: `/doll/${k}-${id}_back_erase.png`, waist: `/doll/${k}-${id}_back_waist.png`, line: k === 'top' ? null : `/doll/${k}-${id}_back_waist.png`, backArt: true } : BACK45.has(id) ? back45(k, id) : null, erase: (WEAR_ERASE.has(k) || HAND_ERASE.has(id)) && !NO_ERASE.has(id) ? `/doll/${k}-${id}_erase.png` : null }]))),
    shorts: R3E('bottom-nana-shorts'), skirt: R3E('bottom-basic-skirt'), pleats: R3E('bottom-heart-pleats'),
    // 레그워머: mask = 털(옷 색, 크림) · mask2 = 통굽 부츠(color2, 기본 갈색) — split-mask.mjs 로 나눔
    legwarmer: { ...R3('shoes-nana-legwarmer'), mask2: '/doll/shoes-nana-legwarmer_mask2.png', color2: '#8a5533', back: { ...back45('shoes', 'nana-legwarmer'), mask2: '/doll/shoes-nana-legwarmer_back_mask2.png', color2: '#8a5533' } }, boots: { ...R3('shoes-basic-boots'), back: back45('shoes', 'basic-boots') }, platform: { ...R3('shoes-heart-platform'), back: back45('shoes', 'heart-platform') },
  },
  eyes: { basic: R3('eyes_basic'), smile: R3('eyes_smile'), wink: R3('eyes_wink') },
  // 👁️👃👄 얼굴 파츠 (기획 23 추가 2 P-E/P-N/P-L): 그림 오면 avatar FACE_PARTS 의 ready 를 켜면 여기서 자동으로 씀
  //   눈 face-eyes-<id>: 흰자·속눈썹·선만(fixed + skin), 홍채는 기본 눈 홍채 마스크를 FACE_PARTS.eyes iris 자리로 옮겨 렌즈 색으로
  //   코 face-nose-<id>: skin + fixed · 입술 face-lips-<id>: mask(회색 = 립 색) + fixed
  part: (k, id) => ({ ...R3(`face-${k}-${id}`), clip: k === 'eyes' ? `/doll/face-eyes-${id}_clip.png` : null }),
  acc: { ribbon: { fixed: '/doll/acc_ribbons_fixed.png', back: { fixed: '/doll/acc_ribbons_back_fixed.png', backArt: true } }, ribbon_brown: { fixed: '/doll/acc_ribbons_fixed.png', back: { fixed: '/doll/acc_ribbons_back_fixed.png', backArt: true } } },
  hand: { bear_bag: { fixed: '/doll/hand_bear_bag_fixed.png' } },
};
const realBody = () => !!REAL.body;
export const useReal = (key) => !!REAL[key];

const PARTS = {
  hairBack(style, { dir }) {
    const back = dir === 'back';
    if (!back && REAL['hair_' + style]) return REAL['hair_' + style].back; // 실제 그림 (앞 모습)
    let mask = '', line = '', fixed = '';
    if (style === 'twin') {
      mask = both(fill(TAIL_L) + fill(TAIL_L_SHADE, SHADE)) + fill(DOME) + (back ? '' : fill('M260 470 Q512 560 764 470 L764 520 L260 520 Z', SHADE));
      line = both(stroke(TAIL_L) + stroke('M200 260 Q150 340 170 420 Q120 480 140 560 M120 600 Q100 680 140 740 Q120 800 160 850 M240 380 Q210 460 230 520', 4)) + stroke(DOME);
      fixed = both(stroke('M200 300 Q170 400 190 470', 12, 'rgba(255,255,255,0.55)') + stroke('M140 600 Q130 660 150 720', 10, 'rgba(255,255,255,0.45)'));
    } else if (style === 'bob') {
      mask = fill(BOB) + fill('M230 560 Q512 660 794 560 L820 640 Q512 720 204 640 Z', SHADE);
      line = stroke(BOB);
      fixed = stroke('M300 200 Q250 300 250 420', 12, 'rgba(255,255,255,0.5)');
    } else if (style === 'bun') {
      mask = fill(DOME) + ell(512, 92, 112, 96) + ell(540, 110, 60, 50, SHADE);
      line = stroke(DOME) + ellL(512, 92, 112, 96) + stroke('M440 70 Q512 40 580 80', 5);
      fixed = stroke('M300 200 Q260 280 262 360', 12, 'rgba(255,255,255,0.5)');
    } else {
      mask = fill(LONG) + fill('M220 700 Q260 820 230 930 L300 950 Q330 820 290 690 Z', SHADE) + mirror(fill('M220 700 Q260 820 230 930 L300 950 Q330 820 290 690 Z', SHADE));
      line = stroke(LONG) + both(stroke('M240 520 Q200 640 236 760 Q270 850 240 940', 5));
      fixed = both(stroke('M250 260 Q210 360 220 470', 12, 'rgba(255,255,255,0.5)'));
    }
    if (back) {
      // 뒤에서 본 머리: 뒤통수를 목덜미(y≈640)까지 덮기 + 가르마·결 선
      const NAPE = smooth([[512, 96], [700, 126], [806, 250], [812, 420], [770, 560], [690, 640], [512, 666], [334, 640], [254, 560], [212, 420], [218, 250], [324, 126]]);
      mask += fill(NAPE) + fill('M300 520 Q512 640 724 520 L690 640 Q512 680 334 640 Z', SHADE);
      line += stroke(NAPE);
      line += stroke('M512 96 L512 470', 5) + stroke('M512 300 Q420 380 360 500 M512 300 Q604 380 664 500', 5);
      fixed += stroke('M430 160 Q380 250 400 360', 14, 'rgba(255,255,255,0.45)');
    }
    return { mask: svg(mask), line: svg(line), fixed: fixed ? svg(fixed) : null };
  },
  // 실제 그림 몸 뒷모습용 뒤통수 (머리 가운데 x=512, 정수리 y≈262 ~ 목덜미 y≈650) — 가르마 선 없이 부드러운 결만
  hairNape(style) {
    const short = style === 'bob' || style === 'bun';
    const N = smooth([[512, 196], [680, 222], [758, 350], [762, 470], [736, 580], [680, short ? 640 : 670], [512, short ? 668 : 700], [344, short ? 640 : 670], [288, 580], [262, 470], [266, 350], [344, 222]]);
    let mask = fill(N) + fill(`M330 ${short ? 560 : 590} Q512 ${short ? 650 : 690} 694 ${short ? 560 : 590} L680 ${short ? 640 : 670} Q512 ${short ? 680 : 710} 344 ${short ? 640 : 670} Z`, SHADE);
    let line = stroke(N) + stroke('M470 300 Q430 420 440 560 M560 300 Q600 420 588 560', 4) + stroke('M512 290 Q500 430 512 600', 3);
    const fixed = stroke('M420 300 Q380 380 392 470', 14, 'rgba(255,255,255,0.45)') + stroke('M610 310 Q640 370 636 430', 9, 'rgba(255,255,255,0.35)');
    if (style === 'bun') {
      // 똥머리 두 개 (앞 그림과 같은 자리, 뒤에서 보면 좌우 그대로)
      for (const x of [356, 668]) {
        mask += ell(x, 262, 78, 70) + ell(x + 10, 278, 44, 36, SHADE);
        line += stroke(`M${x - 78} 262 Q${x - 74} 196 ${x} 192 Q${x + 74} 196 ${x + 78} 262`) + stroke(`M${x - 44} 236 Q${x} 208 ${x + 44} 240`, 4);
      }
    }
    return { mask: svg(mask), line: svg(line), fixed: svg(fixed) };
  },
  hairFront(style) {
    if (REAL['hair_' + style]) return REAL['hair_' + style].front;
    const lock = style === 'bun' ? '' : both(fill(SIDE_LOCK));
    return {
      mask: svg(fill(BANGS) + lock + fill('M300 240 Q420 180 560 140 L590 200 Q450 230 330 300 Z', SHADE)),
      line: svg(stroke(BANGS) + (lock ? both(stroke(SIDE_LOCK)) : '') + stroke(BANG_LINES, 5)),
      fixed: svg(stroke('M360 200 Q440 160 520 150', 14, 'rgba(255,255,255,0.6)') + stroke('M640 180 Q700 210 730 270', 10, 'rgba(255,255,255,0.5)')),
    };
  },
  // 2 몸·피부 (얼굴 바탕·귀 포함). 뒤 모습은 귀만 빼고 같음
  body(_, { dir, frame }) {
    const [l, r] = legOff(frame);
    const legs = shift(l, fill(LEG_L)) + shift(r, mirror(fill(LEG_L)));
    const legLines = shift(l, stroke(LEG_L, 6)) + shift(r, mirror(stroke(LEG_L, 6)));
    const ears = dir === 'front' ? both(ell(292, 527, 30, 46) + ell(298, 529, 14, 24, SHADE)) : '';
    const shade = dir === 'front'
      ? fill('M470 640 Q512 680 554 640 L552 690 L472 690 Z', SHADE) + both(fill('M402 700 Q350 770 300 820 L320 830 Q370 780 420 730 Z', SHADE)) + shift(l, fill('M404 880 L430 880 L440 1170 L418 1170 Z', SHADE)) + shift(r, mirror(fill('M404 880 L430 880 L440 1170 L418 1170 Z', SHADE)))
      : both(fill('M402 700 Q350 770 300 820 L320 830 Q370 780 420 730 Z', SHADE));
    return {
      mask: svg(legs + both(fill(ARM_L)) + fill(NECK) + fill(TORSO) + ears + fill(HEAD) + shade),
      line: svg(legLines + both(stroke(ARM_L, 6)) + (dir === 'front' ? both(ellL(292, 527, 30, 46, 6)) : '') + stroke(HEAD) + stroke('M600 820 Q512 840 424 820', 4)),
      fixed: dir === 'front' ? svg(ell(512, 838, 7, 5, 'rgba(90,51,38,0.5)')) : null, // 배꼽
    };
  },
  // 3 하의
  bottom(id) {
    const shapes = {
      shorts: 'M402 858 Q512 846 622 858 L636 1012 L522 1016 L512 940 L502 1016 L388 1012 Z',
      skirt: 'M410 850 L614 850 L676 1016 Q512 1040 348 1016 Z',
      pleats: 'M410 850 L614 850 L688 1000 Q512 1024 336 1000 Z',
    };
    const d = shapes[id] || shapes.skirt;
    const detail = {
      shorts: stroke('M512 870 L512 940', 5) + stroke('M440 870 Q456 920 420 940', 5) + stroke('M402 870 L622 870', 5),
      pleats: stroke('M456 860 L420 1000 M512 860 L512 1012 M568 860 L604 1000', 5),
      skirt: stroke('M410 868 L614 868', 5),
    }[id] || '';
    const shade = id === 'shorts' ? fill('M560 860 L622 860 L636 1012 L590 1012 Z', SHADE) : fill('M560 852 L614 850 L670 1012 L610 1022 Z', SHADE);
    return { mask: svg(fill(d) + shade), line: svg(stroke(d) + detail), fixed: null };
  },
  // 4 상의 (크롭탑: 하트 넥라인 · 짧은 소매 · 배가 보이게)
  top(id) {
    const crop = id === 'crop';
    const neck = crop ? 'Q440 668 470 672 Q490 714 512 702 Q534 714 554 672 Q584 668' : 'Q450 666 470 672 Q512 704 554 672 Q574 666';
    const hem = crop ? 'L606 822 Q512 840 418 822' : 'L612 888 Q512 904 412 888';
    const body = `M396 690 ${neck} 628 690 L654 738 L612 762 ${hem} L412 762 L370 738 Z`;
    const deco = {
      heart_tee: `<path d="M512 830 C452 786 470 744 512 772 C554 744 572 786 512 830 Z" fill="#ff4fa0" stroke="${LINE}" stroke-width="5"/>`,
    }[id] || '';
    return {
      mask: svg(fill(body) + fill('M572 700 L628 690 L654 738 L612 762 L606 822 L572 830 Z', SHADE)),
      line: svg(stroke(body) + stroke('M412 762 L440 740 M612 762 L584 740', 5)),
      fixed: deco ? svg(deco) : null,
    };
  },
  // 5 신발 · 털 레그워머
  shoes(id, { frame }) {
    const [l, r] = legOff(frame);
    const side = (o, inner) => [shift(l, inner), shift(r, mirror(inner))].join('');
    // 통굽 부츠 (나나·통굽): 발목까지, 두꺼운 밑창
    const boot = 'M418 1360 L504 1360 Q512 1400 520 1430 L522 1450 L398 1450 L396 1420 Q404 1390 418 1360 Z';
    const sole = 'M392 1448 L526 1448 L526 1480 L392 1480 Z';
    if (id === 'legwarmer') {
      // 퐁실한 털: 동글동글 테두리 (무릎 아래~발목)
      const fur = smooth([[392, 1180], [420, 1160], [452, 1176], [484, 1158], [514, 1182], [530, 1220], [518, 1260], [532, 1300], [518, 1340], [526, 1380], [500, 1398], [466, 1386], [436, 1400], [404, 1384], [388, 1346], [400, 1306], [386, 1266], [398, 1222]]);
      const furShade = smooth([[470, 1200], [510, 1220], [504, 1290], [512, 1350], [480, 1380], [486, 1300]]);
      return {
        mask: svg(side(0, fill(fur)) + side(0, fill(furShade, SHADE))),
        line: svg(side(0, stroke(fur, 6) + stroke('M420 1230 Q440 1250 430 1280 M470 1300 Q488 1320 474 1350', 4))),
        fixed: svg(side(0, fill(boot, '#8a5a3c') + fill(sole, '#5a3326') + stroke(boot, 6) + stroke('M412 1390 Q460 1400 508 1390', 4, '#c98a5e'))),
      };
    }
    const tall = id === 'platform';
    const knee = 'M410 1220 L506 1220 L504 1360 Q512 1400 520 1430 L524 1476 L394 1476 L396 1420 Q404 1390 412 1360 Z';
    return {
      mask: svg(side(0, fill(tall ? knee.replace('L524 1476 L394 1476', 'L524 1446 L394 1446') : knee) + fill('M470 1230 L506 1230 L504 1350 L478 1350 Z', SHADE))),
      line: svg(side(0, stroke(tall ? knee.replace('L524 1476 L394 1476', 'L524 1446 L394 1446') : knee) + stroke('M410 1250 L506 1250', 5))),
      fixed: tall ? svg(side(0, fill(sole, '#2b2230'))) : null,
    };
  },
  // 9 머리 장식 — 리본(트윈테일이면 양쪽 2개) · 티아라 · 선글라스 · 그 밖 하트핀
  acc(id, { hairStyle }) {
    if (id === 'ribbon' || id === 'ribbon_brown') {
      const bow = (cx, cy, k = 1) => {
        const L = `M${cx} ${cy} Q${cx - 70 * k} ${cy - 80 * k} ${cx - 92 * k} ${cy - 20 * k} Q${cx - 90 * k} ${cy + 40 * k} ${cx} ${cy}`;
        const R = `M${cx} ${cy} Q${cx + 70 * k} ${cy - 80 * k} ${cx + 92 * k} ${cy - 20 * k} Q${cx + 90 * k} ${cy + 40 * k} ${cx} ${cy}`;
        const tails = `M${cx - 10} ${cy + 10} L${cx - 50 * k} ${cy + 90 * k} L${cx - 20 * k} ${cy + 84 * k} Z M${cx + 10} ${cy + 10} L${cx + 50 * k} ${cy + 90 * k} L${cx + 20 * k} ${cy + 84 * k} Z`;
        return {
          m: fill(tails) + fill(L) + fill(R) + ell(cx, cy, 24 * k, 22 * k) + fill(`M${cx} ${cy} Q${cx - 50 * k} ${cy - 30 * k} ${cx - 80 * k} ${cy - 16 * k} Q${cx - 70 * k} ${cy + 20 * k} ${cx} ${cy}`, SHADE),
          l: stroke(tails, 6) + stroke(L) + stroke(R) + ellL(cx, cy, 24 * k, 22 * k, 6) + stroke(`M${cx - 20 * k} ${cy - 6} Q${cx - 50 * k} ${cy - 30 * k} ${cx - 72 * k} ${cy - 30 * k} M${cx + 20 * k} ${cy - 6} Q${cx + 50 * k} ${cy - 30 * k} ${cx + 72 * k} ${cy - 30 * k}`, 4),
        };
      };
      const bows = hairStyle === 'twin' ? [bow(296, 186, 1.35), bow(728, 186, 1.35)] : [bow(690, 180, 1.2)];
      return { mask: svg(bows.map((b) => b.m).join('')), line: svg(bows.map((b) => b.l).join('')), fixed: null };
    }
    if (id === 'tiara' || id === 'ruby_tiara') {
      const t = 'M380 190 L420 110 L460 175 L512 80 L564 175 L604 110 L644 190 Q512 210 380 190 Z';
      return { mask: svg(fill(t)), line: svg(stroke(t, 6)), fixed: svg(`<circle cx="512" cy="140" r="18" fill="${id === 'ruby_tiara' ? '#ff2d55' : '#8fe8ff'}"/>`) };
    }
    if (id === 'sunglasses') return { mask: svg(ell(440, 170, 70, 40) + ell(584, 170, 70, 40) + fill('M500 165 L524 165 L524 175 L500 175 Z')), line: svg(ellL(440, 170, 70, 40, 6) + ellL(584, 170, 70, 40, 6)), fixed: null };
    const h = 'M652 318 C612 278 622 248 652 268 C682 248 692 278 652 318 Z'; // 하트핀: 오른쪽 앞머리 위 (12/15 전엔 머리 밖 허공에 떠 있었음) — 진짜 그림 오면 교체
    return { mask: svg(fill(h)), line: svg(stroke(h, 6)), fixed: null };
  },
  // 10 손 소품 — 곰인형 가방 (끈: 왼어깨 → 오른쪽 엉덩이)
  hand(id, { dir }) {
    if (id !== 'bear_bag' || dir === 'back') return null;
    const T = '#d9a066', TS = '#b98048', D = '#5a3326';
    const bear = ell(650, 960, 58, 66, T) + ell(668, 980, 30, 40, TS) + ell(650, 878, 52, 48, T) + ell(606, 842, 20, 20, T) + ell(694, 842, 20, 20, T) + ell(606, 842, 9, 9, TS) + ell(694, 842, 9, 9, TS)
      + ell(600, 950, 18, 30, T, 30) + ell(700, 950, 18, 30, T, -30) + ell(620, 1020, 22, 18, T) + ell(680, 1020, 22, 18, T)
      + ell(650, 894, 20, 15, '#f3d1a7') + ell(634, 872, 5, 6, D) + ell(666, 872, 5, 6, D) + ell(650, 888, 6, 5, D);
    const lines = ellL(650, 960, 58, 66, 5) + ellL(650, 878, 52, 48, 5) + ellL(606, 842, 20, 20, 5) + ellL(694, 842, 20, 20, 5) + stroke('M642 898 Q650 906 658 898', 4);
    return { mask: null, line: svg(lines), fixed: svg(stroke('M452 682 Q540 800 628 860', 16, '#5a3326') + stroke('M452 682 Q540 800 628 860', 10, '#c98a5e') + bear) };
  },
};

// ── 이미지 캐시 (SVG 문자열 → Image) ──
// 🧠 메모리 (12/13 성능 점검): 옷장·뷰티클리닉을 둘러보면 1024×1536 레이어가 끝없이 쌓여서
//  최근에 쓴 IMG_MAX 개만 남김 (Map 순서 = 최근 사용 순). 그리는 중인 그림은 그 함수가 잡고 있어 안전
const IMG_MAX = 160;
export const imgCache = new Map();
function loadSvg(str) {
  if (!str) return Promise.resolve(null);
  let p = imgCache.get(str);
  if (p) {
    imgCache.delete(str);
    imgCache.set(str, p);
  } else {
    while (imgCache.size >= IMG_MAX) imgCache.delete(imgCache.keys().next().value);
    p = new Promise((res) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => res(null);
      im.src = str.startsWith('/') || str.startsWith('http') ? str : 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(str);
    });
    imgCache.set(str, p);
  }
  return p;
}

// 🐆 46번 옷 무늬 (기획 46 1-1): mask 에 색 대신 이어지는 무늬 타일을 깔고 곱함 → 주름·그림자는 그대로, 무늬만 들어감
//   타일 = public/doll/pattern-<id>.png (512 불투명) · 크기는 몸 크기 기준 한 가지 (큰 그림 1024 폭에서 PATTERN_PX)
export const PATTERNS = ['leopard', 'zebra', 'check', 'heart'];
const PATTERN_PX = 230;
function tintPattern(mask, tile, W, H, boost = 1) {
  const t = tint(mask, '#ffffff', W, H); // 작업 캔버스 = mask 그대로 (흰색 곱하기)
  const c = t.getContext('2d');
  const pat = c.createPattern(tile, 'repeat');
  // 마을·방의 작은 캐릭터(256)에선 무늬가 깨알처럼 뭉개져서 1.8배 크게 (1.0.2 회귀 점검 12/18)
  const k = ((W / BIG.w) * PATTERN_PX * boost) / (tile.width || 512);
  pat.setTransform(new DOMMatrix().scale(k));
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = pat;
  c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'destination-in';
  c.drawImage(mask, 0, 0, W, H);
  c.globalCompositeOperation = 'source-over';
  return t;
}

// 회색 mask 에 색 곱하기 → 작업 캔버스
let work = null;
function tint(mask, color, W, H) {
  work ||= document.createElement('canvas');
  if (work.width !== W || work.height !== H) {
    work.width = W;
    work.height = H;
  }
  const c = work.getContext('2d');
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, W, H);
  c.drawImage(mask, 0, 0, W, H);
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = color;
  c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'destination-in';
  c.drawImage(mask, 0, 0, W, H);
  c.globalCompositeOperation = 'source-over';
  return work;
}

// 💇 머리색 음영 (테스터 12/14 "음영 컬러 동일"): 회색 mask 에 곱하기만 하면 검정은 그늘이 안 보이고 금발 그늘은 회색·올리브로 뜸
//  → mask 밝기를 '그늘색 → 고른 색' 사이 비율로 써서 칠함. 그늘색 = 고른 색을 HSL 로 어둡게 + 채도 살짝↑ + 색상 조금 따뜻하게
//    흰·회색 머리 = 연보라 회색 그늘, 아주 어두운 머리 = 고른 색을 조금 밝혀서 그늘과 구분되게
function hexHsl(hex) {
  const h = hex.replace('#', ''), n = parseInt(h.length === 3 ? [...h].map((c) => c + c).join('') : h, 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const sat = d / (1 - Math.abs(2 * l - 1));
  const hue = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [hue * 60, sat, l];
}
const hsl = (h, s, l) => `hsl(${((h % 360) + 360) % 360} ${Math.round(Math.min(1, Math.max(0, s)) * 100)}% ${Math.round(Math.min(1, Math.max(0, l)) * 100)}%)`;
export function hairTones(color) {
  const [h, s, l] = hexHsl(color || '#ffe38a');
  if (s < 0.08) return { base: hsl(h, s, l < 0.25 ? l + 0.08 : l), shade: l > 0.5 ? hsl(255, 0.22, l * 0.7) : hsl(255, 0.12, Math.max(0.03, l - 0.12)) };
  const base = l < 0.25 ? hsl(h, s, l + 0.07) : color;
  const sl = l > 0.7 ? l * 0.66 : l > 0.25 ? l * 0.6 : Math.max(0.03, l * 0.5);
  return { base, shade: hsl(h - 8, Math.min(0.85, s * 1.1 + 0.08), sl) };
}
const HAIR_T = new WeakMap(); // mask 그림 → { 'W×H': 그늘→색 비율 판 (흰색, 알파 = 비율) }
function hairT(mask, W, H) {
  let m = HAIR_T.get(mask);
  if (!m) HAIR_T.set(mask, (m = {}));
  const k = W + 'x' + H;
  if (m[k]) return m[k];
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(mask, 0, 0, W, H);
  const im = g.getImageData(0, 0, W, H), d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    const t = Math.min(1, Math.max(0, (d[i] / 255 - 0.5) / 0.42)); // mask 밝기 150 ≈ 그늘, 240↑ ≈ 고른 색
    d[i] = d[i + 1] = d[i + 2] = 255;
    d[i + 3] = d[i + 3] ? Math.round(255 * t) : 0;
  }
  g.putImageData(im, 0, 0);
  return (m[k] = c);
}
let work2 = null;
// 💇 머리색이 머리 선 밖으로 1~2px 삐져나옴 (제작자 12/18 헤어살롱 · 기획 48 #8): 새 헤어 7종은 바깥 테두리의 36~89%에서 색이 선 밖으로 나가 있었음 (3팀 전수 측정)
//   → 색 마스크의 바깥 2px 띠 중 머리 선(fixed)이 3px 안에 있는 곳만 지움 (선이 없는 머리끝은 그대로). 선은 그 위에 다시 그려짐. 작은 그림(1px 미만)은 그대로
//   깎을 자리는 server/tools/hair-trim.mjs 가 미리 뽑아 둔 hair_<id>_<층>_trim.png (바깥 2px · 선 3px 이내만, 머리 안쪽 구멍·선 없는 머리끝은 안 깎음)
function tintHair(mask, color, W, H, trim) {
  const { base, shade } = hairTones(color);
  const out = tint(mask, '#ffffff', W, H); // 작업 캔버스에 mask 모양
  const c = out.getContext('2d');
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = shade;
  c.fillRect(0, 0, W, H);
  work2 ||= document.createElement('canvas');
  if (work2.width !== W || work2.height !== H) { work2.width = W; work2.height = H; }
  const g = work2.getContext('2d');
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, W, H);
  g.drawImage(hairT(mask, W, H), 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = base;
  g.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'source-atop';
  c.drawImage(work2, 0, 0);
  c.globalCompositeOperation = 'source-over';
  if (trim && (2 * W) / BIG.w >= 0.75) { // 작은 그림(2px 가 1px 미만)은 그대로
    c.globalCompositeOperation = 'destination-out';
    c.drawImage(trim, 0, 0, W, H);
    c.globalCompositeOperation = 'source-over';
  }
  return out;
}

// 겉모습 → 레이어 목록 (아래 → 위). dir 'back' 이면 얼굴 없음, 뒷머리가 맨 위 쪽
export const EXPRS = ['basic', 'smile', 'wink']; // 평소 표정 (꾸미기 가방 '평소 표정', 제작자 12/13)
const exprOf = (outfit, expr) => expr || (EXPRS.includes(outfit?.expr) ? outfit.expr : 'basic');
export function layersOf(outfit, { dir = 'front', frame = 'stand', expr } = {}) {
  expr = exprOf(outfit, expr);
  const o = outfit || {};
  // 💇 기획 31 새 헤어: 그림(hair_<id>_*)이 오기 전엔 비슷한 지금 머리 그림으로 대신 보임 (에리카 side_wave 등)
  const hs0 = o.hairStyle || 'long';
  const hs = REAL['hair_' + hs0] ? hs0 : HAIR_STAND_IN[hs0] || 'long';
  const opt = { dir, frame, hairStyle: hs };
  const top = o.top || { id: 'tee', color: '#ffffff' }, bottom = o.bottom || { id: 'skirt', color: '#ffffff' }, shoes = o.shoes || { id: 'boots', color: '#ffffff' };
  const real = realBody();
  const front = dir === 'front';
  const L = [];
  const item = (n, name, w) => {
    const r0 = real && REAL.items[!front && BACK_AS[w.id] || w.id], p0 = r0 && !front && r0.back ? r0.back : r0, p = p0 && w.noSkin ? { ...p0, skin: null } : p0; // 뒤: 43번 뒷모습 그림
    const fb = !front && p && !r0.back && FLIP_BACK.has(w.id); // 🔁 앞 그림 뒤집기 (backArt = 뒷모습 바탕색 처리 안 함)
    L.push({ n, name, part: fb ? { ...p, backArt: true } : p || PARTS[name](w.id, opt), flip: fb || undefined, color: w.color || '#ffffff', color2: w.color2 || p?.color2, pattern: (r0 && PATTERNS.includes(w.pattern) && w.pattern) || null }); // 🐆 46번 무늬 (실제 그림 옷만)
  };
  // 1 뒷머리 (뒤 모습은 아직 코드 그림 — 몸 위에 덮음)
  if (front) L.push({ n: 1, name: 'hairBack', part: PARTS.hairBack(hs, opt), color: o.hair });
  // 2 몸 (실제 그림: 앞 = B1 얼굴 비운 몸, 뒤 = B2)
  // 원피스(기획 23 W 새 칸)를 입으면 상의·하의는 안 그림
  const dress = real && o.dress?.id && REAL.items[o.dress.id] ? o.dress : null;
  // 뒷모습엔 지우개 안 씀: 뒷몸 기본 티가 앞보다 넓어서 앞 지우개 자리가 안 맞음 (12/15 전수 검수 — 켜 봐도 흰 띠가 남고 테두리만 깨짐 → 뒷모습 옷 그림 요청)
  const bk = (it) => it && REAL.items[it.id]?.back?.erase;
  // 👟 45번 신발 뒤 그림은 양말이 없음 → 뒷몸 발의 흰 양말(+양말 윗선)을 지우고 맨살로 깜 (다리 소품을 신으면 그대로)
  const socksBare = !front && real && !(o.legs?.id && REAL.items[o.legs.id]) && !!REAL.items[shoes.id]?.back?.backArt;
  const erase = !front && real ? [...(dress ? [bk(dress)] : [bk(top), bk(bottom)]), socksBare && '/doll/body_back_socks_erase.png'].filter(Boolean) : front && real ? [...(dress ? [REAL.items[dress.id].erase] : [REAL.items[top.id]?.erase, REAL.items[bottom.id]?.erase]), HAND_ERASE.has(o.hand?.id) && REAL.items[o.hand.id]?.erase].filter(Boolean) : [];
  const armErase = real && LONG_SLEEVE.has((dress || top)?.id);
  L.push({ n: 2, name: 'body', part: real ? REAL.body[front ? 'front' : 'back'] : PARTS.body(null, opt), color: o.skin || '#f6c7a8', erase, armErase });
  if (socksBare) L.push({ n: 2, name: 'socksSkin', part: { skin: '/doll/body_back_socks_skin.png' }, color: '#ffffff' });
  // 양말·레그: 몸 바로 위, 하의·신발 아래 (니삭스·루즈삭스 위로 치마가 덮음)
  const legsOn = !!(real && o.legs?.id && REAL.items[o.legs.id]);
  // 🧦 옷 그림의 맨살 되살리기(skin)는 다리 소품 아래에 — 원피스·치마 skin 이 다리 위에 그려져 타이츠 테두리에 맨살 점선·발목 맨살 띠가 났음 (관리자팀 12/15 루돌프·눈꽃)
  const skinUnder = legsOn ? (dress ? [['dressSkin', REAL.items[dress.id]?.skin]] : [['topSkin', REAL.items[top.id]?.skin], ['bottomSkin', REAL.items[bottom.id]?.skin]]) : [];
  for (const [name, s] of skinUnder) if (s) L.push({ n: 2, name, part: { skin: s, line: name === 'topSkin' && TOP_WAIST.has(top.id) ? `/doll/top-${top.id}_waist.png` : null }, color: '#ffffff' });
  // 🧶 레그워머·부츠 커버 = 신발 위 (기획 49 6-3 9번 · D2): avatar.js CLOTHES 의 overShoe(잘라 낼 발목 줄 y)가 있으면 모든 신발 위에 덧신은 모양
  //   (12/18 전엔 롱부츠·기본 부츠만 위였고 다른 신발은 부츠 윗선에서 잘려 가로로 각진 자리가 남았음) · 신발 칸 '퍼 부츠 커버'(legwarmer)는 다리를 다 덮어서 그대로 아래
  const warmerOver = legsOn && !!CLOTHES_FLAGS[o.legs.id]?.overShoe; // 12/18 관리자팀: 니트 레그워머 부츠(legwarmer 신발)를 신어도 고른 다리 칸(퍼)이 위
  if (legsOn) { item(2, 'legs', o.legs); const bt = !warmerOver && BOOT_SOCK_CUT[shoes.id]; if (bt) { L[L.length - 1].bottom = bt; L[L.length - 1].bootW = BOOT_SOCK_W[shoes.id]; } } // 👢 부츠 속 양말은 부츠 윗선 조금 아래까지만 (부츠 옆으로 삐져나옴, 제작자 12/16)
  // 신발: 롱부츠(under)·긴 바지(long)면 하의 아래 — 바지 밑단·치마가 부츠 위를 덮음
  const shoesUnder = real && (CLOTHES_FLAGS[shoes.id]?.under || (!dress && CLOTHES_FLAGS[bottom.id]?.long));
  // 🧦 다리 소품을 신으면 신발 그림의 맨발(skin)을 안 그림 — 맨발이 양말 위를 덮어 '따로 노는' 것처럼 보였음 (제작자 12/15)
  const shoesW = real && o.legs?.id && REAL.items[o.legs.id] ? { ...shoes, noSkin: true } : shoes;
  if (shoesUnder) item(2, 'shoes', shoesW);
  // 신발 그림에 같이 그려진 양말 띠·다리 선(메리제인·스니커·로퍼·힐)은 다리 소품을 신으면 신발 윗선 위로 안 그림 (그림 y, 1024 틀)
  const sockTop = shoesW !== shoes ? SHOE_SOCK_TOP[shoes.id] : null;
  // 3·4·5 옷 (실제 그림은 앞 모습 그림을 뒤에서도 씀 — 뒤 모습 옷 그림은 다음)
  // 상의가 드러낸 맨살(배꼽 크롭의 배·어깨·팔)은 하의 아래에 깔아야 하의 허리를 안 덮음 → 상의 skin 만 떼서 하의 전에
  if (dress) item(4, 'dress', legsOn ? { ...dress, noSkin: true } : dress);
  else {
    const topReal = real && REAL.items[top.id];
    const tb = !front && topReal?.back;
    if (tb && !legsOn) L.push({ n: 3, name: 'topSkin', part: { skin: tb.skin, line: tb.waist }, color: '#ffffff' });
    else if (topReal?.skin && !legsOn) L.push({ n: 3, name: 'topSkin', part: { skin: topReal.skin, line: TOP_WAIST.has(top.id) ? `/doll/top-${top.id}_waist.png` : null }, color: '#ffffff' }); // 👚 크롭 밑단 아래 허리선(맨배 테두리)도 하의 아래로 — 치마 위 검은 끈 (12/15 E)
    item(3, 'bottom', legsOn ? { ...bottom, noSkin: true } : bottom);
    if (!front && TEE_UNDER_BACK.has(top.id)) item(4, 'top', { id: 'tee', color: '#ffffff', noSkin: true }); // 👕 앞 그림에 흰 티가 같이 그려진 겉옷은 뒤에서도 기본 티 뒷모습을 밑에 깜
    item(4, 'top', topReal?.skin || tb ? { ...top, noSkin: true } : top);
  }
  // 🔗 벨트 (기획 49 D1 · 새 칸 belt): 골반에 비스듬히 = 하의·상의·원피스 위 (긴 바지도 바지 허리 위), 신발·목걸이·가방 아래
  //   그림 = public/doll/belt-<id>_{mask,skin,fixed}.png (WEAR.belt 에 등록) · 뒤는 뒷모습 그림(BACK45 _back_mask/_back_fixed)이 있을 때만 — 앞 그림을 뒤에 쓰면 버클이 등에 보임
  const belt = real && o.belt?.id && REAL.items[o.belt.id] && (front || REAL.items[o.belt.id].back) ? o.belt : null;
  if (belt) item(4, 'belt', belt);
  if (!shoesUnder) item(5, 'shoes', shoesW);
  if (warmerOver) { const li = L.findIndex((l) => l.name === 'legs'), si = L.findIndex((l) => l.name === 'shoes'); if (li >= 0 && si > li) { const lw = L.splice(li, 1)[0]; lw.bottom = CLOTHES_FLAGS[o.legs.id].overShoe; L.splice(si, 0, lw); } } // 발목(1385) 아래 레그워머 그림의 흰 발은 부츠 발을 덮어서 자름
  if (sockTop) for (const l of L) if (l.name === 'shoes') l.top = sockTop;
  const bootTop = shoesUnder && BOOT_UNDER_TOP[shoes.id]?.[front ? 0 : 1];
  if (bootTop) for (const l of L) if (l.name === 'bottom' || l.name === 'dress') l.skinBottom = bootTop;
  // 치마·쇼츠 그림 밑단 아래에 남은 다리 선 조각(옛 54종 그림 차이 뽑기 찌꺼기)은 다리 소품을 신으면 안 그림 — 타이츠 테두리에 검은 점선 (12/15)
  if (legsOn) for (const l of L) { const h = BOTTOM_HEM[(l.name === 'bottom' ? bottom : l.name === 'dress' ? dress : null)?.id]; if (h) l.bottom = h; }
  // 목걸이·머플러: 옷 위, 앞머리 아래 (귀걸이는 앞머리 위 — 아래 9번 뒤)
  const neck = real && o.neck?.id && REAL.items[o.neck.id] && (front || REAL.items[o.neck.id].back) ? o.neck : null; // 뒤: 45번 목도리 3종만 (뒷머리 아래)
  if (neck && !CLOTHES_FLAGS[neck.id]?.ear) item(5, 'neck', neck);
  if (front) {
    if (real) {
      // 6 얼굴: 눈 아래 화장(볼·눈썹·섀도) → 7 눈 표정 그림(홍채 = 렌즈 색) → 화장 위(립·포인트)
      // 눈 모양: 기본 표정일 때만 (웃음·윙크 그림은 아직 한 가지 = 몸 eyes_smile/wink) — 홍채 = 기본 홍채 마스크를 모양 자리로
      // 😉 윙크(제작자 12/15 렌즈 싱크): 뜬 눈(그림 왼쪽)은 기본 표정 눈 그림 그대로 + 감은 눈(오른쪽)만 윙크 그림 → 렌즈 크기·링·디자인이 기본과 같음
      const eyeId = facePart(o, 'eyes'), eyeShape = (expr === 'basic' || expr === 'wink') && !!FACE_PARTS.eyes.list[eyeId]?.white; // 12/13: 보통 눈(기본)도 새 그림
      const half = expr === 'wink' ? 'L' : null;
      const eye = eyeShape && expr === 'basic' ? eyeGeo(eyeId) : null; // 라인·속눈썹·애교살을 실제 눈 자리에 (12/14)
      L.push({ n: 6, name: 'face', stages: ['base', 'shading', 'highlight', 'blush', 'brow', 'drawBrow', 'shadow', 'drawShadow', 'aegyo'], eye, clipFace: true }); // 🖌️ drawShadow = 내가 그린 섀도 (기획 42)
      const iris = eyeShape ? FACE_PARTS.eyes.list[eyeId].iris : null;
      if (eyeShape) {
        if (half) L.push({ n: 6, name: 'eyesWink', part: REAL.eyes.wink, half: 'R' }); // 감은 눈만
        if (FACE_PARTS.eyes.list[eyeId].white) L.push({ n: 6, name: 'eyeWhite', part: { fixed: `/doll/face-eyes-${eyeId}_white.png` }, half }); // 칠한 흰자 (홍채 밑)
        L.push({ n: 6, name: 'eyes', part: { mask: REAL.eyes.basic.mask, irisFixed: REAL.eyes.basic.fixed, clip: REAL.part('eyes', eyeId).clip }, color: withDefault(o.makeup).lens.color, iris, half });
        L.push({ n: 6, name: 'eyeShape', part: { ...REAL.part('eyes', eyeId), mask: null }, half });
      } else L.push({ n: 6, name: 'eyes', part: REAL.eyes[expr] || REAL.eyes.basic, color: withDefault(o.makeup).lens.color });
      const noseId = facePart(o, 'nose');
      if (noseId !== FACE_PARTS.nose.def || FACE_PARTS.nose.list[noseId]?.layer) L.push({ n: 6, name: 'nose', part: { ...REAL.part('nose', noseId), mask: null } });
      const lipsId = facePart(o, 'lips');
      // 💄 입술 그림 5종: 산 립 화장(글로스·이너·오버립)이 안 보였음 (관리자팀 12/22) — lipFx = 입술 그림 안에만 그리는 효과, over = 입술 가운데 기준 크게
      if (lipsId !== FACE_PARTS.lips.def) { const lp = withDefault(o.makeup).lip; L.push({ n: 6, name: 'lips', part: { ...REAL.part('lips', lipsId), skin: null }, color: lp.color, lipFx: LIP_GEO[lipsId] ? { box: LIP_GEO[lipsId], lip: lp } : null, over: { o1: 1.08, o2: 1.16, o3: 1.25 }[lp.over] || 1, lipBox: LIP_GEO[lipsId] || LIP_GEO.full }); }
      // 눈 그림 위: 라인·속눈썹은 기본이 아닐 때만(눈 그림에 이미 있음), 렌즈 덧그림, 립·점·포인트
      const mk = withDefault(o.makeup);
      const eyeFx = expr === 'basic' ? [...(mk.liner.shape === 'none' ? [] : ['liner']) /* 💄 12/16 2차: 기본 라인도 실제 눈 그림 위에 (예전엔 기본 = 안 그림이라 진하게 해도 안 보였음) */, ...(mk.lashes.shape === 'basic' && mk.lashes.lower === 'nolower' ? [] : ['lashes'])] : []; // 렌즈 링은 홍채와 같이 (아래 renderDoll, 눈 모양으로 잘림)
      L.push({ n: 7, name: 'face', stages: [...eyeFx, ...(mk.draw && expr === 'basic' ? ['drawLiner'] : []), ...(lipsId !== FACE_PARTS.lips.def ? [] : ['lip']), ...(expr === 'basic' ? ['baseEye', 'baseLip'] : []), 'noseFx', 'mole', 'point'], iris, eye, nose: NOSE_GEO[noseId] || NOSE_GEO.dot, lips: lipsId !== FACE_PARTS.lips.def ? overBox(LIP_GEO[lipsId], { o1: 1.08, o2: 1.16, o3: 1.25 }[mk.lip.over] || 1) : LIP_GEO[lipsId], clipFace: true }); // 입술 그림이 있으면 립 색은 그 그림 회색에
    } else L.push({ n: 6, name: 'face' }); // 코드 그림: 메이크업 v2 drawFace 전부
    L.push({ n: 8, name: 'hairFront', part: PARTS.hairFront(hs, opt), color: o.hair, zoom: real && ZOOM_HAIR.has(hs) ? hs : null });
    // 💗 페이스 스티커는 옆머리 위 (제작자 12/17 "하트 3개가 옆머리에 가려 안 보임") — 코드 얼굴은 drawFace 전부라 이미 들어 있음
    if (real && withDefault(o.makeup).sticker.shape !== 'none') L.push({ n: 8, name: 'face', stages: ['sticker'] });
  } else if (real && REAL.backview[hs]) {
    L.push({ n: 1, name: 'hairBack', part: REAL.backview[hs], color: o.hair });
  } else if (real && REAL['hair_' + hs]) {
    // 💇 뒷모습 (제작자 12/11 "뒷머리 모양이 부자연스러움"): 실제 그림 머리(앞 모습의 뒷머리 = 어깨 뒤로 내려오는 머리)를 그대로 쓰고,
    // 얼굴 자리 구멍만 뒤통수(코드)로 메움 → 앞모습과 같은 머리 모양·결
    L.push({ n: 1, name: 'hairBack', part: PARTS.hairNape(hs), color: o.hair });
    L.push({ n: 1, name: 'hairBack', part: REAL['hair_' + hs].back, color: o.hair });
  } else L.push({ n: 1, name: 'hairBack', part: PARTS.hairBack(hs, opt), color: o.hair });
  // 9 머리 장식 · 귀걸이 · 10 손 소품
  if (neck && CLOTHES_FLAGS[neck.id]?.ear) item(9, 'neck', neck);
  if (o.acc?.id) {
    const p = real && (REAL.acc[o.acc.id] || REAL.items[o.acc.id]);
    if (p) { if (front || p.back || BACK_ACC.has(o.acc.id)) L.push({ n: 9, name: front ? 'acc' : 'accBack', part: !front && p.back || p, pattern: PATTERNS.includes(o.acc.pattern) ? o.acc.pattern : null, color: REAL.acc[o.acc.id] || ACC_TRUE.has(o.acc.id) ? '#ffffff' : o.acc.color || '#ffffff', recolor: o.acc.id === 'ribbon' ? o.acc.color || DOLL_EXTRA.ribbon?.color || '#ff4fa0' : null }); } // 🎀 핑크 리본 = 갈색 리본 그림을 고른 색으로 (12/15 전수 검수: 둘 다 갈색이었음)
    else L.push({ n: 9, name: 'acc', part: PARTS.acc(o.acc.id, opt), color: o.acc.color || DOLL_EXTRA[o.acc.id]?.color || '#ff4fa0' });
  }
  if (o.hand?.id) {
    const r = real && (REAL.hand[o.hand.id] || REAL.items[o.hand.id]), fb = !front && r && !r.back && FLIP_BACK.has(o.hand.id), p = fb ? { ...r, backArt: true } : r && (front ? r : r.back) || (front || !r ? PARTS.hand(o.hand.id, opt) : null); // 뒤: 뒷모습 그림이 있으면 (12/18 가방끈·장갑)
    const hl = { n: 10, name: 'hand', part: p, flip: fb || undefined, color: o.hand.color || '#ffffff', pattern: PATTERNS.includes(o.hand.pattern) ? o.hand.pattern : null }, hb = !front && !HELD.has(o.hand.id) ? L.findIndex((l) => l.name === 'hairBack') : -1;
    if (p) { if (hb >= 0) L.splice(hb, 0, hl); else L.push(hl); } // 뒤: 어깨에 멘 가방은 뒷머리 밑 (긴 머리가 가방을 덮음), 손에 든 것만 위
  }
  return L;
}

// 얼굴(메이크업 v2) 캔버스 → 템플릿 눈 위치에 맞춤. 큰 그림은 2배(1024) 얼굴, 작은 그림은 512 얼굴(작은 얼굴 보정)
const faceCanvases = {};
let faceClipCanvas = null;
function faceCanvas(makeup, big, expr, stages, iris, eye, nose, look = {}) {
  const k = big ? 'big' : 'small';
  const c = (faceCanvases[k] ||= document.createElement('canvas'));
  c.width = FW * (big ? 2 : 1);
  c.height = FH * (big ? 2 : 1);
  drawFace(c, makeup, stages ? { only: stages, iris, eye, nose, ...look } : look); // look = 피부색(R3 곱하기) · 볼 높이 얼굴 반폭(R5)
  if (!stages && (expr === 'wink' || expr === 'smile')) {
    // 표정 자리표시: 웃음 = 두 눈 ^^, 윙크 = 오른눈만 ^
    const x = c.getContext('2d');
    const s = c.width / FW;
    x.setTransform(s, 0, 0, s, 0, 0);
    for (const cx of expr === 'wink' ? [370] : [142, 370]) {
      x.clearRect(cx - 52, 160, 104, 120);
      x.strokeStyle = LINE;
      x.lineWidth = 9;
      x.lineCap = 'round';
      x.beginPath();
      x.arc(cx, 240, 40, Math.PI * 1.15, Math.PI * 1.85);
      x.stroke();
    }
    x.setTransform(1, 0, 0, 1, 0, 0);
  }
  return c;
}
// 얼굴 캔버스(512×448 좌표) → 템플릿: 눈 (142,220)·(370,220) → (412,560)·(612,560)
const FACE_S = (EYES.R[0] - EYES.L[0]) / (370 - 142);
// 기본 눈(eyes_basic_mask) 홍채 원 — 눈 모양 파츠로 옮길 때 이 원만 잘라 씀 (윗눈꺼풀 선이 안 딸려 오게 반지름 조금 작게)
//   홍채 가운데 왼 422·오른 602 (512 기준 대칭, 12/14) → 자르는 원은 둘 다 홍채보다 13px 바깥쪽 = 옮기면 눈동자가 같은 만큼 안쪽을 봄
//   (전엔 406·612 라 왼눈 +16, 오른눈 −10 으로 어긋났음. 그림도 왼눈을 뒤집어 오른눈에 덮어 반짝임까지 대칭 — server/tools/eye-hl-sym.mjs)
const IRIS_AT = [[409, 507], [615, 507]], IRIS_R = 44, CLEAN_R = 0.84;
// 👁️ 코드 홍채 (기본 렌즈): 그림 홍채와 같은 모양 = IRIS_AT 원 ∩ 눈앞머리 쪽 흰 반달을 뺀 큰 원 — 비운 곳은 흰자가 그대로 보임
//   동공 = 홍채 가운데 아래 +8 (그림과 같은 자리)
function drawPlainIris(tx, color, TW, TH) {
  const n = parseInt(color.slice(1), 16), C = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const m = (to, k, a = 1) => `rgba(${C.map((c, i) => Math.round(c * (1 - k) + to[i] * k)).join(',')},${a})`;
  const sx = TW / BIG.w, sy = TH / BIG.h, R = IRIS_R;
  for (const [i, [cx0, cy]] of IRIS_AT.entries()) {
    const o = i ? -1 : 1, cx = cx0 + 13 * o, py = cy + 8;
    tx.save(); tx.setTransform(sx, 0, 0, sy, 0, 0);
    tx.beginPath(); tx.arc(cx0, cy, R, 0, Math.PI * 2); tx.clip();
    tx.beginPath(); tx.arc(cx0 + 69 * o, cy, 90, 0, Math.PI * 2); tx.clip(); // 흰 반달 안쪽 = 큰 원(반지름 90)의 왼쪽 가장자리 (그림 홍채 가장자리 재서 맞춤)
    const g = tx.createLinearGradient(0, cy - R, 0, cy + R); // 위 진하게 → 아래 밝게
    g.addColorStop(0, m([18, 10, 16], 0.6)); g.addColorStop(0.55, m([0, 0, 0], 0)); g.addColorStop(0.85, m([235, 215, 230], 0.1)); g.addColorStop(1, m([235, 215, 230], 0.2));
    tx.fillStyle = g; tx.fillRect(cx - R, cy - R, R * 2, R * 2);
    const k = Math.max(1, sx * 1024 / BIG.w); // 흐림은 캔버스 픽셀
    tx.filter = `blur(${(3.5 * sx * BIG.w / 1024).toFixed(2)}px)`; // 아래 반달 빛: 홍채 아래 가장자리 안쪽 초승달
    tx.fillStyle = m([255, 240, 250], 0.6, 0.65);
    tx.beginPath(); tx.arc(cx, cy, R * 0.86, 0, Math.PI * 2); tx.arc(cx, cy - R * 0.34, R * 0.9, 0, Math.PI * 2); tx.fill('evenodd');
    tx.filter = 'none'; void k;
    const ring = tx.createRadialGradient(cx, cy, R * 0.7, cx, cy, R); // 가장자리 살짝 진하게
    ring.addColorStop(0, m([0, 0, 0], 0, 0)); ring.addColorStop(1, m([12, 6, 10], 0.55, 0.7));
    tx.fillStyle = ring; tx.fillRect(cx - R, cy - R, R * 2, R * 2);
    const pcx = cx0 + 8 * o; // 동공 = 보이는 홍채의 가로 가운데 (관리자팀 12/22 '코 쪽으로 몰려 사시처럼' → 6종 재서 5px 바깥으로)
    const pu = tx.createRadialGradient(pcx, py, 1, pcx, py, 14); // 동공: 가장자리 부드럽게
    pu.addColorStop(0, m([8, 4, 8], 0.7, 0.95)); pu.addColorStop(0.45, m([8, 4, 8], 0.64, 0.88)); pu.addColorStop(0.8, m([8, 4, 8], 0.5, 0.35)); pu.addColorStop(1, m([8, 4, 8], 0.4, 0));
    tx.fillStyle = pu; tx.beginPath(); tx.ellipse(pcx, py, 14, 15.5, 0, 0, Math.PI * 2); tx.fill();
    tx.restore();
  }
}
const TOP_WAIST = new Set(['knit_crop', 'cardigan_ribbon', 'jersey']); // top-<id>_waist.png = 밑단 아래 허리선만 떼어 낸 그림 (원래 fixed 에선 지움)
const BOTTOM_HEM = { cargo_mini: 1156, checker_mini: 1126, denim_mini: 1141, frill_tiered: 1123, leather_pleats: 1135, tennis_skirt: 1139, black_onepiece: 1160, slip_dress: 1118 }; // 밑단 y + 여유 (1024 틀, 12/15 행 세기)
// 부츠 윗선(앞 그림 칼럼별 맨 위 중 가장 낮은 곳) + 약 20px — 이 아래 양말은 부츠 안이라 안 그림 (12/16 다리 소품 6 × 신발 13 시트)
// 👢 부츠 윗선(top)부터 cut 까지는 양말을 부츠 폭 안에서만 (넓은 양말이 부츠 윗선 옆으로 각지게 삐져나옴, 관리자 12/16 2차) — 부츠 mask 그림에서 잰 값, 3px 안쪽
const BOOT_SOCK_W = { long_boots: [1202, 387, 483, 539, 636], buckle_boots: [1151, 371, 454, 540, 653], fur_boots: [1275, 364, 486, 537, 659], ugg_mini: [1335, 386, 473, 550, 637], fur_ugg: [1327, 376, 447, 564, 632] };
const BOOT_SOCK_CUT = { long_boots: 1220, buckle_boots: 1185, boots: 1188, fur_boots: 1312, ugg_mini: 1368, fur_ugg: 1364, legwarmer: 1206, platform: 1308 };
// 👢 하의 아래로 신는 롱부츠(under) 윗선 [앞, 뒤] (1024 틀) — 치마·원피스 그림의 맨살(skin)에 다리가 발끝까지 그려진 옷(기본 치마·플리츠·겨울 체크·나나 반바지·니트·벨벳)이
//   부츠 위를 덮어 부츠가 무릎 띠만 남고 아래는 맨다리로 보였음 (3팀 12/18 옷 전수 검수) → 그 옷의 맨살만 부츠 윗선 아래를 자름 (옷 밑단은 그대로 부츠 위)
// 🧶 긴소매 옷 (제작자 12/18 "니트 원피스가 몸과 싱크 안 맞음"): 소매 그림이 기본 몸 팔보다 벌어져 있어 소매와 몸통 사이로 맨팔이 한 번 더 보였음
//   → 이 옷들은 소매와 몸통 옷 사이 빈틈에 보이는 몸 팔만 지움 (손 자리 HAND_BOX 는 그대로). 손목 줄을 소매가 덮는 옷 중 맨팔이 보이던 8종 (3팀 12/18 전수 검사)
const LONG_SLEEVE = new Set(['knit_onepiece', 'fur_collar_jacket', 'short_padding', 'cable_knit', 'rudolph_knit', 'ski_jacket', 'fur_coat', 'jersey']);
// 규칙: 같은 줄에서 소매(왼쪽 옷)와 몸통 옷(오른쪽 옷) 사이 빈틈에 보이는 몸 = 지움. 소매 끝 밖(손목·손)은 그대로 → 손이 떠 보이지 않음
const armMasks = new Map();
function armMaskOf(dir, body, cloth, clothSkin, key) {
  if (armMasks.has(key)) return armMasks.get(key);
  const W = BIG.w, H = BIG.h;
  const alphaOf = (ims) => {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    for (const im of ims) if (im) g.drawImage(im, 0, 0, W, H);
    return g.getImageData(0, 0, W, H).data;
  };
  const bd = alphaOf(body), cd = alphaOf(cloth), sd = alphaOf([clothSkin]); // sd = 옷 그림의 맨살(_skin) — 12/18 팔 이음매 메움으로 빈틈에 맨살이 들어간 옷도 같이 지움
  const out = document.createElement('canvas');
  out.width = W; out.height = H;
  const g = out.getContext('2d');
  g.fillStyle = '#000';
  for (let y = 600; y < 1000; y++) {
    let last = -1; // 이 줄에서 마지막으로 본 옷 픽셀
    for (let x = 0; x < W; x++) {
      if (cd[(y * W + x) * 4 + 3] <= 100) continue;
      const gap = x - last - 1;
      if (last >= 0 && gap > 0 && gap < 130 && !(last < W / 2 && x > W / 2)) {
        for (let k = last + 1; k < x; k++) if (bd[(y * W + k) * 4 + 3] > 100 || sd[(y * W + k) * 4 + 3] > 100) g.fillRect(k, y, 1, 1);
      }
      last = x;
    }
  }
  if (dir !== 'back') for (const [hx, hy, hw, hh] of HAND_BOX) g.clearRect(hx, hy, hw, hh); // 손은 남김 (니트 원피스: 손이 소매 끝과 치마 사이라 손가락이 지워졌음)
  armMasks.set(key, out);
  return out;
}
const HAND_BOX = [[140, 870, 200, 140], [684, 870, 200, 140]]; // 기본 몸 앞 두 손 (1024 틀 x, y, w, h)
const ERASE_GROW = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];
const BOOT_UNDER_TOP = { long_boots: [1203, 1195], buckle_boots: [1157, 1175] };
const SHOE_SOCK_TOP = { maryjane_platform: 1362, chunky_sneakers: 1338, ribbon_loafer: 1378, heart_heels: 1328, clear_heels: 1360 }; // 12/15 다리 소품 6 × 신발 13 시트로 잼
const LENS_K = { n: 1, l: 1.08, xl: 1.17 }; // 렌즈 크기 자연·크게·왕눈 (face.js lens 와 같은 값)
// 👁️ 렌즈 디자인 (기획 24 5-3): 기본 눈 그림의 실제 홍채 타원 (eyes_basic_fixed 에서 잰 값, 템플릿 좌표 [cx, cy, rx, ry])
//   눈동자가 안쪽을 보고 있어서 IRIS_AT(잘라 옮길 때 쓰는 원)과 가운데가 조금 다름
const LENS_AT = [[422, 515, 32, 38], [602, 515, 32, 38]]; // 12/14: 오른눈이 594 로 8px 안쪽에 그려지던 것 → 대칭
// 템플릿 크기 캔버스에 두 눈 렌즈를 그림: 바탕(렌즈 색 진하게) → 동공 → 흑백 디자인 × 렌즈 색 → 원래 반짝임(eyes_basic_hl)
//   동공을 직접 그려서, 디자인 그림마다 동공 구멍 크기가 달라도 원래 홍채가 틈으로 안 보임
const lighten = (hex, k) => { const n = parseInt(hex.replace('#', '').padEnd(6, '0').slice(0, 6), 16); const c = (v) => Math.round(v + (255 - v) * k); return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => c(v).toString(16).padStart(2, '0')).join(''); };
function lensLayer(TW, TH, design, hl, color, wink) {
  const c = document.createElement('canvas');
  c.width = TW;
  c.height = TH;
  const x = c.getContext('2d'), k = TW / BIG.w;
  const tinted = tint(design, lighten(color, 0.3), design.width, design.height); // 무늬가 검은자 안에서 또렷하게 (12/14)
  const dc = document.createElement('canvas'); // tint 는 작업 캔버스를 같이 써서 복사해 둠
  dc.width = design.width;
  dc.height = design.height;
  dc.getContext('2d').drawImage(tinted, 0, 0);
  for (const [i, [cx, cy, rx, ry]] of LENS_AT.entries()) {
    if (wink && i === 1) continue;
    x.save();
    x.beginPath();
    x.ellipse(cx * k, cy * k, rx * k, ry * k, 0, 0, Math.PI * 2);
    x.clip();
    x.fillStyle = color;
    x.fill();
    x.globalCompositeOperation = 'multiply';
    x.fillStyle = '#6a6070';
    x.fill();
    x.globalCompositeOperation = 'source-over';
    x.fillStyle = '#1c1218'; // 동공
    x.beginPath();
    x.ellipse(cx * k, (cy + 3) * k, rx * 0.4 * k, ry * 0.36 * k, 0, 0, Math.PI * 2);
    x.fill();
    const R = ry * 1.08 * k; // 디자인 바깥 원(256 중 반지름 119)이 홍채 타원을 덮게
    x.drawImage(dc, cx * k - R * (128 / 119), cy * k - R * (128 / 119), R * 2 * (128 / 119), R * 2 * (128 / 119));
    const g = x.createLinearGradient(0, (cy - ry) * k, 0, (cy - ry * 0.2) * k); // 윗눈꺼풀 그늘
    g.addColorStop(0, 'rgba(30, 15, 25, 0.55)');
    g.addColorStop(1, 'rgba(30, 15, 25, 0)');
    x.fillStyle = g;
    x.fillRect((cx - rx) * k, (cy - ry) * k, rx * 2 * k, ry * k);
    x.restore();
  }
  if (hl) {
    if (wink) { x.save(); x.beginPath(); x.rect(0, 0, 512 * k, TH); x.clip(); } // 감은 눈엔 반짝임 없음
    x.drawImage(hl, 0, 0, TW, TH);
    if (wink) x.restore();
  }
  return c;
}
const FACE_X = EYES.L[0] - 142 * FACE_S, FACE_Y = EYES.L[1] - 220 * FACE_S;
// 👁️ 눈 모양 그림의 흰자 자리 (public/doll/face-parts.json, 템플릿 좌표 [cx, cy, w, h]) → 얼굴 좌표 [cx, cy, rx, ry]
//   rx·ry 는 흰자보다 조금 크게 = 윗눈꺼풀 선 위에 라인이 얹힘
const EYE_BOX = {
  normal: [[416, 512, 117, 51], [606, 512, 117, 51]], clear: [[415.5, 513, 122, 51], [606.5, 513, 122, 51]],
  small: [[417.5, 513, 114, 43], [604, 513, 113, 43]], big: [[413.5, 510.5, 140, 60], [607.5, 511, 140, 59]],
  droopy: [[418.5, 511.5, 122, 48], [603, 512.5, 121, 48]], cat: [[419, 511, 119, 44], [600, 510.5, 117, 44]],
};
// 💗 얼굴 좌표(512×448) ↔ 큰 그림(1024) 좌표 — 스티커 옮기기 화면 (12/17)
export const faceToDoll = (x, y) => [FACE_X + x * FACE_S, FACE_Y + y * FACE_S];
export const dollToFace = (X, Y) => [(X - FACE_X) / FACE_S, (Y - FACE_Y) / FACE_S];
// 🖌️ 직접 그리기 눈 칸 (큰 그림 1024 좌표) — 확대 그리기 화면이 손가락 자리 → 눈 칸 0~1 로 바꿀 때 (기획 42)
// brow = true: 눈썹 칸 (12/17)
export function drawEyeBoxes(outfit, brow = false) {
  const eyeId = facePart(outfit || {}, 'eyes');
  const geo = realBody() && FACE_PARTS.eyes.list[eyeId]?.white ? eyeGeo(eyeId) : null;
  return [0, 1].map((i) => {
    const b = brow ? drawBrowBox(i) : drawBox(i, geo);
    const [rx, ry, rw, rh] = b.rect;
    return { ...b, rectDoll: [FACE_X + rx * FACE_S, FACE_Y + ry * FACE_S, rw * FACE_S, rh * FACE_S], toDoll: (u, v) => { const [x, y] = b.toFace(u, v); return [FACE_X + x * FACE_S, FACE_Y + y * FACE_S]; }, fromDoll: (X, Y) => b.fromFace((X - FACE_X) / FACE_S, (Y - FACE_Y) / FACE_S), scale: FACE_S };
  });
}
const eyeGeoCache = {}; // 눈 모양마다 같은 객체 (face.js 자리 마스크 캐시 키)
function eyeGeo(id) {
  return (eyeGeoCache[EYE_BOX[id] ? id : 'normal'] ||= eyeGeo0(id));
}
function eyeGeo0(id) {
  const b = EYE_BOX[id] || EYE_BOX.normal;
  const lids = EYE_LIDS[id] || EYE_LIDS.normal;
  const pts = (a) => a.reduce((o, v, i) => (i % 2 ? o[o.length - 1].push(v) : o.push([v]), o), []);
  // 👁️ 눈꺼풀 곡선(lids: up·lo 점 목록, 눈 앞머리 → 눈꼬리)을 같이 넘김 — 라인·속눈썹·애교살·언더 섀도가 눈 모양을 따라감 (3팀 12/18)
  return b.map(([cx, cy, w, h], i) => Object.assign([(cx - FACE_X) / FACE_S, (cy - FACE_Y) / FACE_S, (w / 2 / FACE_S) * 1.03, (h / 2 / FACE_S) * 1.12], { lids: { up: pts(lids[i][0]), lo: pts(lids[i][1]) } }));
}
// 👃 코 모양별 코 자리 (얼굴 좌표: 가운데 x, 콧대 위 top, 코끝 아래 tip) — public/doll/face-nose-<id>_skin.png 그림 범위에서 잼 (3팀 12/18 "코 하이라이트·쉐딩·갸루 코가 코 자리와 안 맞음")
// 12/22 기획 50 새 코(nose-50.mjs, 코끝 몸 틀 511,566): 번진 그늘 말고 코 모양 기준 — top = 콧대·코끝 빛 위끝, tip = 코끝 빛(-3~-5)이 tip-12 에 오게
// 💧 입술 그림 자리 (얼굴 좌표 [x0, y0, x1, y1], face-lips-*_mask 불투명 칸 · basic = 몸의 입선) → face.js baseLip 윤기 자리 (기획 50, 12/22). smile = 이가 보여서 없음
const LIP_GEO = { basic: [240, 329, 272, 335], small: [234.3, 324.9, 275.4, 335.1], full: [221.8, 316.9, 287.9, 344.3], heart: [228.6, 319.2, 281.1, 340.8], pout: [234.3, 316.9, 276.5, 343.1] };
// 💄 입술 그림 위 산 립 효과 (얼굴 좌표 상자 → 몸 좌표). 그린 뒤 입술 마스크 안만 남김 (피부로 안 번짐)
function lipArtFx(mask, fx, ox, oy, s, TW, TH, W, H) {
  const { box, lip } = fx, gl = lip.gloss, glossy = gl !== 'nogloss' || lip.shape === 'glossy', deep = lip.inner === 'deep';
  if (!mask || (!glossy && !deep)) return null;
  const g = scratch(W, H), [x0, y0] = faceToDoll(box[0], box[1]), [x1, y1] = faceToDoll(box[2], box[3]);
  const w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, a = (lip.amount ?? 100) / 100;
  g.setTransform(s, 0, 0, s, ox, oy);
  const blob = (x, y, rx, ry, rgb, al) => { g.save(); g.translate(x, y); g.scale(1, ry / rx); const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx); gr.addColorStop(0, `rgba(${rgb},${al})`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill(); g.restore(); };
  if (deep) { const n = parseInt((lip.color || '#e0607e').slice(1), 16), k = 0.5, c = [16, 8, 0].map((sh, i) => Math.round(((n >> sh) & 255) * (1 - k) + [90, 10, 26][i] * k)).join(','); blob(cx, y0 + h * 0.5, w * 0.3, h * 0.34, c, 0.9 * a); }
  if (glossy) {
    // 산 글로스 = 기본 윤기(face.js baseLip)보다 확실히 반짝: 아랫입술 전체 물기 띠 + 긴 빛줄 2개 + 윗입술 빛
    blob(cx, y0 + h * 0.7, w * 0.42, h * 0.24, '255,255,255', 0.42);
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.beginPath(); g.ellipse(cx - w * 0.1, y0 + h * 0.71, w * 0.2, h * 0.075 + 0.8, -0.1, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(cx + w * 0.2, y0 + h * 0.68, w * 0.06, h * 0.05 + 0.5, 0.2, 0, Math.PI * 2); g.fill();
    blob(cx + w * 0.17, y0 + h * 0.27, w * 0.1, h * 0.09, '255,255,255', 0.9);
    blob(cx - w * 0.2, y0 + h * 0.3, w * 0.07, h * 0.06, '255,255,255', 0.7);
  }
  if (gl === 'pearlgloss' || gl === 'gglitter') {
    let r = 17; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 12; i++) {
      const x = x0 + w * (0.15 + rnd() * 0.7), y = y0 + h * (0.2 + rnd() * 0.65);
      if (gl === 'gglitter' && i % 2 === 0) { const R = 3.2; g.fillStyle = '#fff6c4'; g.beginPath(); for (let k = 0; k < 8; k++) { const rr = k % 2 ? R * 0.32 : R, an = (k * Math.PI) / 4; g.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); } g.closePath(); g.fill(); }
      else { g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(x, y, 1.3, 0, Math.PI * 2); g.fill(); }
    }
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'destination-in'; g.drawImage(mask, ox, oy, TW, TH);
  return g.canvas;
}
const overBox = (b, k) => { if (!b || k === 1) return b; const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2; return [cx + (b[0] - cx) * k, cy + (b[1] - cy) * k, cx + (b[2] - cx) * k, cy + (b[3] - cy) * k]; };
// 💄 입술 그림 5종 테두리 (기획 50 3장, 관리자팀 12/22 "두꺼운 검은 선이 스티커 같음"): 선을 양쪽 1px 씩(큰 그림 기준) 깎아 절반쯤으로,
//   색 = 립 색을 어둡게(같은 계열), 깎인 안쪽 틈은 립 색으로 메움(입 크기 그대로), 입꼬리 동그란 끝도 같이 가늘어짐. 이(흰색)는 그대로
const lipLineCache = new Map();
function lipLine(fixed, mask, color, TW, TH) {
  const key = `${fixed.src}|${color}|${TW}`;
  if (lipLineCache.has(key)) return lipLineCache.get(key);
  const mk = () => { const c = document.createElement('canvas'); c.width = TW; c.height = TH; return c; };
  const sx = TW / BIG.w, x0 = Math.floor(440 * sx), y0 = Math.floor(560 * TH / BIG.h), w = Math.ceil(150 * sx), h = Math.ceil(90 * TH / BIG.h);
  const src = mk(), sg = src.getContext('2d'); sg.drawImage(fixed, 0, 0, TW, TH);
  const d = sg.getImageData(x0, y0, w, h).data;
  const n = parseInt(color.slice(1), 16), lc = [(n >> 16) & 255, (n >> 8) & 255, n & 255], dk = lc.map((v) => Math.round(v * 0.42));
  // 선(어두운 곳)·이(밝은 곳) 나눔 — 선은 진하기(0~1)를 알파로
  const L = new ImageData(w, h), T = new ImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const p = i * 4, lum = (d[p] + d[p + 1] + d[p + 2]) / 3, a = d[p + 3] / 255, dark = Math.max(0, Math.min(1, (190 - lum) / 110));
    L.data[p] = dk[0]; L.data[p + 1] = dk[1]; L.data[p + 2] = dk[2]; L.data[p + 3] = Math.round(255 * a * dark);
    if (lum >= 150) { T.data[p] = d[p]; T.data[p + 1] = d[p + 1]; T.data[p + 2] = d[p + 2]; T.data[p + 3] = Math.round(255 * a * (1 - dark)); }
  }
  // 가늘게: 흐린 뒤 진한 가운데만 남김 (가장자리는 매끈)
  const lc1 = mk(), l1 = lc1.getContext('2d'); l1.putImageData(L, x0, y0);
  const lc2 = mk(), l2 = lc2.getContext('2d'); l2.filter = `blur(${(1.1 * Math.max(sx, 0.5)).toFixed(2)}px)`; l2.drawImage(lc1, 0, 0); l2.filter = 'none';
  const B = l2.getImageData(x0, y0, w, h);
  for (let i = 3; i < B.data.length; i += 4) { const v = B.data[i] / 255; B.data[i] = Math.round(255 * Math.max(0, Math.min(1, (v - 0.52) / 0.2))); B.data[i - 3] = dk[0]; B.data[i - 2] = dk[1]; B.data[i - 1] = dk[2]; }
  const out = mk(), o = out.getContext('2d');
  // 깎인 안쪽 틈 메우기: 립 색(마스크 모양)·이를 2px 넓혀 밑에 깔기
  const grow = (img) => { const k = 2 * Math.max(sx, 0.5); for (let a = 0; a < 8; a++) o.drawImage(img, Math.cos(a * Math.PI / 4) * k, Math.sin(a * Math.PI / 4) * k); o.drawImage(img, 0, 0); };
  if (mask) { const mc = mk(), mg = mc.getContext('2d'); mg.drawImage(mask, 0, 0, TW, TH); mg.globalCompositeOperation = 'source-in'; mg.fillStyle = `rgb(${lc.map((v) => Math.round(v * 0.9)).join(',')})`; mg.fillRect(0, 0, TW, TH); grow(mc); o.globalCompositeOperation = 'destination-out'; o.drawImage(mask, 0, 0, TW, TH); o.globalCompositeOperation = 'source-over'; } // 원래 립 자리(그늘·글로스)는 안 덮고 틈만
  const tc = mk(); tc.getContext('2d').putImageData(T, x0, y0); grow(tc);
  const lc3 = mk(); lc3.getContext('2d').putImageData(B, x0, y0); o.drawImage(lc3, 0, 0);
  if (lipLineCache.size > 24) lipLineCache.delete(lipLineCache.keys().next().value);
  lipLineCache.set(key, out);
  return out;
}
const NOSE_GEO = { dot: { x: 254.9, top: 277, tip: 292 }, small: { x: 254.9, top: 256.5, tip: 292 }, button: { x: 254.9, top: 275.4, tip: 291 }, line: { x: 254.9, top: 208.6, tip: 292 }, upturn: { x: 254.9, top: 249.6, tip: 290 }, sharp: { x: 254.9, top: 197.2, tip: 292 } };
// 🙂 얼굴 윤곽 마스크 (큰 그림 1024 틀): 얼굴형마다 맨몸 그림에서 볼 자리부터 피부색을 채워 나가 줄마다 왼끝~오른끝을 칠함 (귀·목·배경 제외)
//   메이크업(블러셔·쉐딩·하이라이터 등)이 얼굴 밖·귀까지 칠해지던 것 → 얼굴 그림 단계는 이 안에서만 (3팀 12/18)
const faceMasks = {};
function faceMaskOf(shape) {
  return (faceMasks[shape] ||= (async () => {
    const c = document.createElement('canvas');
    c.width = BIG.w; c.height = BIG.h;
    await renderDoll(c, { skin: '#f6c7a8', faceShape: shape }, { size: 'big', only: ['body'] });
    const W = c.width, d = c.getContext('2d').getImageData(0, 0, W, c.height).data;
    const ok = (x, y) => { const p = (y * W + x) * 4; return d[p + 3] > 200 && Math.abs(d[p] - 246) + Math.abs(d[p + 1] - 199) + Math.abs(d[p + 2] - 168) < 70; };
    const [cx] = faceToDoll(256, 0).map(Math.round), off = Math.round(40 * FACE_S);
    const y0 = Math.round(FACE_Y + 100 * FACE_S);
    let y1 = Math.round(FACE_Y + 360 * FACE_S); // 턱 끝: 입 아래에서 가운데 줄을 따라 내려가 얼굴 윤곽선을 만날 때까지
    while (y1 < c.height - 1 && ok(cx, y1 + 1)) y1++;
    const lo = new Int32Array(c.height).fill(W), hi = new Int32Array(c.height).fill(-1);
    for (let y = y0; y <= y1; y++) {
      // 줄마다 볼(가운데 ±40)에서 바깥으로 피부가 끝나는 곳 = 얼굴 윤곽선 (귀는 윤곽선 밖이라 안 들어감)
      if (!ok(cx - off, y) || !ok(cx + off, y)) continue;
      let a = cx - off, b = cx + off;
      while (a > 0 && ok(a - 1, y)) a--;
      while (b < W - 1 && ok(b + 1, y)) b++;
      lo[y] = a; hi[y] = b;
    }
    const m = document.createElement('canvas');
    m.width = W; m.height = c.height;
    const g = m.getContext('2d');
    g.fillStyle = '#fff';
    for (let y = y0; y <= y1; y++) if (hi[y] >= lo[y]) g.fillRect(lo[y] - 1, y, hi[y] - lo[y] + 3, 1);
    const yc = Math.round(FACE_Y + 300 * FACE_S); // 볼 높이(face.js CHEEK_Y) 얼굴 반폭 → 블러셔·옆선 자리 비율 (기획 48 R5)
    if (hi[yc] >= lo[yc]) m.half = (hi[yc] - lo[yc]) / 2 / FACE_S;
    return m;
  })());
}

// 👀 큰 눈: 얼굴 캔버스에서 눈 둘레(눈썹 아래 ~ 애교살)만 잘라 눈 가운데 기준 EYE_ZOOM 배로 다시 그림
const EYE_ZOOM = 1.55; // 실제 기본 몸의 큰 눈 크기에 맞춤
function bigEyes(ctx, fc, s, ox, oy) {
  const k = fc.width / FW; // 얼굴 캔버스 배율 (큰 그림 2, 작은 그림 1)
  for (const [ex, tx] of [[142, EYES.L[0]], [370, EYES.R[0]]]) {
    const sx = ex - 62, sy = 150, sw = 124, sh = 132; // 얼굴 좌표 (눈 가운데 y=220)
    const dw = sw * FACE_S * EYE_ZOOM, dh = sh * FACE_S * EYE_ZOOM;
    const dx = tx - (ex - sx) * FACE_S * EYE_ZOOM, dy = EYES.L[1] - (220 - sy) * FACE_S * EYE_ZOOM;
    ctx.drawImage(fc, sx * k, sy * k, sw * k, sh * k, ox + dx * s, oy + dy * s, dw * s, dh * s);
  }
}

// ✨ 별 반짝 눈: 렌즈 안 왼쪽 위에 흰 별 (시트 v1). 윙크면 왼눈만
function starEyes(ctx, s, ox, oy, wink, iris) {
  const ir = iris || { dx: 0, dy: 0, k: 1 };
  const star = (x, y, r) => {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 ? r * 0.38 : r;
      ctx.lineTo(ox + (x + Math.cos(a) * rr) * s, oy + (y + Math.sin(a) * rr) * s);
    }
    ctx.closePath();
    ctx.fill();
  };
  ctx.fillStyle = '#ffffff';
  for (const [k, [x, y]] of [EYES.L, EYES.R].entries()) {
    if (wink && k === 1) continue;
    const cx = x + (ir.dx + (ir.mx || 0) * (k ? -1 : 1)) * FACE_S, cy = y + ir.dy * FACE_S;
    star(cx - 12 * ir.k, cy - 6 * ir.k, 19 * ir.k);
    star(cx + 15 * ir.k, cy + 22 * ir.k, 8 * ir.k);
  }
}

// 👕 뒷모습 옷: 앞 무늬를 지운 판 — 같은 모양(알파) 안을 흐린 칠로 채움 (색·큰 명암은 남고 작은 무늬·글자는 사라짐)
const BACK_CLOTH = new Set(['top', 'bottom', 'dress', 'shoes', 'legs']);
// 🎩 뒤에서도 보이는 머리 장식 (제작자 12/14 뒷모습): 모자·귀마개·머리띠는 뒤로 돌아도 있어야 함 → 앞 그림 그대로 (모자 빨간 몸통·사슴뿔이 칠 판에 있어서 무늬 빼기 하면 사라짐)
//  핀·클립·리본처럼 앞머리 쪽에만 붙는 건 뒤에선 안 보임
const BACK_ACC = new Set(['santa_hat', 'knit_beanie', 'cat_ears', 'fur_earmuff', 'rudolph_band', 'headband_pearl', 'tiara_heart', 'bandana']);
function scratch(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d');
}
// 옷 판 안쪽에 갇힌 투명 구멍(앞 무늬 자리)을 옷 평균색으로 채움 — 바깥과 이어진 빈 곳(팔·다리 사이)은 그대로
// 👕 뒷모습용: 옷 바탕이 고정 색 그림(fixed)인 옷인지 — fixed 가 염색 마스크보다 넓으면 그 평균색 (12/15 전수 검수: 뒤에서 산타 크롭·호피 티·검정 원피스가 사라지거나 회색이었음)
const FAB = new WeakMap();
function fabricOf(fixed, mask) {
  if (FAB.has(fixed)) return FAB.get(fixed);
  const W = 128, H = 192, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true });
  const stat = (img) => {
    x.clearRect(0, 0, W, H);
    if (!img) return { n: 0 };
    x.drawImage(img, 0, 0, W, H);
    const d = x.getImageData(0, 0, W, H).data;
    // 🎨 평균색 대신 가장 많은 색 (3팀 12/18 전수 검수: 핫핑크 코트 + 검은 퍼 → 평균 = 자주색 뒷모습) — 선·검은 퍼 같은 아주 어두운 칸은 옷 대부분이 어두울 때만 셈
    let n = 0, dark = 0;
    const hist = new Map();
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] <= 128) continue;
      n++;
      const lum = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
      const k = ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4);
      const e = hist.get(k) || { c: 0, r: 0, g: 0, b: 0, dark: lum < 45 };
      e.c++; e.r += d[i]; e.g += d[i + 1]; e.b += d[i + 2];
      hist.set(k, e);
      if (lum < 45) dark++;
    }
    const useDark = dark > n * 0.6;
    let best = null;
    for (const e of hist.values()) if ((useDark || !e.dark) && (!best || e.c > best.c)) best = e;
    return { n, best };
  };
  const f = stat(fixed), m = stat(mask);
  const out = f.n > 200 && f.n > m.n * 0.8 && f.best ? `rgb(${Math.round(f.best.r / f.best.c)},${Math.round(f.best.g / f.best.c)},${Math.round(f.best.b / f.best.c)})` : null;
  FAB.set(fixed, out);
  return out;
}
let _s2 = null;
function scratch2(w, h) {
  if (!_s2) _s2 = document.createElement('canvas');
  _s2.width = w; _s2.height = h; // 크기 지정 = 지움
  const x = _s2.getContext('2d');
  x.globalCompositeOperation = 'source-over';
  return x;
}
// 🎀 고정 색 그림을 다른 색으로 (명암은 그대로, 밝기 조금 올림)
function recolorImg(img, color, w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.drawImage(img, 0, 0, w, h);
  x.globalCompositeOperation = 'color';
  x.fillStyle = color;
  x.fillRect(0, 0, w, h);
  x.globalCompositeOperation = 'destination-in';
  x.drawImage(img, 0, 0, w, h);
  return c;
}
function fillHoles(x) {
  const { width: w, height: h } = x.canvas;
  const img = x.getImageData(0, 0, w, h), d = img.data;
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
  if (!n) return;
  r /= n; g /= n; b /= n;
  const out = new Uint8Array(w * h); // 1 = 바깥에서 닿는 빈 곳
  const q = new Int32Array(w * h);
  let qh = 0, qt = 0;
  const push = (p) => { if (!out[p] && d[p * 4 + 3] < 40) { out[p] = 1; q[qt++] = p; } };
  for (let X = 0; X < w; X++) { push(X); push((h - 1) * w + X); }
  for (let Y = 0; Y < h; Y++) { push(Y * w); push(Y * w + w - 1); }
  while (qh < qt) {
    const p = q[qh++], X = p % w;
    if (X > 0) push(p - 1);
    if (X < w - 1) push(p + 1);
    if (p >= w) push(p - w);
    if (p < w * (h - 1)) push(p + w);
  }
  let any = false;
  for (let p = 0; p < w * h; p++) {
    const a = d[p * 4 + 3];
    if (out[p] || a >= 250) continue;
    const k = a / 255; // 반투명 가장자리는 섞기
    d[p * 4] = d[p * 4] * k + r * (1 - k);
    d[p * 4 + 1] = d[p * 4 + 1] * k + g * (1 - k);
    d[p * 4 + 2] = d[p * 4 + 2] * k + b * (1 - k);
    d[p * 4 + 3] = 255;
    any = true;
  }
  if (any) x.putImageData(img, 0, 0);
}
// 👟 뒷모습 신발 (제작자 12/14 "뒤로 걸을 때 신발이 앞을 봄"): 앞 그림의 리본·끈·앞코 선(마스크 명암)이 남아 앞을 보는 것 같음
//  → 신발 모양 안을 신발 평균색 한 가지로 칠하고 아래쪽(뒤꿈치·밑창)만 조금 어둡게. 뒤 그림이 오면 그걸로 바꿈
function flatShoe(x) {
  const { width: w, height: h } = x.canvas;
  const img = x.getImageData(0, 0, w, h), d = img.data;
  let r = 0, g = 0, b = 0, n = 0, y0 = h, y1 = 0;
  for (let p = 0; p < w * h; p++) if (d[p * 4 + 3] > 200) { r += d[p * 4]; g += d[p * 4 + 1]; b += d[p * 4 + 2]; n++; const y = (p / w) | 0; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (!n) return;
  // 앞 그림 선 자리(바깥과 이어진 가는 틈)도 메움: 줄마다 짧은 빈칸(폭의 2.5% 이하)을 채움 — 두 발 사이처럼 넓은 틈은 그대로
  const gap = Math.max(3, Math.round(w * 0.025));
  for (let y = y0; y <= y1; y++) {
    let last = -1;
    for (let X = 0; X < w; X++) {
      const p = (y * w + X) * 4;
      if (d[p + 3] > 160) {
        if (last >= 0 && X - last > 1 && X - last <= gap) for (let k = last + 1; k < X; k++) d[(y * w + k) * 4 + 3] = 255;
        last = X;
      }
    }
  }
  x.putImageData(img, 0, 0);
  x.save();
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = `rgb(${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)})`;
  x.fillRect(0, 0, w, h);
  x.globalCompositeOperation = 'source-atop';
  const gr = x.createLinearGradient(0, y0 + (y1 - y0) * 0.55, 0, y1);
  gr.addColorStop(0, 'rgba(0,0,0,0)');
  gr.addColorStop(0.8, 'rgba(0,0,0,0.18)');
  gr.addColorStop(1, 'rgba(0,0,0,0.38)');
  x.fillStyle = gr;
  x.fillRect(0, y0, w, y1 - y0 + 1);
  x.restore();
}
// 모양을 r 만큼 안쪽으로 깎은 판 (8방향으로 옮긴 모양끼리 겹치는 곳만 남김)
function erode(src, r) {
  const x = scratch(src.width, src.height);
  x.drawImage(src, 0, 0);
  x.globalCompositeOperation = 'destination-in';
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    x.drawImage(src, Math.cos(a) * r, Math.sin(a) * r);
  }
  return x.canvas;
}

// canvas 에 그리기. size 'big'(1024×1536) | 'small'(256×256). 레이어 이미지는 처음 한 번 불러옴(비동기)
export async function renderDoll(canvas, outfit, { size = 'big', dir = 'front', frame = 'stand', expr, only = null, zoom = false } = {}) {
  // 51 새 아바타 (test · ?a51=1 에서만, avatar51Flag.js) — 꺼져 있으면 아래 지금 그림 그대로, 새 파일 · 그림도 안 불러옴. 칸만 그리기(only)는 지금 그림 (썸네일 등)
  if (A51 && !only) {
    try { const m = await (p51 ||= import('./paperdoll51.js')); await m.renderDoll51(canvas, outfit, { size, dir, frame, expr, zoom }); return; }
    catch (e) { p51 = null; console.warn('[a51] 새 아바타 그리기 실패 → 지금 그림으로', e); } // 빈 그림으로 남지 않게 아래 지금 그림으로 이어 감
  }
  // 💅 큐빅 네일(만들기 소품, acc): 머리 장식 도형 대신 손톱 그림(라인스톤 아트)으로 — 메이크업 네일을 안 했을 때만 (12/15)
  if (outfit?.acc?.id === 'gem_nail') {
    const n = outfit.makeup?.nail;
    outfit = { ...outfit, acc: null, makeup: n?.shape && n.shape !== 'none' ? outfit.makeup : { ...(outfit.makeup || {}), nail: { shape: 'round', color: '#8fe8ff', art: 'rhinestone', len: 'short', artc: 'silver' } } };
  }
  expr = exprOf(outfit, expr);
  const big = size === 'big';
  const W = canvas.width, H = canvas.height;
  // 큰 그림 좌표 → 이 캔버스 (작은 그림 = 1/6, 기준점 (512,1480) → (128,240))
  const s = big ? W / BIG.w : W / SMALL.w / 6;
  const ox = big ? 0 : SMALL.foot[0] * (W / SMALL.w) - BIG.foot[0] * s;
  const oy = big ? 0 : SMALL.foot[1] * (W / SMALL.w) - BIG.foot[1] * s;
  const layers = layersOf(outfit, { dir, frame, expr }).filter((l) => !only || only.includes(l.name));
  // 💉 얼굴형 (기획 23 F-1 그림): 실제 그림 몸 정면이면 몸의 머리 아래쪽 띠를 그 얼굴형 그림으로 바꿔 끼움 ('동글' = 기본 몸 그대로)
  const fr = dir === 'front' && realBody() && FACE_RECT[outfit?.faceShape];
  const bodyL = layers.find((l) => l.name === 'body');
  const bodyErase = (await Promise.all((bodyL?.erase || []).map(loadSvg))).filter(Boolean);
  const facePatch = fr && layers.some((l) => l.name === 'body') ? { rect: fr, skin: await loadSvg(`/doll/face_${outfit.faceShape}_mask.png`), fixed: await loadSvg(`/doll/face_${outfit.faceShape}_fixed.png`) } : null;
  const imgs = await Promise.all(layers.map(async (l) => (l.part ? { mask: await loadSvg(l.part.mask), mask2: await loadSvg(l.part.mask2), skin: await loadSvg(l.part.skin), line: await loadSvg(l.part.line), fixed: await loadSvg(l.part.fixed), clip: await loadSvg(l.part.clip), irisFixed: await loadSvg(l.part.irisFixed), trim: await loadSvg(l.part.trim),
    ...(l.pattern ? { pat: await loadSvg(`/doll/pattern-${l.pattern}.png`) } : {}),
    ...(zoom && big && l.zoom ? { zoomMask: await loadSvg(`/doll/face_zoom_${l.zoom}_mask.png`), zoomFixed: await loadSvg(`/doll/face_zoom_${l.zoom}_fixed.png`), zoomCut: await loadSvg(`/doll/face_zoom_${l.zoom}_cut.png`) } : {}) } : null)));
  let armGap = null; // 소매·몸통 사이 빈틈 (몸 + 그 옷의 맨살에서 지움)
  const gapCut = (l, tk) => { if (armGap?.layer === l) { const kx = tk.getContext('2d'); kx.globalCompositeOperation = 'destination-out'; kx.drawImage(armGap.mask, 0, 0, tk.width, tk.height); kx.globalCompositeOperation = 'source-over'; } return tk; };
  if (bodyL?.armErase) {
    const ck = layers.find((l) => (l.name === 'dress' || l.name === 'top') && l.part);
    const ix = layers.indexOf(ck), cim = imgs[ix], bp = bodyL.part;
    if (cim) { armGap = { layer: ck, mask: armMaskOf(dir, await Promise.all([bp.skin, bp.fixed].map(loadSvg)), [cim.mask, cim.fixed], cim.skin, `${dir}:${ck.part.fixed || ck.part.mask}`) }; bodyErase.push(armGap.mask); }
  }
  const lensMk = withDefault(outfit?.makeup).lens;
  const lensImg = layers.some((l) => l.name === 'eyes') && (expr === 'basic' || expr === 'wink') && lensDesignUrl(lensMk.shape)
    ? { design: await loadSvg(lensDesignUrl(lensMk.shape)), hl: await loadSvg('/doll/eyes_basic_hl.png') } : null;
  const irisHl = layers.some((l) => l.iris?.clean) ? await loadSvg('/doll/eyes_basic_hl.png') : null; // 새 눈: 윗부분 그늘 위에 반짝임 다시 (12/14)
  const faceMask = dir === 'front' && realBody() && layers.some((l) => l.clipFace) ? await faceMaskOf(FACE_RECT[outfit?.faceShape] ? outfit.faceShape : 'round') : null;
  const skin = outfit?.skin || '#f6c7a8';
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const TW = Math.round(BIG.w * s), TH = Math.round(BIG.h * s);
  await faceArtReady(outfit?.makeup); // 스티커·주얼 그림 (drawFace 는 동기)
  if (big && dir === 'front' && outfit?.makeup?.nail?.shape && outfit.makeup.nail.shape !== 'none') await nailArtReady(); // 인형 손 손톱 (N-1 마스크·N-2 아트)
  const drawLayer = (l, i) => {
    if (l.name === 'face') {
      // 실제 그림: 웃는 눈 그림(E2)엔 입이 그려져 있어서 그땐 색 립(기본 '라인' 아닐 때)만. 기본·윙크 그림엔 입이 없어 립을 늘 그림
      const stages = l.stages && (expr === 'smile' && withDefault(outfit?.makeup).lip.shape === 'basic' ? l.stages.filter((x) => x !== 'lip') : l.stages);
      const fc = faceCanvas(outfit?.makeup, big, expr, stages, l.iris, l.eye, l.nose, { lips: l.lips, skin: outfit?.skin || '#f6c7a8', faceHalf: faceMask?.half });
      if (faceMask && l.clipFace) {
        const t = (faceClipCanvas ||= document.createElement('canvas'));
        if (t.width !== W || t.height !== H) { t.width = W; t.height = H; }
        const tc = t.getContext('2d');
        tc.clearRect(0, 0, W, H);
        tc.drawImage(fc, ox + FACE_X * s, oy + FACE_Y * s, FW * FACE_S * s, FH * FACE_S * s);
        tc.globalCompositeOperation = 'destination-in';
        tc.drawImage(faceMask, ox, oy, TW, TH);
        tc.globalCompositeOperation = 'source-over';
        ctx.drawImage(t, 0, 0);
      } else ctx.drawImage(fc, ox + FACE_X * s, oy + FACE_Y * s, FW * FACE_S * s, FH * FACE_S * s);
      if (!l.stages) {
        bigEyes(ctx, fc, s, ox, oy);
        if (expr !== 'smile') starEyes(ctx, s, ox, oy, expr === 'wink');
      }
      return;
    }
    const im = imgs[i];
    if (!im) return;
    if (l.name === 'body' && (facePatch?.skin || bodyErase.length)) {
      // 몸을 따로 그린 뒤 얼굴형 띠 자리만 지우고 패치(같은 피부색 곱하기 + 선)를 끼움 — 앞·뒷머리는 그대로 (턱만 바뀌어 머리와 안 겹침)
      // 상의 지우개: 기본 몸의 흰 티가 좁은 상의 밖으로 삐져나오는 곳을 몸에서만 지움 (뒷머리는 그대로)
      const tmp = document.createElement('canvas');
      tmp.width = canvas.width;
      tmp.height = canvas.height;
      const tc = tmp.getContext('2d');
      if (im.skin) tc.drawImage(tint(im.skin, skin, TW, TH), ox, oy);
      if (im.fixed) tc.drawImage(im.fixed, ox, oy, TW, TH);
      // 지우개를 사방 2px(1024 틀) 넓혀 씀: 기본 티 소매 테두리의 흐린 가장자리가 지우개 밖에 남아 팔 옆에 옛 소매 선이 떠 보였음 (3팀 12/18 옷 전수 검수 — 슬립·벨벳 등)
      //   손(손가락 선)은 넓히면 틈이 나서 손 자리만 원래 지우개 그대로
      if (bodyErase.length) {
        const r = 2 * s, g2 = document.createElement('canvas');
        g2.width = tmp.width; g2.height = tmp.height;
        const gx = g2.getContext('2d');
        for (const er of bodyErase) for (const [dx, dy] of ERASE_GROW) gx.drawImage(er, ox + dx * r, oy + dy * r, TW, TH);
        for (const [hx, hy, hw, hh] of HAND_BOX) gx.clearRect(ox + hx * s, oy + hy * s, hw * s, hh * s);
        tc.globalCompositeOperation = 'destination-out';
        for (const er of bodyErase) tc.drawImage(er, ox, oy, TW, TH);
        tc.drawImage(g2, 0, 0);
        tc.globalCompositeOperation = 'source-over';
      }
      if (facePatch?.skin) {
      const [rx, ry, rw, rh] = facePatch.rect, px = ox + rx * s, py = oy + ry * s, pw = Math.max(1, Math.round(rw * s)), ph = Math.max(1, Math.round(rh * s));
      tc.clearRect(px, py, pw, ph);
      tc.drawImage(tint(facePatch.skin, skin, pw, ph), px, py);
      if (facePatch.fixed) tc.drawImage(facePatch.fixed, px, py, pw, ph);
      }
      ctx.drawImage(tmp, 0, 0);
      return;
    }
    // 👕 뒷모습 옷 (제작자 12/14 "NPC 가 뒤돌면 머리만 돌고 몸은 앞면"): 옷 뒤 그림이 아직 없어 앞 그림을 쓰는데,
    //  앞 무늬(하트·글자·단추·리본)가 그대로 보이면 앞을 보는 것 같음 → 뒤에선 무늬 칠·무늬 선을 빼고 옷 바탕색 + 바깥 테두리만 (머리·몸·옷이 같이 뒤로 돈 모습)
    const backCloth = dir === 'back' && BACK_CLOTH.has(l.name) && !l.part?.backArt; // 43번 뒷모습 그림이 있으면 그대로
    const zcut = !!(im.zoomMask && im.zoomCut); // 확대 앞머리 자르개는 앞머리만 지워야 해서 따로 그림
        const lover = l.name === 'lips' && l.over > 1; // 💄 오버립
    const dctx = backCloth || zcut || lover ? scratch(canvas.width, canvas.height) : ctx;
    if (im.skin) {
      const tk = gapCut(l, tint(im.skin, skin, TW, TH));
      if (l.skinBottom) { const h = Math.min(TH, Math.round(l.skinBottom * s)); if (h > 0) dctx.drawImage(tk, 0, 0, TW, h, ox, oy, TW, h); } // 👢 롱부츠 위로 맨다리 안 그림
      else dctx.drawImage(tk, ox, oy);
    }
    if (im.mask && l.iris) {
      // 눈 모양 홍채: 기본 홍채를 눈마다 모양 자리로 옮김 (얼굴 좌표 dx·dy → 그림 좌표 FACE_S, 크기 k)
      // 눈 그림 안쪽(clip)으로만 보이게 따로 그린 뒤 잘라서 얹음
      // 기본 눈 홍채 = 렌즈 색(mask) + 동공·윗부분·반짝임(fixed) → 홍채 원(반지름 IRIS_R)만 잘라 옮김
      const t = document.createElement('canvas');
      t.width = TW; t.height = TH;
      const tx = t.getContext('2d');
      // 👁️ 기획 50 3장 기본 눈동자 (3팀 12/22): 렌즈 안 낀 눈(기본 렌즈)만 — 그림 홍채의 점점이 깨진 얼룩 대신 코드로 그린 부드러운 홍채
      //   위 진하고 아래 밝은 그라데이션 + 아래 반달 빛 + 같은 자리 동공. 색·크기·자르는 원은 그대로, 반짝임(irisHl)은 아래에서 그대로 얹음
      const plainIris = l.iris.clean && !lensImg?.design && lensMk.shape === 'basic' && (l.color || '#3a2a33').toLowerCase() === '#3a2a33' && lensMk.ring === 'noring' && (lensMk.big || 'n') === 'n';
      if (plainIris) drawPlainIris(tx, l.color || '#3a2a33', TW, TH);
      else { tx.drawImage(tint(im.mask, l.color || '#ffffff', TW, TH), 0, 0); if (im.irisFixed) tx.drawImage(im.irisFixed, 0, 0, TW, TH); }
      if (im.irisFixed && !lensImg?.design && !plainIris) {
        // 🎨 디자인 없는 렌즈: 기본 홍채 그림 윗부분(갈색 그늘)도 렌즈 색으로 — 명암은 그대로, 색만 (제작자 12/15 '렌즈 색이 아래만')
        tx.save();
        tx.globalCompositeOperation = 'color';
        tx.fillStyle = l.color || '#3a2a33';
        tx.beginPath();
        for (const [cx, cy] of IRIS_AT) { tx.moveTo((cx + IRIS_R) * TW / BIG.w, cy * TH / BIG.h); tx.ellipse(cx * TW / BIG.w, cy * TH / BIG.h, IRIS_R * TW / BIG.w, IRIS_R * TH / BIG.h, 0, 0, Math.PI * 2); }
        tx.fill();
        tx.restore();
      }
      if (lensImg?.design) tx.drawImage(lensLayer(TW, TH, lensImg.design, lensImg.hl, l.color || '#3a2a33', false), 0, 0); // 👁️ 렌즈 디자인도 같이 옮김
      if (l.iris.clean) {
        // 새 눈(흰자 칠한 아몬드형, 12/13): 기본 홍채 윗부분엔 기본 눈의 윗눈꺼풀 선·흰자 틈이 섞여 있음 → 진한 홍채색 그라데이션으로 덮어 깨끗한 '윗부분 그늘'로
        const hex = (l.color || '#3a2a33').replace('#', ''), n = parseInt(hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex, 16);
        const dk = `rgb(${Math.round(((n >> 16) & 255) * 0.3 + 40 * 0.7)},${Math.round(((n >> 8) & 255) * 0.3 + 18 * 0.7)},${Math.round((n & 255) * 0.3 + 30 * 0.7)})`;
        const gy = (y) => (y * TH) / BIG.h;
        const gr = tx.createLinearGradient(0, gy(466), 0, gy(486));
        gr.addColorStop(0, dk);
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        tx.fillStyle = dk;
        tx.fillRect(0, gy(440), TW, gy(466) - gy(440));
        tx.fillStyle = gr;
        tx.fillRect(0, gy(466), TW, gy(486) - gy(466));
        if (irisHl && !lensImg?.design) tx.drawImage(irisHl, 0, 0, TW, TH); // 그늘에 반쯤 덮이던 반짝임을 위로 (렌즈 디자인은 lensLayer 가 이미 얹음)
      }
      // ⭕ 렌즈 테두리: 홍채 원 안쪽 가장자리에 그림 → 아래에서 홍채와 같이 옮기고 눈 모양(clip)으로 잘림 = 눈꺼풀·피부 위로 안 나감
      if (lensMk.ring === 'thin' || lensMk.ring === 'dark') {
        const IRr = (l.iris.clean ? IRIS_R * CLEAN_R : IRIS_R) * TW / BIG.w, lw = (lensMk.ring === 'dark' ? 5 : 2.6) * TW / BIG.w;
        tx.strokeStyle = lensMk.ring === 'dark' ? '#140e16' : 'rgba(20,14,22,0.6)';
        tx.lineWidth = lw;
        for (const [cx, cy] of IRIS_AT) { tx.beginPath(); tx.arc(cx * TW / BIG.w, cy * TH / BIG.h, IRr - lw / 2, 0, Math.PI * 2); tx.stroke(); }
      }
      tx.globalCompositeOperation = 'destination-in';
      tx.fillStyle = '#000'; // 잘라내기는 불투명으로 (위 그라데이션 채우기가 남아 있으면 아래쪽이 지워짐)
      tx.beginPath();
      const IR = l.iris.clean ? IRIS_R * CLEAN_R : IRIS_R; // 새 눈: 기본 홍채 가장자리에 섞인 기본 눈 테두리·흰자를 빼고 안쪽만 (크기는 k 에서 1/CLEAN_R 배)
      for (const [cx, cy] of IRIS_AT) { tx.moveTo((cx + IR) * TW / BIG.w, cy * TH / BIG.h); tx.ellipse(cx * TW / BIG.w, cy * TH / BIG.h, IR * TW / BIG.w, IR * TH / BIG.h, 0, 0, Math.PI * 2); }
      tx.fill();
      const ic = document.createElement('canvas');
      ic.width = canvas.width; ic.height = canvas.height;
      const ix = ic.getContext('2d');
      for (const [i, [ex, ey]] of [EYES.L, EYES.R].entries()) {
        const half = 110, sx = ex - half, sy = ey - half, k = (l.iris.k / (l.iris.clean ? CLEAN_R : 1)) * (LENS_K[lensMk.big] || 1); // 📏 렌즈 크기: 홍채를 키움 (눈 모양 밖은 clip 으로 잘림)
        const cx = ex + (l.iris.dx + (l.iris.mx || 0) * (i ? -1 : 1)) * FACE_S, cy = ey + l.iris.dy * FACE_S;
        ix.drawImage(t, sx * (t.width / BIG.w), sy * (t.height / BIG.h), half * 2 * (t.width / BIG.w), half * 2 * (t.height / BIG.h),
          ox + (cx - half * k) * s, oy + (cy - half * k) * s, half * 2 * k * s, half * 2 * k * s);
      }
      if (im.clip) { ix.globalCompositeOperation = 'destination-in'; ix.drawImage(im.clip, ox, oy, TW, TH); }
      ctx.drawImage(ic, 0, 0);
    } else if (im.mask && im.pat) dctx.drawImage(tintPattern(im.mask, im.pat, TW, TH, big ? 1 : 1.8), ox, oy); // 🐆 무늬
    else if (im.mask) dctx.drawImage(l.name === 'hairBack' || l.name === 'hairFront' ? tintHair(im.mask, l.color || '#ffffff', TW, TH, im.trim) : tint(im.mask, l.color || '#ffffff', TW, TH), ox, oy);
    if (im.mask2) dctx.drawImage(tint(im.mask2, l.color2 || '#ffffff', TW, TH), ox, oy);
    if (l.lipFx) { const fx = lipArtFx(im.mask, l.lipFx, ox, oy, s, TW, TH, canvas.width, canvas.height); if (fx) dctx.drawImage(fx, 0, 0); }
    if (im.fixed && !(l.iris && im.irisFixed) && !backCloth) {
      if (l.name === 'lips') dctx.drawImage(lipLine(im.fixed, im.mask, l.color || '#e0607e', TW, TH), ox, oy); // 💄 가는 립 색 테두리 (기획 50)
      else dctx.drawImage(l.recolor ? recolorImg(im.fixed, l.recolor, TW, TH) : im.fixed, ox, oy, TW, TH);
    }
    if (zcut) { dctx.globalCompositeOperation = 'destination-out'; dctx.drawImage(im.zoomCut, ox, oy, TW, TH); dctx.globalCompositeOperation = 'source-over'; } // 확대 앞머리 선 안쪽에 비죽 나온 지금 앞머리 가장자리 지움
    if (im.zoomMask) { dctx.drawImage(tintHair(im.zoomMask, l.color || '#ffffff', TW, TH), ox, oy); if (im.zoomFixed) dctx.drawImage(im.zoomFixed, ox, oy, TW, TH); } // 🔍 확대용 앞머리
    if (zcut) ctx.drawImage(dctx.canvas, 0, 0);
    if (lover) { const [bx0, by0] = faceToDoll(l.lipBox[0], l.lipBox[1]), [bx1, by1] = faceToDoll(l.lipBox[2], l.lipBox[3]), px = ox + ((bx0 + bx1) / 2) * s, py = oy + ((by0 + by1) / 2) * s; ctx.save(); ctx.imageSmoothingQuality = 'high'; ctx.translate(px, py); ctx.scale(l.over, l.over); ctx.translate(-px, -py); ctx.drawImage(dctx.canvas, 0, 0); ctx.restore(); }
    if (backCloth) {
      // 무늬 칠(fixed)은 빼고 바탕색만, 무늬 자리 구멍(하트 모양으로 비운 곳)은 옷 평균색으로 메움, 선은 바깥 테두리 띠만
      if (im.fixed && l.name !== 'shoes') { const fab = fabricOf(im.fixed, im.mask); if (fab) { const f = scratch2(canvas.width, canvas.height); f.drawImage(im.fixed, ox, oy, TW, TH); if (im.mask) f.drawImage(im.mask, ox, oy, TW, TH); for (let k = 0; k < 4; k++) f.drawImage(f.canvas, 0, 0); /* 반투명 무늬(체크)도 꽉 차게 */ f.globalCompositeOperation = 'source-in'; f.fillStyle = fab; f.fillRect(0, 0, canvas.width, canvas.height); dctx.clearRect(0, 0, canvas.width, canvas.height); if (im.skin) dctx.drawImage(gapCut(l, tint(im.skin, skin, TW, TH)), ox, oy); dctx.drawImage(f.canvas, 0, 0); if (im.mask) dctx.drawImage(tint(im.mask, l.color || '#ffffff', TW, TH), ox, oy); if (im.mask2) dctx.drawImage(tint(im.mask2, l.color2 || '#ffffff', TW, TH), ox, oy); } } // 순서: 맨살 → 바탕색 → 염색 부분(털 장식 등)
      fillHoles(dctx);
      if (l.name === 'shoes') flatShoe(dctx);
      ctx.drawImage(dctx.canvas, 0, 0);
      if (im.line) {
        const lx = scratch(canvas.width, canvas.height);
        lx.drawImage(im.line, ox, oy, TW, TH);
        lx.globalCompositeOperation = 'destination-out';
        lx.drawImage(erode(dctx.canvas, Math.max(2, TW * 0.016)), 0, 0);
        ctx.drawImage(lx.canvas, 0, 0);
      }
    }
    // 👁️ 기본 눈(기본·윙크 표정): 눈 그림 위 홍채 타원에 렌즈 디자인 (윙크는 감은 오른눈 빼고)
    if (l.name === 'eyes' && !l.iris && lensImg?.design) ctx.drawImage(lensLayer(TW, TH, lensImg.design, lensImg.hl, l.color || '#3a2a33', expr === 'wink'), ox, oy);
    if (im.line && !backCloth) ctx.drawImage(im.line, ox, oy, TW, TH);
    // 렌즈 '별 반짝': 실제 눈 그림 위 하이라이트에 별 (웃는 눈은 감은 눈이라 없음, 윙크는 뜬 눈만)
    // (예전 '별 반짝' 렌즈는 렌즈 디자인 '스타'로 합침 — starEyes 는 코드 얼굴용으로만 남김)
  };
  layers.forEach((l, i) => {
    if (l.flip) { ctx.save(); ctx.translate(2 * (ox + 512 * s), 0); ctx.scale(-1, 1); } // 🔁 FLIP_BACK: 인형 가운데(x 512) 기준 좌우 뒤집기
    try { drawOne(l, i); } finally { if (l.flip) ctx.restore(); }
  });
  function drawOne(l, i) {
    if (!l.half && !l.top && !l.bottom) return drawLayer(l, i);
    ctx.save(); // 😉 윙크: 뜬 눈 = 그림 왼쪽 절반, 감은 눈 = 오른쪽 절반 (가운데 x 512) · 신발 윗선(top) 아래만
    ctx.beginPath();
    const mid = ox + 512 * s;
    if (l.top) ctx.rect(0, oy + l.top * s, canvas.width, canvas.height);
    else if (l.bottom && l.bootW) { const [t, a, b, c, d] = l.bootW; ctx.rect(0, 0, canvas.width, oy + t * s); ctx.rect(ox + a * s, oy + t * s, (b - a) * s, (l.bottom - t) * s); ctx.rect(ox + c * s, oy + t * s, (d - c) * s, (l.bottom - t) * s); }
    else if (l.bottom) ctx.rect(0, 0, canvas.width, oy + l.bottom * s);
    else if (l.half === 'L') ctx.rect(0, 0, mid, canvas.height); else ctx.rect(mid, 0, canvas.width - mid, canvas.height);
    ctx.clip();
    drawLayer(l, i);
    ctx.restore();
  }
  // 💅 손끝 네일 색 (제작자 12/7 "네일이 티가 안 난다") — 실제 그림 몸 정면만, 작아도 보이게 테두리 + 흰 반짝
  if (dir === 'front' && realBody() && !only) nailTips(ctx, withDefault(outfit?.makeup).nail, s, ox, oy, big);
  // 👂 귀 피어싱 — 귓불(큰 그림 좌표, 오른귀 = 1024 거울). 머리카락 위에 그려서 긴 머리여도 보이게
  const ear = dir === 'front' && realBody() && !only && piercingEar(withDefault(outfit?.makeup));
  if (ear) for (const [x, y, f] of EAR_AT(ear)) {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(s, s);
    putArt(ctx, ear, x, y, EAR_W[ear] || 30, 0, f);
    ctx.restore();
  }
  // 눈썹 피어싱은 앞머리에 가려서 머리카락 위에 한 번 더 (얼굴 좌표 → 인형 좌표)
  const pf = dir === 'front' && !only && withDefault(outfit?.makeup).piercing.face;
  if (pf && pf.startsWith('brow_') && PIERCE_AT[pf]) {
    const [x, y, w, r] = PIERCE_AT[pf];
    ctx.save();
    ctx.translate(ox + FACE_X * s, oy + FACE_Y * s);
    ctx.scale(FACE_S * s, FACE_S * s);
    putArt(ctx, `piercing/${pf}`, x, y, w, r);
    ctx.restore();
  }
  // 🧖 온천 수건 머리 (그림 C-3 camp-onsen-avatar, 몸 틀 같은 자리) — outfit.towel 일 때 맨 위에
  //   수건 위로 삐져나오는 머리(볼륨·올림머리·묶음)는 먼저 지움: onsen-towel-erase = 열마다 수건 아래 끝보다 위 (수건 없는 열은 수건 맨 위보다 위)
  if (outfit?.towel && !only) {
    const [er, tw] = await Promise.all([loadSvg('/doll/onsen-towel-erase.png'), loadSvg('/doll/onsen-towel.webp')]);
    if (er && tw) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.drawImage(er, ox, oy, TW, TH);
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(tw, ox, oy, TW, TH);
    }
  }
  return canvas;
}
// 얼굴형 패치 자리 [x, y, w, h] (큰 그림 좌표) — server/tools/face-shape.mjs 가 만든 public/doll/face_shapes.json 과 같게
const FACE_RECT = { oval: [284, 555, 457, 152], vline: [284, 555, 457, 152], square: [284, 555, 457, 152], long: [284, 555, 457, 150] };
// 귀 피어싱 자리: 매달리는 건 귓불 아래, 3연은 귓바퀴 따라
const EAR_L = [300, 572];
const EAR_W = { 'piercing/ear_ball': 18, 'piercing/ear_heart': 24, 'piercing/ear_star': 26, 'piercing/ear_hoop_silver': 30, 'piercing/ear_hoop_gold': 30, 'piercing/ear_triple': 34 };
const EAR_AT = (k) => {
  const [x, y] = EAR_L, dy = k.endsWith('triple') ? -22 : k.includes('hoop') ? 12 : 8;
  return [[x, y + dy, false], [1024 - x, y + dy, true]];
};
// 실제 그림 몸의 손톱 자리 (기획 23 N-3 손끝 편집본에서 뽑음: server/tools/hand-tips.mjs) — 큰 그림 좌표 [x, y, 맨손톱 폭, 기울기(0 = 위, 손끝 쪽)]
// 왼손 새끼·약지·엄지·중지·검지, 오른손 = 512 거울
const NAIL_AT = [[199.7, 933.1, 6.8, -1.8], [197.2, 962.8, 5.6, -2.11], [298.8, 986.6, 7.1, 2.87], [213.2, 987.2, 7.6, -2.41], [242.3, 999.6, 7.9, -2.74]];
function nailTips(ctx, nail, s, ox, oy, big) {
  if (!nail || nail.shape === 'none') return;
  const pc = big && nailPiece(nail);
  ctx.save();
  for (const side of [1, -1]) {
    for (const [x0, y, w0, r0] of NAIL_AT) {
      const x = side === 1 ? x0 : 1024 - x0, r = side * r0;
      const px = ox + x * s, py = oy + y * s;
      if (pc) {
        // 맨손톱(연분홍 타원) 뿌리에 손톱 뿌리를 맞추고 끝 쪽으로 — 폭은 맨손톱보다 조금 넓게 덮음
        const w = Math.max(6.5, w0) * 1.25 * s, f = w / pc.W, back = w0 * 0.75 * s;
        ctx.save();
        ctx.translate(px - Math.sin(r) * back, py + Math.cos(r) * back);
        ctx.rotate(r);
        ctx.drawImage(pc.one, (-pc.W / 2 - pc.o) * f, (-pc.H - pc.o) * f, pc.one.width * f, pc.one.height * f);
        ctx.restore();
        continue;
      }
      // 작은 인형: 손톱 그림은 1~2px라 안 보여서 색 점 (작아도 2px 넘게, 어두운 색은 흰 테두리)
      const rr = Math.max(2.2, 6.5 * s);
      const c = nail.color.replace('#', ''), nn = parseInt(c.length === 3 ? c.split('').map((h) => h + h).join('') : c, 16);
      const dark = ((nn >> 16) & 255) * 0.3 + ((nn >> 8) & 255) * 0.59 + (nn & 255) * 0.11 < 110;
      ctx.beginPath();
      ctx.ellipse(px, py, rr, rr * 0.72, r, 0, Math.PI * 2);
      ctx.fillStyle = nail.color;
      ctx.fill();
      ctx.lineWidth = Math.max(1, 1.6 * s);
      ctx.strokeStyle = dark ? 'rgba(255,255,255,0.9)' : '#3a2a33';
      ctx.stroke();
    }
  }
  ctx.restore();
}

// 작은 걷는 캐릭터 6장 (앞·뒤 × 서기·왼발·오른발) — 좌우는 앞 그림 뒤집기
export const SMALL_FRAMES = ['stand', 'walkL', 'walkR'];
// 🖼️ 레티나(DPR 2 이상) 화면은 1.5배(384px)로 그려 맵 위 캐릭터가 뭉개지지 않게 (그리는 비율은 캔버스 폭을 따라감, 12/14)
const SMALL_K = typeof devicePixelRatio !== 'undefined' && devicePixelRatio >= 2 ? 1.5 : 1;
export async function renderSmallSet(outfit) {
  const out = {};
  for (const dir of ['front', 'back']) {
    for (const frame of SMALL_FRAMES) {
      const c = document.createElement('canvas');
      c.width = c.height = Math.round(SMALL.w * SMALL_K);
      await renderDoll(c, outfit, { size: 'small', dir, frame });
      out[`${dir}:${frame}`] = c;
    }
  }
  return out;
}
