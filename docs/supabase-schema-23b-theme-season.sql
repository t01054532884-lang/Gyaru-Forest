-- 🎨 테마 상점 보완 (schema-23 다음) — 개발 2팀, 적용은 관리자팀
-- 관리자팀 점검(12/6): 운영자에게 시즌 한정 '골드 리본'이 🔒 → my_themes 의 운영자 몫은 '가격표의 theme:%' 라서 가격표에 없던 시즌 테마가 빠졌음
-- 고침: 시즌 한정 테마도 가격표에 kind 'season'(가격 0, 코인으로 못 삼)으로 올림 → 운영자 my_themes 에 들어가고, theme_known 도 알게 됨
--       (일반 이용자는 그대로: 시즌 테마는 theme_owned 에 source 'season'·'attendance' 로 받아야만 보유)
-- 생성기(server/gen-catalog.mjs)도 themes.js 의 tier 'season' 을 같은 줄로 냄

alter table public.catalog drop constraint if exists catalog_kind_check;
alter table public.catalog add constraint catalog_kind_check check (kind in ('buy', 'sell', 'body', 'makeup', 'theme', 'premium', 'season'));
insert into public.catalog (sku, kind, price) values ('theme:gold_ribbon', 'season', 0)
on conflict (sku) do update set kind = excluded.kind, price = excluded.price;

-- 아는 테마: 무료 3 + 가격표 theme·premium·season + 누군가 보유한 것
create or replace function public.theme_known(t text) returns boolean
language sql stable security definer set search_path = public as $$
  select theme_free(t) or exists (select 1 from catalog c where c.sku = 'theme:' || t and c.kind in ('theme', 'premium', 'season'))
    or exists (select 1 from theme_owned o where o.theme = t) $$;
revoke execute on function public.theme_known(text) from public, anon;
notify pgrst, 'reload schema';

-- ── 확인 ──
-- 운영자: select my_themes();                      → owned 에 gold_ribbon 포함 (무료 3 + 코인 4 + 고급 3 + 시즌 1 = 11)
-- 운영자: select home_set('{"theme":"gold_ribbon"}'); → ok
-- 일반 A: select home_set('{"theme":"gold_ribbon"}'); → {"error":"locked"}
-- 일반 A: select eco_buy_theme('gold_ribbon');       → {"error":"not_for_sale"} (kind 'theme' 아님)
