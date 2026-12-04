-- 07: 화장 v2 (레이어 화장, 카테고리 묶음) + 리본룸 방 아이템 보유 수
-- 먼저 docs/supabase-catalog.sql (node server/gen-catalog.mjs) 을 적용한 뒤 이 파일을 실행.
-- 규칙은 게임 코드 src/face.js 의 normalizeMakeup·cleanCat·usedCosmetics 와 같다.

-- ── 화장: 예전 평평한 값 → 카테고리 묶음 ──
create or replace function public.mk_from_flat(cat text, m jsonb) returns jsonb
language sql immutable set search_path = public as $$
  select jsonb_strip_nulls(case cat
    when 'lens' then jsonb_build_object('color', m->'lens')
    when 'shadow' then jsonb_build_object('shape', m->'shadow', 'color', m->'shadowColor')
    when 'brow' then jsonb_build_object('shape', case when m->>'brow' = 'thin' then to_jsonb('thin_arch'::text) else m->'brow' end, 'color', m->'browColor')
    when 'blush' then jsonb_build_object('shape', m->'blush', 'color', m->'blushColor')
    when 'lip' then jsonb_build_object('shape', m->'lip', 'color', m->'lipColor')
    else jsonb_build_object('shape', m->cat) end)
$$;

-- 카테고리 하나를 허용 범위로 자르기 (schema: catalog_meta.makeup_schema 의 그 카테고리, bare: 맨얼굴 값)
create or replace function public.mk_clean(v jsonb, schema jsonb, bare jsonb) returns jsonb
language plpgsql immutable set search_path = public as $$
declare out jsonb := '{}'::jsonb; k text; rule jsonb; x jsonb; n numeric;
begin
  for k, rule in select * from jsonb_each(schema) loop
    x := v->k;
    if jsonb_typeof(rule) = 'array' and jsonb_typeof(rule->0) = 'number' then
      -- 숫자 범위 [lo, hi] → 반올림해서 자르기
      if jsonb_typeof(x) = 'number' then n := x::text::numeric;
      elsif jsonb_typeof(x) = 'string' and x #>> '{}' ~ '^-?[0-9]+(\.[0-9]+)?$' then n := (x #>> '{}')::numeric;
      else n := null; end if;
      if n is null then out := out || jsonb_build_object(k, bare->k);
      else out := out || jsonb_build_object(k, greatest((rule->>0)::numeric, least((rule->>1)::numeric, round(n)))::int); end if;
    elsif jsonb_typeof(rule) = 'array' then
      -- 목록 (모양·질감)
      if jsonb_typeof(x) = 'string' and rule ? (x #>> '{}') then out := out || jsonb_build_object(k, x);
      else out := out || jsonb_build_object(k, bare->k); end if;
    elsif rule #>> '{}' = 'hex' then
      if jsonb_typeof(x) = 'string' and x #>> '{}' ~* '^#[0-9a-f]{6}$' then out := out || jsonb_build_object(k, lower(x #>> '{}'));
      else out := out || jsonb_build_object(k, bare->k); end if;
    elsif rule #>> '{}' = 'bool' then
      out := out || jsonb_build_object(k, x = 'true'::jsonb);
    end if;
  end loop;
  return out;
end $$;

-- 어떤 모양(새·예전·섞인 것)이 와도 새 모양으로 (값은 허용 범위로)
create or replace function public.mk_norm(m jsonb) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare schema jsonb; bare jsonb; out jsonb := '{}'::jsonb; cat text; cs jsonb; src jsonb;
begin
  select value into schema from catalog_meta where key = 'makeup_schema';
  select value into bare from catalog_meta where key = 'bare_makeup';
  m := coalesce(m, '{}'::jsonb);
  if jsonb_typeof(m) <> 'object' then m := '{}'::jsonb; end if;
  for cat, cs in select * from jsonb_each(schema) loop
    if jsonb_typeof(m->cat) = 'object' then src := m->cat;
    elsif m ? cat or m ? (cat || 'Color') then src := mk_from_flat(cat, m);
    else src := '{}'::jsonb; end if;
    out := out || jsonb_build_object(cat, mk_clean(coalesce(bare->cat, '{}'::jsonb) || src, cs, coalesce(bare->cat, '{}'::jsonb)));
  end loop;
  return out;
end $$;

-- 화장 결제: 바뀐 카테고리마다 makeup:<카테고리> + 특별 옵션 추가금 makeup:<카테고리>:<값>
-- 같은 값·지우기(remove_values)·맨얼굴로 되돌리기는 0
create or replace function public.eco_makeup(new_makeup jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; bare jsonb; dflt jsonb; remove jsonb; base jsonb; d jsonb; cat text; v jsonb;
        cost integer := 0; price integer; extra integer; free_brow boolean := false;
begin
  r := eco_row();
  -- 같은 사람이 동시에 여러 번 눌러도 한 번씩 차례로 (중복 차감 방지)
  perform 1 from player_economy where user_id = auth.uid() for update;
  r := eco_row();
  if new_makeup is null or jsonb_typeof(new_makeup) <> 'object' or pg_column_size(new_makeup) > 4000 then
    return jsonb_build_object('error', 'bad_value');
  end if;
  select value into bare from catalog_meta where key = 'bare_makeup';
  select value into dflt from catalog_meta where key = 'default_makeup';
  select value into remove from catalog_meta where key = 'remove_values';
  base := mk_norm(dflt || coalesce(r.makeup, '{}'::jsonb));
  d := mk_norm(base || new_makeup);
  for cat, v in select * from jsonb_each(d) loop
    continue when v = base->cat;
    continue when remove ? cat and v->>'shape' = remove->cat->>'shape';
    continue when v = bare->cat;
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
  if r.coins < cost then return jsonb_build_object('error', 'no_money', 'coins', r.coins, 'cost', cost); end if;
  update player_economy set coins = coins - cost, makeup = d, updated_at = now(),
    claims = case when free_brow then claims || '{"free:brow": true}'::jsonb else claims end
  where user_id = auth.uid();
  if cost > 0 then insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'makeup', 1, -cost); end if;
  return jsonb_build_object('ok', true, 'coins', r.coins - cost, 'makeup', d, 'cost', cost, 'free_brow_used', free_brow);
end $$;

-- ── 리본룸 방 아이템 보유 수 ──
-- 가진 수 = 시작 지급(catalog_meta.room_start) + room_items(산 것 − 판 것)
alter table public.player_economy add column if not exists room_items jsonb not null default '{}'::jsonb;

create or replace function public.room_owned(r player_economy, code text) returns integer
language sql stable security definer set search_path = public as $$
  select coalesce((select (value->>code)::int from catalog_meta where key = 'room_start'), 0)
       + coalesce((r.room_items->>code)::int, 0)
$$;
create or replace function public.room_placed(owner uuid, code text) returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from rooms rm, jsonb_array_elements(coalesce(rm.layout->'items', '[]'::jsonb)) e
  where rm.owner = room_placed.owner and e->>'id' = code
$$;

-- 사기: room: 은 보유 수 +qty (나머지는 예전 그대로)
create or replace function public.eco_buy(sku text, qty integer default 1, color text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; price integer; cost integer; item jsonb := null; cid text; acc text; code text;
begin
  r := eco_row();
  if qty is null or qty < 1 or qty > 99 then return jsonb_build_object('error', 'qty'); end if;
  select c.price into price from catalog c where c.sku = eco_buy.sku and c.kind = 'buy';
  if price is null then return jsonb_build_object('error', 'unknown_item'); end if;
  if sku like 'cloth:%' then qty := 1; end if;
  cost := price * qty;
  if r.coins < cost then return jsonb_build_object('error', 'no_money', 'coins', r.coins); end if;
  if sku like 'cloth:%' then
    cid := substr(sku, 7);
    acc := (select value->>cid from catalog_meta where key = 'acc_colors');
    if acc is not null and exists (select 1 from jsonb_array_elements(r.items) e where e->>'id' = cid) then
      return jsonb_build_object('error', 'owned');
    end if;
    item := jsonb_build_object('uid', r.next_uid, 'id', cid, 'color', coalesce(acc, eco_color(color, '#ffffff')));
    update player_economy set items = items || jsonb_build_array(item), next_uid = next_uid + 1 where user_id = auth.uid();
  elsif sku like 'room:%' then
    code := substr(sku, 6);
    update player_economy set room_items = room_items || jsonb_build_object(code, coalesce((room_items->>code)::int, 0) + qty)
    where user_id = auth.uid();
    item := jsonb_build_object('room', code, 'owned', room_owned(r, code) + qty);
  end if;
  update player_economy set coins = coins - cost, updated_at = now() where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), sku, qty, -cost);
  return jsonb_build_object('ok', true, 'coins', r.coins - cost, 'item', item);
