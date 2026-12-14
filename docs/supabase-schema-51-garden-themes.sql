-- 🌷 가든 테마 3단계 (기획 34 · 제작자 12/15 확정) — 초안: 개발 1팀 2026-12-15 · 적용은 관리자팀
--   🌸 garden_rose      무료 (새 사람 기본)
--   🌺 garden_tropical  💰3,000            혜택: 물 ×0.6 · 전용 씨앗 히비스커스
--   💗 garden_neon      💎49 또는 💰20,000  혜택: 위 전부 + 성장 ×0.9 · 매일 영양제 1개(모아 두기 최대 3) · 전용 씨앗 네온 로즈 · 반짝 10%
-- 규칙
--   · 혜택은 '지금 쓰는 테마'가 아니라 '가진 것 중 가장 좋은 것' (source in coin·ruby·cash·grant) — legacy_free 는 모습만
--   · 하루 판매 상한은 테마와 상관없음 (garden_sell 안 건드림)
--   · 체험(1분 사용해 보기)은 화면만 — 서버 혜택 ✕
--   · 방 테마 표(theme_owned)와 섞지 않으려고 가든 전용 표를 따로 둠 (방 테마 목록·home_set 에 가든 id 가 끼지 않게)
-- 선행: schema-04(catalog·eco_row·eco_log) · 08(garden) · 25(g_slots — garden_plant 다시 만듦) · 50(_ruby_spend)
-- ⚠️ 5)는 garden_plant·garden_water 를 지금 서버 정의에서 글자 바꾸기로 다시 만듦 (schema-25 와 같은 방식) — 바꿀 곳을 못 찾으면 전체 되돌림
-- ⚠️ 그림(로즈 14장)이 오기 전에 적용해도 괜찮음: 화면은 아직 네온 그대로, 테마 버튼은 그림이 오면 1팀이 켬

begin;

-- ── 1) 가격표 ──
insert into public.catalog (sku, kind, price) values
  ('gtheme:garden_tropical', 'theme', 3000),
  ('gtheme:garden_neon', 'premium', 20000)
on conflict (sku) do update set kind = excluded.kind, price = excluded.price;
insert into public.catalog_meta (key, value) values ('gtheme_ruby', '{"garden_neon": 49}'::jsonb)
on conflict (key) do update set value = excluded.value;

-- ── 2) 가진 가든 테마 ──
create table if not exists public.garden_theme_owned (
  user_id uuid not null references public.profiles on delete cascade,
  theme text not null check (theme in ('garden_tropical', 'garden_neon')),
  source text not null check (source in ('coin', 'ruby', 'cash', 'grant', 'legacy_free')),
  at timestamptz not null default now(),
  primary key (user_id, theme)
);
alter table public.garden_theme_owned enable row level security;
drop policy if exists "내 가든 테마 읽기" on public.garden_theme_owned;
create policy "내 가든 테마 읽기" on public.garden_theme_owned for select using (auth.uid() = user_id);
revoke insert, update, delete on public.garden_theme_owned from anon, authenticated;

-- 혜택 단계: 0 기본 · 1 트로피컬 · 2 네온 (legacy_free 는 0)
create or replace function public.g_tier(u uuid) returns integer
language sql stable security definer set search_path = public as $$
  select coalesce(max(case o.theme when 'garden_neon' then 2 when 'garden_tropical' then 1 end), 0)
  from garden_theme_owned o where o.user_id = u and o.source <> 'legacy_free' $$;
create or replace function public.g_water(u uuid) returns float language sql stable security definer set search_path = public as $$
  select case when g_tier(u) >= 1 then 0.6 else (g_cfg()->>'water')::float end $$;
create or replace function public.g_grow(u uuid) returns float language sql stable security definer set search_path = public as $$
  select case when g_tier(u) >= 2 then 0.9 else 1.0 end $$;
create or replace function public.g_shiny(u uuid) returns float language sql stable security definer set search_path = public as $$
  select case when g_tier(u) >= 2 then 0.10 else (g_cfg()->>'shinyRate')::float end $$;

-- ── 3) 전용 씨앗 2종 (돈은 같은 급 작물과 같음 · tier = 이 단계 이상 가진 사람만 심기) ──
update catalog_meta set value = jsonb_set(jsonb_set(value,
  '{crops,hibiscus}', '{"min":120,"seed":10,"sell":20,"unlock":0,"tier":1}'::jsonb),
  '{crops,neon_rose}', '{"min":180,"seed":15,"sell":31,"unlock":0,"tier":2}'::jsonb)
