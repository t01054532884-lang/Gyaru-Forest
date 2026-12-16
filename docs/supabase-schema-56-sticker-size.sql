-- schema-56 (초안 · 개발 1팀 12/17 · 관리자팀 검토 뒤 적용): 💗 페이스 스티커 크기 3단계 (관리자팀 12/17 "하트 3개가 아직 작아요")
--
-- 저장 방식: stickerAt(schema-55) 처럼 mk_norm(makeup_schema) 밖에 **따로 붙임** — 크기만 바꾸면 무료라서 (칸에 넣으면 스티커 15 가 매겨짐)
-- 바뀌는 것
--   · makeup.stickerSize = 1(크게 ×1.4) 또는 2(아주 크게 ×1.8) · 보통(0)이나 스티커 '없음'이면 칸 없음 (src/face.js STICKER_SIZES)
--   · eco_makeup (schema-55 것 + 아래 2곳): 'stickerSize' 를 보내면 그 값(0·null = 보통), 안 보내면 예전 값 · 0/1/2 말고는 { error: 'bad_sticker_size' } · 돈 없음
-- 바뀌지 않는 것: mk_norm · 가격표 · draw · stickerAt
-- 적용 전에도 새 화면은 동작 (결제 뒤 크기만 보통으로 돌아감) · 순서: schema-55 다음

begin;

create or replace function public.eco_makeup(new_makeup jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; bare jsonb; dflt jsonb; remove jsonb; base jsonb; d jsonb; cat text; v jsonb;
        cost integer := 0; price integer; extra integer; free_brow boolean := false; bad text; locked jsonb;
        old_draw text; new_draw text; m text[]; new_at jsonb; new_sz jsonb;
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

  -- 💗 스티커 자리 (12/17): 보내면 그 값(null = 처음 자리), 안 보내면 예전 자리 · 돈 없음
  if new_makeup ? 'stickerAt' then new_at := new_makeup->'stickerAt'; else new_at := r.makeup->'stickerAt'; end if;
  if new_at is not null and jsonb_typeof(new_at) = 'null' then new_at := null; end if;
  if new_at is not null then
    -- 모양 먼저 (SQL 은 and 순서를 안 지켜서 숫자 바꾸기 전에 따로 확인)
    if jsonb_typeof(new_at) <> 'array' or jsonb_array_length(new_at) <> 2
       or jsonb_typeof(new_at->0) <> 'number' or jsonb_typeof(new_at->1) <> 'number' then
      return jsonb_build_object('error', 'bad_sticker_at');
    end if;
    if (new_at->>0)::numeric not between 96 and 416 or (new_at->>1)::numeric not between 236 and 360 then
      return jsonb_build_object('error', 'bad_sticker_at');
    end if;
  end if;

  -- 💗 스티커 크기 (12/17 2차): 0 보통 · 1 크게 · 2 아주 크게, 보내면 그 값, 안 보내면 예전 값 · 돈 없음
  if new_makeup ? 'stickerSize' then new_sz := new_makeup->'stickerSize'; else new_sz := r.makeup->'stickerSize'; end if;
  if new_sz is not null and jsonb_typeof(new_sz) = 'null' then new_sz := null; end if;
  if new_sz is not null and (jsonb_typeof(new_sz) <> 'number' or new_sz::text not in ('0', '1', '2')) then
    return jsonb_build_object('error', 'bad_sticker_size');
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
  if new_at is not null and coalesce(d->'sticker'->>'shape', 'none') <> 'none' then
    d := d || jsonb_build_object('stickerAt', jsonb_build_array(round((new_at->>0)::numeric), round((new_at->>1)::numeric)));
  end if;
  if new_sz is not null and new_sz::text <> '0' and coalesce(d->'sticker'->>'shape', 'none') <> 'none' then
    d := d || jsonb_build_object('stickerSize', new_sz);
  end if;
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

-- 확인 (점검 계정)
-- select eco_makeup('{"stickerSize":2}'::jsonb);      -- 스티커가 있으면 cost 0, makeup.stickerSize = 2
-- select eco_makeup('{"lip":{"shape":"basic"}}'::jsonb); -- 안 보냄 → 크기 그대로
-- select eco_makeup('{"stickerSize":0}'::jsonb);      -- 보통 → 칸 없어짐
-- select eco_makeup('{"stickerSize":5}'::jsonb);      -- { error: bad_sticker_size }
