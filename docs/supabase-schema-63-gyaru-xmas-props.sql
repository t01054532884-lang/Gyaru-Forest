-- schema-63 (개발 2팀 12/18 · 관리자팀 검토 뒤 적용): 🖤 46번 갸루 크리스마스 소품 6 가격 (catalog 만)
-- 그림 a28f205 (관리자팀) · 가격 = 기획 46 2-3 · 되팔기 = 다른 소품처럼 30% · schema-60(옷)과 같은 형식
-- 판매 기간 12/20~2/28 은 화면(src/roomItems.js isOpen · gyaruXmas: true)이 팬시숍에서 거름 — 서버는 기간을 안 봄
-- 번호: 61 = 시작 방 크리스마스 소품 · 62 = 무늬(1팀 예약) → 63
insert into public.catalog (sku, kind, price) values
  ('room:FUR_XmasTree_Black_A', 'buy', 650),
  ('room:SMALL_Gift_Pile_Leopard_A', 'buy', 250),
  ('room:WALL_Neon_MerryGyaru_A', 'buy', 400),
  ('room:WALL_Wreath_Silver_A', 'buy', 200),
  ('room:PROP_Disco_Ornament_A', 'buy', 120),
  ('room:PROP_Santa_Boot_A', 'buy', 150),
  ('roomsell:FUR_XmasTree_Black_A', 'sell', 195),
  ('roomsell:SMALL_Gift_Pile_Leopard_A', 'sell', 75),
  ('roomsell:WALL_Neon_MerryGyaru_A', 'sell', 120),
  ('roomsell:WALL_Wreath_Silver_A', 'sell', 60),
  ('roomsell:PROP_Disco_Ornament_A', 'sell', 36),
  ('roomsell:PROP_Santa_Boot_A', 'sell', 45)
on conflict (sku) do update set kind = excluded.kind, price = excluded.price;
