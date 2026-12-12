-- 📰 새 소식 · 🏆 이달의 룸 (기획 24-5-1) — ⚠️ 초안. 제작자 확인 후 관리자팀이 적용. 개발팀은 적용하지 않음
-- 앱: src/feedUI.js (적용 전엔 '서버 준비 중' 안내만 보임)
--
-- 📰 새 소식
--   activity 표: 내 활동 한 줄 (방 저장 · 새 옷 · 출석 · 투표 받음 · 사진). 내가 직접 넣지 못하고 feed_post() 로만 (하루 종류별 1줄)
--   볼 수 있는 사람: 나 · 친구 · 같은 모임 멤버 (차단 관계 제외), user_settings.feed_share = 'nobody' 면 아무에게도 안 보임
--   feed_list(lim) · feed_like(id) · feed_post(kind, payload)
-- 🏆 이달의 룸
--   room_votes 표: 하루 3표, 같은 방 하루 1표, 공개 방만, 내 방 X, 제재 중인 주인 방 X
--   month_rooms(ym) : 그 달 표 많은 방 목록 (처음엔 '인기 방 모아 보기'로 씀)
--   month_room_rewards(ym) : 운영자만 — 매달 1일에 지난달 1~10위 보상 (1위 1000 · 2~3위 500 · 4~10위 200, 기획자 조정 ④)

-- ── 📰 새 소식 ──────────────────────────────
alter table public.user_settings add column if not exists feed_share text not null default 'friends' check (feed_share in ('friends', 'nobody'));

create table if not exists public.activity (
  id bigint generated always as identity primary key,
  uid uuid not null references public.profiles on delete cascade,
  kind text not null check (kind in ('room_save', 'new_cloth', 'attendance', 'voted', 'photo', 'month_room')),
  payload jsonb not null default '{}'::jsonb,   -- {name?, days?, item?, rank?} — 화면 문구용 짧은 값만
  day date not null default ((now() at time zone 'Asia/Seoul')::date),
  created_at timestamptz not null default now(),
  unique (uid, kind, day)                        -- 같은 종류는 하루 1줄 (도배 방지)
);
create index if not exists activity_time on public.activity (created_at desc);
alter table public.activity enable row level security; -- 직접 읽기/쓰기 없음 (함수로만)

create table if not exists public.activity_likes (
  activity_id bigint not null references public.activity on delete cascade,
  uid uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (activity_id, uid)
);
alter table public.activity_likes enable row level security;

create or replace function public.feed_can_view(viewer uuid, owner uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select viewer = owner or (viewer is not null and not is_blocked_either(viewer, owner)
    and coalesce((select feed_share from user_settings where user_id = owner), 'friends') <> 'nobody'
    and (are_friends(viewer, owner)
      or exists (select 1 from group_members a join group_members b on a.group_id = b.group_id
                 join groups g on g.id = a.group_id and g.deleted_at is null
                 where a.uid = viewer and b.uid = owner))) $$;

create or replace function public.feed_post(kind text, payload jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if kind not in ('room_save', 'new_cloth', 'attendance', 'photo') then return jsonb_build_object('error', 'unknown'); end if; -- voted·month_room 은 서버가 넣음
  if pg_column_size(payload) > 300 then return jsonb_build_object('error', 'too_big'); end if;
  insert into activity (uid, kind, payload) values (auth.uid(), kind, payload)
  on conflict (uid, kind, day) do update set payload = excluded.payload, created_at = now();
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.feed_list(lim integer default 40) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x->>'at' desc), '[]'::jsonb) from (
    select jsonb_build_object('id', a.id, 'uid', a.uid, 'nick', p.nickname, 'kind', a.kind, 'payload', a.payload, 'at', a.created_at,
      'likes', (select count(*) from activity_likes l where l.activity_id = a.id),
      'liked', exists (select 1 from activity_likes l where l.activity_id = a.id and l.uid = auth.uid()),
      'mine', a.uid = auth.uid()) x
    from activity a join profiles p on p.id = a.uid
    where a.created_at > now() - interval '7 days' and feed_can_view(auth.uid(), a.uid)
    order by a.created_at desc limit least(greatest(coalesce(lim, 40), 1), 100)) t $$;

