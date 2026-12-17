-- 🔗 profile_look 에 벨트 칸(belt) 추가 (개발 1팀 12/18 — 기획 49 U1)
-- ⚠️ 초안 — 아직 적용 안 함. 관리자팀이 운영 함수와 대조·검토한 뒤 적용
-- 바뀐 것: 입은 옷 칸 목록에 'belt' 하나만 더함. 나머지는 schema-45(12/14) 그대로 (같은 방식)
-- 이유: 클라이언트 game.outfit() 에 belt 칸이 생김(3팀 357a97a 그리기 · 1팀 옷장·상점 탭). 지금 함수는 belt 를 안 돌려줘서
--       친구 프로필·코디 카드에서 벨트가 빠져 보임
-- 옛 저장: saves.data.wear 에 belt 키가 없으면 null → 안 입음 (클라이언트 main.js 도 state.wear.belt ??= null)
-- 같이 볼 것: save_progress(schema-48)는 wear 객체를 통째로 저장해서 따로 고칠 것 없음
-- 확인: select public.profile_look('<내 uid>') → belt 키가 있음 (안 입었으면 null)
create or replace function public.profile_look(owner uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare d jsonb; e player_economy; res jsonb; k text; it jsonb;
begin
  if auth.uid() is null or owner is null then return null; end if;
  if not (owner = auth.uid() or are_friends(auth.uid(), owner)
          or exists (select 1 from profiles where id = owner and is_official)
          or exists (select 1 from profiles where id = auth.uid() and is_official)) then
    return null;
  end if;
  select * into e from player_economy where user_id = owner;
  if e.user_id is null then return null; end if;
  select data into d from saves where user_id = owner;
  res := coalesce(e.body, '{}'::jsonb) || jsonb_build_object('makeup', e.makeup);
  -- 😊 평소 표정 (12/13 적용 — 관리자팀, 제작자 OK): saves.data.expr 가 웃음·윙크일 때만, 기본 표정은 안 넣음 (main.js state.expr)
  if d->>'expr' in ('smile', 'wink') then res := res || jsonb_build_object('expr', d->>'expr'); end if;
  -- 👗 12/14: dress·legs·neck 추가 (game.outfit() 8칸 모두)
  -- 🔗 12/18: belt 추가 (기획 49 U1, game.outfit() 9칸) — 옛 저장은 wear.belt 가 없어서 null = 안 입음
  foreach k in array array['top', 'bottom', 'dress', 'shoes', 'legs', 'belt', 'acc', 'neck', 'hand'] loop
    select i into it from jsonb_array_elements(coalesce(e.items, '[]'::jsonb)) i
      where d is not null and i->>'uid' = d->'wear'->>k limit 1;
    res := res || jsonb_build_object(k, case when it is null then null else jsonb_strip_nulls(jsonb_build_object('id', it->'id', 'color', it->'color')) end);
    it := null;
  end loop;
  return res;
end $$;
revoke execute on function public.profile_look(uuid) from public, anon;
grant execute on function public.profile_look(uuid) to authenticated;
