-- schema-68: 📢 운영 소식 + 댓글 + 신고 (기획 50번 6장 · 관리자팀 12/22) — ⚠️ 초안. 1팀은 적용하지 않음 (관리자팀 확인 → 적용)
-- 앱: src/feedUI.js 새 소식 [운영 소식][친구 소식] 탭 (적용 전엔 '준비 중' 안내만 보임, 개발 서버 ?noticemock=1 로 견본 화면)
--
-- 표
--   notices                : 운영 소식 글 (업데이트·점검·이벤트·안내). 판마다 보이기(platforms), 맨 위 고정(pinned), 글마다 댓글 켜기(comments_on)
--   notice_comments        : 댓글 (글만 100자, 답댓글 없음)
--   notice_comment_reports : 댓글 신고 (한 사람 한 번, 3명이면 자동 숨김 → 운영자 확인)
--   모든 표는 직접 읽기·쓰기 없음 — 아래 함수로만
--
-- 지키는 것 (Apple 1.2 · 토스 채팅 정책 · 기획 50 6장)
--   ① 서버 글 검사: 욕설 · 개인정보(전화·주민번호·계좌·이메일·주소·학교·실명) · 링크 · SNS 아이디 → 화면 검사와 별개로 서버에서 다시 막음
--   ② 개수 제한: 한 사람 1시간 5개 · 하루 20개 · 같은 글에 하루 5개, 신고는 하루 20번
--   ③ 제재 중(채팅 금지·정지·영구 정지, schema-31 is_chat_banned)이면 못 씀
--   ④ 차단한 사이(어느 쪽이든, schema-03 is_blocked_either)는 서로 댓글이 안 보임
--   ⑤ 신고 3명이면 자동 숨김(status 'auto_hidden') → 운영자가 notice_comment_moderate 로 숨김 확정·되살리기
--   ⑥ 내 댓글 삭제 notice_comment_delete · 운영자 숨김 notice_comment_moderate
--   ⑦ 탈퇴하면 같이 삭제: uid → profiles on delete cascade (schema-31 delete_my_account 가 profiles 를 지움)
--   ⑧ 판별 표시: notices.platforms (예: 루비 소식은 '{web,toss}' 로 두어 iOS 에 안 보이게)
--      판별 댓글 스위치: catalog_meta 'features' 의 <판>.noticeComments (기본 꺼짐) — 서버도 이 값을 보고 막음
--      토스는 화면에서 잠금(features.js LOCK) — 토스 채팅 정책에 드는지 확인 전까지 읽기만
--   글쓰기: 공식 계정(profiles.is_official, schema-21)만 — admin 주소에서 공식 '갸루' 계정으로
--   운영 소식 본문에 외부 링크·"앱을 받으세요" 금지(토스) — 글 검사로 링크는 서버가 막음, 문구는 운영자가 지킴

