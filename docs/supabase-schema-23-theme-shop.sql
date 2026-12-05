-- 🎨 방 테마 상점 (기획 21번 3장 · 7번 표 2번 · 12/6 제작자 결정 안 1) — 개발 2팀 작성, 적용은 관리자팀
-- 기본 3종(리본 핑크·블랙 갸루·Y2K 반짝이) 무료 = 모두 보유 · 일반 테마 4종 코인 2,000 (eco_buy_theme) · 고급 테마 = 현금(앱 단계) — 지금은 찜만
-- 시즌 주제상·출석판으로 받는 테마도 같은 보유 표에 (source 'season'·'attendance') · 운영자(is_official) 계정은 전부 보유
-- 홈피 테마 저장(home_set)은 '보유한 것만' 허용
-- 순서: 이 파일 → (가격표를 다시 만들 땐) node server/gen-catalog.mjs > docs/supabase-catalog.sql — 생성기에도 theme:<id> 가 들어 있어 truncate 해도 다시 생김
-- 선행: schema-04(catalog·eco_row·eco_log) · 14(wishes) · 18(homes·home_set) · 21(is_official)

-- ── 가격표 종류에 테마 추가: 'theme' = 코인으로 사는 테마, 'premium' = 고급(현금) 테마 — eco_buy(kind 'buy')로는 못 삼 ──
alter table public.catalog drop constraint if exists catalog_kind_check;
alter table public.catalog add constraint catalog_kind_check check (kind in ('buy', 'sell', 'body', 'makeup', 'theme', 'premium'));
insert into public.catalog (sku, kind, price) values
  ('theme:summer_tan', 'theme', 2000),
  ('theme:cherry_retro', 'theme', 2000),
  ('theme:pastel_dream', 'theme', 2000),
  ('theme:starry_night', 'theme', 2000),
  ('theme:neon_club', 'premium', 0),
  ('theme:cherry_blossom', 'premium', 0),
  ('theme:xmas_gyaru', 'premium', 0)
on conflict (sku) do update set kind = excluded.kind, price = excluded.price;

-- ── 테마 보유 표 (시즌 한정 테마 표가 따로 없어서 새로 만듦 — 시즌·출석 보상도 여기에 source 로) ──
create table if not exists public.theme_owned (
  user_id uuid not null references public.profiles on delete cascade,
  theme text not null check (theme ~ '^[a-z0-9_]{1,40}$'),
  source text not null default 'coin' check (source in ('coin', 'season', 'attendance', 'cash', 'grant')),
  at timestamptz not null default now(),
  primary key (user_id, theme)
);
alter table public.theme_owned enable row level security;
drop policy if exists "내 테마 보기" on public.theme_owned;
create policy "내 테마 보기" on public.theme_owned for select using (auth.uid() = user_id);
revoke insert, update, delete, truncate, trigger, references on public.theme_owned from anon, authenticated;

create or replace function public.theme_free(t text) returns boolean
language sql immutable as $$ select t in ('ribbon_pink', 'black_gyaru', 'y2k_glitter') $$;

-- 아는 테마인지 (무료 3 + 가격표 theme:/premium + 시즌 한정은 보유 표에 있을 때만 의미 있음)
create or replace function public.theme_known(t text) returns boolean
language sql stable security definer set search_path = public as $$
  select theme_free(t) or exists (select 1 from catalog c where c.sku = 'theme:' || t and c.kind in ('theme', 'premium'))
    or exists (select 1 from theme_owned o where o.theme = t) $$;

-- u 가 테마 t 를 쓸 수 있나: 무료 3 · 운영자 · 보유 표
create or replace function public.theme_has(u uuid, t text) returns boolean
language sql stable security definer set search_path = public as $$
  select theme_free(t) or coalesce(is_official(u), false)
    or exists (select 1 from theme_owned o where o.user_id = u and o.theme = t) $$;

-- 내 테마: { owned: [id...], sources: {id: 'coin'|'season'|...}, coins } — 무료 3은 항상 포함, 운영자는 가격표의 테마 전부
create or replace function public.my_themes() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare ids jsonb; src jsonb;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  select coalesce(jsonb_object_agg(o.theme, o.source), '{}'::jsonb) into src from theme_owned o where o.user_id = auth.uid();
  select coalesce(jsonb_agg(distinct x), '[]'::jsonb) into ids from (
    select unnest(array['ribbon_pink', 'black_gyaru', 'y2k_glitter']) x
    union select o.theme from theme_owned o where o.user_id = auth.uid()
    union select substr(c.sku, 7) from catalog c where c.sku like 'theme:%' and coalesce(is_official(auth.uid()), false)
  ) s;
  return jsonb_build_object('owned', ids, 'sources', src,
    'coins', coalesce((select e.coins from player_economy e where e.user_id = auth.uid()), 0));
end $$;

-- 코인 테마 사기: 2,000 (가격은 가격표), 이미 있으면 'owned', 무료·고급·모르는 테마는 'not_for_sale'
create or replace function public.eco_buy_theme(id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; price integer;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if id is null or id !~ '^[a-z0-9_]{1,40}$' then return jsonb_build_object('error', 'not_for_sale'); end if;
  if theme_has(auth.uid(), id) then return jsonb_build_object('error', 'owned'); end if;
  select c.price into price from catalog c where c.sku = 'theme:' || id and c.kind = 'theme';
  if price is null then return jsonb_build_object('error', 'not_for_sale'); end if;
  r := eco_row(); -- 행 잠금 (동시에 두 번 눌러도 한 번만)
  if theme_has(auth.uid(), id) then return jsonb_build_object('error', 'owned'); end if; -- 잠금 기다리는 사이 먼저 산 경우
  if r.coins < price then return jsonb_build_object('error', 'no_money', 'coins', r.coins, 'price', price); end if;
  update player_economy set coins = coins - price, updated_at = now() where user_id = auth.uid();
  insert into theme_owned (user_id, theme, source) values (auth.uid(), id, 'coin');
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'theme:' || id, 1, -price);
  return jsonb_build_object('ok', true, 'theme', id, 'coins', r.coins - price);
