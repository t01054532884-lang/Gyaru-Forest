-- 🎀 공식 운영자 계정 '갸루' (기획 16번 + 제작자 12/6)
-- 제작자: "운영자는 모든 사람의 처음 시작 때 친구 목록에 있고, DM으로 문의할 수 있게"
--         "앱스토어(Apple)든 카카오든 게스트든 다 친구 목록에 운영자 갸루가 뜨게"
-- 설계: 친구 목록에는 모두에게 보이지만 friendships 줄은 만들지 않음
--   → 운영자는 이용자의 친구 공개 글·홈피·하루로그를 볼 수 없음 (기획 16번 개인정보 원칙 유지)
--   → 이용자가 [친구 끊기]를 누르면 '숨기기'로 처리 (official_hidden), 다시 보이게 할 수 있음
-- 공식 표시(is_official)는 서버 관리자만 바꿈 (화면에서는 update(nickname)만 허용 — schema-02)

alter table public.profiles add column if not exists is_official boolean not null default false;

-- 공식 계정 지정 (제작자 카카오가 연결된 '갸루' 계정)
update public.profiles set is_official = true where id = '5759eec7-7c22-4530-91ee-d56643893dc3';

create table if not exists public.official_hidden (
  uid uuid primary key references public.profiles on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.official_hidden enable row level security;
revoke all on public.official_hidden from anon, authenticated;

create or replace function public.is_official(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select p.is_official from profiles p where p.id = u), false) $$;

-- 친구 목록: 진짜 친구 + 맨 위에 공식 '갸루' (숨기지 않았고 서로 차단 안 했으면)
drop function if exists public.my_friends();
create function public.my_friends() returns table (uid uuid, nickname text, presence text, official boolean)
language sql stable security definer set search_path = public as $$
  select o.id, o.nickname, 'online_only'::text, true
  from profiles o
  where o.is_official and auth.uid() is not null and o.id <> auth.uid()
    and not exists (select 1 from official_hidden h where h.uid = auth.uid())
    and not is_blocked_either(auth.uid(), o.id)
  union all
  select p.id, p.nickname, coalesce(s.presence_policy, 'map'), false
  from friendships f
  join profiles p on p.id = case when f.user_a = auth.uid() then f.user_b else f.user_a end
  left join user_settings s on s.user_id = p.id
  where auth.uid() in (f.user_a, f.user_b) and not p.is_official
$$;
revoke execute on function public.my_friends() from public, anon;
grant execute on function public.my_friends() to authenticated;

-- [친구 끊기] → 공식 계정이면 숨기기
create or replace function public.remove_friend(target uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if is_official(target) then
    insert into official_hidden (uid) values (auth.uid()) on conflict do nothing;
    return;
  end if;
  delete from friendships where user_a = least(auth.uid(), target) and user_b = greatest(auth.uid(), target);
end $$;

-- 다시 보이게
create or replace function public.official_show() returns void
language sql security definer set search_path = public as $$
  delete from official_hidden where uid = auth.uid() $$;
revoke execute on function public.official_show() from public, anon;
grant execute on function public.official_show() to authenticated;

-- DM: 누구나 공식 계정에 문의 가능 · 공식 계정은 답장 가능 (차단하면 안 됨)
create or replace function public.dm_can_pair(me uuid, other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select me <> other and not is_blocked_either(me, other) and (
    is_official(other) or is_official(me) or
    case coalesce((select dm_policy from user_settings where user_id = other), 'friends_groups')
      when 'nobody' then false
      when 'friends' then are_friends(me, other)
      else are_friends(me, other) or share_group(me, other) end) $$;

-- 공식 계정 정보 (화면에서 배지·고정 칸용, 로그인 전에도)
create or replace function public.official_account() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('uid', p.id, 'nick', p.nickname) from profiles p where p.is_official limit 1), '{}'::jsonb) $$;
grant execute on function public.official_account() to anon, authenticated;

-- 사칭 막기 예약어 (기획 16번 5-1)
insert into public.reserved_nicknames values
  ('gyaru'), ('garu'), ('gyaroo'), ('갸루공식'), ('공식갸루'), ('갸루official'), ('gyaruofficial'),
  ('갸루운영자'), ('갸루운영'), ('갸루관리자'), ('gyaruadmin'), ('갸루gm'),
  ('갸루빌리지'), ('gyaruvillage'), ('갸루빌리지공식'), ('나나'), ('nana'), ('나나공식'), ('공식나나')
on conflict do nothing;

notify pgrst, 'reload schema';