-- ── 표 ──────────────────────────────────────
create table if not exists public.notices (
  id bigint generated always as identity primary key,
  kind text not null default 'info' check (kind in ('update', 'maint', 'event', 'info')),
  title text not null check (char_length(title) between 1 and 60),
  body text not null default '' check (char_length(body) <= 2000),
  img text check (img is null or img ~ '^/[A-Za-z0-9_./-]{1,200}$'),   -- 우리 사이트 안 그림 경로만 (외부 주소 X)
  pinned boolean not null default false,
  platforms text[] not null default '{web,ios,android,toss}',
  comments_on boolean not null default false,
  hidden boolean not null default false,
  published_at timestamptz not null default now(),                     -- 미래 시각이면 예약 (그때부터 보임)
  created_by uuid references public.profiles on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists notices_pub on public.notices (pinned desc, published_at desc);

create table if not exists public.notice_comments (
  id bigint generated always as identity primary key,
  notice_id bigint not null references public.notices on delete cascade,
  uid uuid not null references public.profiles on delete cascade,      -- ⑦ 탈퇴하면 같이 삭제
  text text not null check (char_length(text) between 1 and 100),
  status text not null default 'ok' check (status in ('ok', 'auto_hidden', 'op_hidden')),
  created_at timestamptz not null default now()
);
create index if not exists notice_comments_notice on public.notice_comments (notice_id, created_at);
create index if not exists notice_comments_uid on public.notice_comments (uid, created_at desc);

create table if not exists public.notice_comment_reports (
  comment_id bigint not null references public.notice_comments on delete cascade,
  reporter uuid not null references public.profiles on delete cascade,
  reason text not null default '기타' check (char_length(reason) <= 40),
  created_at timestamptz not null default now(),
  primary key (comment_id, reporter)
);
create index if not exists notice_reports_by on public.notice_comment_reports (reporter, created_at desc);

alter table public.notices enable row level security;
alter table public.notice_comments enable row level security;
alter table public.notice_comment_reports enable row level security;
revoke all on public.notices, public.notice_comments, public.notice_comment_reports from anon, authenticated;

-- ── ① 서버 글 검사 — 걸리면 오류 코드, 괜찮으면 null ──
--   화면 src/textCheck.js 와 같은 규칙 (관리자팀 12/22 오탐 수정: 뜻이 분명한 것만 막고 애매하면 통과 — 신고가 있음)
--   욕설은 앞이 한글이 아닌 자리에서 시작할 때만(혹시 발 X · 시 발 O), 연락처는 숫자를 이어 붙여 전화번호 모양일 때만,
--   주소는 번지·호수 숫자가 있을 때만, SNS 는 'SNS 이름 + 영문 아이디'일 때만 · 시험: node server/tools/check-text-filter.mjs
-- [글 검사 시작 — server/tools/check-text-filter.mjs --write 로 만듦, 손으로 고치지 말 것]
create or replace function public.notice_text_check(t text) returns text
language plpgsql immutable as $$
declare
  s text := btrim(coalesce(t, ''));
  d text := regexp_replace(translate(btrim(coalesce(t, '')), '공영일이삼사오육칠팔구oO０１２３４５６７８９', '00123456789000123456789'), '[\s.\-+()－·,]', '', 'g');
begin
  if s = '' then return 'empty'; end if;
  if char_length(s) > 100 then return 'too_long'; end if;
  if d ~ '(8210\d{8})|(01[016789]\d{7,8})|(0(2|[3-6][1-5])\d{7,8})'
     or s ~ '\d{6}\s*-\s*[1-4]\d{6}'
     or s ~ '(계좌|은행|뱅크|입금)\D{0,12}\d[\d\s-]{9,}'
     or s ~* '[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}'
     or s ~ '\d+\s*동\s*\d+\s*호|\d+(-\d+)?\s*번지|\d+\s*번길|\d{3,4}\s*호(야|임|예요|에요|$|[^가-힣])|[가-힣]{2,}(로|길)\s+\d+(\s|$|번)'
     or s ~ '([가-힣]+(초|중|고|여고|여중)(등학교|학교)?\s*[1-6]\s*학년)|([가-힣]{2,}(초등|중|고등|여자고등|여자중)학교)'
     or s ~ '(이름|본명|실명)\s*(은|는|이|:)?\s*[김이박최정강조윤장임한오서신권황안송류전홍고문양손배백허유남심노하곽성차주우구민진나지엄채원천방공현함변염여추도소석선설마길연위표명기반라왕금옥육인맹제모탁국어은편용][가-힣]{1,2}(야|이야|입니다|이에요|예요|에요|임|!|\s|$)' then
    return 'private';
  end if;
  if s ~* '(https?:\/\/)|(www\.[a-z0-9])|([a-z0-9-]{2,}\.(com|net|kr|co|me|io|gg|ly|org)(?![a-z0-9]))|(open\.kakao)|(t\.me\/)'
     or s ~* '((인스타|insta(gram)?|디코|디스코드|discord|텔레그램|텔레|라인|카톡|ㅋㅌ|오카|kakao)\s*(아이디|아디|id|계정|주소)?\s*[:@]?\s*[a-z][a-z0-9_.#]{3,})|((카톡|ㅋㅌ|kakao|라인|디스코드|인스타)\s*(아이디|아디|id))|(오픈\s*채팅)|(@[a-z0-9_.]{3,})' then
    return 'link';
  end if;
  if s ~* '씨[^가-힣a-z]*발|(^|[^가-힣])시[^가-힣a-z]*발|(^|[^가-힣])(병|븅)[^가-힣a-z]*신|ㅅ[^가-힣a-z]*ㅂ|ㅆ[^가-힣a-z]*ㅂ|(^|[^가-힣])ㅂ[^가-힣a-z]*ㅅ([^가-힣a-z]*$|[^가-힣])|좆|(^|[^가-힣])존[^가-힣a-z]*나|(^|[^가-힣])닥[^가-힣a-z]*쳐|썅|미친년|미친놈|(^|[^가-힣])느금|fuck|shit|bitch' then
    return 'bad';
  end if;
  return null;
end $$;
-- [글 검사 끝]
-- 이 판에서 댓글 스위치가 켜졌나 (catalog_meta 'features' → <판>.noticeComments, 없으면 꺼짐)
create or replace function public.notice_comments_enabled(p_platform text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select (m.value -> p_platform ->> 'noticeComments')::boolean from catalog_meta m where m.key = 'features'), false) $$;

