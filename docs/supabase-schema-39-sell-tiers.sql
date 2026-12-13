-- 💐🐟 가든·생선 판매 체감 구간 (제작자 12/14 "상한이 높아야 매일 열심히 하지. 이런 식이면 10분 하고 안 함", 기획 26번 10장) — 개발 3팀 초안
-- ⚠️ 적용 안 함. 제작자 승인 뒤 관리자팀이 적용. (개발 3팀은 실제 Supabase 에서 실행하지 않았음)
-- 순서: 이 파일 → node server/gen-catalog.mjs > docs/supabase-catalog.sql 적용 (catalog.sql 에 garden.sellTiers·fish_sell 이 같은 값으로 들어 있음)
-- 선행: schema-07(eco_sell·room_owned·room_placed) · 08(g_*) · 25(g_slots) · 33(☀️ fresh) · 38(g_cap·sellCaps)
--
-- 바뀌는 것
--  가든: 판매 기준값(납품가 합)이 내 칸 단계 C(450·550·650·750)까지 100% → 1.3C 까지 65% → 그 뒤 오늘 끝
--        (20칸: 제값 750 + 225어치 더 = 최대 약 896💰, ☀️ +10% 따로). 이제 상한을 넘는 수량은 'garden_cap' 대신 남은 만큼 팔 수 있게 화면이 맞춤
--  생선: 오늘 판 물고기 값 합 150까지 100% → 600까지 45% → 1,500까지 20% → 3,000까지 10% → 그 뒤 오늘 끝 (최대 약 682💰, 옛: 300 고정)
--  전체 하루 상한 eco_daily_cap 8,000 은 그대로 (가든 최대 약 986 + 생선 682 + 출석·보상 → 하루 최대 약 2,300)
-- 클라이언트는 이 파일 전에도 깨지지 않음: garden_state 에 sell_tiers 가 없으면 지금(38) 화면 그대로,
--   생선은 화면이 구간대로 '약 N💰'을 보여 주고, 실제로 받은 코인으로 안내함

-- ── 설정값 ──
update public.catalog_meta set value = value || '{"sellTiers":[[1,1],[1.3,0.65]]}'::jsonb where key = 'garden';
insert into public.catalog_meta (key, value) values ('fish_sell', '{"tiers":[[150,1],[600,0.45],[1500,0.2],[3000,0.1]]}'::jsonb)
on conflict (key) do update set value = excluded.value;

-- ── 구간 계산: pos = 오늘 이미 판 기준값, base = 이번 기준값, unit = 구간 단위 → 받는 코인(소수) ──
create or replace function public.tier_pay(pos numeric, base numeric, tiers jsonb, unit numeric) returns numeric
language plpgsql immutable as $$
declare t jsonb; e numeric; f numeric := 0; p numeric := pos; l numeric := base; take numeric; pay numeric := 0;
begin
  for t in select value from jsonb_array_elements(tiers) loop
    e := (t->>0)::numeric * unit;
    if p < e and l > 0 then
      take := least(l, e - greatest(p, f));
      pay := pay + take * (t->>1)::numeric; l := l - take; p := p + take;
    end if;
    f := e;
  end loop;
  return pay;
end $$;
create or replace function public.tier_end(tiers jsonb, unit numeric) returns numeric
language sql immutable as $$ select (tiers->(jsonb_array_length(tiers) - 1)->>0)::numeric * unit $$;
create or replace function public.tier_rate(pos numeric, tiers jsonb, unit numeric) returns numeric
language sql immutable as $$
  select coalesce((select (t->>1)::numeric from jsonb_array_elements(tiers) with ordinality x(t, i)
                   where pos < (t->>0)::numeric * unit order by i limit 1), 0) $$;
revoke execute on function public.tier_pay(numeric, numeric, jsonb, numeric), public.tier_end(jsonb, numeric), public.tier_rate(numeric, jsonb, numeric)
  from public, anon, authenticated;

-- 하루가 바뀌면 오늘 판 기준값(sbase)도 0으로 (schema-08 g_today + 'sbase')
create or replace function public.g_today(g jsonb) returns jsonb language sql stable as $$
  select case when g->>'day' = g_kst() then g
         else g || jsonb_build_object('day', g_kst(), 'bused', 0, 'bbought', 0, 'stoday', 0, 'sbase', 0) end $$;

