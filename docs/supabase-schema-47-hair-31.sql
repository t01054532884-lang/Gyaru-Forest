-- 💇 새 헤어 7종 가격 + 올림머리 사용자 새 머리 무료 1회 (기획 31, 제작자 12/14 확정, 개발 1팀)
-- ⚠️ 적용은 관리자팀 (파일만 만듦). schema-44 의 eco_body 를 그대로 옮기고 올림머리 무료 1회만 더함
-- 1) 가격표: hairstyle:hime 150 · high_pony 180 · side_wave 200 · two_side_up 180 · wolf 160 · mori_curl 220 · side_pony 160
--    (docs/supabase-catalog.sql 을 다시 적용해도 같음 — gen-catalog 로 다시 만들었음, updo 는 빠짐 = schema-46 내용 포함)
--    화면은 그림이 오기 전까지 새 헤어를 '🔒 준비 중' 으로 잠가 둠 → 가격표가 먼저 들어가도 살 수 없음
-- 2) eco_body: 지금 머리가 updo 이고 claims 에 'free:updo' 가 없으면, 다른 머리로 바꿀 때 헤어 값 0 + claims 'free:updo' 기록
--    (같이 바꾼 염색·피부 등은 원래 값). 돌려주는 값에 free_updo_used
-- 3) 에리카 저장 SQL(docs/supabase-erika-v1-apply.sql, 2팀)은 hairstyle:side_wave 가 가격표에 있어야 통과 → 이 파일 먼저

begin;

insert into public.catalog (sku, kind, price) values
  ('hairstyle:hime', 'body', 150),
  ('hairstyle:high_pony', 'body', 180),
  ('hairstyle:side_wave', 'body', 200),
  ('hairstyle:two_side_up', 'body', 180),
  ('hairstyle:wolf', 'body', 160),
  ('hairstyle:mori_curl', 'body', 220),
  ('hairstyle:side_pony', 'body', 160)
on conflict (sku) do update set kind = excluded.kind, price = excluded.price;
delete from public.catalog where sku = 'hairstyle:updo';

create or replace function public.eco_body(new_body jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; cost integer := 0; b jsonb; hs text; free boolean; k text; v text; free_updo boolean := false;
  parts constant jsonb := '{"eyes":["normal","clear","small","big","droopy","cat"],"nose":["dot","small","line","button","upturn","sharp"],"lips":["basic","small","full","heart","pout","smile"]}'::jsonb;
  defs constant jsonb := '{"eyes":"normal","nose":"dot","lips":"basic"}'::jsonb;
begin
  r := eco_row();
  if not (r.claims ? 'start') then return jsonb_build_object('error', 'not_started'); end if;
  free := exists (select 1 from eco_log l where l.user_id = auth.uid() and l.sku = 'start' and l.at > now() - interval '24 hours');
  b := r.body;
  if (new_body ? 'faceShape') and new_body->>'faceShape' is distinct from b->>'faceShape' then
    cost := cost + (select price from catalog where sku = 'body:faceShape'); b := b || jsonb_build_object('faceShape', new_body->>'faceShape'); end if;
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

commit;
notify pgrst, 'reload schema';

-- 확인: select sku, price from public.catalog where sku like 'hairstyle:%' order by price;  → 새 7종 + long·bob·twin·bun (updo 없음)
