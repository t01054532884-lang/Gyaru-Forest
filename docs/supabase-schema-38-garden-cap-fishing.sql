-- 🌷🎣 가든 칸별 납품 상한 + 낚시 값 낮춤 + 낚싯대 (제작자 결정 12/14, 기획 26번 9장) — 개발 3팀 초안
-- ⚠️ 적용 안 함. 제작자 승인 뒤 관리자팀이 적용. (개발 3팀은 실제 Supabase 에서 실행하지 않았음)
-- 순서: 이 파일 → node server/gen-catalog.mjs > docs/supabase-catalog.sql 적용 (가격표에 rod:* 줄과 kind 'rod' 가 들어 있어서,
--        이 파일보다 catalog.sql 을 먼저 돌리면 catalog_kind_check 에 'rod' 가 없어 실패함)
-- 선행: schema-04(catalog·eco_row·eco_log) · 08(garden) · 25(g_slots) · 33(garden_sell 'fresh') · 37(catalog_kind_check 'bgm')
-- 클라이언트는 이 파일 전에도 깨지지 않음: garden_state 에 sell_cap 이 없으면 옛 상한 500으로 보여 주고,
--   eco_buy_rod 가 없으면 "낚싯대 아직 들어오는 중" 안내만 함. 물고기 매입가는 서버 가격표 값으로 들어옴(화면은 받은 코인으로 표시).

-- ── 1) 가격표 종류에 낚싯대 추가: 'rod' = eco_buy_rod 로만 삼 (eco_buy 로는 못 삼 → 보유 기록 없이 돈만 나가는 일 없음) ──
alter table public.catalog drop constraint if exists catalog_kind_check;
alter table public.catalog add constraint catalog_kind_check check (kind in ('buy', 'sell', 'body', 'makeup', 'theme', 'premium', 'season', 'bgm', 'bgm_ruby', 'rod'));
insert into public.catalog (sku, kind, price) values
  ('rod:pink', 'rod', 1500),    -- 핑크 릴 낚싯대: 입질 6~12초 · 희귀 ×1.25
  ('rod:ribbon', 'rod', 4000),  -- 리본 카본 낚싯대: 4~9초 · ×1.5
  ('rod:gold', 'rod', 9000)     -- 골드 리본 낚싯대: 3~6초 · ×2
on conflict (sku) do update set kind = excluded.kind, price = excluded.price;
insert into public.catalog_meta (key, value) values ('fish_rods', '{"basic":0,"pink":1,"ribbon":2,"gold":3}'::jsonb)
on conflict (key) do update set value = excluded.value;

-- ── 2) 물고기 매입가 낮춤 (하루 300 상한은 그대로): 피라미 15→3 · 붕어 25→5 · 송어 45→10 · 금붕어 80→25 · 깡통 1 ──
update public.catalog set price = v.price
from (values ('fish:fish_minnow', 3), ('fish:fish_carp', 5), ('fish:fish_trout', 10), ('fish:fish_gold', 25)) as v(sku, price)
where catalog.sku = v.sku;

-- ── 3) 가든 칸 단계별 납품 상한: 6칸 450 · 10칸 550 · 15칸 650 · 20칸 750 (sellCapPerDay 500 은 옛 값으로 남김) ──
update public.catalog_meta set value = value || '{"sellCaps":[450,550,650,750]}'::jsonb where key = 'garden';

create or replace function public.g_cap(lv integer) returns integer
language sql stable security definer set search_path = public as $$
  select coalesce((g_cfg()->'sellCaps'->>least(greatest(lv, 0), jsonb_array_length(coalesce(g_cfg()->'sellCaps', '[]'::jsonb)) - 1))::int,
                  (g_cfg()->>'sellCapPerDay')::int) $$;
revoke execute on function public.g_cap(integer) from public, anon, authenticated;

-- 상태: schema-08 + 25(g_slots) 그대로 + sell_cap·sell_caps, sell_left 는 내 단계 상한 기준
create or replace function public.garden_state() returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; g jsonb; c jsonb := g_cfg(); unlocked jsonb; cap integer;
begin
  r := eco_row(); g := g_today(r.garden); cap := g_cap(g_int(g, 'lv'));
  select coalesce(jsonb_agg(k order by k), '[]'::jsonb) into unlocked
    from jsonb_each(c->'crops') e(k, v) where (v->>'unlock')::int <= g_int(g, 'hv');
  return jsonb_build_object('now', now(), 'coins', r.coins, 'plots', g_plots(),
    'level', g_int(g, 'lv'), 'slots', g_slots(g_int(g, 'lv')),
    'bag', coalesce(g->'bag', '{}'::jsonb), 'harvests', g_int(g, 'hv'), 'unlocked', unlocked,
    'boosts', g_int(g, 'boosts'), 'boost_used_today', g_int(g, 'bused'), 'boost_bought_today', g_int(g, 'bbought'),
    'sell_today', g_int(g, 'stoday'), 'sell_left', greatest(0, cap - g_int(g, 'stoday')),
    'sell_cap', cap, 'sell_caps', coalesce(c->'sellCaps', '[]'::jsonb),
    'tutorial', jsonb_build_object('seed', r.claims ? 'tut:fast_seed', 'boost', r.claims ? 'tut:free_boost'));
