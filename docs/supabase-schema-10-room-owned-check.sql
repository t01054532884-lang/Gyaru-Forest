-- 방 저장: 놓은 물건 수가 가진 수(시작 지급 room_start + 산 것 room_items)를 넘으면 거절.
-- 2D 방(layout v:2)도 같은 함수. 물건 종류는 items[].id(카탈로그 code)로만 셈 (flip·dx/dz 등 2D 키는 상관없음).
-- 벽지·바닥(WP_·FLR_)은 items가 아니라 layout.wallpaper/floor라 여기서 안 셈.
create or replace function public.save_room(layout jsonb, expected_version integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare cur integer; n integer; r player_economy; bad jsonb;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if jsonb_typeof(layout->'items') is distinct from 'array' then return jsonb_build_object('error', 'bad_layout'); end if;
  n := jsonb_array_length(layout->'items');
  if n > 200 then return jsonb_build_object('error', 'too_many'); end if;
  if pg_column_size(layout) > 60000 then return jsonb_build_object('error', 'too_big'); end if;
  r := eco_row();  -- 내 경제 줄 잠금 (팔기와 동시에 저장해도 한 줄씩)
  select coalesce(jsonb_object_agg(coalesce(code, '(id 없음)'), jsonb_build_object('placed', placed, 'owned', owned)), '{}'::jsonb) into bad
  from (
    select e->>'id' code, count(*)::int placed, room_owned(r, e->>'id') owned
    from jsonb_array_elements(layout->'items') e
    where coalesce(e->>'id', '') !~ '^(WP_|FLR_)'
    group by e->>'id'
  ) t where code is null or placed > owned;
  if bad <> '{}'::jsonb then return jsonb_build_object('error', 'not_owned', 'items', bad); end if;
  select version into cur from rooms where owner = auth.uid() for update;
  if cur is null then
    insert into rooms (owner) values (auth.uid()) on conflict do nothing;
    cur := 0;
  end if;
  if cur <> expected_version then return jsonb_build_object('error', 'conflict', 'version', cur); end if;
  update rooms set layout = save_room.layout, version = cur + 1, updated_at = now(), last_active = now() where owner = auth.uid();
  return jsonb_build_object('ok', true, 'version', cur + 1);
end $$;
revoke execute on function public.save_room(jsonb, integer) from public, anon;
grant execute on function public.save_room(jsonb, integer) to authenticated;
notify pgrst, 'reload schema';
