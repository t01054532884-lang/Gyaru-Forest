-- schema-30: 토스 판도 DM·모임 초대 허용 (12/8 제작자 결정 — 앱인토스도 만 19세 이상)
-- schema-28이 넣은 "상대가 토스 판이면 no_dm_app" 한 줄씩만 지움. 판 기록(set_platform·platforms_of)은 그대로 둠.
-- 지금 서버에 걸린 함수 본문에서 그 줄만 빼서 다시 만듦 → 그 사이 다른 팀이 바꾼 내용은 보존됨.
do $$
declare d text;
begin
  d := pg_get_functiondef('public.dm_open_pair(uuid)'::regprocedure);
  d := regexp_replace(d, '\n[^\n]*platform_of\(target\) = ''toss''[^\n]*', '');
  execute d;
  d := pg_get_functiondef('public.group_invite(uuid, uuid[])'::regprocedure);
  d := regexp_replace(d, '\n[^\n]*platform_of\(u\) = ''toss''[^\n]*', '');
  execute d;
end $$;

-- 서버 기능 스위치 표(catalog_meta 'features')의 toss 칸도 켬 (사진 dm_photo 는 계속 끔)
update public.catalog_meta
   set value = jsonb_set(value, '{toss}', coalesce(value->'toss', '{}'::jsonb) || '{"dm": true, "roomChat": true, "groupChat": true}'::jsonb)
 where key = 'features';

-- 확인: 둘 다 false 여야 함 + toss 스위치
select pg_get_functiondef('public.dm_open_pair(uuid)'::regprocedure) like '%no_dm_app%' as pair_still_blocks,
       pg_get_functiondef('public.group_invite(uuid, uuid[])'::regprocedure) like '%no_dm_app%' as group_still_blocks,
       (select value->'toss' from public.catalog_meta where key = 'features')::text as toss_features;
