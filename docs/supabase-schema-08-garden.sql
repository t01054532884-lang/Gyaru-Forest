-- 🌷 리본 가든 서버 (기획 13번 5장). 시각·가격·개수는 전부 서버가 정한다. 화면은 칸 번호·재료 이름만 보냄.
-- 순서: 07 다음 이 파일 → docs/supabase-catalog.sql (catalog_meta 'garden' = src/garden.js 값)
-- 하루 기준은 한국 시간 자정. 모든 함수는 eco_row() 로 내 경제 줄을 잠가서 연타·동시 호출이 한 줄씩 처리됨.

-- ── 표 ──
create table if not exists public.garden_plots (
  owner uuid not null references public.profiles on delete cascade,
  plot smallint not null check (plot between 0 and 17),
  crop text not null,
  planted_at timestamptz not null default now(),
  ready_at timestamptz not null,
  shiny boolean not null default false,   -- 심을 때 서버가 정함, 다 자라기 전엔 화면에 안 알려 줌
  watered boolean not null default false,
  boosts smallint not null default 0 check (boosts between 0 and 2),
  primary key (owner, plot)
);
alter table public.garden_plots enable row level security;   -- 정책 없음 = 직접 읽기·쓰기 불가, 함수로만
revoke all on public.garden_plots from anon, authenticated;

-- 가방·누적·하루 횟수: player_economy.garden
-- { lv: 0~2, bag: {daisy: n, "daisy*": n(반짝)}, hv: 누적 수확, hvc: {재료: 수확}, sold: {재료: 납품}, soldt, planted,
--   boosts: 가진 영양제, day: 'YYYY-MM-DD'(한국), bused: 오늘 쓴 영양제, bbought: 오늘 산 영양제, stoday: 오늘 납품 💰 }
alter table public.player_economy add column if not exists garden jsonb not null default '{}'::jsonb;

-- ── 도우미 (직접 호출 불가) ──
create or replace function public.g_cfg() returns jsonb language sql stable security definer set search_path = public as $$
  select value from catalog_meta where key = 'garden' $$;

create or replace function public.g_kst() returns text language sql stable as $$
  select ((now() at time zone 'Asia/Seoul')::date)::text $$;

-- 오늘 기준으로 맞춘 garden 값 (날짜가 바뀌었으면 하루 횟수 0으로)
create or replace function public.g_today(g jsonb) returns jsonb language sql stable as $$
  select case when g->>'day' = g_kst() then g
         else g || jsonb_build_object('day', g_kst(), 'bused', 0, 'bbought', 0, 'stoday', 0) end $$;

create or replace function public.g_int(g jsonb, k text) returns integer language sql immutable as $$
  select coalesce((g->>k)::int, 0) $$;

create or replace function public.g_save(g jsonb) returns void language sql security definer set search_path = public as $$
  update player_economy set garden = g, updated_at = now() where user_id = auth.uid() $$;

-- 화면에 줄 내 칸 목록 (반짝은 다 자란 칸만 공개)
create or replace function public.g_plots() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('plot', p.plot, 'crop', p.crop, 'planted_at', p.planted_at, 'ready_at', p.ready_at,
    'ready', p.ready_at <= now(), 'watered', p.watered, 'boosts', p.boosts,
    'shiny', case when p.ready_at <= now() then p.shiny else null end) order by p.plot), '[]'::jsonb)
  from garden_plots p where p.owner = auth.uid() $$;

-- ── 상태 ──
create or replace function public.garden_state() returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; g jsonb; c jsonb := g_cfg(); unlocked jsonb;
begin
  r := eco_row(); g := g_today(r.garden);
  select coalesce(jsonb_agg(k order by k), '[]'::jsonb) into unlocked
    from jsonb_each(c->'crops') e(k, v) where (v->>'unlock')::int <= g_int(g, 'hv');
  return jsonb_build_object('now', now(), 'coins', r.coins, 'plots', g_plots(),
    'level', g_int(g, 'lv'), 'slots', (g_int(g, 'lv') + 1) * (c->>'slotsPerLevel')::int,
    'bag', coalesce(g->'bag', '{}'::jsonb), 'harvests', g_int(g, 'hv'), 'unlocked', unlocked,
    'boosts', g_int(g, 'boosts'), 'boost_used_today', g_int(g, 'bused'), 'boost_bought_today', g_int(g, 'bbought'),
    'sell_today', g_int(g, 'stoday'), 'sell_left', greatest(0, (c->>'sellCapPerDay')::int - g_int(g, 'stoday')),
    'tutorial', jsonb_build_object('seed', r.claims ? 'tut:fast_seed', 'boost', r.claims ? 'tut:free_boost'));
