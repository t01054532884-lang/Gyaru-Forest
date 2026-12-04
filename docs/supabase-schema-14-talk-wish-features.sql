-- 1차 범위(기획 17번 12/6): 방 말풍선은 방 주인 + 주인의 친구(서로 수락)만. 방 서버가 입장 때 이 값을 받아 채팅을 거름.
create or replace function public.can_enter_room(o uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r rooms; nick text; talk boolean;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  select nickname into nick from profiles where id = o;
  if o = auth.uid() then return jsonb_build_object('ok', true, 'owner_nick', nick, 'mine', true, 'can_talk', true); end if;
  select * into r from rooms where owner = o;
  if r.owner is null then return jsonb_build_object('error', 'not_found'); end if;
  if is_blocked_either(auth.uid(), o) then return jsonb_build_object('error', 'unavailable'); end if;
  talk := are_friends(auth.uid(), o);
  if r.visibility = 'private' then return jsonb_build_object('error', 'private'); end if;
  if r.visibility = 'friends' and not talk then return jsonb_build_object('error', 'friends_only'); end if;
  return jsonb_build_object('ok', true, 'owner_nick', nick, 'mine', false, 'can_talk', talk);
end $$;
revoke execute on function public.can_enter_room(uuid) from public, anon;
grant execute on function public.can_enter_room(uuid) to authenticated;

-- 💗 찜 (기획 13번 3-2): 결제 없이 '갖고 싶어요'만 셈. 목록은 나만 봄. 운영 집계는 관리자 화면에서 sku별 개수만.
create table if not exists public.wishes (
  user_id uuid not null references public.profiles on delete cascade,
  sku text not null,
  at timestamptz not null default now(),
  primary key (user_id, sku)
);
alter table public.wishes enable row level security;
revoke all on public.wishes from anon, authenticated;

create or replace function public.wish_toggle(sku text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare on_now boolean;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if sku is null or sku !~ '^(room|cloth|hairstyle|makeup):[A-Za-z0-9_:]{1,60}$' then return jsonb_build_object('error', 'bad_sku'); end if;
  if not exists (select 1 from catalog c where c.sku = wish_toggle.sku) then return jsonb_build_object('error', 'unknown_item'); end if;
  if exists (select 1 from wishes w where w.user_id = auth.uid() and w.sku = wish_toggle.sku) then
    delete from wishes w where w.user_id = auth.uid() and w.sku = wish_toggle.sku; on_now := false;
  else
    if (select count(*) from wishes w where w.user_id = auth.uid()) >= 200 then return jsonb_build_object('error', 'too_many'); end if;
    insert into wishes (user_id, sku) values (auth.uid(), wish_toggle.sku); on_now := true;
  end if;
  return jsonb_build_object('ok', true, 'sku', sku, 'on', on_now);
end $$;

create or replace function public.my_wishes() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(w.sku order by w.at desc), '[]'::jsonb) from wishes w where w.user_id = auth.uid() $$;

do $$ declare f text; begin
  foreach f in array array['wish_toggle(text)', 'my_wishes()'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- 기능 스위치 (기획 11번 서버 17): 판(web/ios/android/toss)마다 켜고 끄기. 화면은 catalog_meta 'features'를 읽어 applyServerFeatures.
-- 기본은 빈 값(= 화면 기본값 그대로). 운영 중 끄고 싶으면 여기만 바꾸면 됨.
insert into public.catalog_meta (key, value) values ('features', '{"web":{},"ios":{},"android":{},"toss":{"roomChat":false}}'::jsonb)
on conflict (key) do nothing;
notify pgrst, 'reload schema';
