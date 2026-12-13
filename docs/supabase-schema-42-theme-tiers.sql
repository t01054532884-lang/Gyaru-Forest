-- 🎨 테마 등급 바꾸기 + 고급 테마 보너스 소품 (기획 30번 · 13번 3-2, 개발 1팀 2026-12-14)
-- ⚠️ 이 파일의 eco_buy_theme 는 변수 items 이름 겹침 오류(42702)가 있음 → schema-43 이 고친 판으로 덮어씀 (42 다음에 43 꼭 적용)
-- ⚠️ 적용은 제작자 확인 후 관리자팀이 (이 파일은 만들기만 함)
-- 순서: ① 이 파일 → ② docs/supabase-catalog.sql (node server/gen-catalog.mjs 로 새로 만든 것)
--        (catalog.sql 을 먼저 돌리면 catalog_kind_check 에 'bonus' 가 없어 실패함)
-- 선행: schema-04(catalog·eco_row·eco_log) · 07(room_items) · 13(save_room) · 18(homes) · 23(theme_owned·eco_buy_theme) · 38(catalog_kind_check)
--
-- 바뀌는 것
--   · 무료 테마 = 리본 핑크 · Y2K 반짝이 · 크리스마스 갸루 (블랙 갸루는 무료 → 고급)
--   · 고급(premium) = 블랙 갸루 · 화이트 크리스마스 · 네온 갸루 — 💰 20,000 (가격은 catalog.sql)
--     사면 같은 거래 안에 보너스 소품 5개(catalog_meta 'theme_bonus')를 room_items 에 +1씩
--   · 지금 홈피 테마가 블랙 갸루인 사람 = theme_owned source 'legacy_free' 로 계속 쓰게
--   · 벚꽃 갸루 = 그림이 오기 전까지 'premium' 0 (못 삼). 그림이 오면 src/themes.js 의 soon 을 지우고
--     catalog.sql 을 다시 만들면 ('theme:cherry_blossom', 'theme', 2000) 줄이 생김
--   · 네온 클럽 = 숨김 ('premium' 0, 못 삼)
--   · 보너스 소품 15개 = catalog 'room:<코드>' kind 'bonus' 0 → eco_buy 는 'buy' 만 받아서 못 사고,
--     save_room 은 room: 줄이 있는 코드라 가진 수를 검사함 (안 가진 사람이 놓을 수 없음)
-- 💎 루비 결제는 아직 없음 (루비 서버가 생기면 eco_buy_theme 옆에 따로)
-- ⚠️ 환불 함수가 없어서 '환불 시 테마·보너스 소품 회수'는 관리자가 따로 처리해야 함 (theme_owned 행 삭제 + room_items 에서 5개 −1)

begin;

-- ① 가격표 종류에 'bonus' 추가
alter table public.catalog drop constraint if exists catalog_kind_check;
alter table public.catalog add constraint catalog_kind_check check (kind in ('buy', 'sell', 'body', 'makeup', 'theme', 'premium', 'season', 'bgm', 'bgm_ruby', 'rod', 'bonus'));

-- ② 테마 보유 출처에 'legacy_free' 추가
alter table public.theme_owned drop constraint if exists theme_owned_source_check;
alter table public.theme_owned add constraint theme_owned_source_check check (source in ('coin', 'season', 'attendance', 'cash', 'grant', 'legacy_free'));

-- ③ 블랙 갸루를 쓰던 사람은 계속 (홈피 테마가 지금 black_gyaru 인 사람)
insert into public.theme_owned (user_id, theme, source)
select h.owner, 'black_gyaru', 'legacy_free'
from public.homes h join public.profiles p on p.id = h.owner
where h.theme = 'black_gyaru'
on conflict (user_id, theme) do nothing;

-- ④ 무료 테마 3종
create or replace function public.theme_free(t text) returns boolean
language sql immutable as $$ select t in ('ribbon_pink', 'y2k_glitter', 'xmas_gyaru') $$;

-- 크리스마스 갸루는 무료라 가격표 줄이 없어도 theme_known(무료) 로 알아봄 → 예전 premium 줄은 지움
delete from public.catalog where sku = 'theme:xmas_gyaru';

