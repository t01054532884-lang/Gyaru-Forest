-- 🎵 기본 배경음악 = bgm_03 (Y2K 갸루팝, 12/7 제작자 선택 — Higgsfield ElevenLabs Music). 곡 파일은 public/bgm/bgm_03.mp3 하나뿐
-- (12/7 관리자팀 적용 완료) 서버 검사(^bgm_(0[1-9]|1[0-2])$)는 그대로 — 곡이 늘면 src/homeNet.js BGMS 에 추가
alter table public.homes alter column bgm set default 'bgm_03';
update public.homes set bgm = 'bgm_03' where bgm is distinct from 'bgm_03';
