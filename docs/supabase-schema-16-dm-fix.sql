-- 15번 보정: (1) 사진 저장소 규칙이 잠긴 표(dm_photos·dm_members)를 직접 읽어 '권한 없음'이 나던 것 → security definer 도우미로
--           (2) 신고 종류(channel)에 'dm'·'story' 추가
create or replace function public.dm_photo_put_ok(obj_name text) returns boolean
language sql stable security definer set search_path = public, storage as $$
  select exists (select 1 from dm_photos p where p.uid = auth.uid()
    and p.thread_id::text = (storage.foldername(obj_name))[1]
    and (storage.foldername(obj_name))[2] = auth.uid()::text
    and p.key = split_part(storage.filename(obj_name), '.', 1)
    and p.created_at > now() - interval '10 minutes') $$;
create or replace function public.dm_photo_view_ok(obj_name text) returns boolean
language sql stable security definer set search_path = public, storage as $$
  select exists (select 1 from dm_members m where m.uid = auth.uid() and m.thread_id::text = (storage.foldername(obj_name))[1]) $$;
revoke execute on function public.dm_photo_put_ok(text) from public, anon;
revoke execute on function public.dm_photo_view_ok(text) from public, anon;
grant execute on function public.dm_photo_put_ok(text) to authenticated;
grant execute on function public.dm_photo_view_ok(text) to authenticated;

drop policy if exists "dm 사진 올리기" on storage.objects;
create policy "dm 사진 올리기" on storage.objects for insert to authenticated
  with check (bucket_id = 'dm' and public.dm_photo_put_ok(name));
drop policy if exists "dm 사진 보기" on storage.objects;
create policy "dm 사진 보기" on storage.objects for select to authenticated
  using (bucket_id = 'dm' and created_at > now() - interval '90 days' and public.dm_photo_view_ok(name));

alter table public.reports drop constraint if exists reports_channel_check;
alter table public.reports add constraint reports_channel_check
  check (channel in ('chat', 'whisper', 'nickname', 'room_name', 'room_decor', 'guestbook', 'diary', 'dm', 'story', 'group_name', 'other'));
notify pgrst, 'reload schema';
