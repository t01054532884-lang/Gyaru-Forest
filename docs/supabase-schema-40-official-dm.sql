-- 🎀 공식 운영자 '에리카' DM 자동 답장 + admin 💌 문의함 (기획 28번 4-5 ~ 4-7, 제작자 12/14 개발 시작 OK)
-- ⚠️ 실행은 관리자팀이 제작자 승인을 받고. 이 파일만 SQL Editor에서 한 번 (다시 실행해도 안전).
-- 선행: schema-15(dm_threads·dm_members·dm_send_state) · 21(is_official·official_account)
-- 운영자 = 공식 계정(is_official)으로 로그인한 사람 (admin 주소). 관리자 함수는 전부 is_official(auth.uid()) 확인.
-- Worker(DmRoom)는 따로 키를 받지 않고 '보낸 이용자의 토큰'으로 부름 → 이용자 본인의 공식 DM 방 것만 쌓을 수 있음.
-- 자동 답장 판단(키워드·위험 말·개인정보 가리기)은 Worker server/src/official.js. 여기는 FAQ 글·문의함만.
-- 이 SQL 전에 Worker가 먼저 나가도: FAQ는 코드 기본값으로 답하고, 문의함·목록 미리보기만 조용히 빠짐.

-- ── 1. FAQ 표 (admin에서 글·키워드만 고침. 위험·넘기기 규칙은 코드에 고정) ──
create table if not exists public.official_faq (
  id text primary key,
  sort integer not null default 100,
  category text not null default 'etc',
  keywords text[] not null default '{}',
  answer text not null,
  inbox boolean not null default false,   -- 답하면서 문의함에도 (신고·제안)
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
alter table public.official_faq enable row level security;
revoke all on public.official_faq from anon, authenticated;

-- 기본 12줄 (server/src/official.js DEFAULT_FAQ 와 같은 글. 이미 있으면 안 덮음 → admin에서 고친 글 유지)
insert into public.official_faq (id, sort, category, keywords, answer, inbox, enabled) values
('coin', 1, 'etc', array['코인','돈','💰','모으','벌어','벌수','버는','벌기','돈벌','부자'],
 '코인 모으는 법 알려 줄게 💰 ① 🌷 가든에서 꽃 키워서 팔기 ② 🎣 캠프 호숫가 낚시 ③ 📋 오늘 할 일 3개 하기 ④ ☕ 순자 카페 출석 도장! 가든 밭이 많을수록 제값에 더 많이 팔 수 있어~ 꾸준히 하면 금방 모여 💖', false, true),
('garden', 2, 'etc', array['가든','밭','씨앗','심기','심어','심는','수확','영양제','꽃','물주','물줘','농사','작물'],
 '🌱 가든은 이렇게! 빈 밭 눌러서 씨앗 심기 → 💧 물 주기 → 🧪 영양제 뿌리면 더 빨리 쑥 → 다 피면 눌러서 수확 → 💰 팔기! 한 번에 너무 많이 팔면 값이 조금씩 내려가서, 매일 들르는 게 제일 이득이야 ✨', false, true),
('fishing', 3, 'etc', array['낚시','물고기','물고기팔','잡으면','생선','낚싯대','낚시대','캠프','호숫가','피라미','붕어','금붕어'],
 '🎣 낚시는 힐링캠프 호숫가에서 해! 생선은 소라 매점에서 팔 수 있어. 소라 매점 [🎣 낚싯대] 탭에서 좋은 낚싯대를 사면 더 빨리 낚여~ 많이 팔수록 한 마리 값이 조금씩 내려가니까 매일 조금씩 팔아 봐 🐟', false, true),
('expand', 4, 'etc', array['넓히','방크기','방을크게','확장','칸늘','부동산'],
 '🏠 방 넓히기는 마을 부동산에서 할 수 있어! 8칸 → 10칸 → 12칸으로 커지고, 놓아 둔 가구는 그대로야. 💎 루비나 💰 코인으로 살 수 있어 💖', false, false),
('ruby', 5, 'etc', array['루비','💎','충전','보석','루비를코인','코인으로바꾸','코인으로바꿔','환전'],
 '💎 루비는 고급 방 테마·세트 소품 같은 특별한 아이템에 쓰는 보석이야! 상점에서 충전할 수 있어. 루비를 코인으로 바꾸는 기능은 없어~ 💖 결제가 안 됐거나 문제가 생겼으면 ''결제 문의''라고 보내 줘!', false, true),
('friend', 6, 'etc', array['친구','친구추가','신청','팔로우','친추','맞팔'],
 '💞 친구는 📱 폰 → 친구에서 닉네임으로 찾거나, 마을에서 만난 친구 프로필을 눌러서 [친구 신청]하면 돼! 친구가 수락하면 DM이랑 방 구경을 같이 할 수 있어 ✨', false, true),
('report', 7, 'report', array['신고','신고하는','신고어떻게','신고방법','차단','이상한사람','불편한사람','나쁜사람'],
 '🚨 불편한 사람이 있으면 그 사람 프로필이나 메시지를 꾹 눌러서 [신고]해 줘. 운영팀이 확인해! [차단]하면 그 사람이 너한테 연락을 못 해. 혹시 지금 무슨 일 있었으면 여기에 적어 줘, 에리카가 바로 확인할게 💖', true, true),
('tutorial', 8, 'etc', array['튜토리얼','처음','뭐해','뭐하','뭐부터','모르겠','할게없','할거없','심심','설명','튜토'],
 '뭐부터 할지 모르겠으면 오른쪽 위 ❓ → [📍 지금 할 일 보기]를 눌러 봐! 처음부터 다시 보고 싶으면 [🔁 튜토리얼 처음부터 보기] 💖 매일 📋 오늘 할 일도 있어~', false, true),
('beauty', 9, 'etc', array['화장','렌즈','네일','해금','잠금','🔒','메이크업','속눈썹','아이섀도','립','꾸미'],
 '💄 화장대에서 종류마다 5개쯤은 처음부터 열려 있고, 🔒 붙은 건 100💰로 한 번만 열면 계속 쓸 수 있어! 네일은 리코네 네일숍에서 해 💅', false, true),
('nick', 10, 'etc', array['닉네임','닉넴','이름바꾸','이름변경','이름을바꾸','닉변'],
 '✏️ 닉네임은 ⚙️ 설정에서 바꿀 수 있어! 다른 사람을 흉내 낸 이름이나 나쁜 말은 못 써~', false, true),
('suggest', 11, 'suggest', array['건의','건의할게','건의사항','제안','추가해','추가했으면','있었으면','만들어','생겼으면','나왔으면','넣어주','넣어줘','해주세요','바래요','원해요','업데이트'],
 '우와 좋은 생각 고마워 💖 운영팀에 꼭 전할게! 다른 아이디어 생기면 또 알려 줘 ✨', true, true),
('erika_look', 12, 'etc', array['에리카옷','에리카코디','에리카처럼','에리카랑똑같','옷어디서사','옷어디서팔','똑같이','따라하','따라꾸미','무슨옷','그옷'],
 '내 코디 마음에 들어? 💖 내 프로필에서 [👗 에리카 코디 보기]를 누르면 전부 입어 볼 수 있고, 안 가진 것만 골라서 바로 사러 갈 수 있어! 같이 커플 코디 하자 💕', false, true)
on conflict (id) do nothing;

-- ── 2. 문의함 표 (넘긴 것만 가린 본문 저장 · 관리자만 · 90일 뒤 지움) ──
create table if not exists public.official_inbox (
  id bigserial primary key,
  uid uuid not null references public.profiles on delete cascade,
  thread_id uuid not null references public.dm_threads on delete cascade,
  seq integer not null default 0,
  body text not null default '',
  category text not null default 'etc' check (category in ('urgent', 'pay', 'account', 'report', 'bug', 'suggest', 'etc')),
  status text not null default 'waiting' check (status in ('new', 'auto', 'waiting', 'replied', 'closed')),
  priority integer not null default 2,   -- 0 🚨긴급 · 1 결제·계정 · 2 나머지
  faq_id text,
  auto_reply text,
  reply text,
  created_at timestamptz not null default now(),
  replied_at timestamptz,
  replied_by uuid
);
create index if not exists official_inbox_list_idx on public.official_inbox (status, priority, created_at);
create index if not exists official_inbox_uid_idx on public.official_inbox (uid, created_at);
alter table public.official_inbox enable row level security;
revoke all on public.official_inbox from anon, authenticated;

-- 이 방이 '나 ↔ 공식 계정' 1:1 방인지 (공식 계정 uid 를 돌려줌, 아니면 null)
create or replace function public.official_pair_of(t uuid, me uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select o.uid from dm_threads x
  join dm_members m on m.thread_id = x.id and m.uid = me
  join dm_members o on o.thread_id = x.id and o.uid <> me
  where x.id = t and x.kind = 'pair' and is_official(o.uid) and not is_official(me)
  limit 1 $$;
revoke execute on function public.official_pair_of(uuid, uuid) from public, anon, authenticated;

-- ── 3. Worker 가 이용자 토큰으로 부르는 것 ──
-- FAQ 읽기 (켜진 것만, Worker 가 5분 캐시)
create or replace function public.official_faq_list() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'sort', f.sort, 'category', f.category, 'keywords', to_jsonb(f.keywords),
    'answer', f.answer, 'inbox', f.inbox, 'enabled', f.enabled) order by f.sort), '[]'::jsonb)
  from official_faq f where f.enabled $$;
