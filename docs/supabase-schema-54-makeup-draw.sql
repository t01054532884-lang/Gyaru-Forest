-- schema-54 (초안 · 개발 1팀 12/16 · 관리자팀 검토 뒤 적용): 🖌️ 아이섀도·아이라인 직접 그리기 (기획 42번, 제작자 12/16 확정)
--
-- 바뀌는 것
--   · 화장 데이터(player_economy.makeup)에 칸 하나: makeup.draw = 글자 (2,000자 이하, 없으면 칸 없음)
--       모양: 선마다 '도구[lse] 크기[0-4] 진하기[0-2] 눈[LRB] 색hex6' + 점(36진수 4글자씩, 눈 칸 0~1 좌표) · 선끼리 ','
--       예) l40B2b2230 0g9w0j9t…   (src/face.js cleanDraw · encodeStroke 와 같은 규칙)
--   · 가격표 makeup_draw = 250 (그림이 바뀐 완료 1번 · 섀도·라인 같이 그려도 1번 · 다 지우기('')는 무료)
--   · eco_makeup: new_makeup 에 'draw' 가 있으면 그 값으로 (''= 지움), 없으면 예전 그림 그대로 (네일숍 등 다른 화면이 그림을 안 건드리게)
--       - 모양이 틀리거나 2,000자 넘으면 { error: 'bad_draw' }
--       - 그린 선 색이 makeup_locked 의 잠긴 색(liner:color:# / shadow:color:#)인데 안 열었으면 { error: 'locked', opt } (그림이 바뀐 때만)
--       - 전체 크기 상한 4000 → 7000 (그림 2KB 만큼)
-- 바뀌지 않는 것
--   · mk_norm (그리기 칸은 mk_norm 밖에서 따로 붙임) · 다른 화장 가격 · 첫 눈썹 무료 · 해금 규칙
-- 앞으로: server/gen-catalog.mjs 가 makeup_draw 250 한 줄을 만들어요 (face.js DRAW_PRICE) — catalog.sql 을 다시 만들면 같은 값
-- 적용 순서: 이 파일 한 번 (웹 배포 전 · 옛 화면은 draw 를 안 보내서 그대로 동작)

begin;

-- ── 1) 가격표 ──
insert into public.catalog (sku, kind, price) values ('makeup_draw', 'makeup', 250)
on conflict (sku) do update set kind = excluded.kind, price = excluded.price;

