-- 🏘️ 마을은 '친구 + 친구의 친구'까지만 보임 (제작자 12/6)
-- "마을에서는 친구의 친구까지만 만날 수 있게. 내 친구의 친구랑 만나면 서로 누구의 친구인지 닉네임 위에 표시"
-- 광장 서버(Worker)가 접속한 사람의 토큰으로 이 함수를 불러, 보여 줄 사람 목록과 표시 문구 재료를 받음
-- 돌려줌: [{uid, via}] — via = null 이면 내 친구, 아니면 이어 주는 친구 닉네임 (예: "미미" → "미미의 친구")
-- 차단한/당한 사람은 빠짐 · 공식 계정 줄(friendships 없음)은 해당 없음
create or replace function public.village_circle() returns jsonb
language sql stable security definer set search_path = public as $$
  with me as (select auth.uid() id),
  f1 as (  -- 내 친구
    select case when f.user_a = me.id then f.user_b else f.user_a end uid
    from friendships f, me where me.id in (f.user_a, f.user_b)
  ),
  f2 as (  -- 친구의 친구 (이어 주는 친구 중 닉네임 가나다 첫 번째)
    select distinct on (o.uid) o.uid, p.nickname via
    from f1
    join lateral (
      select case when f.user_a = f1.uid then f.user_b else f.user_a end uid
      from friendships f where f1.uid in (f.user_a, f.user_b)
    ) o on true
    join profiles p on p.id = f1.uid
    where o.uid <> (select id from me) and o.uid not in (select uid from f1)
    order by o.uid, p.nickname
  )
  select coalesce(jsonb_agg(jsonb_build_object('uid', x.uid, 'via', x.via)), '[]'::jsonb)
  from (select uid, null::text via from f1 union all select uid, via from f2) x
  where auth.uid() is not null and not is_blocked_either(auth.uid(), x.uid)
$$;
revoke execute on function public.village_circle() from public, anon;
grant execute on function public.village_circle() to authenticated;
notify pgrst, 'reload schema';