revoke execute on function public.official_faq_list() from public, anon;
grant execute on function public.official_faq_list() to authenticated;

-- 문의 쌓기: 내 공식 DM 방 것만 · 하루 30개까지 · 본문 600자
create or replace function public.official_inbox_add(thread_id uuid, seq integer, body text, category text,
  faq_id text default null, auto_reply text default null, status text default 'waiting') returns jsonb
language plpgsql security definer set search_path = public as $$
declare n integer; cat text; st text; new_id bigint;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if official_pair_of(official_inbox_add.thread_id, auth.uid()) is null then return jsonb_build_object('error', 'not_official_thread'); end if;
  select count(*) into n from official_inbox i where i.uid = auth.uid() and i.created_at > now() - interval '24 hours';
  if n >= 30 then return jsonb_build_object('error', 'limit'); end if;
  cat := case when official_inbox_add.category in ('urgent', 'pay', 'account', 'report', 'bug', 'suggest', 'etc') then official_inbox_add.category else 'etc' end;
  st := case when official_inbox_add.status in ('auto', 'waiting') then official_inbox_add.status else 'waiting' end;
  insert into official_inbox (uid, thread_id, seq, body, category, status, priority, faq_id, auto_reply)
  values (auth.uid(), official_inbox_add.thread_id, greatest(0, coalesce(official_inbox_add.seq, 0)), left(coalesce(body, ''), 600), cat, st,
    case cat when 'urgent' then 0 when 'pay' then 1 when 'account' then 1 else 2 end,
    left(official_inbox_add.faq_id, 40), left(official_inbox_add.auto_reply, 600))
  returning id into new_id;
  return jsonb_build_object('ok', true, 'id', new_id);
