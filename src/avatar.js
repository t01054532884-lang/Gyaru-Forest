import * as THREE from 'three';
import { mat, heartGeometry } from './util.js';
import { drawFace, withDefault, FW, FH } from './face.js';
import { CHAR2D } from './paperdoll.js';
import { buildDoll3D, animateDoll } from './doll3d.js';
import { CLOTH_COLOR_TABLE } from './clothColors.js';

// 4번째 태닝은 나나 기본 피부 — #b9784c → #c98b5e 한 단계 밝게 (예전에 고른 #b9784c 저장도 그대로 그려짐, 칩 표시만 안 됨)
export const SKIN = ['#ffe6d8', '#f6c7a8', '#e0a47a', '#c98b5e', '#8a5533'];
export const HAIR_COLORS = ['#ffe38a', '#fff3c4', '#ffb3d9', '#ff7fbf', '#c9a0ff', '#9ad8ff', '#b0703f', '#3a2a33', '#ffffff'];
export const COLOR_NAMES = {
  '#ff7fbf': '핑크',
  '#ffb3d9': '연핑크',
  '#ffffff': '화이트',
  '#2b2230': '블랙',
  '#c9a0ff': '라벤더',
  '#9ad8ff': '하늘',
  '#b6f0c2': '민트',
  '#ffe38a': '레몬',
  '#ff4d6d': '체리',
  '#e8d5b5': '베이지',
  // 🎨 기획 41 새 4색 (12/16) — 기존 hex 는 그대로 (산 옷 색이 안 변하게)
  '#ff3d9a': '핫핑크',
  '#cfd3dc': '실버',
  '#8a5533': '브라운',
  '#f7efe0': '아이보리',
};
export const CLOTH_COLORS = Object.keys(COLOR_NAMES);
// 라벤더·민트·레몬 = 판매 중단 (이미 산 옷은 '🌟 옛 색'으로 계속 입기)

// price: 처음 만들 땐 무료, 이후 헤어살롱에서 바꿀 때 가격
export const HAIR_STYLES = {
  // 💇 기획 31 새 헤어 7종 (제작자 12/14 확정, 가격 확정) — 살롱 순서: 새 7종 → 지금 4종. first = 처음 고르기에도 나옴
  //  ready: false = 그림 오기 전 '🔒 준비 중' (그림 오면 지우기). 서버 가격표 hairstyle:<id> 는 schema-47
  hime: { name: '히메컷 스트레이트', price: 150, isNew: true, first: true },
  high_pony: { name: '하이 포니테일', price: 180, isNew: true, first: true },
  side_wave: { name: '사이드 볼륨 웨이브', price: 200, isNew: true },
  two_side_up: { name: '갸루 투사이드업', price: 180, isNew: true },
  wolf: { name: '레이어드 울프', price: 160, isNew: true },
  mori_curl: { name: '모리 롱 컬', price: 220, isNew: true },
  side_pony: { name: '사이드 포니', price: 160, isNew: true },
  long: { name: '롱 웨이브', price: 60 },
  bob: { name: '단발 보브', price: 80 },
  twin: { name: '트윈테일', price: 120 },
  bun: { name: '똥머리', price: 150 },
  // 기획 23 추가 3 H-5 (제작자 12/13): 정수리 똥머리 1개 (앞 face-hair-15/hair · 뒤 incoming-12-12 bun1-alt)
  // 🙅 제작자 12/14: 게임 취지와 안 맞음 → 새로 못 고름 (retired). 이미 고른 사람은 그대로 보이게 그림·이름은 남김 — 새 헤어 그림 오면 그걸로
  updo: { name: '올림머리', price: 150, retired: true },
};

// 얼굴형 (처음 만들 때 고르고, 이후엔 뷰티클리닉에서만 변경)
export const FACE_SHAPES = {
  round: { name: '베이비', sx: 1, sy: 1, chin: 0, jaw: 0 },
  oval: { name: '내추럴', sx: 0.95, sy: 1.07, chin: 0.22, jaw: 0 },
  vline: { name: '하트', sx: 0.97, sy: 1.05, chin: 0.45, jaw: 0 },
  square: { name: '시크', sx: 1.05, sy: 0.98, chin: 0, jaw: 0.55 },
  long: { name: '모델', sx: 0.93, sy: 1.13, chin: 0.15, jaw: 0 },
  // ✨ 프리미엄 셀럽 4종 (제작자 12/24) — 51 새 아바타에만 그림이 있음 · 값 PREMIUM_FACE_PRICE (서버 catalog faceshape:<id>, schema-71)
  diva: { name: '글램 디바', sx: 0.97, sy: 1.05, chin: 0.45, jaw: 0, premium: true },
  idol: { name: '아이돌 센터', sx: 1, sy: 1, chin: 0, jaw: 0, premium: true },
  runway: { name: '런웨이', sx: 0.93, sy: 1.13, chin: 0.15, jaw: 0, premium: true },
  catwalk: { name: '캣워크 뮤즈', sx: 1.05, sy: 0.98, chin: 0, jaw: 0.55, premium: true },
};
// 💎 프리미엄 얼굴형 값 (제작자 12/24 코인 600) — 영수증 · 버튼 · 에리카 · 대사가 모두 이 값을 씀 (서버 schema-71 faceshape:<id> 와 같아야 함)
export const PREMIUM_FACE_PRICE = 600;

