-- 💌 친구 초대 링크 (제작자 요청 12/6: "같이 하자고 공유")
-- 내 초대 코드 하나(8자) → 링크 ?friend=<code> 로 들어온 사람이 [친구 하기]를 누르면 바로 친구 (링크를 보낸 것 = 보낸 사람 동의)
-- 차단·친구 100명·하루 20번 제한은 그대로. 코드는 바꾸기(새로 만들기) 가능 → 옛 링크는 못 씀
create table if not exists public.friend_invites (
  owner uuid primary key references public.profiles on delete cascade,
  code text not null unique,
  created_at timestamptz not null default now()
);
create table if not exists public.friend_invite_uses (
  code_owner uuid not null references public.profiles on delete cascade,
  uid uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (code_owner, uid)
);
alter table public.friend_invites enable row level security;
alter table public.friend_invite_uses enable row level security;
revoke all on public.friend_invites, public.friend_invite_uses from anon, authenticated;

-- 내 초대 코드 (없으면 만듦, renew = true 면 새 코드)
create or replace function public.friend_invite_code(renew boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c text; nick text;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  select p.nickname into nick from profiles p where p.id = auth.uid();
  if nick is null then return jsonb_build_object('error', 'no_profile'); end if;
  select i.code into c from friend_invites i where i.owner = auth.uid();
  if c is null or renew then
    loop
      c := substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
      exit when not exists (select 1 from friend_invites i where i.code = c);
    end loop;
    insert into friend_invites (owner, code) values (auth.uid(), c)
    on conflict (owner) do update set code = excluded.code, created_at = now();
  end if;
  return jsonb_build_object('code', c, 'nick', nick);
end $$;

-- 링크 미리보기: 누가 초대했는지 (로그인 전에도 — 닉네임만)
create or replace function public.friend_invite_preview(code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare o uuid; nick text;
begin
  select i.owner into o from friend_invites i where i.code = friend_invite_preview.code;
  if o is null then return jsonb_build_object('error', 'not_found'); end if;
  select p.nickname into nick from profiles p where p.id = o;
  return jsonb_build_object('nick', nick, 'me', o = auth.uid(),
    'already', auth.uid() is not null and are_friends(o, auth.uid()));
end $$;

-- [친구 하기]: 결과 'now_friends' | 'already_friends' | 'self' | 'not_found' | 'unavailable' | 'my_list_full' | 'their_list_full' | 'daily_limit' | 'login'
create or replace function public.friend_invite_accept(code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); o uuid; nick text;
begin
  if me is null or not exists (select 1 from profiles p where p.id = me) then return jsonb_build_object('result', 'login'); end if;
  select i.owner into o from friend_invites i where i.code = friend_invite_accept.code;
  if o is null then return jsonb_build_object('result', 'not_found'); end if;
  select p.nickname into nick from profiles p where p.id = o;
  if o = me then return jsonb_build_object('result', 'self'); end if;
  if are_friends(o, me) then return jsonb_build_object('result', 'already_friends', 'uid', o, 'nick', nick); end if;
  if is_blocked_either(o, me) then return jsonb_build_object('result', 'unavailable'); end if;
  if (select count(*) from friend_invite_uses u where u.uid = me and u.created_at > now() - interval '1 day') >= 20 then
    return jsonb_build_object('result', 'daily_limit');
  end if;
  if (select count(*) from friendships where user_a = me or user_b = me) >= 100 then return jsonb_build_object('result', 'my_list_full'); end if;
  if (select count(*) from friendships where user_a = o or user_b = o) >= 100 then return jsonb_build_object('result', 'their_list_full'); end if;
  insert into friend_invite_uses (code_owner, uid) values (o, me) on conflict (code_owner, uid) do update set created_at = now();
  delete from friend_requests where (from_user = o and to_user = me) or (from_user = me and to_user = o);
  insert into friendships values (least(me, o), greatest(me, o)) on conflict do nothing;
  return jsonb_build_object('result', 'now_friends', 'uid', o, 'nick', nick);
end $$;

revoke execute on function public.friend_invite_code(boolean) from public, anon;
grant execute on function public.friend_invite_code(boolean) to authenticated;
revoke execute on function public.friend_invite_accept(text) from public, anon;
grant execute on function public.friend_invite_accept(text) to authenticated;
grant execute on function public.friend_invite_preview(text) to anon, authenticated;
notify pgrst, 'reload schema';
