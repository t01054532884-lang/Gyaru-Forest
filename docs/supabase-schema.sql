-- 갸루의 숲 2-1 단계: Supabase 테이블 (Supabase 계정 만든 뒤 SQL Editor에 붙여 넣어 실행)

-- 닉네임 비교용 정규화: 공백·특수문자 제거 + 소문자
create or replace function public.normalize_nick(n text) returns text
language sql immutable set search_path = public as $$
  select lower(regexp_replace(normalize(n, NFC), '[^가-힣ㄱ-ㅎㅏ-ㅣa-zA-Z0-9]', '', 'g'))
$$;

-- 유저 프로필 (닉네임 중복 금지)
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  nickname text not null check (nickname ~ '^[가-힣a-zA-Z0-9]{2,8}$'), -- 한글·영문·숫자 2~8자 (띄어쓰기·특수문자 금지)
  nickname_key text generated always as (public.normalize_nick(nickname)) stored,
  nickname_changed_at timestamptz not null default now(),
  is_adult_confirmed boolean not null default false, -- 만 14세 이상 확인
  created_at timestamptz not null default now()
);
create unique index profiles_nickname_key_uq on public.profiles (nickname_key);

-- 쓸 수 없는 이름
create table public.reserved_nicknames (nickname_key text primary key);
insert into public.reserved_nicknames values ('운영자'), ('관리자'), ('gm'), ('admin'), ('루루'), ('미나'), ('세라'), ('순자'), ('순자할머니'), ('레나'), ('하루'), ('유리'), ('유리원장'), ('운영팀'), ('관리자팀'), ('갸루의숲'), ('코코'), ('소라');

create or replace function public.check_nickname() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.reserved_nicknames r where r.nickname_key = new.nickname_key) then
    raise exception '사용할 수 없는 닉네임이에요';
  end if;
  if tg_op = 'UPDATE' and new.nickname <> old.nickname then
    if old.nickname_changed_at > now() - interval '7 days' then
      raise exception '닉네임은 7일에 한 번만 바꿀 수 있어요';
    end if;
    new.nickname_changed_at := now();
  end if;
  return new;
end $$;
create trigger profiles_nick before insert or update on public.profiles
  for each row execute function public.check_nickname();

-- 닉네임 사용 가능 여부 (가입 화면 실시간 체크용)
create or replace function public.nickname_available(n text) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.profiles where nickname_key = public.normalize_nick(n))
     and not exists (select 1 from public.reserved_nicknames where nickname_key = public.normalize_nick(n))
$$;

-- 내 섬 저장 (지금 브라우저 저장과 같은 JSON)
create table public.saves (
  user_id uuid primary key references public.profiles on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- 신고 / 차단
create table public.reports (
  id bigint generated always as identity primary key,
  reporter uuid not null references public.profiles,
  target uuid not null references public.profiles,
  reason text not null,
  chat_context jsonb, -- 신고 직전 대화 20줄
  status text not null default 'open' check (status in ('open', 'actioned', 'dismissed')),
  created_at timestamptz not null default now()
);
create table public.blocks (
  blocker uuid references public.profiles on delete cascade,
  blocked uuid references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked)
);

-- 행 단위 보안: 내 것만 읽고 쓰기
alter table public.profiles enable row level security;
alter table public.saves enable row level security;
alter table public.reports enable row level security;
alter table public.blocks enable row level security;

create policy "프로필 공개 읽기" on public.profiles for select using (true);
create policy "내 프로필 만들기" on public.profiles for insert with check (auth.uid() = id);
create policy "내 프로필 수정" on public.profiles for update using (auth.uid() = id);
create policy "내 저장 읽기" on public.saves for select using (auth.uid() = user_id);
create policy "내 저장 쓰기" on public.saves for insert with check (auth.uid() = user_id);
create policy "내 저장 수정" on public.saves for update using (auth.uid() = user_id);
create policy "신고하기" on public.reports for insert with check (auth.uid() = reporter);
create policy "내 차단 목록" on public.blocks for all using (auth.uid() = blocker) with check (auth.uid() = blocker);
