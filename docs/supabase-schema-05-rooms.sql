-- 리본룸: 내 방 저장·공개 범위·방 구경·입장 권한
-- 원칙: 자기 방만 고칠 수 있다. 친구 전용 방은 수락된 친구만, 비공개는 주인만, 차단 관계면 서로 못 들어간다.

create table if not exists public.rooms (
  owner uuid primary key references public.profiles on delete cascade,
  name text not null default '나의 리본룸' check (char_length(name) between 1 and 20),
  visibility text not null default 'public' check (visibility in ('public', 'friends', 'private')),
  tags text[] not null default '{}' check (array_length(tags, 1) is null or array_length(tags, 1) <= 5),
  layout jsonb not null default '{"items": []}'::jsonb,   -- {items:[{id, kind, x, z, rot, wall?, surface?}], floor, wallpaper}
  version integer not null default 0,                     -- 저장 충돌 확인용
  photo text,                                             -- 방 카드 사진 (나중에 Storage 경로)
  updated_at timestamptz not null default now(),
  last_active timestamptz not null default now()
);
create index if not exists rooms_public_idx on public.rooms (visibility, last_active desc);
alter table public.rooms enable row level security;

-- 볼 수 있는 방: 내 방 / 공개 방 / 친구 방(친구일 때) — 차단 관계는 서로 안 보임
create or replace function public.can_see_room(o uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from rooms r where r.owner = o and (
      r.owner = auth.uid()
      or (not is_blocked_either(auth.uid(), r.owner) and (
            r.visibility = 'public'
         or (r.visibility = 'friends' and are_friends(auth.uid(), r.owner)))))
  )
$$;
create policy "볼 수 있는 방만" on public.rooms for select using (public.can_see_room(owner));
revoke insert, update, delete, truncate, trigger, references on public.rooms from anon, authenticated;
revoke all on public.rooms from anon;

-- 프로필이 생기면 빈 방 하나 자동 생성
create or replace function public.on_profile_room() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into rooms (owner, name) values (new.id, left(new.nickname || '의 리본룸', 20)) on conflict do nothing;
  return new;
end $$;
drop trigger if exists profiles_room on public.profiles;
create trigger profiles_room after insert on public.profiles for each row execute function public.on_profile_room();
insert into public.rooms (owner, name) select id, left(nickname || '의 리본룸', 20) from public.profiles on conflict do nothing;
revoke execute on function public.on_profile_room() from public, anon, authenticated;

-- 내 방 저장 (버전이 다르면 저장 안 하고 'conflict' — 화면은 편집 내용을 유지하고 다시 불러오기 안내)
create or replace function public.save_room(layout jsonb, expected_version integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare cur integer; n integer;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if jsonb_typeof(layout->'items') is distinct from 'array' then return jsonb_build_object('error', 'bad_layout'); end if;
  n := jsonb_array_length(layout->'items');
  if n > 200 then return jsonb_build_object('error', 'too_many'); end if;
  if pg_column_size(layout) > 60000 then return jsonb_build_object('error', 'too_big'); end if;
  -- (경제 연결 뒤) 놓은 물건 수가 가진 물건 수를 넘는지 여기서 확인
  select version into cur from rooms where owner = auth.uid() for update;
  if cur is null then
    insert into rooms (owner) values (auth.uid()) on conflict do nothing;
    cur := 0;
  end if;
  if cur <> expected_version then return jsonb_build_object('error', 'conflict', 'version', cur); end if;
  update rooms set layout = save_room.layout, version = cur + 1, updated_at = now(), last_active = now() where owner = auth.uid();
  return jsonb_build_object('ok', true, 'version', cur + 1);
end $$;

-- 방 이름·공개 범위·취향 태그
create or replace function public.set_room_info(room_name text default null, vis text default null, room_tags text[] default null) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if vis is not null and vis not in ('public', 'friends', 'private') then return jsonb_build_object('error', 'bad_visibility'); end if;
  if room_tags is not null and coalesce(array_length(room_tags, 1), 0) > 5 then return jsonb_build_object('error', 'too_many_tags'); end if;
  update rooms set
    name = coalesce(nullif(left(trim(room_name), 20), ''), name),
    visibility = coalesce(vis, visibility),
    tags = coalesce((select array_agg(left(t, 10)) from unnest(room_tags) t), tags),
    updated_at = now()
  where owner = auth.uid();
  return jsonb_build_object('ok', true);
end $$;

-- 방 하나 불러오기 (볼 수 있을 때만)
create or replace function public.get_room(o uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when can_see_room(o) then
    (select jsonb_build_object('owner', r.owner, 'nick', p.nickname, 'name', r.name, 'visibility', r.visibility,
       'tags', r.tags, 'layout', r.layout, 'version', r.version, 'mine', r.owner = auth.uid())
     from rooms r join profiles p on p.id = r.owner where r.owner = o)
  else null end
$$;

-- 방 구경 목록: 'new'(새 방) / 'friends'(친구 방) / 'tag'(취향 태그) — '지금 대화 중'은 서버 실시간 인원과 합쳐서 화면이 정렬
create or replace function public.list_rooms(tab text default 'new', tag text default null, lim integer default 30) returns table (
  owner uuid, nick text, name text, visibility text, tags text[], last_active timestamptz, photo text)
language sql stable security definer set search_path = public as $$
  select r.owner, p.nickname, r.name, r.visibility, r.tags, r.last_active, r.photo
  from rooms r join profiles p on p.id = r.owner
  where r.owner <> auth.uid()
    and not is_blocked_either(auth.uid(), r.owner)
    and case
      when tab = 'friends' then are_friends(auth.uid(), r.owner) and r.visibility in ('public', 'friends')
      else r.visibility = 'public'
    end
    and (tag is null or tag = any(r.tags))
    and jsonb_array_length(r.layout->'items') > 0   -- 아무것도 안 놓은 빈 방은 목록에서 빼기
  order by r.last_active desc
  limit least(greatest(lim, 1), 50)
$$;

-- 방 입장 확인 (광장 서버가 들어오는 사람 토큰으로 호출): {ok, owner_nick} 또는 {error}
create or replace function public.can_enter_room(o uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r rooms; nick text;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  select * into r from rooms where owner = o;
  if r.owner is null then return jsonb_build_object('error', 'not_found'); end if;
  select nickname into nick from profiles where id = o;
  if o = auth.uid() then return jsonb_build_object('ok', true, 'owner_nick', nick, 'mine', true); end if;
  if is_blocked_either(auth.uid(), o) then return jsonb_build_object('error', 'unavailable'); end if;
  if r.visibility = 'private' then return jsonb_build_object('error', 'private'); end if;
  if r.visibility = 'friends' and not are_friends(auth.uid(), o) then return jsonb_build_object('error', 'friends_only'); end if;
  return jsonb_build_object('ok', true, 'owner_nick', nick, 'mine', false);
end $$;

-- 권한
do $$ declare f text; begin
  foreach f in array array['save_room(jsonb, integer)', 'set_room_info(text, text, text[])', 'get_room(uuid)',
    'list_rooms(text, text, integer)', 'can_enter_room(uuid)', 'can_see_room(uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
