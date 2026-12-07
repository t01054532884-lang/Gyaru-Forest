// 공개 설정 값 (비밀 아님). Supabase anon 키는 원래 브라우저에 공개되는 키이고,
// 실제 보호는 서버 RLS·권한이 한다. 비밀 값(서비스 키·초대 코드)은 절대 여기 넣지 않는다.
export const SUPABASE_URL = 'https://eahxqdqdrnjwegoxaaos.supabase.co';
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVhaHhxZHFkcm5qd2Vnb3hhYW9zIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU5NjIwMDAsImV4cCI6MjExMTUzODAwMH0.QJcSwggs2Q0dGCSGH0g6xOkTpAtwC7E8d-SlT9f7ZEY';
// 공유 링크(친구·모임 초대)에 쓰는 웹 주소: 웹에서는 지금 주소, 앱(iOS·앱인토스)은 주소가 capacitor:// 같은 것이라 공개 웹 주소로
export const WEB_URL = typeof location !== 'undefined' && /^https?:$/.test(location.protocol) && (import.meta.env.VITE_FLAVOR || 'web') === 'web' ? location.origin + location.pathname : import.meta.env.VITE_WEB_URL || 'https://gyaru-forest.pages.dev/';
export const PLAZA_SERVER = import.meta.env.VITE_PLAZA_SERVER || 'https://gyaru-forest-plaza.choose-c.workers.dev';
