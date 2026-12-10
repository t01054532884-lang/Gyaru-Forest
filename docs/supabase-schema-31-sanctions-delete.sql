-- schema-31: 앱인토스 채팅 유의사항 대응 (12/10 반려 사유: 채팅 운영 정책)
--  1) 제재 기록표 sanctions + 운영자 전용 admin_sanction() — 경고 · 채팅 금지 · 일시 정지 · 영구 정지
--     정지는 Supabase 로그인 차단(auth.users.banned_until)으로 → 로그인·토큰 갱신이 막혀 게임·채팅 전체가 막힘
--     경고 3번이 쌓이면 자동 영구 정지 (기획 05-신고-제재-운영.md)
--  2) 채팅 금지 중이면 DM 못 보냄: dm_send_state 맨 앞에 'chat_banned'
--  3) 회원 탈퇴 delete_my_account(): 내 계정·프로필·방·친구·DM 참여 기록을 바로 지움 (profiles 아래는 on delete cascade)
--     신고 기록(reports)은 수사 협조·재발 방지를 위해 남기되 탈퇴한 사람 칸은 비움(set null)
--  4) 내 제재 보기 my_sanctions() — 앱 ⚙️ 설정 › 제재·이의 신청에서 씀

-- ── 1) 제재 기록 ──
create table if not exists public.sanctions (
  id bigint generated always as identity primary key,
  uid uuid not null references auth.users on delete cascade,
  kind text not null check (kind in ('warn', 'chat_ban', 'suspend', 'perma')),
  reason text not null,
  until timestamptz,            -- 채팅 금지·일시 정지가 끝나는 시각 (영구·경고는 null)
  report_id bigint,             -- 근거가 된 신고 (있으면)
  created_by text not null default 'operator',
  created_at timestamptz not null default now(),
  revoked_at timestamptz        -- 이의 신청 받아들여 취소하면 채움
);
create index if not exists sanctions_uid on public.sanctions (uid, created_at desc);
alter table public.sanctions enable row level security;
drop policy if exists "내 제재 보기" on public.sanctions;
create policy "내 제재 보기" on public.sanctions for select using (auth.uid() = uid);

-- 지금 채팅 금지(또는 정지) 중인가
create or replace function public.is_chat_banned(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from sanctions s where s.uid = u and s.revoked_at is null
    and (s.kind = 'perma' or (s.kind in ('chat_ban', 'suspend') and s.until > now())));
$$;

-- 운영자 전용 (SQL 편집기·서비스 키로만 — 앱 사용자는 못 부름)
--  예) select admin_sanction('<uid>', 'warn', 0, '욕설');           → 경고 + 24시간 채팅 금지, 3번째면 영구 정지
--      select admin_sanction('<uid>', 'suspend', 7, '스팸 광고');   → 7일 정지
--      select admin_sanction('<uid>', 'perma', 0, '불법 촬영물');   → 즉시 영구 정지
create or replace function public.admin_sanction(target uuid, kind text, days integer default 0, reason text default '운영 정책 위반', report_id bigint default null)
returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare warns integer; k text := kind; u timestamptz;
begin
  if k not in ('warn', 'chat_ban', 'suspend', 'perma') then return jsonb_build_object('error', 'bad_kind'); end if;
  if k = 'warn' then
    insert into sanctions (uid, kind, reason, until, report_id) values (target, 'warn', reason, null, admin_sanction.report_id);
    insert into sanctions (uid, kind, reason, until, report_id) values (target, 'chat_ban', reason, now() + interval '24 hours', admin_sanction.report_id);
    select count(*) into warns from sanctions s where s.uid = target and s.kind = 'warn' and s.revoked_at is null;
    if warns >= 3 then k := 'perma'; reason := '경고 3회 누적'; end if;
  end if;
  if k = 'chat_ban' then
    insert into sanctions (uid, kind, reason, until, report_id) values (target, 'chat_ban', reason, now() + make_interval(days => greatest(days, 1)), admin_sanction.report_id);
  elsif k in ('suspend', 'perma') then
    u := case when k = 'perma' then 'infinity'::timestamptz else now() + make_interval(days => greatest(days, 1)) end;
    insert into sanctions (uid, kind, reason, until, report_id) values (target, k, reason, case when k = 'perma' then null else u end, admin_sanction.report_id);
    update auth.users set banned_until = u where id = target;
  end if;
  if admin_sanction.report_id is not null then update reports set status = 'actioned' where id = admin_sanction.report_id; end if;
  return jsonb_build_object('ok', true, 'kind', k, 'warns', coalesce(warns, 0));
