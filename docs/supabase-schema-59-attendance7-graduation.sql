-- schema-59 (초안 · 개발 1팀 12/18 · 관리자팀 검토 + 제작자 확인 뒤 적용): 📅 7일 출석판 · 🎁 튜토리얼 졸업 선물 (기획 45번 3장 · 2-2)
--
-- 보상 숫자는 모두 catalog_meta 표에 있어요 → 제작자 답(기획 45번 7장 질문 1·3·4)이 오면 SQL 함수는 그대로 두고 표만 바꾸면 돼요.
--   'att7_table'  = { "new": [1~7일 보상], "base": [1~7일 보상] }  보상 = { coins, boosts, room: {코드: 개수}, cloth: {id, color} }
--   'grad_gift'   = { coins, boosts, picks: { 옷 id: 색 } }
--
-- 📅 claim_attendance7()  — 접속하면 뜨는 출석 창의 [도장 찍기]
--   · 하루 1번(한국 날짜) · 놓친 날이 있어도 이어짐(누적형, 질문 2) · 7칸 채우면 다음 판 · 1바퀴 = 신규 판(new), 2바퀴~ = 기본 판(base)
--   · 저장: player_economy.claims 의 att7_day(0~6, 찍은 칸 수) · att7_round(1~) · att7_last(날짜)
--   · ☕ 옛 출석 claim_attendance(att_last/att_streak)·🌞 오늘 첫 활동(att_last)과 **다른 칸** → 서로 안 막음
--   · 기존 유저도 1칸·신규 판부터 (질문 3 — '아니오'면 아래 0번 줄로 기존 유저를 2바퀴로)
-- 🎁 claim_graduation(pick)  — 튜토리얼 ④ 졸업 선물 [받기]
--   · 1계정 1번 (claims 'first:tutorial_done') · pick = 신입 갸루 세트 옷 id 하나 (이미 가진 옷이면 그 옷 값만큼 💰)
--   · 기획서는 claim_first('tutorial_done') 이었지만, 옷 고르기 인자·영양제가 있어서 함수를 따로 만들었어요 (claim_first 는 그대로)
--   · 튜토리얼을 끝냈는지는 서버가 알 수 없음(화면 상태) → 1계정 1번만 막음. 게스트 계정을 새로 만들어 반복해도 계정 사이에 코인을 옮길 길이 없어서 영향 작음
--
-- 확인한 사실 (1팀)
--   · 🌱 씨앗은 서버에 '가진 개수'가 없어요(심을 때 💰로 삼, 데이지 4💰) → 출석표의 '씨앗 5'는 💰20 으로 바꿔 넣었어요 (질문: 그대로 💰 / 씨앗 무료권 새로 만들기)
--   · 7일째 '출석 한정 옷'은 그림(46번)이 아직 없어서 표의 cloth 를 null 로 두었어요 → 그림·상품 id 가 정해지면 'att7_table' new[6].cloth 만 채우면 돼요
--   · 신입 세트 색: 호피 티 = 무늬 고정(#ffffff 로 저장, 상점과 같음) · 플리츠 미니 = 핫핑크 #ff3d9a · 하트 티아라 = 실버 #cfd3dc (schema-53 cloth_colors 안의 색)
--   · if 조건 안에 case 를 쓸 땐 (case … end) 괄호 (schema-58 교훈)

begin;

-- ── 0) 보상 표 (제안값 — 기획 45번 2-2 · 3-2) ──
insert into public.catalog_meta (key, value) values ('att7_table', '{
  "new": [
    {"coins": 100},
    {"boosts": 2},
    {"coins": 150},
    {"room": {"FUR_Cushion_Flower_A": 1}},
    {"coins": 200},
    {"boosts": 2, "coins": 20},
    {"coins": 300, "cloth": null}
  ],
  "base": [
    {"coins": 80},
    {"boosts": 1},
    {"coins": 100},
    {"coins": 20},
    {"coins": 120},
    {"boosts": 2},
    {"coins": 300}
  ]
}'::jsonb)
on conflict (key) do nothing;

insert into public.catalog_meta (key, value) values ('grad_gift', '{
  "coins": 300,
  "boosts": 2,
  "picks": {"leopard_tee": "#ffffff", "pleats": "#ff3d9a", "tiara_heart": "#cfd3dc"}
}'::jsonb)
on conflict (key) do nothing;

