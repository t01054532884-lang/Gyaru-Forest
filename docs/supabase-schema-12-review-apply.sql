-- 외부 검토 반영 확정 (기획 18번, 12/6): 서버 쪽
-- ① 신고 '임시 보호'는 제재(sanctions) 기능을 만들 때 kind 'temp_protect'로 (지금 서버엔 제재 표가 아직 없음 → 변경 없음)

-- F: 새 방은 처음 '나만 보기' (기존 방은 그대로)
alter table public.rooms alter column visibility set default 'private';

-- B: 처음 만든 외모는 시작 후 24시간 동안 무료로 다시 고르기 (튜토리얼 끝 판단은 화면 몫, 서버는 시간으로만)
create or replace function public.eco_body(new_body jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; cost integer := 0; b jsonb; hs text; free boolean;
begin
  r := eco_row();
  if not (r.claims ? 'start') then return jsonb_build_object('error', 'not_started'); end if;
  free := exists (select 1 from eco_log l where l.user_id = auth.uid() and l.sku = 'start' and l.at > now() - interval '24 hours');
  b := r.body;
  if (new_body ? 'faceShape') and new_body->>'faceShape' is distinct from b->>'faceShape' then
    cost := cost + (select price from catalog where sku = 'body:faceShape'); b := b || jsonb_build_object('faceShape', new_body->>'faceShape'); end if;
  if (new_body ? 'skin') and eco_color(new_body->>'skin', b->>'skin') is distinct from b->>'skin' then
    cost := cost + (select price from catalog where sku = 'body:skin'); b := b || jsonb_build_object('skin', eco_color(new_body->>'skin', b->>'skin')); end if;
  if (new_body ? 'hair') and eco_color(new_body->>'hair', b->>'hair') is distinct from b->>'hair' then
    cost := cost + (select price from catalog where sku = 'body:hair'); b := b || jsonb_build_object('hair', eco_color(new_body->>'hair', b->>'hair')); end if;
  hs := new_body->>'hairStyle';
  if hs is not null and hs is distinct from b->>'hairStyle' then
    if not exists (select 1 from catalog where sku = 'hairstyle:' || hs) then return jsonb_build_object('error', 'unknown_item'); end if;
    cost := cost + (select price from catalog where sku = 'hairstyle:' || hs); b := b || jsonb_build_object('hairStyle', hs); end if;
  if free then cost := 0; end if;
  if cost = 0 then
    update player_economy set body = b, updated_at = now() where user_id = auth.uid();
    return jsonb_build_object('ok', true, 'coins', r.coins, 'body', b, 'cost', 0, 'free_period', free);
  end if;
  if r.coins < cost then return jsonb_build_object('error', 'no_money', 'coins', r.coins, 'cost', cost); end if;
  update player_economy set coins = coins - cost, body = b, updated_at = now() where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'body', 1, -cost);
  return jsonb_build_object('ok', true, 'coins', r.coins - cost, 'body', b, 'cost', cost, 'free_period', false);
end $$;

-- 수확한 날 기록 (하루 첫 활동 확인용)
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
  g := g || jsonb_build_object('hv', hv, 'boosts', g_int(g, 'boosts') + bonus, 'hday', g_kst());
  perform g_save(g);
  return jsonb_build_object('ok', true, 'got', got, 'bonus_boost', bonus, 'bag', g->'bag', 'harvests', hv, 'boosts', g_int(g, 'boosts'));
end $$;

