-- schema-58 (보강판 · 개발 1팀 12/17 · 관리자팀 검토 + 제작자 확인 뒤 적용 — 광고 켤 때까지 보류): 📺 보상형 광고 보상 (기획 44, 제작자 12/17 확정)
-- 보강 (관리자팀 12/17, docs/ad44-toss-reward-hardening.md 1·2번): 토스 콘솔에 서버 검증·콜백이 없음 →
--   토스 보상은 '토스로 로그인한 계정'(toss_accounts, 연결 중)만 · 토스는 안 쓴 표 1장만 · 같은 자리 보상 뒤 60초 지나야 다음 표
--
-- 자리 · 보상 · 하루 횟수 (한국 날짜, kst_today)
--   shop    상점 '광고 보고 100💰'        → 코인 100           하루 5번
--   boost   가든 '광고 보고 영양제 +1'     → 영양제 1개         하루 2번
--   daily2x 오늘 첫 활동 '한 번 더 받기'   → 오늘 받은 첫 활동 보상(코인·영양제) 한 번 더   하루 1번 (오늘 첫 활동을 받은 뒤에만)
--   합계 최대 8번 · 루비 없음 · 광고 코인은 판매 상한과 따로
--
-- 흐름 (중복 방지 = 표 번호 nonce 하나에 보상 한 번)
--   ① ad_start(place, plat)  → { nonce, used, max } · 상한이면 { error: 'limit' } · 5분 안에 안 쓴 표가 3장(토스 1장) 넘으면 { error: 'busy' }
--      토스: 토스 로그인 계정 아니면 { error: 'toss_only' } · 같은 자리 마지막 보상 60초 안이면 { error: 'wait' }
--   ② 광고 (화면)
--   ③ 토스·웹 시험: ad_claim(nonce) — 내 표 · 발급 15초 뒤 ~ 5분 안 · 아직 안 받은 것만 → 지급 { ok, used, reward }
--      iOS: AdMob 서버 확인(SSV) → Worker /ads/ssv (서명 확인) → ad_ssv(nonce, user_id) (service_role 만) → 지급
--           화면의 ad_claim 은 iOS 표면 '받았는지'만 알려 줌 ({ pending: true } 또는 { ok, already: true })
--   ④ ad_rewards 표에 기록 · eco_log 'ad:<place>'
-- 웹: 제작자 확정 '웹 광고 없음' → plat 'web' 은 catalog_meta 'ads_web_test' = true 일 때만 (관리자팀 시험용, 평소 꺼 둠)
-- 토스 콘솔에 서버 확인(SSV)이 없음 (관리자팀 12/17 확인) → 위 보강 + 15초·5분·하루 상한 · 매일 점검 쿼리는 docs/ad44-toss-reward-hardening.md 2-3
-- 확인할 것(관리자팀): toss_accounts 는 schema-49 (적용됨)
-- 확인할 것(관리자팀): eco_row(), kst_today(), g_today(), g_int() 는 schema-08·13 것을 그대로 씀

begin;

-- ── 1) 광고 표 ──
create table if not exists public.ad_rewards (
  nonce uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  place text not null check (place in ('shop', 'boost', 'daily2x')),
  plat text not null check (plat in ('toss', 'ios', 'web')),
  status text not null default 'started' check (status in ('started', 'granted')),
  created_at timestamptz not null default now(),
  granted_at timestamptz,
  reward jsonb
);
create index if not exists ad_rewards_user_day on public.ad_rewards (user_id, day);
alter table public.ad_rewards enable row level security; -- 정책 없음 = 함수로만

-- 자리별 하루 상한 (catalog_meta 'ad_limits' 로 바꿀 수 있게 — 출시 2주 뒤 3번으로 줄일 수도 · 기획 44)
insert into public.catalog_meta (key, value) values ('ad_limits', '{"shop": 5, "boost": 2, "daily2x": 1}'::jsonb)
on conflict (key) do nothing;
insert into public.catalog_meta (key, value) values ('ads_web_test', 'false'::jsonb)
on conflict (key) do nothing;

