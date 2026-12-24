-- schema-71 (초안 · 개발 1팀 12/24 · 적용은 관리자팀): 프리미엄 얼굴형 4종 코인 600
--
-- 제작자 12/24: diva(글램 디바) · idol(아이돌 센터) · runway(런웨이) · catwalk(캣워크 뮤즈) = 코인 600
-- 화면은 새 아바타(?a51=1, test·qa·localhost)에서만 보이고, 서버 가격표에 faceshape:diva 가 600 으로 있을 때만 결제 버튼이 열림
-- (이 파일 적용 전에는 '곧 열려요' — 옛 eco_body 가 300 만 받는 일을 막음. 값은 src/avatar.js PREMIUM_FACE_PRICE 한 곳)
--
-- 1) 가격표: faceshape:diva · idol · runway · catwalk = 600 (kind 'body'). server/gen-catalog.mjs 에도 넣어서
--    docs/supabase-catalog.sql 을 다시 만들어 적용해도 같은 값이 남음
-- 2) eco_body: schema-47 그대로 + 얼굴형만 바뀜
--    · 허용 목록 round · oval · vline · square · long (body:faceShape 300) + 프리미엄 4종 (faceshape:<id> 600). 그 밖은 unknown_item
--    · 같은 얼굴로 다시 저장 = 바뀐 것 없음 → 0 (지금처럼 '다를 때만' 값을 받음)
--    · 이미 저장된 값이 목록 밖이어도, 같은 값을 그대로 보내면 검사하지 않음 → 다른 부위를 바꿀 때 막히지 않음
--    · 시작 24시간 무료 기간에도 프리미엄 얼굴형 값은 받음 (나머지는 지금처럼 0). 이때 free_period 는 false 로 돌려줌
--    · 가격표에 faceshape:<id> 가 없으면 not_for_sale
-- 3) eco_start: 처음 만드는 몸의 faceShape 를 기본 5종으로 제한 (그 밖·프리미엄은 round). schema-04 그대로 + 이 한 줄
--    (eco_first_look(schema-52)은 이미 faceShape 를 기본 5종만 받음 → 바꾸지 않음)
-- 다른 칸(피부·머리색·헤어·눈코입·올림머리 무료 1회)은 schema-47 과 한 글자도 다르지 않음

begin;

insert into public.catalog (sku, kind, price) values
  ('faceshape:diva', 'body', 600),
  ('faceshape:idol', 'body', 600),
  ('faceshape:runway', 'body', 600),
  ('faceshape:catwalk', 'body', 600)
on conflict (sku) do update set kind = excluded.kind, price = excluded.price;

create or replace function public.eco_body(new_body jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; cost integer := 0; b jsonb; hs text; free boolean; k text; v text; free_updo boolean := false;
  fs text; pcost integer := 0;
  parts constant jsonb := '{"eyes":["normal","clear","small","big","droopy","cat"],"nose":["dot","small","line","button","upturn","sharp"],"lips":["basic","small","full","heart","pout","smile"]}'::jsonb;
  defs constant jsonb := '{"eyes":"normal","nose":"dot","lips":"basic"}'::jsonb;
  face_basic constant text[] := array['round', 'oval', 'vline', 'square', 'long'];
  face_premium constant text[] := array['diva', 'idol', 'runway', 'catwalk'];
begin
  r := eco_row();
  if not (r.claims ? 'start') then return jsonb_build_object('error', 'not_started'); end if;
  free := exists (select 1 from eco_log l where l.user_id = auth.uid() and l.sku = 'start' and l.at > now() - interval '24 hours');
  b := r.body;
  -- 얼굴형: 바뀔 때만 검사 · 기본 5종 300 · 프리미엄 4종 600 (무료 기간에도 받음)
  fs := new_body->>'faceShape';
  if (new_body ? 'faceShape') and fs is distinct from b->>'faceShape' then
    if fs = any(face_basic) then
      cost := cost + (select price from catalog where sku = 'body:faceShape');
    elsif fs = any(face_premium) then
      pcost := (select price from catalog where sku = 'faceshape:' || fs);
      if pcost is null then return jsonb_build_object('error', 'not_for_sale'); end if;
    else
      return jsonb_build_object('error', 'unknown_item');
    end if;
    b := b || jsonb_build_object('faceShape', fs); end if;
  if (new_body ? 'skin') and eco_color(new_body->>'skin', b->>'skin') is distinct from b->>'skin' then
    cost := cost + (select price from catalog where sku = 'body:skin'); b := b || jsonb_build_object('skin', eco_color(new_body->>'skin', b->>'skin')); end if;
  if (new_body ? 'hair') and eco_color(new_body->>'hair', b->>'hair') is distinct from b->>'hair' then
    cost := cost + (select price from catalog where sku = 'body:hair'); b := b || jsonb_build_object('hair', eco_color(new_body->>'hair', b->>'hair')); end if;
  hs := new_body->>'hairStyle';
  if hs is not null and hs is distinct from b->>'hairStyle' then
    if not exists (select 1 from catalog where sku = 'hairstyle:' || hs) then return jsonb_build_object('error', 'unknown_item'); end if;
    -- 💇 올림머리(판매 끝)인 사람: 새 머리로 1번 무료 (claims 'free:updo')
    if b->>'hairStyle' = 'updo' and not (r.claims ? 'free:updo') then free_updo := true;
    else cost := cost + (select price from catalog where sku = 'hairstyle:' || hs); end if;
    b := b || jsonb_build_object('hairStyle', hs); end if;
  -- 얼굴 파츠: 목록에 있는 값만, 저장된 값(없으면 기본)과 다를 때만 값을 받음
  foreach k in array array['eyes', 'nose', 'lips'] loop
    v := new_body->>k;
    if v is not null and v is distinct from coalesce(b->>k, defs->>k) then
      if not (parts->k ? v) then return jsonb_build_object('error', 'unknown_item'); end if;
      cost := cost + (select price from catalog where sku = 'body:' || k); b := b || jsonb_build_object(k, v);
    end if;
  end loop;
  if free then cost := 0; end if;
  cost := cost + pcost; -- 💎 프리미엄 얼굴형은 무료 기간에도
  if cost = 0 then
    update player_economy set body = b, updated_at = now(),
      claims = case when free_updo then claims || '{"free:updo": true}'::jsonb else claims end where user_id = auth.uid();
    return jsonb_build_object('ok', true, 'coins', r.coins, 'body', b, 'cost', 0, 'free_period', free, 'free_updo_used', free_updo);
  end if;
  if r.coins < cost then return jsonb_build_object('error', 'no_money', 'coins', r.coins, 'cost', cost); end if;
  update player_economy set coins = coins - cost, body = b, updated_at = now(),
    claims = case when free_updo then claims || '{"free:updo": true}'::jsonb else claims end where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'body', 1, -cost);
  return jsonb_build_object('ok', true, 'coins', r.coins - cost, 'body', b, 'cost', cost, 'free_period', false, 'free_updo_used', free_updo);
