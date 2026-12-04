-- 🏠 내 홈피 + 😊 지금 기분 · 📝 스토리 (기획 11번 4·5장 · 14번, 1팀 요청서 dev1-home-story-request.md)
-- 글 검사: 서버(SQL)는 개인정보(전화·이메일·링크)만 막음. 욕설은 화면 필터 + 신고.
-- 팔로우 표가 아직 없어 공개 범위 'followers'는 지금 친구와 같게 취급.

create or replace function public.text_private(t text) returns boolean
language sql immutable as $$
  select coalesce(t, '') ~* '(01[016789][\s.-]?\d{3,4}[\s.-]?\d{4})|([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})|(https?://|www\.|\.com\b|\.kr\b|open\.kakao)' $$;

-- ── 표 ──
create table if not exists public.homes (
  owner uuid primary key references public.profiles on delete cascade,
  intro text not null default '' check (char_length(intro) <= 30),
  banner_path text,
  theme text not null default 'ribbon_pink',
  bgm text not null default 'bgm_01',
  visibility text not null default 'friends' check (visibility in ('public', 'friends', 'private')),
  mood jsonb, mood_day date,
  today integer not null default 0, today_day date, total integer not null default 0,
  updated_at timestamptz not null default now()
);
create table if not exists public.home_visits (
  owner uuid not null references public.profiles on delete cascade,
  visitor uuid not null references public.profiles on delete cascade,
  day date not null,
  primary key (owner, visitor, day)
);
create table if not exists public.home_notes (
  id bigint generated always as identity primary key,
  owner uuid not null references public.profiles on delete cascade,
  author uuid not null references public.profiles on delete cascade,
  text text not null check (char_length(text) between 1 and 20),
  status text not null default 'pending' check (status in ('pending', 'approved', 'hidden')),
  at timestamptz not null default now(),
  unique (owner, author)
);
create table if not exists public.banner_photos (
  key text primary key,
  uid uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references public.profiles on delete cascade,
  kind text not null check (kind in ('mood', 'text', 'room', 'photo')),
  emoji text, pose text, text text, path text,
  aud_groups uuid[] not null default '{}', aud_friends boolean not null default true, aud_followers boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists stories_owner_idx on public.stories (owner, created_at desc);
create index if not exists stories_recent_idx on public.stories (created_at desc);
create table if not exists public.story_seen (
  story_id uuid not null references public.stories on delete cascade,
  uid uuid not null references public.profiles on delete cascade,
  at timestamptz not null default now(),
  primary key (story_id, uid)
);
do $$ declare t text; begin
  foreach t in array array['homes', 'home_visits', 'home_notes', 'banner_photos', 'stories', 'story_seen'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

create or replace function public.kst_today() returns date language sql stable as $$ select (now() at time zone 'Asia/Seoul')::date $$;

-- 홈피 볼 수 있나
create or replace function public.home_can_view(viewer uuid, o uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select viewer = o or (viewer is not null and not is_blocked_either(viewer, o) and
    case coalesce((select visibility from homes where owner = o), 'friends')
      when 'public' then true
      when 'friends' then are_friends(viewer, o) or share_group(viewer, o)
      else false end) $$;

-- 스토리 볼 수 있나 (모임 대상·친구 대상·팔로워=친구)
create or replace function public.story_can_view(viewer uuid, s stories) returns boolean
language sql stable security definer set search_path = public as $$
  select viewer = s.owner or (viewer is not null and not is_blocked_either(viewer, s.owner) and (
    exists (select 1 from group_members m join groups g on g.id = m.group_id and g.deleted_at is null
            where m.uid = viewer and m.group_id = any (s.aud_groups) and exists (select 1 from group_members o where o.group_id = m.group_id and o.uid = s.owner))
    or ((s.aud_friends or s.aud_followers) and are_friends(viewer, s.owner)))) $$;

-- ── 홈피 ──
create or replace function public.home_get(owner uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare h homes; nick text;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  select nickname into nick from profiles p where p.id = home_get.owner;
  if nick is null then return jsonb_build_object('error', 'not_found'); end if;
  if is_blocked_either(auth.uid(), home_get.owner) then return jsonb_build_object('error', 'unavailable'); end if;
  if not home_can_view(auth.uid(), home_get.owner) then return jsonb_build_object('error', 'private'); end if;
  insert into homes (owner) values (home_get.owner) on conflict do nothing;
  select * into h from homes x where x.owner = home_get.owner;
  return jsonb_build_object('owner', h.owner, 'nick', nick, 'intro', h.intro, 'banner_path', h.banner_path, 'theme', h.theme, 'bgm', h.bgm,
    'visibility', h.visibility, 'tags', (select tags from rooms where rooms.owner = h.owner),
    'mood', case when h.mood_day = kst_today() then h.mood else null end,
    'today', case when h.today_day = kst_today() then h.today else 0 end, 'total', h.total,
    'notes', (select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'author', n.author, 'author_nick', p.nickname, 'text', n.text, 'at', n.at) order by n.at desc), '[]'::jsonb)
              from (select * from home_notes x where x.owner = h.owner and x.status = 'approved'
                    and not is_blocked_either(x.author, auth.uid()) order by x.at desc limit 5) n join profiles p on p.id = n.author),
    'can_note', auth.uid() <> h.owner and are_friends(auth.uid(), h.owner),
    'my_note', (select jsonb_build_object('text', text, 'status', status) from home_notes x where x.owner = h.owner and x.author = auth.uid()));
end $$;

create or replace function public.home_set(info jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t text;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  insert into homes (owner) values (auth.uid()) on conflict do nothing;
  if info ? 'intro' then
    t := left(trim(coalesce(info->>'intro', '')), 30);
    if text_private(t) then return jsonb_build_object('error', 'private'); end if;
    update homes set intro = t where owner = auth.uid();
  end if;
  if info ? 'theme' then
    if info->>'theme' not in ('ribbon_pink', 'black_gyaru', 'y2k_glitter') then return jsonb_build_object('error', 'locked'); end if;
    update homes set theme = info->>'theme' where owner = auth.uid();
  end if;
  if info ? 'bgm' then
    if coalesce(info->>'bgm', '') !~ '^bgm_(0[1-9]|1[0-2])$' then return jsonb_build_object('error', 'bad'); end if;
    update homes set bgm = info->>'bgm' where owner = auth.uid();
  end if;
  if info ? 'visibility' then
    if info->>'visibility' not in ('public', 'friends', 'private') then return jsonb_build_object('error', 'bad'); end if;
    update homes set visibility = info->>'visibility' where owner = auth.uid();
  end if;
  if info ? 'banner_path' then
    t := info->>'banner_path';
    if t is not null and not exists (select 1 from banner_photos b where b.uid = auth.uid() and t in (auth.uid() || '/' || b.key || '.jpg', auth.uid() || '/' || b.key || '.webp')) then
      return jsonb_build_object('error', 'bad'); end if;
    -- 예전 대문은 기록에서 지움 (저장소 파일은 운영 정리 작업이 지움)
    delete from banner_photos b where b.uid = auth.uid() and (t is null or t not like '%' || b.key || '%');
    update homes set banner_path = t where owner = auth.uid();
  end if;
  update homes set updated_at = now() where owner = auth.uid();
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.home_visit(owner uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d date := kst_today(); h homes;
begin
  if auth.uid() is null or not home_can_view(auth.uid(), home_visit.owner) then return jsonb_build_object('error', 'private'); end if;
  insert into homes (owner) values (home_visit.owner) on conflict do nothing;
  delete from home_visits v where v.owner = home_visit.owner and v.day < d; -- 누가 왔는지는 하루만, 아무도 못 봄
  if auth.uid() <> home_visit.owner then
    insert into home_visits (owner, visitor, day) values (home_visit.owner, auth.uid(), d) on conflict do nothing;
    if found then
      update homes x set today = case when x.today_day = d then x.today + 1 else 1 end, today_day = d, total = x.total + 1 where x.owner = home_visit.owner;
    end if;
  end if;
  select * into h from homes x where x.owner = home_visit.owner;
  return jsonb_build_object('today', case when h.today_day = d then h.today else 0 end, 'total', h.total);
end $$;

create or replace function public.banner_photo_upload(bytes integer, mime text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare k text; n integer;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if mime not in ('image/jpeg', 'image/webp') then return jsonb_build_object('error', 'bad'); end if;
  if bytes is null or bytes <= 0 or bytes > 409600 then return jsonb_build_object('error', 'too_big'); end if;
  select count(*) into n from banner_photos b where b.uid = auth.uid() and b.created_at > now() - interval '24 hours';
  if n >= 5 then return jsonb_build_object('error', 'daily_photo_limit', 'limit', 5); end if;
  k := replace(gen_random_uuid()::text, '-', '');
  insert into banner_photos (key, uid) values (k, auth.uid());
  return jsonb_build_object('key', k, 'bucket', 'banners', 'path', auth.uid() || '/' || k || case when mime = 'image/webp' then '.webp' else '.jpg' end, 'expires_in', 300);
end $$;

-- 친구평
create or replace function public.note_write(owner uuid, text text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t text := left(trim(coalesce(note_write.text, '')), 20); nid bigint;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if owner = auth.uid() or not are_friends(auth.uid(), owner) or is_blocked_either(auth.uid(), owner) then return jsonb_build_object('error', 'unavailable'); end if;
  if t = '' then return jsonb_build_object('error', 'bad'); end if;
  if text_private(t) then return jsonb_build_object('error', 'private'); end if;
  insert into home_notes (owner, author, text) values (owner, auth.uid(), t)
  on conflict (owner, author) do update set text = excluded.text, status = 'pending', at = now() returning id into nid;
  return jsonb_build_object('ok', true, 'id', nid);
end $$;

create or replace function public.note_pending() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'author_nick', p.nickname, 'text', n.text, 'at', n.at) order by n.at desc), '[]'::jsonb)
  from home_notes n join profiles p on p.id = n.author where n.owner = auth.uid() and n.status = 'pending' and not is_blocked_either(n.author, auth.uid()) $$;

create or replace function public.note_set(id bigint, action text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if action = 'delete' then delete from home_notes n where n.id = note_set.id and n.owner = auth.uid();
  elsif action in ('approve', 'hide') then update home_notes n set status = case when action = 'approve' then 'approved' else 'hidden' end where n.id = note_set.id and n.owner = auth.uid();
  else return jsonb_build_object('error', 'bad'); end if;
  if not found then return jsonb_build_object('error', 'not_found'); end if;
  return jsonb_build_object('ok', true);
end $$;

-- ── 스토리 ──
create or replace function public.story_create(s jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare k text := s->>'kind'; t text := trim(coalesce(s->>'text', '')); n integer; sid uuid; g uuid[]; p text := s->>'path';
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if k not in ('mood', 'text', 'room', 'photo') then return jsonb_build_object('error', 'bad'); end if;
  if char_length(t) > (case when k = 'mood' then 30 else 100 end) then return jsonb_build_object('error', 'too_long'); end if;
  if k = 'text' and t = '' then return jsonb_build_object('error', 'bad'); end if;
  if text_private(t) then return jsonb_build_object('error', 'private'); end if;
  if s ? 'pose' and s->>'pose' is not null and s->>'pose' not in ('study','cafe','lying','meal','workout','outing','makeup','sleeping','party','shopping','music','gaming') then
    return jsonb_build_object('error', 'bad'); end if;
  if k in ('room', 'photo') then
    if p is null or not exists (select 1 from story_photos sp where sp.uid = auth.uid() and not sp.removed
                                and p in (auth.uid() || '/' || sp.key || '.jpg', auth.uid() || '/' || sp.key || '.webp')) then
      return jsonb_build_object('error', 'bad'); end if;
    select count(*) into n from stories x where x.owner = auth.uid() and x.kind in ('room', 'photo') and x.created_at > now() - interval '24 hours';
    if n >= 10 then return jsonb_build_object('error', 'daily_limit', 'limit', 10); end if;
  else
    p := null;
    select count(*) into n from stories x where x.owner = auth.uid() and x.kind in ('mood', 'text') and x.created_at > now() - interval '24 hours';
    if n >= 20 then return jsonb_build_object('error', 'daily_limit', 'limit', 20); end if;
  end if;
  -- 공개 범위: 지정 없으면 내 모임 전부 + 친구. 내가 들어 있는 모임만 인정
  select coalesce(array_agg(m.group_id), '{}') into g from group_members m join groups gg on gg.id = m.group_id and gg.deleted_at is null
  where m.uid = auth.uid() and (not (s->'audience' ? 'groups') or m.group_id::text in (select jsonb_array_elements_text(s->'audience'->'groups')));
  insert into stories (owner, kind, emoji, pose, text, path, aud_groups, aud_friends, aud_followers)
  values (auth.uid(), k, left(s->>'emoji', 8), s->>'pose', nullif(t, ''), p, g,
          coalesce((s->'audience'->>'friends')::boolean, true), coalesce((s->'audience'->>'followers')::boolean, false))
  returning id into sid;
  if k = 'mood' then
    insert into homes (owner) values (auth.uid()) on conflict do nothing;
    update homes set mood = jsonb_build_object('emoji', left(s->>'emoji', 8), 'pose', s->>'pose', 'text', nullif(t, ''), 'at', now()), mood_day = kst_today()
    where owner = auth.uid();
  end if;
  return jsonb_build_object('ok', true, 'id', sid);
end $$;

create or replace function public.story_feed() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'owner', s.owner, 'nick', p.nickname, 'kind', s.kind, 'emoji', s.emoji, 'pose', s.pose,
    'text', s.text, 'path', s.path, 'hour', date_trunc('hour', s.created_at), 'mine', s.owner = auth.uid(),
    'seen', exists (select 1 from story_seen x where x.story_id = s.id and x.uid = auth.uid())) order by s.created_at desc), '[]'::jsonb)
  from stories s join profiles p on p.id = s.owner
  where s.created_at > now() - interval '24 hours' and story_can_view(auth.uid(), s)
    and not (s.path is not null and exists (select 1 from story_photos sp where sp.removed and s.path like s.owner || '/' || sp.key || '%')) $$;

create or replace function public.story_seen(id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s stories;
begin
  select * into s from stories x where x.id = story_seen.id;
  if s.id is null or not story_can_view(auth.uid(), s) then return jsonb_build_object('error', 'not_found'); end if;
  if s.owner <> auth.uid() then insert into story_seen (story_id, uid) values (s.id, auth.uid()) on conflict do nothing; end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.story_delete(id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s stories;
begin
  delete from stories x where x.id = story_delete.id and x.owner = auth.uid() returning * into s;
  if s.id is null then return jsonb_build_object('error', 'not_found'); end if;
  if s.path is not null then update story_photos set removed = true where uid = auth.uid() and s.path like auth.uid() || '/' || key || '%'; end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.story_mine(day date default null) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'kind', s.kind, 'emoji', s.emoji, 'pose', s.pose, 'text', s.text, 'path', s.path,
    'at', s.created_at, 'seen_count', (select count(*) from story_seen x where x.story_id = s.id)) order by s.created_at), '[]'::jsonb)
  from stories s where s.owner = auth.uid() and (s.created_at at time zone 'Asia/Seoul')::date = coalesce(story_mine.day, kst_today()) $$;