-- 판별 스위치 기본값 (꺼짐) — 이미 있는 값은 건드리지 않음
update public.catalog_meta
   set value = value
     || jsonb_build_object('web', jsonb_build_object('noticeComments', false) || coalesce(value -> 'web', '{}'::jsonb))
     || jsonb_build_object('ios', jsonb_build_object('noticeComments', false) || coalesce(value -> 'ios', '{}'::jsonb))
     || jsonb_build_object('android', jsonb_build_object('noticeComments', false) || coalesce(value -> 'android', '{}'::jsonb))
     || jsonb_build_object('toss', jsonb_build_object('noticeComments', false) || coalesce(value -> 'toss', '{}'::jsonb))
 where key = 'features';

-- 지금 이 판에서 보이는 소식인가
create or replace function public.notice_visible(n notices, p_platform text) returns boolean
language sql stable as $$
  select not n.hidden and n.published_at <= now() and p_platform = any (n.platforms) $$;

-- ── 읽기 ────────────────────────────────────
-- 운영 소식 목록 (게스트도 읽기) — comment_count 는 내가 볼 수 있는 댓글 수
create or replace function public.notice_list(p_platform text default 'web', lim integer default 30) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x.pinned desc, x.published_at desc), '[]'::jsonb) from (
    select n.id, n.kind, n.title, n.body, n.img, n.pinned, n.published_at,
           n.comments_on and notice_comments_enabled(p_platform) as comments_on,
           (select count(*) from notice_comments c where c.notice_id = n.id and c.status = 'ok'
              and (auth.uid() is null or not is_blocked_either(auth.uid(), c.uid)))::int as comment_count
      from notices n
     where notice_visible(n, p_platform)
     order by n.pinned desc, n.published_at desc
     limit least(greatest(coalesce(lim, 30), 1), 50)
  ) x $$;

-- 댓글 목록 (오래된 것부터) — ④ 차단한 사이는 빼고, 숨김 댓글은 운영자만 봄
--   이 판에서 보이는 글(notice_visible)의 댓글만 — 숨긴 글·예약 글·다른 판 글은 빈 목록 (공식 계정은 예외)
drop function if exists public.notice_comments(bigint, integer);
create or replace function public.notice_comments(p_notice bigint, p_platform text default 'web', lim integer default 50) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x.created_at), '[]'::jsonb) from (
    select c.id, c.uid, p.nickname as nick, c.text, c.created_at,   -- uid: 차단 단추용
           (c.uid = auth.uid()) as mine, coalesce(p.is_official, false) as official,
           case when is_official(auth.uid()) then c.status end as status
      from notice_comments c join profiles p on p.id = c.uid
     where c.notice_id = p_notice
       and (is_official(auth.uid()) or exists (select 1 from notices n where n.id = p_notice and notice_visible(n, p_platform)))
       and (c.status = 'ok' or is_official(auth.uid()))
       and (auth.uid() is null or not is_blocked_either(auth.uid(), c.uid))
     order by c.created_at desc
     limit least(greatest(coalesce(lim, 50), 1), 100)
  ) x $$;

-- ── 쓰기 ────────────────────────────────────
create or replace function public.notice_comment_add(p_notice bigint, p_text text, p_platform text default 'web') returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  n notices;
  err text;
  v_id bigint;
