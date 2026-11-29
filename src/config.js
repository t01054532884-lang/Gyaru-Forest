// 공개 설정 값 (비밀 아님). Supabase anon 키는 원래 브라우저에 공개되는 키이고,
// 실제 보호는 서버 RLS·권한이 한다. 비밀 값(서비스 키·초대 코드)은 절대 여기 넣지 않는다.
export const SUPABASE_URL = 'https://eahxqdqdrnjwegoxaaos.supabase.co';
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVhaHhxZHFkcm5qd2Vnb3hhYW9zIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU5NjIwMDAsImV4cCI6MjExMTUzODAwMH0.QJcSwggs2Q0dGCSGH0g6xOkTpAtwC7E8d-SlT9f7ZEY';
export const PLAZA_SERVER = import.meta.env.VITE_PLAZA_SERVER || 'https://gyaru-forest-plaza.choose-c.workers.dev';