end $$;

-- ── 심기 ──
create or replace function public.garden_plant(plot integer, crop text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; g jsonb; c jsonb := g_cfg(); cr jsonb; slots integer;
begin
  r := eco_row(); g := g_today(r.garden);
  cr := c->'crops'->crop;
  if cr is null then return jsonb_build_object('error', 'unknown_crop'); end if;
  slots := (g_int(g, 'lv') + 1) * (c->>'slotsPerLevel')::int;
  if plot is null or plot < 0 or plot >= slots then return jsonb_build_object('error', 'bad_plot'); end if;
  if (cr->>'unlock')::int > g_int(g, 'hv') then return jsonb_build_object('error', 'locked', 'need', (cr->>'unlock')::int); end if;
  if exists (select 1 from garden_plots p where p.owner = auth.uid() and p.plot = garden_plant.plot) then
    return jsonb_build_object('error', 'occupied'); end if;
  if r.coins < (cr->>'seed')::int then return jsonb_build_object('error', 'coins'); end if;
  insert into garden_plots (owner, plot, crop, ready_at, shiny)
    values (auth.uid(), plot, crop, now() + make_interval(mins => (cr->>'min')::int), random() < (c->>'shinyRate')::float);
  g := g || jsonb_build_object('planted', g_int(g, 'planted') + 1);
  update player_economy set coins = coins - (cr->>'seed')::int, garden = g, updated_at = now() where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'gseed:' || crop, 1, -(cr->>'seed')::int);
  return jsonb_build_object('ok', true, 'coins', r.coins - (cr->>'seed')::int, 'plots', g_plots());
end $$;

-- 튜토리얼 첫 씨앗: 계정당 1번, 데이지 1분짜리, 씨앗값 0
create or replace function public.garden_tutorial_seed(plot integer default 0) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; g jsonb; c jsonb := g_cfg(); slots integer;
begin
  r := eco_row(); g := g_today(r.garden);
  if r.claims ? 'tut:fast_seed' then return jsonb_build_object('error', 'already'); end if;
  slots := (g_int(g, 'lv') + 1) * (c->>'slotsPerLevel')::int;
  if plot is null or plot < 0 or plot >= slots then return jsonb_build_object('error', 'bad_plot'); end if;
  if exists (select 1 from garden_plots p where p.owner = auth.uid() and p.plot = garden_tutorial_seed.plot) then
    return jsonb_build_object('error', 'occupied'); end if;
  insert into garden_plots (owner, plot, crop, ready_at, shiny)
    values (auth.uid(), plot, c->>'tutorialCrop', now() + make_interval(mins => (c->>'tutorialMin')::int), false);
  g := g || jsonb_build_object('planted', g_int(g, 'planted') + 1);
  update player_economy set garden = g, claims = claims || '{"tut:fast_seed": true}'::jsonb, updated_at = now() where user_id = auth.uid();
  return jsonb_build_object('ok', true, 'plots', g_plots());
end $$;

