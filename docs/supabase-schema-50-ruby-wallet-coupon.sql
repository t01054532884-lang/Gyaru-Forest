-- 💎 schema-50: 루비 지갑 + 🎟️ 지인용 쿠폰 (관리자팀 12/15, 제작자 결정 12/15) — 적용은 제작자 OK 뒤
-- 제작자 결정:
--   · 루비 = 무료 루비(쿠폰·보상) + 유료 루비(결제) 따로 세고, 화면에는 합계 하나로 보여 줌
--   · 쓸 때는 무료 루비부터 빠짐
--   · 쿠폰: 계정당 1번 · 루비 200 · 사용 조건 없음 · 코드 하나당 총 20명 · 기한 없음
--   · 코드 글자는 저장소·문서에 두지 않음. DB에도 해시(sha256 + pepper)만 저장
-- 결제(유료 루비 충전)는 아직 없음 → eco_ruby_add 는 service_role 전용(앞으로 결제 확인 Worker가 씀)

create extension if not exists pgcrypto;

-- ── 1) 지갑: player_economy 에 두 칸 ──
alter table public.player_economy add column if not exists ruby_free integer not null default 0 check (ruby_free >= 0);
alter table public.player_economy add column if not exists ruby_paid integer not null default 0 check (ruby_paid >= 0);

-- ── 2) 루비 기록 (늘고 준 것 전부) ──
create table if not exists public.ruby_ledger (
  id bigserial primary key,
  user_id uuid not null references public.profiles on delete cascade,
  free_delta integer not null default 0,
  paid_delta integer not null default 0,
  source text not null,          -- 'coupon' · 'iap' · 'toss_pay' · 'admin' · 'spend:<무엇>'
  ref text,                      -- 쿠폰 id · 결제 번호 · 산 물건 id
  created_at timestamptz not null default now()
);
create index if not exists ruby_ledger_user on public.ruby_ledger (user_id, created_at desc);
alter table public.ruby_ledger enable row level security;
drop policy if exists "내 루비 기록 읽기" on public.ruby_ledger;
create policy "내 루비 기록 읽기" on public.ruby_ledger for select using (auth.uid() = user_id);
revoke insert, update, delete on public.ruby_ledger from anon, authenticated;

-- ── 3) 내부용: 루비 쓰기 (무료 먼저) — 다른 서버 함수(테마·방 넓히기 등) 안에서만 부름 ──
create or replace function public._ruby_spend(uid uuid, amount integer, what text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r record; f integer; p integer;
begin
  if amount is null or amount <= 0 then return jsonb_build_object('error', 'bad_amount'); end if;
  select ruby_free, ruby_paid into r from player_economy where user_id = uid for update;
  if not found then return jsonb_build_object('error', 'no_economy'); end if;
  if r.ruby_free + r.ruby_paid < amount then
    return jsonb_build_object('error', 'no_ruby', 'ruby', r.ruby_free + r.ruby_paid, 'price', amount);
  end if;
  f := least(r.ruby_free, amount);
  p := amount - f;
  update player_economy set ruby_free = ruby_free - f, ruby_paid = ruby_paid - p, updated_at = now() where user_id = uid;
  insert into ruby_ledger (user_id, free_delta, paid_delta, source, ref) values (uid, -f, -p, 'spend', what);
  return jsonb_build_object('ok', true, 'ruby', r.ruby_free + r.ruby_paid - amount);
end $$;

-- ── 4) 루비 넣기 (결제 확인·운영 지급용) — service_role 만 ──
create or replace function public.eco_ruby_add(uid uuid, free_amt integer, paid_amt integer, src text, ref_id text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(free_amt, 0) < 0 or coalesce(paid_amt, 0) < 0 then return jsonb_build_object('error', 'bad_amount'); end if;
  update player_economy set ruby_free = ruby_free + coalesce(free_amt, 0), ruby_paid = ruby_paid + coalesce(paid_amt, 0), updated_at = now() where user_id = uid;
  if not found then return jsonb_build_object('error', 'no_economy'); end if;
  insert into ruby_ledger (user_id, free_delta, paid_delta, source, ref) values (uid, coalesce(free_amt, 0), coalesce(paid_amt, 0), src, ref_id);
  return jsonb_build_object('ok', true);
end $$;

-- ── 5) 내 루비 (화면은 ruby 합계만 쓰면 됨) ──
create or replace function public.eco_ruby() returns jsonb
language sql security definer set search_path = public stable as $$
  select coalesce((select jsonb_build_object('ruby', ruby_free + ruby_paid, 'free', ruby_free, 'paid', ruby_paid)
                   from player_economy where user_id = auth.uid()), jsonb_build_object('ruby', 0, 'free', 0, 'paid', 0));
$$;

-- ── 6) 쿠폰 ──
-- pepper: 해시에 섞는 비밀 값. 아래 insert 가 DB 안에서 무작위로 만들고, 화면·저장소 어디에도 안 나감
create table if not exists public.coupon_secret (id integer primary key default 1 check (id = 1), pepper text not null);
insert into public.coupon_secret (id, pepper) values (1, encode(gen_random_bytes(32), 'hex')) on conflict (id) do nothing;
alter table public.coupon_secret enable row level security;
revoke all on public.coupon_secret from anon, authenticated;

