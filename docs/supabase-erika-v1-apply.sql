-- 🎀 에리카 차림 한 번 저장 (개발 2팀 12/14 — 관리자팀 요청 · 기획 28번 2장 erika_v1)
-- ⚠️ 적용은 관리자팀. admin_set_official_look 함수가 생기기 전 '한 번만 돌리는' SQL이에요.
-- 값은 src/erikaCoord.js 의 ERIKA_V1 에서 그대로 뽑았어요 (node 로 생성 — 손으로 고치면 카드와 어긋나요)
--
-- ⚠️ 먼저: 가격표에 hairstyle:side_wave 가 있어야 해요 (없으면 이 SQL이 멈춤 — side_wave 등 기획 31 머리는 schema-47 을 먼저 적용)
--
-- 하는 일 (공식 계정 profiles.is_official 딱 한 명 — 0명이거나 2명 이상이면 멈춤)
--   1) player_economy.body ← skin·hair·hairStyle·faceShape (다른 body 키는 그대로 둠)
--   2) player_economy.makeup ← erika_v1 화장 전부 (클라이언트 normalizeMakeup 모양 = catalog_meta default_makeup 과 같은 모양)
--   3) player_economy.items ← 옷 6개, eco_buy 와 같은 모양 {uid, id, color}
--        · 이미 같은 id 가 있으면 새로 안 넣고 그 uid 를 씀 (다시 돌려도 중복 없음)
--        · 새로 넣을 땐 next_uid 부터 번호를 주고 next_uid 를 올림 (eco_buy 와 같음)
--        · color = acc_colors 에 있으면 그 색, 없으면 '#ffffff' — 에리카 카드는 색 없이 원래 그림 색으로 그려서
--          (카드에서 사도 color 를 안 보내 서버가 '#ffffff' 로 저장) 산 사람 옷과 에리카 옷 색이 똑같아요
--   4) saves.data.wear ← 칸마다 그 uid (top·bottom 은 null: 원피스를 입으니까). 다른 wear 칸·data 는 그대로
--   5) eco_log 에 'admin:erika_v1' 0원 한 줄 (이미 있으면 안 넣음 — 기록용)
--   돈(coins)·해금·eco_log 의 구매 기록은 건드리지 않아요
--
-- ❄️ 겨울 옷 판단 (velvet_party·buckle_boots — 클라이언트에서 12/15~1/6 에만 판매)
--   · 지금(12/14) 넣어도 돼요. '판매 중인 아이템만' 규칙은 사는 쪽(코디 카드 [한 번에 사기])에서 지켜요:
--     카드가 시즌 밖이면 "❄️ 겨울 시즌(12/15~1/6)에 팔아요" 로 보여 주고 사기 목록에서 빼요. 하루 일찍 보이는 것뿐이에요.
--   · 서버 catalog 는 겨울 옷도 1년 내내 cloth:<id> 로 있어서(gen-catalog.mjs) 이 SQL 은 catalog 확인만 해요.
--   · ⚠️ 1/7 부터는 다시 '안 파는 옷'이 돼요. 그 전에 에리카 차림을 바꿔 주세요 (이 파일을 고쳐서 다시 돌리거나 admin_set_official_look).
--   · 하루도 일찍 보이면 안 된다면: 12/15 에 돌려 주세요. 결과는 똑같아요.
--
-- 주의: 공식 계정으로 게임에 접속하면 클라이언트 save_progress 가 saves.data 를 통째로 덮어써서 wear 가 바뀔 수 있어요.
--       (그 기기 로컬 세이브의 wear 가 들어가요) 에리카 계정으로 접속했다면 이 파일을 한 번 더 돌려 주세요.
-- 🧪 2팀 시험: PGlite(로컬 Postgres)에 가짜 표를 만들어 두 번 돌림 → 두 번 결과 같음 · 있던 옷(chain_bag)은 그 uid 재사용 · 공식 계정 2명이면 멈춤
begin;

