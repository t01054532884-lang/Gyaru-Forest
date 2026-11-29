-- 갸루의 숲 2-1 서버 저장: 돈·유료 꾸미기·옷은 서버 함수로만 바뀐다.
-- 순서: 이 파일 → docs/supabase-catalog.sql (가격표, node server/gen-catalog.mjs 로 생성)
-- 원칙: 가격은 서버 가격표(catalog)가 정한다. 클라이언트가 보낸 가격은 믿지 않는다.

-- ── 가격표 ──
create table if not exists public.catalog (
  sku text primary key,             -- 예: seed:carrot, cloth:heart_tee, crop:corn, makeup:lip
  kind text not null check (kind in ('buy', 'sell', 'body', 'makeup')),
  price integer not null check (price >= 0)
);
create table if not exists public.catalog_meta (key text primary key, value jsonb not null);
alter table public.catalog enable row level security;
alter table public.catalog_meta enable row level security;
create policy "가격표 공개 읽기" on public.catalog for select using (true);
create policy "가격표 설정 공개 읽기" on public.catalog_meta for select using (true);
revoke insert, update, delete, truncate, trigger, references on public.catalog, public.catalog_meta from anon, authenticated;

-- ── 돈 기록 (나중에 이상한 돈 흐름 찾기용) ──
create table if not exists public.eco_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles on delete cascade,
  sku text not null,
  qty integer not null,
  delta integer not null,
  at timestamptz not null default now()
);
create index if not exists eco_log_user_idx on public.eco_log (user_id, at desc);
alter table public.eco_log enable row level security;
create policy "내 돈 기록 보기" on public.eco_log for select using (auth.uid() = user_id);
revoke insert, update, delete, truncate, trigger, references on public.eco_log from anon, authenticated;

-- ── player_economy 보강 ──
alter table public.player_economy add column if not exists claims jsonb not null default '{}'::jsonb; -- 시작 선물·퀘스트 보상 받은 것
alter table public.player_economy add column if not exists next_uid integer not null default 1;
alter table public.player_economy add column if not exists earned_day date;
alter table public.player_economy add column if not exists earned_today integer not null default 0;

-- 하루에 NPC에게 팔아서 벌 수 있는 최대 금액 (정상 플레이로는 닿기 어려운 값, 조작 피해 상한)
create or replace function public.eco_daily_cap() returns integer language sql immutable as $$ select 8000 $$;

create or replace function public.eco_row() returns public.player_economy
language plpgsql security definer set search_path = public as $$
declare r player_economy;
begin
  if auth.uid() is null then raise exception 'login'; end if;
  insert into player_economy (user_id) values (auth.uid()) on conflict do nothing;
  select * into r from player_economy where user_id = auth.uid() for update;
  return r;
end $$;

-- 지금 내 경제 상태
create or replace function public.eco_state() returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy;
begin
  r := eco_row();
  return jsonb_build_object('coins', r.coins, 'body', r.body, 'makeup', r.makeup, 'items', r.items,
    'claims', r.claims, 'earned_today', case when r.earned_day = current_date then r.earned_today else 0 end, 'cap', eco_daily_cap());
end $$;

-- 색 값 검사
create or replace function public.eco_color(c text, fallback text) returns text language sql immutable as $$
  select case when c ~ '^#[0-9a-fA-F]{6}$' then lower(c) else fallback end
$$;

-- 처음 캐릭터 완성: 몸(얼굴형·피부·머리) 확정 + 기본 옷 3벌 (한 번만, 무료)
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
    'faceShape', coalesce(nullif(body->>'faceShape', ''), 'round'));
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