create table if not exists public.coupon_codes (
  id bigserial primary key,
  code_hash text not null unique,
  reward_ruby integer not null check (reward_ruby > 0),
  max_uses integer,              -- null = 무제한
  used_count integer not null default 0,
  expires_at timestamptz,        -- null = 기한 없음
  active boolean not null default true,
  memo text,                     -- 누구에게 준 코드인지 (코드 글자 ✕)
  created_at timestamptz not null default now()
);
create table if not exists public.coupon_redemptions (
  user_id uuid not null references public.profiles on delete cascade,
  coupon_id bigint not null references public.coupon_codes on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, coupon_id)
);
create unique index if not exists coupon_redemptions_one_per_user on public.coupon_redemptions (user_id);
create table if not exists public.coupon_attempts (
  user_id uuid primary key references public.profiles on delete cascade,
  fails integer not null default 0,
  window_start timestamptz not null default now(),
  locked_until timestamptz
);
alter table public.coupon_codes enable row level security;
alter table public.coupon_redemptions enable row level security;
alter table public.coupon_attempts enable row level security;
revoke all on public.coupon_codes, public.coupon_redemptions, public.coupon_attempts from anon, authenticated;

create or replace function public._coupon_hash(code text) returns text
language sql security definer set search_path = public, extensions stable as $$
  select encode(digest((select pepper from coupon_secret where id = 1) || upper(regexp_replace(code, '\s', '', 'g')), 'sha256'), 'hex');
$$;

-- 코드 넣기: 제작자가 Supabase SQL 편집기에서 직접 실행 (코드 글자는 DB에 저장 안 됨, 해시만)
--   select public.admin_add_coupon('여기에코드', 200, 20, '지인용');
create or replace function public.admin_add_coupon(code text, ruby integer, max_uses integer default null, memo text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare h text := _coupon_hash(code); cid bigint;
begin
  if length(regexp_replace(code, '\s', '', 'g')) < 6 then return jsonb_build_object('error', 'too_short'); end if;
  insert into coupon_codes (code_hash, reward_ruby, max_uses, memo) values (h, ruby, max_uses, memo)
  on conflict (code_hash) do update set reward_ruby = excluded.reward_ruby, max_uses = excluded.max_uses, memo = excluded.memo, active = true
  returning id into cid;
  return jsonb_build_object('ok', true, 'id', cid);
end $$;

-- 쿠폰 쓰기: 화면이 부름. 10분에 5번 틀리면 1시간 잠금
create or replace function public.redeem_coupon(code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); a record; c record;
begin
  if uid is null then return jsonb_build_object('error', 'auth'); end if;
  if not exists (select 1 from profiles where id = uid) then return jsonb_build_object('error', 'auth'); end if;
  insert into player_economy (user_id) values (uid) on conflict (user_id) do nothing;
  if code is null or length(code) > 64 then return jsonb_build_object('error', 'invalid'); end if;
  insert into coupon_attempts (user_id) values (uid) on conflict (user_id) do nothing;
  select * into a from coupon_attempts where user_id = uid for update;
  if a.locked_until is not null and a.locked_until > now() then
    return jsonb_build_object('error', 'locked', 'until', a.locked_until);
  end if;
  if a.window_start < now() - interval '10 minutes' then
    update coupon_attempts set fails = 0, window_start = now(), locked_until = null where user_id = uid;
  end if;

  select * into c from coupon_codes where code_hash = _coupon_hash(code) for update;
  if not found or not c.active or (c.expires_at is not null and c.expires_at < now())
     or (c.max_uses is not null and c.used_count >= c.max_uses) then
    update coupon_attempts set fails = fails + 1,
      locked_until = case when fails + 1 >= 5 then now() + interval '1 hour' else null end
      where user_id = uid;
    return jsonb_build_object('error', 'invalid');   -- 없음·만료·마감 모두 같은 답
  end if;

  -- 제작자 12/15: 쿠폰은 계정당 1번 (코드가 여러 개여도 한 계정은 한 번만)
  if exists (select 1 from coupon_redemptions where user_id = uid) then
    return jsonb_build_object('error', 'used');
  end if;

  insert into coupon_redemptions (user_id, coupon_id) values (uid, c.id);
  update coupon_codes set used_count = used_count + 1 where id = c.id;
  update player_economy set ruby_free = ruby_free + c.reward_ruby, updated_at = now() where user_id = uid;
  if not found then raise exception 'no_economy'; end if;
  insert into ruby_ledger (user_id, free_delta, source, ref) values (uid, c.reward_ruby, 'coupon', c.id::text);
  update coupon_attempts set fails = 0, locked_until = null where user_id = uid;
  return jsonb_build_object('ok', true, 'reward', c.reward_ruby,
    'ruby', (select ruby_free + ruby_paid from player_economy where user_id = uid));
end $$;

-- ── 권한 ──
revoke execute on function public._ruby_spend(uuid, integer, text) from public, anon, authenticated;
revoke execute on function public.eco_ruby_add(uuid, integer, integer, text, text) from public, anon, authenticated;
grant execute on function public.eco_ruby_add(uuid, integer, integer, text, text) to service_role;
revoke execute on function public._coupon_hash(text) from public, anon, authenticated;
revoke execute on function public.admin_add_coupon(text, integer, integer, text) from public, anon, authenticated;
revoke execute on function public.eco_ruby() from public, anon;
grant execute on function public.eco_ruby() to authenticated;
revoke execute on function public.redeem_coupon(text) from public, anon;
grant execute on function public.redeem_coupon(text) to authenticated;

-- 확인
-- select count(*) filter (where ruby_free > 0) as 무료루비_가진사람, sum(ruby_free) as 무료합, sum(ruby_paid) as 유료합 from public.player_economy;
-- select id, reward_ruby, max_uses, used_count, active, memo from public.coupon_codes;
