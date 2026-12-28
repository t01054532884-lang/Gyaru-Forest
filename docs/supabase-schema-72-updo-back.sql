-- schema-72 (초안): 올림머리(hairstyle:updo) 다시 팔기 (제작자 12/29 "새 캐릭터 공개 때 다시 팔자")
-- 적용은 노트북 관리자팀. 값 150 = 예전 값 그대로 (src/avatar.js HAIR_STYLES.updo.price) — 바꿀지는 제작자가 정함
-- 정식 화면은 updo 를 계속 숨김(retired). 새 캐릭터(A51)의 헤어살롱에만 보임 → 미리 적용해도 정식에서는 새로 고를 수 없음
-- 이 줄이 없으면 살롱에서 골라도 eco_body 가 unknown_item 으로 막음
-- 주의 1: 정식 공개 때 HAIR_STYLES.updo 의 retired 를 지우고 server/gen-catalog.mjs 로 docs/supabase-catalog.sql 도 다시 만들기
--         (지금 supabase-catalog.sql 을 다시 적용하면 updo 가 빠질 수 있음)
-- 주의 2: eco_body(schema-47 · 71)의 'updo 인 사람 새 머리 1회 무료'(claims free:updo)가 그대로라, 새로 산 사람도 한 번 무료로 바꿀 수 있음 → 공개 때 뺄지 정하기
begin;
insert into public.catalog (sku, kind, price) values ('hairstyle:updo', 'body', 150)
  on conflict (sku) do update set kind = excluded.kind, price = excluded.price;
commit;
notify pgrst, 'reload schema';
-- 확인: select sku, price from public.catalog where sku = 'hairstyle:updo';  → 150