-- ── 물 주기: 무료, 심을 때마다 칸당 1번, 남은 시간 × 0.7 ──
create or replace function public.garden_water(plot integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p garden_plots; c jsonb := g_cfg();
begin
  perform eco_row();
  select * into p from garden_plots gp where gp.owner = auth.uid() and gp.plot = garden_water.plot for update;
  if not found then return jsonb_build_object('error', 'empty'); end if;
  if p.ready_at <= now() then return jsonb_build_object('error', 'ready'); end if;
  if p.watered then return jsonb_build_object('error', 'already'); end if;
  update garden_plots gp set watered = true, ready_at = now() + (p.ready_at - now()) * (c->>'water')::float
    where gp.owner = auth.uid() and gp.plot = garden_water.plot returning * into p;
  return jsonb_build_object('ok', true, 'ready_at', p.ready_at, 'now', now());
end $$;

-- ── 영양제: 칸당 2번, 하루 10개, 남은 시간 −1시간 ──
create or replace function public.garden_boost(plot integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; g jsonb; p garden_plots; c jsonb := g_cfg();
begin
  r := eco_row(); g := g_today(r.garden);
  select * into p from garden_plots gp where gp.owner = auth.uid() and gp.plot = garden_boost.plot for update;
  if not found then return jsonb_build_object('error', 'empty'); end if;
  if p.ready_at <= now() then return jsonb_build_object('error', 'ready'); end if;
  if p.boosts >= (c->>'boostPerPlot')::int then return jsonb_build_object('error', 'plot_max'); end if;
  if g_int(g, 'bused') >= (c->>'boostPerDay')::int then return jsonb_build_object('error', 'day_max'); end if;
  if g_int(g, 'boosts') < 1 then return jsonb_build_object('error', 'no_boost'); end if;
  update garden_plots gp set boosts = gp.boosts + 1,
    ready_at = greatest(now(), p.ready_at - make_interval(mins => (c->>'boostMin')::int))
    where gp.owner = auth.uid() and gp.plot = garden_boost.plot returning * into p;
  g := g || jsonb_build_object('boosts', g_int(g, 'boosts') - 1, 'bused', g_int(g, 'bused') + 1);
  perform g_save(g);
  return jsonb_build_object('ok', true, 'ready_at', p.ready_at, 'ready', p.ready_at <= now(), 'now', now(),
    'boosts', g_int(g, 'boosts'), 'boost_used_today', g_int(g, 'bused'));
end $$;

-- 영양제 사기: 40💰, 하루 5개 (현금 결제 경로 없음)
create or replace function public.garden_buy_boost(qty integer default 1) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; g jsonb; c jsonb := g_cfg(); cost integer;
begin
  r := eco_row(); g := g_today(r.garden);
  if qty is null or qty < 1 or qty > 5 then return jsonb_build_object('error', 'qty'); end if;
  if g_int(g, 'bbought') + qty > (c->>'boostBuyPerDay')::int then
    return jsonb_build_object('error', 'day_max', 'left', greatest(0, (c->>'boostBuyPerDay')::int - g_int(g, 'bbought'))); end if;
  cost := qty * (c->>'boostPrice')::int;
  if r.coins < cost then return jsonb_build_object('error', 'coins'); end if;
  g := g || jsonb_build_object('boosts', g_int(g, 'boosts') + qty, 'bbought', g_int(g, 'bbought') + qty);
  update player_economy set coins = coins - cost, garden = g, updated_at = now() where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'gboost', qty, -cost);
  return jsonb_build_object('ok', true, 'coins', r.coins - cost, 'boosts', g_int(g, 'boosts'));
end $$;

-- 튜토리얼 영양제 1개 무료 (계정당 1번)
create or replace function public.garden_tutorial_boost() returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; g jsonb;
begin
  r := eco_row(); g := g_today(r.garden);
  if r.claims ? 'tut:free_boost' then return jsonb_build_object('error', 'already'); end if;
  g := g || jsonb_build_object('boosts', g_int(g, 'boosts') + 1);
  update player_economy set garden = g, claims = claims || '{"tut:free_boost": true}'::jsonb, updated_at = now() where user_id = auth.uid();
  return jsonb_build_object('ok', true, 'boosts', g_int(g, 'boosts'));
end $$;

-- ── 수확: 다 자란 칸만, 칸을 지우면서 가방 +1. 10번마다 영양제 +1 ──
create or replace function public.g_harvest(only_plot integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; g jsonb; c jsonb := g_cfg(); got jsonb := '[]'::jsonb; x record; k text; hv integer; bonus integer := 0;
begin
  r := eco_row(); g := g_today(r.garden); hv := g_int(g, 'hv');
  for x in delete from garden_plots gp where gp.owner = auth.uid() and gp.ready_at <= now()
           and (only_plot is null or gp.plot = only_plot) returning gp.plot, gp.crop, gp.shiny loop
    k := x.crop || case when x.shiny then '*' else '' end;
    g := jsonb_set(g, '{bag}', coalesce(g->'bag', '{}'::jsonb) || jsonb_build_object(k, coalesce((g->'bag'->>k)::int, 0) + 1));
    g := jsonb_set(g, '{hvc}', coalesce(g->'hvc', '{}'::jsonb) || jsonb_build_object(x.crop, coalesce((g->'hvc'->>x.crop)::int, 0) + 1));
    hv := hv + 1;
    if hv % (c->>'boostEveryHarvest')::int = 0 then bonus := bonus + 1; end if;
    got := got || jsonb_build_object('plot', x.plot, 'crop', x.crop, 'shiny', x.shiny);
  end loop;
  if jsonb_array_length(got) = 0 then return jsonb_build_object('error', 'not_ready'); end if;
  g := g || jsonb_build_object('hv', hv, 'boosts', g_int(g, 'boosts') + bonus);
  perform g_save(g);
  return jsonb_build_object('ok', true, 'got', got, 'bonus_boost', bonus, 'bag', g->'bag', 'harvests', hv, 'boosts', g_int(g, 'boosts'));
end $$;

create or replace function public.garden_harvest(plot integer) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if plot is null then return jsonb_build_object('error', 'bad_plot'); end if;
  return g_harvest(plot);
end $$;

create or replace function public.garden_harvest_all() returns jsonb
language plpgsql security definer set search_path = public as $$
begin return g_harvest(null); end $$;

-- ── 납품: 가방에 있는 만큼만, 정원 하루 500💰 + 전체 하루 8,000 ──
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
  gain := price * qty; cap := (c->>'sellCapPerDay')::int;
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
    'sell_left', greatest(0, cap - g_int(g, 'stoday')));
end $$;

-- ── 넓히기: 6 → 12 (300) → 18 (800) ──
create or replace function public.garden_expand() returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; g jsonb; c jsonb := g_cfg(); lv integer; cost integer;
begin
  r := eco_row(); g := g_today(r.garden); lv := g_int(g, 'lv');
  if lv >= jsonb_array_length(c->'expand') then return jsonb_build_object('error', 'max'); end if;
  cost := (c->'expand'->>lv)::int;
  if r.coins < cost then return jsonb_build_object('error', 'coins', 'cost', cost); end if;
  g := g || jsonb_build_object('lv', lv + 1);
  update player_economy set coins = coins - cost, garden = g, updated_at = now() where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'gexpand:' || (lv + 1), 1, -cost);
  return jsonb_build_object('ok', true, 'coins', r.coins - cost, 'level', lv + 1, 'slots', (lv + 2) * (c->>'slotsPerLevel')::int);
