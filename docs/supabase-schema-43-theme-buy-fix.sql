-- 🛠 schema-42 eco_buy_theme 고치기 (개발 1팀 2026-12-14)
-- 오류: ERROR 42702 column reference "items" is ambiguous
--   함수 변수 items 가 player_economy.items 칸과 이름이 겹쳐서 고급 테마 구매가 전부 실패함 (실패 시 전체 되돌림 — 코인·테마 그대로)
-- 고침: 함수 안 변수를 전부 v_ 로 시작하게 바꿈 (v_price · v_kind · v_bonus · v_items · v_code). 동작은 schema-42 와 같음
-- 선행: schema-42 · catalog.sql (theme_bonus) — 적용은 관리자팀

begin;

create or replace function public.eco_buy_theme(id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; v_price integer; v_kind text; v_bonus jsonb; v_items jsonb; v_code text;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if id is null or id !~ '^[a-z0-9_]{1,40}$' then return jsonb_build_object('error', 'not_for_sale'); end if;
  if theme_has(auth.uid(), id) then return jsonb_build_object('error', 'owned'); end if;
  select c.price, c.kind into v_price, v_kind from catalog c where c.sku = 'theme:' || id and c.kind in ('theme', 'premium');
  if v_price is null or v_price <= 0 then return jsonb_build_object('error', 'not_for_sale'); end if;
  v_bonus := '[]'::jsonb;
  if v_kind = 'premium' then
    select coalesce(cm.value -> id, '[]'::jsonb) into v_bonus from catalog_meta cm where cm.key = 'theme_bonus';
    v_bonus := coalesce(v_bonus, '[]'::jsonb);
    -- 보너스 소품이 준비 안 된 고급 테마는 팔지 않음 (기획 30번: 소품 없이 팔지 않기)
    if jsonb_typeof(v_bonus) <> 'array' or jsonb_array_length(v_bonus) = 0 then return jsonb_build_object('error', 'not_for_sale'); end if;
  end if;
  r := eco_row(); -- 행 잠금 (동시에 두 번 눌러도 한 번만)
  if theme_has(auth.uid(), id) then return jsonb_build_object('error', 'owned'); end if; -- 잠금 기다리는 사이 먼저 산 경우
  if r.coins < v_price then return jsonb_build_object('error', 'no_money', 'coins', r.coins, 'price', v_price); end if;
  v_items := coalesce(r.room_items, '{}'::jsonb);
  for v_code in select jsonb_array_elements_text(v_bonus) loop
    v_items := jsonb_set(v_items, array[v_code], to_jsonb(coalesce((v_items ->> v_code)::int, 0) + 1));
  end loop;
  update player_economy set coins = coins - v_price, room_items = v_items, updated_at = now() where user_id = auth.uid();
  insert into theme_owned (user_id, theme, source) values (auth.uid(), id, 'coin');
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'theme:' || id, 1, -v_price);
  for v_code in select jsonb_array_elements_text(v_bonus) loop
    insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'bonus:' || v_code, 1, 0);
  end loop;
  return jsonb_build_object('ok', true, 'theme', id, 'coins', r.coins - v_price, 'bonus', v_bonus);
end $$;

revoke all on function public.eco_buy_theme(text) from public, anon;
grant execute on function public.eco_buy_theme(text) to authenticated;

commit;
notify pgrst, 'reload schema';

-- 확인 (테스트 계정으로 고급 테마 구매 후):
--   select coins, room_items from player_economy where user_id = '<테스트 uid>';   -- 코인 −20,000, 보너스 코드 5개 각 +1
--   select sku, delta from eco_log where user_id = '<테스트 uid>' order by at desc limit 6;  -- theme:<id> 1줄 + bonus:<코드> 5줄
