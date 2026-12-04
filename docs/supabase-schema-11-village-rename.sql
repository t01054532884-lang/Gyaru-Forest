-- 이름 변경 '갸루 빌리지': 방 기본 이름 '○○의 리본룸' → '○○의 룸'
alter table public.rooms alter column name set default '나의 룸';
create or replace function public.on_profile_room() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into rooms (owner, name) values (new.id, left(new.nickname || '의 룸', 20)) on conflict do nothing;
  return new;
end $$;
-- 이름을 손대지 않은 방(예전 기본 이름 그대로)만 새 기본 이름으로
update public.rooms rm set name = left(p.nickname || '의 룸', 20)
from public.profiles p where p.id = rm.owner and rm.name in (left(p.nickname || '의 리본룸', 20), '나의 리본룸');

-- 첫 경험 'room_info': 새·예전 기본 이름이 아니면 '바꾼 것'으로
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
  if kind = 'room_info' then ok := coalesce(array_length(rm.tags, 1), 0) > 0 or rm.name not in (left((select nickname from profiles where id = auth.uid()) || '의 리본룸', 20), left((select nickname from profiles where id = auth.uid()) || '의 룸', 20), '나의 룸', '나의 리본룸'); end if;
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
notify pgrst, 'reload schema';