end $$;

-- ── 첫 경험 보상 확장: 정원 4종은 실제 기록이 있을 때만 ──
create or replace function public.claim_first(kind text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; amount integer; ok boolean := true; rm rooms;
begin
  r := eco_row();
  amount := case kind
    when 'first_prop' then 100 when 'first_save' then 100 when 'room_info' then 50 when 'first_visit' then 50
    when 'first_sticker' then 50 when 'first_outfit' then 50 when 'first_diary' then 100
    when 'first_plant' then 30 when 'first_harvest' then 50 when 'first_sell' then 50 when 'first_buy' then 50 else null end;
  if amount is null then return jsonb_build_object('error', 'unknown'); end if;
  if r.claims ? ('first:' || kind) then return jsonb_build_object('error', 'already'); end if;
  select * into rm from rooms where owner = auth.uid();
  if kind = 'first_save' then ok := coalesce(rm.version, 0) >= 1; end if;
  if kind = 'first_prop' then ok := exists (select 1 from jsonb_array_elements(rm.layout->'items') e where e->>'kind' = 'prop'); end if;
  if kind = 'room_info' then ok := coalesce(array_length(rm.tags, 1), 0) > 0 or rm.name <> left((select nickname from profiles where id = auth.uid()) || '의 리본룸', 20); end if;
  if kind = 'first_sticker' then ok := exists (select 1 from guestbook where writer = auth.uid()); end if;
  if kind = 'first_plant' then ok := g_int(r.garden, 'planted') > 0; end if;
  if kind = 'first_harvest' then ok := g_int(r.garden, 'hv') > 0; end if;
  if kind = 'first_sell' then ok := g_int(r.garden, 'soldt') > 0; end if;
  if kind = 'first_buy' then ok := exists (select 1 from eco_log l where l.user_id = auth.uid() and l.delta < 0
    and (l.sku like 'room:%' or l.sku like 'cloth:%')); end if;
  if not ok then return jsonb_build_object('error', 'not_yet'); end if;
  update player_economy set coins = coins + amount, claims = claims || jsonb_build_object('first:' || kind, true), updated_at = now()
  where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'first:' || kind, 1, amount);
  return jsonb_build_object('ok', true, 'coins', r.coins + amount, 'amount', amount);
end $$;

-- ── 권한 ──
do $$ declare f text; begin
  foreach f in array array['g_cfg()', 'g_kst()', 'g_today(jsonb)', 'g_int(jsonb, text)', 'g_save(jsonb)', 'g_plots()', 'g_harvest(integer)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array['garden_state()', 'garden_plant(integer, text)', 'garden_tutorial_seed(integer)', 'garden_water(integer)',
    'garden_boost(integer)', 'garden_buy_boost(integer)', 'garden_tutorial_boost()', 'garden_harvest(integer)', 'garden_harvest_all()',
    'garden_sell(text, integer, boolean)', 'garden_expand()', 'claim_first(text)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
revoke update, insert, delete, truncate on public.player_economy from anon, authenticated;
notify pgrst, 'reload schema';
