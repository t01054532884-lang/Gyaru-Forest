-- schema-60 (개발 1팀 12/18 · 관리자팀 검토 뒤 적용): 🖤 46번 갸루 크리스마스 옷 6 가격 (catalog 만)
-- 그림 75caad3 (관리자팀) · 가격 = 기획 46 2-2 (제작자 확정 12/18) · docs/supabase-catalog.sql 전체 다시 돌리는 것과 같은 결과 (이 6줄만)
-- 판매 기간 12/20~2/28 은 화면(src/gyaruXmas.js)이 상점 목록에서 거름 — 서버는 겨울 옷처럼 기간을 안 봄
-- ⚠️ 적용하면 출석 7일째(schema-59)가 💰 대신 블랙 산타 미니를 줌 → 이 옷이 들어간 앱(웹·토스·iOS)이 나간 뒤에 적용해 주세요
--    (옛 앱은 가방에서 모르는 옷 = 안 보임). 무늬는 schema-62 로 미뤘어요 (61 = 시작 방 크리스마스 소품).
insert into public.catalog (sku, kind, price) values
  ('cloth:xmas_black_santa', 'buy', 260),
  ('cloth:xmas_silver_crop', 'buy', 180),
  ('cloth:xmas_pink_coat', 'buy', 240),
  ('cloth:xmas_fur_warmer', 'buy', 110),
  ('cloth:xmas_star_band', 'buy', 100),
  ('cloth:xmas_ornament_ear', 'buy', 90)
on conflict (sku) do update set kind = excluded.kind, price = excluded.price;
