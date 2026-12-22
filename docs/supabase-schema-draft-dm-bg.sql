-- 초안 (2팀 50번, 12/22) — 적용하지 마세요. 관리자팀이 확인한 뒤 번호를 붙여 적용해요
-- DM 대화방 배경을 서버에 저장 (지금은 이 기기 localStorage 'garu-dm-bg-v1' 에만 저장)
-- 배경은 '내 화면'에만 보이는 값이라 dm_members(나 × 방) 한 칸이면 돼요. 상대에게는 보이지 않아요
alter table dm_members add column if not exists bg text not null default 'basic'
  check (bg in ('basic', 'leopard', 'zebra', 'lace'));

-- dm_set_flags 에 bg 를 더함 (기존 2개 인자 호출은 그대로 동작)
drop function if exists public.dm_set_flags(uuid, boolean, boolean);
create or replace function public.dm_set_flags(thread_id uuid, pinned boolean default null, hidden boolean default null, bg text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if bg is not null and bg not in ('basic', 'leopard', 'zebra', 'lace') then return jsonb_build_object('error', 'bad_bg'); end if;
  update dm_members m set pinned = coalesce(dm_set_flags.pinned, m.pinned), hidden = coalesce(dm_set_flags.hidden, m.hidden), bg = coalesce(dm_set_flags.bg, m.bg)
  where m.thread_id = dm_set_flags.thread_id and m.uid = auth.uid();
  if not found then return jsonb_build_object('error', 'not_member'); end if;
  return jsonb_build_object('ok', true);
end $$;
revoke execute on function public.dm_set_flags(uuid, boolean, boolean, text) from public, anon;
grant execute on function public.dm_set_flags(uuid, boolean, boolean, text) to authenticated;

-- dm_threads() 가 돌려주는 방마다 bg 를 넣어야 화면이 기기를 바꿔도 같은 배경을 씀
--   (dm_threads 본문은 schema-15 · 이후 고친 판을 보고 'pinned', m.pinned 옆에 'bg', m.bg 한 줄 추가 — 관리자팀이 최신 본문에 맞춰 넣어 주세요)
-- 화면 쪽: dmApi.setFlags 에 bg 를 넘기고, dmSkin.dmBgOf 가 서버 값(t.bg)을 먼저 보게 바꾸면 끝 (서버 적용 뒤 2팀이 함)
