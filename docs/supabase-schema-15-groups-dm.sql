-- 👭 모임 + 💬 DM (기획 11번 3장 · 19번, 개발 2팀 요청서 docs/dev2-api-request.md)
-- 글 본문은 DB에 두지 않음 → 방 서버(Durable Object dm:<thread_id>)가 저장. DB엔 대화방·멤버·읽음·미리보기만.
-- 사진은 Supabase Storage 비공개 버킷 'dm' (R2 결제 등록 전 임시. 경로 = <thread_id>/<uid>/<key>.jpg)
-- '차단 · DM 받기 설정 · 단짝 아님'은 모두 같은 오류 'unavailable' (들키지 않게)

-- ── DM 설정 ──
alter table public.user_settings add column if not exists dm_policy text not null default 'friends_groups'
  check (dm_policy in ('friends_groups', 'friends', 'nobody'));
alter table public.user_settings add column if not exists read_receipts boolean not null default true;
alter table public.user_settings add column if not exists typing boolean not null default true;
alter table public.user_settings add column if not exists photo_notice_at timestamptz;

-- ── 표 ──
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 12),
  emoji text not null default '🎀' check (char_length(emoji) <= 8),
  color text not null default '#ff7fbf' check (color ~* '^#[0-9a-f]{6}$'),
  owner uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create table if not exists public.group_members (
  group_id uuid not null references public.groups on delete cascade,
  uid uuid not null references public.profiles on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (group_id, uid)
);
create index if not exists group_members_uid_idx on public.group_members (uid);
create table if not exists public.group_invites (
  id bigint generated always as identity primary key,
  group_id uuid not null references public.groups on delete cascade,
  from_uid uuid not null references public.profiles on delete cascade,
  to_uid uuid not null references public.profiles on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now()
);
create unique index if not exists group_invites_pending on public.group_invites (group_id, to_uid) where status = 'pending';
create table if not exists public.group_links (
  code text primary key,
  group_id uuid not null references public.groups on delete cascade,
  expires_at timestamptz not null
);
create table if not exists public.group_requests (
  group_id uuid not null references public.groups on delete cascade,
  uid uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (group_id, uid)
);
create table if not exists public.dm_threads (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('pair', 'group')),
  group_id uuid unique references public.groups on delete set null,
  pair_key text unique,
  last_seq integer not null default 0,
  last_at timestamptz,
  last_kind text,
  last_from uuid,
  last_preview text,
  closed boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.dm_members (
  thread_id uuid not null references public.dm_threads on delete cascade,
  uid uuid not null references public.profiles on delete cascade,
  last_read_seq integer not null default 0,
  pinned boolean not null default false,
  hidden boolean not null default false,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (thread_id, uid)
);
create index if not exists dm_members_uid_idx on public.dm_members (uid);
create table if not exists public.dm_photos (
  key text primary key,
  uid uuid not null references public.profiles on delete cascade,
  thread_id uuid not null references public.dm_threads on delete cascade,
  kind text not null check (kind in ('roomshot', 'photo')),
  created_at timestamptz not null default now()
);
create index if not exists dm_photos_uid_idx on public.dm_photos (uid, created_at desc);
alter table public.reports add column if not exists thread_id uuid;

