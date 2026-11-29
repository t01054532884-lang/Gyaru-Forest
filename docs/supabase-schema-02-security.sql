-- 갸루의 숲 2-1 보안 보강 (supabase-schema.sql 다음에 실행)
-- 1) 닉네임 7일 규칙 우회 막기 2) 유료 꾸미기·돈은 서버만 쓰는 표로 3) security definer 함수 search_path 고정

-- 1) 닉네임 트리거: 사용자가 보낸 nickname_changed_at·created_at·성인 확인 값은 무시하고 서버가 정한다.
--    (BEFORE 트리거에서는 generated 컬럼 nickname_key가 아직 계산 전이라 직접 정규화해서 비교)
create or replace function public.check_nickname() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.reserved_nicknames r where r.nickname_key = public.normalize_nick(new.nickname)) then
    raise exception '사용할 수 없는 닉네임이에요';
  end if;
  if tg_op = 'INSERT' then
    new.nickname_changed_at := now();
    new.created_at := now();
  else
    new.id := old.id;
    new.created_at := old.created_at;
    new.is_adult_confirmed := old.is_adult_confirmed;
    if new.nickname is distinct from old.nickname then
      if old.nickname_changed_at > now() - interval '7 days' then
        raise exception '닉네임은 7일에 한 번만 바꿀 수 있어요';
      end if;
      new.nickname_changed_at := now();
    else
      new.nickname_changed_at := old.nickname_changed_at;
    end if;
  end if;
  return new;
end $$;

-- 컬럼 권한: 로그인 사용자는 닉네임만 바꿀 수 있고, 만들 때도 정해진 칸만
revoke insert, update, delete on public.profiles from anon, authenticated;
grant insert (id, nickname, is_adult_confirmed) on public.profiles to authenticated;
grant update (nickname) on public.profiles to authenticated;

-- 2) 돈·유료 몸 꾸미기·메이크업·아이템: 본인은 읽기만, 쓰기는 서버 함수(구매·판매·시술)로만
create table public.player_economy (
  user_id uuid primary key references public.profiles on delete cascade,
  coins integer not null default 100 check (coins >= 0),
  body jsonb not null default '{}'::jsonb,   -- 얼굴형·피부·머리 (뷰티 거리 유료 변경)
  makeup jsonb not null default '{}'::jsonb, -- 메이크업 (세라 샵 유료)
  items jsonb not null default '[]'::jsonb,  -- 옷·액세서리·광물·원석
  updated_at timestamptz not null default now()
);
alter table public.player_economy enable row level security;
create policy "내 경제 읽기" on public.player_economy for select using (auth.uid() = user_id);
revoke insert, update, delete on public.player_economy from anon, authenticated;

-- 프로필이 생기면 경제 칸을 서버가 만들어 줌
create or replace function public.init_economy() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.player_economy (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger profiles_economy after insert on public.profiles
  for each row execute function public.init_economy();

-- saves 는 돈·유료 항목이 없는 진행 데이터(밭·위치·퀘스트·튜토리얼)만. 비로그인은 접근 금지
revoke all on public.saves from anon;
revoke all on public.reports from anon;
revoke all on public.blocks from anon;
revoke all on public.player_economy from anon;
revoke all on public.reserved_nicknames from anon, authenticated;

-- 트리거 전용 함수는 직접 호출 못 하게
revoke execute on function public.check_nickname() from public, anon, authenticated;
revoke execute on function public.init_economy() from public, anon, authenticated;

-- RLS는 TRUNCATE를 막지 못하므로 표 전체 삭제·트리거·참조 권한 회수
revoke truncate, trigger, references on public.profiles, public.saves, public.reports, public.blocks, public.player_economy, public.reserved_nicknames from anon, authenticated;