begin
  if me is null then return jsonb_build_object('error', 'login'); end if;
  if is_chat_banned(me) then return jsonb_build_object('error', 'banned'); end if;            -- ③
  select * into n from notices where id = p_notice;
  if not found or not notice_visible(n, p_platform) then return jsonb_build_object('error', 'not_found'); end if;
  if not n.comments_on or not notice_comments_enabled(p_platform) then return jsonb_build_object('error', 'closed'); end if;
  err := notice_text_check(p_text);                                                           -- ①
  if err is not null then return jsonb_build_object('error', err); end if;
  -- ② 개수 제한 (공식 계정은 빼고)
  if not is_official(me) then
    if (select count(*) from notice_comments where uid = me and created_at > now() - interval '1 hour') >= 5 then
      return jsonb_build_object('error', 'rate'); end if;
    if (select count(*) from notice_comments where uid = me and created_at > now() - interval '1 day') >= 20 then
      return jsonb_build_object('error', 'daily'); end if;
    if (select count(*) from notice_comments where uid = me and notice_id = p_notice and created_at > now() - interval '1 day') >= 5 then
      return jsonb_build_object('error', 'rate'); end if;
  end if;
  insert into notice_comments (notice_id, uid, text) values (p_notice, me, btrim(p_text)) returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

