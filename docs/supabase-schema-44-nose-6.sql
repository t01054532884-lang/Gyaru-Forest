-- 👃 코 6종 (25번 새 그림, 개발 1팀 2026-12-14): eco_body 의 코 목록에 upturn(들린 코) · sharp(오똑 코) 추가
-- ⚠️ 적용은 관리자팀 (파일만 만듦). schema-32 의 eco_body 를 그대로 옮기고 코 목록 한 줄만 바꿈
-- 적용 전: 화면에서 새 코 2종을 고르면 서버가 unknown_item 으로 막음 (점·작은·동글·콧날 코는 지금도 됨)
-- 값 목록은 src/avatar.js FACE_PARTS.nose 와 같아야 함

begin;

create or replace function public.eco_body(new_body jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; cost integer := 0; b jsonb; hs text; free boolean; k text; v text;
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
    cost := cost + (select price from catalog where sku = 'hairstyle:' || hs); b := b || jsonb_build_object('hairStyle', hs); end if;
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
    update player_economy set body = b, updated_at = now() where user_id = auth.uid();
    return jsonb_build_object('ok', true, 'coins', r.coins, 'body', b, 'cost', 0, 'free_period', free);
  end if;
  if r.coins < cost then return jsonb_build_object('error', 'no_money', 'coins', r.coins, 'cost', cost); end if;
  update player_economy set coins = coins - cost, body = b, updated_at = now() where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'body', 1, -cost);
  return jsonb_build_object('ok', true, 'coins', r.coins - cost, 'body', b, 'cost', cost, 'free_period', false);
end $$;

revoke execute on function public.eco_body(jsonb) from public, anon;
grant execute on function public.eco_body(jsonb) to authenticated;

commit;
notify pgrst, 'reload schema';