end $$;
revoke execute on function public.official_inbox_add(uuid, integer, text, text, text, text, text) from public, anon;
grant execute on function public.official_inbox_add(uuid, integer, text, text, text, text, text) to authenticated;

-- 자동 답장 뒤 목록 미리보기 (보낸 사람 = 공식 계정). 이용자 토큰으로 부르지만 자기 공식 DM 방만
create or replace function public.dm_after_auto(thread_id uuid, seq integer, preview text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare off uuid;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  off := official_pair_of(dm_after_auto.thread_id, auth.uid());
  if off is null then return jsonb_build_object('error', 'not_official_thread'); end if;
  update dm_threads x set last_seq = greatest(x.last_seq, dm_after_auto.seq), last_at = now(), last_kind = 'text', last_from = off,
    last_preview = left(coalesce(preview, ''), 30)
  where x.id = dm_after_auto.thread_id and x.last_seq < dm_after_auto.seq;
  update dm_members m set hidden = false where m.thread_id = dm_after_auto.thread_id and m.left_at is null;
  update dm_members m set last_read_seq = greatest(m.last_read_seq, dm_after_auto.seq) where m.thread_id = dm_after_auto.thread_id and m.uid = off;
  return jsonb_build_object('ok', true);
end $$;
revoke execute on function public.dm_after_auto(uuid, integer, text) from public, anon;
grant execute on function public.dm_after_auto(uuid, integer, text) to authenticated;

-- ── 4. 운영자(공식 계정으로 로그인) 전용 ──
-- /admin/official-reply 확인: 부른 사람이 공식 계정이고 그 방 멤버인지
create or replace function public.official_reply_check(thread_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case
    when not coalesce(is_official(auth.uid()), false) then jsonb_build_object('error', 'not_official')
    when not exists (select 1 from dm_members m where m.thread_id = official_reply_check.thread_id and m.uid = auth.uid() and m.left_at is null)
      then jsonb_build_object('error', 'not_member')
    else jsonb_build_object('ok', true) end $$;
revoke execute on function public.official_reply_check(uuid) from public, anon;
grant execute on function public.official_reply_check(uuid) to authenticated;

-- 문의함 목록: 🚨긴급 → 결제·계정 → 나머지, 같은 분류는 오래된 것부터. 부를 때 90일 지난 것 지움
create or replace function public.admin_official_inbox(status_filter text default 'open', lim integer default 100) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(is_official(auth.uid()), false) then return jsonb_build_object('error', 'not_official'); end if;
  delete from official_inbox where created_at < now() - interval '90 days';
  return (select coalesce(jsonb_agg(row_to_json(x)::jsonb), '[]'::jsonb) from (
    select i.id, i.uid, p.nickname as nick, i.thread_id, i.seq, i.body, i.category, i.status, i.priority, i.faq_id, i.auto_reply, i.reply,
      i.created_at, i.replied_at
    from official_inbox i left join profiles p on p.id = i.uid
    where case coalesce(status_filter, 'open')
      when 'open' then i.status in ('new', 'waiting')
      when 'all' then true
      else i.status = status_filter end
    order by case when i.status in ('new', 'waiting') then 0 else 1 end, i.priority, i.created_at
    limit least(greatest(coalesce(lim, 100), 1), 300)) x);
end $$;
revoke execute on function public.admin_official_inbox(text, integer) from public, anon;
grant execute on function public.admin_official_inbox(text, integer) to authenticated;

-- 🚨 긴급·기다림 개수 (admin 상단 빨간 점)
create or replace function public.admin_official_counts() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when not coalesce(is_official(auth.uid()), false) then jsonb_build_object('error', 'not_official') else
    jsonb_build_object('urgent', (select count(*) from official_inbox where status in ('new', 'waiting') and category = 'urgent'),
                       'open', (select count(*) from official_inbox where status in ('new', 'waiting'))) end $$;
revoke execute on function public.admin_official_counts() from public, anon;
grant execute on function public.admin_official_counts() to authenticated;

create or replace function public.admin_official_close(inbox_id bigint, st text default 'closed') returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(is_official(auth.uid()), false) then return jsonb_build_object('error', 'not_official'); end if;
  if st not in ('closed', 'waiting') then return jsonb_build_object('error', 'bad'); end if;
  update official_inbox set status = st where id = inbox_id;
  return jsonb_build_object('ok', found);
end $$;
revoke execute on function public.admin_official_close(bigint, text) from public, anon;
grant execute on function public.admin_official_close(bigint, text) to authenticated;

-- Worker 가 운영자 답장을 넣은 뒤 부름 (운영자 토큰)
create or replace function public.admin_official_replied(inbox_id bigint, reply text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(is_official(auth.uid()), false) then return jsonb_build_object('error', 'not_official'); end if;
  update official_inbox set status = 'replied', reply = left(admin_official_replied.reply, 600), replied_at = now(), replied_by = auth.uid()
  where id = inbox_id;
  return jsonb_build_object('ok', found);
end $$;
revoke execute on function public.admin_official_replied(bigint, text) from public, anon;
grant execute on function public.admin_official_replied(bigint, text) to authenticated;

-- FAQ 전부 (꺼진 것 포함) · 고치기
create or replace function public.admin_faq_list() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when not coalesce(is_official(auth.uid()), false) then jsonb_build_object('error', 'not_official') else
    (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'sort', f.sort, 'category', f.category, 'keywords', to_jsonb(f.keywords),
      'answer', f.answer, 'inbox', f.inbox, 'enabled', f.enabled, 'updated_at', f.updated_at) order by f.sort), '[]'::jsonb) from official_faq f) end $$;
