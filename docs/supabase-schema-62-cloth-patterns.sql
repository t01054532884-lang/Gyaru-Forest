-- schema-62 (초안 · 개발 1팀 12/18 · 관리자팀 검토 뒤 적용): 🐆 옷 무늬 4종 · 옷 20개 (기획 46 1장, 제작자 확정 12/18)
-- (기획서의 'schema-56' — 번호가 이미 쓰여서 62 로)
-- 바뀌는 것
--   · 가진 옷 {uid, id, color} → 무늬 옷은 {uid, id, color: '#ffffff', pattern} (없으면 색 옷 — 지금 옷은 그대로)
--   · eco_buy(sku, qty, color, pattern): pattern 이 있으면
--       - catalog_meta 'cloth_patterns' 의 그 옷 목록 밖 → { error: 'pattern' }
--       - 같은 옷 + 같은 무늬를 이미 가짐            → { error: 'owned' }
--       - 값 = catalog 값 + catalog_meta 'pattern_plus'(20) · 색은 '#ffffff' 로 저장 (무늬는 색을 못 고름)
--     pattern 이 없으면 schema-53 그대로 (색 검사 · 같은 색 owned)
--   · 옛 3인자 eco_buy(text, integer, text) 는 지우고 4인자 하나로 (pattern default null → 옛 앱의 {sku, qty, color} 호출도 그대로 맞음 ·
--     같은 이름 함수가 둘이면 PostgREST 가 못 고를 수 있어서)
-- 바뀌지 않는 것: catalog 가격(무늬 줄 따로 안 만듦) · 방 소품(room:) 사기 · 색 옷 규칙
-- 앱: 1팀 클라이언트(상점 무늬 점 · paperdoll 무늬 채우기 · 가방 무늬 점)가 들어간 버전부터 무늬를 팔아요.
--   옛 앱(1.0.1)은 pattern 을 몰라서 무늬 옷이 흰색으로 보일 수 있음 — 46번 1-5 (iOS 심사 기간만, 관리자팀 확인)
-- 표는 src/avatar.js CLOTH_PATTERNS 와 같음 (server/gen-catalog.mjs 도 같은 값을 냄)

insert into public.catalog_meta (key, value) values ('cloth_patterns', '{"knit_crop":["leopard","zebra","heart"],"off_shoulder":["leopard","zebra","heart"],"zip_hoodie":["leopard","zebra","heart"],"fur_collar_jacket":["leopard","zebra","heart"],"corset_top":["leopard","zebra","heart"],"pleats":["leopard","zebra","check","heart"],"leather_pleats":["leopard","zebra","check","heart"],"denim_mini":["leopard","zebra","check","heart"],"tutu":["leopard","zebra","check","heart"],"slip_dress":["leopard","zebra"],"lace_babydoll":["leopard","zebra"],"knit_onepiece":["leopard","zebra"],"platform":["leopard","zebra"],"ugg_mini":["leopard","zebra"],"mini_bag_heart":["leopard","zebra","heart"],"chain_bag":["leopard","zebra","heart"],"bandana":["leopard","check"],"fur_earmuff":["leopard","check"],"knee_socks":["leopard","heart"],"snow_tights":["leopard","heart"]}'::jsonb), ('pattern_plus', '20'::jsonb)
on conflict (key) do update set value = excluded.value;

drop function if exists public.eco_buy(text, integer, text);
create or replace function public.eco_buy(sku text, qty integer default 1, color text default null, pattern text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; price integer; cost integer; item jsonb := null; cid text; acc text; code text;
        allowed jsonb; col text; pat text := nullif(pattern, ''); plus integer;
begin
  r := eco_row();
  if qty is null or qty < 1 or qty > 99 then return jsonb_build_object('error', 'qty'); end if;
  select c.price into price from catalog c where c.sku = eco_buy.sku and c.kind = 'buy';
  if price is null then return jsonb_build_object('error', 'unknown_item'); end if;
  if sku like 'cloth:%' then qty := 1; cid := substr(sku, 7); end if;
  -- 🐆 무늬
  if pat is not null then
    if cid is null then return jsonb_build_object('error', 'pattern'); end if;
    allowed := (select value->cid from catalog_meta where key = 'cloth_patterns');
    if allowed is null or not exists (select 1 from jsonb_array_elements_text(allowed) a where a = pat) then
      return jsonb_build_object('error', 'pattern');
    end if;
    if exists (select 1 from jsonb_array_elements(r.items) e where e->>'id' = cid and e->>'pattern' = pat) then
      return jsonb_build_object('error', 'owned');
    end if;
    plus := coalesce((select (value #>> '{}')::int from catalog_meta where key = 'pattern_plus'), 20);
    price := price + plus;
  end if;
  cost := price * qty;
  if r.coins < cost then return jsonb_build_object('error', 'no_money', 'coins', r.coins); end if;
  if cid is not null then
    if pat is not null then
      item := jsonb_build_object('uid', r.next_uid, 'id', cid, 'color', '#ffffff', 'pattern', pat);
    else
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
        if exists (select 1 from jsonb_array_elements(r.items) e where e->>'id' = cid and lower(e->>'color') = col and coalesce(e->>'pattern', '') = '') then
          return jsonb_build_object('error', 'owned');
        end if;
      end if;
      item := jsonb_build_object('uid', r.next_uid, 'id', cid, 'color', col);
    end if;
    update player_economy set items = items || jsonb_build_array(item), next_uid = next_uid + 1 where user_id = auth.uid();
  elsif sku like 'room:%' then
    code := substr(sku, 6);
    update player_economy set room_items = room_items || jsonb_build_object(code, coalesce((room_items->>code)::int, 0) + qty)
    where user_id = auth.uid();
    item := jsonb_build_object('room', code, 'owned', room_owned(r, code) + qty);
  end if;
  update player_economy set coins = coins - cost, updated_at = now() where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), case when pat is null then sku else sku || ':' || pat end, qty, -cost);
  return jsonb_build_object('ok', true, 'coins', r.coins - cost, 'item', item);
end $$;
revoke execute on function public.eco_buy(text, integer, text, text) from public, anon;
grant execute on function public.eco_buy(text, integer, text, text) to authenticated;

-- ── 확인 (테스트 계정, 닉네임 '점검·개발') ──
-- A: select eco_buy('cloth:pleats', 1, null, 'leopard');  → ok · 값 80+20 · item {color '#ffffff', pattern 'leopard'}
-- B: 다시 A                                               → { error: 'owned' }
-- C: select eco_buy('cloth:pleats', 1, null, 'polka');    → { error: 'pattern' }
-- D: select eco_buy('cloth:heart_tee', 1, null, 'zebra'); → { error: 'pattern' } (무늬 목록 밖 옷)
-- E: select eco_buy('cloth:pleats', 1, '#ff3d9a');        → schema-53 그대로 (색 옷 · 무늬 옷과 따로 셈)