where key = 'garden';
-- (화면 garden.js 는 자기 작물 목록만 그려서, 1팀 화면 업데이트 전엔 새 씨앗이 안 보임 — 문제 없음)

-- ── 4) 상태 · 바꾸기 · 사기 · 매일 영양제 ──
-- 가든 테마 상태: { theme(지금 쓰는 것), owned: {id: source}, tier, daily: 오늘 영양제 받았나 }
create or replace function public.garden_theme_state() returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; own jsonb;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  r := eco_row();
  select coalesce(jsonb_object_agg(o.theme, o.source), '{}'::jsonb) into own from garden_theme_owned o where o.user_id = auth.uid();
  return jsonb_build_object('theme', coalesce(r.garden->>'theme', case when own ? 'garden_neon' then 'garden_neon' else 'garden_rose' end),
    'owned', own, 'tier', g_tier(auth.uid()), 'daily', coalesce(r.garden->>'gday', '') = g_kst(),
    'ruby_price', (select value from catalog_meta where key = 'gtheme_ruby'));
end $$;

-- 쓰는 테마 바꾸기 (가진 것·무료만 — 체험은 서버에 안 저장)
create or replace function public.garden_set_theme(id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if id not in ('garden_rose', 'garden_tropical', 'garden_neon') then return jsonb_build_object('error', 'unknown'); end if;
  if id <> 'garden_rose' and not exists (select 1 from garden_theme_owned o where o.user_id = auth.uid() and o.theme = id) then
    return jsonb_build_object('error', 'not_owned'); end if;
  r := eco_row();
  update player_economy set garden = coalesce(garden, '{}'::jsonb) || jsonb_build_object('theme', id), updated_at = now() where user_id = auth.uid();
  return jsonb_build_object('ok', true, 'theme', id);
end $$;

-- 사기: pay = 'coin' | 'ruby' (루비는 네온만) — 산 테마로 바로 바꿔 줌
--   legacy_free 로 가진 네온도 사면 혜택이 생김 (source 를 coin/ruby 로 올림)
create or replace function public.garden_buy_theme(id text, pay text default 'coin') returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; v_price integer; v_ruby integer; v_src text; v_res jsonb;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if id not in ('garden_tropical', 'garden_neon') then return jsonb_build_object('error', 'not_for_sale'); end if;
  r := eco_row(); -- 행 잠금 (두 번 눌러도 한 번만)
  select o.source into v_src from garden_theme_owned o where o.user_id = auth.uid() and o.theme = id;
  if v_src is not null and v_src <> 'legacy_free' then return jsonb_build_object('error', 'owned'); end if;
  if pay = 'ruby' then
    select (value->>id)::int into v_ruby from catalog_meta where key = 'gtheme_ruby';
    if v_ruby is null or v_ruby <= 0 then return jsonb_build_object('error', 'not_for_sale'); end if;
    v_res := _ruby_spend(auth.uid(), v_ruby, 'theme:' || id);
    if v_res ? 'error' then return v_res; end if;
    v_src := 'ruby';
    insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'gtheme:' || id || ':ruby', 1, 0);
  elsif pay = 'coin' then
    select c.price into v_price from catalog c where c.sku = 'gtheme:' || id;
    if v_price is null or v_price <= 0 then return jsonb_build_object('error', 'not_for_sale'); end if;
    if r.coins < v_price then return jsonb_build_object('error', 'no_money', 'coins', r.coins, 'price', v_price); end if;
    update player_economy set coins = coins - v_price, updated_at = now() where user_id = auth.uid();
    insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'gtheme:' || id, 1, -v_price);
    v_src := 'coin';
  else
    return jsonb_build_object('error', 'bad_pay');
  end if;
  insert into garden_theme_owned (user_id, theme, source) values (auth.uid(), id, v_src)
    on conflict (user_id, theme) do update set source = excluded.source, at = now();
  update player_economy set garden = coalesce(garden, '{}'::jsonb) || jsonb_build_object('theme', id), updated_at = now() where user_id = auth.uid();
  return jsonb_build_object('ok', true, 'theme', id, 'coins', (select coins from player_economy where user_id = auth.uid()),
    'ruby', v_res->'ruby', 'tier', g_tier(auth.uid()));
end $$;

