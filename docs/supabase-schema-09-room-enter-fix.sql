-- 내 방은 rooms 줄이 아직 없어도(방 저장 전 새 계정) 들어갈 수 있게. 남의 방은 그대로 not_found.
-- 증상: 새 계정이 내 방 실시간 연결에서 403 → '다시 연결 중'이 계속 뜸 (개발팀 2026-12-04)
create or replace function public.can_enter_room(o uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r rooms; nick text;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  select nickname into nick from profiles where id = o;
  if o = auth.uid() then return jsonb_build_object('ok', true, 'owner_nick', nick, 'mine', true); end if;
  select * into r from rooms where owner = o;
  if r.owner is null then return jsonb_build_object('error', 'not_found'); end if;
  if is_blocked_either(auth.uid(), o) then return jsonb_build_object('error', 'unavailable'); end if;
  if r.visibility = 'private' then return jsonb_build_object('error', 'private'); end if;
  if r.visibility = 'friends' and not are_friends(auth.uid(), o) then return jsonb_build_object('error', 'friends_only'); end if;
  return jsonb_build_object('ok', true, 'owner_nick', nick, 'mine', false);
end $$;
revoke execute on function public.can_enter_room(uuid) from public, anon;
grant execute on function public.can_enter_room(uuid) to authenticated;
notify pgrst, 'reload schema';
