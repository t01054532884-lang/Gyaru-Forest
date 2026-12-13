-- 📐 방 넓히기 (기획 25 5-2 · 5-4, 제작자 12/14) — 개발 1팀 초안. ⚠️ 적용은 관리자팀이 제작자 승인 뒤에
--  한 방 크기 키우기: 8×8 → (1단계) 10×10 → (2단계) 12×12. 순서대로만, 줄이기 없음
--  가격: 1단계 💰49,000 / 💎49 · 2단계 💰99,000 / 💎99 (💎1 = 100원 = 💰1,000)
--  루비는 아직 잔액·결제가 없어서 pay = 'ruby' 는 'ruby_not_ready' 로 막아 둠 (루비가 생기면 이 함수에서 루비 칸만 이어 붙이면 됨)
--
-- 🛡️ 소품이 절대 안 날아가게 (5-4 "산 것이 반영되거나, 아무것도 안 바뀌거나"):
--  1) 한 함수 = 한 트랜잭션 — 중간에 어떤 오류든 나면 전부 취소 (코인도, 크기도 그대로)
--  2) 잠금: 방 행(rooms ... for update) + 돈 행(eco_row = player_economy for update) — 두 번 눌러도 한 번만
--  3) 결제 확인: 코인이 모자라면 아무것도 안 바꾸고 'no_money'
--  4) 백업: 바꾸기 전 배치(layout·version·크기)를 room_expand_backup 에 한 줄 남김
--  5) 크기 바꾸기: room_size 만 바꿈. layout(소품 id·좌표)은 손대지 않음 — 방이 뒤 꼭짓점 기준으로 앞·오른쪽으로만 늘어나서 좌표 그대로 맞음
--  6) 검증: 바꾼 뒤 소품 개수·id 목록이 백업과 같은지 다시 셈. 다르면 예외 → 1)로 전부 취소
--  7) 차감 + 기록 (eco_log 'room_expand:10' / 'room_expand:12')

-- ── 방 크기 칸 ──
alter table public.rooms add column if not exists room_size smallint not null default 8;
do $$ begin
  alter table public.rooms add constraint rooms_room_size_check check (room_size in (8, 10, 12));
exception when duplicate_object then null; end $$;

-- ── 넓히기 전 백업 (되돌리기·문의 대응용, 화면에서는 못 읽음) ──
create table if not exists public.room_expand_backup (
  id bigserial primary key,
  owner uuid not null references public.profiles on delete cascade,
  from_size smallint not null,
  to_size smallint not null,
  layout jsonb not null,
  version integer not null,
  pay text not null,
  price integer not null,
  created_at timestamptz not null default now()
);
create index if not exists room_expand_backup_owner_idx on public.room_expand_backup (owner, created_at desc);
alter table public.room_expand_backup enable row level security; -- 정책 없음 = 화면(anon·authenticated)에서 못 읽고 못 씀

-- ── 넓히기: step 1 = 8→10, step 2 = 10→12 · pay = 'coin' | 'ruby' ──
create or replace function public.eco_room_expand(step integer, pay text default 'coin') returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  r player_economy;
  cur_size smallint; new_size smallint; need_size smallint;
  lay jsonb; ver integer; price integer;
  n_before integer; n_after integer; ids_before jsonb; ids_after jsonb;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if step not in (1, 2) then return jsonb_build_object('error', 'wrong_step'); end if;
  if pay not in ('coin', 'ruby') then return jsonb_build_object('error', 'bad_pay'); end if;
  if pay = 'ruby' then return jsonb_build_object('error', 'ruby_not_ready'); end if;
  need_size := case step when 1 then 8 else 10 end;
  new_size := case step when 1 then 10 else 12 end;
  price := case step when 1 then 49000 else 99000 end;

  -- 2) 잠금: 방 → 돈 순서 (다른 함수와 같은 순서로 잠가 교착 방지)
  insert into rooms (owner) values (auth.uid()) on conflict do nothing;
  select room_size, layout, version into cur_size, lay, ver from rooms where owner = auth.uid() for update;
  if cur_size is distinct from need_size then
    return jsonb_build_object('error', case when cur_size >= new_size then 'already' else 'wrong_step' end, 'size', cur_size);
  end if;
  r := eco_row();

  -- 3) 결제 확인
  if r.coins < price then return jsonb_build_object('error', 'no_money', 'coins', r.coins, 'price', price); end if;

  -- 4) 백업
  n_before := coalesce(jsonb_array_length(lay->'items'), 0);
  select coalesce(jsonb_agg(e->>'id' order by e->>'id'), '[]'::jsonb) into ids_before from jsonb_array_elements(coalesce(lay->'items', '[]'::jsonb)) e;
  insert into room_expand_backup (owner, from_size, to_size, layout, version, pay, price)
    values (auth.uid(), cur_size, new_size, lay, ver, pay, price);

  -- 5) 크기만 바꿈 (layout 은 그대로, 버전 +1 → 다른 기기의 옛 저장이 덮어쓰지 못하게)
  update rooms set room_size = new_size, version = ver + 1, updated_at = now() where owner = auth.uid();

  -- 6) 검증
  select coalesce(jsonb_array_length(layout->'items'), 0), room_size into n_after, cur_size from rooms where owner = auth.uid();
  select coalesce(jsonb_agg(e->>'id' order by e->>'id'), '[]'::jsonb) into ids_after
    from rooms, jsonb_array_elements(coalesce(rooms.layout->'items', '[]'::jsonb)) e where rooms.owner = auth.uid();
  if n_after <> n_before or ids_after <> ids_before or cur_size <> new_size then
    raise exception 'room_expand_verify_failed'; -- 전부 취소 (코인·크기·백업 줄 모두)
  end if;

  -- 7) 차감 + 기록
  update player_economy set coins = coins - price, updated_at = now() where user_id = auth.uid();
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), 'room_expand:' || new_size, 1, -price);
  return jsonb_build_object('ok', true, 'size', new_size, 'version', ver + 1, 'coins', r.coins - price, 'items', n_after);
end $$;

-- ── get_room: room_size 도 돌려줌 (schema-06 그대로 + room_size) — 방문·사진·이달의 룸도 그 크기 방 틀로 그림 ──
create or replace function public.get_room(o uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when can_see_room(o) then
    (select jsonb_build_object('owner', r.owner, 'nick', p.nickname, 'bio', p.bio, 'interest_tags', p.interest_tags,
       'name', r.name, 'visibility', r.visibility, 'tags', r.tags, 'layout', r.layout, 'version', r.version,
       'allow_quiet', r.allow_quiet, 'guestbook_policy', r.guestbook_policy, 'mine', r.owner = auth.uid(),
       'room_size', r.room_size)
     from rooms r join profiles p on p.id = r.owner where r.owner = o)
  else null end
$$;

-- ── 권한 ──
do $$ declare f text; begin
  foreach f in array array['eco_room_expand(integer, text)', 'get_room(uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

notify pgrst, 'reload schema';
