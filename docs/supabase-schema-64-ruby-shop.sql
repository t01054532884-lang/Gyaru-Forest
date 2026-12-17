-- 💎 schema-64 루비 상점 서버 초안 (기획 47번 · 관리자팀 12/18 · 개발 1팀) — ⚠️ 적용은 관리자팀 검토 뒤에
-- 루비 값: 💎1 = 100원 = 💰1,000 (47번 7-1)
--   · 방 고급 테마 💎49 (코인 💰20,000 그대로) · 방 넓히기 1단계 💎49 / 2단계 💎99
--   · 루비 전용 상품(ruby_shop): 소품 💎10~30 · 의류 💎20~30(1.0.4) · 말풍선 💎10~20 — 값은 catalog_meta 'ruby_shop' 한 곳
--
-- 바꾸는 것
--   1) theme_owned.source 에 'ruby' 추가
--   2) catalog_meta 'theme_ruby' = 테마별 루비 값 (지금 고급 테마 3개 모두 49)
--   3) eco_buy_theme(id, pay default 'coin') — 가든 테마(schema-51 garden_buy_theme)와 같은 모양. pay 없으면 코인 (옛 화면 그대로 동작)
--      · 루비는 고급 테마만 (코인 테마 💰2,000 은 루비 값 없음 → not_for_sale)
--      · 옛 1인자 함수 eco_buy_theme(text) 는 지움 (둘 다 있으면 eco_buy_theme('x') 가 어느 쪽인지 몰라 오류)
--   4) eco_room_expand(step, pay) — 'ruby_not_ready' 를 빼고 루비 칸을 이어 붙임 (schema-41 의 소품 보호 1)~7) 그대로)
--   5) ruby_shop_buy(sku, color, pattern) — 루비 전용 상품. 'room:<코드>' 소품 · 'cloth:<id>' 옷(색·무늬) · 'bubble:<id>' 말풍선(표가 아직 없어 not_ready)
--   6) eco_buy(코인)는 손대지 않음 — 루비 전용 상품은 catalog(kind 'buy')에 넣지 않으니 코인으로는 못 삼
--
-- 차감은 _ruby_spend(schema-50) 한 곳에서만. 루비가 모자라면 아무것도 안 바뀜 (no_ruby)
--
-- ❓ 관리자팀 · 제작자 선택: 유료 · 무료 루비 중 어느 쪽을 먼저 쓸까요?
--   A. 무료 먼저 (지금 _ruby_spend 그대로 · 이 파일은 A로 씀)
--      · 좋은 점: 쿠폰 · 출석으로 받은 루비를 먼저 써서 사용자가 이해하기 쉬움. 유료 루비가 오래 남아 '쓰지 않은 유료 루비 7일 환불'이 잘 맞음
--      · 아쉬운 점: 남은 유료 루비(환불 가능 금액)가 더 오래 쌓여 있음 (정산상 선수금이 큼)
--   B. 유료 먼저
--      · 좋은 점: 결제한 루비가 빨리 '사용됨'이 되어 매출 인식 · 환불 대상이 줄어듦
--      · 아쉬운 점: 쿠폰 루비가 계속 남아 '왜 무료 루비가 안 줄지?' 문의가 생길 수 있음
--   → B를 고르면 맨 아래 [선택 B] 블록의 주석을 풀어 함께 적용하면 돼요 (_ruby_spend 하나만 바뀜 — 다른 함수는 그대로)
--
-- 선행: schema-04(catalog · eco_row · eco_log) · 23/42/43(theme_owned · theme_has · eco_buy_theme) · 41(eco_room_expand) · 50(_ruby_spend · ruby_ledger) · 62(cloth_patterns)

begin;

-- ── 1) theme_owned.source 'ruby' ──
alter table public.theme_owned drop constraint if exists theme_owned_source_check;
alter table public.theme_owned add constraint theme_owned_source_check check (source in ('coin', 'ruby', 'season', 'attendance', 'cash', 'grant', 'legacy_free'));

-- ── 2) 루비 값 표 ──
insert into public.catalog_meta (key, value) values
  ('theme_ruby', '{"black_gyaru": 49, "white_xmas": 49, "neon_gyaru": 49}'::jsonb),
  ('room_expand_ruby', '{"1": 49, "2": 99}'::jsonb),
  -- 루비 전용 상품: sku → 루비 값. 상품이 정해지면 여기에 넣음 (지금은 비어 있음 = 아무것도 안 팖)
  --   예) {"room:PROP_Ruby_Vanity_A": 20, "cloth:ruby_corset": 25, "bubble:heart_neon": 15}
  ('ruby_shop', '{}'::jsonb)
on conflict (key) do update set value = excluded.value;