-- 네온(산 사람) 매일 영양제 1개: 하루 1번 받기, 무료로 받은 것만 최대 3개까지 모아 둠
--   (garden.gfree = 무료로 받아서 아직 안 쓴 개수 추정 — 단순하게 boosts 가 3 이상이면 안 줌)
create or replace function public.garden_daily_boost() returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; g jsonb;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if g_tier(auth.uid()) < 2 then return jsonb_build_object('error', 'no_theme'); end if;
  r := eco_row(); g := coalesce(r.garden, '{}'::jsonb);
  if g->>'gday' = g_kst() then return jsonb_build_object('error', 'already'); end if;
  if g_int(g, 'boosts') >= 3 then return jsonb_build_object('error', 'full', 'boosts', g_int(g, 'boosts')); end if;
  g := g || jsonb_build_object('gday', g_kst(), 'boosts', g_int(g, 'boosts') + 1);
  update player_economy set garden = g, updated_at = now() where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'gboost:daily', 1, 0);
  return jsonb_build_object('ok', true, 'boosts', g_int(g, 'boosts'));
end $$;

-- ── 5) 혜택을 심기·물 주기에 넣기 (지금 서버 정의에서 글자 바꾸기) ──
do $$
declare fn text; def text; n integer;
begin
  -- 심기: 전용 씨앗 막기 · 성장 ×0.9 · 반짝 확률
  select pg_get_functiondef(p.oid) into def from pg_proc p join pg_namespace s on s.oid = p.pronamespace
    where s.nspname = 'public' and p.proname = 'garden_plant';
  if def is null then raise exception 'no garden_plant'; end if;
  n := length(def);
  def := replace(def, $q$if cr is null then return jsonb_build_object('error', 'unknown_crop'); end if;$q$,
    $q$if cr is null then return jsonb_build_object('error', 'unknown_crop'); end if;
  if (cr->>'tier') is not null and g_tier(auth.uid()) < (cr->>'tier')::int then return jsonb_build_object('error', 'theme_crop', 'need', (cr->>'tier')::int); end if;$q$);
  def := replace(def, $q$now() + make_interval(mins => (cr->>'min')::int)$q$, $q$now() + make_interval(mins => (cr->>'min')::int) * g_grow(auth.uid())$q$);
  def := replace(def, $q$random() < (c->>'shinyRate')::float$q$, $q$random() < g_shiny(auth.uid())$q$);
  if def not like '%theme_crop%' or def not like '%g_grow(auth.uid())%' or def not like '%g_shiny(auth.uid())%' then
    raise exception 'garden_plant pattern not replaced'; end if;
  execute def;

  -- 물 주기: 남은 시간 × 0.6 (트로피컬 이상)
  select pg_get_functiondef(p.oid) into def from pg_proc p join pg_namespace s on s.oid = p.pronamespace
    where s.nspname = 'public' and p.proname = 'garden_water';
  if def is null then raise exception 'no garden_water'; end if;
  def := replace(def, $q$(p.ready_at - now()) * (c->>'water')::float$q$, $q$(p.ready_at - now()) * g_water(auth.uid())$q$);
  if def not like '%g_water(auth.uid())%' then raise exception 'garden_water pattern not replaced'; end if;
  execute def;
end $$;

-- ── 6) 지금 사용자: 가든을 한 번이라도 연 사람 → 네온 '모습만' 무료 (혜택 없음) ──
--   (로즈 그림이 들어와 기본이 바뀌는 날 적용해도 되고, 지금 적용해도 됨 — 화면은 그날 1팀이 바꿈)
insert into public.garden_theme_owned (user_id, theme, source)
select e.user_id, 'garden_neon', 'legacy_free' from player_economy e
where e.garden is not null and e.garden <> '{}'::jsonb
on conflict (user_id, theme) do nothing;

-- ── 권한 ──
revoke execute on function public.g_tier(uuid) from public, anon;
revoke execute on function public.g_water(uuid) from public, anon;
revoke execute on function public.g_grow(uuid) from public, anon;
revoke execute on function public.g_shiny(uuid) from public, anon;
do $$ declare f text; begin
  foreach f in array array['garden_theme_state()', 'garden_set_theme(text)', 'garden_buy_theme(text, text)', 'garden_daily_boost()'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

commit;
notify pgrst, 'reload schema';

-- 확인 (테스트 계정):
--   select garden_theme_state();                         -- theme·owned·tier
--   select count(*) from garden_theme_owned where source = 'legacy_free';   -- 가든 연 사람 수
--   select pg_get_functiondef('public.garden_plant(integer,text)'::regprocedure) like '%g_grow%';   -- true
--   코인 구매: select garden_buy_theme('garden_tropical', 'coin');  → coins −3,000, tier 1
--   루비 구매: select garden_buy_theme('garden_neon', 'ruby');      → ruby −49 (무료 먼저), tier 2
-- 되돌리기: garden_plant·garden_water 는 schema-25 적용 직후 정의로 다시 만들면 됨 (g_tier 등 함수·표는 남아도 무해)