-- ⑥ 내 댓글 삭제 (지우면 신고 기록도 같이 지워짐 — 신고된 댓글은 운영자 확인 전까지 남겨 둠)
create or replace function public.notice_comment_delete(p_id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then return jsonb_build_object('error', 'login'); end if;
  if exists (select 1 from notice_comments where id = p_id and uid = me and status = 'auto_hidden') then
    return jsonb_build_object('error', 'under_review'); end if;
  delete from notice_comments where id = p_id and uid = me;
  if not found then return jsonb_build_object('error', 'not_found'); end if;
  return jsonb_build_object('ok', true);
end $$;

-- ⑤ 신고 — 3명이면 자동 숨김
create or replace function public.notice_comment_report(p_id bigint, p_reason text default '기타') returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  c notice_comments;
  v_n integer;
begin
  if me is null then return jsonb_build_object('error', 'login'); end if;
  select * into c from notice_comments where id = p_id;
  if not found or c.status <> 'ok' then return jsonb_build_object('error', 'not_found'); end if;
  if c.uid = me then return jsonb_build_object('error', 'mine'); end if;
  if is_official(c.uid) then return jsonb_build_object('error', 'not_found'); end if;
  if (select count(*) from notice_comment_reports where reporter = me and created_at > now() - interval '1 day') >= 20 then
    return jsonb_build_object('error', 'rate'); end if;
  insert into notice_comment_reports (comment_id, reporter, reason)
  values (p_id, me, left(coalesce(nullif(btrim(p_reason), ''), '기타'), 40))
  on conflict do nothing;
  if not found then return jsonb_build_object('error', 'already'); end if;
  select count(*) into v_n from notice_comment_reports where comment_id = p_id;
  if v_n >= 3 then
    update notice_comments set status = 'auto_hidden' where id = p_id and status = 'ok';
    return jsonb_build_object('ok', true, 'hidden', true);
  end if;
  return jsonb_build_object('ok', true, 'hidden', false);
end $$;

-- ── 운영자 (공식 계정만, admin 주소) ─────────────
-- 글 올리기·고치기: p = {id?, kind, title, body, img?, pinned?, platforms?, comments_on?, hidden?, published_at?}
create or replace function public.notice_post(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  v_id bigint := nullif(p ->> 'id', '')::bigint;
  v_pf text[];
begin
  if me is null or not is_official(me) then return jsonb_build_object('error', 'forbidden'); end if;
  v_pf := coalesce((select array_agg(x) from jsonb_array_elements_text(p -> 'platforms') x where x in ('web', 'ios', 'android', 'toss')), '{web,ios,android,toss}');
  if notice_text_check(left(coalesce(p ->> 'body', ''), 100)) = 'link' or coalesce(p ->> 'body', '') ~* '(https?://|www\.)' then
    return jsonb_build_object('error', 'link'); end if;                                         -- 토스: 외부 링크 금지
  if v_id is null then
    insert into notices (kind, title, body, img, pinned, platforms, comments_on, hidden, published_at, created_by)
    values (coalesce(p ->> 'kind', 'info'), p ->> 'title', coalesce(p ->> 'body', ''), nullif(p ->> 'img', ''),
            coalesce((p ->> 'pinned')::boolean, false), v_pf, coalesce((p ->> 'comments_on')::boolean, false),
            coalesce((p ->> 'hidden')::boolean, false), coalesce((p ->> 'published_at')::timestamptz, now()), me)
    returning id into v_id;
  else
    update notices set kind = coalesce(p ->> 'kind', kind), title = coalesce(p ->> 'title', title), body = coalesce(p ->> 'body', body),
           img = case when p ? 'img' then nullif(p ->> 'img', '') else img end,
           pinned = coalesce((p ->> 'pinned')::boolean, pinned), platforms = case when p ? 'platforms' then v_pf else platforms end,
           comments_on = coalesce((p ->> 'comments_on')::boolean, comments_on), hidden = coalesce((p ->> 'hidden')::boolean, hidden),
           published_at = coalesce((p ->> 'published_at')::timestamptz, published_at), updated_at = now()
     where id = v_id;
    if not found then return jsonb_build_object('error', 'not_found'); end if;
  end if;
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

-- 댓글 숨김 확정 · 되살리기 (action: 'hide' | 'restore') — 되살리면 신고 기록은 지움
create or replace function public.notice_comment_moderate(p_id bigint, action text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null or not is_official(me) then return jsonb_build_object('error', 'forbidden'); end if;
  if action not in ('hide', 'restore') then return jsonb_build_object('error', 'bad_action'); end if;
  update notice_comments set status = (case when action = 'hide' then 'op_hidden' else 'ok' end) where id = p_id;
  if not found then return jsonb_build_object('error', 'not_found'); end if;
  if action = 'restore' then delete from notice_comment_reports where comment_id = p_id; end if;
  return jsonb_build_object('ok', true);
end $$;

-- 확인할 댓글 (자동 숨김 + 신고 1건 이상, 많은 순)
create or replace function public.notice_reports_pending(lim integer default 50) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null or not is_official(me) then return jsonb_build_object('error', 'forbidden'); end if;
  return coalesce((select jsonb_agg(x) from (
    select c.id, c.notice_id, c.uid, p.nickname as nick, c.text, c.status, c.created_at,
           count(r.*)::int as reports, array_agg(r.reason) as reasons
      from notice_comments c join profiles p on p.id = c.uid join notice_comment_reports r on r.comment_id = c.id
     where c.status in ('ok', 'auto_hidden')
     group by c.id, p.nickname
     order by (c.status = 'auto_hidden') desc, count(r.*) desc, c.created_at desc
     limit least(greatest(coalesce(lim, 50), 1), 200)) x), '[]'::jsonb);
end $$;

-- ── 권한 ────────────────────────────────────
revoke execute on function public.notice_text_check(text) from public, anon, authenticated;
revoke execute on function public.notice_comments_enabled(text) from public, anon, authenticated;
grant execute on function public.notice_list(text, integer) to anon, authenticated;
grant execute on function public.notice_comments(bigint, text, integer) to anon, authenticated;
grant execute on function public.notice_comment_add(bigint, text, text) to authenticated;
grant execute on function public.notice_comment_delete(bigint) to authenticated;
grant execute on function public.notice_comment_report(bigint, text) to authenticated;
grant execute on function public.notice_post(jsonb) to authenticated;              -- 안에서 공식 계정만
grant execute on function public.notice_comment_moderate(bigint, text) to authenticated;
grant execute on function public.notice_reports_pending(integer) to authenticated;

-- 관리자팀 12/22: 기본으로 열리는 실행 권한 닫기 (쓰기·운영자 함수는 로그인한 사람만, 내부 함수는 직접 실행 X)
revoke execute on function public.notice_visible(public.notices, text) from public, anon, authenticated;
revoke execute on function public.notice_comment_add(bigint, text, text), public.notice_comment_delete(bigint), public.notice_comment_report(bigint, text),
  public.notice_post(jsonb), public.notice_comment_moderate(bigint, text), public.notice_reports_pending(integer) from public, anon;
