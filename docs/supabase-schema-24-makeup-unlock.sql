-- 🔒 화장 옵션 해금 (기획 21번 2-3 · 제작자 ③ 12/6) — 개발 1팀 작성, 적용은 관리자팀
-- 제작자 원문: "기존으로 한5종씩은 열려있어야하고 처음 한 번에만 100코인을 내고 열면 계속 쓰고, 쓸 때마다 너무 비싸지 않게 시술비를 받자"
-- · 기획 21번 2-1 표 '처음부터 열림' 칸 + 조절값(크기·굵기·진하기·이너 색) + 2-2 새 종류 전부 = 열림
-- · 2-1 표 '🔒 해금 100' 칸 = catalog_meta 'makeup_locked' (키 45개, face.js MAKEUP_LOCKED → gen-catalog) · 값은 가격표 makeup_unlock = 100 하나
--   → 처음 한 번 eco_makeup_unlock 으로 열면 계속 사용
--   (오버립 1~3단계는 한 키 'lip:over:on' — 한 번 열면 다)
-- · 쓸 때마다 시술비는 그대로 (makeup:<종류> 15~40, 새 종류 10~20). 특별 옵션 추가금은 12/6 없앰 → 가격표에 makeup:<종류>:<값> 줄 없음
-- · eco_makeup: 바꾼 종류 안에 해금 안 한 옵션이 있으면 {error:'locked', opt} 로 거절 (미리보기는 화면에서 무료)
-- 적용 순서: ① docs/supabase-catalog.sql (gen-catalog 로 다시 만든 것 — 새 종류 6개·makeup_unlock 100 한 줄·makeup_locked 45개·makeup_schema)
--           ② 이 파일  (③ 맨 아래 운영자 계정 전부 해금은 ① 뒤에 돌아야 makeup_locked 45개가 다 들어감)

-- ── 표: 해금한 옵션 (본인만 읽기, 쓰기는 함수만) ──
create table if not exists public.makeup_unlocks (
  user_id uuid not null references auth.users(id) on delete cascade,
  opt text not null, -- '<종류>:<칸>:<값>' 예: 'lens:color:#a8742a', 'shadow:pearl:sparkle'
  at timestamptz not null default now(),
  primary key (user_id, opt)
);
alter table public.makeup_unlocks enable row level security;
drop policy if exists makeup_unlocks_self_read on public.makeup_unlocks;
create policy makeup_unlocks_self_read on public.makeup_unlocks for select using (user_id = auth.uid());
revoke insert, update, delete, truncate on public.makeup_unlocks from anon, authenticated;

-- ── 내 해금 목록: ["lens:color:#a8742a", ...] ──
create or replace function public.my_makeup_unlocks() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(opt order by opt), '[]'::jsonb) from makeup_unlocks where user_id = auth.uid()
$$;

-- ── 해금 (처음 한 번 100💰, 가격은 가격표) ──
-- kind = 종류 id, opt = '<칸>:<값>' (예: kind 'lens', opt 'color:#a8742a')
create or replace function public.eco_makeup_unlock(kind text, opt text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; price integer; k text; locked jsonb;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if kind is null or opt is null or length(kind) > 20 or length(opt) > 60 then return jsonb_build_object('error', 'bad'); end if;
  k := kind || ':' || lower(opt);
  select value into locked from catalog_meta where key = 'makeup_locked';
  select c.price into price from catalog c where c.sku = 'makeup_unlock';
  if price is null or locked is null or not (locked ? k) then return jsonb_build_object('error', 'bad'); end if; -- 처음부터 열린 옵션이거나 없는 옵션
  r := eco_row();
  -- 같은 사람이 동시에 여러 번 눌러도 한 번씩 차례로 (중복 차감 방지)
  perform 1 from player_economy where user_id = auth.uid() for update;
  r := eco_row();
  if exists (select 1 from makeup_unlocks u where u.user_id = auth.uid() and u.opt = k) then
    return jsonb_build_object('error', 'owned', 'coins', r.coins);
  end if;
  if r.coins < price then return jsonb_build_object('error', 'no_money', 'coins', r.coins, 'cost', price); end if;
  update player_economy set coins = coins - price, updated_at = now() where user_id = auth.uid();
  insert into makeup_unlocks (user_id, opt) values (auth.uid(), k);
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'makeup_unlock:' || k, 1, -price); -- 기록엔 어떤 옵션인지 남김
  return jsonb_build_object('ok', true, 'coins', r.coins - price, 'opt', k, 'cost', price);
