-- schema-70 (개발 1팀 12/22 초안 · 값 12/23 제작자 확정 · 적용은 관리자팀): 기획 50 9-1 상품
--   A) 가방 4개 (코인) · B) 액세서리 5개 (코인) · C) 라인스톤 3면 거울 화장대 (루비 소품)
-- 그림: 가방 a4a6d70 · 액세서리 906a48c · 호피 겹 리본 75f487b · 화장대 f84ec6d (props/vanity_tri_gen.webp)
-- 화면: 옷 8개는 이미 숨김으로 등록됨 (src/avatar.js BAG50_WAIT · ACC50_WAIT = true, paperdoll 3팀) · 화장대 방 등록은 2팀
-- ✅ 순서 (관리자팀 12/22 확정: 서버 먼저, 화면 나중)
--   ① 제작자 값 확정 → 이 파일 값과 src/avatar.js price(·화장대 루비 값)를 같이 고침
--   ② 이 파일 적용 — 화면이 숨김이라 미리 넣어도 아무에게도 안 보임 (옛 앱은 모르는 상품, 지금 앱은 hidden)
--   ③ 숨김을 푼 앱 배포 (BAG50_WAIT · ACC50_WAIT = false, 화장대 숨김 해제) — 이때부터 상점에 보이고 바로 살 수 있음
--   ✗ 반대 순서(앱 먼저)면 상점엔 보이는데 서버에 상품이 없어 구매가 실패함
-- 값 = 기획 50 9-1 표 (12/23 확정) (50-AI티-빼기-프리미엄-운영소식.md 107~120줄)
-- ════════ A) 가방 4개 ════════
--   enamel_mini_shoulder 💰160 (49번 '미니 숄더 · 에나멜 핑크'와 같은 상품 — 하나로 합침)
--   zebra_bowling        💰180 (새 상품 · 손에 쥠)
--   stud_box             💰200 (chain_bag 💰170 과 모양이 다른 각진 박스 + 하트 버클 + 스터드 끈)
--   phone_pouch          💰120 (49번 '폰 파우치'와 같은 상품 — 하나로 합침)
-- 색: 기존 팔레트 hex 만 씀 (핫핑크 #ff3d9a · 블랙 #2b2230 · 화이트 #ffffff · 실버 #cfd3dc) → eco_color 안 고침
--     그림 세션 제안 #1c1018(에나멜 검정)은 팔레트에 없어 기존 블랙 #2b2230 으로 바꿈. 첫 색 = 대표(그림 세션 기본 색 제안)
-- 선행: schema-04(catalog) · 42(catalog kind 'bonus') · 53(cloth_colors · eco_buy 색 검사) · 64(ruby_shop · ruby_shop_buy 'room:')
-- 확인: node server/tools/check-cloth-colors.mjs (schema-53 + 덧붙인 파일 = src/clothColors.js)

-- ════════ 코인 상품 (값 12/23 확정) ════════
insert into public.catalog (sku, kind, price) values
  ('cloth:enamel_mini_shoulder', 'buy', 160),  -- 12/23 확정
  ('cloth:zebra_bowling', 'buy', 180),         -- 12/23 확정
  ('cloth:stud_box', 'buy', 200),              -- 12/23 확정
  ('cloth:phone_pouch', 'buy', 120)            -- 12/23 확정
on conflict (sku) do update set kind = excluded.kind, price = excluded.price;

-- 팔 수 있는 색 (cloth_colors 에 덧붙임 — 다른 옷 값은 그대로)
update public.catalog_meta set value = value || '{"enamel_mini_shoulder":["#ff3d9a","#2b2230","#ffffff"],"zebra_bowling":["#ffffff","#ff3d9a"],"stud_box":["#2b2230","#ff3d9a","#cfd3dc"],"phone_pouch":["#ff3d9a","#2b2230","#ffffff"]}'::jsonb
  where key = 'cloth_colors';

-- ════════ B) 액세서리 5개 (코인 · 값 12/23 확정) ════════
--   star_hoop       💰100 큰 별 링 귀걸이 (star_drop 드롭과 달리 속 빈 큰 별 테 · ear 칸)
--   cross_layer     💰120 십자 참 겹 목걸이 (49번 '여러 겹 목걸이'와 합침)
--   star_clip       💰80  큰 별 집게핀 (hair_clips 똑딱핀 세트와 달리 큰 별 1개)
--   sunglasses_pink 💰150 핑크 렌즈 선글라스 (머리 위 · 색 고정 = #ffffff 로 저장 → cloth_colors 없음)
--   leopard_ribbon  💰100 호피 겹 리본 (색 고정 · 49번 세트 A 루비 덤 '큰 호피 리본 핀'과 같은 상품 = 같은 id)
--     → 세트 A(ruby_sets)를 만들 때 덤 칸도 {"id":"leopard_ribbon","color":"#ffffff"} 로: 따로 산 사람은 세트 값에서 빠지고(ruby_shop_buy '없는 것만'), 세트로 받은 사람은 상점에서 '가진 옷'
insert into public.catalog (sku, kind, price) values
  ('cloth:star_hoop', 'buy', 100),        -- 12/23 확정
  ('cloth:cross_layer', 'buy', 120),      -- 12/23 확정
  ('cloth:star_clip', 'buy', 80),         -- 12/23 확정
  ('cloth:sunglasses_pink', 'buy', 150),  -- 12/23 확정
  ('cloth:leopard_ribbon', 'buy', 100)    -- 12/23 확정
on conflict (sku) do update set kind = excluded.kind, price = excluded.price;

update public.catalog_meta set value = value || '{"star_hoop":["#cfd3dc","#ff3d9a","#2b2230"],"cross_layer":["#ff3d9a","#2b2230","#cfd3dc"],"star_clip":["#ff3d9a","#cfd3dc","#2b2230"]}'::jsonb
  where key = 'cloth_colors';

-- ════════ C) 라인스톤 3면 거울 화장대 (루비 소품 💎25 · 12/23 확정) ════════
--   R2 규칙(움직이거나 빛나는 것) · 할리우드 조명 화장대(💰600)와 실루엣이 다름(아치 3면 거울 · 곡선 다리 · 호피 퍼)
--   루비 전용 = catalog 에 안 넣음(코인으로 못 삼) · ruby_shop 'room:<코드>' → ruby_shop_buy 가 room_items 에 1개 (schema-64)
--   iOS: 화면이 루비를 안 보여 줌(RUBY_SHOWN=false) → iOS 상점엔 안 나옴. 서버는 판을 안 봄 (다른 루비 상품과 같음)
--   코드 FUR_Vanity_Tri_A 는 2팀 방 등록(roomItems.js)과 같아야 함 — 2팀이 다른 코드로 정하면 여기 고침
-- save_room(schema-13)은 catalog 에 'room:<코드>' 줄이 있을 때만 '놓은 수 ≤ 가진 수'를 검사 → 줄이 없으면 안 산 사람도 저장됨 (2팀 12/22)
--   그래서 테마 보너스 소품처럼 'bonus' 0 줄을 둠. eco_buy 는 'buy' 만 팔아서 코인으로는 여전히 못 삼 (server/gen-catalog.mjs 도 같은 줄을 만듦)
insert into public.catalog (sku, kind, price) values ('room:FUR_Vanity_Tri_A', 'bonus', 0) on conflict (sku) do nothing;
update public.catalog_meta set value = value || '{"room:FUR_Vanity_Tri_A":25}'::jsonb where key = 'ruby_shop';