// 👁️👃👄 얼굴 파츠 (기획 23 추가 2, 제작자 12/12) — 얼굴형처럼 처음 만들 때 고르고, 이후엔 뷰티클리닉에서
// 외형 데이터 필드: look.eyes · look.nose · look.lips (없으면 def = 지금 그림)
// ready: 그림(P-E/P-N/P-L)이 들어온 것만 고를 수 있음 — 나머지는 '준비 중' 잠금. 그림 오면 ready: true 로
// eyes 의 iris: 렌즈(L 12종)가 들어갈 홍채 자리 = 기본 눈(normal) 기준 얼굴 좌표(face.js FW 512) 이동 dx·dy, 크기 k.
//   렌즈 색(홍채 마스크)·렌즈 덧그림(lensfx)·별 반짝이 모두 이 값으로 옮겨서 5종 눈 모양 어디에나 맞게 들어감. 그림 오면 실제 값으로
export const FACE_PARTS = {
  eyes: {
    title: '눈', icon: '👁️', def: 'normal',
    list: {
      // normal: 12/13 제작자 결정으로 기본 눈도 새 그림(아몬드형). 예전 몸 기본 눈(eyes_basic)은 웃음·윙크 화면용 마스크로만 씀
      normal: { name: '보통 눈', ready: true, white: true, iris: { dx: 2.5, mx: 9.0, dy: -11.3, k: 0.96, clean: true } },
      // 12/13 새 그림(15번 눈 6종, 아몬드형·흰자 칠함): server/tools/face-part.mjs --dy -39 (01 몸 틀 → 게임 몸 틀), 흰자 = _white 레이어(홍채 밑)
      // iris = 흰자 자리(public/doll/face-parts.json)에 맞춤 — 지름 ≈ 흰자 높이 ×1.7, 가운데는 지름의 18% 위 (기본 홍채 윗부분의 눈꺼풀 선·진한 그늘이 새 윗눈꺼풀 밖으로 가려지게). mx = 좌우 대칭 이동(왼눈 +, 오른눈 −)
      // clear(새, 12/13): 서버 docs/supabase-schema-32-face-parts.sql 눈 목록에도 넣음 (schema-32 적용 전엔 다른 파츠처럼 서버가 무시)
      clear: { name: '또렷한 눈', ready: true, white: true, iris: { dx: 2.5, mx: 9.3, dy: -10.5, k: 0.97, clean: true } },
      small: { name: '작은 눈', ready: true, white: true, iris: { dx: 1.6, mx: 11.3, dy: -9, k: 0.81, clean: true } },
      big: { name: '큰 눈', ready: true, white: true, iris: { dx: 2.4, mx: 7.5, dy: -15.8, k: 1.12, clean: true } },
      droopy: { name: '처진 눈', ready: true, white: true, iris: { dx: 1.2, mx: 13.2, dy: -8.9, k: 0.86, clean: true } },
      cat: { name: '고양이 눈', ready: true, white: true, iris: { dx: -0.1, mx: 14.7, dy: -5.8, k: 0.71, clean: true } },
    },
  },
  nose: {
    title: '코', icon: '👃', def: 'dot',
    // 12/22 기획 50 3장: 이름 새로(id 그대로) · 그림 server/tools/nose-50.mjs (SVG 직접 그림)
    // 12/14 새 그림 6종 (25번, gpt-27 묶음): server/tools/nose-27.mjs 로 몸 코끝 자리에 맞춤. dot 도 새 그림(layer: 몸의 기본 점 코를 덮고 그림)
    //   upturn·sharp 는 서버 eco_body 목록에 schema-44 로 추가 (적용 전엔 서버가 unknown_item 으로 막음)
    list: { dot: { name: '콕 코', ready: true, layer: true }, small: { name: '아기 코', ready: true }, button: { name: '말랑 코', ready: true }, line: { name: '스르륵 콧대', ready: true }, upturn: { name: '새침 코', ready: true }, sharp: { name: '또렷 콧대', ready: true } },
  },
  lips: {
    title: '입술', icon: '👄', def: 'basic',
    // basic = 지금 입(몸 그림에 있음). 새 5종은 입술 색 부분이 회색 → 립 메이크업 색이 입혀짐
    list: { basic: { name: '기본 입', ready: true }, small: { name: '작은 입술', ready: true }, full: { name: '도톰 입술', ready: true }, heart: { name: '하트 입술', ready: true }, pout: { name: '뾰로통 입술', ready: true }, smile: { name: '웃는 입술', ready: true } },
  },
};
// 고를 수 있는 값으로 (모르는 값·준비 중이면 기본) — 그림·저장 둘 다 이걸 거침
export const facePart = (look, k) => {
  const P = FACE_PARTS[k], id = look?.[k];
  return P.list[id]?.ready ? id : P.def;
};

// 샵에서 몸을 바꿀 때 가격 (eyes·nose·lips: 서버 catalog body:eyes 등 — docs/supabase-schema-32-face-parts.sql, 적용 전 제작자 확인)
export const BODY_PRICES = { hair: 100, skin: 150, faceShape: 300, eyes: 300, nose: 200, lips: 200 };
export const faceShapePrice = (id) => (FACE_SHAPES[id]?.premium ? PREMIUM_FACE_PRICE : BODY_PRICES.faceShape); // 일반 300 · 프리미엄 600

// 샵에서 바꾼 항목과 가격 (영수증용)
// opt.freeUpdo: 올림머리(판매 끝)인 사람의 새 머리 1회 무료 (서버 eco_body claims 'free:updo', schema-47)
export function bodyChanges(base, draft, opt = {}) {
  const out = [];
  if (base.faceShape !== draft.faceShape) out.push({ label: `얼굴형 → ${FACE_SHAPES[draft.faceShape]?.name || draft.faceShape}`, price: faceShapePrice(draft.faceShape), premium: !!FACE_SHAPES[draft.faceShape]?.premium }); // 영수증 줄은 글자만 (관리자팀 12/22 UI 이모지 빼기)
  for (const k of ['eyes', 'nose', 'lips']) {
    const a = facePart(base, k), b = facePart(draft, k);
    if (a !== b) out.push({ label: `${FACE_PARTS[k].title} → ${FACE_PARTS[k].list[b].name}`, price: BODY_PRICES[k] });
  }
  if (base.skin !== draft.skin) out.push({ label: '피부톤 변경', price: BODY_PRICES.skin });
  if (base.hair !== draft.hair) out.push({ label: '염색', price: BODY_PRICES.hair });
  if (base.hairStyle !== draft.hairStyle) {
    const free = opt.freeUpdo && base.hairStyle === 'updo';
    out.push({ label: `헤어 → ${HAIR_STYLES[draft.hairStyle].name}${free ? ' (올림머리 무료 1회)' : ''}`, price: free ? 0 : HAIR_STYLES[draft.hairStyle].price });
  }
  return out;
}

// 캐릭터 전체 크기 (옷·화장 디테일이 보이게 크게)
export const AVATAR_SCALE = 1.35;

