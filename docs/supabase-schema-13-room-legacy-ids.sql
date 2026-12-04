-- 방 저장 검사 보정: 가격표(room:)·시작 지급(room_start)에 없는 예전 id(예: 'bed_pink')는 돈 가치가 없어 검사에서 뺌
-- (예전 버전 이용자의 방 저장이 not_owned로 막히던 것). 값 있는 물건은 그대로 '놓은 수 ≤ 가진 수'.
create or replace function public.save_room(layout jsonb, expected_version integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare cur integer; n integer; r player_economy; bad jsonb; start jsonb;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if jsonb_typeof(layout->'items') is distinct from 'array' then return jsonb_build_object('error', 'bad_layout'); end if;
  n := jsonb_array_length(layout->'items');
  if n > 200 then return jsonb_build_object('error', 'too_many'); end if;
  if pg_column_size(layout) > 60000 then return jsonb_build_object('error', 'too_big'); end if;
  r := eco_row();
  select coalesce(value, '{}'::jsonb) into start from catalog_meta where key = 'room_start';
  select coalesce(jsonb_object_agg(code, jsonb_build_object('placed', placed, 'owned', owned)), '{}'::jsonb) into bad
  from (
    select e->>'id' code, count(*)::int placed, room_owned(r, e->>'id') owned
    from jsonb_array_elements(layout->'items') e
    where coalesce(e->>'id', '') !~ '^(WP_|FLR_)'
      and (exists (select 1 from catalog c where c.sku = 'room:' || (e->>'id')) or coalesce(start, '{}'::jsonb) ? (e->>'id'))
    group by e->>'id'
  ) t where placed > owned;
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
notify pgrst, 'reload schema';