end $$;

-- 시즌 주제상·출석판 보상용 (서버 관리자·다른 security definer 함수만 부름 — 화면에서 못 부름)
create or replace function public.theme_grant(u uuid, t text, src text) returns void
language sql security definer set search_path = public as $$
  insert into theme_owned (user_id, theme, source) values (u, t, src) on conflict (user_id, theme) do nothing $$;

-- ── 홈피 테마 저장: 보유한 것만 (schema-18 home_set 을 그대로 옮기고 theme 줄만 바꿈) ──
create or replace function public.home_set(info jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t text;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  insert into homes (owner) values (auth.uid()) on conflict do nothing;
  if info ? 'intro' then
    t := left(trim(coalesce(info->>'intro', '')), 30);
    if text_private(t) then return jsonb_build_object('error', 'private'); end if;
    update homes set intro = t where owner = auth.uid();
  end if;
  if info ? 'theme' then
    t := coalesce(info->>'theme', '');
    if not theme_known(t) or not theme_has(auth.uid(), t) then return jsonb_build_object('error', 'locked'); end if;
    update homes set theme = t where owner = auth.uid();
  end if;
  if info ? 'bgm' then
    if coalesce(info->>'bgm', '') !~ '^bgm_(0[1-9]|1[0-2])$' then return jsonb_build_object('error', 'bad'); end if;
    update homes set bgm = info->>'bgm' where owner = auth.uid();
  end if;
  if info ? 'visibility' then
    if info->>'visibility' not in ('public', 'friends', 'private') then return jsonb_build_object('error', 'bad'); end if;
    update homes set visibility = info->>'visibility' where owner = auth.uid();
  end if;
  if info ? 'banner_path' then
    t := info->>'banner_path';
    if t is not null and not exists (select 1 from banner_photos b where b.uid = auth.uid() and t in (auth.uid() || '/' || b.key || '.jpg', auth.uid() || '/' || b.key || '.webp')) then
      return jsonb_build_object('error', 'bad'); end if;
    -- 예전 대문은 기록에서 지움 (저장소 파일은 운영 정리 작업이 지움)
    delete from banner_photos b where b.uid = auth.uid() and (t is null or t not like '%' || b.key || '%');
    update homes set banner_path = t where owner = auth.uid();
  end if;
  update homes set updated_at = now() where owner = auth.uid();
  return jsonb_build_object('ok', true);
end $$;

-- ── 찜: theme: 도 받기 (schema-14 wish_toggle 그대로 + 정규식에 theme 추가) ──
create or replace function public.wish_toggle(sku text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare on_now boolean;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if sku is null or sku !~ '^(room|cloth|hairstyle|makeup|theme):[A-Za-z0-9_:]{1,60}$' then return jsonb_build_object('error', 'bad_sku'); end if;
  if not exists (select 1 from catalog c where c.sku = wish_toggle.sku) then return jsonb_build_object('error', 'unknown_item'); end if;
  if exists (select 1 from wishes w where w.user_id = auth.uid() and w.sku = wish_toggle.sku) then
    delete from wishes w where w.user_id = auth.uid() and w.sku = wish_toggle.sku; on_now := false;
  else
    if (select count(*) from wishes w where w.user_id = auth.uid()) >= 200 then return jsonb_build_object('error', 'too_many'); end if;
    insert into wishes (user_id, sku) values (auth.uid(), wish_toggle.sku); on_now := true;
  end if;
  return jsonb_build_object('ok', true, 'sku', sku, 'on', on_now);
end $$;

-- ── 권한 ──
revoke execute on function public.theme_grant(uuid, text, text) from public, anon, authenticated;
revoke execute on function public.theme_has(uuid, text) from public, anon;
revoke execute on function public.theme_known(text) from public, anon;
do $$ declare f text; begin
  foreach f in array array['my_themes()', 'eco_buy_theme(text)', 'home_set(jsonb)', 'wish_toggle(text)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
notify pgrst, 'reload schema';

-- ── 확인 (관리자팀, 테스트 계정 A·운영자) ──
-- A: select my_themes();                       → owned 3개(무료), coins
-- A: select home_set('{"theme":"summer_tan"}');  → {"error":"locked"}
-- A: select eco_buy_theme('summer_tan');        → 코인 2,000 미만이면 no_money, 넘으면 ok + coins 줄어듦
-- A: select eco_buy_theme('summer_tan');        → {"error":"owned"}
-- A: select home_set('{"theme":"summer_tan"}');  → ok (새로고침 뒤에도 home_get().theme = summer_tan)
-- A: select eco_buy_theme('neon_club');         → {"error":"not_for_sale"} (고급 = 현금)
-- A: select eco_buy('theme:summer_tan');        → {"error":"unknown_item"} (kind 'buy' 아님 — 코인만 깎이는 일 없음)
-- A: select wish_toggle('theme:neon_club');     → ok on:true
-- 운영자: select my_themes();                   → 가격표 테마 전부 + 무료 3