-- 사기: 가격은 가격표에서. 옷·액세서리는 가방에 넣어 줌, 나머지(씨앗·묘목·닭 등)는 돈만 빼고 기록
create or replace function public.eco_buy(sku text, qty integer default 1, color text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; price integer; cost integer; item jsonb := null; cid text; acc text;
begin
  r := eco_row();
  if qty is null or qty < 1 or qty > 99 then return jsonb_build_object('error', 'qty'); end if;
  select c.price into price from catalog c where c.sku = eco_buy.sku and c.kind = 'buy';
  if price is null then return jsonb_build_object('error', 'unknown_item'); end if;
  if sku like 'cloth:%' then qty := 1; end if;
  cost := price * qty;
  if r.coins < cost then return jsonb_build_object('error', 'no_money', 'coins', r.coins); end if;
  if sku like 'cloth:%' then
    cid := substr(sku, 7);
    acc := (select value->>cid from catalog_meta where key = 'acc_colors');
    if acc is not null and exists (select 1 from jsonb_array_elements(r.items) e where e->>'id' = cid) then
      return jsonb_build_object('error', 'owned');
    end if;
    item := jsonb_build_object('uid', r.next_uid, 'id', cid, 'color', coalesce(acc, eco_color(color, '#ffffff')));
    update player_economy set items = items || jsonb_build_array(item), next_uid = next_uid + 1 where user_id = auth.uid();
  end if;
  update player_economy set coins = coins - cost, updated_at = now() where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), sku, qty, -cost);
  return jsonb_build_object('ok', true, 'coins', r.coins - cost, 'item', item);
end $$;

-- 팔기: 매입가는 가격표에서, 하루 상한까지만
create or replace function public.eco_sell(sku text, qty integer default 1) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; price integer; gain integer; today integer;
begin
  r := eco_row();
  if qty is null or qty < 1 or qty > 999 then return jsonb_build_object('error', 'qty'); end if;
  select c.price into price from catalog c where c.sku = eco_sell.sku and c.kind = 'sell';
  if price is null then return jsonb_build_object('error', 'unknown_item'); end if;
  gain := price * qty;
  today := case when r.earned_day = current_date then r.earned_today else 0 end;
  if today + gain > eco_daily_cap() then return jsonb_build_object('error', 'daily_cap', 'left', greatest(0, eco_daily_cap() - today)); end if;
  update player_economy set coins = coins + gain, earned_day = current_date, earned_today = today + gain, updated_at = now()
  where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), sku, qty, gain);
  return jsonb_build_object('ok', true, 'coins', r.coins + gain);
end $$;

-- 퀘스트 보상 (한 번만). 보상 내용은 서버가 정함
create or replace function public.eco_quest(qid text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; coins_add integer; reward text; item jsonb;
begin
  r := eco_row();
  if r.claims ? ('quest:' || qid) then return jsonb_build_object('error', 'already'); end if;
  if qid = 'q1' then coins_add := 150; reward := 'heart';
  elsif qid = 'q2' then coins_add := 300; reward := 'flower';
  else return jsonb_build_object('error', 'unknown_quest'); end if;
  item := jsonb_build_object('uid', r.next_uid, 'id', reward, 'color', (select value->>reward from catalog_meta where key = 'acc_colors'));
  update player_economy set coins = coins + coins_add, items = items || jsonb_build_array(item), next_uid = next_uid + 1,
    claims = claims || jsonb_build_object('quest:' || qid, true), updated_at = now()
  where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'quest:' || qid, 1, coins_add);
  return jsonb_build_object('ok', true, 'coins', r.coins + coins_add, 'item', item);
end $$;

-- 뷰티 거리 시술 (얼굴형·피부·염색·헤어스타일): 바뀐 것만 가격표대로
create or replace function public.eco_body(new_body jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; cost integer := 0; b jsonb; hs text;
begin
  r := eco_row();
  if not (r.claims ? 'start') then return jsonb_build_object('error', 'not_started'); end if;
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
  if cost = 0 then return jsonb_build_object('ok', true, 'coins', r.coins, 'body', b); end if;
  if r.coins < cost then return jsonb_build_object('error', 'no_money', 'coins', r.coins, 'cost', cost); end if;
  update player_economy set coins = coins - cost, body = b, updated_at = now() where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'body', 1, -cost);
  return jsonb_build_object('ok', true, 'coins', r.coins - cost, 'body', b, 'cost', cost);