do $$ declare t text; begin
  foreach t in array array['groups', 'group_members', 'group_invites', 'group_links', 'group_requests', 'dm_threads', 'dm_members', 'dm_photos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- ── 도우미 (직접 호출 불가) ──
create or replace function public.share_group(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from group_members x join group_members y on x.group_id = y.group_id
                 join groups g on g.id = x.group_id and g.deleted_at is null
                 where x.uid = a and y.uid = b) $$;

-- me가 other에게 1:1 DM을 보낼 수 있나
create or replace function public.dm_can_pair(me uuid, other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select me <> other and not is_blocked_either(me, other) and (
    case coalesce((select dm_policy from user_settings where user_id = other), 'friends_groups')
      when 'nobody' then false
      when 'friends' then are_friends(me, other)
      else are_friends(me, other) or share_group(me, other) end) $$;

-- 대화방에서 me가 보낼 수 있나 (+ 못 보내는 이유)
create or replace function public.dm_send_state(t dm_threads, me uuid) returns text
language plpgsql stable security definer set search_path = public as $$
declare other uuid;
begin
  if not exists (select 1 from dm_members m where m.thread_id = t.id and m.uid = me and m.left_at is null) then return 'left'; end if;
  if t.closed then return 'left'; end if;
  if t.kind = 'pair' then
    select m.uid into other from dm_members m where m.thread_id = t.id and m.uid <> me limit 1;
    if other is null or not dm_can_pair(me, other) then return 'not_friend'; end if;
  end if;
  return null;
end $$;

-- ── 대화방 목록 ──
create or replace function public.dm_threads() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare out jsonb;
begin
  if auth.uid() is null then return '[]'::jsonb; end if;
  select coalesce(jsonb_agg(r order by (r->>'pinned')::boolean desc, r->'last'->>'at' desc nulls last), '[]'::jsonb) into out from (
    select jsonb_build_object(
      'id', t.id, 'kind', t.kind,
      'title', case when t.kind = 'pair' then p.nickname else g.name end,
      'emoji', case when t.kind = 'group' then g.emoji else null end,
      'other', case when t.kind = 'pair' then jsonb_build_object('uid', o.uid, 'nick', p.nickname) else null end,
      'group', case when t.kind = 'group' then jsonb_build_object('id', g.id, 'name', g.name, 'emoji', g.emoji, 'color', g.color,
                 'member_count', (select count(*) from group_members gm where gm.group_id = g.id)) else null end,
      'last', case when t.last_seq > 0 then jsonb_build_object('seq', t.last_seq, 'at', t.last_at, 'kind', t.last_kind,
                 'preview', t.last_preview, 'from_me', t.last_from = auth.uid()) else null end,
      'unread', case when t.last_from = auth.uid() then 0 else greatest(0, t.last_seq - m.last_read_seq) end,
      'pinned', m.pinned, 'hidden', m.hidden,
      'can_send', dm_send_state(t, auth.uid()) is null,
      'readonly_reason', dm_send_state(t, auth.uid())) r
    from dm_members m join dm_threads t on t.id = m.thread_id
    left join groups g on g.id = t.group_id
    left join dm_members o on t.kind = 'pair' and o.thread_id = t.id and o.uid <> auth.uid()
    left join profiles p on p.id = o.uid
    where m.uid = auth.uid() and (m.left_at is null or t.kind = 'group')
      and not (t.kind = 'pair' and o.uid is not null and is_blocked_either(auth.uid(), o.uid))
      and not (t.kind = 'pair' and t.last_seq = 0 and m.hidden)
  ) s;
  return out;
end $$;

create or replace function public.dm_open_pair(target uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare k text; tid uuid;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if target is null or not dm_can_pair(auth.uid(), target) then return jsonb_build_object('error', 'unavailable'); end if;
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

create or replace function public.dm_set_flags(thread_id uuid, pinned boolean default null, hidden boolean default null) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  update dm_members m set pinned = coalesce(dm_set_flags.pinned, m.pinned), hidden = coalesce(dm_set_flags.hidden, m.hidden)
  where m.thread_id = dm_set_flags.thread_id and m.uid = auth.uid();
  if not found then return jsonb_build_object('error', 'not_member'); end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.dm_mark_read(thread_id uuid, seq integer) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  update dm_members m set last_read_seq = greatest(m.last_read_seq, least(coalesce(seq, 0), (select last_seq from dm_threads t where t.id = dm_mark_read.thread_id)))
  where m.thread_id = dm_mark_read.thread_id and m.uid = auth.uid();
  if not found then return jsonb_build_object('error', 'not_member'); end if;
  return jsonb_build_object('ok', true);
end $$;

-- ── DM 설정 ──
create or replace function public.dm_settings() returns jsonb
language plpgsql security definer set search_path = public as $$
declare s user_settings;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  insert into user_settings (user_id) values (auth.uid()) on conflict do nothing;
  select * into s from user_settings where user_id = auth.uid();
  -- 나이 정보가 아직 없음 → minor true (사진 안내 카드 매번)
  return jsonb_build_object('dm_policy', s.dm_policy, 'read_receipts', s.read_receipts, 'typing', s.typing,
    'photo_notice_at', s.photo_notice_at, 'minor', true);
end $$;

create or replace function public.dm_set_settings(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  insert into user_settings (user_id) values (auth.uid()) on conflict do nothing;
  if p ? 'dm_policy' and p->>'dm_policy' not in ('friends_groups', 'friends', 'nobody') then return jsonb_build_object('error', 'bad'); end if;
  update user_settings set
    dm_policy = coalesce(p->>'dm_policy', dm_policy),
    read_receipts = case when jsonb_typeof(p->'read_receipts') = 'boolean' then (p->>'read_receipts')::boolean else read_receipts end,
    typing = case when jsonb_typeof(p->'typing') = 'boolean' then (p->>'typing')::boolean else typing end,
    photo_notice_at = case when p->>'photo_notice_seen' = 'true' then now() else photo_notice_at end
  where user_id = auth.uid();
  return dm_settings();
end $$;

-- ── 방 서버(DO)가 부르는 것 (보낸 사람의 토큰으로) ──
-- 접속 확인: 멤버인지, 보낼 수 있는지, 멤버들의 읽음·입력 중 설정
create or replace function public.dm_member_check(thread_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare t dm_threads; st text;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  select * into t from dm_threads x where x.id = dm_member_check.thread_id;
  if t.id is null or not exists (select 1 from dm_members m where m.thread_id = t.id and m.uid = auth.uid()) then
    return jsonb_build_object('error', 'not_member'); end if;
  st := dm_send_state(t, auth.uid());
  return jsonb_build_object('ok', true, 'kind', t.kind, 'last_seq', t.last_seq, 'can_send', st is null, 'reason', st,
    'me', jsonb_build_object('uid', auth.uid(), 'nick', (select nickname from profiles where id = auth.uid()),
      'read_receipts', coalesce((select read_receipts from user_settings where user_id = auth.uid()), true),
      'typing', coalesce((select typing from user_settings where user_id = auth.uid()), true)),
    'members', (select coalesce(jsonb_agg(jsonb_build_object('uid', m.uid, 'nick', p.nickname, 'left', m.left_at is not null,
                  'read_receipts', coalesce(s.read_receipts, true), 'last_read_seq', m.last_read_seq)), '[]'::jsonb)
                from dm_members m join profiles p on p.id = m.uid left join user_settings s on s.user_id = m.uid
                where m.thread_id = t.id));
end $$;

-- 보낸 뒤: 목록 미리보기 갱신, 숨긴 사람 다시 보이기, 알림 받을 사람 목록
create or replace function public.dm_after_send(thread_id uuid, seq integer, kind text, preview text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t dm_threads; st text;
begin
  select * into t from dm_threads x where x.id = dm_after_send.thread_id for update;
  if t.id is null then return jsonb_build_object('error', 'not_member'); end if;
  st := dm_send_state(t, auth.uid());
  if st is not null then return jsonb_build_object('error', 'unavailable'); end if;
  if dm_after_send.kind not in ('text', 'sticker', 'roomshot', 'photo') then return jsonb_build_object('error', 'bad'); end if;
  update dm_threads x set last_seq = greatest(x.last_seq, dm_after_send.seq), last_at = now(), last_kind = dm_after_send.kind, last_from = auth.uid(),
    last_preview = case when dm_after_send.kind = 'text' then left(coalesce(preview, ''), 30) else dm_after_send.kind end
  where x.id = t.id;
  update dm_members m set hidden = false where m.thread_id = t.id and m.left_at is null;
  update dm_members m set last_read_seq = greatest(m.last_read_seq, dm_after_send.seq) where m.thread_id = t.id and m.uid = auth.uid();
  return jsonb_build_object('ok', true, 'notify', (select coalesce(jsonb_agg(m.uid), '[]'::jsonb) from dm_members m
    where m.thread_id = t.id and m.uid <> auth.uid() and m.left_at is null and not is_blocked_either(m.uid, auth.uid())));
end $$;

-- ── 사진: 하루 30장(방 사진+폰 사진), 400KB, jpeg/webp. 화면은 받은 path로 Storage 'dm' 버킷에 직접 올림 ──
create or replace function public.dm_photo_upload(thread_id uuid, kind text, bytes integer, mime text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t dm_threads; k text; n integer; feat jsonb;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  select * into t from dm_threads x where x.id = dm_photo_upload.thread_id;
  if t.id is null or dm_send_state(t, auth.uid()) is not null then return jsonb_build_object('error', 'unavailable'); end if;
  if kind not in ('roomshot', 'photo') then return jsonb_build_object('error', 'bad'); end if;
  if mime not in ('image/jpeg', 'image/webp') then return jsonb_build_object('error', 'bad'); end if;
  if bytes is null or bytes <= 0 or bytes > 409600 then return jsonb_build_object('error', 'too_big'); end if;
  select count(*) into n from dm_photos p where p.uid = auth.uid() and p.created_at > now() - interval '24 hours';
  if n >= 30 then return jsonb_build_object('error', 'daily_photo_limit'); end if;
  k := replace(gen_random_uuid()::text, '-', '');
  insert into dm_photos (key, uid, thread_id, kind) values (k, auth.uid(), t.id, kind);
  return jsonb_build_object('key', k, 'bucket', 'dm', 'path', t.id || '/' || auth.uid() || '/' || k || case when mime = 'image/webp' then '.webp' else '.jpg' end,
    'expires_in', 300);
end $$;

-- ── 신고: 방 서버가 앞뒤 20개를 붙여 부름. 단체방에서 24시간 안에 서로 다른 3명 → protected ──
create or replace function public.dm_report(thread_id uuid, seq integer, reason text, detail text default null, target uuid default null, context jsonb default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t dm_threads; n integer;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  select * into t from dm_threads x where x.id = dm_report.thread_id;
  if t.id is null or not exists (select 1 from dm_members m where m.thread_id = t.id and m.uid = auth.uid()) then return jsonb_build_object('error', 'not_member'); end if;
  if reason not in ('bad', 'private', 'sexual', 'scam', 'etc') then return jsonb_build_object('error', 'bad'); end if;
  if target is null or not exists (select 1 from dm_members m where m.thread_id = t.id and m.uid = target) then return jsonb_build_object('error', 'bad'); end if;
  insert into reports (reporter, target, reason, chat_context, channel, thread_id)
  values (auth.uid(), target, reason || coalesce(': ' || left(detail, 100), ''), jsonb_build_object('seq', seq, 'msgs', context), 'dm', t.id);
  select count(distinct reporter) into n from reports r where r.thread_id = t.id and r.target = dm_report.target and r.created_at > now() - interval '24 hours';
  return jsonb_build_object('ok', true, 'protected', t.kind = 'group' and n >= 3, 'delete_photo', reason = 'sexual');
end $$;

-- ── 👭 모임 ──
create or replace function public.g_member(gid uuid, u uuid) returns text
language sql stable security definer set search_path = public as $$
  select m.role from group_members m join groups g on g.id = m.group_id and g.deleted_at is null where m.group_id = gid and m.uid = u $$;

create or replace function public.g_add_member(gid uuid, u uuid, r text) returns void
language plpgsql security definer set search_path = public as $$
declare tid uuid;
begin
  insert into group_members (group_id, uid, role) values (gid, u, r) on conflict do nothing;
  select id into tid from dm_threads where group_id = gid;
  insert into dm_members (thread_id, uid) values (tid, u) on conflict (thread_id, uid) do update set left_at = null, hidden = false;
end $$;

create or replace function public.g_remove_member(gid uuid, u uuid) returns void
language plpgsql security definer set search_path = public as $$
declare nxt uuid; was text;
begin
  select role into was from group_members where group_id = gid and uid = u;
  delete from group_members where group_id = gid and uid = u;
  update dm_members set left_at = now() where uid = u and thread_id = (select id from dm_threads where group_id = gid);
  if was = 'owner' then
    select uid into nxt from group_members where group_id = gid order by joined_at limit 1;
    if nxt is null then
      update groups set deleted_at = now() where id = gid;
      update dm_threads set closed = true where group_id = gid;
    else
      update group_members set role = 'owner' where group_id = gid and uid = nxt;
      update groups set owner = nxt where id = gid;
    end if;
  end if;
end $$;

create or replace function public.groups_mine() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'emoji', g.emoji, 'color', g.color, 'role', m.role,
    'member_count', (select count(*) from group_members x where x.group_id = g.id),
    'thread_id', (select id from dm_threads t where t.group_id = g.id),
    'pending_requests', case when m.role = 'owner' then (select count(*) from group_requests r where r.group_id = g.id) else 0 end)
    order by m.joined_at), '[]'::jsonb)
  from group_members m join groups g on g.id = m.group_id and g.deleted_at is null where m.uid = auth.uid() $$;

create or replace function public.group_create(name text, emoji text default '🎀', color text default '#ff7fbf') returns jsonb
language plpgsql security definer set search_path = public as $$
declare gid uuid; tid uuid; nm text := left(trim(coalesce(name, '')), 12);
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if nm = '' then return jsonb_build_object('error', 'bad'); end if;
  if exists (select 1 from reserved_nicknames r where r.nickname_key = normalize_nick(nm)) then return jsonb_build_object('error', 'bad'); end if;
  if (select count(*) from group_members m join groups g on g.id = m.group_id and g.deleted_at is null where m.uid = auth.uid()) >= 10 then
    return jsonb_build_object('error', 'too_many_groups'); end if;
  insert into groups (name, emoji, color, owner) values (nm, left(coalesce(emoji, '🎀'), 8),
    case when color ~* '^#[0-9a-f]{6}$' then lower(color) else '#ff7fbf' end, auth.uid()) returning id into gid;
  insert into dm_threads (kind, group_id) values ('group', gid) returning id into tid;
  perform g_add_member(gid, auth.uid(), 'owner');
  return jsonb_build_object('id', gid, 'thread_id', tid);
end $$;

create or replace function public.group_members(group_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if g_member(group_id, auth.uid()) is null then return jsonb_build_object('error', 'not_member'); end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('uid', m.uid, 'nick', p.nickname, 'role', m.role,
    'is_friend', are_friends(auth.uid(), m.uid)) order by m.role desc, m.joined_at), '[]'::jsonb)
    from group_members m join profiles p on p.id = m.uid where m.group_id = group_members.group_id);
end $$;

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
    insert into group_invites (group_id, from_uid, to_uid) values (group_id, auth.uid(), u) on conflict do nothing;
    if found then sent := sent + 1; else skipped := skipped || '"unavailable"'::jsonb; end if;
  end loop;
  return jsonb_build_object('sent', sent, 'skipped', skipped);
end $$;

create or replace function public.group_invites_mine() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'group', jsonb_build_object('id', g.id, 'name', g.name, 'emoji', g.emoji,
    'member_count', (select count(*) from group_members x where x.group_id = g.id)), 'from_nick', p.nickname, 'at', i.created_at)
    order by i.created_at desc), '[]'::jsonb)
  from group_invites i join groups g on g.id = i.group_id and g.deleted_at is null join profiles p on p.id = i.from_uid
  where i.to_uid = auth.uid() and i.status = 'pending' and not is_blocked_either(i.from_uid, auth.uid()) $$;

