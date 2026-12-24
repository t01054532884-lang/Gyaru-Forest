// 게임 코드에 흩어진 가격을 모아 서버 가격표(SQL)를 만든다.
// 실행: node server/gen-catalog.mjs > docs/supabase-catalog.sql   (가격이 바뀌면 다시 실행해서 Supabase에 적용)
import { CLOTHES, HAIR_STYLES, BODY_PRICES, CLOTH_PATTERNS, PATTERN_PLUS, FACE_SHAPES, PREMIUM_FACE_PRICE } from '../src/avatar.js';
import { MAKEUP_CATS, BARE_MAKEUP, DEFAULT_MAKEUP, REMOVE_VALUES, MAKEUP_OPTION_PRICES, UNLOCK_KEYS, UNLOCK_PRICE, UNLOCK_PRICES, makeupSchema, DRAW_PRICE } from '../src/face.js';
import { ROOM_ITEMS, RESELL_RATE } from '../src/roomItems.js';
import { GARDEN_CROPS, GARDEN_RULES } from '../src/garden.js';
import { FISH, CAMP_SHOP, FISH_RODS, FISH_SELL_TIERS } from '../src/items.js';
import { THEME_LIST } from '../src/themes.js';
import { SONGS } from '../src/songs.js';

const rows = []; // [sku, kind, price]
const add = (sku, kind, price) => {
  if (Number.isFinite(price) && price >= 0) rows.push([sku, kind, Math.round(price)]);
};

// 사기 (buy)
for (const [id, c] of Object.entries(CLOTHES)) if (c.price) add(`cloth:${id}`, 'buy', c.price);
for (const [id, c] of Object.entries(CAMP_SHOP)) add(`camp:${id}`, 'buy', c.price);
// 🎣 낚싯대 (schema-38): kind 'rod' = eco_buy_rod 만 삼 (eco_buy 로는 못 삼). 단계는 catalog_meta 'fish_rods'
for (const r of FISH_RODS) if (r.price > 0) add(`rod:${r.id}`, 'rod', r.price);
// 🎨 방 테마 (기획 21, schema-23·23b): 코인 테마 = kind 'theme' (eco_buy_theme 만 삼) · 고급 = 'premium' · 시즌 한정 = 'season' (가격 0, 코인으로 못 삼)
// 기획 30번 (schema-42): 고급 = 'premium' 20,000 + 보너스 소품 (catalog_meta 'theme_bonus') · 무료(크리스마스 갸루 등)는 줄 없음
//   숨김(hidden)·곧 나와요(soon) 테마는 'premium' 0 = 못 삼 (벚꽃은 그림이 오면 soon 을 지우면 'theme' 2,000 줄이 생김)
for (const t of THEME_LIST) {
  if (t.hidden || t.soon) add(`theme:${t.id}`, 'premium', 0);
  else if (t.tier === 'coin') add(`theme:${t.id}`, 'theme', t.price);
  else if (t.tier === 'premium') add(`theme:${t.id}`, 'premium', t.price || 0);
  else if (t.tier === 'season') add(`theme:${t.id}`, 'season', 0); // season = 시즌 한정(보상으로만, schema-23b)
}
// 🌷 가든 테마 (기획 34, schema-51): garden_buy_theme 만 삼. 네온 루비 가격(💎49)은 catalog_meta 'gtheme_ruby' (schema-51)
add('gtheme:garden_tropical', 'theme', 3000);
add('gtheme:garden_neon', 'premium', 20000);
// 🎁 고급 테마 보너스 소품 (roomItems theme 칸): 'bonus' 0 = 상점에선 못 사고(eco_buy 는 'buy' 만), save_room 이 가진 수를 검사하게 room: 줄만 둠
// 💎 루비 소품(ruby 칸)도 같은 'bonus' 0 줄 — 코인으로 못 사고(ruby_shop_buy 만), save_room 이 가진 수를 검사함 (줄이 없으면 검사를 건너뜀)
for (const [id, it] of Object.entries(ROOM_ITEMS)) if (it.theme || it.ruby) add(`room:${id}`, 'bonus', 0);
const themeBonus = Object.fromEntries(THEME_LIST.filter((t) => t.tier === 'premium' && t.bonus?.length).map((t) => [t.id, t.bonus]));
// 🎵 홈피 곡 (schema-37): 코인 곡 = kind 'bgm' (eco_buy_bgm 만 삼) · 루비 곡 = 'bgm_ruby' (가격 0, 코인으로 못 삼)
for (const s of SONGS) if (s.tier === 'coin') add(`bgm:${s.id}`, 'bgm', s.price); else if (s.tier === 'ruby') add(`bgm:${s.id}`, 'bgm_ruby', 0);
// 예전 섬 버전 씨앗·묘목·밭·닭·곡괭이·공방 사기는 기획 13번대로 지움 (게임 코드도 지움). 정원 씨앗은 catalog_meta 'garden'
// 🎀 리본룸 가구·소품·벽 장식·바닥·벽지 (기본 무료 바닥·벽지는 빼기) — 되팔기는 roomsell: (산 값의 30%)
for (const [id, it] of Object.entries(ROOM_ITEMS)) if (it.price > 0) add(`room:${id}`, 'buy', it.price);