end $$;

-- 세라 메이크업: 바뀐 카테고리 수만큼 결제. 지우기·맨얼굴로 되돌리기는 무료 (face.js usedCosmetics와 같은 규칙)
create or replace function public.eco_makeup(new_makeup jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; fields jsonb; bare jsonb; dflt jsonb; remove jsonb; base jsonb; m jsonb; cat text; keys jsonb;
        changed boolean; removal boolean; tobare boolean; k text; cost integer := 0; price integer;
begin
  r := eco_row();
  select value into fields from catalog_meta where key = 'makeup_fields';
  select value into bare from catalog_meta where key = 'bare_makeup';
  select value into dflt from catalog_meta where key = 'default_makeup';
  select value into remove from catalog_meta where key = 'remove_values';
  base := dflt || coalesce(r.makeup, '{}'::jsonb);
  m := base;
  for cat, keys in select * from jsonb_each(fields) loop
    changed := false; tobare := true;
    for k in select jsonb_array_elements_text(keys) loop
      if new_makeup ? k then
        if length(new_makeup->>k) > 20 then return jsonb_build_object('error', 'bad_value'); end if;
        m := m || jsonb_build_object(k, new_makeup->k);
      end if;
      if m->k is distinct from base->k then changed := true; end if;
      if m->k is distinct from bare->k then tobare := false; end if;
    end loop;
    removal := exists (select 1 from jsonb_array_elements_text(keys) kk where remove ? kk and m->>kk = remove->>kk);
    if changed and not removal and not tobare then
      select c.price into price from catalog c where c.sku = 'makeup:' || cat;
      cost := cost + coalesce(price, 0);
    end if;
  end loop;
  if r.coins < cost then return jsonb_build_object('error', 'no_money', 'coins', r.coins, 'cost', cost); end if;
  update player_economy set coins = coins - cost, makeup = m, updated_at = now() where user_id = auth.uid();
  if cost > 0 then insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'makeup', 1, -cost); end if;
  return jsonb_build_object('ok', true, 'coins', r.coins - cost, 'makeup', m, 'cost', cost);
end $$;

-- 진행 저장 (밭·위치·퀘스트·튜토리얼 등, 돈·유료 항목은 빼고 저장)
create or replace function public.save_progress(data jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if pg_column_size(data) > 200000 then return jsonb_build_object('error', 'too_big'); end if;
  insert into saves (user_id, data, updated_at)
  values (auth.uid(), data - 'coins' - 'look' - 'makeup' - 'items' - 'unlocked', now())
  on conflict (user_id) do update set data = excluded.data, updated_at = now();
  return jsonb_build_object('ok', true);
end $$;
create or replace function public.load_progress() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select data from saves where user_id = auth.uid()), 'null'::jsonb)
$$;

-- 함수 권한: 로그인한 사람만, 내부용은 막기
revoke execute on function public.eco_row() from public, anon, authenticated;
revoke execute on function public.eco_daily_cap(), public.eco_color(text, text) from public, anon;
do $$ declare f text; begin
  foreach f in array array['eco_state()', 'eco_start(jsonb, jsonb)', 'eco_buy(text, integer, text)', 'eco_sell(text, integer)',
    'eco_quest(text)', 'eco_body(jsonb)', 'eco_makeup(jsonb)', 'save_progress(jsonb)', 'load_progress()'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
-- saves는 이제 save_progress로만 쓰기 (돈·유료 항목이 섞여 들어가지 않게)
drop policy if exists "내 저장 쓰기" on public.saves;
drop policy if exists "내 저장 수정" on public.saves;
revoke insert, update, delete on public.saves from authenticated;