// 턱선 만들기: 머리(구) 아래쪽을 얼굴형에 맞게 깎는다. 얼굴 텍스처도 같은 식으로 깎아서 딱 붙게.
function shapeHead(geo, shapeId, R) {
  const sh = FACE_SHAPES[shapeId] || FACE_SHAPES.round;
  if (!sh.chin && !sh.jaw) return geo;
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const ny = y / R;
    if (sh.chin && ny < -0.2) {
      const t = Math.min(1, (-ny - 0.2) / 0.8);
      x *= 1 - sh.chin * t;
      z *= 1 - sh.chin * 0.3 * t;
      y -= sh.chin * 0.12 * R * t; // 턱 끝이 살짝 내려오게
    }
    if (sh.jaw && ny < -0.45) {
      y = -0.45 * R + (y + 0.45 * R) * (1 - sh.jaw);
      x *= 1 + 0.06 * sh.jaw;
    }
    p.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

// 옷·액세서리 아이템 템플릿. 가방에는 {uid, id, color}로 들어간다.
export const KIND_NAME = { top: '상의', bottom: '하의', dress: '원피스', shoes: '신발', legs: '양말', acc: '머리 장식', neck: '목·귀', hand: '가방', belt: '벨트' }; // belt = 기획 49 새 칸 (그리기 3팀 paperdoll · 옷장·상점 탭·outfit.belt 저장은 1팀 U1)
// 벗을 수 있는 칸 (상의·하의·신발은 다른 옷으로만 갈아입기). 원피스를 입으면 상의·하의는 안 보임
export const REMOVABLE = new Set(['acc', 'hand', 'dress', 'legs', 'neck', 'belt']); // 🔗 벨트도 벗기 가능 (기획 49 U1)
// 🎨 옷 색별 상품 (기획 41, 제작자 12/16): 10색 고르기 대신 옷마다 2~3색 = 색마다 상품 하나 (src/clothColors.js = 서버 cloth_colors)
//   clothColorsOf(id) → [hex…] | null(무늬·색 고정 = 1개) · 첫 색 = 대표
export const clothColorsOf = (id) => CLOTH_COLOR_TABLE[id] || null;
// 🐆 46번 옷 무늬 (제작자 확정 12/18: 무늬 4종 · 옷 20개 · 색 버전 +20💰) — 무늬 옷 = {id, color:'#ffffff', pattern} · 무늬마다 따로 사는 상품
//   그림 = public/doll/pattern-<id>.png (paperdoll PATTERNS) · 서버 = catalog_meta 'cloth_patterns' (schema-62, gen-catalog 도 같은 표)
export const PATTERN_NAMES = { leopard: '호피', zebra: '지브라', check: '블랙 체크', heart: '하트' };
export const PATTERN_PLUS = 20;
const P3 = ['leopard', 'zebra', 'heart'], P4 = ['leopard', 'zebra', 'check', 'heart'], P2 = ['leopard', 'zebra'];
export const CLOTH_PATTERNS = {
  knit_crop: P3, off_shoulder: P3, zip_hoodie: P3, fur_collar_jacket: P3, corset_top: P3,
  pleats: P4, leather_pleats: P4, denim_mini: P4, tutu: P4,
  slip_dress: P2, lace_babydoll: P2, knit_onepiece: P2,
  platform: P2, ugg_mini: P2,
  mini_bag_heart: P3, chain_bag: P3,
  bandana: ['leopard', 'check'], fur_earmuff: ['leopard', 'check'],
  knee_socks: ['leopard', 'heart'], snow_tights: ['leopard', 'heart'],
};
export const patternsOf = (id) => CLOTH_PATTERNS[id] || null;
// 이미 산 옷 색이 지금 목록 밖이면 '🌟 옛 색' (다시 살 수는 없고 계속 입기)
export const isOldColor = (id, color) => !!CLOTH_COLOR_TABLE[id] && !!color && !CLOTH_COLOR_TABLE[id].includes(color);
// 색 이름을 앞에 붙인 상품 이름: '핫핑크 크롭 숏패딩'
export const colorName = (id, color) => (CLOTH_COLOR_TABLE[id] && COLOR_NAMES[color] ? COLOR_NAMES[color] + ' ' : '') + (CLOTHES[id]?.name || '');
// 예전 조건(제 색 없는 옷 = 색 고르기) — 이미 산 옷 색 이름 보여 주기용
export const hasColorPickOld = (c) => !!c && !c.color && !c.fixedColor && !c.event;
export const hasColorPick = (c) => !!c && !!CLOTH_COLOR_TABLE[Object.keys(CLOTHES).find((k) => CLOTHES[k] === c)];
// 상품 기본 색: 색 표 첫 색 → 제 색 → 무늬·이벤트 옷은 흰색(색 안 입힘)
export const shopColor = (c, id = Object.keys(CLOTHES).find((k) => CLOTHES[k] === c)) => CLOTH_COLOR_TABLE[id]?.[0] || c?.color || (c?.fixedColor || c?.event ? '#ffffff' : '#ff7fbf');
const ACC50_WAIT = false; // 💍 기획 50 액세서리 5개 — 그림 906a48c·75f487b · 그림 연결 3팀 · 값 12/23 확정 · schema-70 적용(관리자팀) 뒤 진열
const BAG50_WAIT = false; // 👜 기획 50 가방 4개 — 그림 연결 3팀 9899ce1 · 값 12/23 확정 · schema-70 적용(관리자팀) 뒤 진열
const FUR49_WAIT = false; // 🐾 49번 겨울 퍼 상점 진열 — 3팀 D5 통과(c887bac) · 관리자팀 확인 12/18 → 진열
export const CLOTHES = {
  tee: { kind: 'top', name: '기본 티셔츠', price: 0, icon: '👕' },
  heart_tee: { kind: 'top', name: '하트 티', price: 80, icon: '👚' },
  jersey: { kind: 'top', name: '라인 저지', price: 100, icon: '🎽' },
  // 👚 기획 23 W-1 상의 10종 (2D 그림: public/doll/top-<id>) — fixedColor = 무늬·색 고정(색 고르기 없음)
  knit_crop: { kind: 'top', name: '크롭 니트', price: 120, icon: '🧶' },
  fur_collar_jacket: { kind: 'top', name: '퍼 카라 숏재킷', price: 180, icon: '🧥' },
  lace_blouse: { kind: 'top', name: '레이스 블라우스', price: 130, icon: '👚' },
  off_shoulder: { kind: 'top', name: '오프숄더', price: 120, icon: '👚' },
  zip_hoodie: { kind: 'top', name: '크롭 집업 후드', price: 140, icon: '🧥' },
  corset_top: { kind: 'top', name: '코르셋 탑', price: 150, icon: '🎀' },
  santa_crop: { kind: 'top', name: '산타 크롭', price: 150, icon: '🎅', fixedColor: true, season: 'xmas' },
  leopard_tee: { kind: 'top', name: '호피 티', price: 110, icon: '🐆', fixedColor: true },
  sailor_top: { kind: 'top', name: '세일러 탑', price: 130, icon: '⚓' },
  cardigan_ribbon: { kind: 'top', name: '리본 가디건', price: 140, icon: '🎀' },
  // 👗 기획 23 W 옷·잡화 44종 (2D 그림: public/doll/<칸>-<id>, server/tools/wear-layer.mjs) — 가격 임시(관리자팀 12/13)
  // long: 긴 바지(신발·양말이 바지 아래) · under: 하의 아래로 신는 신발(롱부츠) · ear: 귀걸이(머리카락 위에 그림)
  cargo_mini: { kind: 'bottom', name: '카고 미니', price: 110, icon: '🩳' },
  leather_pleats: { kind: 'bottom', name: '레더 플리츠', price: 130, icon: '👗' },
  denim_mini: { kind: 'bottom', name: '데님 미니', price: 110, icon: '👖' },
  frill_tiered: { kind: 'bottom', name: '티어드 프릴', price: 120, icon: '👗' },
  checker_mini: { kind: 'bottom', name: '체크 미니', price: 120, icon: '🏁', fixedColor: true },
  low_jeans: { kind: 'bottom', name: '로우라이즈 와이드', price: 150, icon: '👖', long: true },
  fur_mini: { kind: 'bottom', name: '퍼 미니', price: 140, icon: '🧸' },
  tennis_skirt: { kind: 'bottom', name: '테니스 스커트', price: 100, icon: '🎾' },
  black_onepiece: { kind: 'dress', name: '블랙 미니 원피스', price: 200, icon: '🖤', fixedColor: true },
  slip_dress: { kind: 'dress', name: '슬립 원피스', price: 180, icon: '👗' },
  santa_dress: { kind: 'dress', name: '산타 원피스', price: 220, icon: '🎅', fixedColor: true, season: 'xmas' },
  lace_babydoll: { kind: 'dress', name: '레이스 베이비돌', price: 200, icon: '🤍' },
  maryjane_platform: { kind: 'shoes', name: '메리제인 통굽', price: 140, icon: '👞' },
  fur_boots: { kind: 'shoes', name: '퍼 부츠', price: 150, icon: '👢' },
  long_boots: { kind: 'shoes', name: '니하이 롱부츠', price: 180, icon: '👢', under: true },
  chunky_sneakers: { kind: 'shoes', name: '청키 스니커', price: 130, icon: '👟' },
  heart_heels: { kind: 'shoes', name: '하트 힐', price: 150, icon: '👠' },
  ugg_mini: { kind: 'shoes', name: '양털 미니 부츠', price: 140, icon: '🥾' },
  ribbon_loafer: { kind: 'shoes', name: '리본 로퍼', price: 120, icon: '🎀' },
  clear_heels: { kind: 'shoes', name: '투명 힐', price: 160, icon: '👡' },
  loose_socks: { kind: 'legs', name: '루즈삭스', price: 60, icon: '🧦' },
  knee_socks: { kind: 'legs', name: '니삭스', price: 60, icon: '🧦' },
  fishnet: { kind: 'legs', name: '망사 스타킹', price: 70, icon: '🕸️', fixedColor: true },
  leg_warmer_knit: { kind: 'legs', name: '니트 레그워머', price: 80, icon: '🧶', overShoe: 1382 }, // overShoe = 신발 위에 덧신음 · 값 = 이 줄(1024 틀 y) 아래는 안 그림 = 밑단 테두리 바로 아래 (기획 49 D2, 그림에서 잼)
  mini_bag_heart: { kind: 'hand', name: '하트 미니백', price: 120, icon: '👛' },
  fur_bag: { kind: 'hand', name: '퍼 숄더백', price: 150, icon: '👜' },
  leopard_tote: { kind: 'hand', name: '호피 토트', price: 160, icon: '🐆', fixedColor: true },
  chain_bag: { kind: 'hand', name: '체인 백', price: 170, icon: '👜' },
  plush_bag_bunny: { kind: 'hand', name: '토끼 인형 가방', price: 140, icon: '🐰' },
  phone_deco: { kind: 'hand', name: '데코 폰', price: 100, icon: '📱' },
  big_ribbon: { kind: 'acc', name: '큰 리본', price: 80, icon: '🎀', fixedColor: true },
  hair_clips: { kind: 'acc', name: '똑딱핀 세트', price: 60, icon: '📎' },
  santa_hat: { kind: 'acc', name: '산타 모자', price: 90, icon: '🎅', fixedColor: true, season: 'xmas' },
  fur_earmuff: { kind: 'acc', name: '퍼 귀마개', price: 100, icon: '🎧' },
  cat_ears: { kind: 'acc', name: '고양이 귀', price: 90, icon: '🐱' },
  tiara_heart: { kind: 'acc', name: '하트 티아라', price: 150, icon: '👑' },
  headband_pearl: { kind: 'acc', name: '진주 머리띠', price: 100, icon: '🦪' },
  bandana: { kind: 'acc', name: '반다나', price: 70, icon: '🧣' },
  choker_heart: { kind: 'neck', name: '하트 초커', price: 80, icon: '💗' },
  pearl_necklace: { kind: 'neck', name: '진주 목걸이', price: 120, icon: '📿' },
  cross_chain: { kind: 'neck', name: '체인 목걸이', price: 100, icon: '✝️' },
  hoop_big: { kind: 'neck', name: '큰 링 귀걸이', price: 90, icon: '⭕', fixedColor: true, ear: true },
  star_drop: { kind: 'neck', name: '별 드롭 귀걸이', price: 90, icon: '⭐', ear: true },
  fur_scarf: { kind: 'neck', name: '퍼 머플러', price: 110, icon: '🧣' },
  // ❄️ 13번 W 겨울 옷·소품 19종 (2D 그림: public/doll/<칸>-<id>, server/tools/winter-wear.mjs) — 가격 임시. winter = 겨울 시즌(12/15~1/6)에만 샵에 나옴(산 옷은 언제나 입음)
  cable_knit: { kind: 'top', name: '꽈배기 크롭 니트', price: 150, icon: '🧶', winter: true },
  fur_coat: { kind: 'top', name: '퍼 트리밍 코트', price: 220, icon: '🧥', winter: true },
  rudolph_knit: { kind: 'top', name: '루돌프 니트', price: 160, icon: '🦌', winter: true, fixedColor: true, season: 'xmas' },
  santa_cape: { kind: 'top', name: '산타 케이프', price: 180, icon: '🎅', winter: true, fixedColor: true, season: 'xmas' },
  short_padding: { kind: 'top', name: '크롭 숏패딩', price: 200, icon: '🧥', winter: true },
  ski_jacket: { kind: 'top', name: '파스텔 스키 재킷', price: 210, icon: '🎿', winter: true },
  check_mini_winter: { kind: 'bottom', name: '겨울 체크 미니', price: 130, icon: '🎄', winter: true, fixedColor: true },
  knit_onepiece: { kind: 'dress', name: '니트 원피스', price: 200, icon: '🧶', winter: true },
  velvet_party: { kind: 'dress', name: '벨벳 파티 드레스', price: 240, icon: '✨', winter: true },
  buckle_boots: { kind: 'shoes', name: '버클 롱부츠', price: 190, icon: '👢', winter: true, under: true },
  rudolph_knee: { kind: 'legs', name: '루돌프 니삭스', price: 80, icon: '🦌', winter: true, season: 'xmas' },
  snow_tights: { kind: 'legs', name: '눈꽃 타이츠', price: 90, icon: '❄️', winter: true },
  knit_beanie: { kind: 'acc', name: '니트 비니', price: 90, icon: '🧢', winter: true },
  rudolph_band: { kind: 'acc', name: '루돌프 머리띠', price: 100, icon: '🦌', winter: true, fixedColor: true, season: 'xmas' },
  snow_pin: { kind: 'acc', name: '눈꽃 헤어핀', price: 60, icon: '❄️', winter: true },
  fur_muffler: { kind: 'neck', name: '겨울 퍼 머플러', price: 120, icon: '🧣', winter: true },
  check_scarf: { kind: 'neck', name: '체크 목도리', price: 110, icon: '🧣', winter: true, fixedColor: true },
  gift_box_bag: { kind: 'hand', name: '선물 상자 백', price: 150, icon: '🎁', winter: true, fixedColor: true, season: 'xmas' },
  mittens: { kind: 'hand', name: '벙어리장갑', price: 90, icon: '🧤', winter: true },
  hotpack: { kind: 'hand', name: '하트 핫팩', price: 50, icon: '🔥', winter: true, fixedColor: true }, // 12/13 수정판: 손가락 = 피부색 (hand-skin.mjs)
  fur_ugg: { kind: 'shoes', name: '퍼 어그 부츠', price: 160, icon: '🥾', winter: true }, // 12/13 수정판 (두 발 맞춤)
  // 🖤 46번 갸루 크리스마스 옷 6 (관리자팀 그림 75caad3, 제작자 확정 12/18) — gyaruXmas: 12/20~2/28 판매 (gyaruXmas.js) · 1/7부터 줄 이름 '갸루 윈터'
  //   모두 색 고정(흰·실버 퍼·글리터 = mask → #ffffff 로 그림 그대로) · 블랙 산타 미니 = 출석 7일째 선물 (schema-59)
  xmas_black_santa: { kind: 'dress', name: '블랙 산타 미니 원피스', price: 260, icon: '🖤', fixedColor: true, gyaruXmas: true },
  xmas_silver_crop: { kind: 'top', name: '실버 글리터 산타 크롭', price: 180, icon: '✨', fixedColor: true, gyaruXmas: true },
  xmas_pink_coat: { kind: 'top', name: '핫핑크 퍼 산타 코트', price: 240, icon: '🧥', fixedColor: true, gyaruXmas: true },
  xmas_fur_warmer: { kind: 'legs', name: '호피 퍼 레그워머', price: 110, icon: '🐆', fixedColor: true, gyaruXmas: true, overShoe: 1413 },
  xmas_star_band: { kind: 'acc', name: '실버 별 머리띠', price: 100, icon: '⭐', fixedColor: true, gyaruXmas: true },
  xmas_ornament_ear: { kind: 'acc', name: '오너먼트 귀걸이', price: 90, icon: '🎄', fixedColor: true, gyaruXmas: true },
  // 🐾 기획 49 7-2 겨울 퍼 묶음 (그림 ada4156 · 가격 = 49번 4장 표, 제작자 확정 전 제안값) — gxRow = 시즌(12/20~2/28)엔 '갸루 윈터' 줄에도 보임 · 시즌 뒤에도 각 칸 탭에서 계속 팜
  //   롱 퍼 럭스 = 💎20 루비 전용(47번: 옷 루비는 1.0.4부터) → price 0 + hidden 으로 숨김 · 세트 C(💎30) = 럭스·헌팅캡·클러치 (상점 카드 /icons/set-winter_fur.webp)
  //   ⏳ FUR49_WAIT: 3팀 D5 검수(그림 세션 고침: 레그워머 발 지우기·럭스 정강이·뒷모습) 통과 전엔 상점에서 숨김 → 통과하면 false 로 (관리자팀 12/18)
  fur_warmer: { kind: 'legs', name: '퍼 레그워머', price: 150, icon: '🐾', gxRow: true, overShoe: 1536, hidden: FUR49_WAIT },
  fur_warmer_lux: { kind: 'legs', name: '롱 퍼 럭스', price: 0, ruby: 20, icon: '🐆', fixedColor: true, gyaruXmas: true, hidden: true, overShoe: 1536 },
  leopard_trapper: { kind: 'acc', name: '호피 퍼 헌팅캡', price: 140, icon: '🧢', fixedColor: true, gxRow: true, hidden: FUR49_WAIT },
  fur_bolero: { kind: 'top', name: '퍼 볼레로', price: 170, icon: '🧥', gxRow: true, hidden: FUR49_WAIT },
  fur_clutch: { kind: 'hand', name: '퍼 클러치', price: 140, icon: '👛', gxRow: true, hidden: FUR49_WAIT },
  // 👜 기획 50 9-1 가방 4개 (그림 a4a6d70 · paperdoll 3팀 9899ce1) — price = schema-70 (12/23 확정)
  enamel_mini_shoulder: { kind: 'hand', name: '에나멜 미니 숄더', price: 160, icon: '👜', hidden: BAG50_WAIT },
  zebra_bowling: { kind: 'hand', name: '지브라 볼링백', price: 180, icon: '👜', hidden: BAG50_WAIT },
  stud_box: { kind: 'hand', name: '스터드 박스백', price: 200, icon: '👜', hidden: BAG50_WAIT },
  phone_pouch: { kind: 'hand', name: '하트 참 폰 파우치', price: 120, icon: '📱', hidden: BAG50_WAIT },
  // 💍 기획 50 9-1 액세서리 5개 (그림 906a48c · 호피 겹 리본 75f487b) — price = schema-70 (12/23 확정)
  star_hoop: { kind: 'neck', name: '큰 별 링 귀걸이', price: 100, icon: '⭐', ear: true, hidden: ACC50_WAIT },
  cross_layer: { kind: 'neck', name: '십자 참 겹 목걸이', price: 120, icon: '✝️', hidden: ACC50_WAIT },
  star_clip: { kind: 'acc', name: '큰 별 집게핀', price: 80, icon: '⭐', hidden: ACC50_WAIT },
  sunglasses_pink: { kind: 'acc', name: '핑크 렌즈 선글라스', price: 150, icon: '🕶️', fixedColor: true, hidden: ACC50_WAIT },
  // 호피 겹 리본 = 49번 세트 A(핑크 호피 갸루) 루비 덤 '큰 호피 리본 핀'과 같은 상품 → 세트 A를 만들 때 덤도 이 id(leopard_ribbon · #ffffff)로 줘야 따로 산 사람이 또 안 받음/세트로 받은 사람이 또 안 삼
  leopard_ribbon: { kind: 'acc', name: '호피 겹 리본', price: 100, icon: '🎀', fixedColor: true, hidden: ACC50_WAIT },
  skirt: { kind: 'bottom', name: '기본 치마', price: 0, icon: '👗' },
  pleats: { kind: 'bottom', name: '플리츠 미니', price: 80, icon: '👗' },
  tutu: { kind: 'bottom', name: '프릴 튜튜', price: 120, icon: '🩰' },
  boots: { kind: 'shoes', name: '기본 부츠', price: 0, icon: '👢' },
  platform: { kind: 'shoes', name: '통굽 부츠', price: 90, icon: '👢' },
  ribbon: { kind: 'acc', name: '리본', price: 60, icon: '🎀', color: '#ff4fa0' },
  sunglasses: { kind: 'acc', name: '머리 위 선글라스', price: 150, icon: '🕶️', color: '#2b2230' },
  heart: { kind: 'acc', name: '하트핀', quest: '순자 할머니 딸기 퀘스트', icon: '💗', color: '#ff3d7f' },
  flower: { kind: 'acc', name: '꽃왕관', quest: '순자 할머니 튤립 퀘스트', icon: '🌸', color: '#6cc070' },
  tiara: { kind: 'acc', name: '티아라', price: 500, icon: '👑', color: '#ffd54a' },
  // 원석 공방 소품 (돈으로 못 삼, 미나 데코 공방에서 제작)
  gem_earring: { kind: 'acc', name: '수정 하트 귀걸이', craft: true, icon: '💗', color: '#ff8fd8' },
  gem_nail: { kind: 'acc', name: '큐빅 네일', craft: true, icon: '💅', color: '#8fe8ff' },
  gem_strap: { kind: 'acc', name: '반짝 폰 스트랩', craft: true, icon: '📱', color: '#ff7fbf' },
  ruby_tiara: { kind: 'acc', name: '루비 티아라', craft: true, icon: '👑', color: '#ff2d55' },
  // 🧸 나나 세트 (2D 종이인형 그림 있음) — 상점·가격표에 안 나옴(price 0 · hidden). 30일 출석 한정 보상(기획 20번)·운영자 '갸루' 지급용
  crop: { kind: 'top', name: '나나 크롭탑', price: 0, hidden: true, event: true, icon: '🤎', defColor: '#8a5533' },
  shorts: { kind: 'bottom', name: '나나 반바지', price: 0, hidden: true, event: true, icon: '🩳', defColor: '#8a5533' },
  legwarmer: { kind: 'shoes', name: '나나 털 레그워머', price: 0, hidden: true, event: true, icon: '🧦', defColor: '#fff3c4' },
  ribbon_brown: { kind: 'acc', name: '나나 갈색 리본', price: 0, hidden: true, event: true, icon: '🎀', color: '#8a5533' },
  bear_bag: { kind: 'hand', name: '나나 곰인형 가방', price: 0, hidden: true, event: true, icon: '🧸' },
};

// 몸(꾸미기 탭에서 바꾸는 것)만. 옷은 가방 아이템으로 입는다.
export const DEFAULT_LOOK = { skin: '#f6c7a8', hair: '#ffe38a', hairStyle: 'long', faceShape: 'round', eyes: 'normal', nose: 'dot', lips: 'basic' };
// 서버로 보내는 몸 (eco_start·eco_body) — 얼굴 파츠는 고를 수 있는 값만
export const bodyOf = (L) => ({ skin: L.skin, hair: L.hair, hairStyle: L.hairStyle, faceShape: L.faceShape, eyes: facePart(L, 'eyes'), nose: facePart(L, 'nose'), lips: facePart(L, 'lips') });

const FALLBACK = { top: { id: 'tee', color: '#ffffff' }, bottom: { id: 'skirt', color: '#ffffff' }, shoes: { id: 'boots', color: '#ffffff' } };

// 얼굴 그림 해상도: 1 = 512×448 (걸어다니는 아바타), 2 = 1024×896 (메이크업 확대 화면에서만)
// WebGL 텍스처는 크기를 못 바꿔서 새 캔버스·텍스처로 갈아 끼움
export function setFaceScale(g, scale) {
  const old = g.userData.faceCanvas;
  if (old && old.width === FW * scale) return;
  const fc = document.createElement('canvas');
  fc.width = FW * scale;
  fc.height = FH * scale;
  const tex = new THREE.CanvasTexture(fc);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  g.userData.faceTex?.dispose();
  g.userData.faceCanvas = fc;
  g.userData.faceTex = tex;
  g.userData.faceMat.map = tex;
  g.userData.faceMat.needsUpdate = true;
}

export function createAvatar(outfit) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  g.userData.body = body;
  g.userData.swing = 0;
  g.scale.setScalar(AVATAR_SCALE);
  const fc = document.createElement('canvas');
  fc.width = FW;
  fc.height = FH;
  const tex = new THREE.CanvasTexture(fc);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  g.userData.faceCanvas = fc;
  g.userData.faceTex = tex;
  g.userData.faceMat = new THREE.MeshToonMaterial({ map: tex, transparent: true, depthWrite: false });
  buildAvatar(g, outfit);
  return g;
}

