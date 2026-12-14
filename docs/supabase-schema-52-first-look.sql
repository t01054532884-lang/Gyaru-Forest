-- schema-52 (초안 v2 · 개발 2팀 12/15 · 관리자팀 검토 뒤 적용): 처음 꾸민 모습을 서버에 넣기
--
-- 왜: 닉네임을 먼저 정하면(첫 화면에서 '나중에') syncEconomy 가 그때의 기본 몸·기본 옷 색으로 eco_start 를 해 둠.
--     그 뒤 '내 캐릭터 만들기'(옷장 kind 'first')로 고른 몸·시작 옷 3벌 색은 브라우저에만 바뀌어서
--     남에게는 계속 옛 모습, 본인도 새로고침하면 옛 모습으로 돌아감 (qa-b 테스트B 12/15 재현).
--
-- eco_first_look(new_body, outfit): 0💰, 계정마다 한 번(claims 'first_look')
--   쓸 수 있는 사람 (v2 — 관리자팀 12/15: 오래 쓴 사람의 공짜 몸 바꾸기 구멍 막기)
--     · eco_start 를 했고 (아니면 { error: 'not_started' } — 그땐 eco_start 가 지금 모습으로 시작하니 필요 없음)
--     · first_look 을 아직 안 썼고
--     · eco_log 에 몸 결제 기록(sku 'body' — eco_body 가 돈을 받을 때만 남김, schema-47 63줄)이 없고
--     · 지금 서버 몸이 eco_start 기본값 그대로 (피부 #f6c7a8 · 머리색 #ffe38a · long · round · 눈 normal · 코 dot · 입 basic)
--       ← eco_body 는 시작 24시간 무료 기간엔 eco_log 를 안 남기므로, '무료 기간에 이미 바꾼 사람'은 이걸로 걸러짐.
--         '나중에'를 누른 사람은 클라이언트 DEFAULT_LOOK(avatar.js)로 eco_start 하므로 정확히 이 값
--     셋 중 하나라도 아니면 { error: 'already' } (클라이언트는 조용히 넘어감)
--   · 몸: 피부·머리색은 eco_color 로 검사. 얼굴형·눈·코·입은 목록에 있는 값만(아니면 그 칸은 무시)
--   · 머리 모양: '처음 고르기'에 나오는 것만 — hime·high_pony(기획 31 first) + long·bob·twin·bun (ui.js kind 'first' 목록).
--     그 밖(새 헤어 5종·updo 등)이면 hairStyle 만 무시하고 나머지는 저장
--   · 시작 옷 3벌 색: outfit = { top:{uid,color}, bottom:{uid,color}, shoes:{uid,color} }
--     uid 가 그 옷(tee/skirt/boots) 중 가장 작은 uid(= eco_start 가 준 시작 옷)일 때만 색을 바꿈. 아니면 그 칸은 넘김
-- 시간 제한 없음 (하루 넘게 지나 처음 꾸미는 사람도 들어가게 — 관리자팀 12/15 동의)
-- 확인(적용 뒤): qa-b 테스트B 브라우저 저장 lookChosen=false → '내 캐릭터 만들기' 다시 → 새로고침 → A 가 본 B 얼굴(profile_look)

create or replace function public.eco_first_look(new_body jsonb, outfit jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; b jsonb; hs text; k text; v text; it jsonb; slot text; cid text; want int; first_uid int; col text;
  parts constant jsonb := '{"eyes":["normal","clear","small","big","droopy","cat"],"nose":["dot","small","line","button","upturn","sharp"],"lips":["basic","small","full","heart","pout","smile"],"faceShape":["round","oval","vline","square","long"]}'::jsonb;
  first_hair constant text[] := array['hime', 'high_pony', 'long', 'bob', 'twin', 'bun'];
  ids constant jsonb := '{"top":"tee","bottom":"skirt","shoes":"boots"}'::jsonb;
begin
  r := eco_row();
  if not (r.claims ? 'start') then return jsonb_build_object('error', 'not_started'); end if;
  if r.claims ? 'first_look' then return jsonb_build_object('error', 'already'); end if;
  if exists (select 1 from eco_log l where l.user_id = auth.uid() and l.sku = 'body') then return jsonb_build_object('error', 'already'); end if;
  if not (coalesce(r.body->>'skin', '#f6c7a8') = '#f6c7a8' and coalesce(r.body->>'hair', '#ffe38a') = '#ffe38a'
      and coalesce(r.body->>'hairStyle', 'long') = 'long' and coalesce(r.body->>'faceShape', 'round') = 'round'
      and coalesce(r.body->>'eyes', 'normal') = 'normal' and coalesce(r.body->>'nose', 'dot') = 'dot' and coalesce(r.body->>'lips', 'basic') = 'basic') then
    return jsonb_build_object('error', 'already');
  end if;

  -- 몸 (돈 없음)
  b := r.body;
  if new_body ? 'skin' then b := b || jsonb_build_object('skin', eco_color(new_body->>'skin', b->>'skin')); end if;
  if new_body ? 'hair' then b := b || jsonb_build_object('hair', eco_color(new_body->>'hair', b->>'hair')); end if;
  hs := new_body->>'hairStyle';
  if hs = any(first_hair) and exists (select 1 from catalog where sku = 'hairstyle:' || hs) then b := b || jsonb_build_object('hairStyle', hs); end if;
  foreach k in array array['faceShape', 'eyes', 'nose', 'lips'] loop
    v := new_body->>k;
    if v is not null and parts->k ? v then b := b || jsonb_build_object(k, v); end if;
  end loop;

  -- 시작 옷 3벌 색 (가장 작은 uid = 시작 옷만)
  it := r.items;
  foreach slot in array array['top', 'bottom', 'shoes'] loop
    cid := ids->>slot;
    want := nullif(outfit->slot->>'uid', '')::int;
    col := outfit->slot->>'color';
    if want is null or col is null then continue; end if;
    select min((e->>'uid')::int) into first_uid from jsonb_array_elements(it) e where e->>'id' = cid;
    if first_uid is null or first_uid <> want then continue; end if;
    select coalesce(jsonb_agg(case when (t.e->>'uid')::int = want then t.e || jsonb_build_object('color', eco_color(col, t.e->>'color')) else t.e end order by t.n), '[]'::jsonb)
      into it from jsonb_array_elements(it) with ordinality t(e, n);
  end loop;

  update player_economy set body = b, items = it, claims = claims || '{"first_look": true}'::jsonb, updated_at = now()
    where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'first_look', 1, 0);
  return eco_state();
end $$;

revoke execute on function public.eco_first_look(jsonb, jsonb) from public, anon;
grant execute on function public.eco_first_look(jsonb, jsonb) to authenticated;
