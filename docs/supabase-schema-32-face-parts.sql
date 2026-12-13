-- 👁️👃👄 얼굴 파츠 (기획 23 추가 2, 제작자 12/12): 눈 5(+12/13 또렷한 눈 clear) · 코 4 · 입술 5 — 외형 데이터 body.eyes · body.nose · body.lips
-- ⚠️ 아직 적용하지 않음 (제작자 확인 필요). 적용 순서: docs/supabase-catalog.sql (body:eyes·nose·lips 가격 줄) → 이 파일
-- 적용 전에도 화면은 안전: 그림이 없어 기본값만 고를 수 있고, 지금 eco_body 는 모르는 키를 그냥 무시함 (body 에 안 남음 → 기본으로 보임)
-- 값 목록은 src/avatar.js FACE_PARTS 와 같아야 함 (기본값: eyes normal · nose dot · lips basic)
-- 처음 만들기(eco_start)는 4개 키만 저장 → 처음 고른 파츠는 화면이 eco_start 뒤 eco_body 로 보냄(24시간 무료 기간이라 0💰)

create or replace function public.eco_body(new_body jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; cost integer := 0; b jsonb; hs text; free boolean; k text; v text;
  parts constant jsonb := '{"eyes":["normal","clear","small","big","droopy","cat"],"nose":["dot","small","line","button"],"lips":["basic","small","full","heart","pout","smile"]}'::jsonb;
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
