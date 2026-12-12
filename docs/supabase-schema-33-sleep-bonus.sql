-- 💤 꿀잠 보너스 (기획 24-4-2) — ⚠️ 초안. 제작자 결정(값) + 확인 후 관리자팀이 적용. 개발팀은 적용하지 않음
-- 제안값: 하루 1번 코인 30 + 그날 리본 가든 수확 +10%('☀️ 상쾌한 아침'). 이어서 잔 날 수(streak)는 도장용으로 기록
-- 클라이언트(src/main.js sleepBonus): 게임 시각 22시 전에 텐트·집에서 자고 일어나면 eco_sleep_bonus(streak) 호출
--   게임 시각은 브라우저 시계라서 서버는 '하루 1번(한국 날짜)'과 streak 상한만 막음
-- 값 바꾸면 src/items.js SLEEP_BONUS 와 같이 바꿀 것

create or replace function public.eco_sleep_bonus(streak integer default 1) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; today date := (now() at time zone 'Asia/Seoul')::date; amount integer := 30; n integer; g jsonb;
begin
  r := eco_row();
  if r.claims->>'sleep_last' = today::text then return jsonb_build_object('error', 'already'); end if;
  -- 서버 기준 이어서 잔 날 수: 어제 받았으면 +1, 아니면 1 (클라이언트 값은 참고만, 서버 값보다 크면 서버 값)
  n := case when r.claims->>'sleep_last' = (today - 1)::text then coalesce((r.claims->>'sleep_streak')::int, 0) + 1 else 1 end;
  n := least(n, greatest(1, coalesce(streak, 1)));
  g := g_today(r.garden) || jsonb_build_object('fresh', g_kst()); -- garden_sell 이 fresh = 오늘이면 판매 코인 +10% (파일 아래)
  update player_economy set coins = coins + amount, garden = g,
    claims = claims || jsonb_build_object('sleep_last', today, 'sleep_streak', n), updated_at = now()
  where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'sleep_bonus', n, amount);
  return jsonb_build_object('ok', true, 'coins', r.coins + amount, 'amount', amount, 'streak', n);
end $$;
revoke execute on function public.eco_sleep_bonus(integer) from public, anon;
grant execute on function public.eco_sleep_bonus(integer) to authenticated;

-- 🌙 7일 도장 잠옷 세트는 그림 C-5(잠옷·수면 안대) 오면 catalog 에 cloth:pajama_* 넣고 sleep_streak >= 7 일 때 지급하는 함수로 따로.

notify pgrst, 'reload schema';

-- ☀️ 상쾌한 아침 = 그날 리본 가든 판매 코인 +10% (관리자팀 12/13). 코인은 수확(g_harvest)이 아니라 판매(garden_sell)에서 나와서 여기에 넣음.
-- garden_sell 본문은 schema-08 그대로 + 'fresh' 한 줄 (적용 전 서버 함수 md5·길이를 확인해 08과 같은지 봄)
create or replace function public.garden_sell(crop text, qty integer default 1, shiny boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; g jsonb; c jsonb := g_cfg(); k text; have integer; price integer; gain integer; total integer; cap integer;
begin
  r := eco_row(); g := g_today(r.garden);
  if qty is null or qty < 1 or qty > 999 then return jsonb_build_object('error', 'qty'); end if;
  price := (c->'crops'->crop->>'sell')::int;
  if price is null then return jsonb_build_object('error', 'unknown_crop'); end if;
  k := crop || case when coalesce(shiny, false) then '*' else '' end;
  have := coalesce((g->'bag'->>k)::int, 0);
  if have < qty then return jsonb_build_object('error', 'not_owned', 'have', have); end if;
  gain := price * qty; cap := (c->>'sellCapPerDay')::int;
  if g->>'fresh' = g_kst() then gain := ceil(gain * 1.1)::int; end if; -- ☀️ 상쾌한 아침 +10%
  if g_int(g, 'stoday') + gain > cap then
    return jsonb_build_object('error', 'garden_cap', 'left', greatest(0, cap - g_int(g, 'stoday')), 'price', price); end if;
  total := case when r.earned_day = current_date then r.earned_today else 0 end;
  if total + gain > eco_daily_cap() then return jsonb_build_object('error', 'daily_cap', 'left', greatest(0, eco_daily_cap() - total)); end if;
  g := jsonb_set(g, '{bag}', (g->'bag') || jsonb_build_object(k, have - qty));
  g := jsonb_set(g, '{sold}', coalesce(g->'sold', '{}'::jsonb) || jsonb_build_object(crop, coalesce((g->'sold'->>crop)::int, 0) + qty));
  g := g || jsonb_build_object('stoday', g_int(g, 'stoday') + gain, 'soldt', g_int(g, 'soldt') + qty);
  update player_economy set coins = coins + gain, garden = g, earned_day = current_date, earned_today = total + gain, updated_at = now()
  where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'gcrop:' || k, qty, gain);
  return jsonb_build_object('ok', true, 'coins', r.coins + gain, 'gain', gain, 'bag', g->'bag',
    'sell_left', greatest(0, cap - g_int(g, 'stoday')));
end $$;
notify pgrst, 'reload schema';
