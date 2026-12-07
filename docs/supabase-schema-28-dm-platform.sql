-- 📵 'DM 못 받는 친구' (앱인토스 판은 DM·모임·방 말풍선이 꺼져 있음 — 서버는 웹·iOS 와 같음) — 개발 2팀 초안, 적용은 관리자팀
-- 1) 접속할 때 화면이 내 판(FLAVOR: web|ios|android|toss)을 set_platform 으로 남김 → profiles.platform ('마지막으로 접속한 판')
--    같은 사람이 나중에 웹으로 들어오면 web 으로 바뀌어 다시 DM 을 받을 수 있음
-- 2) 화면은 platforms_of(친구·모임 uid 목록)으로 받아 toss 친구의 💬 를 흐리게 + 안내, 모임 초대 체크 막음
-- 3) 서버도 막음: dm_open_pair → 'no_dm_app' · group_invite → skipped 'no_dm_app'
--    (이미 있는 1:1 방에 보내는 건 막지 않음 — 그 사람이 웹·iOS 로 오면 읽을 수 있게)
-- 선행: schema-15(dm_open_pair·group_invite·share_group) · 21(is_official·dm_can_pair)

alter table public.profiles add column if not exists platform text not null default 'web';
alter table public.profiles drop constraint if exists profiles_platform_check;
alter table public.profiles add constraint profiles_platform_check check (platform in ('web', 'ios', 'android', 'toss'));
alter table public.profiles add column if not exists platform_at timestamptz;
-- profiles 는 화면에서 nickname 만 고칠 수 있음(schema-02) → platform 은 아래 함수로만

create or replace function public.set_platform(p text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if p is null or p not in ('web', 'ios', 'android', 'toss') then return jsonb_build_object('error', 'bad'); end if;
  update profiles set platform = p, platform_at = now() where id = auth.uid() and (platform is distinct from p or platform_at is null or platform_at < now() - interval '1 hour');
  return jsonb_build_object('ok', true, 'platform', p);
end $$;

create or replace function public.platform_of(u uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select p.platform from profiles p where p.id = u), 'web') $$;

-- 내가 알아도 되는 사람(친구·같은 모임·공식 계정)의 판만: { uid: 'web'|'ios'|'android'|'toss' } — 최대 200명
create or replace function public.platforms_of(uids uuid[]) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(p.id, p.platform), '{}'::jsonb)
  from profiles p
  where auth.uid() is not null
    and p.id = any (coalesce(uids[1:200], '{}'))
    and (are_friends(auth.uid(), p.id) or share_group(auth.uid(), p.id) or is_official(p.id)) $$;

-- ── 1:1 DM 열기: 상대가 토스 판이면 'no_dm_app' (schema-15 그대로 + 줄 하나) ──
create or replace function public.dm_open_pair(target uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare k text; tid uuid;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if target is null or not dm_can_pair(auth.uid(), target) then return jsonb_build_object('error', 'unavailable'); end if;
  if platform_of(target) = 'toss' then return jsonb_build_object('error', 'no_dm_app'); end if; -- 📵 schema-28
  k := least(auth.uid(), target)::text || ':' || greatest(auth.uid(), target)::text;
  select id into tid from dm_threads where pair_key = k;
  if tid is null then
    insert into dm_threads (kind, pair_key) values ('pair', k) on conflict (pair_key) do nothing returning id into tid;
    if tid is null then select id into tid from dm_threads where pair_key = k; end if;
    insert into dm_members (thread_id, uid) values (tid, auth.uid()), (tid, target) on conflict do nothing;
  end if;
  update dm_members set hidden = false, left_at = null where thread_id = tid and uid = auth.uid();
  return jsonb_build_object('thread_id', tid);
end $$;

-- ── 모임 초대: 토스 판 친구는 skipped 'no_dm_app' (schema-15 그대로 + 줄 하나) ──
create or replace function public.group_invite(group_id uuid, uids uuid[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid; sent integer := 0; skipped jsonb := '[]'::jsonb; cnt integer;
begin
  if g_member(group_id, auth.uid()) is null then return jsonb_build_object('error', 'not_member'); end if;
  foreach u in array coalesce(uids, '{}') loop
    select count(*) into cnt from group_members m where m.group_id = group_invite.group_id;
    if cnt >= 12 then skipped := skipped || '"group_full"'::jsonb; continue; end if;
    if not are_friends(auth.uid(), u) or is_blocked_either(auth.uid(), u) or g_member(group_id, u) is not null then
      skipped := skipped || '"unavailable"'::jsonb; continue; end if;
    if platform_of(u) = 'toss' then skipped := skipped || '"no_dm_app"'::jsonb; continue; end if; -- 📵 schema-28
    insert into group_invites (group_id, from_uid, to_uid) values (group_id, auth.uid(), u) on conflict do nothing;
    if found then sent := sent + 1; else skipped := skipped || '"unavailable"'::jsonb; end if;
  end loop;
  return jsonb_build_object('sent', sent, 'skipped', skipped);
end $$;

revoke execute on function public.platform_of(uuid) from public, anon, authenticated;
do $$ declare f text; begin
  foreach f in array array['set_platform(text)', 'platforms_of(uuid[])', 'dm_open_pair(uuid)', 'group_invite(uuid, uuid[])'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
notify pgrst, 'reload schema';

-- ── 확인 (A 웹, B 토스로 set_platform, A–B 친구) ──
-- B: select set_platform('toss');                → ok
-- A: select platforms_of(array['<B>']::uuid[]);  → {"<B>":"toss"}  (친구 아닌 uid 는 빠짐)
-- A: select dm_open_pair('<B>');                 → {"error":"no_dm_app"}
-- A: select group_invite('<모임>', array['<B>']::uuid[]) → skipped ["no_dm_app"]
-- B: select set_platform('web');                 → 다시 dm_open_pair ok
