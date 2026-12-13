-- 👗 profile_look 에 원피스·양말·목걸이 칸 추가 (개발 2팀 12/14 — 에리카 코디 카드, 기획 28번 2-6)
-- ⚠️ 아직 적용 안 함 — 제작자 승인 뒤 관리자팀이 적용
-- 바뀐 것: 입은 옷 칸 목록에 'dress', 'legs', 'neck' 세 개만 더함. 나머지(볼 수 있는 사람·몸·화장·표정·권한)는 schema-27(12/13 expr 포함) 그대로
-- 이유: game.outfit() 은 top·bottom·dress·shoes·legs·acc·neck·hand 8칸을 쓰는데, 지금 함수는 5칸만 돌려줘서
--       원피스·스타킹·목걸이를 입은 사람(에리카 velvet_party·fishnet·pearl_necklace)이 프로필 카드·코디 카드에서 빠져 보임
-- 클라이언트: 칸이 생기면 erikaCoord.js 가 그대로 읽음 (그전엔 그 세 칸만 erika_v1 값으로 채움). profileCard.js 도 outfit 그대로 그려서 따로 고칠 것 없음
-- 확인: select public.profile_look('<공식 계정 uid>') → dress·legs·neck 키가 있음 (안 입었으면 null)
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
  foreach k in array array['top', 'bottom', 'dress', 'shoes', 'legs', 'acc', 'neck', 'hand'] loop
    select i into it from jsonb_array_elements(coalesce(e.items, '[]'::jsonb)) i
      where d is not null and i->>'uid' = d->'wear'->>k limit 1;
    res := res || jsonb_build_object(k, case when it is null then null else jsonb_strip_nulls(jsonb_build_object('id', it->'id', 'color', it->'color')) end);
    it := null;
  end loop;
  return res;
end $$;
revoke execute on function public.profile_look(uuid) from public, anon;
grant execute on function public.profile_look(uuid) to authenticated;
