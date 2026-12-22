-- schema-69: 스토리 '좋아요' (기획 50번 1장 · 12/22) — 관리자팀 검토 통과 12/23, 아직 적용 전 (제작자 확인 뒤 적용)
-- 앱: src/storyBrowse.js 카드 모서리 하트 (아직 화면은 안 붙임 — 이 SQL 적용 뒤 2팀이 붙여요)
--
-- 표
--   story_likes : 스토리 × 누른 사람 (한 사람 한 번 · 다시 누르면 취소). 글·이모지 없음 → 검사·신고 대상이 아님
--   직접 읽기·쓰기 없음 — 아래 함수로만
--
-- 지키는 것
--   ① 볼 수 있는 스토리에만 (story_can_view: 친구·같은 모임·차단 아님) · 내 스토리에는 못 누름
--   ② 숫자 경쟁을 줄이려고 '몇 명'은 스토리 주인에게만 보여요. 다른 사람은 '내가 눌렀는지'만 알아요
--   ③ 누가 눌렀는지 목록도 주인만 (차단한 사람은 빠짐)
--   ④ 하루 300번까지 (누르기·취소 합쳐서) — 자동 누르기 막기
--   ⑤ 스토리가 지워지면 같이 지워짐 (on delete cascade) · 24시간 지난 스토리에는 못 누름
--
-- 바뀌는 함수: story_feed() 에 'liked'(내가 누름) · 'likes'(주인에게만 숫자, 아니면 null) 두 칸만 더함. 나머지는 schema-18 그대로
--   ※ story_feed 를 다른 번호에서 고쳤다면 그 최신 본문에 두 칸만 더해 주세요

create table if not exists public.story_likes (
  story_id uuid not null references public.stories on delete cascade,
  uid uuid not null references public.profiles on delete cascade,
  at timestamptz not null default now(),
  primary key (story_id, uid)
);
create index if not exists story_likes_uid_at_idx on public.story_likes (uid, at desc);
alter table public.story_likes enable row level security;
revoke all on public.story_likes from anon, authenticated;

-- 하루 횟수 세기 (취소도 셈) — 표에 남는 건 지금 눌린 것뿐이라 따로 셈
create table if not exists public.story_like_log (
  uid uuid not null references public.profiles on delete cascade,
  day date not null default public.kst_today(),
  n integer not null default 0,
  primary key (uid, day)
);
alter table public.story_like_log enable row level security;
revoke all on public.story_like_log from anon, authenticated;

-- 누르기 / 취소. on: true 누름 · false 취소 · null 반대로
create or replace function public.story_like(id uuid, "on" boolean default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s stories; had boolean; want boolean; used integer;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'auth'); end if;
  select * into s from stories x where x.id = story_like.id;
  if s.id is null or s.created_at <= now() - interval '24 hours' or not story_can_view(auth.uid(), s) then return jsonb_build_object('error', 'not_found'); end if;
  if s.owner = auth.uid() then return jsonb_build_object('error', 'own_story'); end if;
  had := exists (select 1 from story_likes l where l.story_id = s.id and l.uid = auth.uid());
  want := coalesce(story_like."on", not had);
  if want = had then return jsonb_build_object('ok', true, 'liked', had); end if;
  insert into story_like_log (uid, day, n) values (auth.uid(), kst_today(), 1)
    on conflict (uid, day) do update set n = story_like_log.n + 1 returning n into used;
  if used > 300 then return jsonb_build_object('error', 'too_many'); end if;
  if want then insert into story_likes (story_id, uid) values (s.id, auth.uid()) on conflict do nothing;
  else delete from story_likes l where l.story_id = s.id and l.uid = auth.uid(); end if;
  return jsonb_build_object('ok', true, 'liked', want);
end $$;

-- 내 스토리에 누른 사람 (주인만) — 최근 순, 차단 사이는 빠짐
create or replace function public.story_likers(id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('uid', l.uid, 'nick', p.nickname, 'hour', date_trunc('hour', l.at)) order by l.at desc), '[]'::jsonb)
  from stories s join story_likes l on l.story_id = s.id join profiles p on p.id = l.uid
  where s.id = story_likers.id and s.owner = auth.uid() and not is_blocked_either(auth.uid(), l.uid) $$;

-- story_feed: schema-18 본문 + liked · likes
create or replace function public.story_feed() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'owner', s.owner, 'nick', p.nickname, 'kind', s.kind, 'emoji', s.emoji, 'pose', s.pose,
    'text', s.text, 'path', s.path, 'hour', date_trunc('hour', s.created_at), 'mine', s.owner = auth.uid(),
    'seen', exists (select 1 from story_seen x where x.story_id = s.id and x.uid = auth.uid()),
    'liked', exists (select 1 from story_likes l where l.story_id = s.id and l.uid = auth.uid()),
    'likes', case when s.owner = auth.uid() then (select count(*) from story_likes l where l.story_id = s.id and not is_blocked_either(auth.uid(), l.uid)) end
    ) order by s.created_at desc), '[]'::jsonb)
  from stories s join profiles p on p.id = s.owner
  where s.created_at > now() - interval '24 hours' and story_can_view(auth.uid(), s)
    and not (s.path is not null and exists (select 1 from story_photos sp where sp.removed and s.path like s.owner || '/' || sp.key || '%')) $$;

do $$ declare f text; begin
  foreach f in array array['story_like(uuid, boolean)', 'story_likers(uuid)', 'story_feed()'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
notify pgrst, 'reload schema';
