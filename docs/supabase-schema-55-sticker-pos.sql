-- schema-55 (초안 · 개발 1팀 12/17 · 관리자팀 검토 뒤 적용): 💗 페이스 스티커 자리 옮기기 (제작자 12/17 피드백 2번)
--
-- 저장 방식: makeup_schema(mk_norm)에 칸을 더하지 않고 **따로 붙임** (schema-54 의 draw 와 같은 방식)
--   이유: mk_norm 칸에 넣으면 sticker 카테고리 값이 바뀐 걸로 보여서 자리만 옮겨도 스티커 값(15)이 매겨짐 → 기획 "위치만 바꾸면 무료" 와 안 맞음
--         또 makeup_schema 는 gen-catalog 가 face.js 에서 다시 만드는 값이라, 숫자 칸 규칙(mk_clean)을 새로 만들어야 함
--
-- 바뀌는 것
--   · 화장 데이터(player_economy.makeup)에 칸 하나: makeup.stickerAt = [x, y] (얼굴 512×448 좌표, 정수)
--       범위 x 96~416, y 236~360 (얼굴 윤곽 안 — src/face.js STICKER_BOX 와 같음) · 스티커가 '없음'이면 칸 없음
--   · eco_makeup (schema-54 것 + 아래 2곳):
--       - new_makeup 에 'stickerAt' 이 있으면 그 값 (null = 처음 자리), 없으면 예전 자리 그대로 (옛 화면·네일숍은 안 보냄)
--       - 모양·범위가 틀리면 { error: 'bad_sticker_at' }
--       - 돈: 없음 (스티커 값은 지금처럼 모양을 바꿨을 때만 makeup:sticker 15)
-- 바뀌지 않는 것
--   · mk_norm · makeup_schema · 가격표 · draw(42번) 규칙 · 첫 눈썹 무료 · 해금
-- 적용 전에도 새 화면은 동작해요 (서버가 stickerAt 을 버려서 → 결제 뒤 스티커가 처음 자리로 돌아감). 웹 배포 전 적용이 좋아요
-- 순서: schema-54 다음 (이 파일이 eco_makeup 을 다시 만듦)

begin;

create or replace function public.eco_makeup(new_makeup jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; bare jsonb; dflt jsonb; remove jsonb; base jsonb; d jsonb; cat text; v jsonb;
        cost integer := 0; price integer; extra integer; free_brow boolean := false; bad text; locked jsonb;
        old_draw text; new_draw text; m text[]; new_at jsonb;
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
-- select eco_makeup('{"sticker":{"shape":"hearts"},"stickerAt":[150,270]}'::jsonb);   -- cost 15(스티커 처음이면), makeup.stickerAt = [150,270]
-- select eco_makeup('{"stickerAt":[300,340]}'::jsonb);                                  -- 자리만 → cost 0
-- select eco_makeup('{"lip":{"shape":"basic"}}'::jsonb);                                -- stickerAt 안 보냄 → 자리 그대로
-- select eco_makeup('{"stickerAt":null}'::jsonb);                                       -- 처음 자리 → cost 0, 칸 없어짐
-- select eco_makeup('{"stickerAt":[10,10]}'::jsonb);                                    -- { error: bad_sticker_at }