create or replace function public.group_invite_respond(invite_id bigint, accept boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare i group_invites;
begin
  select * into i from group_invites x where x.id = invite_id and x.to_uid = auth.uid() and x.status = 'pending' for update;
  if i.id is null then return jsonb_build_object('error', 'not_found'); end if;
  if not accept then update group_invites set status = 'declined' where id = i.id; return jsonb_build_object('ok', true); end if;
  if (select deleted_at from groups where id = i.group_id) is not null then return jsonb_build_object('error', 'not_found'); end if;
  if (select count(*) from group_members m where m.group_id = i.group_id) >= 12 then return jsonb_build_object('error', 'group_full'); end if;
  if (select count(*) from group_members m join groups g on g.id = m.group_id and g.deleted_at is null where m.uid = auth.uid()) >= 10 then
    return jsonb_build_object('error', 'too_many_groups'); end if;
  update group_invites set status = 'accepted' where id = i.id;
  perform g_add_member(i.group_id, auth.uid(), 'member');
  return jsonb_build_object('ok', true, 'group_id', i.group_id, 'thread_id', (select id from dm_threads where group_id = i.group_id));
end $$;

create or replace function public.group_link_create(group_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if g_member(group_id, auth.uid()) is distinct from 'owner' then return jsonb_build_object('error', 'not_owner'); end if;
  c := substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  insert into group_links (code, group_id, expires_at) values (c, group_id, now() + interval '7 days');
  return jsonb_build_object('code', c, 'expires_at', now() + interval '7 days');
end $$;

create or replace function public.group_link_preview(code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('name', g.name, 'emoji', g.emoji, 'member_count', (select count(*) from group_members x where x.group_id = g.id))
    from group_links l join groups g on g.id = l.group_id and g.deleted_at is null where l.code = group_link_preview.code and l.expires_at > now()),
    jsonb_build_object('error', 'not_found')) $$;

create or replace function public.group_join_request(code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare gid uuid;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  select l.group_id into gid from group_links l join groups g on g.id = l.group_id and g.deleted_at is null
  where l.code = group_join_request.code and l.expires_at > now();
  if gid is null then return jsonb_build_object('error', 'not_found'); end if;
  if g_member(gid, auth.uid()) is not null then return jsonb_build_object('ok', 'already'); end if;
  if exists (select 1 from group_members m where m.group_id = gid and is_blocked_either(m.uid, auth.uid())) then return jsonb_build_object('ok', 'requested'); end if;
  insert into group_requests (group_id, uid) values (gid, auth.uid()) on conflict do nothing;
  return jsonb_build_object('ok', 'requested');
end $$;

create or replace function public.group_requests(group_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if g_member(group_id, auth.uid()) is distinct from 'owner' then return jsonb_build_object('error', 'not_owner'); end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('uid', r.uid, 'nick', p.nickname, 'at', r.created_at) order by r.created_at), '[]'::jsonb)
    from group_requests r join profiles p on p.id = r.uid where r.group_id = group_requests.group_id);
