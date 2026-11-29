-- ═══ 2-5 친구 기능 ═══

-- 개인 설정 (본인만 읽기/쓰기. 서버 DO는 서비스 권한으로 읽음)
create table public.user_settings (
  user_id uuid primary key references public.profiles on delete cascade,
  friend_requests_on boolean not null default true,
  whisper_policy text not null default 'friends' check (whisper_policy in ('everyone', 'friends', 'nobody')),
  presence_policy text not null default 'map' check (presence_policy in ('map', 'online_only', 'hidden')),
  island_visit text not null default 'friends' check (island_visit in ('friends', 'nobody')),
  friend_login_toast boolean not null default true
);

-- 마지막 접속 (친구만 읽기. 우체국 DO가 기록)
create table public.last_seen (
  user_id uuid primary key references public.profiles on delete cascade,
  at timestamptz not null default now()
);

-- 친구 신청
create table public.friend_requests (
  from_user uuid not null references public.profiles on delete cascade,
  to_user uuid not null references public.profiles on delete cascade,
  message text check (char_length(message) <= 20),
  status text not null default 'pending' check (status in ('pending', 'declined')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  primary key (from_user, to_user),
  check (from_user <> to_user)
);
create index friend_requests_to_idx on public.friend_requests (to_user, status);

-- 친구 (한 쌍당 한 줄: 작은 id가 user_a)
create table public.friendships (
  user_a uuid not null references public.profiles on delete cascade,
  user_b uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_a, user_b),
  check (user_a < user_b)
);
create index friendships_b_idx on public.friendships (user_b);

-- 방명록
create table public.guestbook (
  id bigint generated always as identity primary key,
  owner uuid not null references public.profiles on delete cascade,
  writer uuid not null references public.profiles on delete cascade,
  body text not null check (char_length(body) between 1 and 100),
  created_at timestamptz not null default now()
);
create index guestbook_owner_idx on public.guestbook (owner, created_at desc);

-- ── 도우미 함수 ──
create or replace function public.are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from friendships where user_a = least(a, b) and user_b = greatest(a, b))
$$;

create or replace function public.is_blocked_either(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from blocks where (blocker = a and blocked = b) or (blocker = b and blocked = a))
$$;

-- 친구 신청 보내기 → 결과 글자로 돌려줌 (화면은 이 값으로 안내 문구 선택)
create or replace function public.send_friend_request(target uuid, msg text default null) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null or target = me then return 'invalid'; end if;
  if is_blocked_either(me, target) then return 'unavailable'; end if;      -- 차단 사실을 숨김
  if are_friends(me, target) then return 'already_friends'; end if;
  if not coalesce((select friend_requests_on from user_settings where user_id = target), true) then
    return 'unavailable';
  end if;
  if (select count(*) from friendships where user_a = me or user_b = me) >= 100 then return 'my_list_full'; end if;
  if (select count(*) from friend_requests where from_user = me and status = 'pending') >= 20 then return 'too_many_pending'; end if;
  if (select count(*) from friend_requests where from_user = me and created_at > now() - interval '1 day') >= 10 then return 'daily_limit'; end if;
  if exists (select 1 from friend_requests where from_user = me and to_user = target
             and status = 'declined' and decided_at > now() - interval '7 days') then
    return 'unavailable';
  end if;
  -- 상대도 나에게 신청해 둔 상태면 바로 친구
  if exists (select 1 from friend_requests where from_user = target and to_user = me and status = 'pending') then
    delete from friend_requests where (from_user = target and to_user = me) or (from_user = me and to_user = target);
    insert into friendships values (least(me, target), greatest(me, target)) on conflict do nothing;
    return 'now_friends';
  end if;
  insert into friend_requests (from_user, to_user, message) values (me, target, msg)
  on conflict (from_user, to_user) do update
    set status = 'pending', message = excluded.message, created_at = now(), decided_at = null;
  return 'sent';
end $$;

-- 받은 신청에 답하기
create or replace function public.respond_friend_request(sender uuid, accept boolean) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if not exists (select 1 from friend_requests where from_user = sender and to_user = me and status = 'pending') then
    return 'not_found';
  end if;
  if accept then
    if (select count(*) from friendships where user_a = me or user_b = me) >= 100 then return 'my_list_full'; end if;
    delete from friend_requests where from_user = sender and to_user = me;
    insert into friendships values (least(me, sender), greatest(me, sender)) on conflict do nothing;
    return 'now_friends';
  else
    update friend_requests set status = 'declined', decided_at = now() where from_user = sender and to_user = me;
    return 'declined';
  end if;
end $$;

-- 보낸 신청 취소 / 친구 삭제
create or replace function public.cancel_friend_request(target uuid) returns void
language sql security definer set search_path = public as $$
  delete from friend_requests where from_user = auth.uid() and to_user = target and status = 'pending'
$$;
create or replace function public.remove_friend(target uuid) returns void
language sql security definer set search_path = public as $$
  delete from friendships where user_a = least(auth.uid(), target) and user_b = greatest(auth.uid(), target)
$$;

-- 차단하면 친구·신청 자동 정리
create or replace function public.on_block() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from friendships where user_a = least(new.blocker, new.blocked) and user_b = greatest(new.blocker, new.blocked);
  delete from friend_requests where (from_user = new.blocker and to_user = new.blocked)
                               or (from_user = new.blocked and to_user = new.blocker);
  return new;
end $$;
create trigger blocks_cleanup after insert on public.blocks
  for each row execute function public.on_block();