-- 튜토리얼 3단계 새 보상 first_roomshot 50
create or replace function public.claim_first(kind text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; amount integer; ok boolean := true; rm rooms;
begin
  r := eco_row();
  amount := case kind
    when 'first_prop' then 100 when 'first_save' then 100 when 'room_info' then 50 when 'first_visit' then 50
    when 'first_sticker' then 50 when 'first_outfit' then 50 when 'first_diary' then 100
    when 'first_plant' then 30 when 'first_harvest' then 50 when 'first_sell' then 50 when 'first_buy' then 50 when 'first_roomshot' then 50 else null end;
  if amount is null then return jsonb_build_object('error', 'unknown'); end if;
  if r.claims ? ('first:' || kind) then return jsonb_build_object('error', 'already'); end if;
  select * into rm from rooms where owner = auth.uid();
  if kind = 'first_save' then ok := coalesce(rm.version, 0) >= 1; end if;
  if kind = 'first_prop' then ok := exists (select 1 from jsonb_array_elements(rm.layout->'items') e where e->>'kind' = 'prop'); end if;
  if kind = 'room_info' then ok := coalesce(array_length(rm.tags, 1), 0) > 0 or rm.name not in (left((select nickname from profiles where id = auth.uid()) || '의 리본룸', 20), left((select nickname from profiles where id = auth.uid()) || '의 룸', 20), '나의 룸', '나의 리본룸'); end if;
  if kind = 'first_sticker' then ok := exists (select 1 from guestbook where writer = auth.uid()); end if;
  if kind = 'first_plant' then ok := g_int(r.garden, 'planted') > 0; end if;
  if kind = 'first_harvest' then ok := g_int(r.garden, 'hv') > 0; end if;
  if kind = 'first_sell' then ok := g_int(r.garden, 'soldt') > 0; end if;
  if kind = 'first_buy' then ok := exists (select 1 from eco_log l where l.user_id = auth.uid() and l.delta < 0
    and (l.sku like 'room:%' or l.sku like 'cloth:%')); end if;
  if not coalesce(ok, false) then return jsonb_build_object('error', 'not_yet'); end if;
  update player_economy set coins = coins + amount, claims = claims || jsonb_build_object('first:' || kind, true), updated_at = now()
  where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'first:' || kind, 1, amount);
  return jsonb_build_object('ok', true, 'coins', r.coins + amount, 'amount', amount);
end $$;

-- G: 하루 첫 활동 보상 — 방 저장·정원 수확 중 오늘 한 것이 있으면 +80 + 영양제 1 (한국 시간 하루 1번, 출석과 같은 날짜 칸을 써서 둘 중 하나만)
--    주(월~일) 중 5일 받으면 +250 + 영양제 3 (주 1번). 'story'는 스토리 서버가 생기면 확인 추가.
create or replace function public.claim_daily_first(kind text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; today date := (now() at time zone 'Asia/Seoul')::date; wk date; days integer; ok boolean := false;
        amount integer := 80; boosts integer := 1; week_bonus boolean := false; g jsonb;
begin
  r := eco_row();
  if kind not in ('room_save', 'harvest', 'story') then return jsonb_build_object('error', 'unknown'); end if;
  if r.claims->>'att_last' = today::text then return jsonb_build_object('error', 'already'); end if;
  if kind = 'room_save' then ok := exists (select 1 from rooms where owner = auth.uid() and (updated_at at time zone 'Asia/Seoul')::date = today and version >= 1); end if;
  if kind = 'harvest' then ok := coalesce(r.garden->>'hday' = today::text, false); end if;
  if kind = 'story' then return jsonb_build_object('error', 'not_ready'); end if;
  if not coalesce(ok, false) then return jsonb_build_object('error', 'not_yet'); end if;
  wk := date_trunc('week', today)::date;
  days := case when r.claims->>'dwk' = wk::text then coalesce((r.claims->>'dwk_days')::int, 0) else 0 end + 1;
  if days = 5 then week_bonus := true; amount := amount + 250; boosts := boosts + 3; end if;
  g := g_today(r.garden); g := g || jsonb_build_object('boosts', g_int(g, 'boosts') + boosts);
  update player_economy set coins = coins + amount, garden = g,
    claims = claims || jsonb_build_object('att_last', today, 'dwk', wk, 'dwk_days', days), updated_at = now()
  where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'daily:' || kind, days, amount);
  return jsonb_build_object('ok', true, 'coins', r.coins + amount, 'amount', amount, 'boosts_added', boosts, 'week_days', days, 'week_bonus', week_bonus);
end $$;
revoke execute on function public.claim_daily_first(text) from public, anon;
grant execute on function public.claim_daily_first(text) to authenticated;
revoke execute on function public.g_harvest(integer) from public, anon, authenticated;
notify pgrst, 'reload schema';
