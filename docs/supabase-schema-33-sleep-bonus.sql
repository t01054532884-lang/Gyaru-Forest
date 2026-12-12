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
  g := g_today(r.garden) || jsonb_build_object('fresh', today); -- g_harvest 가 fresh = 오늘이면 수확 +10% (아래 메모)
  update player_economy set coins = coins + amount, garden = g,
    claims = claims || jsonb_build_object('sleep_last', today, 'sleep_streak', n), updated_at = now()
  where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'sleep_bonus', n, amount);
  return jsonb_build_object('ok', true, 'coins', r.coins + amount, 'amount', amount, 'streak', n);
end $$;
revoke execute on function public.eco_sleep_bonus(integer) from public, anon;
grant execute on function public.eco_sleep_bonus(integer) to authenticated;

-- 📝 가든 +10% 적용 메모 (이 파일엔 g_harvest 를 다시 쓰지 않음 — 지금 서버 함수를 덮어쓸 위험이 있어서):
--   g_harvest 에서 수확 코인을 정한 뒤  if g->>'fresh' = today::text then amt := ceil(amt * 1.1); end if;  한 줄 추가.
--   적용할 때 지금 서버의 g_harvest 본문을 가져와 그 자리에 넣어 주세요.
-- 🌙 7일 도장 잠옷 세트는 그림 C-5(잠옷·수면 안대) 오면 catalog 에 cloth:pajama_* 넣고 sleep_streak >= 7 일 때 지급하는 함수로 따로.

notify pgrst, 'reload schema';
