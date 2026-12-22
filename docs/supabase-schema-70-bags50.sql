-- schema-70 (초안 · 개발 1팀 12/22 · ⚠️ 적용하지 마세요 — 값은 제작자 확인 전 '제안'): 👜 기획 50 9-1 가방 4개 (코인 상품)
-- 그림: 그림 세션 a4a6d70 (docs/art-ref/sample50/doll/hand-<id>_*.png, 관리자 통과 12/22) · 아직 public/·paperdoll 등록 전
-- 순서: ① 제작자 값 확정 → 이 파일 값 고침 ② 3팀 paperdoll 등록 · 1팀 화면 등록(src/avatar.js CLOTHES · src/clothColors.js)
--       ③ 그 옷이 든 앱(웹·토스·iOS)이 나간 뒤 이 파일 적용 (옛 앱은 모르는 옷 = 가방에서 안 보임)
-- 값 제안 = 기획 50 9-1 표 (50-AI티-빼기-프리미엄-운영소식.md 107~110줄)
--   enamel_mini_shoulder 💰160 (49번 '미니 숄더 · 에나멜 핑크'와 같은 상품 — 하나로 합침)
--   zebra_bowling        💰180 (새 상품 · 손에 쥠)
--   stud_box             💰200 (chain_bag 💰170 과 모양이 다른 각진 박스 + 하트 버클 + 스터드 끈)
--   phone_pouch          💰120 (49번 '폰 파우치'와 같은 상품 — 하나로 합침)
-- 색: 기존 팔레트 hex 만 씀 (핫핑크 #ff3d9a · 블랙 #2b2230 · 화이트 #ffffff · 실버 #cfd3dc) → eco_color 안 고침
--     그림 세션 제안 #1c1018(에나멜 검정)은 팔레트에 없어 기존 블랙 #2b2230 으로 바꿈. 첫 색 = 대표(그림 세션 기본 색 제안)
-- 선행: schema-04(catalog) · 53(cloth_colors · eco_buy 색 검사)
-- 확인: 화면 등록 뒤 node server/tools/check-cloth-colors.mjs (schema-53 + 덧붙인 파일 = src/clothColors.js)

-- ════════ 코인 상품 (값 = 제안) ════════
insert into public.catalog (sku, kind, price) values
  ('cloth:enamel_mini_shoulder', 'buy', 160),  -- 제안
  ('cloth:zebra_bowling', 'buy', 180),         -- 제안
  ('cloth:stud_box', 'buy', 200),              -- 제안
  ('cloth:phone_pouch', 'buy', 120)            -- 제안
on conflict (sku) do update set kind = excluded.kind, price = excluded.price;

-- 팔 수 있는 색 (cloth_colors 에 덧붙임 — 다른 옷 값은 그대로)
update public.catalog_meta set value = value || '{"enamel_mini_shoulder":["#ff3d9a","#2b2230","#ffffff"],"zebra_bowling":["#ffffff","#ff3d9a"],"stud_box":["#2b2230","#ff3d9a","#cfd3dc"],"phone_pouch":["#ff3d9a","#2b2230","#ffffff"]}'::jsonb
  where key = 'cloth_colors';
