-- 🔒 공식 계정(에리카) 입은 옷 잠그기 (개발 2팀 12/14 — 관리자팀 신고: 에리카 SQL 적용 뒤 카드에 옛날 옷)
-- ⚠️ 적용은 관리자팀 (제작자 확인 뒤). 이 파일 → 그다음 docs/supabase-erika-v1-apply.sql 한 번 더 (결과 같게 만들어 둠)
--
-- 원인: 클라이언트(main.js pushProgress)는 1분마다·탭 숨길 때 state 전체를 save_progress 로 보내요.
--       로그인할 때 서버 saves.data.wear 를 받아 오지 않아서(옷은 기기마다 — 일부러), 공식 계정으로 로그인한 기기가 하나라도 있으면
--       그 기기의 옛 wear(기본 티셔츠·치마·나나 레그워머·티아라)가 1분 안에 에리카 SQL 의 wear 를 덮어써요.
--       profile_look 은 saves.data.wear 로 옷을 고르니 카드·프로필에 옛날 옷이 보임. 몸·화장은 player_economy 라 안 덮여서 새 값 그대로.
-- 고침: save_progress 가 공식 계정(profiles.is_official)이면 이미 있는 wear 를 그대로 두고 나머지만 저장.
--       → 에리카 옷은 관리자 SQL(erika-v1-apply / 나중 admin_set_official_look)로만 바뀌어요. 일반 사람은 지금과 똑같아요.
--
-- 🔍 먼저 확인 (덮어써졌는지):
--   select s.updated_at, to_timestamp((s.data->>'savedAt')::bigint / 1000) as client_saved, s.data->'wear' as wear,
--          (select max(at) from eco_log where user_id = s.user_id and sku = 'admin:erika_v1') as erika_sql_at
--     from saves s join profiles p on p.id = s.user_id where p.is_official;
--   → updated_at·client_saved 가 erika_sql_at 보다 늦고 wear 가 옛 uid 면 이 원인이에요.

create or replace function public.save_progress(data jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare clean jsonb; old_wear jsonb;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if pg_column_size(data) > 200000 then return jsonb_build_object('error', 'too_big'); end if;
  clean := data - 'coins' - 'look' - 'makeup' - 'items' - 'unlocked';
  -- 🔒 12/14: 공식 계정은 입은 옷(wear)을 클라이언트가 못 바꿈 (관리자 SQL 로만)
  if exists (select 1 from profiles where id = auth.uid() and is_official) then
    select s.data->'wear' into old_wear from saves s where s.user_id = auth.uid();
    if old_wear is not null then clean := jsonb_set(clean, '{wear}', old_wear, true); end if;
  end if;
  insert into saves (user_id, data, updated_at)
  values (auth.uid(), clean, now())
  on conflict (user_id) do update set data = excluded.data, updated_at = now();
  return jsonb_build_object('ok', true);
end $$;
revoke execute on function public.save_progress(jsonb) from public, anon;
grant execute on function public.save_progress(jsonb) to authenticated;
