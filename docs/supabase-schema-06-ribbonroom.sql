-- 리본룸 보강 (기획 10번 문서 9번 목록 중 제작자 결정과 상관없는 것)
-- 보상(첫 경험·출석·낚시 한도) · 방 설정 · 방명록 · 프로필 · 찜 · 신고 종류

-- ── 방 설정 칸 (6번) ──
alter table public.rooms add column if not exists allow_quiet boolean not null default true;
alter table public.rooms add column if not exists guestbook_policy text not null default 'all'
  check (guestbook_policy in ('all', 'friends', 'closed'));
create or replace function public.set_room_options(quiet boolean default null, gb text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if gb is not null and gb not in ('all', 'friends', 'closed') then return jsonb_build_object('error', 'bad_value'); end if;
  update rooms set allow_quiet = coalesce(quiet, allow_quiet), guestbook_policy = coalesce(gb, guestbook_policy), updated_at = now()
  where owner = auth.uid();
  return jsonb_build_object('ok', true);
end $$;

-- ── 방명록 (7번): 볼 수 있는 방이면 친구 아니어도, 스티커 + 40자, 하루 1개, 주인이 숨기기 ──
alter table public.guestbook add column if not exists sticker text;
alter table public.guestbook add column if not exists hidden boolean not null default false;
alter table public.guestbook drop constraint if exists guestbook_body_check;
alter table public.guestbook add constraint guestbook_body_len check (char_length(body) between 0 and 40);
drop policy if exists "방명록 보기" on public.guestbook;
create policy "방명록 보기" on public.guestbook for select
  using (auth.uid() = owner or auth.uid() = writer or (not hidden and public.can_see_room(owner)));

create or replace function public.write_room_guestbook(owner_id uuid, msg text default '', sticker_id text default null) returns text
language plpgsql security definer set search_path = public as $$
declare pol text; me uuid := auth.uid();
begin
  if me is null then return 'login'; end if;
  if owner_id = me then return 'self'; end if;
  if not can_see_room(owner_id) then return 'unavailable'; end if;
  select guestbook_policy into pol from rooms where owner = owner_id;
  if pol = 'closed' then return 'closed'; end if;
  if pol = 'friends' and not are_friends(me, owner_id) then return 'friends_only'; end if;
  if coalesce(char_length(msg), 0) > 40 then return 'too_long'; end if;
  if coalesce(trim(msg), '') = '' and sticker_id is null then return 'empty'; end if;
  if exists (select 1 from guestbook where owner = owner_id and writer = me and created_at > now() - interval '1 day') then return 'daily_limit'; end if;
  insert into guestbook (owner, writer, body, sticker) values (owner_id, me, coalesce(trim(msg), ''), left(sticker_id, 30));
  return 'ok';
end $$;
create or replace function public.hide_guestbook(entry bigint, hide boolean default true) returns text
language sql security definer set search_path = public as $$
  update guestbook set hidden = hide where id = entry and owner = auth.uid() returning 'ok'
$$;

-- ── 프로필: 관심사 태그(최대 3) · 한 줄 소개(30자) (9번) ──
alter table public.profiles add column if not exists interest_tags text[] not null default '{}'
  check (coalesce(array_length(interest_tags, 1), 0) <= 3);
alter table public.profiles add column if not exists bio text not null default '' check (char_length(bio) <= 30);
grant update (interest_tags, bio) on public.profiles to authenticated;

-- ── 찜한 방 (13번) ──
create table if not exists public.room_favorites (
  user_id uuid references public.profiles on delete cascade,
  owner uuid references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, owner)
);
alter table public.room_favorites enable row level security;
create policy "내 찜" on public.room_favorites for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
revoke truncate, trigger, references on public.room_favorites from anon, authenticated;
revoke all on public.room_favorites from anon;

-- ── 신고 종류 (15번) ──
alter table public.reports add column if not exists channel text not null default 'chat'
  check (channel in ('chat', 'whisper', 'nickname', 'room_name', 'room_decor', 'guestbook', 'diary', 'other'));