end $$;

revoke execute on function public.eco_body(jsonb) from public, anon;
grant execute on function public.eco_body(jsonb) to authenticated;

-- eco_start: schema-04 그대로 + faceShape 는 기본 5종만 (프리미엄을 처음 만들 때 공짜로 넣지 못하게)
create or replace function public.eco_start(body jsonb, outfit jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; b jsonb; it jsonb := '[]'::jsonb; u integer;
begin
  r := eco_row();
  if r.claims ? 'start' then return jsonb_build_object('error', 'already'); end if;
  b := jsonb_build_object(
    'skin', eco_color(body->>'skin', '#f6c7a8'),
    'hair', eco_color(body->>'hair', '#ffe38a'),
    'hairStyle', case when exists (select 1 from catalog where sku = 'hairstyle:' || (body->>'hairStyle')) then body->>'hairStyle' else 'long' end,
    'faceShape', case when body->>'faceShape' = any(array['round', 'oval', 'vline', 'square', 'long']) then body->>'faceShape' else 'round' end);
  u := r.next_uid;
  it := jsonb_build_array(
    jsonb_build_object('uid', u, 'id', 'tee', 'color', eco_color(outfit->>'top', '#ff7fbf')),
    jsonb_build_object('uid', u + 1, 'id', 'skirt', 'color', eco_color(outfit->>'bottom', '#ffffff')),
    jsonb_build_object('uid', u + 2, 'id', 'boots', 'color', eco_color(outfit->>'shoes', '#ff7fbf')));
  update player_economy set body = b, items = items || it, next_uid = u + 3,
    makeup = (select value from catalog_meta where key = 'default_makeup'),
    claims = claims || '{"start": true}'::jsonb, updated_at = now()
  where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'start', 1, 0);
  return eco_state();
end $$;

revoke execute on function public.eco_start(jsonb, jsonb) from public, anon;
grant execute on function public.eco_start(jsonb, jsonb) to authenticated;

commit;
notify pgrst, 'reload schema';

-- 확인: select sku, price from public.catalog where sku like 'faceshape:%' or sku = 'body:faceShape' order by sku;  → faceshape 4개 600 · body:faceShape 300