-- ── 1) 보상 하나 주기 (안에서만 씀) — 돌려줌: 실제로 준 것 { coins, boosts, room, cloth, cloth_coins } ──
create or replace function public.reward_grant(uid uuid, rw jsonb, why text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; c integer := 0; b integer := 0; g jsonb; k text; n integer; cid text; col text; item jsonb := null; price integer;
        res jsonb := '{}'::jsonb;
begin
  select * into r from player_economy where user_id = uid for update;
  if r is null then return jsonb_build_object('error', 'login'); end if;
  c := greatest(coalesce((rw->>'coins')::int, 0), 0);
  b := greatest(coalesce((rw->>'boosts')::int, 0), 0);
  g := r.garden;
  if b > 0 then
    g := g_today(r.garden);
    g := g || jsonb_build_object('boosts', g_int(g, 'boosts') + b);
  end if;
  -- 🎀 방 소품
  if jsonb_typeof(rw->'room') = 'object' then
    for k, n in select e.key, greatest(coalesce(e.value::text::int, 0), 0) from jsonb_each(rw->'room') e loop
      if n > 0 then
        update player_economy set room_items = room_items || jsonb_build_object(k, coalesce((room_items->>k)::int, 0) + n) where user_id = uid;
      end if;
    end loop;
    res := res || jsonb_build_object('room', rw->'room');
  end if;
  -- 👗 옷 (이미 같은 옷·색이 있으면 그 옷 값만큼 💰)
  if jsonb_typeof(rw->'cloth') = 'object' then
    cid := rw->'cloth'->>'id';
    col := eco_color(rw->'cloth'->>'color', '#ffffff');
    if exists (select 1 from jsonb_array_elements(r.items) e where e->>'id' = cid and lower(coalesce(e->>'color', '#ffffff')) = lower(col)) then
      select ct.price into price from catalog ct where ct.sku = 'cloth:' || cid;
      c := c + coalesce(price, 0);
      res := res || jsonb_build_object('cloth_coins', coalesce(price, 0));
    else
      item := jsonb_build_object('uid', r.next_uid, 'id', cid, 'color', col);
      update player_economy set items = items || jsonb_build_array(item), next_uid = next_uid + 1 where user_id = uid;
      res := res || jsonb_build_object('cloth', item);
    end if;
  end if;
  update player_economy set coins = coins + c, garden = g, updated_at = now() where user_id = uid;
  insert into eco_log (user_id, sku, qty, delta) values (uid, why, 1, c);
  return res || jsonb_build_object('coins', c, 'boosts', b);
end $$;
revoke execute on function public.reward_grant(uuid, jsonb, text) from public, anon, authenticated;

-- ── 2) 📅 7일 출석판 ──
create or replace function public.claim_attendance7() returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; today date := kst_today(); d integer; rnd integer; tbl jsonb; rw jsonb; got jsonb; nd integer; nr integer;
begin
  r := eco_row();
  perform 1 from player_economy where user_id = auth.uid() for update;
  select * into r from player_economy where user_id = auth.uid();
  d := coalesce((r.claims->>'att7_day')::int, 0);
  rnd := greatest(coalesce((r.claims->>'att7_round')::int, 1), 1);
  if r.claims->>'att7_last' = today::text then
    return jsonb_build_object('error', 'already', 'day', d, 'round', rnd);
  end if;
  select value into tbl from catalog_meta where key = 'att7_table';
  if tbl is null then return jsonb_build_object('error', 'not_ready'); end if;
  rw := (case when rnd = 1 then tbl->'new' else tbl->'base' end)->d; -- d = 이번에 찍을 칸(0~6)
  if rw is null then return jsonb_build_object('error', 'not_ready'); end if;
  got := reward_grant(auth.uid(), rw, 'att7:' || rnd || ':' || (d + 1));
  if got ? 'error' then return got; end if;
  nd := d + 1;
  nr := rnd;
  if nd >= 7 then nd := 0; nr := rnd + 1; end if; -- 7칸 다 찍으면 다음 판
  update player_economy set claims = claims || jsonb_build_object('att7_day', nd, 'att7_round', nr, 'att7_last', today), updated_at = now()
  where user_id = auth.uid();
  return jsonb_build_object('ok', true, 'stamped', d + 1, 'round', rnd, 'reward', got,
    'next_day', nd, 'next_round', nr, 'coins', (select coins from player_economy where user_id = auth.uid()));