// outfit = { skin, hair, hairStyle, top:{id,color}, bottom:{id,color}, shoes:{id,color}, acc:{id}|null }
export function buildAvatar(g, outfit) {
  if (CHAR2D) return buildDoll3D(g, outfit); // 🎎 ?char=2d: 2D 종이인형 빌보드 (기획 15번 시험)
  const body = g.userData.body;
  body.traverse((o) => o.isMesh && o.geometry.dispose());
  body.clear();
  const L = { ...DEFAULT_LOOK, ...outfit };
  const top = L.top || FALLBACK.top;
  const bottom = L.bottom || FALLBACK.bottom;
  const shoes = L.shoes || FALLBACK.shoes;

  const add = (geo, color, x, y, z, parent = body) => {
    const m = new THREE.Mesh(geo, mat(color));
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  };

  // 다리 + 신발
  const legs = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(0.085 * s, 0.42, 0);
    body.add(leg);
    add(new THREE.CylinderGeometry(0.06, 0.055, 0.32, 10), L.skin, 0, -0.17, 0, leg);
    if (shoes.id === 'platform') {
      add(new THREE.BoxGeometry(0.14, 0.22, 0.18), shoes.color, 0, -0.28, 0.01, leg);
      add(new THREE.BoxGeometry(0.17, 0.08, 0.24), '#fff6ea', 0, -0.38, 0.02, leg);
    } else {
      add(new THREE.BoxGeometry(0.15, 0.13, 0.22), shoes.color, 0, -0.35, 0.02, leg);
    }
    legs.push(leg);
  }

  // 하의
  if (bottom.id === 'pleats') {
    add(new THREE.CylinderGeometry(0.17, 0.33, 0.2, 9), bottom.color, 0, 0.5, 0);
  } else if (bottom.id === 'tutu') {
    add(new THREE.CylinderGeometry(0.17, 0.3, 0.14, 16), bottom.color, 0, 0.54, 0);
    add(new THREE.CylinderGeometry(0.22, 0.38, 0.1, 16), '#ffffff', 0, 0.45, 0);
  } else {
    add(new THREE.CylinderGeometry(0.17, 0.3, 0.26, 18), bottom.color, 0, 0.47, 0);
  }

  // 상의
  add(new THREE.CylinderGeometry(0.14, 0.17, 0.32, 16), top.color, 0, 0.73, 0);
  if (top.id === 'heart_tee') {
    const h = new THREE.Mesh(heartGeometry(0.13, 0.04), mat(top.color === '#ffffff' ? '#ff4fa0' : '#ffffff'));
    h.position.set(0, 0.76, 0.16);
    body.add(h);
  } else if (top.id === 'jersey') {
    add(new THREE.CylinderGeometry(0.157, 0.162, 0.05, 16), '#ffffff', 0, 0.72, 0);
    add(new THREE.TorusGeometry(0.075, 0.018, 6, 16), '#ffffff', 0, 0.885, 0).rotation.x = Math.PI / 2;
  }
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 8), L.skin, 0, 0.92, 0);

  // 팔 (arms[0] = 오른손, 물건을 든다)
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(0.19 * s, 0.85, 0);
    arm.rotation.z = 0.18 * s;
    body.add(arm);
    add(new THREE.CapsuleGeometry(0.045, 0.22, 4, 8), L.skin, 0, -0.15, 0, arm);
    add(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 10), top.color, 0, -0.02, 0, arm);
    // 💅 손끝 네일 색 (제작자 12/7) — 작은 3D 캐릭터는 색만 (무늬는 프로필 카드·네일숍 손 그림)
    const nl = withDefault(L.makeup).nail;
    if (nl && nl.shape !== 'none') add(new THREE.SphereGeometry(0.03, 10, 8), nl.color, 0, -0.29, 0.012, arm);
    arms.push(arm);
  }
  const hand = new THREE.Group();
  hand.position.set(0, -0.3, 0.02);
  arms[0].add(hand);

  // 머리
  const head = new THREE.Group();
  head.position.set(0, 1.17, 0);
  body.add(head);
  const fs = FACE_SHAPES[L.faceShape] || FACE_SHAPES.round;
  head.scale.set(fs.sx, fs.sy, fs.sx);
  add(shapeHead(new THREE.SphereGeometry(0.3, 32, 24), L.faceShape, 0.3), L.skin, 0, 0, 0, head);
  // 얼굴: 메이크업이 그려진 캔버스 텍스처를 머리 앞에 씌움
  const fc = g.userData.faceCanvas;
  drawFace(fc, withDefault(L.makeup));
  g.userData.faceTex.needsUpdate = true;
  const face = new THREE.Mesh(
    shapeHead(new THREE.SphereGeometry(0.303, 40, 28, Math.PI / 2 - 0.8, 1.6, Math.PI * 0.3, Math.PI * 0.45), L.faceShape, 0.303),
    g.userData.faceMat
  );
  face.renderOrder = 2;
  head.add(face);

  // 머리카락
  const cap = add(new THREE.SphereGeometry(0.32, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), L.hair, 0, 0, 0, head);
  cap.rotation.x = -0.5;
  for (const [x, y, z] of [[-0.13, 0.16, 0.235], [0, 0.18, 0.235], [0.13, 0.16, 0.235]]) {
    add(new THREE.SphereGeometry(0.09, 12, 10), L.hair, x, y, z, head).scale.set(1, 0.55, 0.5);
  }
  if (L.hairStyle === 'long') {
    add(new THREE.CapsuleGeometry(0.27, 0.45, 6, 14), L.hair, 0, -0.3, -0.12, head).scale.set(1, 1, 0.55);
    for (const s of [-1, 1]) add(new THREE.CapsuleGeometry(0.07, 0.4, 4, 8), L.hair, 0.27 * s, -0.28, 0.02, head).rotation.z = 0.08 * s;
  } else if (L.hairStyle === 'twin') {
    add(new THREE.SphereGeometry(0.3, 18, 14), L.hair, 0, -0.03, -0.07, head);
    for (const s of [-1, 1]) {
      add(new THREE.SphereGeometry(0.06, 10, 8), '#ff4fa0', 0.3 * s, 0.1, -0.05, head);
      add(new THREE.CapsuleGeometry(0.1, 0.42, 6, 10), L.hair, 0.38 * s, -0.24, -0.05, head).rotation.z = 0.15 * s;
    }
  } else if (L.hairStyle === 'bob') {
    add(new THREE.SphereGeometry(0.33, 20, 16), L.hair, 0, 0, -0.12, head).scale.set(1.05, 0.92, 1);
    for (const sd of [-1, 1]) add(new THREE.CapsuleGeometry(0.06, 0.16, 4, 8), L.hair, 0.27 * sd, -0.12, 0.04, head);
  } else if (L.hairStyle === 'bun' || L.hairStyle === 'updo') { // 3D(예전 화면)는 정수리 똥머리 하나로 같이
    add(new THREE.SphereGeometry(0.3, 18, 14), L.hair, 0, -0.02, -0.08, head);
    add(new THREE.SphereGeometry(0.16, 14, 12), L.hair, 0, 0.33, -0.08, head);
    add(new THREE.TorusGeometry(0.12, 0.025, 8, 16), '#ff4fa0', 0, 0.25, -0.08, head).rotation.x = Math.PI / 2;
  }

  // 액세서리
  const acc = L.acc?.id;
  if (acc === 'ribbon') {
    const r = new THREE.Group();
    r.position.set(0.16, 0.27, 0.02);
    r.rotation.z = -0.4;
    head.add(r);
    for (const s of [-1, 1]) add(new THREE.ConeGeometry(0.075, 0.15, 4), '#ff4fa0', 0.075 * s, 0, 0, r).rotation.z = (Math.PI / 2) * s;
    add(new THREE.SphereGeometry(0.038, 8, 6), '#ff7fbf', 0, 0, 0, r);
  } else if (acc === 'sunglasses' || acc === 'sunglasses_pink') { // 3D(예전 화면) · 기획 50 핑크 렌즈 = 렌즈만 핑크
    const gl = new THREE.Group();
    gl.position.set(0, 0.25, 0.13);
    gl.rotation.x = -0.75;
    head.add(gl);
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.12, 0.075, 0.02), acc === 'sunglasses_pink' ? '#ff7fbf' : '#2b2230', 0.08 * s, 0, 0, gl);
    add(new THREE.BoxGeometry(0.05, 0.015, 0.015), '#ffd54a', 0, 0.02, 0, gl);
  } else if (acc === 'heart') {
    const h = new THREE.Mesh(heartGeometry(0.15, 0.08), mat('#ff3d7f'));
    h.position.set(-0.26, 0.13, 0.13);
    h.rotation.y = -0.8;
    head.add(h);
  } else if (acc === 'flower') {
    add(new THREE.TorusGeometry(0.27, 0.022, 6, 24), '#6cc070', 0, 0.17, -0.02, head).rotation.x = Math.PI / 2 - 0.3;
    const fc = ['#ff9ec4', '#ffffff', '#ffe38a', '#c9a0ff'];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const x = Math.cos(a) * 0.27, zz = Math.sin(a) * 0.27;
      add(new THREE.SphereGeometry(0.05, 8, 6), fc[i % fc.length], x, 0.18 - zz * Math.sin(0.3), zz * Math.cos(0.3) - 0.02, head);
    }
  } else if (acc === 'tiara') {
    add(new THREE.CylinderGeometry(0.15, 0.17, 0.05, 14), '#ffd54a', 0, 0.3, 0, head);
    for (let i = -2; i <= 2; i++) {
      add(new THREE.ConeGeometry(0.025, 0.1 - Math.abs(i) * 0.015, 6), '#ffd54a', i * 0.06, 0.37 - Math.abs(i) * 0.008, 0.13 - Math.abs(i) * 0.02, head).rotation.x = 0.2;
    }
    add(new THREE.OctahedronGeometry(0.035), '#ff7fbf', 0, 0.36, 0.15, head);
  } else if (acc === 'gem_earring') {
    // 임시 모양: 양쪽 귀에 분홍 하트 수정
    for (const s of [-1, 1]) {
      add(new THREE.CylinderGeometry(0.006, 0.006, 0.06, 4), '#f4f8ff', 0.225 * s, -0.08, 0.13, head); // 긴 머리에 안 가리게 턱선 앞쪽
      const h = new THREE.Mesh(heartGeometry(0.07, 0.03), new THREE.MeshBasicMaterial({ color: '#ff8fd8' }));
      h.position.set(0.225 * s, -0.14, 0.14);
      head.add(h);
    }
  } else if (acc === 'gem_nail') {
    // 임시 모양: 양손 끝에 하늘 큐빅
    for (const a of arms) {
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.035), new THREE.MeshBasicMaterial({ color: '#8fe8ff' }));
      c.position.set(0, -0.29, 0.02);
      a.add(c);
    }
  } else if (acc === 'gem_strap') {
    // 임시 모양: 허리춤에 핑크 폰 + 큐빅 스트랩
    add(new THREE.BoxGeometry(0.09, 0.15, 0.02), '#ff7fbf', 0.2, 0.52, 0.09);
    add(new THREE.CylinderGeometry(0.004, 0.004, 0.08, 4), '#ffffff', 0.23, 0.42, 0.09);
    const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.025), new THREE.MeshBasicMaterial({ color: '#8fe8ff' }));
    c.position.set(0.23, 0.37, 0.09);
    body.add(c);
  } else if (acc === 'ruby_tiara') {
    add(new THREE.CylinderGeometry(0.15, 0.17, 0.05, 14), '#e8eef8', 0, 0.3, 0, head);
    for (let i = -2; i <= 2; i++) {
      add(new THREE.ConeGeometry(0.025, 0.11 - Math.abs(i) * 0.015, 6), '#e8eef8', i * 0.06, 0.37 - Math.abs(i) * 0.008, 0.13 - Math.abs(i) * 0.02, head).rotation.x = 0.2;
    }
    const r = new THREE.Mesh(new THREE.OctahedronGeometry(0.045), new THREE.MeshBasicMaterial({ color: '#ff2d55' }));
    r.position.set(0, 0.37, 0.15);
    head.add(r);
  }

  g.userData.legs = legs;
  g.userData.arms = arms;
  g.userData.head = head;
  g.userData.hand = hand;
  setHeld(g, g.userData.held || null);
}