end $$;

-- 팔기: roomsell: 은 '가진 수 − 방에 놓은 수' 안에서만. 물고기 하루 300 · 전체 하루 상한은 그대로
create or replace function public.eco_sell(sku text, qty integer default 1) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; price integer; gain integer; today integer; fish_today integer; code text; spare integer;
        kst date := (now() at time zone 'Asia/Seoul')::date;
begin
  r := eco_row();
  if qty is null or qty < 1 or qty > 999 then return jsonb_build_object('error', 'qty'); end if;
  select c.price into price from catalog c where c.sku = eco_sell.sku and c.kind = 'sell';
  if price is null then return jsonb_build_object('error', 'unknown_item'); end if;
  gain := price * qty;
  if sku like 'roomsell:%' then
    code := substr(sku, 10);
    spare := room_owned(r, code) - room_placed(auth.uid(), code);
    if spare < qty then return jsonb_build_object('error', 'not_owned', 'spare', greatest(0, spare)); end if;
  end if;
  if sku like 'fish:%' then
    fish_today := case when r.claims->>'fish_day' = kst::text then coalesce((r.claims->>'fish_today')::int, 0) else 0 end;
    if fish_today + gain > 300 then return jsonb_build_object('error', 'fish_cap', 'left', greatest(0, 300 - fish_today)); end if;
  end if;
  today := case when r.earned_day = current_date then r.earned_today else 0 end;
  if today + gain > eco_daily_cap() then return jsonb_build_object('error', 'daily_cap', 'left', greatest(0, eco_daily_cap() - today)); end if;
  if sku like 'fish:%' then
    update player_economy set claims = claims || jsonb_build_object('fish_day', kst, 'fish_today', fish_today + gain) where user_id = auth.uid();
  end if;
  if code is not null then
    update player_economy set room_items = room_items || jsonb_build_object(code, coalesce((room_items->>code)::int, 0) - qty)
    where user_id = auth.uid();
  end if;
  update player_economy set coins = coins + gain, earned_day = current_date, earned_today = today + gain, updated_at = now()
  where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), sku, qty, gain);
  return jsonb_build_object('ok', true, 'coins', r.coins + gain);
