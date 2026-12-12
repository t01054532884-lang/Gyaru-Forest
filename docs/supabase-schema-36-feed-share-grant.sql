-- 📰 설정 '내 활동 새 소식에 올리기' (기획 24-5-1) — ⚠️ 초안. 관리자팀이 적용
-- schema-34 가 user_settings.feed_share 칸을 만들었지만, user_settings 는 칸마다 update 권한을 줘서(schema-03 203줄) 앱이 못 바꿈
-- 앱: ⚙️ 설정 › 💗 친구·공개 › 📰 내 활동 새 소식에 올리기 (friends / nobody)
grant update (feed_share) on public.user_settings to authenticated;
notify pgrst, 'reload schema';