// 손에 드는 물건: {type:'seed', color} | {type:'hoe'} | {type:'can'} | null
export function setHeld(g, held) {
  g.userData.held = held;
  const hand = g.userData.hand;
  if (!hand) return;
  hand.traverse((o) => o.isMesh && o.geometry.dispose());
  hand.clear();
  // 들고 있으면 팔을 옆으로 살짝 벌려서 뒤에서 봐도 보이게
  g.userData.arms[0].rotation.z = held ? -0.55 : -0.18;
  hand.scale.setScalar(1.7);
  if (!held) return;
  const add = (geo, color, x, y, z) => {
    const m = new THREE.Mesh(geo, mat(color));
    m.position.set(x, y, z);
    m.castShadow = true;
    hand.add(m);
    return m;
  };
  if (held.type === 'seed') {
    add(new THREE.SphereGeometry(0.075, 12, 10), '#f3e2c4', 0, -0.06, 0.02).scale.set(1, 1.15, 0.9);
    add(new THREE.CylinderGeometry(0.03, 0.045, 0.04, 10), '#c98a5e', 0, 0.02, 0.02);
    add(new THREE.SphereGeometry(0.03, 8, 6), held.color, 0, -0.06, 0.085);
  } else if (held.type === 'hoe') {
    const stick = add(new THREE.CylinderGeometry(0.014, 0.014, 0.5, 6), '#c98a5e', 0, -0.02, 0.18);
    stick.rotation.x = Math.PI / 2;
    add(new THREE.BoxGeometry(0.1, 0.12, 0.025), '#c8cfe0', 0, -0.07, 0.42);
  } else if (held.type === 'can') {
    add(new THREE.CylinderGeometry(0.07, 0.07, 0.12, 12), '#9ad8ff', 0, -0.08, 0.06);
    const sp = add(new THREE.CylinderGeometry(0.012, 0.018, 0.16, 6), '#9ad8ff', 0, -0.05, 0.17);
    sp.rotation.x = Math.PI / 2.6;
    add(new THREE.TorusGeometry(0.04, 0.01, 6, 12), '#ff7fbf', 0, -0.02, -0.01).rotation.y = Math.PI / 2;
  } else if (held.type === 'rod') {
    // 낚싯대: 길게 앞으로 + 핑크 릴
    const pole = add(new THREE.CylinderGeometry(0.008, 0.016, 1.2, 6), '#c98a5e', 0, 0.12, 0.5);
    pole.rotation.x = Math.PI / 2 - 0.5;
    add(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 10), '#ff7fbf', 0.04, -0.02, 0.08).rotation.z = Math.PI / 2;
  } else if (held.type === 'pick') {
    // 곡괭이: 나무 자루 + 휘어진 쇠 머리 + 핑크 손잡이
    const stick = add(new THREE.CylinderGeometry(0.016, 0.016, 0.52, 6), '#c98a5e', 0, -0.02, 0.2);
    stick.rotation.x = Math.PI / 2;
    add(new THREE.CylinderGeometry(0.022, 0.022, 0.1, 8), '#ff7fbf', 0, -0.02, 0.0).rotation.x = Math.PI / 2;
    const pc = held.color || '#c8cfe0'; // 업그레이드하면 구리색·은색
    const headA = add(new THREE.ConeGeometry(0.025, 0.2, 6), pc, 0, 0.08, 0.44);
    headA.rotation.x = -0.25;
    const headB = add(new THREE.ConeGeometry(0.025, 0.2, 6), pc, 0, -0.12, 0.44);
    headB.rotation.x = Math.PI + 0.25;
    add(new THREE.BoxGeometry(0.05, 0.06, 0.06), '#9aa3b8', 0, -0.02, 0.44);
  }
}