-- ── 3) 방 테마 사기: pay = 'coin' | 'ruby' ──
drop function if exists public.eco_buy_theme(text);
create or replace function public.eco_buy_theme(id text, pay text default 'coin') returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; v_price integer; v_kind text; v_bonus jsonb; v_items jsonb; v_code text; v_ruby integer; v_res jsonb;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if id is null or id !~ '^[a-z0-9_]{1,40}$' then return jsonb_build_object('error', 'not_for_sale'); end if;
  pay := coalesce(pay, 'coin');
  if pay not in ('coin', 'ruby') then return jsonb_build_object('error', 'bad_pay'); end if;
  if theme_has(auth.uid(), id) then return jsonb_build_object('error', 'owned'); end if;
  select c.price, c.kind into v_price, v_kind from catalog c where c.sku = 'theme:' || id and c.kind in ('theme', 'premium');
  if v_price is null or v_price <= 0 then return jsonb_build_object('error', 'not_for_sale'); end if;
  if pay = 'ruby' then
    if v_kind <> 'premium' then return jsonb_build_object('error', 'not_for_sale'); end if; -- 루비는 고급 테마만
    select (cm.value ->> id)::int into v_ruby from catalog_meta cm where cm.key = 'theme_ruby';
    if v_ruby is null or v_ruby <= 0 then return jsonb_build_object('error', 'not_for_sale'); end if;
  end if;
  v_bonus := '[]'::jsonb;
  if v_kind = 'premium' then
    select coalesce(cm.value -> id, '[]'::jsonb) into v_bonus from catalog_meta cm where cm.key = 'theme_bonus';
    v_bonus := coalesce(v_bonus, '[]'::jsonb);
    if jsonb_typeof(v_bonus) <> 'array' or jsonb_array_length(v_bonus) = 0 then return jsonb_build_object('error', 'not_for_sale'); end if;
  end if;
  r := eco_row(); -- 행 잠금 (두 번 눌러도 한 번만)
  if theme_has(auth.uid(), id) then return jsonb_build_object('error', 'owned'); end if;
  if pay = 'coin' and r.coins < v_price then return jsonb_build_object('error', 'no_money', 'coins', r.coins, 'price', v_price); end if;
  if pay = 'ruby' then
    v_res := _ruby_spend(auth.uid(), v_ruby, 'theme:' || id); -- 모자라면 아무것도 안 바꾸고 no_ruby
    if v_res ? 'error' then return v_res; end if;
  end if;
  v_items := coalesce(r.room_items, '{}'::jsonb);
  for v_code in select jsonb_array_elements_text(v_bonus) loop
    v_items := jsonb_set(v_items, array[v_code], to_jsonb(coalesce((v_items ->> v_code)::int, 0) + 1));
  end loop;
  update player_economy set coins = coins - (case when pay = 'coin' then v_price else 0 end), room_items = v_items, updated_at = now() where user_id = auth.uid();
  insert into theme_owned (user_id, theme, source) values (auth.uid(), id, pay);
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'theme:' || id || (case when pay = 'ruby' then ':ruby' else '' end), 1, case when pay = 'coin' then -v_price else 0 end);
  for v_code in select jsonb_array_elements_text(v_bonus) loop
    insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'bonus:' || v_code, 1, 0);
  end loop;
  return jsonb_build_object('ok', true, 'theme', id, 'pay', pay, 'coins', r.coins - (case when pay = 'coin' then v_price else 0 end), 'bonus', v_bonus,
    'ruby', case when pay = 'ruby' then v_res -> 'ruby' else null end);
end $$;

