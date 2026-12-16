-- schema-53 (초안 · 기획팀 12/16 · 관리자팀 검토 뒤 적용): 옷 색별 상품 (기획 41번, 제작자 12/16 확정)
--
-- 바뀌는 것
--   · 옷마다 10색 고르기 → 팔 수 있는 색 2~3개만 (catalog_meta 'cloth_colors' = { 옷 id: [hex…] })
--   · eco_buy: cloth_colors 에 있는 옷은
--       - 목록에 없는 색  → { error: 'color' }
--       - 같은 옷 + 같은 색을 이미 가짐 → { error: 'owned' }   (다른 색은 지금처럼 한 벌 더)
--   · cloth_colors 에 없는 옷(무늬·색 고정 · acc_colors 소품)은 지금 규칙 그대로
-- 바뀌지 않는 것
--   · player_economy.items 의 {uid, id, color} — 이미 산 옷은 색 그대로 ('옛 색'도 계속 입음, 이관 없음 · 보상 없음)
--   · 가격(catalog) — 같은 옷은 색마다 같은 가격
--   · eco_color 의 기존 hex — 산 옷 색이 안 바뀌게. 새 색 4개(핫핑크 #ff3d9a · 실버 #cfd3dc · 브라운 #8a5533 · 아이보리 #f7efe0)만 늘어남
-- 앞으로: 개발팀이 src/avatar.js CLOTHES 에 colors 를 넣으면 server/gen-catalog.mjs 가 이 값을 만들어요 (그때부터는 catalog.sql 이 덮어씀)
-- 확인할 것(관리자팀): schema-52 eco_first_look 의 시작 옷 3벌 색 — 기본 티·치마·부츠 허용 색(아래 tee·skirt·boots)과 맞는지

-- ── 1) 팔 수 있는 색 표 (기획 41번 2장 — 66개) ──
insert into public.catalog_meta (key, value) values ('cloth_colors', '{"tee":["#ffffff","#2b2230","#ff7fbf"],"heart_tee":["#ff3d9a","#ffffff","#2b2230"],"jersey":["#2b2230","#ffffff","#ff3d9a"],"knit_crop":["#ffb3d9","#f7efe0","#2b2230"],"fur_collar_jacket":["#2b2230","#ffffff","#ff3d9a"],"lace_blouse":["#ffffff","#2b2230"],"off_shoulder":["#2b2230","#ffffff","#ff4d6d"],"zip_hoodie":["#ff3d9a","#2b2230","#cfd3dc"],"corset_top":["#2b2230","#ffffff","#ff4d6d"],"sailor_top":["#ffffff","#2b2230"],"cardigan_ribbon":["#ffb3d9","#f7efe0","#2b2230"],"cable_knit":["#ffb3d9","#f7efe0","#2b2230"],"fur_coat":["#ffffff","#2b2230","#ff3d9a"],"short_padding":["#ff7fbf","#ffffff","#2b2230"],"ski_jacket":["#ffffff","#ff3d9a","#cfd3dc"],"cargo_mini":["#2b2230","#e8d5b5","#cfd3dc"],"leather_pleats":["#2b2230","#8a5533","#ff4d6d"],"denim_mini":["#9ad8ff","#2b2230","#ffffff"],"frill_tiered":["#ffffff","#2b2230"],"low_jeans":["#9ad8ff","#2b2230","#ffffff"],"fur_mini":["#ffffff","#2b2230","#8a5533"],"tennis_skirt":["#ffffff","#2b2230","#ff3d9a"],"skirt":["#ffffff","#2b2230","#ff7fbf"],"pleats":["#2b2230","#ffffff","#ff3d9a"],"tutu":["#2b2230","#ffffff","#ff3d9a"],"slip_dress":["#2b2230","#cfd3dc","#ff4d6d"],"lace_babydoll":["#ffffff","#2b2230","#ffb3d9"],"knit_onepiece":["#f7efe0","#2b2230","#8a5533"],"velvet_party":["#2b2230","#ff4d6d","#ff3d9a"],"maryjane_platform":["#2b2230","#ffffff","#ff3d9a"],"fur_boots":["#ffffff","#8a5533","#2b2230"],"long_boots":["#2b2230","#ffffff","#cfd3dc"],"chunky_sneakers":["#ffffff","#2b2230","#ff3d9a"],"heart_heels":["#ff3d9a","#2b2230","#cfd3dc"],"ugg_mini":["#e8d5b5","#8a5533","#2b2230"],"ribbon_loafer":["#2b2230","#8a5533"],"clear_heels":["#cfd3dc","#ff3d9a"],"buckle_boots":["#2b2230","#8a5533"],"fur_ugg":["#e8d5b5","#ffffff","#8a5533"],"boots":["#2b2230","#ffffff","#8a5533"],"platform":["#2b2230","#ffffff","#ff3d9a"],"loose_socks":["#ffffff","#f7efe0"],"knee_socks":["#2b2230","#ffffff","#ff3d9a"],"leg_warmer_knit":["#ffffff","#2b2230","#ffb3d9"],"rudolph_knee":["#ff4d6d","#ffffff"],"snow_tights":["#ffffff","#2b2230"],"mini_bag_heart":["#ff3d9a","#2b2230","#cfd3dc"],"fur_bag":["#ffffff","#2b2230","#ff3d9a"],"chain_bag":["#2b2230","#cfd3dc","#ffffff"],"plush_bag_bunny":["#ffffff","#ffb3d9","#8a5533"],"phone_deco":["#ff3d9a","#cfd3dc","#2b2230"],"mittens":["#ffffff","#ff4d6d","#ff3d9a"],"hair_clips":["#cfd3dc","#ff3d9a","#2b2230"],"fur_earmuff":["#ffffff","#2b2230","#ff3d9a"],"cat_ears":["#2b2230","#ff3d9a","#ffffff"],"tiara_heart":["#cfd3dc","#ff3d9a"],"headband_pearl":["#2b2230","#ffffff","#ff3d9a"],"bandana":["#2b2230","#ff3d9a","#ff4d6d"],"knit_beanie":["#2b2230","#ffffff","#ff3d9a"],"snow_pin":["#cfd3dc","#ffffff"],"choker_heart":["#2b2230","#ff3d9a","#cfd3dc"],"pearl_necklace":["#ffffff","#2b2230"],"cross_chain":["#cfd3dc","#2b2230"],"fur_scarf":["#ffffff","#2b2230","#ff3d9a"],"fur_muffler":["#ffffff","#8a5533","#2b2230"],"star_drop":["#cfd3dc","#ff3d9a"]}'::jsonb)
on conflict (key) do update set value = excluded.value;

