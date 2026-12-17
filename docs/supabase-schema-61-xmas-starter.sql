-- schema-61 (초안 · 개발 1팀 12/18 · 관리자팀 검토 뒤 적용): 🎄 시작 방 크리스마스 소품 3개 무료 (기획 45 4-A-2 #3 · 7-1 날짜표)
-- ✅ 제작자 확정 12/18: 2/28 까지 '시작한 사람'(= 캐릭터를 처음 만든 날 eco_start, KST)만 · 받은 물건은 기간 끝나도 방·가방에 남음
--   소품: 미니 트리 화분 · 크리스마스 캔들 · 스노우볼 (이미 있는 겨울 소품 — 2팀 room2d XMAS_STARTER 와 같은 코드)
--   지급 = player_economy.room_items 에 +1 (산 물건과 같은 칸 → 방 저장 검사(schema-10·13)도 '가진 것'으로 셈)
--   → 2팀 배치 코드(0739ff5)가 가진 것만 선물 상자 ②·[추천 자리에 한 번에 놓기]로 놓음
-- 방법: eco_start 를 다시 쓰지 않고 트리거 — claims 에 'start' 가 처음 생기는 순간(= eco_start) 한 번만
--   · 기존 유저(이미 start 있음)는 안 받음 · 같은 사람 두 번 ✕ (claims 'xmas_starter' 표시)
--   · 날짜 창은 catalog_meta 'xmas_starter' (from 없음 = 적용한 날부터, to = 2027-02-28) — 날짜를 박아서 내년에 저절로 돌지 않음 (내년 재판매 미정)
-- 옷 무늬는 schema-62 로 (번호 하나씩 밀림)

insert into public.catalog_meta (key, value) values ('xmas_starter', '{
  "to": "2027-02-28",
  "items": {"PROP_XmasTree_Small_A": 1, "PROP_Candle_Xmas_A": 1, "PROP_Snowglobe_A": 1}
}'::jsonb)
on conflict (key) do nothing;

create or replace function public.xmas_starter_grant() returns trigger
language plpgsql security definer set search_path = public as $$
declare m jsonb; k text; n integer; ri jsonb; upto date;
begin
  -- eco_start 가 claims 에 'start' 를 처음 넣을 때만
  if not (new.claims ? 'start') or (old.claims ? 'start') or (new.claims ? 'xmas_starter') then return new; end if;
  select value into m from catalog_meta where key = 'xmas_starter';
  if m is null then return new; end if;
  upto := nullif(m->>'to', '')::date;
  if upto is null or kst_today() > upto then return new; end if;
  if nullif(m->>'from', '') is not null and kst_today() < (m->>'from')::date then return new; end if;
  ri := coalesce(new.room_items, '{}'::jsonb);
  for k, n in select e.key, greatest(coalesce(e.value::text::int, 0), 0) from jsonb_each(coalesce(m->'items', '{}'::jsonb)) e loop
    if n > 0 then ri := ri || jsonb_build_object(k, coalesce((ri->>k)::int, 0) + n); end if;
  end loop;
  new.room_items := ri;
  new.claims := new.claims || jsonb_build_object('xmas_starter', kst_today()::text);
  insert into eco_log (user_id, sku, qty, delta) values (new.user_id, 'xmas_starter', 3, 0);
  return new;
end $$;
revoke execute on function public.xmas_starter_grant() from public, anon, authenticated;

drop trigger if exists player_economy_xmas_starter on public.player_economy;
create trigger player_economy_xmas_starter before update on public.player_economy
  for each row execute function public.xmas_starter_grant();

-- 확인용 (적용 뒤): select count(*) from eco_log where sku = 'xmas_starter';
-- 끄기(필요하면): drop trigger player_economy_xmas_starter on public.player_economy;