// 팔기 (sell) — NPC 매입가
// 농장·광산 팔기(crop·fruit·ore·egg·gemcraft)는 리본룸 전환으로 닫음: 서버가 가진 수를 모르는 상태라
// 열어 두면 아무나 하루 상한까지 공짜로 돈을 받을 수 있음 (관리자팀 2026-12-04). 물고기는 하루 300 상한이 있어 유지
for (const [id, f] of Object.entries(FISH)) add(`fish:${id}`, 'sell', f.sell);
for (const [id, it] of Object.entries(ROOM_ITEMS)) if (it.price > 0) add(`roomsell:${id}`, 'sell', Math.floor(it.price * RESELL_RATE));

// 몸 꾸미기 (body) / 헤어스타일 / 메이크업 카테고리
add('body:hair', 'body', BODY_PRICES.hair);
add('body:skin', 'body', BODY_PRICES.skin);
add('body:faceShape', 'body', BODY_PRICES.faceShape);
for (const [id, f] of Object.entries(FACE_SHAPES)) if (f.premium) add(`faceshape:${id}`, 'body', PREMIUM_FACE_PRICE); // 💎 프리미엄 얼굴형 (schema-71 eco_body)
for (const k of ['eyes', 'nose', 'lips']) add(`body:${k}`, 'body', BODY_PRICES[k]); // 얼굴 파츠 (기획 23 추가 2) — eco_body 는 schema-32
for (const [id, h] of Object.entries(HAIR_STYLES)) if (!h.retired) add(`hairstyle:${id}`, 'body', h.price); // 🙅 retired = 판매 끝 (12/14 updo)
for (const c of MAKEUP_CATS) add(`makeup:${c.id}`, 'makeup', c.price);
// 특별 옵션 추가금: makeup:<카테고리>:<옵션> (v1 은 없음, v2 펄·글리터·붙임 속눈썹부터)
for (const [cat, o] of Object.entries(MAKEUP_OPTION_PRICES)) for (const [k, p] of Object.entries(o)) add(`makeup:${cat}:${k}`, 'makeup', p);
// 🔒 화장 옵션 해금 (기획 21번 2-3): makeup_unlock = 처음 한 번 100 하나 · 잠긴 옵션 목록은 catalog_meta 'makeup_locked' (face.js MAKEUP_LOCKED 에서)
add('makeup_unlock', 'makeup', UNLOCK_PRICE);
// 100이 아닌 해금 (렌즈 포인트 디자인 150, 기획 24 5-3): makeup_unlock:<종류>:<칸>:<값> — 서버 eco_makeup_unlock 은 schema-35 부터 이 줄을 먼저 봄
for (const [k, p] of Object.entries(UNLOCK_PRICES)) add(`makeup_unlock:${k}`, 'makeup', p);
// 🖌️ 직접 그리기 완료 (기획 42): 그림이 바뀐 완료 1번 = makeup_draw — 서버 eco_makeup(schema-54)
add('makeup_draw', 'makeup', DRAW_PRICE);