end $$;

-- ── 화장 결제: schema-07 eco_makeup + 해금 확인 (나머지는 같음) ──
create or replace function public.eco_makeup(new_makeup jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; bare jsonb; dflt jsonb; remove jsonb; base jsonb; d jsonb; cat text; v jsonb;
        cost integer := 0; price integer; extra integer; free_brow boolean := false; bad text; locked jsonb;
begin
  r := eco_row();
  -- 같은 사람이 동시에 여러 번 눌러도 한 번씩 차례로 (중복 차감 방지)
  perform 1 from player_economy where user_id = auth.uid() for update;
  r := eco_row();
  if new_makeup is null or jsonb_typeof(new_makeup) <> 'object' or pg_column_size(new_makeup) > 4000 then
    return jsonb_build_object('error', 'bad_value');
  end if;
  select value into bare from catalog_meta where key = 'bare_makeup';
  select value into dflt from catalog_meta where key = 'default_makeup';
  select value into remove from catalog_meta where key = 'remove_values';
  select coalesce(value, '[]'::jsonb) into locked from catalog_meta where key = 'makeup_locked';
  base := mk_norm(dflt || coalesce(r.makeup, '{}'::jsonb));
  d := mk_norm(base || new_makeup);
  for cat, v in select * from jsonb_each(d) loop
    continue when v = base->cat;
    continue when remove ? cat and v->>'shape' = remove->cat->>'shape';
    continue when v = bare->cat;
    -- 🔒 해금 확인: 이 종류의 칸 값 중 makeup_locked 목록에 있는데 아직 안 연 것
    select x.k into bad from (
        select cat || ':' || e.key || ':' ||
               (case when cat = 'lip' and e.key = 'over' and e.value #>> '{}' <> 'o0' then 'on' else e.value #>> '{}' end) as k
        from jsonb_each(v) e where jsonb_typeof(e.value) = 'string') x
      where locked ? x.k
        and not exists (select 1 from makeup_unlocks u where u.user_id = auth.uid() and u.opt = x.k)
      limit 1;
    if bad is not null then return jsonb_build_object('error', 'locked', 'opt', bad); end if;
    select c.price into price from catalog c where c.sku = 'makeup:' || cat;
    select coalesce(sum(c.price), 0) into extra from catalog c
      where c.sku like 'makeup:' || cat || ':%'
        and exists (select 1 from jsonb_each(v) e where jsonb_typeof(e.value) = 'string' and e.value #>> '{}' = substr(c.sku, length('makeup:' || cat || ':') + 1));
    -- 첫 눈썹 바꾸기 1번은 무료 (기본 시술비만, 특별 옵션 추가금은 받음)
    if cat = 'brow' and not (r.claims ? 'free:brow') then
      free_brow := true; price := 0;
    end if;
    cost := cost + coalesce(price, 0) + extra;
  end loop;
  if r.coins < cost then return jsonb_build_object('error', 'no_money', 'coins', r.coins, 'cost', cost); end if;
  update player_economy set coins = coins - cost, makeup = d, updated_at = now(),
    claims = case when free_brow then claims || '{"free:brow": true}'::jsonb else claims end
  where user_id = auth.uid();
  if cost > 0 then insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'makeup', 1, -cost); end if;
  return jsonb_build_object('ok', true, 'coins', r.coins - cost, 'makeup', d, 'cost', cost, 'free_brow_used', free_brow);
end $$;

-- 권한
do $$ declare f text; begin
  foreach f in array array['my_makeup_unlocks()', 'eco_makeup_unlock(text, text)', 'eco_makeup(jsonb)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- ③ 운영자 계정 '갸루'는 점검용으로 전부 해금 (제작자: 운영자는 전부 열림) — 가격표(①)를 먼저 적용한 뒤
insert into public.makeup_unlocks (user_id, opt)
select '5759eec7-7c22-4530-91ee-d56643893dc3'::uuid, k
from public.catalog_meta m, jsonb_array_elements_text(m.value) k where m.key = 'makeup_locked'
on conflict do nothing;

-- 확인
-- select price from public.catalog where sku = 'makeup_unlock';                                  -- 100
-- select jsonb_array_length(value) from public.catalog_meta where key = 'makeup_locked';         -- 45
-- select count(*) from public.makeup_unlocks where user_id = '5759eec7-7c22-4530-91ee-d56643893dc3'; -- 45
