-- 🙅 올림머리(hairstyle:updo) 판매 끝 (제작자 12/14 "게임 취지와 안 맞음", 개발 1팀)
-- ⚠️ 적용은 관리자팀 — 제작자 OK 받은 뒤 (파일만 만듦)
-- 하는 일: 가격표에서 updo 한 줄만 지움
--   · eco_body: 가격표에 없는 머리로 바꾸려 하면 unknown_item 으로 막음 → 새로 못 고름
--   · eco_start: 가격표에 없는 머리면 'long' 으로 바꿔 저장 → 처음 고르기에서도 못 씀
--   · 이미 updo 인 사람: body 는 그대로 (다른 걸 바꿀 때도 머리를 안 건드리면 그대로) → 화면에 계속 보임
-- 화면(src/avatar.js HAIR_STYLES.updo.retired)은 이미 살롱·처음 고르기 목록에서 뺐음. docs/supabase-catalog.sql 도 같은 내용으로 다시 만들었음 (둘 중 하나만 적용해도 됨)

begin;
delete from public.catalog where sku = 'hairstyle:updo';
commit;
notify pgrst, 'reload schema';

-- 확인: select count(*) from public.catalog where sku = 'hairstyle:updo';  → 0
