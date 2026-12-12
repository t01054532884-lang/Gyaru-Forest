-- 👁️ 렌즈 디자인 22 · 렌즈 색 20 (기획 24 5-3) — ⚠️ 초안. 제작자 확인 후 관리자팀이 적용. 개발팀은 적용하지 않음
-- 적용 순서:
--   1) 이 파일 (해금 값을 옵션마다 다르게: catalog 'makeup_unlock:<키>' 가 있으면 그 값, 없으면 'makeup_unlock' 100)
--   2) docs/supabase-catalog.sql 다시 실행 (node server/gen-catalog.mjs 로 새로 만든 것)
--      - 렌즈 shape 값 22개(디자인) 추가 · 렌즈 '무늬(pattern)' 칸 빠짐 · 잠긴 옵션(makeup_locked)에 디자인 17 + 새 색 7
--      - makeup_unlock:lens:shape:{star,heart,flower,art_ring,glitter} = 150 (포인트 디자인)
-- 예전에 저장된 렌즈 '방사/2색' 무늬는 앱이 읽을 때 '선버스트/투톤' 디자인으로 바꿔 보여 줌 (서버 데이터는 그대로 둬도 됨)

create or replace function public.eco_makeup_unlock(kind text, opt text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; price integer; k text; locked jsonb;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if kind is null or opt is null or length(kind) > 20 or length(opt) > 60 then return jsonb_build_object('error', 'bad'); end if;
  k := kind || ':' || lower(opt);
  select value into locked from catalog_meta where key = 'makeup_locked';
  -- 옵션별 값이 있으면 그 값 (렌즈 포인트 디자인 150), 없으면 기본 해금 값 100
  select coalesce((select c.price from catalog c where c.sku = 'makeup_unlock:' || k), (select c.price from catalog c where c.sku = 'makeup_unlock')) into price;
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
revoke execute on function public.eco_makeup_unlock(text, text) from public, anon;
grant execute on function public.eco_makeup_unlock(text, text) to authenticated;

notify pgrst, 'reload schema';