end $$;

-- 상태: 화장은 새 모양으로, 방 아이템 보유 수(시작 지급 포함) 추가
create or replace function public.eco_state() returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; owned jsonb;
begin
  r := eco_row();
  select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) into owned from (
    select k, sum(n)::int n from (
      select e.key k, e.value::text::int n from catalog_meta cm, jsonb_each(cm.value) e where cm.key = 'room_start'
      union all select e2.key, e2.value::text::int from jsonb_each(r.room_items) e2
    ) t group by k having sum(n) > 0
  ) s;
  return jsonb_build_object('coins', r.coins, 'body', r.body, 'makeup', mk_norm(r.makeup), 'items', r.items, 'room_items', owned,
    'claims', r.claims, 'earned_today', case when r.earned_day = current_date then r.earned_today else 0 end, 'cap', eco_daily_cap());
end $$;

-- 권한: 내부 도우미는 직접 못 부르게, 바깥 함수만 로그인한 사람에게
do $$ declare f text; begin
  foreach f in array array['mk_from_flat(text, jsonb)', 'mk_clean(jsonb, jsonb, jsonb)', 'mk_norm(jsonb)',
    'room_owned(player_economy, text)', 'room_placed(uuid, text)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array['eco_makeup(jsonb)', 'eco_buy(text, integer, text)', 'eco_sell(text, integer)', 'eco_state()'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
revoke update, insert, delete, truncate on public.player_economy from anon, authenticated;