-- 30일 지난 신청 정리 (Supabase 스케줄러 pg_cron으로 하루 1번)
-- select cron.schedule('friend-req-cleanup', '0 4 * * *',
--   $$delete from public.friend_requests where created_at < now() - interval '30 days'$$);

-- 친구 섬 구경: 저장 데이터 중 섬 모습만 돌려줌 (돈·가방 제외)
create or replace function public.get_friend_island(friend uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('plots', s.data->'plots', 'look', s.data->'look',
                            'makeup', s.data->'makeup', 'wear', s.data->'wear', 'day', s.data->'day')
  from saves s
  where s.user_id = friend
    and are_friends(auth.uid(), friend)
    and coalesce((select island_visit from user_settings where user_id = friend), 'friends') = 'friends'
$$;
-- ※ 'wear'는 아이템 uid라서 실제 옷 id로 바꾸려면 data->'items'에서 해당 uid만 골라 담도록 개발팀이 보완

-- 방명록 쓰기 (친구만, 섬당 하루 3줄)
create or replace function public.write_guestbook(owner_id uuid, msg text) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not are_friends(auth.uid(), owner_id) then return 'not_friend'; end if;
  if (select count(*) from guestbook where owner = owner_id and writer = auth.uid()
        and created_at > now() - interval '1 day') >= 3 then return 'daily_limit'; end if;
  insert into guestbook (owner, writer, body) values (owner_id, auth.uid(), msg);
  return 'ok';
end $$;
-- ※ 욕설 필터는 DB 함수 또는 Edge Function에서 같은 단어 목록으로 (채팅 문서 4번)

-- ── 행 단위 보안 ──
alter table public.user_settings enable row level security;
alter table public.last_seen enable row level security;
alter table public.friend_requests enable row level security;
alter table public.friendships enable row level security;
alter table public.guestbook enable row level security;

create policy "내 설정" on public.user_settings for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "친구 접속 시각 보기" on public.last_seen for select
  using (auth.uid() = user_id or public.are_friends(auth.uid(), user_id));
create policy "내 신청 보기" on public.friend_requests for select
  using (auth.uid() in (from_user, to_user));
create policy "내 친구 보기" on public.friendships for select
  using (auth.uid() in (user_a, user_b));
create policy "방명록 보기" on public.guestbook for select
  using (auth.uid() = owner or public.are_friends(auth.uid(), owner));
create policy "내 섬 방명록 지우기" on public.guestbook for delete
  using (auth.uid() = owner or auth.uid() = writer);
-- 신청·친구·방명록 쓰기는 위 함수로만 (직접 insert 정책 없음)
-- last_seen 쓰기는 우체국 DO(서비스 권한)만

-- 프로필 만들 때 설정 줄도 자동 생성
create or replace function public.on_profile_created() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into user_settings (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger profiles_settings after insert on public.profiles
  for each row execute function public.on_profile_created();

-- ═══ 관리자팀 보강 (적용 시 함께 실행) ═══
-- 이미 가입한 사람도 설정 줄 만들기
insert into public.user_settings (user_id) select id from public.profiles on conflict do nothing;

-- 표 전체 지우기·트리거·참조 권한 회수 (RLS가 TRUNCATE는 못 막음), 비로그인 접근 금지
revoke truncate, trigger, references on public.user_settings, public.last_seen, public.friend_requests, public.friendships, public.guestbook from anon, authenticated;
revoke all on public.user_settings, public.last_seen, public.friend_requests, public.friendships, public.guestbook from anon;
-- 설정은 정해진 칸만 바꾸게
revoke insert, update on public.user_settings from authenticated;
grant update (friend_requests_on, whisper_policy, presence_policy, island_visit, friend_login_toast) on public.user_settings to authenticated;
-- 트리거 전용 함수는 직접 호출 금지
revoke execute on function public.on_block() from public, anon, authenticated;
revoke execute on function public.on_profile_created() from public, anon, authenticated;

-- 귓속말 대상 확인 (중계 서버가 보내는 사람 토큰으로 호출). {uid, nick} 또는 {error}
create or replace function public.whisper_target(target_nick text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); t record; pol text;
begin
  if me is null then return jsonb_build_object('error', 'login'); end if;
  select id, nickname into t from profiles where nickname_key = normalize_nick(target_nick);
  if t.id is null then return jsonb_build_object('error', 'not_found'); end if;
  if t.id = me then return jsonb_build_object('error', 'self'); end if;
  if is_blocked_either(me, t.id) then return jsonb_build_object('error', 'unavailable'); end if;
  pol := coalesce((select whisper_policy from user_settings where user_id = t.id), 'friends');
  if pol = 'nobody' then return jsonb_build_object('error', 'unavailable'); end if;
  if pol = 'friends' and not are_friends(me, t.id) then return jsonb_build_object('error', 'friends_only'); end if;
  return jsonb_build_object('uid', t.id, 'nick', t.nickname);
end $$;
revoke execute on function public.whisper_target(text) from public, anon;
grant execute on function public.whisper_target(text) to authenticated;

-- 내 친구 목록 + 친구가 보여 주기로 한 범위(map / online_only / hidden)
create or replace function public.my_friends() returns table (uid uuid, nickname text, presence text)
language sql stable security definer set search_path = public as $$
  select p.id, p.nickname, coalesce(s.presence_policy, 'map')
  from friendships f
  join profiles p on p.id = case when f.user_a = auth.uid() then f.user_b else f.user_a end
  left join user_settings s on s.user_id = p.id
  where auth.uid() in (f.user_a, f.user_b)
$$;
revoke execute on function public.my_friends() from public, anon;
grant execute on function public.my_friends() to authenticated;