-- ── 가든 상태: 38 + sell_tiers·sell_base, sell_left = 오늘 더 팔 수 있는 기준값 ──
create or replace function public.garden_state() returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; g jsonb; c jsonb := g_cfg(); unlocked jsonb; cap integer; tiers jsonb;
begin
  r := eco_row(); g := g_today(r.garden); cap := g_cap(g_int(g, 'lv'));
  tiers := coalesce(c->'sellTiers', '[[1,1]]'::jsonb);
  select coalesce(jsonb_agg(k order by k), '[]'::jsonb) into unlocked
    from jsonb_each(c->'crops') e(k, v) where (v->>'unlock')::int <= g_int(g, 'hv');
  return jsonb_build_object('now', now(), 'coins', r.coins, 'plots', g_plots(),
    'level', g_int(g, 'lv'), 'slots', g_slots(g_int(g, 'lv')),
    'bag', coalesce(g->'bag', '{}'::jsonb), 'harvests', g_int(g, 'hv'), 'unlocked', unlocked,
    'boosts', g_int(g, 'boosts'), 'boost_used_today', g_int(g, 'bused'), 'boost_bought_today', g_int(g, 'bbought'),
    'sell_today', g_int(g, 'stoday'), 'sell_base', g_int(g, 'sbase'),
    'sell_left', greatest(0, floor(tier_end(tiers, cap)) - g_int(g, 'sbase')),
    'sell_cap', cap, 'sell_caps', coalesce(c->'sellCaps', '[]'::jsonb), 'sell_tiers', tiers,
    'tutorial', jsonb_build_object('seed', r.claims ? 'tut:fast_seed', 'boost', r.claims ? 'tut:free_boost'));
end $$;

-- ── 가든 납품: 38 그대로 + 체감 구간 (기준값 sbase 로 비율, 받은 코인은 stoday) ──
create or replace function public.garden_sell(crop text, qty integer default 1, shiny boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; g jsonb; c jsonb := g_cfg(); k text; have integer; price integer; gain integer; total integer;
        cap integer; tiers jsonb; base integer; sb integer; endb integer;
begin
  r := eco_row(); g := g_today(r.garden);
  if qty is null or qty < 1 or qty > 999 then return jsonb_build_object('error', 'qty'); end if;
  price := (c->'crops'->crop->>'sell')::int;
  if price is null then return jsonb_build_object('error', 'unknown_crop'); end if;
  k := crop || case when coalesce(shiny, false) then '*' else '' end;
  have := coalesce((g->'bag'->>k)::int, 0);
  if have < qty then return jsonb_build_object('error', 'not_owned', 'have', have); end if;
  cap := g_cap(g_int(g, 'lv')); tiers := coalesce(c->'sellTiers', '[[1,1]]'::jsonb);
  base := price * qty; sb := g_int(g, 'sbase'); endb := floor(tier_end(tiers, cap))::int;
  if sb + base > endb then
    return jsonb_build_object('error', 'garden_cap', 'left', greatest(0, endb - sb), 'left_qty', greatest(0, (endb - sb) / price), 'price', price); end if;
  gain := ceil(tier_pay(sb, base, tiers, cap) * case when g->>'fresh' = g_kst() then 1.1 else 1 end)::int; -- ☀️ 상쾌한 아침 +10%
  total := case when r.earned_day = current_date then r.earned_today else 0 end;
  if total + gain > eco_daily_cap() then return jsonb_build_object('error', 'daily_cap', 'left', greatest(0, eco_daily_cap() - total)); end if;
  g := jsonb_set(g, '{bag}', (g->'bag') || jsonb_build_object(k, have - qty));
  g := jsonb_set(g, '{sold}', coalesce(g->'sold', '{}'::jsonb) || jsonb_build_object(crop, coalesce((g->'sold'->>crop)::int, 0) + qty));
  g := g || jsonb_build_object('stoday', g_int(g, 'stoday') + gain, 'sbase', sb + base, 'soldt', g_int(g, 'soldt') + qty);
  update player_economy set coins = coins + gain, garden = g, earned_day = current_date, earned_today = total + gain, updated_at = now()
  where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'gcrop:' || k, qty, gain);
  return jsonb_build_object('ok', true, 'coins', r.coins + gain, 'gain', gain, 'bag', g->'bag',
    'sell_left', greatest(0, endb - sb - base), 'sell_base', sb + base, 'sell_cap', cap, 'rate', tier_rate(sb + base, tiers, cap));