-- ── 4) 방 넓히기: 루비 칸 이어 붙이기 (schema-41 그대로 + 루비) ──
create or replace function public.eco_room_expand(step integer, pay text default 'coin') returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  r player_economy;
  cur_size smallint; new_size smallint; need_size smallint;
  lay jsonb; ver integer; price integer; v_ruby integer; v_have integer; v_res jsonb;
  n_before integer; n_after integer; ids_before jsonb; ids_after jsonb;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if step not in (1, 2) then return jsonb_build_object('error', 'wrong_step'); end if;
  pay := coalesce(pay, 'coin');
  if pay not in ('coin', 'ruby') then return jsonb_build_object('error', 'bad_pay'); end if;
  need_size := case step when 1 then 8 else 10 end;
  new_size := case step when 1 then 10 else 12 end;
  price := case step when 1 then 49000 else 99000 end;
  if pay = 'ruby' then
    select (cm.value ->> step::text)::int into v_ruby from catalog_meta cm where cm.key = 'room_expand_ruby';
    if v_ruby is null or v_ruby <= 0 then return jsonb_build_object('error', 'not_for_sale'); end if;
  end if;

  -- 2) 잠금: 방 → 돈 순서
  insert into rooms (owner) values (auth.uid()) on conflict do nothing;
  select room_size, layout, version into cur_size, lay, ver from rooms where owner = auth.uid() for update;
  if cur_size is distinct from need_size then
    return jsonb_build_object('error', case when cur_size >= new_size then 'already' else 'wrong_step' end, 'size', cur_size);
  end if;
  r := eco_row();

  -- 3) 결제 확인 (아무것도 바꾸기 전에)
  if pay = 'coin' and r.coins < price then return jsonb_build_object('error', 'no_money', 'coins', r.coins, 'price', price); end if;
  if pay = 'ruby' then
    select ruby_free + ruby_paid into v_have from player_economy where user_id = auth.uid();
    if coalesce(v_have, 0) < v_ruby then return jsonb_build_object('error', 'no_ruby', 'ruby', coalesce(v_have, 0), 'price', v_ruby); end if;
  end if;

  -- 4) 백업 (price = 코인이면 코인 값, 루비면 루비 값)
  n_before := coalesce(jsonb_array_length(lay->'items'), 0);
  select coalesce(jsonb_agg(e->>'id' order by e->>'id'), '[]'::jsonb) into ids_before from jsonb_array_elements(coalesce(lay->'items', '[]'::jsonb)) e;
  insert into room_expand_backup (owner, from_size, to_size, layout, version, pay, price)
    values (auth.uid(), cur_size, new_size, lay, ver, pay, case when pay = 'ruby' then v_ruby else price end);

  -- 5) 크기만 바꿈
  update rooms set room_size = new_size, version = ver + 1, updated_at = now() where owner = auth.uid();

  -- 6) 검증
  select coalesce(jsonb_array_length(layout->'items'), 0), room_size into n_after, cur_size from rooms where owner = auth.uid();
  select coalesce(jsonb_agg(e->>'id' order by e->>'id'), '[]'::jsonb) into ids_after
    from rooms, jsonb_array_elements(coalesce(rooms.layout->'items', '[]'::jsonb)) e where rooms.owner = auth.uid();
  if n_after <> n_before or ids_after <> ids_before or cur_size <> new_size then
    raise exception 'room_expand_verify_failed';
  end if;

  -- 7) 차감 + 기록
  if pay = 'ruby' then
    v_res := _ruby_spend(auth.uid(), v_ruby, 'room_expand:' || new_size);
    if v_res ? 'error' then raise exception 'room_expand_ruby_failed %', v_res; end if; -- 3)에서 확인했지만 혹시 모르면 전부 취소
    insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'room_expand:' || new_size || ':ruby', 1, 0);
    return jsonb_build_object('ok', true, 'size', new_size, 'version', ver + 1, 'coins', r.coins, 'ruby', v_res -> 'ruby', 'items', n_after);
  end if;
  update player_economy set coins = coins - price, updated_at = now() where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'room_expand:' || new_size, 1, -price);
  return jsonb_build_object('ok', true, 'size', new_size, 'version', ver + 1, 'coins', r.coins - price, 'items', n_after);
end $$;