end $$;

create or replace function public.group_request_respond(group_id uuid, uid uuid, accept boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if g_member(group_id, auth.uid()) is distinct from 'owner' then return jsonb_build_object('error', 'not_owner'); end if;
  delete from group_requests r where r.group_id = group_request_respond.group_id and r.uid = group_request_respond.uid;
  if not found then return jsonb_build_object('error', 'not_found'); end if;
  if accept then
    if (select count(*) from group_members m where m.group_id = group_request_respond.group_id) >= 12 then return jsonb_build_object('error', 'group_full'); end if;
    perform g_add_member(group_id, uid, 'member');
  end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.group_leave(group_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if g_member(group_id, auth.uid()) is null then return jsonb_build_object('error', 'not_member'); end if;
  perform g_remove_member(group_id, auth.uid());
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.group_kick(group_id uuid, uid uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if g_member(group_id, auth.uid()) is distinct from 'owner' or uid = auth.uid() then return jsonb_build_object('error', 'not_owner'); end if;
  if g_member(group_id, uid) is null then return jsonb_build_object('error', 'not_member'); end if;
  perform g_remove_member(group_id, uid);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.group_update(group_id uuid, name text default null, emoji text default null, color text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare nm text := nullif(left(trim(coalesce(name, '')), 12), '');
begin
  if g_member(group_id, auth.uid()) is distinct from 'owner' then return jsonb_build_object('error', 'not_owner'); end if;
  if nm is not null and exists (select 1 from reserved_nicknames r where r.nickname_key = normalize_nick(nm)) then return jsonb_build_object('error', 'bad'); end if;
  update groups g set name = coalesce(nm, g.name), emoji = coalesce(left(group_update.emoji, 8), g.emoji),
    color = case when group_update.color ~* '^#[0-9a-f]{6}$' then lower(group_update.color) else g.color end where g.id = group_update.group_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.group_transfer(group_id uuid, uid uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if g_member(group_id, auth.uid()) is distinct from 'owner' then return jsonb_build_object('error', 'not_owner'); end if;
  if g_member(group_id, uid) is null or uid = auth.uid() then return jsonb_build_object('error', 'not_member'); end if;
  update group_members m set role = 'member' where m.group_id = group_transfer.group_id and m.uid = auth.uid();
  update group_members m set role = 'owner' where m.group_id = group_transfer.group_id and m.uid = group_transfer.uid;
  update groups g set owner = group_transfer.uid where g.id = group_transfer.group_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.group_delete(group_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if g_member(group_id, auth.uid()) is distinct from 'owner' then return jsonb_build_object('error', 'not_owner'); end if;
  update groups g set deleted_at = now() where g.id = group_id;
  update dm_threads t set closed = true where t.group_id = group_delete.group_id;
  return jsonb_build_object('ok', true);
end $$;

-- ── 사진 저장소: 비공개 버킷 'dm' (400KB, jpeg/webp). 올리기 = 내가 받은 key 경로만, 읽기 = 그 대화방 멤버만 ──
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('dm', 'dm', false, 409600, array['image/jpeg', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = 409600, allowed_mime_types = array['image/jpeg', 'image/webp'];
drop policy if exists "dm 사진 올리기" on storage.objects;
create policy "dm 사진 올리기" on storage.objects for insert to authenticated with check (
  bucket_id = 'dm' and (storage.foldername(name))[2] = auth.uid()::text
  and exists (select 1 from public.dm_photos p where p.uid = auth.uid() and p.thread_id::text = (storage.foldername(name))[1]
              and p.key = split_part(storage.filename(name), '.', 1) and p.created_at > now() - interval '10 minutes'));
drop policy if exists "dm 사진 보기" on storage.objects;
create policy "dm 사진 보기" on storage.objects for select to authenticated using (
  bucket_id = 'dm' and created_at > now() - interval '90 days'
  and exists (select 1 from public.dm_members m where m.uid = auth.uid() and m.thread_id::text = (storage.foldername(name))[1]));

-- ── 권한 ──
do $$ declare f text; begin
  foreach f in array array['share_group(uuid, uuid)', 'dm_can_pair(uuid, uuid)', 'dm_send_state(dm_threads, uuid)',
    'g_member(uuid, uuid)', 'g_add_member(uuid, uuid, text)', 'g_remove_member(uuid, uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array['dm_threads()', 'dm_open_pair(uuid)', 'dm_set_flags(uuid, boolean, boolean)', 'dm_mark_read(uuid, integer)',
    'dm_settings()', 'dm_set_settings(jsonb)', 'dm_member_check(uuid)', 'dm_after_send(uuid, integer, text, text)',
    'dm_photo_upload(uuid, text, integer, text)', 'dm_report(uuid, integer, text, text, uuid, jsonb)',
    'groups_mine()', 'group_create(text, text, text)', 'group_members(uuid)', 'group_invite(uuid, uuid[])', 'group_invites_mine()',
    'group_invite_respond(bigint, boolean)', 'group_link_create(uuid)', 'group_link_preview(text)', 'group_join_request(text)',
    'group_requests(uuid)', 'group_request_respond(uuid, uuid, boolean)', 'group_leave(uuid)', 'group_kick(uuid, uuid)',
    'group_update(uuid, text, text, text)', 'group_transfer(uuid, uuid)', 'group_delete(uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- 기능 스위치 새 키 (2팀 요청서 7장): 웹 기본 켬, 토스는 DM·모임·폰 사진 끔
update public.catalog_meta set value = '{"web":{"phone":true,"dm":true,"groupChat":true,"dm_photo":true,"kakaoInvite":false,"oldWhisper":false,"mapChat":false,"globalChat":false},
 "ios":{"phone":true,"dm":true,"groupChat":true,"dm_photo":true,"kakaoInvite":false,"oldWhisper":false,"mapChat":false,"globalChat":false},
 "android":{"phone":true,"dm":true,"groupChat":true,"dm_photo":true,"kakaoInvite":false,"oldWhisper":false,"mapChat":false,"globalChat":false},
 "toss":{"phone":true,"dm":false,"groupChat":false,"dm_photo":false,"kakaoInvite":false,"oldWhisper":false,"mapChat":false,"globalChat":false,"roomChat":false}}'::jsonb
where key = 'features';
notify pgrst, 'reload schema';