-- ── 보상 (12번): 모두 서버가 지급 ──
-- 첫 경험 보상: 한 번씩, 합계 500
create or replace function public.claim_first(kind text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; amount integer; ok boolean := true; rm rooms;
begin
  r := eco_row();
  amount := case kind
    when 'first_prop' then 100 when 'first_save' then 100 when 'room_info' then 50 when 'first_visit' then 50
    when 'first_sticker' then 50 when 'first_outfit' then 50 when 'first_diary' then 100 else null end;
  if amount is null then return jsonb_build_object('error', 'unknown'); end if;
  if r.claims ? ('first:' || kind) then return jsonb_build_object('error', 'already'); end if;
  -- 서버가 확인할 수 있는 것은 확인
  select * into rm from rooms where owner = auth.uid();
  if kind = 'first_save' then ok := coalesce(rm.version, 0) >= 1; end if;
  if kind = 'first_prop' then ok := exists (select 1 from jsonb_array_elements(rm.layout->'items') e where e->>'kind' = 'prop'); end if;
  if kind = 'room_info' then ok := coalesce(array_length(rm.tags, 1), 0) > 0 or rm.name <> left((select nickname from profiles where id = auth.uid()) || '의 리본룸', 20); end if;
  if kind = 'first_sticker' then ok := exists (select 1 from guestbook where writer = auth.uid()); end if;
  if not ok then return jsonb_build_object('error', 'not_yet'); end if;
  update player_economy set coins = coins + amount, claims = claims || jsonb_build_object('first:' || kind, true), updated_at = now()
  where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'first:' || kind, 1, amount);
  return jsonb_build_object('ok', true, 'coins', r.coins + amount, 'amount', amount);
end $$;

-- 출석: 하루 80 (한국 시간 자정 기준), 연속 7일째 +250
create or replace function public.claim_attendance() returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; today date := (now() at time zone 'Asia/Seoul')::date; last date; streak integer; amount integer := 80;
begin
  r := eco_row();
  last := nullif(r.claims->>'att_last', '')::date;
  if last = today then return jsonb_build_object('error', 'already', 'streak', (r.claims->>'att_streak')::int); end if;
  streak := case when last = today - 1 then coalesce((r.claims->>'att_streak')::int, 0) + 1 else 1 end;
  if streak >= 7 then amount := amount + 250; end if;
  update player_economy set coins = coins + amount,
    claims = claims || jsonb_build_object('att_last', today, 'att_streak', case when streak >= 7 then 0 else streak end), updated_at = now()
  where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'attendance', streak, amount);
  return jsonb_build_object('ok', true, 'coins', r.coins + amount, 'amount', amount, 'streak', streak);
end $$;

-- 팔기: 물고기는 하루 300💰까지 (그 외는 전체 하루 상한 8,000)
create or replace function public.eco_sell(sku text, qty integer default 1) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; price integer; gain integer; today integer; fish_today integer; kst date := (now() at time zone 'Asia/Seoul')::date;
begin
  r := eco_row();
  if qty is null or qty < 1 or qty > 999 then return jsonb_build_object('error', 'qty'); end if;
  select c.price into price from catalog c where c.sku = eco_sell.sku and c.kind = 'sell';
  if price is null then return jsonb_build_object('error', 'unknown_item'); end if;
  gain := price * qty;
  if sku like 'fish:%' then
    fish_today := case when r.claims->>'fish_day' = kst::text then coalesce((r.claims->>'fish_today')::int, 0) else 0 end;
    if fish_today + gain > 300 then return jsonb_build_object('error', 'fish_cap', 'left', greatest(0, 300 - fish_today)); end if;
    update player_economy set claims = claims || jsonb_build_object('fish_day', kst, 'fish_today', fish_today + gain) where user_id = auth.uid();
  end if;
  today := case when r.earned_day = current_date then r.earned_today else 0 end;
  if today + gain > eco_daily_cap() then return jsonb_build_object('error', 'daily_cap', 'left', greatest(0, eco_daily_cap() - today)); end if;
  update player_economy set coins = coins + gain, earned_day = current_date, earned_today = today + gain, updated_at = now()
  where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), sku, qty, gain);
  return jsonb_build_object('ok', true, 'coins', r.coins + gain);
end $$;

-- get_room에 방 설정·방명록 정책 포함
create or replace function public.get_room(o uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when can_see_room(o) then
    (select jsonb_build_object('owner', r.owner, 'nick', p.nickname, 'bio', p.bio, 'interest_tags', p.interest_tags,
       'name', r.name, 'visibility', r.visibility, 'tags', r.tags, 'layout', r.layout, 'version', r.version,
       'allow_quiet', r.allow_quiet, 'guestbook_policy', r.guestbook_policy, 'mine', r.owner = auth.uid())
     from rooms r join profiles p on p.id = r.owner where r.owner = o)
  else null end
$$;

-- 권한
do $$ declare f text; begin
  foreach f in array array['set_room_options(boolean, text)', 'write_room_guestbook(uuid, text, text)', 'hide_guestbook(bigint, boolean)',
    'claim_first(text)', 'claim_attendance()', 'eco_sell(text, integer)', 'get_room(uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