-- ── 2) 지급 (안에서만 씀) ──
create or replace function public.ad_grant(n uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a ad_rewards; r player_economy; g jsonb; coins_add integer := 0; boosts_add integer := 0; lim integer; cnt integer; dl eco_log;
begin
  select * into a from ad_rewards where nonce = n for update;
  if a is null then return jsonb_build_object('error', 'unknown'); end if;
  if a.status = 'granted' then return jsonb_build_object('ok', true, 'already', true, 'reward', a.reward); end if;
  -- 같은 사람 동시 지급 막기
  perform 1 from player_economy where user_id = a.user_id for update;
  select coalesce((value->>a.place)::int, 0) into lim from catalog_meta where key = 'ad_limits';
  select count(*) into cnt from ad_rewards where user_id = a.user_id and day = a.day and place = a.place and status = 'granted';
  if cnt >= coalesce(lim, 0) then return jsonb_build_object('error', 'limit'); end if;
  select * into r from player_economy where user_id = a.user_id;
  if r is null then return jsonb_build_object('error', 'login'); end if;
  if a.place = 'shop' then
    coins_add := 100;
  elsif a.place = 'boost' then
    boosts_add := 1;
  else
    -- 오늘 받은 첫 활동 보상 그대로 한 번 더 (claim_daily_first: 80💰+🧪1, 주 5일째 +250💰+🧪3 → qty = 이번 주 날 수)
    select * into dl from eco_log where user_id = a.user_id and sku like 'daily:%'
      and (at at time zone 'Asia/Seoul')::date = a.day order by at desc limit 1;
    if dl is null then return jsonb_build_object('error', 'no_daily'); end if;
    coins_add := greatest(dl.delta, 0);
    boosts_add := case when dl.qty = 5 then 4 else 1 end;
  end if;
  g := r.garden;
  if boosts_add > 0 then g := g_today(r.garden); g := g || jsonb_build_object('boosts', g_int(g, 'boosts') + boosts_add); end if;
  update player_economy set coins = coins + coins_add, garden = g, updated_at = now() where user_id = a.user_id;
  update ad_rewards set status = 'granted', granted_at = now(),
    reward = jsonb_build_object('coins', coins_add, 'boosts', boosts_add) where nonce = n;
  insert into eco_log (user_id, sku, qty, delta) values (a.user_id, 'ad:' || a.place, 1, coins_add);
  return jsonb_build_object('ok', true, 'used', cnt + 1, 'reward', jsonb_build_object('coins', coins_add, 'boosts', boosts_add));
end $$;
revoke execute on function public.ad_grant(uuid) from public, anon, authenticated;

-- ── 3) 표 받기 ──
create or replace function public.ad_start(place text, plat text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; today date := kst_today(); lim integer; cnt integer; open_n integer; n uuid; web_ok boolean; last_at timestamptz;
begin
  r := eco_row();
  if place not in ('shop', 'boost', 'daily2x') or plat not in ('toss', 'ios', 'web') then return jsonb_build_object('error', 'bad_value'); end if;
  if plat = 'web' then
    select coalesce(value = 'true'::jsonb, false) into web_ok from catalog_meta where key = 'ads_web_test';
    if not coalesce(web_ok, false) then return jsonb_build_object('error', 'no_ads'); end if;
  end if;
  -- 💙 토스: 서버 확인이 없어서 토스로 로그인한 계정만 (토스 계정 1 = 갸루 계정 1 → 사람당 하루 상한을 못 넘음)
  if plat = 'toss' and not exists (select 1 from toss_accounts t where t.user_id = auth.uid() and t.unlinked_at is null) then
    return jsonb_build_object('error', 'toss_only');
  end if;
  select coalesce((value->>place)::int, 0) into lim from catalog_meta where key = 'ad_limits';
  select count(*) into cnt from ad_rewards a where a.user_id = auth.uid() and a.day = today and a.place = ad_start.place and a.status = 'granted';
  if cnt >= coalesce(lim, 0) then return jsonb_build_object('error', 'limit', 'used', cnt, 'max', lim); end if;
  if place = 'daily2x' and not exists (select 1 from eco_log l where l.user_id = auth.uid() and l.sku like 'daily:%'
      and (l.at at time zone 'Asia/Seoul')::date = today) then
    return jsonb_build_object('error', 'no_daily');
  end if;
  select count(*) into open_n from ad_rewards a where a.user_id = auth.uid() and a.status = 'started' and a.created_at > now() - interval '5 minutes';
  if open_n >= (case when plat = 'toss' then 1 else 3 end) then return jsonb_build_object('error', 'busy'); end if;
  if plat = 'toss' then
    select max(a.granted_at) into last_at from ad_rewards a where a.user_id = auth.uid() and a.day = today and a.place = ad_start.place and a.status = 'granted';
    if last_at is not null and last_at > now() - interval '60 seconds' then return jsonb_build_object('error', 'wait'); end if;
  end if;
  insert into ad_rewards (user_id, day, place, plat) values (auth.uid(), today, place, plat) returning nonce into n;
  return jsonb_build_object('ok', true, 'nonce', n, 'used', cnt, 'max', lim);
end $$;

-- ── 4) 보상 받기 (토스·웹 시험) / 받았는지 보기 (iOS) ──
create or replace function public.ad_claim(nonce uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a ad_rewards;
begin
  select * into a from ad_rewards t where t.nonce = ad_claim.nonce and t.user_id = auth.uid();
  if a is null then return jsonb_build_object('error', 'unknown'); end if;
  if a.status = 'granted' then return jsonb_build_object('ok', true, 'already', true, 'reward', a.reward); end if;
  if a.plat = 'ios' then
    if a.created_at < now() - interval '30 minutes' then return jsonb_build_object('error', 'expired'); end if;
    return jsonb_build_object('pending', true); -- AdMob SSV 가 오면 ad_ssv 가 지급
  end if;
  if a.created_at > now() - interval '15 seconds' then return jsonb_build_object('error', 'too_fast'); end if;
  if a.created_at < now() - interval '5 minutes' then return jsonb_build_object('error', 'expired'); end if;
  return ad_grant(a.nonce);
end $$;

-- ── 5) iOS AdMob 서버 확인 (Worker 만 · service_role) ──
create or replace function public.ad_ssv(nonce uuid, uid uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a ad_rewards;
begin
  select * into a from ad_rewards t where t.nonce = ad_ssv.nonce;
  if a is null or a.user_id <> uid then return jsonb_build_object('error', 'unknown'); end if;
  if a.plat <> 'ios' then return jsonb_build_object('error', 'bad_value'); end if;
  if a.status = 'started' and a.created_at < now() - interval '30 minutes' then return jsonb_build_object('error', 'expired'); end if;
  return ad_grant(a.nonce);
end $$;

-- ── 6) 오늘 받은 횟수 (버튼 '오늘 n/5') ──
create or replace function public.ad_today() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(place, n), '{}'::jsonb) || jsonb_build_object('limits', (select value from catalog_meta where key = 'ad_limits'))
  from (select place, count(*) as n from ad_rewards where user_id = auth.uid() and day = kst_today() and status = 'granted' group by place) x
