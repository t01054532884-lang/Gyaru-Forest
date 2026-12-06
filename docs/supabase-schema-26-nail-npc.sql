-- 💅 네일숍 NPC '리코' (기획 21번 2-4, 제작자 12/7 "네일숍 따로") — 사칭 방지로 닉네임 예약
-- (적용 완료 12/7 — 확인: reserved 1, 이미 쓰는 사람 0)
insert into public.reserved_nicknames values ('리코') on conflict do nothing;

-- 확인: 예약됐는지 + 이미 '리코'를 쓰는 사람(있으면 운영자가 따로 안내)
select (select count(*) from public.reserved_nicknames where nickname_key = public.normalize_nick('리코')) reserved,
       (select count(*) from public.profiles where public.normalize_nick(nickname) = public.normalize_nick('리코')) already_used;