end $$;

-- ── 팔기: schema-07 그대로 + 생선은 체감 구간 (claims.fish_base = 오늘 판 물고기 값 합, fish_today = 받은 코인) ──
create or replace function public.eco_sell(sku text, qty integer default 1) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; price integer; gain integer; today integer; fish_base integer := 0; fish_today integer := 0; code text; spare integer;
        kst date := (now() at time zone 'Asia/Seoul')::date; tiers jsonb; endb integer; base integer;
begin
  r := eco_row();
  if qty is null or qty < 1 or qty > 999 then return jsonb_build_object('error', 'qty'); end if;
  select c.price into price from catalog c where c.sku = eco_sell.sku and c.kind = 'sell';
  if price is null then return jsonb_build_object('error', 'unknown_item'); end if;
  gain := price * qty;
  if sku like 'roomsell:%' then
    code := substr(sku, 10);
    spare := room_owned(r, code) - room_placed(auth.uid(), code);
    if spare < qty then return jsonb_build_object('error', 'not_owned', 'spare', greatest(0, spare)); end if;
  end if;
  if sku like 'fish:%' then
    tiers := coalesce((select value->'tiers' from catalog_meta where key = 'fish_sell'), '[[300,1]]'::jsonb);
    if r.claims->>'fish_day' = kst::text then
      fish_today := coalesce((r.claims->>'fish_today')::int, 0);
      fish_base := coalesce((r.claims->>'fish_base')::int, fish_today); -- 38 이전 기록은 받은 코인 = 기준값으로 봄
    end if;
    base := price * qty; endb := floor(tier_end(tiers, 1))::int;
    if fish_base + base > endb then
      return jsonb_build_object('error', 'fish_cap', 'left', greatest(0, endb - fish_base), 'left_qty', greatest(0, (endb - fish_base) / greatest(price, 1))); end if;
    gain := ceil(tier_pay(fish_base, base, tiers, 1))::int;
  end if;
  today := case when r.earned_day = current_date then r.earned_today else 0 end;
  if today + gain > eco_daily_cap() then return jsonb_build_object('error', 'daily_cap', 'left', greatest(0, eco_daily_cap() - today)); end if;
  if sku like 'fish:%' then
    update player_economy set claims = claims || jsonb_build_object('fish_day', kst, 'fish_today', fish_today + gain, 'fish_base', fish_base + base)
    where user_id = auth.uid();
  end if;
  if code is not null then
    update player_economy set room_items = room_items || jsonb_build_object(code, coalesce((room_items->>code)::int, 0) - qty)
    where user_id = auth.uid();
  end if;
  update player_economy set coins = coins + gain, earned_day = current_date, earned_today = today + gain, updated_at = now()
  where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), sku, qty, gain);
  return case when sku like 'fish:%'
    then jsonb_build_object('ok', true, 'coins', r.coins + gain, 'gain', gain, 'fish_day', kst, 'fish_base', fish_base + base, 'rate', tier_rate(fish_base + base, tiers, 1))
    else jsonb_build_object('ok', true, 'coins', r.coins + gain) end;
end $$;

notify pgrst, 'reload schema';

-- 확인 (적용 뒤):
-- select value->'sellTiers' from catalog_meta where key = 'garden';   → [[1,1],[1.3,0.65]]
-- select value from catalog_meta where key = 'fish_sell';              → {"tiers":[[150,1],[600,0.45],[1500,0.2],[3000,0.1]]}
-- select tier_pay(0, 3000, '[[150,1],[600,0.45],[1500,0.2],[3000,0.1]]', 1);  → 682.5
-- select tier_pay(0, 975, '[[1,1],[1.3,0.65]]', 750);                         → 896.25
