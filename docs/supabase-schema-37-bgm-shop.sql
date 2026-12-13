-- 🎵 홈피 곡 상점 (제작자 확정 12/13) — 개발 1팀 초안, ⚠️ 적용 안 함 (제작자 OK 뒤 관리자팀 적용)
-- 기본 곡 bgm_03 = 모두 가짐 · 코인 곡 bgm_04~06 = 2,000 (가격 초안, 코인 테마와 같은 선) · 루비 곡 = 'bgm_ruby' (자리만, 곡 오면)
-- (12/13 제작자 OK · 관리자팀 적용 완료 — 끝에 bgm_has revoke 한 줄 더함)
-- 홈피 곡 저장(home_set 'bgm')은 '가진 곡만' — home_set 은 그대로 두고 homes 표에 트리거로 막음 (schema-23 home_set 을 다시 안 씀)
-- 순서: 이 파일 → node server/gen-catalog.mjs > docs/supabase-catalog.sql (bgm:<id> 줄이 들어 있어 가격표를 다시 만들어도 생김)
--   ⚠️ 이 파일보다 catalog.sql 을 먼저 돌리면 catalog_kind_check 에 'bgm' 이 없어 실패함
-- 선행: schema-04(catalog·eco_row·eco_log) · 18(homes) · 21(is_official) · 23/23b(catalog_kind_check)

-- ── 가격표 종류에 곡 추가: 'bgm' = 코인으로 사는 곡, 'bgm_ruby' = 루비 곡 (eco_buy 로는 못 삼) ──
alter table public.catalog drop constraint if exists catalog_kind_check;
alter table public.catalog add constraint catalog_kind_check check (kind in ('buy', 'sell', 'body', 'makeup', 'theme', 'premium', 'season', 'bgm', 'bgm_ruby'));
insert into public.catalog (sku, kind, price) values
  ('bgm:bgm_04', 'bgm', 2000), -- 반짝 아이돌 (후보 c11)
  ('bgm:bgm_05', 'bgm', 2000), -- 시부야 갸루 (c12)
  ('bgm:bgm_06', 'bgm', 2000)  -- 핑크방 로파이 (c13)
on conflict (sku) do update set kind = excluded.kind, price = excluded.price;

-- ── 곡 보유 표 ──
create table if not exists public.bgm_owned (
  user_id uuid not null references public.profiles on delete cascade,
  bgm text not null check (bgm ~ '^bgm_(0[1-9]|1[0-2])$'),
  source text not null default 'coin' check (source in ('coin', 'ruby', 'season', 'grant')),
  at timestamptz not null default now(),
  primary key (user_id, bgm)
);
alter table public.bgm_owned enable row level security;
drop policy if exists "내 곡 보기" on public.bgm_owned;
create policy "내 곡 보기" on public.bgm_owned for select using (auth.uid() = user_id);
revoke insert, update, delete, truncate, trigger, references on public.bgm_owned from anon, authenticated;

create or replace function public.bgm_free(b text) returns boolean
language sql immutable as $$ select b = 'bgm_03' $$;

-- u 가 곡 b 를 쓸 수 있나: 기본 곡 · 운영자 · 보유 표 · 가격표에 없는 예전 번호(bgm_01 등 — 화면에선 기본 곡으로 틂)
create or replace function public.bgm_has(u uuid, b text) returns boolean
language sql stable security definer set search_path = public as $$
  select bgm_free(b) or coalesce(is_official(u), false)
    or not exists (select 1 from catalog c where c.sku = 'bgm:' || b)
    or exists (select 1 from bgm_owned o where o.user_id = u and o.bgm = b) $$;

-- 내 곡: { owned: [id...], coins } — 기본 곡 항상 포함, 운영자는 가격표의 곡 전부
create or replace function public.my_bgms() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare ids jsonb;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  select coalesce(jsonb_agg(distinct x), '[]'::jsonb) into ids from (
    select 'bgm_03' x
    union select o.bgm from bgm_owned o where o.user_id = auth.uid()
    union select substr(c.sku, 5) from catalog c where c.sku like 'bgm:%' and coalesce(is_official(auth.uid()), false)
  ) s;
  return jsonb_build_object('owned', ids,
    'coins', coalesce((select e.coins from player_economy e where e.user_id = auth.uid()), 0));
end $$;

-- 코인 곡 사기 (가격은 가격표), 이미 있으면 'owned', 기본·루비·모르는 곡은 'not_for_sale'
create or replace function public.eco_buy_bgm(id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; price integer;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if id is null or id !~ '^bgm_(0[1-9]|1[0-2])$' then return jsonb_build_object('error', 'not_for_sale'); end if;
  select c.price into price from catalog c where c.sku = 'bgm:' || id and c.kind = 'bgm';
  if price is null then return jsonb_build_object('error', 'not_for_sale'); end if;
  r := eco_row(); -- 행 잠금 (동시에 두 번 눌러도 한 번만)
  if exists (select 1 from bgm_owned o where o.user_id = auth.uid() and o.bgm = id) then return jsonb_build_object('error', 'owned'); end if;
  if r.coins < price then return jsonb_build_object('error', 'no_money', 'coins', r.coins, 'price', price); end if;
  update player_economy set coins = coins - price, updated_at = now() where user_id = auth.uid();
  insert into bgm_owned (user_id, bgm, source) values (auth.uid(), id, 'coin');
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'bgm:' || id, 1, -price);
  return jsonb_build_object('ok', true, 'bgm', id, 'coins', r.coins - price);
end $$;

-- 루비·시즌 보상용 (서버 관리자·다른 security definer 함수만 부름)
create or replace function public.bgm_grant(u uuid, b text, src text) returns void
language sql security definer set search_path = public as $$
  insert into bgm_owned (user_id, bgm, source) values (u, b, src) on conflict (user_id, bgm) do nothing $$;
revoke execute on function public.bgm_grant(uuid, text, text) from public, anon, authenticated;
-- 다른 사람이 어떤 곡을 가졌는지 엿보지 못하게 (트리거는 security definer 라 그대로 동작) — 12/13 관리자팀 적용 때 더함
revoke execute on function public.bgm_has(uuid, text) from public, anon, authenticated;

-- ── 홈피 곡 저장: 가진 곡만 (home_set 이 update 할 때 이 트리거가 막음 → home_set 은 'bad' 대신 오류. 화면은 가진 곡만 보여 줘서 보통 안 생김) ──
create or replace function public.homes_bgm_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.bgm is distinct from old.bgm and new.bgm is not null and not bgm_has(new.owner, new.bgm) then
    raise exception 'bgm_locked';
  end if;
  return new;
end $$;
drop trigger if exists homes_bgm_check on public.homes;
create trigger homes_bgm_check before update of bgm on public.homes for each row execute function public.homes_bgm_check();

-- 처음 insert 는 검사 안 해도 됨: home_set 은 insert into homes (owner) 만 하고(bgm = 기본값 bgm_03, 무료) 곡은 그 뒤 update 로 바꿈 — update 에 이 트리거가 걸림