$$;

revoke execute on function public.ad_start(text, text) from public, anon;
grant execute on function public.ad_start(text, text) to authenticated;
revoke execute on function public.ad_claim(uuid) from public, anon;
grant execute on function public.ad_claim(uuid) to authenticated;
revoke execute on function public.ad_today() from public, anon;
grant execute on function public.ad_today() to authenticated;
revoke execute on function public.ad_ssv(uuid, uuid) from public, anon, authenticated;
grant execute on function public.ad_ssv(uuid, uuid) to service_role;

commit;

-- 확인 (점검 계정 · 웹 시험은 잠깐 ads_web_test = true 로 켜고 끝나면 false)
-- select ad_today();                                  -- {} + limits
-- select ad_start('shop', 'web');                     -- ads_web_test 꺼져 있으면 { error: no_ads }
-- select ad_start('shop', 'toss');                    -- 토스 로그인 계정 아니면 { error: toss_only } · 맞으면 { ok, nonce, used: 0, max: 5 }
-- select ad_start('shop', 'toss');                    -- 바로 한 번 더 → { error: busy } (안 쓴 표 1장)
-- select ad_claim('<nonce>');                         -- 15초 안이면 too_fast, 뒤엔 { ok, used: 1, reward: {coins:100} }
-- select ad_claim('<nonce>');                         -- 같은 표 다시 → { ok, already: true } (코인 그대로)
-- select ad_start('shop', 'toss');                    -- 보상 뒤 60초 안 → { error: wait }
-- select ad_start('daily2x', 'toss');                 -- 오늘 첫 활동 전이면 { error: no_daily }