-- ───────────────────────────────────────────────────────────────────────────
-- 🧪 시험 (적용 뒤 SQL 편집기에서 따로 실행 · 마지막 rollback 이라 아무것도 남지 않음)
--   가짜 사용자 3명을 만들어 auth.uid() 를 그 사람으로 두고 부름. 실패하면 exception, 통과하면 notice 'PASS …'
--   (실제 테스트 계정은 쓰지 않음)
-- ───────────────────────────────────────────────────────────────────────────
/*
begin;
do $$
declare u1 uuid := gen_random_uuid(); u2 uuid := gen_random_uuid(); u3 uuid := gen_random_uuid(); res jsonb; bd jsonb;
begin
  insert into auth.users (id, aud, role, email) values
    (u1, 'authenticated', 'authenticated', 't71a@example.invalid'),
    (u2, 'authenticated', 'authenticated', 't71b@example.invalid'),
    (u3, 'authenticated', 'authenticated', 't71c@example.invalid');
  insert into public.profiles (id, nickname) values (u1, '점검얼굴71a'), (u2, '점검얼굴71b'), (u3, '점검얼굴71c') on conflict (id) do nothing;
  insert into public.player_economy (user_id, coins, body, claims) values
    (u1, 1000, '{"skin":"#f6c7a8","hair":"#ffe38a","hairStyle":"long","faceShape":"round"}', '{"start":true}'),
    (u2, 100, '{"skin":"#f6c7a8","hair":"#ffe38a","hairStyle":"long","faceShape":"round"}', '{"start":true}')
  on conflict (user_id) do update set coins = excluded.coins, body = excluded.body, claims = excluded.claims;

  -- 사용자 1 (무료 기간 아님 · 1000)
  perform set_config('request.jwt.claims', json_build_object('sub', u1, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', u1::text, true);

  res := eco_body('{"faceShape":"diva"}');           -- ① 프리미엄 600
  if (res->>'cost')::int <> 600 or (res->>'coins')::int <> 400 then raise exception 'FAIL ① diva 600: %', res; end if;
  raise notice 'PASS ① 프리미엄 diva 600 → 남은 400';

  res := eco_body('{"faceShape":"diva","skin":"#f6c7a8"}'); -- ② 같은 얼굴 다시 저장 = 0
  if (res->>'cost')::int <> 0 or res ? 'error' then raise exception 'FAIL ② 같은 얼굴 0: %', res; end if;
  raise notice 'PASS ② 같은 얼굴 다시 저장 0';

  res := eco_body('{"faceShape":"oval"}');           -- ③ 일반 300
  if (res->>'cost')::int <> 300 or (res->>'coins')::int <> 100 then raise exception 'FAIL ③ 일반 300: %', res; end if;
  raise notice 'PASS ③ 일반 oval 300 → 남은 100';

  res := eco_body('{"faceShape":"alien"}');          -- ④ 목록 밖 거절
  if res->>'error' is distinct from 'unknown_item' then raise exception 'FAIL ④ 목록 밖: %', res; end if;
  raise notice 'PASS ④ 목록 밖 alien → unknown_item';

  res := eco_body('{"faceShape":"idol"}');           -- ⑤ 잔액 부족 (100 < 600)
  if res->>'error' is distinct from 'no_money' or (res->>'cost')::int <> 600 then raise exception 'FAIL ⑤ 잔액 부족: %', res; end if;
  raise notice 'PASS ⑤ 100코인으로 idol → no_money (600)';

  -- ⑥ 저장된 값이 목록 밖인 사람도 같은 값 그대로 보내면 다른 부위는 바뀜
  update player_economy set coins = 1000, body = body || '{"faceShape":"weird"}' where user_id = u1;
  res := eco_body('{"faceShape":"weird","skin":"#e0a47a"}');
  if res ? 'error' or (res->>'cost')::int <> (select price from catalog where sku = 'body:skin') then raise exception 'FAIL ⑥ 목록 밖 저장값: %', res; end if;
  raise notice 'PASS ⑥ 저장값 weird 그대로 + 피부만 → 피부 값만';

  -- ⑦ 무료 기간(시작 24시간): 프리미엄은 600 받고, 일반은 0
  insert into eco_log (user_id, sku, qty, delta) values (u1, 'start', 1, 0);
  update player_economy set coins = 1000 where user_id = u1;
  res := eco_body('{"faceShape":"runway"}');
  if (res->>'cost')::int <> 600 or (res->>'free_period')::boolean then raise exception 'FAIL ⑦ 무료 기간 프리미엄: %', res; end if;
  res := eco_body('{"faceShape":"square"}');
  if (res->>'cost')::int <> 0 or not (res->>'free_period')::boolean then raise exception 'FAIL ⑦ 무료 기간 일반: %', res; end if;
  raise notice 'PASS ⑦ 무료 기간: 프리미엄 600 · 일반 0';

  -- ⑧ 무료 고르기 거절: eco_first_look 로 프리미엄 → 저장 안 됨 (round 그대로)
  perform set_config('request.jwt.claims', json_build_object('sub', u2, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', u2::text, true);
  perform eco_first_look('{"faceShape":"catwalk"}', '{}');
  select body into bd from player_economy where user_id = u2;
  if bd->>'faceShape' is distinct from 'round' then raise exception 'FAIL ⑧ first_look 프리미엄: %', bd; end if;
  raise notice 'PASS ⑧ eco_first_look catwalk → round 그대로';

  -- ⑨ 처음 만들기 거절: eco_start 로 프리미엄 → round
  perform set_config('request.jwt.claims', json_build_object('sub', u3, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', u3::text, true);
  perform eco_start('{"faceShape":"diva"}', '{}');
  select body into bd from player_economy where user_id = u3;
  if bd->>'faceShape' is distinct from 'round' then raise exception 'FAIL ⑨ eco_start 프리미엄: %', bd; end if;
  raise notice 'PASS ⑨ eco_start diva → round';
end $$;
rollback;
*/
