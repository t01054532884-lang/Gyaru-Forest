-- schema-52 (초안 · 개발 2팀 12/15 · 관리자팀 검토 뒤 적용): 처음 꾸민 모습을 서버에 넣기
--
-- 왜: 닉네임을 먼저 정하면(첫 화면에서 '나중에') syncEconomy 가 그때의 기본 몸·기본 옷 색으로 eco_start 를 해 둠.
--     그 뒤 '내 캐릭터 만들기'(옷장 kind 'first')로 고른 몸·시작 옷 3벌 색은 브라우저에만 바뀌어서
--     남에게는 계속 옛 모습, 본인도 새로고침하면 옛 모습으로 돌아감 (qa-b 테스트B 12/15 재현).
--
-- eco_first_look(new_body, outfit): 계정마다 한 번만(claims 'first_look'), 0💰
--   · 몸: eco_body 와 같은 검사(색·머리 모양 가격표·얼굴 파츠 목록)인데 돈은 안 받음
--     (eco_body 를 쓰면 '나중에'를 누르고 하루 넘게 지나 꾸민 사람은 돈이 빠짐 → 따로 둠)
--   · 시작 옷 3벌 색: outfit = { top:{uid,color}, bottom:{uid,color}, shoes:{uid,color} }
--     uid 가 그 옷(tee/skirt/boots) 중 가장 작은 uid(= eco_start 가 준 시작 옷)일 때만 색을 바꿈. 아니면 그 칸은 그냥 넘김
--   · 이미 썼으면 { error: 'already' } (클라이언트는 조용히 넘어감)
--   · eco_start 전이면 { error: 'not_started' } (그때는 eco_start 가 지금 모습으로 시작하니 필요 없음)
-- 확인(적용 뒤): qa-b 같은 새 계정 → 닉네임 먼저 → 모습 나중에 → 새로고침 → 다른 계정의 profile_look(owner) 가 새 모습

create or replace function public.eco_first_look(new_body jsonb, outfit jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; b jsonb; hs text; k text; v text; it jsonb; slot text; cid text; want int; first_uid int; col text;
  parts constant jsonb := '{"eyes":["normal","clear","small","big","droopy","cat"],"nose":["dot","small","line","button","upturn","sharp"],"lips":["basic","small","full","heart","pout","smile"]}'::jsonb;
  ids constant jsonb := '{"top":"tee","bottom":"skirt","shoes":"boots"}'::jsonb;
begin
  r := eco_row();
  if not (r.claims ? 'start') then return jsonb_build_object('error', 'not_started'); end if;
  if r.claims ? 'first_look' then return jsonb_build_object('error', 'already'); end if;

  -- 몸 (eco_body 와 같은 검사, 돈 없음)
  b := r.body;
  if new_body ? 'faceShape' and length(new_body->>'faceShape') between 1 and 20 then b := b || jsonb_build_object('faceShape', new_body->>'faceShape'); end if;
  if new_body ? 'skin' then b := b || jsonb_build_object('skin', eco_color(new_body->>'skin', b->>'skin')); end if;
  if new_body ? 'hair' then b := b || jsonb_build_object('hair', eco_color(new_body->>'hair', b->>'hair')); end if;
  hs := new_body->>'hairStyle';
  if hs is not null and hs is distinct from b->>'hairStyle' then
    if not exists (select 1 from catalog where sku = 'hairstyle:' || hs) then return jsonb_build_object('error', 'unknown_item'); end if;
    b := b || jsonb_build_object('hairStyle', hs);
  end if;
  foreach k in array array['eyes', 'nose', 'lips'] loop
    v := new_body->>k;
    if v is not null then
      if not (parts->k ? v) then return jsonb_build_object('error', 'unknown_item'); end if;
      b := b || jsonb_build_object(k, v);
    end if;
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