end $$;

-- 이의 신청을 받아들여 취소 (운영자 전용)
create or replace function public.admin_revoke_sanction(sanction_id bigint) returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare s sanctions;
begin
  update sanctions set revoked_at = now() where id = sanction_id and revoked_at is null returning * into s;
  if s.id is null then return jsonb_build_object('error', 'not_found'); end if;
  if s.kind in ('suspend', 'perma') and not exists (select 1 from sanctions x where x.uid = s.uid and x.revoked_at is null
      and (x.kind = 'perma' or (x.kind = 'suspend' and x.until > now()))) then
    update auth.users set banned_until = null where id = s.uid;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- 내 제재 목록 (앱 설정 화면)
create or replace function public.my_sanctions() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'reason', reason, 'until', until, 'at', created_at, 'revoked', revoked_at is not null) order by created_at desc), '[]'::jsonb)
  from sanctions where uid = auth.uid();
$$;

-- ── 2) 채팅 금지면 DM 못 보냄 (지금 서버 본문에서 첫 줄 앞에 한 줄 끼움) ──
do $$
declare d text;
begin
  d := pg_get_functiondef('public.dm_send_state(public.dm_threads, uuid)'::regprocedure);
  if d not like '%chat_banned%' then
    d := regexp_replace(d, '(\nbegin\r?\n)', E'\\1  if is_chat_banned(me) then return ''chat_banned''; end if; -- 🚫 schema-31\n');
    execute d;
  end if;
end $$;

-- ── 3) 회원 탈퇴 ──
-- 신고 기록은 남기되 탈퇴한 사람 칸은 비움
alter table public.reports alter column reporter drop not null;
alter table public.reports alter column target drop not null;
do $$
declare c record;
begin
  for c in select conname from pg_constraint where conrelid = 'public.reports'::regclass and contype = 'f' loop
    execute format('alter table public.reports drop constraint %I', c.conname);
  end loop;
  alter table public.reports add constraint reports_reporter_fkey foreign key (reporter) references public.profiles on delete set null;
  alter table public.reports add constraint reports_target_fkey foreign key (target) references public.profiles on delete set null;
end $$;

create or replace function public.delete_my_account() returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare me uuid := auth.uid();
begin
  if me is null then return jsonb_build_object('error', 'login'); end if;
  -- 정지 중인 사람이 탈퇴로 기록을 지우고 다시 가입하는 걸 막기 위해, 정지 중에는 탈퇴를 운영자 문의로
  if exists (select 1 from sanctions s where s.uid = me and s.revoked_at is null
      and (s.kind = 'perma' or (s.kind = 'suspend' and s.until > now()))) then
    return jsonb_build_object('error', 'sanctioned'); end if;
  delete from public.profiles where id = me;   -- 방·친구·DM 참여·스토리 등은 on delete cascade
  delete from auth.users where id = me;         -- 로그인 계정
  return jsonb_build_object('ok', true);
end $$;

revoke execute on function public.admin_sanction(uuid, text, integer, text, bigint) from public, anon, authenticated;
revoke execute on function public.admin_revoke_sanction(bigint) from public, anon, authenticated;
revoke execute on function public.is_chat_banned(uuid) from public, anon, authenticated;
grant execute on function public.my_sanctions() to authenticated;
grant execute on function public.delete_my_account() to authenticated;