-- ── 2) 화장 결제: schema-24 eco_makeup + 그리기 칸 ──
create or replace function public.eco_makeup(new_makeup jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; bare jsonb; dflt jsonb; remove jsonb; base jsonb; d jsonb; cat text; v jsonb;
        cost integer := 0; price integer; extra integer; free_brow boolean := false; bad text; locked jsonb;
        old_draw text; new_draw text; m text[];
begin
  r := eco_row();
  -- 같은 사람이 동시에 여러 번 눌러도 한 번씩 차례로 (중복 차감 방지)
  perform 1 from player_economy where user_id = auth.uid() for update;
  r := eco_row();
  if new_makeup is null or jsonb_typeof(new_makeup) <> 'object' or pg_column_size(new_makeup) > 7000 then
    return jsonb_build_object('error', 'bad_value');
  end if;
  select value into bare from catalog_meta where key = 'bare_makeup';
  select value into dflt from catalog_meta where key = 'default_makeup';
  select value into remove from catalog_meta where key = 'remove_values';
  select coalesce(value, '[]'::jsonb) into locked from catalog_meta where key = 'makeup_locked';

  -- 🖌️ 그리기 칸 (기획 42)
  old_draw := coalesce(r.makeup->>'draw', '');
  if new_makeup ? 'draw' then
    if jsonb_typeof(new_makeup->'draw') not in ('string', 'null') then return jsonb_build_object('error', 'bad_draw'); end if;
    new_draw := coalesce(new_makeup->>'draw', '');
  else
    new_draw := old_draw;
  end if;
  if length(new_draw) > 2000
     or (new_draw <> '' and new_draw !~ '^[lse][0-4][0-2][LRB][0-9a-f]{6}([0-9a-z]{4})+(,[lse][0-4][0-2][LRB][0-9a-f]{6}([0-9a-z]{4})+)*$') then
    return jsonb_build_object('error', 'bad_draw');
  end if;
  if new_draw <> old_draw and new_draw <> '' then
    -- 그린 선의 잠긴 색 (아이라인 l → liner, 아이섀도 s → shadow, 지우개 e 는 색 없음)
    for m in select regexp_matches(new_draw, '(?:^|,)([ls])[0-4][0-2][LRB]([0-9a-f]{6})', 'g') loop
      bad := (case when m[1] = 'l' then 'liner' else 'shadow' end) || ':color:#' || m[2];
      if locked ? bad and not exists (select 1 from makeup_unlocks u where u.user_id = auth.uid() and u.opt = bad) then
        return jsonb_build_object('error', 'locked', 'opt', bad);
      end if;
    end loop;
    bad := null;
    select c.price into price from catalog c where c.sku = 'makeup_draw';
    cost := cost + coalesce(price, 250);
  end if;

  base := mk_norm(dflt || coalesce(r.makeup, '{}'::jsonb));
  d := mk_norm(base || (new_makeup - 'draw'));
  for cat, v in select * from jsonb_each(d) loop
    continue when v = base->cat;
    continue when remove ? cat and v->>'shape' = remove->cat->>'shape';
    continue when v = bare->cat;
    -- 🔒 해금 확인: 이 종류의 칸 값 중 makeup_locked 목록에 있는데 아직 안 연 것
    select x.k into bad from (
        select cat || ':' || e.key || ':' ||
               (case when cat = 'lip' and e.key = 'over' and e.value #>> '{}' <> 'o0' then 'on' else e.value #>> '{}' end) as k
        from jsonb_each(v) e where jsonb_typeof(e.value) = 'string') x
      where locked ? x.k
        and not exists (select 1 from makeup_unlocks u where u.user_id = auth.uid() and u.opt = x.k)
      limit 1;
    if bad is not null then return jsonb_build_object('error', 'locked', 'opt', bad); end if;
    select c.price into price from catalog c where c.sku = 'makeup:' || cat;
    select coalesce(sum(c.price), 0) into extra from catalog c
      where c.sku like 'makeup:' || cat || ':%'
        and exists (select 1 from jsonb_each(v) e where jsonb_typeof(e.value) = 'string' and e.value #>> '{}' = substr(c.sku, length('makeup:' || cat || ':') + 1));
    -- 첫 눈썹 바꾸기 1번은 무료 (기본 시술비만, 특별 옵션 추가금은 받음)
    if cat = 'brow' and not (r.claims ? 'free:brow') then
      free_brow := true; price := 0;
    end if;
    cost := cost + coalesce(price, 0) + extra;
  end loop;
  if new_draw <> '' then d := d || jsonb_build_object('draw', new_draw); end if;
  if r.coins < cost then return jsonb_build_object('error', 'no_money', 'coins', r.coins, 'cost', cost); end if;
  update player_economy set coins = coins - cost, makeup = d, updated_at = now(),
    claims = case when free_brow then claims || '{"free:brow": true}'::jsonb else claims end
  where user_id = auth.uid();
  if cost > 0 then insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'makeup', 1, -cost); end if;
  return jsonb_build_object('ok', true, 'coins', r.coins - cost, 'makeup', d, 'cost', cost, 'free_brow_used', free_brow);
end $$;

revoke execute on function public.eco_makeup(jsonb) from public, anon;
grant execute on function public.eco_makeup(jsonb) to authenticated;

commit;

-- 확인 (점검 계정, 돈은 서버에서만)
-- select price from public.catalog where sku = 'makeup_draw';                                   -- 250
-- select eco_makeup('{"draw":"l40B2b22300g9w0j9t"}'::jsonb);                                     -- cost 250, makeup.draw 저장
-- select eco_makeup('{"draw":"l40B2b22300g9w0j9t"}'::jsonb);                                     -- 같은 그림 → cost 0
-- select eco_makeup('{"lip":{"shape":"basic"}}'::jsonb);                                         -- draw 안 보냄 → 그림 그대로
-- select eco_makeup('{"draw":""}'::jsonb);                                                       -- 다 지우기 → cost 0, draw 칸 없어짐
-- select eco_makeup('{"draw":"x"}'::jsonb);                                                      -- { error: bad_draw }
