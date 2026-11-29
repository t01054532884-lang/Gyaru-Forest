// 게임 코드에 흩어진 가격을 모아 서버 가격표(SQL)를 만든다.
// 실행: node server/gen-catalog.mjs > docs/supabase-catalog.sql   (가격이 바뀌면 다시 실행해서 Supabase에 적용)
import { CROPS } from '../src/farm.js';
import { CLOTHES, HAIR_STYLES, BODY_PRICES } from '../src/avatar.js';
import { MAKEUP_CATS, BARE_MAKEUP, DEFAULT_MAKEUP, REMOVE_VALUES } from '../src/face.js';
import { FRUITS, FIELD_EXPAND, ORES, EGGS, CHICKEN, FISH, CAMP_SHOP, PICKS, CRAFTS } from '../src/items.js';

const rows = []; // [sku, kind, price]
const add = (sku, kind, price) => {
  if (Number.isFinite(price) && price >= 0) rows.push([sku, kind, Math.round(price)]);
};

// 사기 (buy)
for (const [id, c] of Object.entries(CROPS)) add(`seed:${id}`, 'buy', c.seed);
for (const [id, c] of Object.entries(CLOTHES)) if (c.price) add(`cloth:${id}`, 'buy', c.price);
for (const [id, f] of Object.entries(FRUITS)) add(`sapling:${id}`, 'buy', f.sapling);
FIELD_EXPAND.forEach((p, i) => add(`field:${i + 1}`, 'buy', p));
add('chicken', 'buy', CHICKEN.price);
for (const [id, c] of Object.entries(CAMP_SHOP)) add(`camp:${id}`, 'buy', c.price);
PICKS.forEach((p, i) => p.fee && add(`pick:${i}`, 'buy', p.fee));
for (const [id, c] of Object.entries(CRAFTS)) add(`craft:${id}`, 'buy', c.fee);

// 팔기 (sell) — NPC 매입가
for (const [id, c] of Object.entries(CROPS)) add(`crop:${id}`, 'sell', c.sell);
for (const [id, f] of Object.entries(FRUITS)) add(`fruit:${id}`, 'sell', f.sell);
for (const [id, o] of Object.entries(ORES)) if (o.sell != null) add(`ore:${id}`, 'sell', o.sell);
for (const [id, e] of Object.entries(EGGS)) add(`egg:${id}`, 'sell', e.sell);
for (const [id, f] of Object.entries(FISH)) add(`fish:${id}`, 'sell', f.sell);
for (const [id, c] of Object.entries(CRAFTS)) add(`gemcraft:${id}`, 'sell', c.sellBack);

// 몸 꾸미기 (body) / 헤어스타일 / 메이크업 카테고리
add('body:hair', 'body', BODY_PRICES.hair);
add('body:skin', 'body', BODY_PRICES.skin);
add('body:faceShape', 'body', BODY_PRICES.faceShape);
for (const [id, h] of Object.entries(HAIR_STYLES)) add(`hairstyle:${id}`, 'body', h.price);
for (const c of MAKEUP_CATS) add(`makeup:${c.id}`, 'makeup', c.price);

// 메이크업 카테고리 → 필드 목록, 맨얼굴 값 (서버가 바뀐 카테고리를 셀 때 씀)
const makeupFields = Object.fromEntries(MAKEUP_CATS.map((c) => [c.id, c.fields.map((f) => f.key)]));

const esc = (s) => String(s).replace(/'/g, "''");
console.log('-- 자동 생성: node server/gen-catalog.mjs (손으로 고치지 말 것)');
console.log('truncate public.catalog;');
console.log('insert into public.catalog (sku, kind, price) values');
console.log(rows.map(([s, k, p]) => `  ('${esc(s)}', '${k}', ${p})`).join(',\n') + ';');
console.log(`insert into public.catalog_meta (key, value) values ('makeup_fields', '${esc(JSON.stringify(makeupFields))}'::jsonb), ('bare_makeup', '${esc(JSON.stringify(BARE_MAKEUP))}'::jsonb), ('default_makeup', '${esc(JSON.stringify(DEFAULT_MAKEUP))}'::jsonb), ('remove_values', '${esc(JSON.stringify(REMOVE_VALUES))}'::jsonb), ('acc_colors', '${esc(JSON.stringify(Object.fromEntries(Object.entries(CLOTHES).filter(([,c])=>c.color).map(([k,c])=>[k,c.color]))))}'::jsonb)`);
console.log('on conflict (key) do update set value = excluded.value;');
console.error(`가격 ${rows.length}개`);
