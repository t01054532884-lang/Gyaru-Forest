-- 📷 스토리 사진 올리기 (기획 14번, 2팀 요청 docs/dev2-photo-upload.md)
-- 비공개 버킷 'stories' · 400KB · jpeg/webp · 경로 '<uid>/<32hex>.jpg' · 하루 10장(14번 '이미지 스토리 하루 10개', DM 30장과 따로)
-- 보기: 올린 사람 + 친구(서로 수락) + 같은 모임 멤버 (스토리 표의 공개 범위가 생기면 그 규칙으로 좁힘) · 90일 수명
-- 'sexual' 신고 → story_photos.removed = true → 보기 즉시 막힘
create table if not exists public.story_photos (
  key text primary key,
  uid uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  removed boolean not null default false
);
create index if not exists story_photos_uid_idx on public.story_photos (uid, created_at desc);
alter table public.story_photos enable row level security;
revoke all on public.story_photos from anon, authenticated;

create or replace function public.story_photo_upload(bytes integer, mime text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare k text; n integer;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if mime not in ('image/jpeg', 'image/webp') then return jsonb_build_object('error', 'bad'); end if;
  if bytes is null or bytes <= 0 or bytes > 409600 then return jsonb_build_object('error', 'too_big'); end if;
  select count(*) into n from story_photos p where p.uid = auth.uid() and p.created_at > now() - interval '24 hours';
  if n >= 10 then return jsonb_build_object('error', 'daily_photo_limit', 'limit', 10); end if;
  k := replace(gen_random_uuid()::text, '-', '');
  insert into story_photos (key, uid) values (k, auth.uid());
  return jsonb_build_object('key', k, 'bucket', 'stories', 'path', auth.uid() || '/' || k || case when mime = 'image/webp' then '.webp' else '.jpg' end, 'expires_in', 300);
end $$;

create or replace function public.story_photo_put_ok(obj_name text) returns boolean
language sql stable security definer set search_path = public, storage as $$
  select (storage.foldername(obj_name))[1] = auth.uid()::text
    and exists (select 1 from story_photos p where p.uid = auth.uid()
      and p.key = split_part(storage.filename(obj_name), '.', 1) and p.created_at > now() - interval '10 minutes') $$;

create or replace function public.story_photo_view_ok(obj_name text) returns boolean
language plpgsql stable security definer set search_path = public, storage as $$
declare owner uuid; k text := split_part(storage.filename(obj_name), '.', 1);
begin
  begin owner := ((storage.foldername(obj_name))[1])::uuid; exception when others then return false; end;
  if exists (select 1 from story_photos p where p.key = k and p.uid = owner and p.removed) then return false; end if;
  if owner = auth.uid() then return true; end if;
  if is_blocked_either(owner, auth.uid()) then return false; end if;
  return are_friends(owner, auth.uid()) or share_group(owner, auth.uid());
end $$;

-- 스토리 사진 신고: 'sexual'이면 바로 막음 (스토리 표가 생기면 story_report로 합침)
create or replace function public.story_photo_report(path text, reason text, detail text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare owner uuid; k text;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if reason not in ('bad', 'private', 'sexual', 'scam', 'etc') then return jsonb_build_object('error', 'bad'); end if;
  begin owner := split_part(path, '/', 1)::uuid; exception when others then return jsonb_build_object('error', 'bad'); end;
  k := split_part(split_part(path, '/', 2), '.', 1);
  if not exists (select 1 from story_photos p where p.key = k and p.uid = owner) then return jsonb_build_object('error', 'not_found'); end if;
  if owner = auth.uid() then return jsonb_build_object('error', 'bad'); end if;
  insert into reports (reporter, target, reason, chat_context, channel)
  values (auth.uid(), owner, reason || coalesce(': ' || nullif(left(detail, 100), ''), ''), jsonb_build_object('path', path), 'story');
  if reason = 'sexual' then update story_photos set removed = true where key = k; end if;
  return jsonb_build_object('ok', true, 'removed', reason = 'sexual');
end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('stories', 'stories', false, 409600, array['image/jpeg', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = 409600, allowed_mime_types = array['image/jpeg', 'image/webp'];
drop policy if exists "스토리 사진 올리기" on storage.objects;
create policy "스토리 사진 올리기" on storage.objects for insert to authenticated
  with check (bucket_id = 'stories' and public.story_photo_put_ok(name));
drop policy if exists "스토리 사진 보기" on storage.objects;
create policy "스토리 사진 보기" on storage.objects for select to authenticated
  using (bucket_id = 'stories' and created_at > now() - interval '90 days' and public.story_photo_view_ok(name));

-- DM 신고 사유: 설명이 비면 'bad:' 처럼 콜론만 남던 것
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
  values (auth.uid(), target, reason || coalesce(': ' || nullif(left(detail, 100), ''), ''), jsonb_build_object('seq', seq, 'msgs', context), 'dm', t.id);
  select count(distinct reporter) into n from reports r where r.thread_id = t.id and r.target = dm_report.target and r.created_at > now() - interval '24 hours';
  return jsonb_build_object('ok', true, 'protected', t.kind = 'group' and n >= 3, 'delete_photo', reason = 'sexual');
end $$;

do $$ declare f text; begin
  foreach f in array array['story_photo_upload(integer, text)', 'story_photo_put_ok(text)', 'story_photo_view_ok(text)', 'story_photo_report(text, text, text)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
notify pgrst, 'reload schema';
