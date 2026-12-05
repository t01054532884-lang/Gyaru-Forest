-- 🌷 가든 20칸 (제작자 12/6: "20개까지는 키울 수 있게, 칸 넓히기는 100골드나 200골드로 낮춰도")
-- (적용 완료 12/6 — 확인: slotsPerLevel 은 g_slots 에만 남고, garden_state·plant·tutorial_seed·expand 모두 g_slots 사용)
-- 칸: 6 → 10 (100💰) → 15 (200💰) → 20 (200💰)  (옛날: 6 → 12 (300) → 18 (800))
-- 이미 넓힌 사람은 손해 없게: 옛 1단계(12칸) → 새 2단계(15칸), 옛 2단계(18칸) → 새 3단계(20칸)
-- 판매 상한(하루 500)은 그대로 → 칸이 많아도 하루 수입은 같고, 상한에 빨리 닿을 뿐

-- 1) 설정값 (src/garden.js GARDEN_RULES 와 같게)
update catalog_meta set value = value || '{"slots":[6,10,15,20],"expand":[100,200,200]}'::jsonb where key = 'garden';

-- 2) 단계 → 칸 수
create or replace function public.g_slots(lv integer) returns integer
language sql stable security definer set search_path = public as $$
  select coalesce((g_cfg()->'slots'->>lv)::int, (lv + 1) * (g_cfg()->>'slotsPerLevel')::int) $$;

-- 3) 옛 단계 옮기기 (한 번만: 'g20' 표시)
update player_economy set garden = garden || jsonb_build_object('lv', case g_int(garden, 'lv') when 1 then 2 when 2 then 3 else g_int(garden, 'lv') end, 'g20', true)
where not coalesce((garden->>'g20')::boolean, false) and g_int(garden, 'lv') > 0;

-- 4) 칸 수를 쓰는 함수들(garden_state·garden_plant·garden_tutorial_seed·garden_expand)의 계산식만 g_slots 로 바꿔 다시 만듦
do $$
declare fn text; def text; n integer;
begin
  foreach fn in array array['garden_state', 'garden_plant', 'garden_tutorial_seed', 'garden_expand'] loop
    select pg_get_functiondef(p.oid) into def from pg_proc p join pg_namespace s on s.oid = p.pronamespace
      where s.nspname = 'public' and p.proname = fn;
    if def is null then raise exception 'no function %', fn; end if;
    n := length(def);
    def := replace(def, $q$(g_int(g, 'lv') + 1) * (c->>'slotsPerLevel')::int$q$, $q$g_slots(g_int(g, 'lv'))$q$);
    def := replace(def, $q$(lv + 2) * (c->>'slotsPerLevel')::int$q$, $q$g_slots(lv + 1)$q$);
    if length(def) = n or def like '%slotsPerLevel%' then raise exception 'pattern not replaced in %', fn; end if;
    execute def;
  end loop;
end $$;

-- 확인: 남은 slotsPerLevel 사용 (g_slots 만 나와야 함)
select p.proname from pg_proc p join pg_namespace s on s.oid = p.pronamespace
where s.nspname = 'public' and p.prokind = 'f' and pg_get_functiondef(p.oid) like '%slotsPerLevel%';
