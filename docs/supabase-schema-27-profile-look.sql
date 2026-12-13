-- 👤 프로필 카드: 같은 맵에 없는 사람의 모습 (1팀 f563e3f profileCard.js 가 profile_look(owner) 를 부름)
-- (적용 완료 12/7 — 확인: 나·친구·공식 계정은 몸·화장·옷이 나오고, 친구 아닌 사람은 null)
-- (12/13 적용: 평소 표정 expr 한 줄 추가 — has_expr true · authenticated 실행 true · anon 실행 false)
-- 볼 수 있는 사람: 나 자신 · 친구 · 공식 계정(운영자) 카드 · 운영자가 볼 때. 그 외에는 null (카드에 글만 나옴)
-- 반환 = game.outfit() 과 같은 모양: { ...look, makeup, top, bottom, shoes, acc, hand }  (옷 = { id, color } — color 없으면 클라이언트 기본색)
-- 몸(look)·화장·옷 목록은 서버 기준 player_economy(body·makeup·items), 입은 옷 uid 만 saves.data.wear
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
  foreach k in array array['top', 'bottom', 'shoes', 'acc', 'hand'] loop
    select i into it from jsonb_array_elements(coalesce(e.items, '[]'::jsonb)) i
      where d is not null and i->>'uid' = d->'wear'->>k limit 1;
    res := res || jsonb_build_object(k, case when it is null then null else jsonb_strip_nulls(jsonb_build_object('id', it->'id', 'color', it->'color')) end);
    it := null;
  end loop;
  return res;
end $$;
revoke execute on function public.profile_look(uuid) from public, anon;
grant execute on function public.profile_look(uuid) to authenticated;