-- 하루 첫 활동 보상: 'story'도 확인 (오늘 스토리 올렸으면 통과)
create or replace function public.claim_daily_first(kind text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; today date := kst_today(); wk date; days integer; ok boolean := false;
        amount integer := 80; boosts integer := 1; week_bonus boolean := false; g jsonb;
begin
  r := eco_row();
  if kind not in ('room_save', 'harvest', 'story') then return jsonb_build_object('error', 'unknown'); end if;
  if r.claims->>'att_last' = today::text then return jsonb_build_object('error', 'already'); end if;
  if kind = 'room_save' then ok := exists (select 1 from rooms where owner = auth.uid() and (updated_at at time zone 'Asia/Seoul')::date = today and version >= 1); end if;
  if kind = 'harvest' then ok := coalesce(r.garden->>'hday' = today::text, false); end if;
  if kind = 'story' then ok := exists (select 1 from stories s where s.owner = auth.uid() and (s.created_at at time zone 'Asia/Seoul')::date = today); end if;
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

-- 대문 사진 저장소 (90일 삭제 예외, 홈피 볼 수 있는 사람만)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('banners', 'banners', false, 409600, array['image/jpeg', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = 409600, allowed_mime_types = array['image/jpeg', 'image/webp'];
create or replace function public.banner_put_ok(obj_name text) returns boolean
language sql stable security definer set search_path = public, storage as $$
  select (storage.foldername(obj_name))[1] = auth.uid()::text
    and exists (select 1 from banner_photos b where b.uid = auth.uid() and b.key = split_part(storage.filename(obj_name), '.', 1)
                and b.created_at > now() - interval '10 minutes') $$;
create or replace function public.banner_view_ok(obj_name text) returns boolean
language plpgsql stable security definer set search_path = public, storage as $$
declare o uuid;
begin
  begin o := ((storage.foldername(obj_name))[1])::uuid; exception when others then return false; end;
  return home_can_view(auth.uid(), o) and exists (select 1 from homes h where h.owner = o and h.banner_path = obj_name);
end $$;
drop policy if exists "대문 사진 올리기" on storage.objects;
create policy "대문 사진 올리기" on storage.objects for insert to authenticated with check (bucket_id = 'banners' and public.banner_put_ok(name));
drop policy if exists "대문 사진 보기" on storage.objects;
create policy "대문 사진 보기" on storage.objects for select to authenticated using (bucket_id = 'banners' and public.banner_view_ok(name));

-- 스토리 사진 보기: 그 사진을 쓴 스토리를 볼 수 있는 사람만 (17번의 '친구·모임 전부'보다 좁힘)
create or replace function public.story_photo_view_ok(obj_name text) returns boolean
language plpgsql stable security definer set search_path = public, storage as $$
declare o uuid; k text := split_part(storage.filename(obj_name), '.', 1);
begin
  begin o := ((storage.foldername(obj_name))[1])::uuid; exception when others then return false; end;
  if exists (select 1 from story_photos p where p.key = k and p.uid = o and p.removed) then return false; end if;
  if o = auth.uid() then return true; end if;
  return exists (select 1 from stories s where s.owner = o and s.path = obj_name and story_can_view(auth.uid(), s));
end $$;

do $$ declare f text; begin
  foreach f in array array['text_private(text)', 'home_can_view(uuid, uuid)', 'story_can_view(uuid, stories)', 'kst_today()'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array['home_get(uuid)', 'home_set(jsonb)', 'home_visit(uuid)', 'banner_photo_upload(integer, text)', 'note_write(uuid, text)',
    'note_pending()', 'note_set(bigint, text)', 'story_create(jsonb)', 'story_feed()', 'story_seen(uuid)', 'story_delete(uuid)', 'story_mine(date)',
    'banner_put_ok(text)', 'banner_view_ok(text)', 'claim_daily_first(text)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
notify pgrst, 'reload schema';