export function animateAvatar(g, t, moving, dt = 0.016) {
  if (g.userData.doll) return animateDoll(g, t, moving, dt);
  const { legs, arms, body } = g.userData;
  const k = 1 - Math.exp(-dt * 12);
  const holdBase = g.userData.held ? -0.3 : 0;
  const p = Math.sin(t * 11);
  if (moving) {
    legs[0].rotation.x = p * 0.6;
    legs[1].rotation.x = -p * 0.6;
    arms[1].rotation.x = p * 0.5;
    arms[0].rotation.x = holdBase + (g.userData.held ? p * 0.12 : -p * 0.5);
    body.position.y = Math.abs(Math.cos(t * 11)) * 0.04;
  } else {
    for (const l of legs) l.rotation.x += (0 - l.rotation.x) * k;
    arms[1].rotation.x += (0 - arms[1].rotation.x) * k;
    arms[0].rotation.x += (holdBase - arms[0].rotation.x) * k;
    body.position.y = Math.sin(t * 2.2) * 0.01;
  }
  // 도구 휘두르기 (밭 갈기·물 주기)
  if (g.userData.swing > 0) {
    g.userData.swing = Math.max(0, g.userData.swing - dt);
    const f = 1 - g.userData.swing / 0.6;
    arms[0].rotation.x = -0.4 - Math.sin(f * Math.PI * 2) * 0.8;
  }
}