create or replace function public.feed_like(id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a activity;
begin
  select * into a from activity x where x.id = feed_like.id;
  if a.id is null or not feed_can_view(auth.uid(), a.uid) then return jsonb_build_object('error', 'not_found'); end if;
  if exists (select 1 from activity_likes where activity_id = a.id and uid = auth.uid()) then
    delete from activity_likes where activity_id = a.id and uid = auth.uid();
    return jsonb_build_object('ok', true, 'liked', false);
  end if;
  insert into activity_likes (activity_id, uid) values (a.id, auth.uid());
  return jsonb_build_object('ok', true, 'liked', true);
end $$;

-- ── 🏆 이달의 룸 ────────────────────────────
create table if not exists public.room_votes (
  voter uuid not null references public.profiles on delete cascade,
  owner uuid not null references public.profiles on delete cascade,
  day date not null default ((now() at time zone 'Asia/Seoul')::date),
  created_at timestamptz not null default now(),
  primary key (voter, owner, day)                -- 같은 방 하루 1표
);
create index if not exists room_votes_month on public.room_votes (owner, day);
alter table public.room_votes enable row level security;

create table if not exists public.month_room_paid (
  ym text not null,                              -- '2026-12'
  owner uuid not null references public.profiles on delete cascade,
  rank integer not null,
  amount integer not null,
  paid_at timestamptz not null default now(),
  primary key (ym, owner)
);
alter table public.month_room_paid enable row level security;

create or replace function public.room_is_banned(o uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from sanctions s where s.uid = o and s.revoked_at is null and s.kind in ('suspend', 'perma') and (s.until is null or s.until > now())) $$;

create or replace function public.room_vote(owner uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare today date := (now() at time zone 'Asia/Seoul')::date; n integer;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if owner = auth.uid() then return jsonb_build_object('error', 'mine'); end if;
  if not exists (select 1 from rooms r where r.owner = room_vote.owner and r.visibility = 'public') or room_is_banned(owner)
     or is_blocked_either(auth.uid(), owner) then return jsonb_build_object('error', 'not_public'); end if;
  if exists (select 1 from room_votes v where v.voter = auth.uid() and v.owner = room_vote.owner and v.day = today) then return jsonb_build_object('error', 'already'); end if;
  select count(*) into n from room_votes v where v.voter = auth.uid() and v.day = today;
  if n >= 3 then return jsonb_build_object('error', 'no_votes'); end if;
  insert into room_votes (voter, owner) values (auth.uid(), owner);
  insert into activity (uid, kind, payload) values (owner, 'voted', '{}'::jsonb) on conflict (uid, kind, day) do update set created_at = now();
  return jsonb_build_object('ok', true, 'left', 2 - n);
end $$;

create or replace function public.month_rooms(ym text default null) returns jsonb
language sql stable security definer set search_path = public as $$
  with m as (select coalesce(to_date(ym || '-01', 'YYYY-MM-DD'), date_trunc('month', now() at time zone 'Asia/Seoul')::date) d)
  select coalesce(jsonb_agg(x order by (x->>'votes')::int desc, x->>'nick'), '[]'::jsonb) from (
    select jsonb_build_object('owner', r.owner, 'nick', p.nickname, 'name', r.name, 'votes', count(v.*),
      'voted_today', bool_or(v.voter = auth.uid() and v.day = (now() at time zone 'Asia/Seoul')::date)) x
    from m cross join rooms r join profiles p on p.id = r.owner
    left join room_votes v on v.owner = r.owner and v.day >= m.d and v.day < (m.d + interval '1 month')::date
    where r.visibility = 'public' and not room_is_banned(r.owner) and not is_blocked_either(auth.uid(), r.owner)
    group by r.owner, p.nickname, r.name
    having count(v.*) > 0
    order by count(v.*) desc limit 30) t $$;

-- 운영자 전용: 지난달 보상 (관리자팀이 매달 1일 실행, 두 번 실행해도 한 번만 지급)
create or replace function public.month_room_rewards(ym text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d date := to_date(ym || '-01', 'YYYY-MM-DD'); rec record; i integer := 0; amt integer; paid integer := 0;
begin
  for rec in
    select v.owner, count(*) c from room_votes v
    where v.day >= d and v.day < (d + interval '1 month')::date and not room_is_banned(v.owner)
    group by v.owner order by count(*) desc, min(v.created_at) limit 10
  loop
    i := i + 1;
    amt := case when i = 1 then 1000 when i <= 3 then 500 else 200 end;
    insert into month_room_paid (ym, owner, rank, amount) values (month_room_rewards.ym, rec.owner, i, amt) on conflict do nothing;
    if found then
      update player_economy set coins = coins + amt, updated_at = now() where user_id = rec.owner;
      insert into eco_log (user_id, sku, qty, delta) values (rec.owner, 'month_room:' || month_room_rewards.ym, i, amt);
      insert into activity (uid, kind, payload) values (rec.owner, 'month_room', jsonb_build_object('rank', i, 'ym', month_room_rewards.ym))
      on conflict (uid, kind, day) do update set payload = excluded.payload;
      paid := paid + 1;
    end if;
  end loop;
  return jsonb_build_object('ok', true, 'paid', paid);
end $$;

revoke execute on function public.feed_can_view(uuid, uuid), public.room_is_banned(uuid), public.month_room_rewards(text) from public, anon, authenticated;
revoke execute on function public.feed_post(text, jsonb), public.feed_list(integer), public.feed_like(bigint), public.room_vote(uuid), public.month_rooms(text) from public, anon;
grant execute on function public.feed_post(text, jsonb), public.feed_list(integer), public.feed_like(bigint), public.room_vote(uuid), public.month_rooms(text) to authenticated;
-- 👑 '이달의 룸' 프로필 배지는 month_room_paid(rank = 1) 로 홈피에서 보여 주면 됨 (그림 오면)

notify pgrst, 'reload schema';