do $$
declare
  off uuid; n integer; e player_economy; d jsonb;
  want jsonb := '{"dress":"velvet_party","legs":"fishnet","shoes":"buckle_boots","hand":"chain_bag","acc":"tiara_heart","neck":"pearl_necklace"}'::jsonb;
  body_v jsonb := '{"skin":"#e0a47a","hair":"#fff3c4","hairStyle":"side_wave","faceShape":"vline"}'::jsonb;
  makeup_v jsonb := '{"lens":{"shape":"big_glow","color":"#a8742a","big":"xl","ring":"dark"},"shadow":{"shape":"grad3","color":"#ff9ec4","amount":80,"dir":"tail","pearl":"sparkle"},"liner":{"shape":"gyaru","color":"#1f1a1d","weight":"bold"},"lashes":{"shape":"gyarufull","lower":"dolllow"},"brow":{"shape":"gyaru","color":"#b0703f","amount":100,"size":1,"pos":1,"texture":"powder","fade":false},"blush":{"shape":"yopparai","color":"#ff9ec4","amount":100,"area":"m"},"lip":{"shape":"glossy","color":"#ff6fb5","amount":100,"over":"o1","inner":"deep","gloss":"gglitter"},"aegyo":{"shape":"line","amount":100},"highlight":{"shape":"all","amount":100},"nose":{"shape":"gyarunose","amount":100},"contour":{"shape":"both","amount":100},"foundation":{"shape":"dewy"},"mole":{"shape":"under"},"glitter":{"shape":"on","color":"#ffe58a","where":"undereye"},"jewel":{"shape":"rhinestone_line"},"nail":{"shape":"stiletto","color":"#ff3d7f","art":"rhinestone","len":"long","artc":"gold"},"piercing":{"shape":"ear_triple","face":"noface"}}'::jsonb;
  k text; cid text; u integer; acc text; wear jsonb := '{"top": null, "bottom": null}'::jsonb;
begin
  select count(*) into n from profiles where is_official;
  if n <> 1 then raise exception '공식 계정이 % 명이에요 (1명이어야 해요)', n; end if;
  select id into off from profiles where is_official;
  -- 옷이 가격표에 있는지 (없으면 멈춤)
  for k, cid in select * from jsonb_each_text(want) loop
    if not exists (select 1 from catalog where sku = 'cloth:' || cid and kind = 'buy') then raise exception '가격표에 없는 옷: %', cid; end if;
  end loop;
  if not exists (select 1 from catalog where sku = 'hairstyle:' || (body_v->>'hairStyle')) then raise exception '가격표에 없는 머리: %', body_v->>'hairStyle'; end if;

  select * into e from player_economy where user_id = off for update;
  if e.user_id is null then raise exception '공식 계정 player_economy 가 없어요 (한 번 접속해서 캐릭터를 만든 뒤 돌려 주세요)'; end if;

  -- 옷 6개: 있으면 그 uid, 없으면 새로
  for k, cid in select * from jsonb_each_text(want) loop
    select (i->>'uid')::integer into u from jsonb_array_elements(coalesce(e.items, '[]'::jsonb)) i where i->>'id' = cid order by (i->>'uid')::integer limit 1;
    if u is null then
      acc := (select value->>cid from catalog_meta where key = 'acc_colors');
      u := e.next_uid;
      e.items := coalesce(e.items, '[]'::jsonb) || jsonb_build_array(jsonb_build_object('uid', u, 'id', cid, 'color', coalesce(acc, '#ffffff')));
      e.next_uid := e.next_uid + 1;
    end if;
    wear := wear || jsonb_build_object(k, u);
    u := null;
  end loop;

  update player_economy
     set body = coalesce(body, '{}'::jsonb) || body_v, makeup = makeup_v, items = e.items, next_uid = e.next_uid, updated_at = now()
   where user_id = off;

  -- 입은 옷 (saves.data.wear) — 다른 칸·data 는 그대로
  select data into d from saves where user_id = off;
  d := coalesce(d, '{}'::jsonb);
  d := jsonb_set(d, '{wear}', coalesce(d->'wear', '{}'::jsonb) || wear, true);
  insert into saves (user_id, data, updated_at) values (off, d, now())
    on conflict (user_id) do update set data = excluded.data, updated_at = now();

  insert into eco_log (user_id, sku, qty, delta)
    select off, 'admin:erika_v1', 1, 0 where not exists (select 1 from eco_log where user_id = off and sku = 'admin:erika_v1');
end $$;

commit;

-- ✅ 확인 (SQL 편집기는 auth.uid() 가 없어서 profile_look 이 null 을 줘요 → 아래 첫 줄은 운영자로 로그인한 화면/세션에서,
--    또는 set local role authenticated + request.jwt.claims 로 운영자 uid 를 넣고 돌려요)
-- select public.profile_look((select id from profiles where is_official));
--   기대: hairStyle 'side_wave' · faceShape 'vline' · dress velvet_party · legs fishnet · shoes buckle_boots · hand chain_bag · acc tiara_heart · neck pearl_necklace · top/bottom null
-- 로그인 없이 볼 때 (같은 내용을 표로):
select p.nickname, e.body, e.makeup->'lens' as lens,
       (select jsonb_object_agg(w.key, (select i->>'id' from jsonb_array_elements(e.items) i where (i->>'uid') = w.value::text))
          from jsonb_each(s.data->'wear') w) as wearing
  from profiles p join player_economy e on e.user_id = p.id left join saves s on s.user_id = p.id
 where p.is_official;