-- ── 2) 사기: schema-07 eco_buy + 색 검사 ──
create or replace function public.eco_buy(sku text, qty integer default 1, color text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; price integer; cost integer; item jsonb := null; cid text; acc text; code text;
        allowed jsonb; col text;
begin
  r := eco_row();
  if qty is null or qty < 1 or qty > 99 then return jsonb_build_object('error', 'qty'); end if;
  select c.price into price from catalog c where c.sku = eco_buy.sku and c.kind = 'buy';
  if price is null then return jsonb_build_object('error', 'unknown_item'); end if;
  if sku like 'cloth:%' then qty := 1; end if;
  cost := price * qty;
  if r.coins < cost then return jsonb_build_object('error', 'no_money', 'coins', r.coins); end if;
  if sku like 'cloth:%' then
    cid := substr(sku, 7);
    acc := (select value->>cid from catalog_meta where key = 'acc_colors');
    if acc is not null and exists (select 1 from jsonb_array_elements(r.items) e where e->>'id' = cid) then
      return jsonb_build_object('error', 'owned');
    end if;
    col := coalesce(acc, eco_color(color, '#ffffff'));
    allowed := (select value->cid from catalog_meta where key = 'cloth_colors');
    if acc is null and allowed is not null then
      if not exists (select 1 from jsonb_array_elements_text(allowed) a where lower(a) = col) then
        return jsonb_build_object('error', 'color');
      end if;
      if exists (select 1 from jsonb_array_elements(r.items) e where e->>'id' = cid and lower(e->>'color') = col) then
        return jsonb_build_object('error', 'owned');
      end if;
    end if;
    item := jsonb_build_object('uid', r.next_uid, 'id', cid, 'color', col);
    update player_economy set items = items || jsonb_build_array(item), next_uid = next_uid + 1 where user_id = auth.uid();
  elsif sku like 'room:%' then
    code := substr(sku, 6);
    update player_economy set room_items = room_items || jsonb_build_object(code, coalesce((room_items->>code)::int, 0) + qty)
    where user_id = auth.uid();
    item := jsonb_build_object('room', code, 'owned', room_owned(r, code) + qty);
  end if;
  update player_economy set coins = coins - cost, updated_at = now() where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), sku, qty, -cost);
  return jsonb_build_object('ok', true, 'coins', r.coins - cost, 'item', item);
end $$;

-- ── 3) 옛 색 보유 수 (조회만 — 관리자팀) ──
-- select e->>'id' as cloth, e->>'color' as color, count(*)
--   from player_economy p, jsonb_array_elements(p.items) e,
--        (select value from catalog_meta where key = 'cloth_colors') cc
--  where cc.value ? (e->>'id')
--    and not exists (select 1 from jsonb_array_elements_text(cc.value->(e->>'id')) a where lower(a) = lower(e->>'color'))
--  group by 1, 2 order by 3 desc;

-- ── 확인 (테스트 계정) ──
-- A: select eco_buy('cloth:heart_tee', 1, '#c9a0ff');  → { error: 'color' }   (라벤더 판매 중단)
-- B: select eco_buy('cloth:heart_tee', 1, '#ff3d9a');  → ok (핫핑크)
-- C: 다시 B                                             → { error: 'owned' }
-- D: select eco_buy('cloth:heart_tee', 1, '#2b2230');  → ok (블랙은 한 벌 더)
-- E: select eco_buy('cloth:leopard_tee');               → 지금처럼 (무늬 고정, cloth_colors 없음)