revoke execute on function public.admin_faq_list() from public, anon;
grant execute on function public.admin_faq_list() to authenticated;

-- p = { id, answer?, keywords?[], enabled?, sort?, category?, inbox? } — 없는 id 면 새로 (answer·keywords 필요)
create or replace function public.admin_faq_save(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare fid text := left(trim(coalesce(p->>'id', '')), 40); kw text[];
begin
  if not coalesce(is_official(auth.uid()), false) then return jsonb_build_object('error', 'not_official'); end if;
  if fid !~ '^[a-z0-9_]{2,40}$' then return jsonb_build_object('error', 'bad_id'); end if;
  if p ? 'keywords' then
    select coalesce(array_agg(left(trim(k), 20)) filter (where trim(k) <> ''), '{}') into kw from jsonb_array_elements_text(p->'keywords') k;
    if cardinality(kw) = 0 or cardinality(kw) > 40 then return jsonb_build_object('error', 'bad_keywords'); end if;
  end if;
  if p ? 'answer' and (length(trim(p->>'answer')) = 0 or length(p->>'answer') > 600) then return jsonb_build_object('error', 'bad_answer'); end if;
  if p ? 'category' and p->>'category' not in ('report', 'suggest', 'etc') then return jsonb_build_object('error', 'bad'); end if;
  if exists (select 1 from official_faq where id = fid) then
    update official_faq set
      answer = coalesce(p->>'answer', answer), keywords = coalesce(kw, keywords),
      enabled = case when jsonb_typeof(p->'enabled') = 'boolean' then (p->>'enabled')::boolean else enabled end,
      inbox = case when jsonb_typeof(p->'inbox') = 'boolean' then (p->>'inbox')::boolean else inbox end,
      sort = coalesce((p->>'sort')::integer, sort), category = coalesce(p->>'category', category),
      updated_at = now(), updated_by = auth.uid()
    where id = fid;
  else
    if kw is null or p->>'answer' is null then return jsonb_build_object('error', 'bad'); end if;
    insert into official_faq (id, sort, category, keywords, answer, inbox, enabled, updated_by)
    values (fid, coalesce((p->>'sort')::integer, 100), coalesce(p->>'category', 'etc'), kw, p->>'answer',
      coalesce((p->>'inbox')::boolean, false), coalesce((p->>'enabled')::boolean, true), auth.uid());
  end if;
  return jsonb_build_object('ok', true);
end $$;
revoke execute on function public.admin_faq_save(jsonb) from public, anon;
grant execute on function public.admin_faq_save(jsonb) to authenticated;

-- 확인용:
-- select count(*) from official_faq;            -- 12
-- select official_faq_list();                    -- 켜진 11줄 (expand 는 부동산 열리면 admin에서 켜기)