-- ── 5) 루비 전용 상품 ──
--   room:<코드>  → room_items 에 1개 (소품함)
--   cloth:<id>   → items 에 옷 1벌 (색은 cloth_colors 안에서, 무늬는 cloth_patterns 안에서 · 이미 가진 색·무늬면 owned)
--   bubble:<id>  → 말풍선 소유 표가 아직 없어서 not_ready (표가 생기면 이 칸만 이어 붙임)
create or replace function public.ruby_shop_buy(sku text, color text default null, pattern text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; v_ruby integer; v_res jsonb; v_item jsonb := null; v_cid text; v_code text;
        v_allowed jsonb; v_col text; v_pat text := nullif(pattern, ''); v_acc text;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if sku is null or sku !~ '^(room|cloth|bubble):[A-Za-z0-9_]{1,60}$' then return jsonb_build_object('error', 'not_for_sale'); end if;
  select (cm.value ->> sku)::int into v_ruby from catalog_meta cm where cm.key = 'ruby_shop';
  if v_ruby is null or v_ruby <= 0 then return jsonb_build_object('error', 'not_for_sale'); end if;
  if sku like 'bubble:%' then return jsonb_build_object('error', 'not_ready'); end if;
  if v_pat is not null and sku not like 'cloth:%' then return jsonb_build_object('error', 'pattern'); end if;
  r := eco_row(); -- 행 잠금
  if sku like 'cloth:%' then
    v_cid := substr(sku, 7);
    if v_pat is not null then
      v_allowed := (select value -> v_cid from catalog_meta where key = 'cloth_patterns');
      if v_allowed is null or not exists (select 1 from jsonb_array_elements_text(v_allowed) a where a = v_pat) then
        return jsonb_build_object('error', 'pattern');
      end if;
      if exists (select 1 from jsonb_array_elements(r.items) e where e->>'id' = v_cid and e->>'pattern' = v_pat) then
        return jsonb_build_object('error', 'owned');
      end if;
      v_item := jsonb_build_object('uid', r.next_uid, 'id', v_cid, 'color', '#ffffff', 'pattern', v_pat);
    else
      v_acc := (select value ->> v_cid from catalog_meta where key = 'acc_colors');
      v_col := coalesce(v_acc, eco_color(color, '#ffffff'));
      v_allowed := (select value -> v_cid from catalog_meta where key = 'cloth_colors');
      if v_acc is null and v_allowed is not null
         and not exists (select 1 from jsonb_array_elements_text(v_allowed) a where lower(a) = v_col) then
        return jsonb_build_object('error', 'color');
      end if;
      if exists (select 1 from jsonb_array_elements(r.items) e where e->>'id' = v_cid and lower(e->>'color') = v_col and coalesce(e->>'pattern', '') = '') then
        return jsonb_build_object('error', 'owned');
      end if;
      v_item := jsonb_build_object('uid', r.next_uid, 'id', v_cid, 'color', v_col);
    end if;
  end if;
  v_res := _ruby_spend(auth.uid(), v_ruby, sku || coalesce(':' || v_pat, ''));
  if v_res ? 'error' then return v_res; end if;
  if v_cid is not null then
    update player_economy set items = items || jsonb_build_array(v_item), next_uid = next_uid + 1, updated_at = now() where user_id = auth.uid();
  else
    v_code := substr(sku, 6);
    update player_economy set room_items = room_items || jsonb_build_object(v_code, coalesce((room_items ->> v_code)::int, 0) + 1), updated_at = now()
      where user_id = auth.uid();
    v_item := jsonb_build_object('room', v_code, 'owned', coalesce((r.room_items ->> v_code)::int, 0) + 1);
  end if;
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), sku || coalesce(':' || v_pat, '') || ':ruby', 1, 0);
  return jsonb_build_object('ok', true, 'ruby', v_res -> 'ruby', 'item', v_item);
end $$;

-- ── 루비 값 보기 (화면이 버튼에 값 띄울 때) ──
create or replace function public.ruby_prices() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'theme', (select value from catalog_meta where key = 'theme_ruby'),
    'room_expand', (select value from catalog_meta where key = 'room_expand_ruby'),
    'shop', (select value from catalog_meta where key = 'ruby_shop'))
$$;

-- ── 권한 ──
do $$ declare f text; begin
  foreach f in array array['eco_buy_theme(text, text)', 'eco_room_expand(integer, text)', 'ruby_shop_buy(text, text, text)', 'ruby_prices()'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

commit;
notify pgrst, 'reload schema';

-- ── [선택 B] 유료 루비 먼저 쓰기 — B를 고르면 아래 주석을 풀어 같이 적용 ──
-- create or replace function public._ruby_spend(uid uuid, amount integer, what text) returns jsonb
-- language plpgsql security definer set search_path = public as $$
-- declare r record; f integer; p integer;
-- begin
--   if amount is null or amount <= 0 then return jsonb_build_object('error', 'bad_amount'); end if;
--   select ruby_free, ruby_paid into r from player_economy where user_id = uid for update;
--   if not found then return jsonb_build_object('error', 'no_economy'); end if;
--   if r.ruby_free + r.ruby_paid < amount then
--     return jsonb_build_object('error', 'no_ruby', 'ruby', r.ruby_free + r.ruby_paid, 'price', amount);
--   end if;
--   p := least(r.ruby_paid, amount);
--   f := amount - p;
--   update player_economy set ruby_free = ruby_free - f, ruby_paid = ruby_paid - p, updated_at = now() where user_id = uid;
--   insert into ruby_ledger (user_id, free_delta, paid_delta, source, ref) values (uid, -f, -p, 'spend', what);
--   return jsonb_build_object('ok', true, 'ruby', r.ruby_free + r.ruby_paid - amount);
-- end $$;
-- revoke execute on function public._ruby_spend(uuid, integer, text) from public, anon, authenticated;

-- 확인 (테스트 계정 — 닉네임 '점검…'):
--   select ruby_prices();
--   select eco_buy_theme('black_gyaru', 'ruby');        -- 루비 −49, theme_owned source 'ruby', 보너스 소품 5개
--   select eco_buy_theme('black_gyaru');                -- 이미 가짐 → owned
--   select eco_room_expand(1, 'ruby');                  -- 루비 −49, 8→10
--   select free_delta, paid_delta, ref from ruby_ledger where user_id = '<테스트 uid>' order by id desc limit 5;