// 메이크업 (레이어 v2): 카테고리 → 그 카테고리 값 묶음 안의 키 목록, 허용 값(스키마), 맨얼굴·기본·지우기 값
// 서버 eco_makeup 은 new_makeup->카테고리->키 를 비교해 '바뀐 카테고리 수 + 추가금'을 계산하고, 숫자는 스키마 범위로 자름
const makeupFields = Object.fromEntries(MAKEUP_CATS.map((c) => [c.id, Object.keys(BARE_MAKEUP[c.id])]));

const esc = (s) => String(s).replace(/'/g, "''");
console.log('-- 자동 생성: node server/gen-catalog.mjs (손으로 고치지 말 것)');
console.log('truncate public.catalog;');
console.log('insert into public.catalog (sku, kind, price) values');
console.log(rows.map(([s, k, p]) => `  ('${esc(s)}', '${k}', ${p})`).join(',\n') + ';');
console.log(`insert into public.catalog_meta (key, value) values ('makeup_fields', '${esc(JSON.stringify(makeupFields))}'::jsonb), ('bare_makeup', '${esc(JSON.stringify(BARE_MAKEUP))}'::jsonb), ('default_makeup', '${esc(JSON.stringify(DEFAULT_MAKEUP))}'::jsonb), ('remove_values', '${esc(JSON.stringify(REMOVE_VALUES))}'::jsonb), ('makeup_schema', '${esc(JSON.stringify(makeupSchema()))}'::jsonb), ('makeup_version', '2'::jsonb), ('makeup_locked', '${esc(JSON.stringify(UNLOCK_KEYS))}'::jsonb), ('room_start', '${esc(JSON.stringify(Object.fromEntries(Object.entries(ROOM_ITEMS).filter(([,i])=>i.start).map(([k,i])=>[k,i.start]))))}'::jsonb), ('acc_colors', '${esc(JSON.stringify(Object.fromEntries(Object.entries(CLOTHES).filter(([,c])=>c.color).map(([k,c])=>[k,c.color]))))}'::jsonb), ('cloth_patterns', '${esc(JSON.stringify(CLOTH_PATTERNS))}'::jsonb), ('pattern_plus', '${PATTERN_PLUS}'::jsonb)`); // 🐆 46번 무늬 (schema-62)
console.log('on conflict (key) do update set value = excluded.value;');
// 🌷 리본 가든: 작물(시간·씨앗·납품가·열림)과 규칙. 서버 garden_* 함수가 이 값만 믿음 (13 문서 5장)
const gcrops = Object.fromEntries(Object.entries(GARDEN_CROPS).map(([k, c]) => [k, { min: c.min, seed: c.seed, sell: c.sell, unlock: c.unlock, ...(c.tier ? { tier: c.tier } : {}) }]));
console.log(`insert into public.catalog_meta (key, value) values ('garden', '${esc(JSON.stringify({ crops: gcrops, ...GARDEN_RULES }))}'::jsonb)`);
console.log('on conflict (key) do update set value = excluded.value;');
// 🐟 생선 판매 체감 구간 (schema-39 eco_sell 이 이 값만 믿음)
console.log(`insert into public.catalog_meta (key, value) values ('fish_sell', '${esc(JSON.stringify({ tiers: FISH_SELL_TIERS }))}'::jsonb)`);
console.log('on conflict (key) do update set value = excluded.value;');
console.log(`insert into public.catalog_meta (key, value) values ('fish_rods', '${esc(JSON.stringify(Object.fromEntries(FISH_RODS.map((r) => [r.id, r.lv]))))}'::jsonb)`);
console.log('on conflict (key) do update set value = excluded.value;');
console.log(`insert into public.catalog_meta (key, value) values ('theme_bonus', '${esc(JSON.stringify(themeBonus))}'::jsonb)`);
console.log('on conflict (key) do update set value = excluded.value;');
console.error(`가격 ${rows.length}개`);
