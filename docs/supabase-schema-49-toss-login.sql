-- 💙 schema-49: 앱인토스 '토스로 로그인' 계정 연결표 (2팀 12/14) — 적용은 관리자팀(제작자 OK 뒤)
-- 토스 userKey(숫자, 토스가 미니앱마다 주는 사용자 번호) → 갸루 빌리지 계정(auth.users) 하나
-- 읽기·쓰기는 Worker(server/src/tossLogin.js)가 service_role 키로만 함. 화면(anon·로그인 사용자)은 못 봄
-- 개인정보 없음: 이름·전화·이메일 등은 받지 않음 (토스 콘솔 동의 항목 전부 '사용 안 함')

create table if not exists public.toss_accounts (
  user_key bigint primary key,                                   -- 토스 userKey
  user_id uuid not null unique references auth.users (id) on delete cascade, -- 한 계정엔 토스 하나
  linked_at timestamptz not null default now(),
  last_login_at timestamptz,
  unlinked_at timestamptz,                                       -- 토스 '연결 끊기' 콜백 받은 시각 (다시 로그인하면 비움)
  unlink_reason text check (unlink_reason in ('UNLINK', 'WITHDRAWAL_TERMS'))
);

alter table public.toss_accounts enable row level security;     -- 정책 없음 = anon·authenticated 는 아무것도 못 함
revoke all on public.toss_accounts from anon, authenticated;
grant all on public.toss_accounts to service_role;

-- 확인
-- select count(*) as 연결된_토스_계정, count(*) filter (where unlinked_at is not null) as 끊김 from public.toss_accounts;