end $$;

-- 납품: schema-33 그대로 (☀️ 상쾌한 아침 +10% 포함), 상한만 g_cap(내 단계)
create or replace function public.garden_sell(crop text, qty integer default 1, shiny boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; g jsonb; c jsonb := g_cfg(); k text; have integer; price integer; gain integer; total integer; cap integer;
begin
  r := eco_row(); g := g_today(r.garden);
  if qty is null or qty < 1 or qty > 999 then return jsonb_build_object('error', 'qty'); end if;
  price := (c->'crops'->crop->>'sell')::int;
  if price is null then return jsonb_build_object('error', 'unknown_crop'); end if;
  k := crop || case when coalesce(shiny, false) then '*' else '' end;
  have := coalesce((g->'bag'->>k)::int, 0);
  if have < qty then return jsonb_build_object('error', 'not_owned', 'have', have); end if;
  gain := price * qty; cap := g_cap(g_int(g, 'lv'));
  if g->>'fresh' = g_kst() then gain := ceil(gain * 1.1)::int; end if; -- ☀️ 상쾌한 아침 +10%
  if g_int(g, 'stoday') + gain > cap then
    return jsonb_build_object('error', 'garden_cap', 'left', greatest(0, cap - g_int(g, 'stoday')), 'price', price); end if;
  total := case when r.earned_day = current_date then r.earned_today else 0 end;
  if total + gain > eco_daily_cap() then return jsonb_build_object('error', 'daily_cap', 'left', greatest(0, eco_daily_cap() - total)); end if;
  g := jsonb_set(g, '{bag}', (g->'bag') || jsonb_build_object(k, have - qty));
  g := jsonb_set(g, '{sold}', coalesce(g->'sold', '{}'::jsonb) || jsonb_build_object(crop, coalesce((g->'sold'->>crop)::int, 0) + qty));
  g := g || jsonb_build_object('stoday', g_int(g, 'stoday') + gain, 'soldt', g_int(g, 'soldt') + qty);
  update player_economy set coins = coins + gain, garden = g, earned_day = current_date, earned_today = total + gain, updated_at = now()
  where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'gcrop:' || k, qty, gain);
  return jsonb_build_object('ok', true, 'coins', r.coins + gain, 'gain', gain, 'bag', g->'bag',
    'sell_left', greatest(0, cap - g_int(g, 'stoday')), 'sell_cap', cap);
end $$;

-- ── 4) 낚싯대 사기: 더 높은 단계만, 가격은 가격표 rod:<id>, 보유 단계는 claims.rod (eco_state 의 claims 로 화면에 감) ──
create or replace function public.eco_buy_rod(id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; lv integer; price integer; have integer;
begin
  r := eco_row();
  lv := (select (value->>id)::int from catalog_meta where key = 'fish_rods');
  select c.price into price from catalog c where c.sku = 'rod:' || id and c.kind = 'rod';
  if lv is null or lv < 1 or price is null then return jsonb_build_object('error', 'unknown_item'); end if;
  have := coalesce((r.claims->>'rod')::int, 0);
  if lv <= have then return jsonb_build_object('error', 'owned', 'rod', have); end if;
  if r.coins < price then return jsonb_build_object('error', 'no_money', 'coins', r.coins); end if;
  update player_economy set coins = coins - price, claims = claims || jsonb_build_object('rod', lv), updated_at = now()
  where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'rod:' || id, 1, -price);
  return jsonb_build_object('ok', true, 'coins', r.coins - price, 'rod', lv);
end $$;
revoke execute on function public.eco_buy_rod(text) from public, anon;
grant execute on function public.eco_buy_rod(text) to authenticated;

notify pgrst, 'reload schema';

-- 확인 (적용 뒤):
-- select value->'sellCaps' from catalog_meta where key = 'garden';            → [450,550,650,750]
-- select sku, kind, price from catalog where sku like 'rod:%' or sku like 'fish:%' order by sku;