-- ⑤ 내 테마: 무료 목록을 theme_free 와 같게 (전엔 블랙 갸루가 박혀 있었음)
create or replace function public.my_themes() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare ids jsonb; src jsonb;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  select coalesce(jsonb_object_agg(o.theme, o.source), '{}'::jsonb) into src from theme_owned o where o.user_id = auth.uid();
  select coalesce(jsonb_agg(distinct x), '[]'::jsonb) into ids from (
    select unnest(array['ribbon_pink', 'y2k_glitter', 'xmas_gyaru']) x
    union select o.theme from theme_owned o where o.user_id = auth.uid()
    union select substr(c.sku, 7) from catalog c where c.sku like 'theme:%' and coalesce(is_official(auth.uid()), false)
  ) s;
  return jsonb_build_object('owned', ids, 'sources', src,
    'coins', coalesce((select e.coins from player_economy e where e.user_id = auth.uid()), 0));
end $$;

-- ⑥ 테마 사기: 코인 테마('theme') + 고급 테마('premium', 가격 > 0)
--    고급이면 catalog_meta 'theme_bonus' 의 소품 코드를 room_items 에 +1씩 (같은 잠금·같은 거래)
--    돌려줌: {ok, theme, coins, bonus: [코드...]} — 화면은 bonus 로 소품함 가진 수를 올림
create or replace function public.eco_buy_theme(id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; price integer; k text; bonus jsonb; items jsonb; code text;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if id is null or id !~ '^[a-z0-9_]{1,40}$' then return jsonb_build_object('error', 'not_for_sale'); end if;
  if theme_has(auth.uid(), id) then return jsonb_build_object('error', 'owned'); end if;
  select c.price, c.kind into price, k from catalog c where c.sku = 'theme:' || id and c.kind in ('theme', 'premium');
  if price is null or price <= 0 then return jsonb_build_object('error', 'not_for_sale'); end if;
  bonus := '[]'::jsonb;
  if k = 'premium' then
    select coalesce(cm.value -> id, '[]'::jsonb) into bonus from catalog_meta cm where cm.key = 'theme_bonus';
    bonus := coalesce(bonus, '[]'::jsonb);
    -- 보너스 소품이 준비 안 된 고급 테마는 팔지 않음 (기획 30번: 소품 없이 팔지 않기)
    if jsonb_typeof(bonus) <> 'array' or jsonb_array_length(bonus) = 0 then return jsonb_build_object('error', 'not_for_sale'); end if;
  end if;
  r := eco_row(); -- 행 잠금 (동시에 두 번 눌러도 한 번만)
  if theme_has(auth.uid(), id) then return jsonb_build_object('error', 'owned'); end if; -- 잠금 기다리는 사이 먼저 산 경우
  if r.coins < price then return jsonb_build_object('error', 'no_money', 'coins', r.coins, 'price', price); end if;
  items := coalesce(r.room_items, '{}'::jsonb);
  for code in select jsonb_array_elements_text(bonus) loop
    items := jsonb_set(items, array[code], to_jsonb(coalesce((items ->> code)::int, 0) + 1));
  end loop;
  update player_economy set coins = coins - price, room_items = items, updated_at = now() where user_id = auth.uid();
  insert into theme_owned (user_id, theme, source) values (auth.uid(), id, 'coin');
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'theme:' || id, 1, -price);
  for code in select jsonb_array_elements_text(bonus) loop
    insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'bonus:' || code, 1, 0);
  end loop;
  return jsonb_build_object('ok', true, 'theme', id, 'coins', r.coins - price, 'bonus', bonus);
end $$;

revoke all on function public.my_themes() from public, anon;
revoke all on function public.eco_buy_theme(text) from public, anon;
grant execute on function public.my_themes() to authenticated;
grant execute on function public.eco_buy_theme(text) to authenticated;

commit;
notify pgrst, 'reload schema';

-- 확인 (적용 후):
--   select theme_free('black_gyaru');                       -- false
--   select count(*) from theme_owned where source = 'legacy_free';  -- 블랙 갸루 쓰던 사람 수
--   select sku, kind, price from catalog where sku like 'theme:%' or kind = 'bonus' order by kind, sku;