end $$;

-- 출석판 보기 (창 그리기용 — 표·내 칸·오늘 찍었는지 + 졸업 선물 표·받았는지)
create or replace function public.attendance7_state() returns jsonb
language plpgsql security definer set search_path = public as $$ -- eco_row() 가 줄을 만들 수 있어서 stable 아님
declare r player_economy; tbl jsonb; rnd integer;
begin
  r := eco_row();
  select value into tbl from catalog_meta where key = 'att7_table';
  rnd := greatest(coalesce((r.claims->>'att7_round')::int, 1), 1);
  return jsonb_build_object('day', coalesce((r.claims->>'att7_day')::int, 0), 'round', rnd,
    'today_done', coalesce(r.claims->>'att7_last' = kst_today()::text, false),
    'table', (case when rnd = 1 then tbl->'new' else tbl->'base' end), 'kind', (case when rnd = 1 then 'new' else 'base' end),
    'grad', (select value from catalog_meta where key = 'grad_gift'), 'grad_done', r.claims ? 'first:tutorial_done'); -- 🎁 졸업 선물 창도 이걸로
end $$;

-- ── 3) 🎁 졸업 선물 ──
create or replace function public.claim_graduation(pick text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; gg jsonb; col text; got jsonb;
begin
  r := eco_row();
  perform 1 from player_economy where user_id = auth.uid() for update;
  select * into r from player_economy where user_id = auth.uid();
  if r.claims ? 'first:tutorial_done' then return jsonb_build_object('error', 'already'); end if;
  select value into gg from catalog_meta where key = 'grad_gift';
  if gg is null then return jsonb_build_object('error', 'not_ready'); end if;
  col := gg->'picks'->>pick;
  if col is null then return jsonb_build_object('error', 'bad_value'); end if;
  got := reward_grant(auth.uid(), jsonb_build_object('coins', gg->'coins', 'boosts', gg->'boosts',
    'cloth', jsonb_build_object('id', pick, 'color', col)), 'first:tutorial_done');
  if got ? 'error' then return got; end if;
  update player_economy set claims = claims || '{"first:tutorial_done": true}'::jsonb, updated_at = now() where user_id = auth.uid();
  return jsonb_build_object('ok', true, 'reward', got, 'coins', (select coins from player_economy where user_id = auth.uid()));
end $$;

revoke execute on function public.claim_attendance7() from public, anon;
grant execute on function public.claim_attendance7() to authenticated;
revoke execute on function public.attendance7_state() from public, anon;
grant execute on function public.attendance7_state() to authenticated;
revoke execute on function public.claim_graduation(text) from public, anon;
grant execute on function public.claim_graduation(text) to authenticated;

-- (질문 3 이 '아니오'일 때만 — 기존 유저는 신규 판 없이 기본 판부터) 적용 전에 주석 풀기
-- update public.player_economy set claims = claims || '{"att7_round": 2}'::jsonb where not (claims ? 'att7_round') and created_at < now();

commit;

-- 확인 (점검 계정)
-- select attendance7_state();                 -- { day: 0, round: 1, today_done: false, table: [...7], kind: 'new' }
-- select claim_attendance7();                 -- { ok, stamped: 1, round: 1, reward: { coins: 100, boosts: 0 }, next_day: 1 }
-- select claim_attendance7();                 -- 같은 날 다시 → { error: already, day: 1 }
-- select claim_graduation('pleats');          -- { ok, reward: { coins: 300, boosts: 2, cloth: {uid, id: pleats, color: #ff3d9a} } }
-- select claim_graduation('leopard_tee');     -- 두 번째 → { error: already }
-- select claim_graduation('nope');            -- (새 계정) { error: bad_value }
-- select sku, delta from eco_log where user_id = auth.uid() and (sku like 'att7:%' or sku = 'first:tutorial_done') order by at desc limit 5;
